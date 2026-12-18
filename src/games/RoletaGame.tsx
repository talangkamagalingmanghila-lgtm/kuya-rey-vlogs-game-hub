import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Eye,
  EyeOff,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Sparkles,
  Square,
  Users,
  Youtube,
} from 'lucide-react';
import { useHub } from '../context/HubContext';
import { audioEngine } from '../utils/audioEngine';
import { WinnerModal } from '../components/WinnerModal';
import {
  afterDraw,
  createStudioRenderer,
  detectSoftwareWebGL,
  disposeObject3D,
  loadSafeImage,
  setupStudioEnvironment,
} from '../utils/threeHelpers';

const SLICE_COLORS = [
  '#E11D48', // Vibrant Crimson Red
  '#2563EB', // Royal Blue
  '#059669', // Deep Emerald Green
  '#7C3AED', // Deep Electric Purple
  '#EA580C', // Vivid Bright Orange
  '#D97706', // Rich Burnished Gold
  '#0891B2', // Saturated Cyan-Teal
  '#DB2777', // Deep Neon Magenta
];

const DURATION_OPTIONS = [
  { label: 'Fast 4s', value: 4 },
  { label: 'Classic 7s', value: 7 },
  { label: 'Suspense 11s', value: 11 },
  { label: '30s', value: 30 },
  { label: '1m', value: 60 },
];

const WHEEL_RADIUS = 3.25;
const CONFETTI_COUNT = 220;

interface SpinParams {
  startAngle: number;
  targetAngle: number;
  durationMs: number;
  elapsedMs: number;
}

interface ConfettiPiece {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  life: number;
  maxLife: number;
}

// Module-scope scratch math objects (zero GC in loop)
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _mat4 = new THREE.Matrix4();
const _camTargetPos = new THREE.Vector3(0, -1.35, 9.6);
const _camTargetLook = new THREE.Vector3(0, 0.12, 0);
const _camLookCurrent = new THREE.Vector3(0, 0.12, 0);

function paintWheelFaceCanvas(canvas: HTMLCanvasElement, names: string[]) {
  const size = canvas.width;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;
  const radius = size / 2 - 8;

  const list = names.length > 0 ? names : ['Add Names'];
  const count = list.length;
  const sliceAngle = (Math.PI * 2) / count;

  for (let i = 0; i < count; i++) {
    const startAngle = i * sliceAngle;
    const endAngle = startAngle + sliceAngle;
    const color = SLICE_COLORS[i % SLICE_COLORS.length];

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, startAngle, endAngle);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();

    if (count <= 200) {
      ctx.lineWidth = count > 80 ? 2.5 : 5;
      ctx.strokeStyle = '#050814';
      ctx.stroke();
    }

    const shouldDrawText =
      count <= 120 ||
      (count <= 260 && i % 2 === 0) ||
      (count > 260 && i % Math.ceil(count / 120) === 0);

    if (shouldDrawText) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(startAngle + sliceAngle / 2);

      const fontSize =
        count <= 12
          ? 56
          : count <= 28
          ? 46
          : count <= 60
          ? 36
          : count <= 140
          ? 28
          : 23;
      ctx.font = `900 ${fontSize}px "Plus Jakarta Sans", Arial, sans-serif`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';

      const label = list[i];
      const maxChars = count > 80 ? 11 : 16;
      const displayText = label.length > maxChars ? `${label.slice(0, maxChars - 1)}…` : label;

      // Strong dark navy/black outline + crisp shadow for 100% livestream contrast
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.lineWidth = Math.max(5, Math.round(fontSize * 0.22));
      ctx.strokeStyle = '#050814';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
      ctx.shadowBlur = Math.max(4, Math.round(fontSize * 0.16));
      ctx.shadowOffsetX = 1.5;
      ctx.shadowOffsetY = 2;
      ctx.strokeText(displayText, radius - 52, 0);

      // Pure crisp white fill
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(displayText, radius - 52, 0);
      ctx.restore();
    }
  }

  // Crisp dark outer edge ring to lock slice contrast (zero milky white wash)
  ctx.strokeStyle = '#050814';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 2, 0, Math.PI * 2);
  ctx.stroke();
}

function paintAvatarMedallionCanvas(
  canvas: HTMLCanvasElement,
  avatarImg: HTMLImageElement | null,
  channelName: string
) {
  const size = canvas.width;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = '#090B14';
  ctx.fillRect(0, 0, size, size);

  if (avatarImg) {
    ctx.drawImage(avatarImg, 0, 0, size, size);
  } else {
    ctx.fillStyle = '#FF0033';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 72px "Outfit", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(channelName.slice(0, 2).toUpperCase(), size / 2, size / 2);
  }
}

