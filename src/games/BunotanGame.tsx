import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Box, Gift, RotateCcw, Shuffle, Sparkles, Users } from 'lucide-react';
import { useHub } from '../context/HubContext';
import { audioEngine } from '../utils/audioEngine';
import { WinnerModal } from '../components/WinnerModal';
import {
  afterDraw,
  createStudioRenderer,
  detectSoftwareWebGL,
  disposeObject3D,
  setupStudioEnvironment,
} from '../utils/threeHelpers';

const CARD_ACCENTS = [
  'from-[#FF0033] to-[#99001F]',
  'from-[#F5B800] to-[#B45309]',
  'from-[#06B6D4] to-[#0E7490]',
  'from-[#8B5CF6] to-[#5B21B6]',
  'from-[#EC4899] to-[#9D174D]',
  'from-[#10B981] to-[#047857]',
];

const TICKET_COLORS = [
  '#FF0033',
  '#F5B800',
  '#06B6D4',
  '#8B5CF6',
  '#EC4899',
  '#10B981',
  '#FB923C',
  '#38BDF8',
];

const TICKET_COUNT = 56;

interface TicketState {
  radius: number;
  angle: number;
  xPos: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  spinSpeed: number;
  bobOffset: number;
}

const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();

function paintWinningTicketCanvas(canvas: HTMLCanvasElement, name: string, channelName: string) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  // Golden foil raffle ticket gradient
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#FEF08A');
  grad.addColorStop(0.5, '#F5B800');
  grad.addColorStop(1, '#D97706');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Dark inner plaque
  ctx.fillStyle = '#090B14';
  ctx.beginPath();
  ctx.roundRect(18, 18, w - 36, h - 36, 18);
  ctx.fill();

  // Inner gold border
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(24, 24, w - 48, h - 48, 14);
  ctx.stroke();

  // Channel badge header
  ctx.fillStyle = '#06B6D4';
  ctx.font = '800 22px "Outfit", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`★ ${channelName.toUpperCase().slice(0, 22)} • WINNER ★`, w / 2, 66);

  // Winner name
  const display = name.length > 18 ? `${name.slice(0, 17)}…` : name;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 54px "Outfit", Arial, sans-serif';
  ctx.fillText(display, w / 2, h * 0.57);

  // Ticket stub perforations on left/right
  ctx.fillStyle = '#F5B800';
  [54, h - 54].forEach((py) => {
    ctx.beginPath();
    ctx.arc(14, py, 9, 0, Math.PI * 2);
    ctx.arc(w - 14, py, 9, 0, Math.PI * 2);
    ctx.fill();
  });
}

