import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Camera,
  Flag,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Timer,
  Trophy,
  Users,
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

type CameraPreset = 'leader' | 'side' | 'finish' | 'podium';

interface DuckState {
  name: string;
  laneNumber: number;
  x: number;
  y: number;
  z: number;
  speed: number;
  targetSpeed: number;
  surgeTimer: number;
  bobPhase: number;
  wingPhase: number;
  bodyColor: THREE.Color;
  hatColor: THREE.Color;
  finishedRank: number | null;
  podiumSlot: 1 | 2 | 3 | null;
  sprite: THREE.Sprite;
  badgeBaseY: number;
}

interface FoamParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
}

const DUCK_COLORS = [
  '#FACC15',
  '#FDE047',
  '#FB923C',
  '#38BDF8',
  '#F472B6',
  '#A78BFA',
  '#34D399',
];

const HAT_COLORS = ['#FF0033', '#06B6D4', '#8B5CF6', '#10B981', '#F97316', '#EC4899'];

const DURATION_OPTIONS = [
  { label: '15s', value: 15, courseLength: 105 },
  { label: '30s', value: 30, courseLength: 180 },
  { label: '1m', value: 60, courseLength: 280 },
];

const CAMERA_PRESETS: { id: CameraPreset; label: string }[] = [
  { id: 'leader', label: 'Follow Leader Cam' },
  { id: 'side', label: 'Broadcast Side View' },
  { id: 'finish', label: 'Finish Line Cam' },
  { id: 'podium', label: '3D Podium Cam' },
];

const MAX_FOAM_PARTICLES = 420;

// Module-scope reusable scratch objects (zero GC in render loop)
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _mat4 = new THREE.Matrix4();
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _camLookCurrent = new THREE.Vector3(6, 1.1, 0);

function createDuckBodyGeometry(): THREE.BufferGeometry {
  // Sculpted teardrop body rotated onto X axis via LatheGeometry around Y, then rotated
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.78),
    new THREE.Vector2(0.28, -0.68),
    new THREE.Vector2(0.46, -0.38),
    new THREE.Vector2(0.54, 0.0),
    new THREE.Vector2(0.5, 0.36),
    new THREE.Vector2(0.36, 0.62),
    new THREE.Vector2(0.14, 0.78),
    new THREE.Vector2(0.0, 0.84),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.rotateZ(-Math.PI / 2); // Align nose toward +X
  geo.scale(1.0, 0.78, 0.88);
  geo.computeVertexNormals();
  return geo;
}

function createDuckTailGeometry(): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(0.22, 0.45, 10);
  geo.rotateZ(Math.PI * 0.32);
  return geo;
}

function createDuckWingGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(-0.22, 0.14, -0.52, 0.06);
  shape.quadraticCurveTo(-0.34, -0.14, 0.05, -0.12);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.02,
    bevelThickness: 0.02,
  });
  geo.translate(0, 0, -0.03);
  return geo;
}

function createDuckBeakGeometry(): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(0.14, 0.34, 12);
  geo.rotateZ(-Math.PI / 2);
  geo.scale(1.0, 0.56, 1.1);
  return geo;
}

function createCheckerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const sq = 32;
    for (let y = 0; y < canvas.height; y += sq) {
      for (let x = 0; x < canvas.width; x += sq) {
        const dark = ((x / sq) + (y / sq)) % 2 === 0;
        ctx.fillStyle = dark ? '#090B14' : '#F8FAFC';
        ctx.fillRect(x, y, sq, sq);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createPodiumPlaqueTexture(rankText: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0B1124';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 10;
    ctx.strokeRect(6, 6, 244, 116);
    ctx.fillStyle = accentHex;
    ctx.font = '900 58px "Outfit", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rankText, 128, 66);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNameBadgeSprite(
  name: string,
  laneNumber: number,
  accentHex: string,
  maxAniso: number
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 300;
  canvas.height = 68;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 300, 68);

    // Pill backdrop
    ctx.fillStyle = 'rgba(9, 11, 20, 0.92)';
    ctx.beginPath();
    ctx.roundRect(6, 8, 288, 50, 25);
    ctx.fill();

    // Accent border
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = accentHex;
    ctx.beginPath();
    ctx.roundRect(6, 8, 288, 50, 25);
    ctx.stroke();

    // Numbered duck badge on left (#1, #2, ...)
    const numStr = `#${laneNumber}`;
    const pillW = numStr.length >= 4 ? 68 : 54;
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.roundRect(14, 15, pillW, 36, 18);
    ctx.fill();

    ctx.fillStyle = '#090B14';
    ctx.font = '900 20px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(numStr, 14 + pillW / 2, 34);

    // Crisp name label
    const label = name.length > 13 ? `${name.slice(0, 12)}…` : name;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 23px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 24 + pillW, 34);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.9, 0.66, 1);
  return sprite;
}

function paintBannerCanvas(
  canvas: HTMLCanvasElement,
  channelName: string,
  bannerImg: HTMLImageElement | null,
  avatarImg: HTMLImageElement | null
) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, w, h);

  // Background gradient or channel banner
  if (bannerImg) {
    ctx.drawImage(bannerImg, 0, 0, w, h);
    ctx.fillStyle = 'rgba(9, 11, 20, 0.45)';
    ctx.fillRect(0, 0, w, h);
  } else {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#1E0816');
    grad.addColorStop(0.5, '#090B14');
    grad.addColorStop(1, '#082032');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  // Gold & Red neon frame
  ctx.strokeStyle = '#F5B800';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  // Checkered end blocks
  const sq = 24;
  for (let row = 0; row < Math.ceil(h / sq); row++) {
    for (let col = 0; col < 3; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#FFFFFF' : '#090B14';
      ctx.fillRect(14 + col * sq, row * sq, sq, sq);
      ctx.fillRect(w - 14 - (col + 1) * sq, row * sq, sq, sq);
    }
  }

  // Circular YouTube Avatar
  const avRadius = 74;
  const avCx = 190;
  const avCy = h / 2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(avCx, avCy, avRadius, 0, Math.PI * 2);
  ctx.clip();
  if (avatarImg) {
    ctx.drawImage(avatarImg, avCx - avRadius, avCy - avRadius, avRadius * 2, avRadius * 2);
  } else {
    ctx.fillStyle = '#FF0033';
    ctx.fillRect(avCx - avRadius, avCy - avRadius, avRadius * 2, avRadius * 2);
  }
  ctx.restore();

  ctx.strokeStyle = '#F5B800';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(avCx, avCy, avRadius, 0, Math.PI * 2);
  ctx.stroke();

  // Channel Title + Finish Label
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FDE047';
  ctx.font = '800 32px "Outfit", Arial, sans-serif';
  ctx.fillText('FINISH LINE • OFFICIAL STREAM RACE', 292, h * 0.34);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 58px "Outfit", Arial, sans-serif';
  ctx.fillText(channelName.toUpperCase().slice(0, 22), 292, h * 0.67);
}

interface SceneEngine {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  envTex: THREE.Texture;
  duckGroup: THREE.Group;
  sceneryGroup: THREE.Group;
  finishGroup: THREE.Group;
  waterUniforms: { uTime: { value: number } };
  waterMesh: THREE.Mesh;
  bedMesh: THREE.Mesh;
  bannerTex: THREE.CanvasTexture;
  bannerCanvas: HTMLCanvasElement;
  flagMesh: THREE.Mesh | null;
  instancedBodies: THREE.InstancedMesh | null;
  instancedTails: THREE.InstancedMesh | null;
  instancedHeads: THREE.InstancedMesh | null;
  instancedBeaks: THREE.InstancedMesh | null;
  instancedEyes: THREE.InstancedMesh | null;
  instancedHats: THREE.InstancedMesh | null;
  instancedWings: THREE.InstancedMesh | null;
  foamMesh: THREE.InstancedMesh;
  foamPool: FoamParticle[];
  foamCursor: number;
  duckGeometries: {
    body: THREE.BufferGeometry;
    tail: THREE.BufferGeometry;
    head: THREE.BufferGeometry;
    beak: THREE.BufferGeometry;
    eye: THREE.BufferGeometry;
    hat: THREE.BufferGeometry;
    wing: THREE.BufferGeometry;
  };
  duckMaterials: {
    body: THREE.MeshStandardMaterial;
    beak: THREE.MeshStandardMaterial;
    eye: THREE.MeshStandardMaterial;
    hat: THREE.MeshStandardMaterial;
  };
  isSoftwareGl: boolean;
}