interface RoletaSceneEngine {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  envTex: THREE.Texture;
  wheelGroup: THREE.Group;
  flapperPivot: THREE.Group;
  pointerSpotlight: THREE.SpotLight;
  faceCanvas: HTMLCanvasElement;
  faceTex: THREE.CanvasTexture;
  avatarCanvas: HTMLCanvasElement;
  avatarTex: THREE.CanvasTexture;
  pegsMesh: THREE.InstancedMesh | null;
  pegCount: number;
  confettiMesh: THREE.InstancedMesh;
  confettiPool: ConfettiPiece[];
  confettiActive: boolean;
  isSoftwareGl: boolean;
}

export const RoletaGame: React.FC = () => {
  const {
    participants,
    hubConfig,
    autoRemoveWinner,
    removeParticipantByName,
    gameStartSignal,
    loadSampleParticipants,
    fullBoardMode,
  } = useHub();

  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RoletaSceneEngine | null>(null);
  const participantsRef = useRef<string[]>(participants);

  const rotationRef = useRef<number>(0);
  const spinningRef = useRef<boolean>(false);
  const pausedRef = useRef<boolean>(false);
  const wheelOffRef = useRef<boolean>(false);
  const spinParamsRef = useRef<SpinParams | null>(null);
  const lastSliceIdxRef = useRef<number>(-1);
  const lastPegIdxRef = useRef<number>(-1);
  const flapperAngleRef = useRef<number>(0);
  const flapperVelRef = useRef<number>(0);
  const camZoomHoldRef = useRef<number>(0);
  const lastHandledNonceRef = useRef<number>(0);
  const lastUiSyncRef = useRef<number>(0);

  const [isSpinning, setIsSpinning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [wheelOff, setWheelOff] = useState(false);
  const [spinDuration, setSpinDuration] = useState<number>(7);
  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const [winner, setWinner] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    participantsRef.current = participants;
  }, [participants]);

  useEffect(() => {
    wheelOffRef.current = wheelOff;
  }, [wheelOff]);

  const getIndexAtPointer = useCallback((rotZ: number, countOverride?: number) => {
    const count = Math.max(1, countOverride ?? participantsRef.current.length);
    const sliceAngle = (Math.PI * 2) / count;
    // Wheel face drawn on Canvas2D rotated by +rotZ in XY plane -> top (+Y) corresponds to canvasAngle = rotZ - PI/2
    const canvasAngleAtTop =
      (((rotZ - Math.PI / 2) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    return Math.floor(canvasAngleAtTop / sliceAngle) % count;
  }, []);

  const trigger3DConfetti = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.confettiActive = true;
    for (let i = 0; i < CONFETTI_COUNT; i++) {
      const p = engine.confettiPool[i];
      p.active = true;
      p.x = (Math.random() - 0.5) * 1.4;
      p.y = (Math.random() - 0.3) * 1.4;
      p.z = 0.65 + Math.random() * 0.4;
      const angle = Math.random() * Math.PI * 2;
      const speed = 3.2 + Math.random() * 6.4;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed * 0.8 + 4.2;
      p.vz = 1.6 + Math.random() * 3.8;
      p.rx = Math.random() * Math.PI;
      p.ry = Math.random() * Math.PI;
      p.rz = Math.random() * Math.PI;
      p.vrx = (Math.random() - 0.5) * 14;
      p.vry = (Math.random() - 0.5) * 14;
      p.vrz = (Math.random() - 0.5) * 14;
      p.life = 0;
      p.maxLife = 2.4 + Math.random() * 1.4;
    }
  }, []);

  const rebuildWheelPegs = useCallback((engine: RoletaSceneEngine, participantCount: number) => {
    if (engine.pegsMesh) {
      engine.pegsMesh.geometry.dispose();
      (engine.pegsMesh.material as THREE.Material).dispose();
      engine.wheelGroup.remove(engine.pegsMesh);
      engine.pegsMesh = null;
    }

    const pegCount = Math.min(Math.max(participantCount, 16), 48);
    engine.pegCount = pegCount;

    const pegGeo = new THREE.CylinderGeometry(0.068, 0.082, 0.34, 10);
    pegGeo.rotateX(Math.PI / 2);
    const pegMat = new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      metalness: 0.94,
      roughness: 0.14,
      clearcoat: 0.7,
    });
    const pegs = new THREE.InstancedMesh(pegGeo, pegMat, pegCount);
    const pegRadius = WHEEL_RADIUS + 0.12;
    const c = new THREE.Color();

    for (let i = 0; i < pegCount; i++) {
      const angle = (i * Math.PI * 2) / pegCount;
      _pos.set(Math.cos(angle) * pegRadius, Math.sin(angle) * pegRadius, 0.24);
      _quat.identity();
      _scale.set(1, 1, 1);
      _mat4.compose(_pos, _quat, _scale);
      pegs.setMatrixAt(i, _mat4);
      c.set(i % 2 === 0 ? '#FFF7D6' : '#F5B800');
      pegs.setColorAt(i, c);
    }
    pegs.computeBoundingSphere();
    if (pegs.instanceColor) pegs.instanceColor.needsUpdate = true;

    engine.wheelGroup.add(pegs);
    engine.pegsMesh = pegs;
  }, []);

  // Initialize 3D Three.js Stage once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = createStudioRenderer(container, isSoftwareGl, { alpha: true, exposure: 1.0 });
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const envTex = setupStudioEnvironment(renderer, scene);

    const aspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(42, aspect, 0.2, 100);
    camera.position.set(0, -1.35, 9.6);
    camera.lookAt(0, 0.12, 0);

    // 3-Point Warm Gold + Cool Broadcast Lighting Rig (angled to keep slice face vivid, zero milky glare)
    const hemiLight = new THREE.HemisphereLight('#CBD5E1', '#050814', 0.7);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFF7E0', 1.85);
    keyLight.position.set(6.5, 7.5, 7.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#FF0033', 1.45);
    rimLight.position.set(-6.0, -4.0, 4.0);
    scene.add(rimLight);

    const cyanAccentLight = new THREE.PointLight('#06B6D4', 3.0, 16);
    cyanAccentLight.position.set(4.5, -3.5, 4.5);
    scene.add(cyanAccentLight);

    // Dynamic Drama Spotlight focused on top gold pointer for final slow-down & reveal
    const pointerSpotlight = new THREE.SpotLight('#FDE047', 0.8, 18, Math.PI / 5.5, 0.55, 1.2);
    pointerSpotlight.position.set(0, 6.2, 5.5);
    pointerSpotlight.target.position.set(0, WHEEL_RADIUS + 0.1, 0.2);
    scene.add(pointerSpotlight);
    scene.add(pointerSpotlight.target);

    // Main Wheel Assembly Group (rotates around Z)
    const wheelGroup = new THREE.Group();
    scene.add(wheelGroup);

    // Extruded Drum Backing Cylinder (gives wheel true 3D thickness)
    const drumGeo = new THREE.CylinderGeometry(WHEEL_RADIUS + 0.26, WHEEL_RADIUS + 0.34, 0.44, 64);
    drumGeo.rotateX(Math.PI / 2);
    const drumMat = new THREE.MeshPhysicalMaterial({
      color: '#111827',
      metalness: 0.78,
      roughness: 0.28,
      clearcoat: 0.4,
    });
    const drumMesh = new THREE.Mesh(drumGeo, drumMat);
    drumMesh.position.z = -0.22;
    drumMesh.receiveShadow = true;
    wheelGroup.add(drumMesh);

    // Brushed Metallic Gold Outer Rim Bezel
    const goldRimMat = new THREE.MeshPhysicalMaterial({
      color: '#F5B800',
      metalness: 0.94,
      roughness: 0.16,
      anisotropy: 0.8,
      clearcoat: 0.65,
    });
    const outerTorus = new THREE.Mesh(
      new THREE.TorusGeometry(WHEEL_RADIUS + 0.14, 0.16, 20, 72),
      goldRimMat
    );
    outerTorus.position.z = 0.04;
    outerTorus.castShadow = !isSoftwareGl;
    wheelGroup.add(outerTorus);

    // Subtle Inner Neon Accent Ring
    const neonRing = new THREE.Mesh(
      new THREE.TorusGeometry(WHEEL_RADIUS + 0.3, 0.045, 12, 72),
      new THREE.MeshStandardMaterial({
        color: '#FF0033',
        emissive: '#FF0033',
        emissiveIntensity: 1.4,
        roughness: 0.25,
      })
    );
    neonRing.position.z = -0.04;
    wheelGroup.add(neonRing);

    // High-Res Dynamic Slice Face Disc
    const faceCanvas = document.createElement('canvas');
    faceCanvas.width = 2048;
    faceCanvas.height = 2048;
    paintWheelFaceCanvas(faceCanvas, participantsRef.current);
    const faceTex = new THREE.CanvasTexture(faceCanvas);
    faceTex.colorSpace = THREE.SRGBColorSpace;
    faceTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const faceDisc = new THREE.Mesh(
      new THREE.CircleGeometry(WHEEL_RADIUS, 72),
      new THREE.MeshStandardMaterial({
        map: faceTex,
        roughness: 0.94,
        metalness: 0.0,
        envMapIntensity: 0.06,
      })
    );
    faceDisc.position.z = 0.02;
    faceDisc.receiveShadow = true;
    wheelGroup.add(faceDisc);

    // 3D Center Hub Medallion with YouTube Avatar
    const hubBezel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.84, 0.36, 40),
      goldRimMat
    );
    hubBezel.rotation.x = Math.PI / 2;
    hubBezel.position.z = 0.14;
    hubBezel.castShadow = !isSoftwareGl;
    wheelGroup.add(hubBezel);

    const hubRedRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.06, 14, 48),
      new THREE.MeshStandardMaterial({
        color: '#FF0033',
        emissive: '#FF0033',
        emissiveIntensity: 0.9,
        roughness: 0.25,
      })
    );
    hubRedRing.position.z = 0.31;
    wheelGroup.add(hubRedRing);

    const avatarCanvas = document.createElement('canvas');
    avatarCanvas.width = 512;
    avatarCanvas.height = 512;
    paintAvatarMedallionCanvas(avatarCanvas, null, hubConfig.channelName);
    const avatarTex = new THREE.CanvasTexture(avatarCanvas);
    avatarTex.colorSpace = THREE.SRGBColorSpace;
    avatarTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const avatarCap = new THREE.Mesh(
      new THREE.CircleGeometry(0.68, 48),
      new THREE.MeshStandardMaterial({
        map: avatarTex,
        roughness: 0.26,
        metalness: 0.06,
      })
    );
    avatarCap.position.z = 0.33;
    wheelGroup.add(avatarCap);

    // Top 3D Pointer Flapper Assembly (stationary mount, hinged flapper)
    const flapperMount = new THREE.Group();
    flapperMount.position.set(0, WHEEL_RADIUS + 0.56, 0.32);
    scene.add(flapperMount);

    const mountBracket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 0.24, 24),
      goldRimMat
    );
    mountBracket.rotation.x = Math.PI / 2;
    flapperMount.add(mountBracket);

    const flapperPivot = new THREE.Group();
    flapperMount.add(flapperPivot);

    const flapperShape = new THREE.Shape();
    flapperShape.moveTo(0, -0.78);
    flapperShape.lineTo(-0.24, 0.08);
    flapperShape.quadraticCurveTo(0, 0.22, 0.24, 0.08);
    flapperShape.closePath();

    const flapperGeo = new THREE.ExtrudeGeometry(flapperShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.03,
      bevelThickness: 0.03,
    });
    flapperGeo.translate(0, 0, -0.07);

    const flapperMesh = new THREE.Mesh(flapperGeo, goldRimMat);
    flapperMesh.castShadow = !isSoftwareGl;
    flapperPivot.add(flapperMesh);

    const flapperJewel = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 14, 12),
      new THREE.MeshStandardMaterial({
        color: '#FF0033',
        emissive: '#FF0033',
        emissiveIntensity: 1.2,
        roughness: 0.2,
      })
    );
    flapperJewel.position.set(0, -0.02, 0.11);
    flapperPivot.add(flapperJewel);

    // 3D WebGL Confetti Burst InstancedMesh
    const confettiGeo = new THREE.BoxGeometry(0.16, 0.08, 0.02);
    const confettiMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.3,
      metalness: 0.55,
    });
    const confettiMesh = new THREE.InstancedMesh(confettiGeo, confettiMat, CONFETTI_COUNT);
    confettiMesh.frustumCulled = false;
    const confettiColor = new THREE.Color();
    const confettiPool: ConfettiPiece[] = Array.from({ length: CONFETTI_COUNT }, (_, idx) => {
      confettiColor.set(SLICE_COLORS[idx % SLICE_COLORS.length]);
      confettiMesh.setColorAt(idx, confettiColor);
      return {
        active: false,
        x: 0,
        y: -30,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        life: 0,
        maxLife: 3,
      };
    });
    if (confettiMesh.instanceColor) confettiMesh.instanceColor.needsUpdate = true;

    _pos.set(0, -40, 0);
    _quat.identity();
    _scale.set(0.001, 0.001, 0.001);
    _mat4.compose(_pos, _quat, _scale);
    for (let i = 0; i < CONFETTI_COUNT; i++) {
      confettiMesh.setMatrixAt(i, _mat4);
    }
    scene.add(confettiMesh);

    const engine: RoletaSceneEngine = {
      scene,
      camera,
      renderer,
      envTex,
      wheelGroup,
      flapperPivot,
      pointerSpotlight,
      faceCanvas,
      faceTex,
      avatarCanvas,
      avatarTex,
      pegsMesh: null,
      pegCount: 24,
      confettiMesh,
      confettiPool,
      confettiActive: false,
      isSoftwareGl,
    };

    engineRef.current = engine;
    rebuildWheelPegs(engine, participantsRef.current.length);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    let resizeRafId = 0;
    let lastResizeW = 0;
    let lastResizeH = 0;
    const handleResize = () => {
      if (!container || wheelOffRef.current) return;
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
    let lastNow = performance.now();

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const rawDt = (now - lastNow) / 1000;
      lastNow = now;
      const dt = Math.min(rawDt, 0.05);

      if (!wheelOffRef.current) {
        let zoomDrama = 0;

        // Advance Wheel Spin Physics
        if (spinningRef.current && !pausedRef.current && spinParamsRef.current) {
          const params = spinParamsRef.current;
          params.elapsedMs += dt * 1000;
          const progress = Math.min(1, params.elapsedMs / params.durationMs);

          // Smooth deceleration tuned for 4s up to 60s
          const eased = 1 - Math.pow(1 - progress, 3.6);
          const currentAngle =
            params.startAngle + (params.targetAngle - params.startAngle) * eased;
          rotationRef.current = currentAngle;

          // Compute dynamic slow-down camera zoom & rising suspense tone
          if (progress > 0.66) {
            zoomDrama = THREE.MathUtils.smoothstep(progress, 0.66, 0.99);
            if (progress < 0.97) {
              audioEngine.playSuspenseRise(zoomDrama);
            }
          }

          // Check slice & peg crossing for speed-synced mechanical peg click & 3D flapper bounce
          const sliceIdx = getIndexAtPointer(currentAngle);
          const pegIdx = Math.floor(
            ((((currentAngle - Math.PI / 2) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) /
              ((Math.PI * 2) / engine.pegCount)
          );

          if (pegIdx !== lastPegIdxRef.current) {
            lastPegIdxRef.current = pegIdx;
            flapperVelRef.current = -15.5;
            audioEngine.playPegClick(0.75 + (1 - progress) * 0.72);
          } else if (sliceIdx !== lastSliceIdxRef.current) {
            lastSliceIdxRef.current = sliceIdx;
            audioEngine.playPegClick(0.72 + (1 - progress) * 0.6);
          }

          if (now - lastUiSyncRef.current > 100) {
            lastUiSyncRef.current = now;
            const rem = Math.max(0, (params.durationMs - params.elapsedMs) / 1000);
            setRemainingSec(Math.round(rem * 10) / 10);
          }

          if (progress >= 1) {
            spinningRef.current = false;
            pausedRef.current = false;
            spinParamsRef.current = null;
            setIsSpinning(false);
            setIsPaused(false);
            setRemainingSec(null);

            const winningIdx = getIndexAtPointer(rotationRef.current);
            const winningName = participantsRef.current[winningIdx] || null;
            if (winningName) {
              camZoomHoldRef.current = 1.8;
              trigger3DConfetti();
              window.setTimeout(() => {
                setWinner(winningName);
              }, 420);
            }
          }
        } else if (camZoomHoldRef.current > 0) {
          camZoomHoldRef.current = Math.max(0, camZoomHoldRef.current - dt);
          zoomDrama = Math.min(1, camZoomHoldRef.current * 0.85);
        }

        // Dynamic Camera Zoom Choreography toward Top Pointer during final slow-down
        if (zoomDrama > 0.001) {
          _camTargetPos.set(
            0,
            THREE.MathUtils.lerp(-1.35, 1.9, zoomDrama),
            THREE.MathUtils.lerp(9.6, 5.55, zoomDrama)
          );
          _camTargetLook.set(
            0,
            THREE.MathUtils.lerp(0.12, 2.55, zoomDrama),
            THREE.MathUtils.lerp(0, 0.25, zoomDrama)
          );
        } else if (spinningRef.current && !pausedRef.current) {
          const sway = Math.sin(now * 0.0016) * 0.2;
          _camTargetPos.set(sway, -1.15, 9.25);
          _camTargetLook.set(0, 0.16, 0);
        } else {
          _camTargetPos.set(0, -1.35, 9.6);
          _camTargetLook.set(0, 0.12, 0);
        }

        const camLambda = isSoftwareGl ? 9 : 3.8;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTargetPos.x, camLambda, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTargetPos.y, camLambda, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTargetPos.z, camLambda, dt);
        _camLookCurrent.x = THREE.MathUtils.damp(_camLookCurrent.x, _camTargetLook.x, camLambda, dt);
        _camLookCurrent.y = THREE.MathUtils.damp(_camLookCurrent.y, _camTargetLook.y, camLambda, dt);
        _camLookCurrent.z = THREE.MathUtils.damp(_camLookCurrent.z, _camTargetLook.z, camLambda, dt);
        camera.lookAt(_camLookCurrent);

        // Ramp top gold pointer spotlight during zoom drama
        engine.pointerSpotlight.intensity = THREE.MathUtils.damp(
          engine.pointerSpotlight.intensity,
          0.9 + zoomDrama * 7.5,
          6,
          dt
        );

        // Second-order Spring Physics for 3D Pointer Flapper
        if (!pausedRef.current) {
          const stiffness = 240;
          const damping = 18;
          const accel = -stiffness * flapperAngleRef.current - damping * flapperVelRef.current;
          flapperVelRef.current += accel * dt;
          flapperAngleRef.current = THREE.MathUtils.clamp(
            flapperAngleRef.current + flapperVelRef.current * dt,
            -0.65,
            0.35
          );
          engine.flapperPivot.rotation.z = flapperAngleRef.current;
        }

        // Apply wheel angle
        engine.wheelGroup.rotation.z = rotationRef.current;

        // Update 3D Confetti Burst if active
        if (engine.confettiActive) {
          let anyAlive = false;
          for (let i = 0; i < CONFETTI_COUNT; i++) {
            const p = engine.confettiPool[i];
            if (!p.active) continue;
            p.life += dt;
            if (p.life >= p.maxLife) {
              p.active = false;
              _pos.set(0, -40, 0);
              _quat.identity();
              _scale.set(0.001, 0.001, 0.001);
              _mat4.compose(_pos, _quat, _scale);
              engine.confettiMesh.setMatrixAt(i, _mat4);
              continue;
            }
            anyAlive = true;
            p.vy -= 9.2 * dt;
            p.vx *= 1 - 0.85 * dt;
            p.vz *= 1 - 0.85 * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.z += p.vz * dt;
            p.rx += p.vrx * dt;
            p.ry += p.vry * dt;
            p.rz += p.vrz * dt;

            const fade = p.life > p.maxLife * 0.75 ? 1 - (p.life - p.maxLife * 0.75) / (p.maxLife * 0.25) : 1;
            _pos.set(p.x, p.y, p.z);
            _euler.set(p.rx, p.ry, p.rz);
            _quat.setFromEuler(_euler);
            _scale.set(fade, fade, fade);
            _mat4.compose(_pos, _quat, _scale);
            engine.confettiMesh.setMatrixAt(i, _mat4);
          }
          engine.confettiMesh.instanceMatrix.needsUpdate = true;
          engine.confettiActive = anyAlive;
        }

        renderer.render(scene, camera);
      }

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
      window.removeEventListener('resize', scheduleResize);
      if (resizeRafId) window.cancelAnimationFrame(resizeRafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      disposeObject3D(scene);
      envTex.dispose();
      faceTex.dispose();
      avatarTex.dispose();
      renderer.dispose();
      engineRef.current = null;
    };
  }, [getIndexAtPointer, rebuildWheelPegs, trigger3DConfetti]);

  // Repaint wheel face & rebuild 3D pegs when participants change
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    paintWheelFaceCanvas(engine.faceCanvas, participants);
    engine.faceTex.needsUpdate = true;
    rebuildWheelPegs(engine, participants.length);
  }, [participants, rebuildWheelPegs]);

  // Repaint 3D center hub avatar when branding updates
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    let active = true;

    loadSafeImage(hubConfig.avatarUrl, '/assets/kuya_rey_avatar.png').then((img) => {
      if (!active || !engineRef.current) return;
      paintAvatarMedallionCanvas(engine.avatarCanvas, img, hubConfig.channelName);
      engine.avatarTex.needsUpdate = true;
    });

    return () => {
      active = false;
    };
  }, [hubConfig.avatarUrl, hubConfig.channelName]);

  // Trigger resize once when toggling Wheel back ON
  useEffect(() => {
    if (!wheelOff && engineRef.current && mountRef.current) {
      const container = mountRef.current;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      engineRef.current.camera.aspect = w / h;
      engineRef.current.camera.updateProjectionMatrix();
      engineRef.current.renderer.setSize(w, h, false);
    }
  }, [wheelOff]);

  const startSpin = useCallback(() => {
    if (spinningRef.current || participants.length === 0) return;

    if (wheelOff) setWheelOff(false);

    spinningRef.current = true;
    pausedRef.current = false;
    setIsSpinning(true);
    setIsPaused(false);
    setWinner(null);

    const startAngle = rotationRef.current;
    const baseRevs = Math.max(6, Math.round(spinDuration * 1.05));
    const extraSpins = (baseRevs + Math.floor(Math.random() * 4)) * Math.PI * 2;
    const randomOffset = Math.random() * Math.PI * 2;
    const durationMs = spinDuration * 1000;

    spinParamsRef.current = {
      startAngle,
      targetAngle: startAngle + extraSpins + randomOffset,
      durationMs,
      elapsedMs: 0,
    };

    lastSliceIdxRef.current = -1;
    lastPegIdxRef.current = -1;
    setRemainingSec(spinDuration);
  }, [participants.length, spinDuration, wheelOff]);

  const togglePause = useCallback(() => {
    if (!spinningRef.current || !spinParamsRef.current) return;
    const nextPaused = !pausedRef.current;
    pausedRef.current = nextPaused;
    setIsPaused(nextPaused);
  }, []);

  const stopSpin = useCallback(() => {
    spinningRef.current = false;
    pausedRef.current = false;
    spinParamsRef.current = null;
    flapperAngleRef.current = 0;
    flapperVelRef.current = 0;
    setIsSpinning(false);
    setIsPaused(false);
    setRemainingSec(null);
  }, []);

  const toggleWheelOff = useCallback(() => {
    setWheelOff((prev) => {
      const next = !prev;
      if (next && spinningRef.current) {
        stopSpin();
      }
      return next;
    });
  }, [stopSpin]);

  useEffect(() => {
    if (
      gameStartSignal &&
      gameStartSignal.game === 'roleta' &&
      gameStartSignal.nonce !== lastHandledNonceRef.current
    ) {
      lastHandledNonceRef.current = gameStartSignal.nonce;
      startSpin();
    }
  }, [gameStartSignal, startSpin]);

  const handleCloseModal = () => {
    if (winner && autoRemoveWinner) {
      removeParticipantByName(winner);
    }
    setWinner(null);
  };

  const handleNewGame = useCallback(() => {
    stopSpin();
    rotationRef.current = 0;
    lastSliceIdxRef.current = -1;
    lastPegIdxRef.current = -1;
    if (engineRef.current) {
      engineRef.current.wheelGroup.rotation.z = 0;
      engineRef.current.flapperPivot.rotation.z = 0;
    }
    setWinner(null);
    setWheelOff(false);
    audioEngine.playBrushPop(1.08);
  }, [stopSpin]);

  return (
    <div className="flex flex-col items-center justify-between gap-5 h-full">
      {/* Top Game Controls Bar */}
      <div className="w-full flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            3D Roleta Giveaway
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            3D metallic wheel scaled for{' '}
            <span className="font-mono-tabular text-[#F5B800] font-bold">
              {participants.length}
            </span>{' '}
            {participants.length === 1 ? 'participant' : 'participants'}
            {remainingSec !== null && (
              <>
                <span className="mx-1.5 text-slate-500">·</span>
                <span className="font-mono-tabular font-bold text-[#06B6D4]">
                  {isPaused ? `PAUSED (${remainingSec.toFixed(1)}s)` : `${remainingSec.toFixed(1)}s`}
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Duration Selector (4s, 7s, 11s, 30s, 1m) */}
          <div className="flex items-center gap-1 bg-[#090B14]/80 border border-white/10 rounded-xl p-1">
            {DURATION_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={isSpinning}
                onClick={() => setSpinDuration(opt.value)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                  spinDuration === opt.value
                    ? 'bg-[#F5B800] text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* SPIN Button */}
          <button
            type="button"
            disabled={isSpinning || participants.length === 0 || wheelOff}
            onClick={startSpin}
            className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#FF0033] to-[#D90429] hover:brightness-110 disabled:opacity-40 text-white text-xs sm:text-sm font-extrabold shadow-[0_0_24px_rgba(255,0,51,0.45)] transition-all cursor-pointer whitespace-nowrap"
          >
            {isSpinning && !isPaused ? (
              <>
                <RotateCw className="w-4 h-4 animate-spin" />
                <span>Spinning...</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>SPIN THE WHEEL</span>
              </>
            )}
          </button>

          {/* PAUSE / RESUME Button */}
          <button
            type="button"
            disabled={!isSpinning}
            onClick={togglePause}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:opacity-35 whitespace-nowrap ${
              isPaused
                ? 'bg-[#06B6D4] border-[#67E8F9] text-slate-950 shadow-[0_0_18px_rgba(6,182,212,0.45)]'
                : 'bg-[#171D34] hover:bg-[#222A4A] border-[#F5B800]/40 text-[#FDE047]'
            }`}
          >
            {isPaused ? <Play className="w-4 h-4 fill-current" /> : <Pause className="w-4 h-4" />}
            <span>{isPaused ? 'RESUME' : 'PAUSE'}</span>
          </button>

          {/* STOP Button */}
          <button
            type="button"
            disabled={!isSpinning}
            onClick={stopSpin}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-red-500/20 hover:bg-red-500/35 disabled:opacity-35 border border-red-500/50 text-red-200 text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
            <span>STOP</span>
          </button>

          {/* WHEEL OFF / TOGGLE Switch */}
          <button
            type="button"
            onClick={toggleWheelOff}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
              wheelOff
                ? 'bg-[#8B5CF6] border-[#A78BFA] text-white shadow-[0_0_18px_rgba(139,92,246,0.45)]'
                : 'bg-[#171D34] hover:bg-[#222A4A] border-white/15 text-slate-200'
            }`}
          >
            {wheelOff ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            <span>{wheelOff ? 'WHEEL ON' : 'WHEEL OFF'}</span>
          </button>

          {/* Prominent NEW GAME Button */}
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

      {/* 3D WebGL Wheel Container (kept mounted when hidden so WebGL context stays alive) */}
      <div
        onClick={isSpinning ? togglePause : startSpin}
        title={isSpinning ? 'Click to pause/resume' : 'Click to spin the 3D wheel'}
        className={`relative flex items-center justify-center w-full ${
          fullBoardMode ? 'max-w-[740px]' : 'max-w-[580px]'
        } aspect-square my-auto cursor-pointer ${
          wheelOff || participants.length === 0 ? 'hidden' : 'block'
        }`}
      >
        <div ref={mountRef} className="w-full h-full" />

        {contextLost && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#090B14]/90 rounded-2xl text-sm font-semibold text-amber-300">
            Restoring 3D wheel graphics...
          </div>
        )}
      </div>

      {/* Standby Break Screen when WHEEL OFF */}
      {wheelOff && (
        <div className="flex-1 min-h-[400px] w-full flex flex-col items-center justify-center text-center border border-[#F5B800]/30 rounded-2xl p-8 bg-gradient-to-b from-[#12162A]/90 to-[#090B14]/95 shadow-inner gap-5">
          <div className="relative w-32 h-32 flex items-center justify-center">
            <div
              className="absolute inset-0 rounded-full animate-ring-spin"
              style={{
                background:
                  'conic-gradient(from 0deg, #FF0033, #F5B800, #06B6D4, #F5B800, #FF0033)',
                padding: '3.5px',
              }}
            >
              <div className="w-full h-full rounded-full bg-[#090B14]" />
            </div>
            <div className="relative w-[116px] h-[116px] rounded-full overflow-hidden border-2 border-white/20 bg-[#090B14]">
              <img
                src={hubConfig.avatarUrl}
                alt={hubConfig.channelName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = '/assets/kuya_rey_avatar.png';
                }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F5B800]">
              <Youtube className="w-4 h-4 text-[#FF0033]" />
              <span>Standby / Break Screen</span>
            </div>
            <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
              {hubConfig.channelName} — Quick Break
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 max-w-md mx-auto">
              The wheel is hidden while chatting with viewers. Your{' '}
              <span className="font-mono-tabular font-bold text-[#06B6D4]">
                {participants.length}
              </span>{' '}
              entries are safely queued for the next round.
            </p>
          </div>

          <button
            type="button"
            onClick={toggleWheelOff}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F5B800] hover:bg-[#eab308] text-slate-950 text-sm font-extrabold transition-colors cursor-pointer"
          >
            <Eye className="w-4 h-4" />
            <span>Show Roleta Wheel</span>
          </button>
        </div>
      )}

      {/* Empty Participants State */}
      {!wheelOff && participants.length === 0 && (
        <div className="flex-1 min-h-[400px] w-full flex flex-col items-center justify-center text-center border border-dashed border-white/15 rounded-2xl p-8 bg-[#090B14]/40">
          <Users className="w-10 h-10 text-[#06B6D4] mb-3" />
          <h3 className="font-display text-xl font-bold text-white mb-1">
            Add Viewers to Spin the Wheel
          </h3>
          <p className="text-sm text-slate-400 max-w-md mb-4">
            Paste names in the Sulatan ng Pangalan sidebar or type{' '}
            <span className="font-mono-tabular text-[#06B6D4]">add Juan, Maria</span> in the
            command bar.
          </p>
          <button
            type="button"
            onClick={loadSampleParticipants}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F5B800] text-slate-950 text-sm font-bold cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Load Sample Participants</span>
          </button>
        </div>
      )}

      <WinnerModal
        winner={winner}
        gameLabel="Roleta"
        onClose={handleCloseModal}
        onRemoveWinner={(name) => removeParticipantByName(name)}
        onNewGame={handleNewGame}
      />
    </div>
  );
};