export const BunotanGame: React.FC = () => {
  const {
    participants,
    hubConfig,
    autoRemoveWinner,
    removeParticipantByName,
    gameStartSignal,
    loadSampleParticipants,
    winnerHistory,
    fullBoardMode,
  } = useHub();

  const mountRef = useRef<HTMLDivElement | null>(null);
  const ticketCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const ticketTexRef = useRef<THREE.CanvasTexture | null>(null);

  const [isDrawing, setIsDrawing] = useState(false);
  const [selectedCardIdx, setSelectedCardIdx] = useState<number | null>(null);
  const [shuffleTick, setShuffleTick] = useState(0);
  const [revealedName, setRevealedName] = useState<string | null>(null);
  const [winner, setWinner] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const lastHandledNonceRef = useRef<number>(0);
  const drawingRef = useRef<boolean>(false);
  const phaseRef = useRef<'idle' | 'tumbling' | 'reveal'>('idle');
  const revealProgressRef = useRef<number>(0);
  const drawTimersRef = useRef<number[]>([]);
  const tumbleIntervalRef = useRef<number | null>(null);

  const recentBunotanWinners = useMemo(
    () => winnerHistory.filter((w) => w.game === 'bunotan').slice(0, 6),
    [winnerHistory]
  );

  const cardCount = Math.min(Math.max(participants.length, 6), 8);

  // Initialize Three.js 3D Tumbling Raffle Drum Stage
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = createStudioRenderer(container, isSoftwareGl, { exposure: 1.18 });
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#080C1C');
    const envTex = setupStudioEnvironment(renderer, scene);

    const aspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(42, aspect, 0.2, 100);
    camera.position.set(0, 2.35, 8.2);
    camera.lookAt(0, 1.35, 0);

    // Studio 3-point lighting
    const hemiLight = new THREE.HemisphereLight('#93C5FD', '#0F172A', 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFF3C4', 2.4);
    keyLight.position.set(5.5, 9, 7.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const cyanRim = new THREE.DirectionalLight('#06B6D4', 1.6);
    cyanRim.position.set(-6, 4.5, -5);
    scene.add(cyanRim);

    const goldSpot = new THREE.PointLight('#F5B800', 3.5, 16);
    goldSpot.position.set(0, 5.2, 3.2);
    scene.add(goldSpot);

    // Metallic Gold, Dark Studio Pedestal, and Acrylic Drum materials
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: '#F5B800',
      metalness: 0.92,
      roughness: 0.16,
      clearcoat: 0.65,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: '#1E293B',
      metalness: 0.78,
      roughness: 0.28,
    });
    const redAccentMat = new THREE.MeshStandardMaterial({
      color: '#FF0033',
      emissive: '#FF0033',
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    const cyanRingMat = new THREE.MeshStandardMaterial({
      color: '#06B6D4',
      emissive: '#06B6D4',
      emissiveIntensity: 1.1,
      roughness: 0.2,
    });
    const acrylicMat = new THREE.MeshPhysicalMaterial({
      color: '#BAE6FD',
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    // Studio Circular Floor Stage
    const stageBase = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, 0.36, 48), darkMetalMat);
    stageBase.position.y = -0.18;
    stageBase.receiveShadow = true;
    scene.add(stageBase);

    const stageNeonRing = new THREE.Mesh(new THREE.TorusGeometry(4.22, 0.055, 12, 64), cyanRingMat);
    stageNeonRing.rotation.x = Math.PI / 2;
    stageNeonRing.position.y = 0.01;
    scene.add(stageNeonRing);

    // Composite A-Frame Raffle Stand (Left & Right supports)
    const standGroup = new THREE.Group();
    const drumCenterY = 2.05;
    [-2.05, 2.05].forEach((sx) => {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.2, 2.35), darkMetalMat);
      foot.position.set(sx, 0.1, 0);
      foot.castShadow = true;

      const legFront = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.28, 12), goldMat);
      legFront.position.set(sx, 1.08, 0.52);
      legFront.rotation.x = -0.44;
      legFront.castShadow = true;

      const legBack = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.28, 12), goldMat);
      legBack.position.set(sx, 1.08, -0.52);
      legBack.rotation.x = 0.44;
      legBack.castShadow = true;

      const bearing = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.28, 18), goldMat);
      bearing.rotation.z = Math.PI / 2;
      bearing.position.set(sx, drumCenterY, 0);

      standGroup.add(foot, legFront, legBack, bearing);
    });

    const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.1, 12), darkMetalMat);
    crossbar.rotation.z = Math.PI / 2;
    crossbar.position.set(0, 0.22, 0);
    standGroup.add(crossbar);
    scene.add(standGroup);

    // Rotating 3D Octagonal Raffle Drum Assembly
    const drumGroup = new THREE.Group();
    drumGroup.position.set(0, drumCenterY, 0);
    scene.add(drumGroup);

    // Central axle shaft
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 4.65, 16), goldMat);
    axle.rotation.z = Math.PI / 2;
    drumGroup.add(axle);

    // Spinning Hand Crank on +X side
    const crankArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 0.12), goldMat);
    crankArm.position.set(2.38, 0.36, 0);
    const crankGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.45, 12), redAccentMat);
    crankGrip.rotation.z = Math.PI / 2;
    crankGrip.position.set(2.6, 0.72, 0);
    drumGroup.add(crankArm, crankGrip);

    // Octagonal Gold End-Plates + 8 Structural Cage Bars
    const drumHalfLen = 1.65;
    const drumRadius = 1.38;

    [-drumHalfLen, drumHalfLen].forEach((ex) => {
      const endRim = new THREE.Mesh(new THREE.TorusGeometry(drumRadius, 0.085, 12, 8), goldMat);
      endRim.rotation.y = Math.PI / 2;
      endRim.position.x = ex;

      const endDisc = new THREE.Mesh(new THREE.CylinderGeometry(drumRadius - 0.04, drumRadius - 0.04, 0.06, 8), acrylicMat);
      endDisc.rotation.z = Math.PI / 2;
      endDisc.position.x = ex;

      // Spokes on endplate
      for (let s = 0; s < 4; s++) {
        const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, drumRadius * 2, 8), goldMat);
        spoke.rotation.x = (s * Math.PI) / 4;
        spoke.position.x = ex;
        drumGroup.add(spoke);
      }
      drumGroup.add(endRim, endDisc);
    });

    // 8 Horizontal Gold Rib Bars forming the octagonal cage
    for (let i = 0; i < 8; i++) {
      const theta = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, drumHalfLen * 2, 10), goldMat);
      rib.rotation.z = Math.PI / 2;
      rib.position.set(0, Math.sin(theta) * drumRadius, Math.cos(theta) * drumRadius);
      drumGroup.add(rib);
    }

    // Transparent Acrylic Octagonal Barrel Wall
    const barrelMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(drumRadius - 0.03, drumRadius - 0.03, drumHalfLen * 2 - 0.08, 8, 1, true),
      acrylicMat
    );
    barrelMesh.rotation.z = Math.PI / 2;
    drumGroup.add(barrelMesh);

    // Instanced Swirling Folded Raffle Tickets inside the Drum
    const ticketGeo = new THREE.BoxGeometry(0.42, 0.04, 0.24);
    const ticketMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.45,
      metalness: 0.08,
    });
    const instancedTickets = new THREE.InstancedMesh(ticketGeo, ticketMat, TICKET_COUNT);
    instancedTickets.frustumCulled = false;

    const ticketStates: TicketState[] = [];
    const tmpColor = new THREE.Color();
    for (let i = 0; i < TICKET_COUNT; i++) {
      tmpColor.set(TICKET_COLORS[i % TICKET_COLORS.length]);
      instancedTickets.setColorAt(i, tmpColor);
      ticketStates.push({
        radius: 0.25 + Math.random() * 0.85,
        angle: Math.random() * Math.PI * 2,
        xPos: (Math.random() - 0.5) * (drumHalfLen * 1.65),
        rotX: Math.random() * Math.PI * 2,
        rotY: Math.random() * Math.PI * 2,
        rotZ: Math.random() * Math.PI * 2,
        spinSpeed: 1.8 + Math.random() * 4.2,
        bobOffset: Math.random() * Math.PI * 2,
      });
    }
    if (instancedTickets.instanceColor) instancedTickets.instanceColor.needsUpdate = true;
    scene.add(instancedTickets);

    // Glowing Golden Winning Ticket that rises out of the drum on draw!
    const winCanvas = document.createElement('canvas');
    winCanvas.width = 512;
    winCanvas.height = 256;
    paintWinningTicketCanvas(winCanvas, 'READY TO DRAW', hubConfig.channelName);
    ticketCanvasRef.current = winCanvas;

    const winTex = new THREE.CanvasTexture(winCanvas);
    winTex.colorSpace = THREE.SRGBColorSpace;
    winTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    ticketTexRef.current = winTex;

    const winTicketMat = new THREE.MeshStandardMaterial({
      map: winTex,
      roughness: 0.22,
      metalness: 0.25,
      emissive: '#F5B800',
      emissiveIntensity: 0.16,
    });
    const winTicketSideMat = new THREE.MeshPhysicalMaterial({
      color: '#F5B800',
      metalness: 0.9,
      roughness: 0.18,
    });
    const winningTicketMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.55, 1.28, 0.06),
      [winTicketSideMat, winTicketSideMat, winTicketSideMat, winTicketSideMat, winTicketMat, winTicketMat]
    );
    winningTicketMesh.position.set(0, drumCenterY, 0);
    winningTicketMesh.scale.set(0.001, 0.001, 0.001);
    winningTicketMesh.visible = false;
    scene.add(winningTicketMesh);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    let resizeRafId = 0;
    let lastResizeW = 0;
    let lastResizeH = 0;
    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      if (w === lastResizeW && h === lastResizeH) return;
      lastResizeW = w;
      lastResizeH = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const scheduleResize = () => {
      if (resizeRafId) return;
      resizeRafId = window.requestAnimationFrame(() => {
        resizeRafId = 0;
        handleResize();
      });
    };
    window.addEventListener('resize', scheduleResize);
    const resizeObserver = new ResizeObserver(scheduleResize);
    resizeObserver.observe(container);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let drumVel = 0.45;
    let lookTargetY = 1.45;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      const phase = phaseRef.current;
      const targetVel = phase === 'tumbling' ? 11.5 : phase === 'reveal' ? 0.3 : 0.65;
      drumVel = THREE.MathUtils.damp(drumVel, targetVel, 4.5, dt);
      drumGroup.rotation.x += drumVel * dt;

      // Update swirling raffle tickets inside the drum
      const tumbleBoost = phase === 'tumbling' ? 1 : 0;
      for (let i = 0; i < TICKET_COUNT; i++) {
        const ts = ticketStates[i];
        if (tumbleBoost > 0) {
          ts.angle += (drumVel * 0.85 + ts.spinSpeed * 0.45) * dt;
          ts.rotX += ts.spinSpeed * 1.9 * dt;
          ts.rotY += ts.spinSpeed * 1.4 * dt;
          ts.rotZ += ts.spinSpeed * 1.1 * dt;
          const swirlR = Math.min(1.08, ts.radius + Math.sin(elapsed * 6 + ts.bobOffset) * 0.16);
          _pos.set(
            ts.xPos + Math.sin(elapsed * 4.5 + ts.bobOffset) * 0.18,
            drumCenterY + Math.sin(ts.angle) * swirlR,
            Math.cos(ts.angle) * swirlR
          );
        } else {
          // Rest gently at the bottom of the rotating drum, tumbling slightly as it idles
          ts.angle += drumVel * 0.35 * dt;
          const settleY = drumCenterY - 0.72 + Math.sin(ts.bobOffset + elapsed * 1.4) * 0.24;
          const settleZ = Math.cos(ts.angle) * (ts.radius * 0.78);
          _pos.set(ts.xPos, settleY, settleZ);
        }
        _euler.set(ts.rotX, ts.rotY, ts.rotZ);
        _quat.setFromEuler(_euler);
        _scale.set(1, 1, 1);
        _mat4.compose(_pos, _quat, _scale);
        instancedTickets.setMatrixAt(i, _mat4);
      }
      instancedTickets.instanceMatrix.needsUpdate = true;

      // Winning Golden Ticket pop-up & hero zoom choreography
      if (phase === 'reveal') {
        revealProgressRef.current = Math.min(1, revealProgressRef.current + dt * 2.1);
        const ease = 1 - Math.pow(1 - revealProgressRef.current, 3);
        winningTicketMesh.visible = true;
        winningTicketMesh.position.set(
          0,
          THREE.MathUtils.lerp(drumCenterY + 0.2, drumCenterY + 1.45, ease),
          THREE.MathUtils.lerp(0.3, 2.75, ease)
        );
        winningTicketMesh.rotation.set(
          0,
          (1 - ease) * Math.PI * 2 + Math.sin(elapsed * 2.2) * 0.12,
          Math.sin(elapsed * 1.8) * 0.03
        );
        const s = Math.max(0.001, ease);
        winningTicketMesh.scale.set(s, s, s);
      } else {
        revealProgressRef.current = 0;
        winningTicketMesh.visible = false;
      }

      // Dynamic Broadcast Camera Orbit & Zoom
      const targetCamX = phase === 'reveal' ? 0 : Math.sin(elapsed * 0.5) * (phase === 'tumbling' ? 1.4 : 0.75);
      const targetCamY = phase === 'reveal' ? 3.2 : phase === 'tumbling' ? 2.55 : 2.35;
      const targetCamZ = phase === 'reveal' ? 6.15 : phase === 'tumbling' ? 7.2 : 8.15;
      const targetLookY = phase === 'reveal' ? 3.1 : 1.75;

      const dampK = isSoftwareGl ? 10 : 4.2;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, dampK, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, dampK, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ, dampK, dt);
      lookTargetY = THREE.MathUtils.damp(lookTargetY, targetLookY, dampK, dt);
      camera.lookAt(0, lookTargetY, phase === 'reveal' ? 1.4 : 0);

      goldSpot.intensity = phase === 'tumbling' ? 5.2 : phase === 'reveal' ? 6.5 : 3.2;

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(renderer, tick, (id) => {
          frameId = id;
        });
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      drawTimersRef.current.forEach((id) => window.clearTimeout(id));
      drawTimersRef.current = [];
      if (tumbleIntervalRef.current !== null) {
        window.clearInterval(tumbleIntervalRef.current);
        tumbleIntervalRef.current = null;
      }
      window.removeEventListener('resize', scheduleResize);
      if (resizeRafId) window.cancelAnimationFrame(resizeRafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      disposeObject3D(scene);
      envTex.dispose();
      winTex.dispose();
      renderer.dispose();
      ticketCanvasRef.current = null;
      ticketTexRef.current = null;
    };
  }, [hubConfig.channelName]);

  const drawWinner = useCallback(
    (cardIndex?: number) => {
      if (drawingRef.current || participants.length === 0) return;

      drawTimersRef.current.forEach((id) => window.clearTimeout(id));
      drawTimersRef.current = [];
      if (tumbleIntervalRef.current !== null) {
        window.clearInterval(tumbleIntervalRef.current);
        tumbleIntervalRef.current = null;
      }

      drawingRef.current = true;
      phaseRef.current = 'tumbling';
      revealProgressRef.current = 0;
      setIsDrawing(true);
      setRevealedName(null);
      setWinner(null);
      setSelectedCardIdx(null);

      // Tumble drum with rattling SFX for ~1.5s
      let ticks = 0;
      tumbleIntervalRef.current = window.setInterval(() => {
        ticks += 1;
        setShuffleTick((t) => t + 1);
        audioEngine.playRaffleTumble();
        if (ticks >= 12) {
          if (tumbleIntervalRef.current !== null) {
            window.clearInterval(tumbleIntervalRef.current);
            tumbleIntervalRef.current = null;
          }
          audioEngine.playDrumroll();

          const pickedCard =
            typeof cardIndex === 'number'
              ? cardIndex
              : Math.floor(Math.random() * cardCount);

          const revealTimer = window.setTimeout(() => {
            const winIdx = Math.floor(Math.random() * participants.length);
            const pickedName = participants[winIdx];

            // Paint the 3D Golden Winning Ticket
            if (ticketCanvasRef.current && ticketTexRef.current) {
              paintWinningTicketCanvas(ticketCanvasRef.current, pickedName, hubConfig.channelName);
              ticketTexRef.current.needsUpdate = true;
            }

            phaseRef.current = 'reveal';
            setSelectedCardIdx(pickedCard);
            setRevealedName(pickedName);
            audioEngine.playReveal();

            const modalTimer = window.setTimeout(() => {
              setWinner(pickedName);
              drawingRef.current = false;
              setIsDrawing(false);
            }, 950);
            drawTimersRef.current.push(modalTimer);
          }, 580);
          drawTimersRef.current.push(revealTimer);
        }
      }, 115);
    },
    [participants, cardCount, hubConfig.channelName]
  );

  useEffect(() => {
    if (
      gameStartSignal &&
      gameStartSignal.game === 'bunotan' &&
      gameStartSignal.nonce !== lastHandledNonceRef.current
    ) {
      lastHandledNonceRef.current = gameStartSignal.nonce;
      drawWinner();
    }
  }, [gameStartSignal, drawWinner]);

  const handleCloseModal = () => {
    if (winner && autoRemoveWinner) {
      removeParticipantByName(winner);
    }
    setWinner(null);
    phaseRef.current = 'idle';
  };

  const handleNewGame = useCallback(() => {
    drawTimersRef.current.forEach((id) => window.clearTimeout(id));
    drawTimersRef.current = [];
    if (tumbleIntervalRef.current !== null) {
      window.clearInterval(tumbleIntervalRef.current);
      tumbleIntervalRef.current = null;
    }
    drawingRef.current = false;
    phaseRef.current = 'idle';
    revealProgressRef.current = 0;
    setIsDrawing(false);
    setSelectedCardIdx(null);
    setRevealedName(null);
    setWinner(null);
    audioEngine.playBrushPop(1.08);
  }, []);

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            3D Bunotan Raffle Drum
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            Spin the 3D tumbling raffle cage or tap any mystery ticket from{' '}
            <span className="font-mono-tabular text-[#F5B800] font-bold">
              {participants.length}
            </span>{' '}
            entries
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isDrawing || participants.length === 0}
            onClick={() => drawWinner()}
            className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#F5B800] to-[#F97316] hover:brightness-110 disabled:opacity-40 text-slate-950 text-sm font-extrabold shadow-[0_0_24px_rgba(245,184,0,0.4)] transition-all cursor-pointer whitespace-nowrap"
          >
            <Shuffle className={`w-4 h-4 ${isDrawing ? 'animate-spin' : ''}`} />
            <span>{isDrawing ? 'Tumbling 3D Drum...' : 'SPIN DRUM & BUNOT'}</span>
          </button>

          <button
            type="button"
            onClick={handleNewGame}
            className="min-h-[42px] inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#22C55E] hover:brightness-110 text-slate-950 text-xs sm:text-sm font-black tracking-wide shadow-[0_0_22px_rgba(16,185,129,0.45)] transition-all cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4 shrink-0 stroke-[2.5]" />
            <span>NEW GAME</span>
          </button>
        </div>
      </div>

      {/* Empty Entries State */}
      {participants.length === 0 ? (
        <div className="flex-1 min-h-[380px] flex flex-col items-center justify-center text-center border border-dashed border-white/15 rounded-2xl p-8 bg-[#090B14]/40">
          <Users className="w-10 h-10 text-[#F5B800] mb-3" />
          <h3 className="font-display text-xl font-bold text-white mb-1">
            Raffle Drum is Empty
          </h3>
          <p className="text-sm text-slate-400 max-w-md mb-4">
            Add viewer names in Sulatan ng Pangalan to fill the 3D raffle cage.
          </p>
          <button
            type="button"
            onClick={loadSampleParticipants}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F5B800] text-slate-950 text-sm font-bold cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Load Sample Entries</span>
          </button>
        </div>
      ) : (
        <div className="flex-1 flex flex-col gap-4">
          {/* 3D WebGL Tumbling Raffle Drum Stage */}
          <div className="relative rounded-2xl overflow-hidden border border-[#F5B800]/35 bg-[#080C1C] shadow-2xl">
            <div
              ref={mountRef}
              className={`w-full ${
                fullBoardMode
                  ? 'h-[calc(100vh-300px)] min-h-[360px]'
                  : 'h-[290px] sm:h-[340px]'
              }`}
            />

            {/* Static Live Drum Tag (solid bg, no backdrop-filter over WebGL) */}
            <div className="absolute top-3 left-3 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#090B14]/92 border border-[#F5B800]/45 pointer-events-none">
              <Box className="w-3.5 h-3.5 text-[#F5B800]" />
              <span className="text-[11px] font-bold text-white">
                {isDrawing
                  ? 'Shuffling Tickets...'
                  : revealedName
                  ? `Drawn: ${revealedName}`
                  : `${participants.length} Tickets Loaded`}
              </span>
            </div>

            {contextLost && (
              <div className="absolute inset-0 flex items-center justify-center bg-[#090B14]/90 text-sm font-semibold text-amber-300">
                Restoring 3D raffle drum...
              </div>
            )}
          </div>

          {/* Interactive Quick-Pick Mystery Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {Array.from({ length: cardCount }).map((_, idx) => {
              const isSelected = selectedCardIdx === idx && revealedName;
              const gradient = CARD_ACCENTS[(idx + shuffleTick) % CARD_ACCENTS.length];
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={isDrawing}
                  onClick={() => drawWinner(idx)}
                  className={`relative h-20 sm:h-24 rounded-xl border px-3 py-2 flex items-center justify-center gap-2.5 transition-all duration-200 cursor-pointer ${
                    isSelected
                      ? 'bg-[#171C36] border-[#F5B800] shadow-[0_0_24px_rgba(245,184,0,0.45)] scale-[1.02]'
                      : isDrawing
                      ? `bg-gradient-to-br ${gradient} border-white/30 animate-pulse`
                      : 'bg-[#12172B]/90 hover:bg-[#19203B] border-white/15 hover:border-[#06B6D4]/60 hover:-translate-y-0.5'
                  }`}
                >
                  {isSelected ? (
                    <>
                      <Gift className="w-5 h-5 text-[#F5B800] shrink-0" />
                      <span className="font-display text-sm sm:text-base font-extrabold text-white truncate">
                        {revealedName}
                      </span>
                    </>
                  ) : (
                    <>
                      <div className="w-8 h-8 rounded-full overflow-hidden border border-[#F5B800]/50 bg-[#090B14] shrink-0">
                        <img
                          src={hubConfig.avatarUrl}
                          alt="Mystery card"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover opacity-90"
                        />
                      </div>
                      <span className="font-mono-tabular text-xs font-bold text-slate-200">
                        TICKET #{idx + 1}
                      </span>
                    </>
                  )}
                </button>
              );
            })}
          </div>

          {/* Recent Persisted Bunotan Winners */}
          {recentBunotanWinners.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10 text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-400 font-semibold">
                <Box className="w-3.5 h-3.5 text-[#06B6D4]" />
                Recent Bunot:
              </span>
              {recentBunotanWinners.map((item, i) => (
                <span key={item.id} className="font-medium text-slate-200">
                  {i > 0 && <span className="text-slate-600 mr-2">·</span>}
                  {item.name}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <WinnerModal
        winner={winner}
        gameId="bunotan"
        gameLabel="Bunotan"
        onClose={handleCloseModal}
        onRemoveWinner={(name) => removeParticipantByName(name)}
        onNewGame={handleNewGame}
      />
    </div>
  );
};