export const DuckRaceGame: React.FC = () => {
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
  const engineRef = useRef<SceneEngine | null>(null);
  const ducksRef = useRef<DuckState[]>([]);

  const isRacingRef = useRef(false);
  const isPausedRef = useRef(false);
  const podiumPhaseRef = useRef(false);
  const cameraPresetRef = useRef<CameraPreset>('leader');
  const durationSecRef = useRef<number>(15);
  const courseLengthRef = useRef<number>(105);
  const elapsedSecRef = useRef<number>(0);
  const finishedOrderRef = useRef<string[]>([]);
  const lastQuackAtRef = useRef<number>(0);
  const lastUiSyncAtRef = useRef<number>(0);
  const lastHandledNonceRef = useRef<number>(0);
  const lastLeaderNameRef = useRef<string>('');
  const lastOvertakeSfxAtRef = useRef<number>(0);
  const overtakeZoomRef = useRef<number>(0);
  const winnerTimeoutRef = useRef<number | null>(null);

  const [isRacing, setIsRacing] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [raceDuration, setRaceDuration] = useState<number>(15);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('leader');
  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const [leaderName, setLeaderName] = useState<string>('');
  const [overtakeAlert, setOvertakeAlert] = useState<string | null>(null);
  const [podium, setPodium] = useState<string[]>([]);
  const [winner, setWinner] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const activeDurationMeta =
    DURATION_OPTIONS.find((d) => d.value === raceDuration) || DURATION_OPTIONS[0];

  useEffect(() => {
    cameraPresetRef.current = cameraPreset;
  }, [cameraPreset]);

  useEffect(() => {
    durationSecRef.current = activeDurationMeta.value;
    courseLengthRef.current = activeDurationMeta.courseLength;
  }, [activeDurationMeta]);

  const rebuildSceneryAndFinish = useCallback(
    (engine: SceneEngine, courseLen: number, duckCount: number) => {
      // Dispose previous scenery & finish meshes
      disposeObject3D(engine.sceneryGroup);
      engine.sceneryGroup.clear();
      disposeObject3D(engine.finishGroup);
      engine.finishGroup.clear();
      engine.flagMesh = null;

      const riverHalfWidth = Math.min(22, Math.max(9.5, 7.5 + Math.sqrt(Math.max(1, duckCount)) * 1.15));
      const totalSpanX = courseLen + 120;

      // Resize water & riverbed planes
      engine.waterMesh.geometry.dispose();
      engine.waterMesh.geometry = new THREE.PlaneGeometry(
        totalSpanX,
        riverHalfWidth * 2 + 2,
        140,
        24
      );
      engine.waterMesh.geometry.rotateX(-Math.PI / 2);
      engine.waterMesh.position.set(courseLen * 0.5, 0, 0);

      engine.bedMesh.geometry.dispose();
      engine.bedMesh.geometry = new THREE.PlaneGeometry(totalSpanX + 40, riverHalfWidth * 2 + 12);
      engine.bedMesh.geometry.rotateX(-Math.PI / 2);
      engine.bedMesh.position.set(courseLen * 0.5, -1.65, 0);

      // Extended grass / riverbank terrain on both sides (natural outdoor perimeter)
      const bankMat = new THREE.MeshStandardMaterial({
        color: '#11302B',
        roughness: 0.92,
        metalness: 0.04,
      });
      const shoreEdgeMat = new THREE.MeshStandardMaterial({
        color: '#3B4252',
        roughness: 0.85,
        metalness: 0.08,
      });

      [-1, 1].forEach((side) => {
        // Sloped stone shoreline
        const shoreGeo = new THREE.BoxGeometry(totalSpanX + 60, 1.8, 3.2);
        const shore = new THREE.Mesh(shoreGeo, shoreEdgeMat);
        shore.position.set(courseLen * 0.5, -0.35, side * (riverHalfWidth + 1.4));
        shore.receiveShadow = true;
        engine.sceneryGroup.add(shore);

        // Wide grassy bank extending out 90 units
        const grassGeo = new THREE.PlaneGeometry(totalSpanX + 80, 90);
        grassGeo.rotateX(-Math.PI / 2);
        const grass = new THREE.Mesh(grassGeo, bankMat);
        grass.position.set(courseLen * 0.5, 0.56, side * (riverHalfWidth + 47));
        grass.receiveShadow = true;
        engine.sceneryGroup.add(grass);
      });

      // Instanced trees (trunks + foliage) along both banks
      const treeCountPerSide = Math.max(18, Math.round(courseLen / 8));
      const totalTrees = treeCountPerSide * 2;
      const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 2.2, 8);
      trunkGeo.translate(0, 1.1, 0);
      const trunkMat = new THREE.MeshStandardMaterial({ color: '#4A3222', roughness: 0.9 });
      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, totalTrees);

      const foliageGeo = new THREE.ConeGeometry(1.45, 3.6, 8);
      foliageGeo.translate(0, 3.3, 0);
      const foliageMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.82 });
      const foliages = new THREE.InstancedMesh(foliageGeo, foliageMat, totalTrees);

      const treeColor = new THREE.Color();
      let treeIdx = 0;
      for (const side of [-1, 1]) {
        for (let i = 0; i < treeCountPerSide; i++) {
          const tx = -22 + (i / treeCountPerSide) * (courseLen + 64) + ((i % 3) - 1) * 1.4;
          const tz = side * (riverHalfWidth + 5.5 + ((i * 7) % 14));
          const s = 0.85 + ((i * 13) % 30) * 0.01;
          _pos.set(tx, 0.56, tz);
          _euler.set(0, (i * 1.1) % (Math.PI * 2), 0);
          _quat.setFromEuler(_euler);
          _scale.set(s, s, s);
          _mat4.compose(_pos, _quat, _scale);
          trunks.setMatrixAt(treeIdx, _mat4);
          foliages.setMatrixAt(treeIdx, _mat4);

          treeColor.setHSL(0.39 + ((i % 5) - 2) * 0.015, 0.55, 0.24 + (i % 4) * 0.03);
          foliages.setColorAt(treeIdx, treeColor);
          treeIdx++;
        }
      }
      trunks.computeBoundingSphere();
      foliages.computeBoundingSphere();
      if (foliages.instanceColor) foliages.instanceColor.needsUpdate = true;
      engine.sceneryGroup.add(trunks, foliages);

      // Instanced shore rocks
      const rockCount = Math.max(24, Math.round(courseLen / 5));
      const rockGeo = new THREE.DodecahedronGeometry(0.65, 0);
      const rockMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.88 });
      const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
      for (let i = 0; i < rockCount; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const rx = -15 + (i / rockCount) * (courseLen + 45);
        const rz = side * (riverHalfWidth + 0.6 + (i % 4) * 0.45);
        const sx = 0.7 + (i % 5) * 0.22;
        const sy = 0.5 + (i % 3) * 0.2;
        _pos.set(rx, 0.48, rz);
        _euler.set(i * 0.4, i * 0.9, i * 0.2);
        _quat.setFromEuler(_euler);
        _scale.set(sx, sy, sx * 0.9);
        _mat4.compose(_pos, _quat, _scale);
        rocks.setMatrixAt(i, _mat4);
        treeColor.setHSL(0.6, 0.12, 0.28 + (i % 4) * 0.05);
        rocks.setColorAt(i, treeColor);
      }
      rocks.computeBoundingSphere();
      if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
      engine.sceneryGroup.add(rocks);

      // Instanced Stadium Neon Light Posts along both banks
      const postCountPerSide = Math.max(6, Math.round(courseLen / 22));
      const totalPosts = postCountPerSide * 2;
      const poleGeo = new THREE.CylinderGeometry(0.14, 0.18, 5.2, 10);
      poleGeo.translate(0, 2.6, 0);
      const poleMat = new THREE.MeshStandardMaterial({
        color: '#1E293B',
        metalness: 0.8,
        roughness: 0.3,
      });
      const poles = new THREE.InstancedMesh(poleGeo, poleMat, totalPosts);

      const orbGeo = new THREE.SphereGeometry(0.36, 12, 10);
      orbGeo.translate(0, 5.3, 0);
      const orbMat = new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        emissive: '#06B6D4',
        emissiveIntensity: 1.5,
        roughness: 0.2,
      });
      const orbs = new THREE.InstancedMesh(orbGeo, orbMat, totalPosts);

      let pIdx = 0;
      for (const side of [-1, 1]) {
        for (let i = 0; i < postCountPerSide; i++) {
          const px = 4 + (i / Math.max(1, postCountPerSide - 1)) * (courseLen - 6);
          const pz = side * (riverHalfWidth + 2.7);
          _pos.set(px, 0.56, pz);
          _quat.identity();
          _scale.set(1, 1, 1);
          _mat4.compose(_pos, _quat, _scale);
          poles.setMatrixAt(pIdx, _mat4);
          orbs.setMatrixAt(pIdx, _mat4);
          treeColor.set(i % 2 === 0 ? '#06B6D4' : '#F5B800');
          orbs.setColorAt(pIdx, treeColor);
          pIdx++;
        }
      }
      poles.computeBoundingSphere();
      orbs.computeBoundingSphere();
      if (orbs.instanceColor) orbs.instanceColor.needsUpdate = true;
      engine.sceneryGroup.add(poles, orbs);

      // Floating Distance Buoys at 25%, 50%, 75%
      const buoyMat = new THREE.MeshStandardMaterial({
        color: '#F5B800',
        metalness: 0.5,
        roughness: 0.3,
      });
      const buoyRingMat = new THREE.MeshStandardMaterial({
        color: '#06B6D4',
        emissive: '#06B6D4',
        emissiveIntensity: 0.8,
        roughness: 0.25,
      });

      [0.25, 0.5, 0.75].forEach((frac) => {
        const bx = courseLen * frac;
        [-riverHalfWidth + 0.8, riverHalfWidth - 0.8].forEach((bz) => {
          const buoyGroup = new THREE.Group();
          const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 0.55, 12), buoyMat);
          base.position.y = 0.2;
          const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.3, 8), buoyMat);
          mast.position.y = 0.95;
          const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), buoyRingMat);
          beacon.position.y = 1.65;
          buoyGroup.add(base, mast, beacon);
          buoyGroup.position.set(bx, 0, bz);
          engine.sceneryGroup.add(buoyGroup);
        });
      });

      // Start Gate Line strip (subtle floating line at x = 0)
      const startRopeMat = new THREE.MeshStandardMaterial({
        color: '#06B6D4',
        emissive: '#06B6D4',
        emissiveIntensity: 0.7,
        roughness: 0.3,
      });
      const startRope = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.09, riverHalfWidth * 2, 10),
        startRopeMat
      );
      startRope.rotation.x = Math.PI / 2;
      startRope.position.set(0, 0.08, 0);
      engine.sceneryGroup.add(startRope);

      // GRAND 3D FINISH LINE ARCH at x = courseLen
      const archSpanZ = riverHalfWidth * 2 + 3.6;
      const archHalfZ = archSpanZ / 2;
      const checkerTex = createCheckerTexture();
      const pillarMat = new THREE.MeshStandardMaterial({
        map: checkerTex,
        roughness: 0.45,
        metalness: 0.15,
      });
      const goldMat = new THREE.MeshPhysicalMaterial({
        color: '#F5B800',
        metalness: 0.9,
        roughness: 0.18,
        clearcoat: 0.5,
      });
      const redNeonMat = new THREE.MeshStandardMaterial({
        color: '#FF0033',
        emissive: '#FF0033',
        emissiveIntensity: 1.2,
        roughness: 0.25,
      });

      const pillarH = 9.2;
      [-archHalfZ, archHalfZ].forEach((pz) => {
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.1, 2.1), goldMat);
        plinth.position.set(courseLen, 0.55, pz);
        plinth.castShadow = true;

        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, pillarH, 16), pillarMat);
        pillar.position.set(courseLen, pillarH / 2 + 0.8, pz);
        pillar.castShadow = true;

        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.16, 12, 24), redNeonMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(courseLen, pillarH + 0.9, pz);

        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 12), goldMat);
        cap.position.set(courseLen, pillarH + 1.25, pz);

        engine.finishGroup.add(plinth, pillar, ring, cap);
      });

      // Overhead Arch Truss Beam
      const beam = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.95, archSpanZ + 1.4), goldMat);
      beam.position.set(courseLen, pillarH + 0.45, 0);
      beam.castShadow = true;
      engine.finishGroup.add(beam);

      // Grand Channel Banner Billboard hanging below the Arch Beam
      const bannerW = Math.min(archSpanZ - 2.4, 22);
      const bannerH = bannerW * 0.26;
      const bannerGeo = new THREE.BoxGeometry(0.45, bannerH, bannerW);
      const bannerFaceMat = new THREE.MeshStandardMaterial({
        map: engine.bannerTex,
        roughness: 0.35,
        metalness: 0.1,
      });
      const bannerMaterials = [
        bannerFaceMat, // +X (Finish camera side)
        bannerFaceMat, // -X (Oncoming ducks side!)
        goldMat,
        goldMat,
        goldMat,
        goldMat,
      ];
      const bannerBoard = new THREE.Mesh(bannerGeo, bannerMaterials);
      bannerBoard.position.set(courseLen, pillarH - bannerH * 0.5 - 0.15, 0);
      engine.finishGroup.add(bannerBoard);

      // Checkered Water Finish Line Strip
      const waterChecker = createCheckerTexture();
      waterChecker.repeat.set(1, Math.max(4, Math.round(riverHalfWidth)));
      const finishStrip = new THREE.Mesh(
        new THREE.PlaneGeometry(1.4, riverHalfWidth * 2),
        new THREE.MeshStandardMaterial({
          map: waterChecker,
          roughness: 0.4,
          transparent: true,
          opacity: 0.9,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      );
      finishStrip.rotation.x = -Math.PI / 2;
      finishStrip.position.set(courseLen, 0.04, 0);
      engine.finishGroup.add(finishStrip);

      // Waving Channel Flag atop right Finish Pillar
      const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 8), goldMat);
      flagPole.position.set(courseLen, pillarH + 2.6, archHalfZ);
      engine.finishGroup.add(flagPole);

      const flagGeo = new THREE.PlaneGeometry(3.4, 1.5, 10, 4);
      flagGeo.translate(1.7, 0, 0); // Pivot on pole edge
      const flagMat = new THREE.MeshStandardMaterial({
        map: engine.bannerTex,
        side: THREE.DoubleSide,
        roughness: 0.45,
      });
      const flagMesh = new THREE.Mesh(flagGeo, flagMat);
      flagMesh.position.set(courseLen, pillarH + 3.5, archHalfZ);
      flagMesh.rotation.y = -Math.PI / 2;
      engine.finishGroup.add(flagMesh);
      engine.flagMesh = flagMesh;

      // COMPOSITE 3D FINISH-LINE PODIUM right beyond the arch (x = courseLen + 9.2)
      const podiumX = courseLen + 9.2;
      const deckMat = new THREE.MeshStandardMaterial({
        color: '#0F172A',
        metalness: 0.65,
        roughness: 0.28,
      });
      const cyanTrimMat = new THREE.MeshStandardMaterial({
        color: '#06B6D4',
        emissive: '#06B6D4',
        emissiveIntensity: 1.15,
        roughness: 0.2,
      });
      const silverMat = new THREE.MeshPhysicalMaterial({
        color: '#E2E8F0',
        metalness: 0.88,
        roughness: 0.22,
        clearcoat: 0.45,
      });
      const bronzeMat = new THREE.MeshPhysicalMaterial({
        color: '#D97706',
        metalness: 0.85,
        roughness: 0.26,
        clearcoat: 0.35,
      });

      const podiumDeck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.44, 10.6), deckMat);
      podiumDeck.position.set(podiumX, 0.22, 0);
      podiumDeck.receiveShadow = true;
      engine.finishGroup.add(podiumDeck);

      const deckTrim = new THREE.Mesh(new THREE.BoxGeometry(4.56, 0.1, 10.76), cyanTrimMat);
      deckTrim.position.set(podiumX, 0.44, 0);
      engine.finishGroup.add(deckTrim);

      const tiers = [
        { rank: '1ST', z: 0, h: 2.15, mat: goldMat, accent: '#F5B800' },
        { rank: '2ND', z: -2.85, h: 1.45, mat: silverMat, accent: '#E2E8F0' },
        { rank: '3RD', z: 2.85, h: 1.0, mat: bronzeMat, accent: '#F59E0B' },
      ];

      tiers.forEach((tier) => {
        const pedestal = new THREE.Mesh(new THREE.BoxGeometry(2.45, tier.h, 2.45), tier.mat);
        pedestal.position.set(podiumX, 0.44 + tier.h / 2, tier.z);
        pedestal.castShadow = true;
        pedestal.receiveShadow = true;
        engine.finishGroup.add(pedestal);

        const plaqueTex = createPodiumPlaqueTexture(tier.rank, tier.accent);
        const plaqueMat = new THREE.MeshStandardMaterial({
          map: plaqueTex,
          roughness: 0.3,
          metalness: 0.1,
        });
        const plaqueGeo = new THREE.PlaneGeometry(1.75, 0.82);

        const frontPlaque = new THREE.Mesh(plaqueGeo, plaqueMat);
        frontPlaque.position.set(podiumX + 1.24, 0.44 + tier.h * 0.54, tier.z);
        frontPlaque.rotation.y = Math.PI / 2;
        engine.finishGroup.add(frontPlaque);

        const backPlaque = new THREE.Mesh(plaqueGeo, plaqueMat);
        backPlaque.position.set(podiumX - 1.24, 0.44 + tier.h * 0.54, tier.z);
        backPlaque.rotation.y = -Math.PI / 2;
        engine.finishGroup.add(backPlaque);
      });

      // Flanking Podium Trophy Pillars
      [-4.65, 4.65].forEach((tz) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 3.2, 10), goldMat);
        post.position.set(podiumX - 1.4, 2.0, tz);
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), redNeonMat);
        orb.position.set(podiumX - 1.4, 3.7, tz);
        engine.finishGroup.add(post, orb);
      });
    },
    []
  );

  const rebuildDuckFleet = useCallback(
    (engine: SceneEngine, names: string[], courseLen: number) => {
      // Remove previous sprites & instanced duck meshes
      ducksRef.current.forEach((d) => {
        if (d.sprite.material.map) d.sprite.material.map.dispose();
        d.sprite.material.dispose();
        engine.duckGroup.remove(d.sprite);
      });
      ducksRef.current = [];

      const oldInstanced = [
        engine.instancedBodies,
        engine.instancedTails,
        engine.instancedHeads,
        engine.instancedBeaks,
        engine.instancedEyes,
        engine.instancedHats,
        engine.instancedWings,
      ];
      oldInstanced.forEach((im) => {
        if (im) engine.duckGroup.remove(im);
      });
      engine.instancedBodies = null;
      engine.instancedTails = null;
      engine.instancedHeads = null;
      engine.instancedBeaks = null;
      engine.instancedEyes = null;
      engine.instancedHats = null;
      engine.instancedWings = null;

      if (names.length === 0) return;

      const count = names.length;
      const riverHalfWidth = Math.min(22, Math.max(9.5, 7.5 + Math.sqrt(count) * 1.15));
      const usableHalfZ = riverHalfWidth - 1.2;
      const maxAniso = engine.renderer.capabilities.getMaxAnisotropy();

      // Create InstancedMeshes sharing pre-built procedural geometries & materials
      const bodies = new THREE.InstancedMesh(engine.duckGeometries.body, engine.duckMaterials.body, count);
      const tails = new THREE.InstancedMesh(engine.duckGeometries.tail, engine.duckMaterials.body, count);
      const heads = new THREE.InstancedMesh(engine.duckGeometries.head, engine.duckMaterials.body, count);
      const beaks = new THREE.InstancedMesh(engine.duckGeometries.beak, engine.duckMaterials.beak, count);
      const eyes = new THREE.InstancedMesh(engine.duckGeometries.eye, engine.duckMaterials.eye, count * 2);
      const hats = new THREE.InstancedMesh(engine.duckGeometries.hat, engine.duckMaterials.hat, count);
      const wings = new THREE.InstancedMesh(engine.duckGeometries.wing, engine.duckMaterials.body, count * 2);

      [bodies, tails, heads, beaks, eyes, hats, wings].forEach((im) => {
        im.frustumCulled = false;
        im.castShadow = !engine.isSoftwareGl;
        engine.duckGroup.add(im);
      });

      engine.instancedBodies = bodies;
      engine.instancedTails = tails;
      engine.instancedHeads = heads;
      engine.instancedBeaks = beaks;
      engine.instancedEyes = eyes;
      engine.instancedHats = hats;
      engine.instancedWings = wings;

      const baseAvgSpeed = courseLen / Math.max(8, durationSecRef.current);

      const newDucks: DuckState[] = names.map((name, idx) => {
        const ratio = count === 1 ? 0.5 : idx / Math.max(1, count - 1);
        const laneZ = -usableHalfZ + ratio * (usableHalfZ * 2);
        const bodyHex = DUCK_COLORS[idx % DUCK_COLORS.length];
        const hatHex = HAT_COLORS[idx % HAT_COLORS.length];

        const bodyColor = new THREE.Color(bodyHex);
        const hatColor = new THREE.Color(hatHex);

        bodies.setColorAt(idx, bodyColor);
        tails.setColorAt(idx, bodyColor);
        heads.setColorAt(idx, bodyColor);
        hats.setColorAt(idx, hatColor);
        wings.setColorAt(idx * 2, bodyColor);
        wings.setColorAt(idx * 2 + 1, bodyColor);

        const laneNumber = idx + 1;
        const sprite = createNameBadgeSprite(name, laneNumber, hatHex, maxAniso);
        const badgeBaseY = 2.15 + (idx % 3) * 0.42;
        sprite.position.set(0, badgeBaseY, laneZ);
        engine.duckGroup.add(sprite);

        return {
          name,
          laneNumber,
          x: 0,
          y: 0.22,
          z: laneZ,
          speed: baseAvgSpeed * (0.85 + Math.random() * 0.3),
          targetSpeed: baseAvgSpeed * (0.8 + Math.random() * 0.45),
          surgeTimer: Math.random() * 1.6,
          bobPhase: Math.random() * Math.PI * 2,
          wingPhase: Math.random() * Math.PI * 2,
          bodyColor,
          hatColor,
          finishedRank: null,
          podiumSlot: null,
          sprite,
          badgeBaseY,
        };
      });

      [bodies, tails, heads, hats, wings].forEach((im) => {
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
      });

      ducksRef.current = newDucks;
    },
    []
  );

  const syncDuckMatrices = useCallback((engine: SceneEngine, timeSec: number) => {
    const ducks = ducksRef.current;
    if (
      ducks.length === 0 ||
      !engine.instancedBodies ||
      !engine.instancedTails ||
      !engine.instancedHeads ||
      !engine.instancedBeaks ||
      !engine.instancedEyes ||
      !engine.instancedHats ||
      !engine.instancedWings
    ) {
      return;
    }

    const activeSwim = isRacingRef.current && !isPausedRef.current;

    for (let i = 0; i < ducks.length; i++) {
      const d = ducks[i];
      const onPodium = podiumPhaseRef.current && d.podiumSlot !== null;
      const bob = onPodium
        ? Math.abs(Math.sin(timeSec * 6.5 + d.bobPhase)) * (d.podiumSlot === 1 ? 0.34 : 0.2)
        : Math.sin(timeSec * (activeSwim ? 5.8 : 2.2) + d.bobPhase) * 0.08;
      const pitch = onPodium
        ? Math.sin(timeSec * 6.5 + d.bobPhase) * 0.08
        : activeSwim
        ? Math.sin(timeSec * 5.2 + d.bobPhase) * 0.07
        : Math.sin(timeSec * 1.8 + d.bobPhase) * 0.025;
      const roll = Math.cos(timeSec * 3.8 + d.bobPhase) * (onPodium ? 0.08 : 0.05);
      const baseY = d.y + bob;

      // Body
      _pos.set(d.x, baseY, d.z);
      _euler.set(roll, 0, pitch);
      _quat.setFromEuler(_euler);
      const duckScale = onPodium && d.podiumSlot === 1 ? 1.18 : 1.0;
      _scale.set(duckScale, duckScale, duckScale);
      _mat4.compose(_pos, _quat, _scale);
      engine.instancedBodies.setMatrixAt(i, _mat4);

      // Tail
      _pos.set(d.x - 0.74 * duckScale, baseY + 0.24 * duckScale, d.z);
      _euler.set(roll, 0, pitch - 0.15);
      _quat.setFromEuler(_euler);
      _mat4.compose(_pos, _quat, _scale);
      engine.instancedTails.setMatrixAt(i, _mat4);

      // Head
      _pos.set(d.x + 0.56 * duckScale, baseY + 0.52 * duckScale, d.z);
      _euler.set(roll, 0, pitch * 0.6);
      _quat.setFromEuler(_euler);
      _mat4.compose(_pos, _quat, _scale);
      engine.instancedHeads.setMatrixAt(i, _mat4);

      // Beak
      _pos.set(d.x + 0.94 * duckScale, baseY + 0.46 * duckScale, d.z);
      _euler.set(roll, 0, pitch * 0.6);
      _quat.setFromEuler(_euler);
      _mat4.compose(_pos, _quat, _scale);
      engine.instancedBeaks.setMatrixAt(i, _mat4);

      // Racing Cap
      _pos.set(d.x + 0.55 * duckScale, baseY + 0.8 * duckScale, d.z);
      _euler.set(roll, 0, pitch * 0.5 - 0.08);
      _quat.setFromEuler(_euler);
      _mat4.compose(_pos, _quat, _scale);
      engine.instancedHats.setMatrixAt(i, _mat4);

      // Eyes (Left & Right)
      _quat.identity();
      _pos.set(d.x + 0.78 * duckScale, baseY + 0.61 * duckScale, d.z + 0.19 * duckScale);
      _mat4.compose(_pos, _quat, _scale);
      engine.instancedEyes.setMatrixAt(i * 2, _mat4);

      _pos.set(d.x + 0.78 * duckScale, baseY + 0.61 * duckScale, d.z - 0.19 * duckScale);
      _mat4.compose(_pos, _quat, _scale);
      engine.instancedEyes.setMatrixAt(i * 2 + 1, _mat4);

      // Flapping Wings (Left & Right)
      const flap = onPodium
        ? Math.sin(timeSec * 15.5 + d.wingPhase) * 0.68
        : activeSwim
        ? Math.sin(timeSec * 14.5 + d.wingPhase) * 0.58
        : Math.sin(timeSec * 2.5 + d.wingPhase) * 0.08;

      _pos.set(d.x + 0.05 * duckScale, baseY + 0.16 * duckScale, d.z + 0.44 * duckScale);
      _euler.set(flap + 0.15, 0.18, pitch);
      _quat.setFromEuler(_euler);
      _mat4.compose(_pos, _quat, _scale);
      engine.instancedWings.setMatrixAt(i * 2, _mat4);

      _pos.set(d.x + 0.05 * duckScale, baseY + 0.16 * duckScale, d.z - 0.44 * duckScale);
      _euler.set(-flap - 0.15, -0.18, pitch);
      _quat.setFromEuler(_euler);
      _mat4.compose(_pos, _quat, _scale);
      engine.instancedWings.setMatrixAt(i * 2 + 1, _mat4);

      // Floating Name Sprite
      const badgeY = onPodium ? baseY + 1.85 * duckScale : d.badgeBaseY + bob * 1.2;
      d.sprite.position.set(d.x, badgeY, d.z);
    }

    engine.instancedBodies.instanceMatrix.needsUpdate = true;
    engine.instancedTails.instanceMatrix.needsUpdate = true;
    engine.instancedHeads.instanceMatrix.needsUpdate = true;
    engine.instancedBeaks.instanceMatrix.needsUpdate = true;
    engine.instancedEyes.instanceMatrix.needsUpdate = true;
    engine.instancedHats.instanceMatrix.needsUpdate = true;
    engine.instancedWings.instanceMatrix.needsUpdate = true;
  }, []);

  // Initialize Three.js WebGL Stage once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = createStudioRenderer(container, isSoftwareGl, { exposure: 1.15 });
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#071426');
    scene.fog = new THREE.FogExp2('#071426', 0.0072);

    const envTex = setupStudioEnvironment(renderer, scene);

    const aspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(46, aspect, 0.3, 420);
    camera.position.set(-12, 8.2, 13.5);
    _camLookCurrent.set(8, 1.0, 0);
    camera.lookAt(_camLookCurrent);

    // 3-Point Warm/Cool Studio Outdoor Lighting
    const hemiLight = new THREE.HemisphereLight('#7DD3FC', '#0F172A', 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFF5D6', 2.2);
    keyLight.position.set(45, 55, 35);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#06B6D4', 1.1);
    rimLight.position.set(-30, 18, -35);
    scene.add(rimLight);

    // Animated PBR Water Surface via onBeforeCompile
    const waterUniforms = { uTime: { value: 0 } };
    const waterGeo = new THREE.PlaneGeometry(240, 24, 120, 20);
    waterGeo.rotateX(-Math.PI / 2);

    const waterMat = new THREE.MeshStandardMaterial({
      color: '#0A85B5',
      roughness: 0.18,
      metalness: 0.25,
      transparent: true,
      opacity: 0.92,
    });

    waterMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = waterUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uTime;
           varying float vWaveCrest;
           varying vec2 vRiverUv;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float w1 = sin(position.x * 0.44 - uTime * 3.2 + position.z * 0.28) * 0.12;
           float w2 = cos(position.x * 0.25 - uTime * 2.2 - position.z * 0.48) * 0.09;
           float w3 = sin(position.x * 0.85 - uTime * 4.4 + position.z * 0.72) * 0.04;
           transformed.y += w1 + w2 + w3;
           vWaveCrest = clamp((w1 + w2 + w3) * 3.0 + 0.5, 0.0, 1.0);
           vRiverUv = vec2(position.x * 0.18 - uTime * 1.35, position.z * 0.35);`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           varying float vWaveCrest;
           varying vec2 vRiverUv;`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           vec3 deepWater = vec3(0.02, 0.22, 0.40);
           vec3 midWater = vec3(0.08, 0.56, 0.80);
           vec3 crestFoam = vec3(0.55, 0.90, 1.0);
           float rippleLine = sin(vRiverUv.x * 5.0 + sin(vRiverUv.y * 4.0)) * 0.5 + 0.5;
           float shimmer = smoothstep(0.74, 0.98, vWaveCrest * 0.75 + rippleLine * 0.32);
           diffuseColor.rgb = mix(deepWater, midWater, vWaveCrest);
           diffuseColor.rgb = mix(diffuseColor.rgb, crestFoam, shimmer * 0.38);`
        );
    };

    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.receiveShadow = true;
    scene.add(waterMesh);

    // Deep Riverbed below transparent water
    const bedGeo = new THREE.PlaneGeometry(280, 36);
    bedGeo.rotateX(-Math.PI / 2);
    const bedMat = new THREE.MeshStandardMaterial({ color: '#041E30', roughness: 0.95 });
    const bedMesh = new THREE.Mesh(bedGeo, bedMat);
    bedMesh.position.y = -1.65;
    scene.add(bedMesh);

    const duckGroup = new THREE.Group();
    const sceneryGroup = new THREE.Group();
    const finishGroup = new THREE.Group();
    scene.add(sceneryGroup, finishGroup, duckGroup);

    // Foam Splash InstancedMesh Pool
    const foamGeo = new THREE.SphereGeometry(0.16, 6, 5);
    const foamMat = new THREE.MeshStandardMaterial({
      color: '#E0F2FE',
      emissive: '#38BDF8',
      emissiveIntensity: 0.35,
      roughness: 0.35,
      transparent: true,
      opacity: 0.85,
    });
    const foamMesh = new THREE.InstancedMesh(foamGeo, foamMat, MAX_FOAM_PARTICLES);
    foamMesh.frustumCulled = false;
    const foamPool: FoamParticle[] = Array.from({ length: MAX_FOAM_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: -10,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.6,
      scale: 0,
    }));
    _pos.set(0, -50, 0);
    _quat.identity();
    _scale.set(0.001, 0.001, 0.001);
    _mat4.compose(_pos, _quat, _scale);
    for (let i = 0; i < MAX_FOAM_PARTICLES; i++) {
      foamMesh.setMatrixAt(i, _mat4);
    }
    scene.add(foamMesh);

    // Channel Banner Texture for Finish Line Arch & Flag
    const bannerCanvas = document.createElement('canvas');
    bannerCanvas.width = 1024;
    bannerCanvas.height = 256;
    paintBannerCanvas(bannerCanvas, hubConfig.channelName, null, null);
    const bannerTex = new THREE.CanvasTexture(bannerCanvas);
    bannerTex.colorSpace = THREE.SRGBColorSpace;
    bannerTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const engine: SceneEngine = {
      scene,
      camera,
      renderer,
      envTex,
      duckGroup,
      sceneryGroup,
      finishGroup,
      waterUniforms,
      waterMesh,
      bedMesh,
      bannerTex,
      bannerCanvas,
      flagMesh: null,
      instancedBodies: null,
      instancedTails: null,
      instancedHeads: null,
      instancedBeaks: null,
      instancedEyes: null,
      instancedHats: null,
      instancedWings: null,
      foamMesh,
      foamPool,
      foamCursor: 0,
      duckGeometries: {
        body: createDuckBodyGeometry(),
        tail: createDuckTailGeometry(),
        head: new THREE.SphereGeometry(0.32, 14, 12),
        beak: createDuckBeakGeometry(),
        eye: new THREE.SphereGeometry(0.055, 8, 8),
        hat: new THREE.CylinderGeometry(0.24, 0.29, 0.18, 12),
        wing: createDuckWingGeometry(),
      },
      duckMaterials: {
        body: new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.42, metalness: 0.05 }),
        beak: new THREE.MeshStandardMaterial({ color: '#F97316', roughness: 0.32, metalness: 0.08 }),
        eye: new THREE.MeshStandardMaterial({ color: '#090B14', roughness: 0.12, metalness: 0.2 }),
        hat: new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.5, metalness: 0.08 }),
      },
      isSoftwareGl,
    };

    engineRef.current = engine;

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

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    window.addEventListener('resize', handleResize);
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let ambientTime = 0;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      if (!isPausedRef.current) {
        ambientTime += dt;
        engine.waterUniforms.uTime.value = ambientTime;
      }

      // Waving 3D flag animation on finish arch
      if (engine.flagMesh && !isPausedRef.current) {
        const posAttr = engine.flagMesh.geometry.attributes.position as THREE.BufferAttribute;
        for (let vi = 0; vi < posAttr.count; vi++) {
          const fx = posAttr.getX(vi);
          const wave = Math.sin(ambientTime * 5.2 - fx * 1.8) * 0.18 * (fx / 3.4);
          posAttr.setZ(vi, wave);
        }
        posAttr.needsUpdate = true;
      }

      const ducks = ducksRef.current;
      const courseLen = courseLengthRef.current;
      let maxDuckX = 0;
      let secondDuckX = -100;
      let leaderZ = 0;
      let currentLeader = ducks[0]?.name || '';

      // Advance race physics when active and not paused
      if (isRacingRef.current && !isPausedRef.current && ducks.length > 0) {
        elapsedSecRef.current += dt;
        const targetDur = durationSecRef.current;
        const baseSpeed = courseLen / Math.max(8, targetDur);
        const timeRatio = elapsedSecRef.current / targetDur;

        const finished = finishedOrderRef.current;

        for (let i = 0; i < ducks.length; i++) {
          const d = ducks[i];
          if (d.finishedRank !== null) {
            // Gently coast past finish line
            d.x += baseSpeed * 0.26 * dt;
            if (d.x > maxDuckX) {
              secondDuckX = maxDuckX;
              maxDuckX = d.x;
              leaderZ = d.z;
            } else if (d.x > secondDuckX) {
              secondDuckX = d.x;
            }
            continue;
          }

          d.surgeTimer -= dt;
          if (d.surgeTimer <= 0) {
            d.surgeTimer = 0.45 + Math.random() * 0.95;
            // Exciting randomized bursts while keeping pack paced near target duration
            const packFactor = timeRatio > 0.85 && maxDuckX < courseLen * 0.82 ? 1.35 : 1.0;
            d.targetSpeed = baseSpeed * (0.62 + Math.random() * 0.82) * packFactor;
          }

          d.speed += (d.targetSpeed - d.speed) * Math.min(1, dt * 3.4);
          d.x += d.speed * dt;

          if (d.x > maxDuckX) {
            secondDuckX = maxDuckX;
            maxDuckX = d.x;
            leaderZ = d.z;
            currentLeader = d.name;
          } else if (d.x > secondDuckX) {
            secondDuckX = d.x;
          }

          // Spawn foam wake splashes behind swimming ducks
          if (Math.random() < (ducks.length > 80 ? 0.14 : 0.45)) {
            const p = engine.foamPool[engine.foamCursor];
            engine.foamCursor = (engine.foamCursor + 1) % MAX_FOAM_PARTICLES;
            p.active = true;
            p.x = d.x - 0.72;
            p.y = 0.08;
            p.z = d.z + (Math.random() - 0.5) * 0.36;
            p.vx = -d.speed * 0.25 - Math.random() * 0.8;
            p.vy = 0.35 + Math.random() * 0.55;
            p.vz = (Math.random() - 0.5) * 0.9;
            p.life = 0;
            p.maxLife = 0.45 + Math.random() * 0.35;
            p.scale = 0.65 + Math.random() * 0.7;
          }

          if (d.x >= courseLen) {
            d.finishedRank = finished.length + 1;
            finished.push(d.name);
            if (d.finishedRank === 1) {
              audioEngine.playSplash();
              audioEngine.playQuack();
            }
          }
        }

        // Detect dramatic close overtakes & lead changes
        const isTightDuel =
          ducks.length >= 2 &&
          maxDuckX > courseLen * 0.14 &&
          finished.length === 0 &&
          maxDuckX - secondDuckX < 3.4;

        const leadChanged =
          ducks.length >= 2 &&
          maxDuckX > courseLen * 0.12 &&
          finished.length === 0 &&
          lastLeaderNameRef.current !== '' &&
          currentLeader !== lastLeaderNameRef.current;

        if (currentLeader) {
          lastLeaderNameRef.current = currentLeader;
        }

        overtakeZoomRef.current = THREE.MathUtils.damp(
          overtakeZoomRef.current,
          isTightDuel || leadChanged ? 1 : 0,
          isSoftwareGl ? 6 : 3.2,
          dt
        );

        if ((leadChanged || (isTightDuel && maxDuckX > courseLen * 0.65)) && now - lastOvertakeSfxAtRef.current > 3600) {
          lastOvertakeSfxAtRef.current = now;
          audioEngine.playOvertakeDrama();
          setOvertakeAlert(
            leadChanged ? `OVERTAKE! ${currentLeader} takes the lead!` : `PHOTO FINISH DUEL!`
          );
        }

        // Update foam pool particles
        for (let i = 0; i < MAX_FOAM_PARTICLES; i++) {
          const p = engine.foamPool[i];
          if (!p.active) continue;
          p.life += dt;
          if (p.life >= p.maxLife) {
            p.active = false;
            _pos.set(0, -50, 0);
            _quat.identity();
            _scale.set(0.001, 0.001, 0.001);
            _mat4.compose(_pos, _quat, _scale);
            engine.foamMesh.setMatrixAt(i, _mat4);
          } else {
            p.x += p.vx * dt;
            p.y = Math.max(0.02, p.y + p.vy * dt);
            p.vy -= 2.4 * dt;
            p.z += p.vz * dt;
            const s = p.scale * (1 - p.life / p.maxLife);
            _pos.set(p.x, p.y, p.z);
            _quat.identity();
            _scale.set(s, s * 0.7, s);
            _mat4.compose(_pos, _quat, _scale);
            engine.foamMesh.setMatrixAt(i, _mat4);
          }
        }
        engine.foamMesh.instanceMatrix.needsUpdate = true;

        // Periodic quack/splash + React HUD sync (~8 Hz to avoid React spam)
        if (now - lastQuackAtRef.current > 1650 && finished.length === 0) {
          lastQuackAtRef.current = now;
          if (Math.random() < 0.65) audioEngine.playQuack();
          else audioEngine.playSplash();
        }

        if (now - lastUiSyncAtRef.current > 120) {
          lastUiSyncAtRef.current = now;
          const rem = Math.max(0, targetDur - elapsedSecRef.current);
          setRemainingSec(Math.round(rem * 10) / 10);
          if (currentLeader) setLeaderName(currentLeader);
          if (finished.length > 0) setPodium([...finished.slice(0, 3)]);
        }

        // Finish condition: top 3 crossed (or all ducks if < 3) or hard safety timeout
        const neededFinishers = Math.min(3, ducks.length);
        if (finished.length >= neededFinishers || elapsedSecRef.current >= targetDur + 12) {
          isRacingRef.current = false;
          isPausedRef.current = false;
          podiumPhaseRef.current = true;
          overtakeZoomRef.current = 0;
          audioEngine.stopRiverAmbience();
          setIsRacing(false);
          setIsPaused(false);
          setRemainingSec(0);
          setOvertakeAlert(null);

          // Rank top 3 ducks (including fallback by furthest x if safety timeout hit)
          const sortedTop = [...ducks]
            .sort((a, b) => {
              if (a.finishedRank !== null && b.finishedRank !== null) {
                return a.finishedRank - b.finishedRank;
              }
              if (a.finishedRank !== null) return -1;
              if (b.finishedRank !== null) return 1;
              return b.x - a.x;
            })
            .slice(0, 3);

          const podiumNames = sortedTop.map((d, idx) => {
            d.podiumSlot = (idx + 1) as 1 | 2 | 3;
            return d.name;
          });

          setPodium(podiumNames);
          setCameraPreset('podium');
          cameraPresetRef.current = 'podium';

          const champion = podiumNames[0] || currentLeader;
          if (champion) {
            if (winnerTimeoutRef.current !== null) {
              window.clearTimeout(winnerTimeoutRef.current);
            }
            // Showcase the live 3D Finish-Line Podium for 1.3s before popping WinnerModal + trumpet fanfare
            winnerTimeoutRef.current = window.setTimeout(() => {
              setWinner(champion);
              winnerTimeoutRef.current = null;
            }, 1300);
          }
        }
      } else if (podiumPhaseRef.current) {
        // Animate Top 3 ducks smoothly onto their 3D Finish-Line Podium pedestals!
        const podiumX = courseLen + 9.2;
        const dampP = isSoftwareGl ? 10 : 5.2;
        for (let i = 0; i < ducks.length; i++) {
          const d = ducks[i];
          if (d.podiumSlot === 1) {
            d.x = THREE.MathUtils.damp(d.x, podiumX, dampP, dt);
            d.y = THREE.MathUtils.damp(d.y, 2.88, dampP, dt);
            d.z = THREE.MathUtils.damp(d.z, 0, dampP, dt);
          } else if (d.podiumSlot === 2) {
            d.x = THREE.MathUtils.damp(d.x, podiumX, dampP, dt);
            d.y = THREE.MathUtils.damp(d.y, 2.15, dampP, dt);
            d.z = THREE.MathUtils.damp(d.z, -2.85, dampP, dt);
          } else if (d.podiumSlot === 3) {
            d.x = THREE.MathUtils.damp(d.x, podiumX, dampP, dt);
            d.y = THREE.MathUtils.damp(d.y, 1.7, dampP, dt);
            d.z = THREE.MathUtils.damp(d.z, 2.85, dampP, dt);
          }
        }
      } else {
        overtakeZoomRef.current = THREE.MathUtils.damp(overtakeZoomRef.current, 0, 4, dt);
        // Idle track leader scan
        for (let i = 0; i < ducks.length; i++) {
          if (ducks[i].x > maxDuckX) maxDuckX = ducks[i].x;
        }
      }

      // Sync 3D Duck Matrices & Name Sprites
      syncDuckMatrices(engine, ambientTime);

      // Smooth Exponential Camera Preset Tracking (+ Overtake Zoom & 3D Podium Hero View)
      const preset = cameraPresetRef.current;
      const clampedLeaderX = Math.min(maxDuckX, courseLen + 4);
      const zoomT = overtakeZoomRef.current;

      if (preset === 'podium' || podiumPhaseRef.current) {
        const podiumX = courseLen + 9.2;
        const orbitAngle = Math.sin(ambientTime * 0.55) * 0.22;
        _camTargetPos.set(
          podiumX + 10.2 * Math.cos(orbitAngle),
          5.3,
          10.2 * Math.sin(orbitAngle) + 1.8
        );
        _camTargetLook.set(podiumX - 0.8, 2.2, 0);
      } else if (preset === 'leader') {
        _camTargetPos.set(
          clampedLeaderX - THREE.MathUtils.lerp(10.5, 7.6, zoomT),
          THREE.MathUtils.lerp(7.2, 5.1, zoomT),
          THREE.MathUtils.lerp(13.5, 9.2, zoomT) + leaderZ * 0.3 * zoomT
        );
        _camTargetLook.set(clampedLeaderX + THREE.MathUtils.lerp(5.5, 2.4, zoomT), 1.15, leaderZ * 0.45 * zoomT);
      } else if (preset === 'side') {
        _camTargetPos.set(clampedLeaderX + 1.5, 10.5, 22.0);
        _camTargetLook.set(clampedLeaderX + 2.5, 0.9, 0);
      } else {
        // 'finish' camera looking back down river through finish arch
        _camTargetPos.set(courseLen + 14.5, 5.4, 9.5);
        _camTargetLook.set(Math.max(courseLen - 22, clampedLeaderX - 2), 1.2, 0);
      }

      const dampLambda = isSoftwareGl ? 10 : 4.2;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTargetPos.x, dampLambda, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTargetPos.y, dampLambda, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTargetPos.z, dampLambda, dt);

      _camLookCurrent.x = THREE.MathUtils.damp(_camLookCurrent.x, _camTargetLook.x, dampLambda, dt);
      _camLookCurrent.y = THREE.MathUtils.damp(_camLookCurrent.y, _camTargetLook.y, dampLambda, dt);
      _camLookCurrent.z = THREE.MathUtils.damp(_camLookCurrent.z, _camTargetLook.z, dampLambda, dt);
      camera.lookAt(_camLookCurrent);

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
      if (winnerTimeoutRef.current !== null) {
        window.clearTimeout(winnerTimeoutRef.current);
        winnerTimeoutRef.current = null;
      }
      audioEngine.stopRiverAmbience();
      window.removeEventListener('resize', handleResize);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      ducksRef.current.forEach((d) => {
        if (d.sprite.material.map) d.sprite.material.map.dispose();
        d.sprite.material.dispose();
      });
      ducksRef.current = [];

      disposeObject3D(scene);
      envTex.dispose();
      bannerTex.dispose();
      Object.values(engine.duckGeometries).forEach((g) => g.dispose());
      Object.values(engine.duckMaterials).forEach((m) => m.dispose());
      renderer.dispose();
      engineRef.current = null;
    };
  }, [syncDuckMatrices]);

  // Update Finish Arch & Flag Texture when Branding Changes
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    let active = true;

    Promise.all([
      loadSafeImage(hubConfig.bannerUrl, '/assets/kuya_rey_banner.png'),
      loadSafeImage(hubConfig.avatarUrl, '/assets/kuya_rey_avatar.png'),
    ]).then(([bannerImg, avatarImg]) => {
      if (!active || !engineRef.current) return;
      paintBannerCanvas(engine.bannerCanvas, hubConfig.channelName, bannerImg, avatarImg);
      engine.bannerTex.needsUpdate = true;
    });

    return () => {
      active = false;
    };
  }, [hubConfig.channelName, hubConfig.bannerUrl, hubConfig.avatarUrl]);

  // Rebuild Scenery & Duck Fleet whenever participants or race duration changes
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (winnerTimeoutRef.current !== null) {
      window.clearTimeout(winnerTimeoutRef.current);
      winnerTimeoutRef.current = null;
    }
    audioEngine.stopRiverAmbience();
    isRacingRef.current = false;
    isPausedRef.current = false;
    podiumPhaseRef.current = false;
    overtakeZoomRef.current = 0;
    lastLeaderNameRef.current = '';
    elapsedSecRef.current = 0;
    finishedOrderRef.current = [];
    setIsRacing(false);
    setIsPaused(false);
    setRemainingSec(null);
    setPodium([]);
    setLeaderName('');
    setOvertakeAlert(null);

    rebuildSceneryAndFinish(engine, activeDurationMeta.courseLength, participants.length);
    rebuildDuckFleet(engine, participants, activeDurationMeta.courseLength);
    syncDuckMatrices(engine, 0);
  }, [participants, activeDurationMeta, rebuildSceneryAndFinish, rebuildDuckFleet, syncDuckMatrices]);

  // Clear overtake alert toast after 2.6s
  useEffect(() => {
    if (!overtakeAlert) return;
    const id = window.setTimeout(() => setOvertakeAlert(null), 2600);
    return () => window.clearTimeout(id);
  }, [overtakeAlert]);

  const resetRace = useCallback(() => {
    const engine = engineRef.current;
    if (winnerTimeoutRef.current !== null) {
      window.clearTimeout(winnerTimeoutRef.current);
      winnerTimeoutRef.current = null;
    }
    audioEngine.stopRiverAmbience();
    isRacingRef.current = false;
    isPausedRef.current = false;
    podiumPhaseRef.current = false;
    overtakeZoomRef.current = 0;
    lastLeaderNameRef.current = '';
    elapsedSecRef.current = 0;
    finishedOrderRef.current = [];
    setIsRacing(false);
    setIsPaused(false);
    setRemainingSec(null);
    setWinner(null);
    setPodium([]);
    setLeaderName('');
    setOvertakeAlert(null);
    setCameraPreset('leader');
    cameraPresetRef.current = 'leader';

    if (engine) {
      rebuildDuckFleet(engine, participants, activeDurationMeta.courseLength);
      // Clear active foam
      engine.foamPool.forEach((p, idx) => {
        p.active = false;
        _pos.set(0, -50, 0);
        _quat.identity();
        _scale.set(0.001, 0.001, 0.001);
        _mat4.compose(_pos, _quat, _scale);
        engine.foamMesh.setMatrixAt(idx, _mat4);
      });
      engine.foamMesh.instanceMatrix.needsUpdate = true;
      syncDuckMatrices(engine, 0);
    }
  }, [participants, activeDurationMeta.courseLength, rebuildDuckFleet, syncDuckMatrices]);

  const startRace = useCallback(() => {
    if (isRacingRef.current || participants.length === 0) return;
    const engine = engineRef.current;
    if (!engine) return;

    if (winnerTimeoutRef.current !== null) {
      window.clearTimeout(winnerTimeoutRef.current);
      winnerTimeoutRef.current = null;
    }

    podiumPhaseRef.current = false;
    overtakeZoomRef.current = 0;
    lastLeaderNameRef.current = '';
    lastOvertakeSfxAtRef.current = 0;
    rebuildDuckFleet(engine, participants, activeDurationMeta.courseLength);
    elapsedSecRef.current = 0;
    finishedOrderRef.current = [];
    lastQuackAtRef.current = performance.now();
    lastUiSyncAtRef.current = 0;

    setCameraPreset('leader');
    cameraPresetRef.current = 'leader';
    setPodium([]);
    setWinner(null);
    setOvertakeAlert(null);
    setLeaderName(participants[0] || '');
    setRemainingSec(activeDurationMeta.value);
    setIsPaused(false);
    setIsRacing(true);

    isPausedRef.current = false;
    isRacingRef.current = true;

    audioEngine.playQuack();
    audioEngine.playSplash();
    audioEngine.startRiverAmbience();
  }, [participants, activeDurationMeta, rebuildDuckFleet]);

  const togglePause = useCallback(() => {
    if (!isRacingRef.current) return;
    const nextPaused = !isPausedRef.current;
    isPausedRef.current = nextPaused;
    setIsPaused(nextPaused);
    if (nextPaused) {
      audioEngine.stopRiverAmbience();
    } else {
      audioEngine.startRiverAmbience();
    }
  }, []);

  const stopRace = useCallback(() => {
    resetRace();
  }, [resetRace]);

  useEffect(() => {
    if (
      gameStartSignal &&
      gameStartSignal.game === 'duck' &&
      gameStartSignal.nonce !== lastHandledNonceRef.current
    ) {
      lastHandledNonceRef.current = gameStartSignal.nonce;
      startRace();
    }
  }, [gameStartSignal, startRace]);

  const handleCloseModal = () => {
    if (winner && autoRemoveWinner) {
      removeParticipantByName(winner);
    }
    setWinner(null);
  };

  const handleNewGame = useCallback(() => {
    resetRace();
    audioEngine.playBrushPop(1.08);
  }, [resetRace]);

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* Header & Race Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            3D Duck Race River Showdown
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            <span className="font-mono-tabular text-[#F5B800] font-bold">
              {participants.length}
            </span>{' '}
            3D ducks racing to the{' '}
            <span className="text-[#FF0033] font-semibold">{hubConfig.channelName}</span> arch
            {leaderName && isRacing && (
              <>
                <span className="mx-1.5 text-slate-500">·</span>
                <span>
                  Leading: <strong className="text-[#06B6D4]">{leaderName}</strong>
                </span>
              </>
            )}
            {remainingSec !== null && isRacing && (
              <>
                <span className="mx-1.5 text-slate-500">·</span>
                <span className="font-mono-tabular font-bold text-[#FDE047]">
                  {isPaused ? `PAUSED (${remainingSec.toFixed(1)}s)` : `${remainingSec.toFixed(1)}s`}
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Duration Selector: 15s, 30s, 1m */}
          <div className="flex items-center gap-1 bg-[#090B14]/85 border border-white/10 rounded-xl p-1">
            <Timer className="w-3.5 h-3.5 text-[#06B6D4] ml-1.5 mr-0.5" />
            {DURATION_OPTIONS.map((d) => (
              <button
                key={d.value}
                type="button"
                disabled={isRacing}
                onClick={() => setRaceDuration(d.value)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:opacity-45 ${
                  raceDuration === d.value
                    ? 'bg-[#06B6D4] text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={isRacing || participants.length === 0}
            onClick={startRace}
            className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#FF0033] to-[#D90429] hover:brightness-110 disabled:opacity-40 text-white text-xs sm:text-sm font-extrabold shadow-[0_0_24px_rgba(255,0,51,0.45)] transition-all cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{isRacing ? (isPaused ? 'Paused' : 'Racing...') : 'START RACE'}</span>
          </button>

          <button
            type="button"
            disabled={!isRacing}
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

          <button
            type="button"
            disabled={!isRacing}
            onClick={stopRace}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-red-500/20 hover:bg-red-500/35 disabled:opacity-35 border border-red-500/50 text-red-200 text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
            <span>STOP</span>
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

      {/* 3D WebGL River Stage */}
      <div
        className={`relative flex-1 min-h-[420px] rounded-2xl overflow-hidden border border-[#06B6D4]/40 bg-[#071426] shadow-2xl ${
          participants.length === 0 ? 'hidden' : 'block'
        }`}
      >
        <div
          ref={mountRef}
          className={`w-full ${
            fullBoardMode ? 'h-[calc(100vh-170px)] min-h-[480px]' : 'h-[420px] sm:h-[460px]'
          }`}
        />

        {/* Static Channel Finish Badge (solid bg, zero backdrop-filter over WebGL) */}
        <div className="absolute top-3 left-3 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#090B14]/92 border border-[#F5B800]/50 pointer-events-none">
          <Flag className="w-3.5 h-3.5 text-[#FF0033]" />
          <img
            src={hubConfig.avatarUrl}
            alt={hubConfig.channelName}
            referrerPolicy="no-referrer"
            className="w-5 h-5 rounded-full object-cover"
          />
          <span className="text-[11px] font-bold text-white">{hubConfig.channelName}</span>
        </div>

        {/* Live Overtake / Photo-Finish Callout (solid bg, no backdrop-filter) */}
        {overtakeAlert && (
          <div className="absolute top-3 right-3 px-3.5 py-1.5 rounded-xl bg-[#FF0033] border border-[#F5B800] text-white text-xs font-extrabold tracking-wide shadow-[0_0_24px_rgba(255,0,51,0.55)] pointer-events-none animate-bounce">
            {overtakeAlert}
          </div>
        )}

        {/* Bottom-Center 3D Camera Angle Switcher Dock (solid bg, no backdrop-filter) */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#090B14]/94 border border-white/15 shadow-lg max-w-[95vw] overflow-x-auto">
          <Camera className="w-3.5 h-3.5 text-[#06B6D4] shrink-0 ml-1" />
          {CAMERA_PRESETS.map((cam) => (
            <button
              key={cam.id}
              type="button"
              onClick={() => {
                setCameraPreset(cam.id);
                cameraPresetRef.current = cam.id;
                if (cam.id !== 'podium') {
                  podiumPhaseRef.current = false;
                }
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                cameraPreset === cam.id
                  ? 'bg-[#F5B800] text-slate-950'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              {cam.label}
            </button>
          ))}
        </div>

        {contextLost && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#090B14]/90 text-sm font-semibold text-amber-300">
            Restoring 3D graphics context...
          </div>
        )}
      </div>

      {/* Empty Participants State */}
      {participants.length === 0 && (
        <div className="flex-1 min-h-[420px] flex flex-col items-center justify-center text-center border border-dashed border-white/15 rounded-2xl p-8 bg-[#090B14]/40">
          <Users className="w-10 h-10 text-[#06B6D4] mb-3" />
          <h3 className="font-display text-xl font-bold text-white mb-1">
            No Ducks in the Water Yet
          </h3>
          <p className="text-sm text-slate-400 max-w-md mb-4">
            Add names in the Sulatan ng Pangalan panel to spawn custom-labeled 3D racing ducks.
          </p>
          <button
            type="button"
            onClick={loadSampleParticipants}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F5B800] text-slate-950 text-sm font-bold cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Load Sample Racers</span>
          </button>
        </div>
      )}

      {/* Top 3 Podium Strip */}
      {podium.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {podium.map((name, i) => (
            <div
              key={`${i}-${name}`}
              className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#12172B] border border-[#F5B800]/30"
            >
              <Trophy
                className={`w-4 h-4 shrink-0 ${
                  i === 0 ? 'text-[#F5B800]' : i === 1 ? 'text-slate-200' : 'text-amber-500'
                }`}
              />
              <span className="font-mono-tabular text-xs text-slate-400">#{i + 1}</span>
              <span className="text-sm font-bold text-white truncate">{name}</span>
            </div>
          ))}
        </div>
      )}

      <WinnerModal
        winner={winner}
        gameId="duck"
        gameLabel="Duck Race"
        fanfareStyle="trumpet"
        subtitle={podium.length > 1 ? `2nd: ${podium[1]}${podium[2] ? ` • 3rd: ${podium[2]}` : ''}` : undefined}
        onClose={handleCloseModal}
        onRemoveWinner={(name) => removeParticipantByName(name)}
        onNewGame={handleNewGame}
      />
    </div>
  );
};
