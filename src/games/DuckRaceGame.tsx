import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Camera,
  Flag,
  ImagePlus,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Timer,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useHub } from '../context/HubContext';
import { audioEngine } from '../utils/audioEngine';
import { WinnerModal } from '../components/WinnerModal';
import {
  afterDraw,
  createStudioRenderer,
  detectSoftwareWebGL,
  disposeMaterialWithTextures,
  loadSafeImage,
  setupStudioEnvironment,
} from '../utils/threeHelpers';
import {
  ACCENT_PALETTE,
  CUSTOM_DUCK_STORAGE_KEY,
  DuckCharacterTextureEntry,
  MAP_SEQ_STORAGE_KEY,
  createAllStatusTextures,
  createCheckerTexture,
  createCrateTexture,
  createDuckBillboardMaterial,
  createNameBadgeSprite,
  createPodiumPlaqueTexture,
  paintBannerCanvas,
  preloadBuiltInDuckPalette,
  resizeCustomDuckImageFile,
} from './duckRace/duckAssets';
import {
  BoostPad,
  CourseObstacle,
  DUCK_MAPS,
  DuckMapConfig,
  DuckMapId,
  DuckStatusKind,
  MysteryCrate,
  WeaponKind,
  buildMapEnvironment,
  getMapConfig,
} from './duckRace/duckMaps';

type CameraPreset = 'drone' | 'wide' | 'finish' | 'podium';

interface DuckState {
  name: string;
  laneNumber: number;
  x: number;
  y: number;
  z: number;
  baseZ: number;
  vz: number;
  speed: number;
  targetSpeed: number;
  surgeTimer: number;
  bobPhase: number;
  wingPhase: number;
  stunTimer: number;
  spinAngle: number;
  spinRate: number;
  turboTimer: number;
  waveTimer: number;
  boostCooldown: number;
  hitCooldown: number;
  bumpCooldown: number;
  statusKind: DuckStatusKind;
  statusTimer: number;
  finishedRank: number | null;
  podiumSlot: 1 | 2 | 3 | null;
  duckMesh: THREE.Mesh;
  rippleMesh: THREE.Mesh;
  sprite: THREE.Sprite;
  statusSprite: THREE.Sprite;
  badgeBaseY: number;
}

interface ActiveProjectile {
  active: boolean;
  kind: 'bazooka' | 'glove';
  ownerIdx: number;
  ownerName: string;
  targetIdx: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface BananaHazard {
  active: boolean;
  ownerIdx: number;
  ownerName: string;
  x: number;
  z: number;
  life: number;
  rot: number;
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
  isFlame: boolean;
}

interface LiveAlert {
  text: string;
  tone: 'overtake' | WeaponKind;
}

const DURATION_OPTIONS = [
  { label: '15s', value: 15, courseLength: 108 },
  { label: '30s', value: 30, courseLength: 185 },
  { label: '1m', value: 60, courseLength: 285 },
];

const MAX_FOAM_PARTICLES = 520;
const MAX_PROJECTILES = 24;
const MAX_BANANAS = 24;

// Module-scope reusable scratch objects (zero GC in render loop)
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _camLookCurrent = new THREE.Vector3(6, 1.1, 0);

function createBananaGeometry(): THREE.BufferGeometry {
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.42, 0.08, 0.16),
    new THREE.Vector3(0, 0.24, -0.22),
    new THREE.Vector3(0.42, 0.08, 0.16)
  );
  return new THREE.TubeGeometry(curve, 12, 0.09, 8, false);
}

function disposeGroupExceptShared(
  root: THREE.Object3D,
  sharedGeos: Set<THREE.BufferGeometry>,
  sharedMats: Set<THREE.Material>
): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !sharedGeos.has(mesh.geometry)) {
      mesh.geometry.dispose();
    }
    const mat = (obj as { material?: THREE.Material | THREE.Material[] }).material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => {
        if (!sharedMats.has(m)) disposeMaterialWithTextures(m);
      });
    } else if (mat && !sharedMats.has(mat)) {
      disposeMaterialWithTextures(mat);
    }
  });
}

interface SceneEngine {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  envTex: THREE.Texture;
  hemiLight: THREE.HemisphereLight;
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  duckGroup: THREE.Group;
  sceneryGroup: THREE.Group;
  hazardGroup: THREE.Group;
  finishGroup: THREE.Group;
  waterUniforms: {
    uTime: { value: number };
    uDeepColor: { value: THREE.Color };
    uMidColor: { value: THREE.Color };
    uFoamColor: { value: THREE.Color };
    uWaveAmp: { value: number };
    uFlowSpeed: { value: number };
  };
  waterMesh: THREE.Mesh;
  waterMat: THREE.MeshStandardMaterial;
  bedMesh: THREE.Mesh;
  bedMat: THREE.MeshStandardMaterial;
  bannerTex: THREE.CanvasTexture;
  bannerCanvas: HTMLCanvasElement;
  flagMesh: THREE.Mesh | null;
  instancedCrates: THREE.InstancedMesh | null;
  obstacleFoamMesh: THREE.InstancedMesh | null;
  boostPadsMesh: THREE.InstancedMesh | null;
  rainMesh: THREE.InstancedMesh | null;
  rainCount: number;
  obstacles: CourseObstacle[];
  boostPads: BoostPad[];
  crates: MysteryCrate[];
  builtInPalette: DuckCharacterTextureEntry[];
  customDuckEntry: DuckCharacterTextureEntry | null;
  duckBillboardGeo: THREE.PlaneGeometry;
  duckRippleGeo: THREE.RingGeometry;
  duckRippleMat: THREE.MeshBasicMaterial;
  instancedRockets: THREE.InstancedMesh | null;
  bazookaMesh: THREE.InstancedMesh;
  gloveMesh: THREE.InstancedMesh;
  bananaMesh: THREE.InstancedMesh;
  waveMesh: THREE.InstancedMesh;
  foamMesh: THREE.InstancedMesh;
  foamPool: FoamParticle[];
  foamCursor: number;
  projectiles: ActiveProjectile[];
  bananas: BananaHazard[];
  statusTextures: Record<Exclude<DuckStatusKind, 'none'>, THREE.CanvasTexture>;
  crateTex: THREE.CanvasTexture;
  sharedGeos: {
    foamRing: THREE.BufferGeometry;
    crate: THREE.BufferGeometry;
    rocket: THREE.BufferGeometry;
    bazooka: THREE.BufferGeometry;
    glove: THREE.BufferGeometry;
    banana: THREE.BufferGeometry;
    wave: THREE.BufferGeometry;
  };
  sharedMats: {
    foamRing: THREE.MeshStandardMaterial;
    crate: THREE.MeshStandardMaterial;
    rocket: THREE.MeshStandardMaterial;
    bazooka: THREE.MeshStandardMaterial;
    glove: THREE.MeshStandardMaterial;
    banana: THREE.MeshStandardMaterial;
    wave: THREE.MeshStandardMaterial;
  };
  sharedGeoSet: Set<THREE.BufferGeometry>;
  sharedMatSet: Set<THREE.Material>;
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
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const engineRef = useRef<SceneEngine | null>(null);
  const ducksRef = useRef<DuckState[]>([]);

  const [mapSelection, setMapSelection] = useState<'auto' | DuckMapId>('auto');
  const [autoMapIndex, setAutoMapIndex] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(MAP_SEQ_STORAGE_KEY);
      const parsed = saved ? parseInt(saved, 10) : 0;
      return Number.isFinite(parsed) ? ((parsed % DUCK_MAPS.length) + DUCK_MAPS.length) % DUCK_MAPS.length : 0;
    } catch {
      return 0;
    }
  });
  const [customDuckDataUrl, setCustomDuckDataUrl] = useState<string | null>(() => {
    try {
      return localStorage.getItem(CUSTOM_DUCK_STORAGE_KEY);
    } catch {
      return null;
    }
  });

  const activeMapConfig: DuckMapConfig =
    mapSelection === 'auto' ? DUCK_MAPS[autoMapIndex % DUCK_MAPS.length] : getMapConfig(mapSelection);

  const isRacingRef = useRef(false);
  const isPausedRef = useRef(false);
  const podiumPhaseRef = useRef(false);
  const cameraPresetRef = useRef<CameraPreset>('drone');
  const activeMapRef = useRef<DuckMapConfig>(activeMapConfig);
  const durationSecRef = useRef<number>(15);
  const courseLengthRef = useRef<number>(108);
  const elapsedSecRef = useRef<number>(0);
  const finishedOrderRef = useRef<string[]>([]);
  const lastQuackAtRef = useRef<number>(0);
  const lastUiSyncAtRef = useRef<number>(0);
  const lastHandledNonceRef = useRef<number>(0);
  const lastLeaderNameRef = useRef<string>('');
  const lastOvertakeSfxAtRef = useRef<number>(0);
  const lastSplashSfxAtRef = useRef<number>(0);
  const nextAutoGadgetAtRef = useRef<number>(3.2);
  const overtakeZoomRef = useRef<number>(0);
  const actionZoomRef = useRef<number>(0);
  const droneRollRef = useRef<number>(0);
  const winnerTimeoutRef = useRef<number | null>(null);

  const [isRacing, setIsRacing] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [raceDuration, setRaceDuration] = useState<number>(15);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('drone');
  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const [leaderName, setLeaderName] = useState<string>('');
  const [liveAlert, setLiveAlert] = useState<LiveAlert | null>(null);
  const [podium, setPodium] = useState<string[]>([]);
  const [winner, setWinner] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const activeDurationMeta =
    DURATION_OPTIONS.find((d) => d.value === raceDuration) || DURATION_OPTIONS[0];

  useEffect(() => {
    cameraPresetRef.current = cameraPreset;
  }, [cameraPreset]);

  useEffect(() => {
    activeMapRef.current = activeMapConfig;
  }, [activeMapConfig]);

  useEffect(() => {
    durationSecRef.current = activeDurationMeta.value;
    courseLengthRef.current = activeDurationMeta.courseLength;
  }, [activeDurationMeta]);

  const spawnFoam = useCallback(
    (
      engine: SceneEngine,
      x: number,
      y: number,
      z: number,
      vx: number,
      vy: number,
      vz: number,
      scale: number,
      maxLife: number,
      isFlame = false
    ) => {
      const idx = engine.foamCursor;
      engine.foamCursor = (engine.foamCursor + 1) % MAX_FOAM_PARTICLES;
      const p = engine.foamPool[idx];
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = vx;
      p.vy = vy;
      p.vz = vz;
      p.life = 0;
      p.maxLife = maxLife;
      p.scale = scale;
      p.isFlame = isFlame;

      _color.set(isFlame ? (Math.random() < 0.5 ? '#FF4500' : '#FACC15') : '#E0F2FE');
      engine.foamMesh.setColorAt(idx, _color);
      if (engine.foamMesh.instanceColor) engine.foamMesh.instanceColor.needsUpdate = true;
    },
    []
  );

  const rebuildSceneryAndFinish = useCallback(
    (engine: SceneEngine, mapConfig: DuckMapConfig, courseLen: number, duckCount: number) => {
      disposeGroupExceptShared(engine.sceneryGroup, engine.sharedGeoSet, engine.sharedMatSet);
      engine.sceneryGroup.clear();
      disposeGroupExceptShared(engine.hazardGroup, engine.sharedGeoSet, engine.sharedMatSet);
      engine.hazardGroup.clear();
      disposeGroupExceptShared(engine.finishGroup, engine.sharedGeoSet, engine.sharedMatSet);
      engine.finishGroup.clear();

      engine.flagMesh = null;
      engine.instancedCrates = null;
      engine.obstacleFoamMesh = null;
      engine.boostPadsMesh = null;
      engine.rainMesh = null;
      engine.rainCount = 0;
      engine.obstacles = [];
      engine.boostPads = [];
      engine.crates = [];

      // Apply Map Atmosphere, Lighting & Flowing Water Shader Uniforms
      engine.scene.background = new THREE.Color(mapConfig.skyHex);
      engine.scene.fog = new THREE.FogExp2(mapConfig.fogHex, mapConfig.fogDensity);
      engine.hemiLight.color.set(mapConfig.hemiSkyHex);
      engine.hemiLight.groundColor.set(mapConfig.hemiGroundHex);
      engine.keyLight.color.set(mapConfig.keyLightHex);
      engine.keyLight.intensity = mapConfig.keyLightIntensity;
      engine.rimLight.color.set(mapConfig.rimLightHex);

      engine.waterMat.color.set(mapConfig.waterBaseHex);
      engine.waterMat.opacity = mapConfig.waterOpacity;
      engine.waterUniforms.uDeepColor.value.setRGB(
        mapConfig.waterDeepRgb[0],
        mapConfig.waterDeepRgb[1],
        mapConfig.waterDeepRgb[2]
      );
      engine.waterUniforms.uMidColor.value.setRGB(
        mapConfig.waterMidRgb[0],
        mapConfig.waterMidRgb[1],
        mapConfig.waterMidRgb[2]
      );
      engine.waterUniforms.uFoamColor.value.setRGB(
        mapConfig.waterFoamRgb[0],
        mapConfig.waterFoamRgb[1],
        mapConfig.waterFoamRgb[2]
      );
      engine.waterUniforms.uWaveAmp.value = mapConfig.waveAmp;
      engine.waterUniforms.uFlowSpeed.value = mapConfig.flowSpeed;
      engine.bedMat.color.set(mapConfig.bedHex);

      const riverHalfWidth = Math.min(
        22,
        Math.max(10.5, 8.2 + Math.sqrt(Math.max(1, duckCount)) * 1.15)
      );
      const totalSpanX = courseLen + 125;

      // Resize water & riverbed planes
      engine.waterMesh.geometry.dispose();
      engine.waterMesh.geometry = new THREE.PlaneGeometry(
        totalSpanX,
        riverHalfWidth * 2 + 2,
        150,
        28
      );
      engine.waterMesh.geometry.rotateX(-Math.PI / 2);
      engine.waterMesh.position.set(courseLen * 0.5, 0, 0);

      engine.bedMesh.geometry.dispose();
      engine.bedMesh.geometry = new THREE.PlaneGeometry(totalSpanX + 40, riverHalfWidth * 2 + 12);
      engine.bedMesh.geometry.rotateX(-Math.PI / 2);
      engine.bedMesh.position.set(courseLen * 0.5, -1.65, 0);

      // Build map-specific banks, props, and obstacles
      const builtMap = buildMapEnvironment({
        mapConfig,
        courseLen,
        riverHalfWidth,
        sceneryGroup: engine.sceneryGroup,
        hazardGroup: engine.hazardGroup,
        foamRingGeo: engine.sharedGeos.foamRing,
        foamRingMat: engine.sharedMats.foamRing,
        isSoftwareGl: engine.isSoftwareGl,
      });
      engine.obstacles = builtMap.obstacles;
      engine.boostPads = builtMap.boostPads;
      engine.obstacleFoamMesh = builtMap.foamRingsMesh;
      engine.boostPadsMesh = builtMap.boostPadsMesh;
      engine.rainMesh = builtMap.rainMesh;
      engine.rainCount = builtMap.rainCount;

      // Scattered Mystery Crates (?) along course
      const crateCount = Math.max(10, Math.min(28, Math.round(courseLen / 9)));
      const crates: MysteryCrate[] = [];
      for (let i = 0; i < crateCount; i++) {
        const cx = courseLen * (0.09 + (i / crateCount) * 0.78);
        const cz = Math.cos(i * 3.1 + 0.5) * (riverHalfWidth - 1.6);
        const nearObs = engine.obstacles.some(
          (b) => Math.hypot(b.x - cx, b.z - cz) < b.radius + 2.0
        );
        crates.push({
          x: cx,
          z: nearObs ? -cz : cz,
          bobPhase: i * 1.1,
          collected: false,
        });
      }
      engine.crates = crates;

      if (crates.length > 0) {
        const cratesMesh = new THREE.InstancedMesh(
          engine.sharedGeos.crate,
          engine.sharedMats.crate,
          crates.length
        );
        cratesMesh.frustumCulled = false;
        crates.forEach((cr, idx) => {
          _pos.set(cr.x, 0.52, cr.z);
          _quat.identity();
          _scale.set(1, 1, 1);
          _mat4.compose(_pos, _quat, _scale);
          cratesMesh.setMatrixAt(idx, _mat4);
        });
        engine.hazardGroup.add(cratesMesh);
        engine.instancedCrates = cratesMesh;
      }

      // Stadium Neon Light Posts
      const postCountPerSide = Math.max(6, Math.round(courseLen / 24));
      const totalPosts = postCountPerSide * 2;
      const poleGeo = new THREE.CylinderGeometry(0.14, 0.18, 5.2, 10);
      poleGeo.translate(0, 2.6, 0);
      const poleMat = new THREE.MeshStandardMaterial({
        color: '#1E293B',
        metalness: 0.8,
        roughness: 0.3,
      });
      const poles = new THREE.InstancedMesh(poleGeo, poleMat, totalPosts);

      const orbGeo = new THREE.SphereGeometry(0.34, 12, 10);
      orbGeo.translate(0, 5.3, 0);
      const orbMat = new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        emissive: mapConfig.rimLightHex,
        emissiveIntensity: 1.4,
        roughness: 0.2,
      });
      const orbs = new THREE.InstancedMesh(orbGeo, orbMat, totalPosts);

      let pIdx = 0;
      for (const side of [-1, 1]) {
        for (let i = 0; i < postCountPerSide; i++) {
          const px = 4 + (i / Math.max(1, postCountPerSide - 1)) * (courseLen - 6);
          const pz = side * (riverHalfWidth + 2.8);
          _pos.set(px, 0.56, pz);
          _quat.identity();
          _scale.set(1, 1, 1);
          _mat4.compose(_pos, _quat, _scale);
          poles.setMatrixAt(pIdx, _mat4);
          orbs.setMatrixAt(pIdx, _mat4);
          _color.set(i % 2 === 0 ? mapConfig.rimLightHex : '#F5B800');
          orbs.setColorAt(pIdx, _color);
          pIdx++;
        }
      }
      poles.computeBoundingSphere();
      orbs.computeBoundingSphere();
      if (orbs.instanceColor) orbs.instanceColor.needsUpdate = true;
      engine.sceneryGroup.add(poles, orbs);

      // Start Gate Line strip
      const startRopeMat = new THREE.MeshStandardMaterial({
        color: '#06B6D4',
        emissive: '#06B6D4',
        emissiveIntensity: 0.75,
        roughness: 0.3,
      });
      const startRope = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.09, riverHalfWidth * 2, 10),
        startRopeMat
      );
      startRope.rotation.x = Math.PI / 2;
      startRope.position.set(0, 0.08, 0);
      engine.sceneryGroup.add(startRope);

      // GRAND 3D FINISH LINE ARCH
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

        const pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.68, 0.78, pillarH, 16),
          pillarMat
        );
        pillar.position.set(courseLen, pillarH / 2 + 0.8, pz);
        pillar.castShadow = true;

        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.16, 12, 24), redNeonMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(courseLen, pillarH + 0.9, pz);

        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 12), goldMat);
        cap.position.set(courseLen, pillarH + 1.25, pz);

        engine.finishGroup.add(plinth, pillar, ring, cap);
      });

      const beam = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.95, archSpanZ + 1.4), goldMat);
      beam.position.set(courseLen, pillarH + 0.45, 0);
      beam.castShadow = true;
      engine.finishGroup.add(beam);

      const bannerW = Math.min(archSpanZ - 2.4, 22);
      const bannerH = bannerW * 0.26;
      const bannerGeo = new THREE.BoxGeometry(0.45, bannerH, bannerW);
      const bannerFaceMat = new THREE.MeshStandardMaterial({
        map: engine.bannerTex,
        roughness: 0.35,
        metalness: 0.1,
      });
      const bannerBoard = new THREE.Mesh(bannerGeo, [
        bannerFaceMat,
        bannerFaceMat,
        goldMat,
        goldMat,
        goldMat,
        goldMat,
      ]);
      bannerBoard.position.set(courseLen, pillarH - bannerH * 0.5 - 0.15, 0);
      engine.finishGroup.add(bannerBoard);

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

      const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 8), goldMat);
      flagPole.position.set(courseLen, pillarH + 2.6, archHalfZ);
      engine.finishGroup.add(flagPole);

      const flagGeo = new THREE.PlaneGeometry(3.4, 1.5, 10, 4);
      flagGeo.translate(1.7, 0, 0);
      const flagMesh = new THREE.Mesh(
        flagGeo,
        new THREE.MeshStandardMaterial({
          map: engine.bannerTex,
          side: THREE.DoubleSide,
          roughness: 0.45,
        })
      );
      flagMesh.position.set(courseLen, pillarH + 3.5, archHalfZ);
      flagMesh.rotation.y = -Math.PI / 2;
      engine.finishGroup.add(flagMesh);
      engine.flagMesh = flagMesh;

      // COMPOSITE 3D FINISH-LINE PODIUM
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

      [
        { rank: '1ST', z: 0, h: 2.15, mat: goldMat, accent: '#F5B800' },
        { rank: '2ND', z: -2.85, h: 1.45, mat: silverMat, accent: '#E2E8F0' },
        { rank: '3RD', z: 2.85, h: 1.0, mat: bronzeMat, accent: '#F59E0B' },
      ].forEach((tier) => {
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
      ducksRef.current.forEach((d) => {
        if (d.sprite.material.map) d.sprite.material.map.dispose();
        d.sprite.material.dispose();
        d.statusSprite.material.dispose();
        engine.duckGroup.remove(d.duckMesh);
        engine.duckGroup.remove(d.rippleMesh);
        engine.duckGroup.remove(d.sprite);
        engine.duckGroup.remove(d.statusSprite);
      });
      ducksRef.current = [];

      if (engine.instancedRockets) {
        engine.duckGroup.remove(engine.instancedRockets);
        engine.instancedRockets = null;
      }

      engine.projectiles.forEach((pr) => (pr.active = false));
      engine.bananas.forEach((bn) => (bn.active = false));
      engine.crates.forEach((cr) => (cr.collected = false));

      if (names.length === 0) return;

      const count = names.length;
      const riverHalfWidth = Math.min(22, Math.max(10.5, 8.2 + Math.sqrt(count) * 1.15));
      const usableHalfZ = riverHalfWidth - 1.2;
      const maxAniso = engine.renderer.capabilities.getMaxAnisotropy();

      const rockets = new THREE.InstancedMesh(
        engine.sharedGeos.rocket,
        engine.sharedMats.rocket,
        count
      );
      rockets.frustumCulled = false;
      engine.duckGroup.add(rockets);
      engine.instancedRockets = rockets;

      const baseAvgSpeed = courseLen / Math.max(8, durationSecRef.current);

      const newDucks: DuckState[] = names.map((name, idx) => {
        const ratio = count === 1 ? 0.5 : idx / Math.max(1, count - 1);
        const laneZ = -usableHalfZ + ratio * (usableHalfZ * 2);
        const accentHex = ACCENT_PALETTE[idx % ACCENT_PALETTE.length];

        // Assign custom uploaded duck to Player #1 (idx === 0) if available; otherwise cycle the 21 glossy cartoon ducks
        const useCustom = idx === 0 && engine.customDuckEntry !== null;
        const charEntry = useCustom
          ? engine.customDuckEntry!
          : engine.builtInPalette[idx % engine.builtInPalette.length];

        const duckMesh = new THREE.Mesh(engine.duckBillboardGeo, charEntry.material);
        duckMesh.position.set(0, 0.08, laneZ);
        engine.duckGroup.add(duckMesh);

        const rippleMesh = new THREE.Mesh(engine.duckRippleGeo, engine.duckRippleMat);
        rippleMesh.rotation.x = -Math.PI / 2;
        rippleMesh.position.set(0, 0.04, laneZ);
        engine.duckGroup.add(rippleMesh);

        const laneNumber = idx + 1;
        const sprite = createNameBadgeSprite(name, laneNumber, accentHex, maxAniso);
        const badgeBaseY = 2.62 + (idx % 3) * 0.44;
        sprite.position.set(0, badgeBaseY, laneZ);
        engine.duckGroup.add(sprite);

        const statusMat = new THREE.SpriteMaterial({
          map: engine.statusTextures.rocket,
          transparent: true,
          depthWrite: false,
          sizeAttenuation: true,
        });
        const statusSprite = new THREE.Sprite(statusMat);
        statusSprite.scale.set(2.25, 0.86, 1);
        statusSprite.visible = false;
        engine.duckGroup.add(statusSprite);

        return {
          name,
          laneNumber,
          x: 0,
          y: 0.08,
          z: laneZ,
          baseZ: laneZ,
          vz: 0,
          speed: baseAvgSpeed * (0.85 + Math.random() * 0.3),
          targetSpeed: baseAvgSpeed * (0.8 + Math.random() * 0.45),
          surgeTimer: Math.random() * 1.4,
          bobPhase: Math.random() * Math.PI * 2,
          wingPhase: Math.random() * Math.PI * 2,
          stunTimer: 0,
          spinAngle: 0,
          spinRate: 0,
          turboTimer: 0,
          waveTimer: 0,
          boostCooldown: 0,
          hitCooldown: 0,
          bumpCooldown: 0,
          statusKind: 'none',
          statusTimer: 0,
          finishedRank: null,
          podiumSlot: null,
          duckMesh,
          rippleMesh,
          sprite,
          statusSprite,
          badgeBaseY,
        };
      });

      ducksRef.current = newDucks;
    },
    []
  );

  const syncDuckMatrices = useCallback((engine: SceneEngine, timeSec: number) => {
    const ducks = ducksRef.current;
    if (ducks.length === 0 || !engine.instancedRockets) return;

    const activeSwim = isRacingRef.current && !isPausedRef.current;
    const camX = engine.camera.position.x;
    const camZ = engine.camera.position.z;
    const waveAmp = engine.waterUniforms.uWaveAmp.value;
    let activeWaveIdx = 0;

    for (let i = 0; i < ducks.length; i++) {
      const d = ducks[i];
      const onPodium = podiumPhaseRef.current && d.podiumSlot !== null;
      const waveLift = d.waveTimer > 0 ? 0.38 + Math.sin(timeSec * 12) * 0.08 : 0;
      const waterWave =
        Math.sin(d.x * 0.44 - timeSec * 3.8 * engine.waterUniforms.uFlowSpeed.value + d.z * 0.28) *
        0.1 *
        waveAmp;
      const bob = onPodium
        ? Math.abs(Math.sin(timeSec * 6.5 + d.bobPhase)) * (d.podiumSlot === 1 ? 0.36 : 0.22)
        : waterWave + Math.sin(timeSec * (activeSwim ? 6.4 : 2.5) + d.bobPhase) * 0.07;

      const baseY = d.y + bob + waveLift;
      const duckScale = onPodium && d.podiumSlot === 1 ? 1.24 : onPodium ? 1.08 : 1.0;

      // Billboard cleanly toward camera yaw + spin-out rotation + playful banking roll
      const faceYaw = Math.atan2(camX - d.x, camZ - d.z);
      const bankRoll =
        THREE.MathUtils.clamp(-d.vz * 0.035, -0.26, 0.26) +
        Math.sin(timeSec * (activeSwim ? 8.5 : 2.4) + d.bobPhase) * (activeSwim ? 0.055 : 0.02);
      const turboTilt = d.turboTimer > 0 ? -0.14 : 0;

      d.duckMesh.position.set(d.x, baseY, d.z);
      d.duckMesh.rotation.set(turboTilt, faceYaw + d.spinAngle, bankRoll);
      d.duckMesh.scale.set(duckScale, duckScale, duckScale);

      // Animated water ripple ring underneath racing duck
      if (onPodium) {
        d.rippleMesh.visible = false;
      } else {
        d.rippleMesh.visible = true;
        const rPulse = 0.85 + Math.sin(timeSec * (activeSwim ? 8.2 : 3.2) + d.bobPhase) * 0.18;
        d.rippleMesh.position.set(d.x, 0.05 + waterWave * 0.4, d.z);
        d.rippleMesh.scale.set(rPulse, rPulse, 1);
      }

      // Back Jet Pack Booster (visible when turboTimer > 0)
      if (d.turboTimer > 0) {
        _pos.set(d.x - 0.52, baseY + 0.72 * duckScale, d.z);
        _euler.set(0, 0, Math.PI / 2 - 0.2);
        _quat.setFromEuler(_euler);
        _scale.set(1.15, 1.15, 1.15);
      } else {
        _pos.set(0, -50, 0);
        _quat.identity();
        _scale.set(0.001, 0.001, 0.001);
      }
      _mat4.compose(_pos, _quat, _scale);
      engine.instancedRockets.setMatrixAt(i, _mat4);

      // Surfing Tsunami Wave Mesh under duck
      if (d.waveTimer > 0 && activeWaveIdx < 12) {
        _pos.set(d.x + 0.15, 0.24, d.z);
        _euler.set(0, Math.PI / 2, 0);
        _quat.setFromEuler(_euler);
        _scale.set(1.45, 1.05, 1.55);
        _mat4.compose(_pos, _quat, _scale);
        engine.waveMesh.setMatrixAt(activeWaveIdx, _mat4);
        activeWaveIdx++;
      }

      // Floating Name Sprite & Floating 3D Status/Weapon Icon Sprite
      const badgeY = onPodium
        ? baseY + 2.55 * duckScale
        : d.badgeBaseY + bob * 1.1 + waveLift;
      d.sprite.position.set(d.x, badgeY, d.z);

      if (d.statusKind !== 'none' && d.statusTimer > 0) {
        const tex = engine.statusTextures[d.statusKind];
        if (d.statusSprite.material.map !== tex) {
          d.statusSprite.material.map = tex;
          d.statusSprite.material.needsUpdate = true;
        }
        d.statusSprite.visible = true;
        d.statusSprite.position.set(
          d.x,
          badgeY + 0.92 + Math.sin(timeSec * 9) * 0.08,
          d.z
        );
      } else {
        d.statusSprite.visible = false;
      }
    }

    for (let w = activeWaveIdx; w < 12; w++) {
      _pos.set(0, -50, 0);
      _quat.identity();
      _scale.set(0.001, 0.001, 0.001);
      _mat4.compose(_pos, _quat, _scale);
      engine.waveMesh.setMatrixAt(w, _mat4);
    }

    engine.instancedRockets.instanceMatrix.needsUpdate = true;
    engine.waveMesh.instanceMatrix.needsUpdate = true;
  }, []);

  // Initialize Three.js WebGL Stage once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = createStudioRenderer(container, isSoftwareGl, { exposure: 1.14 });
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const initMap = activeMapRef.current;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initMap.skyHex);
    scene.fog = new THREE.FogExp2(initMap.fogHex, initMap.fogDensity);

    const envTex = setupStudioEnvironment(renderer, scene);

    const aspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(46, aspect, 0.3, 450);
    camera.position.set(-12, 7.8, 12.5);
    _camLookCurrent.set(8, 1.2, 0);
    camera.lookAt(_camLookCurrent);

    // 3-Point Outdoor Sunlight Rig
    const hemiLight = new THREE.HemisphereLight(initMap.hemiSkyHex, initMap.hemiGroundHex, 1.05);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(initMap.keyLightHex, initMap.keyLightIntensity);
    keyLight.position.set(45, 55, 35);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(initMap.rimLightHex, 1.15);
    rimLight.position.set(-30, 18, -35);
    scene.add(rimLight);

    // Dynamic Multi-Map Flowing Water Shader
    const waterUniforms = {
      uTime: { value: 0 },
      uDeepColor: {
        value: new THREE.Color(
          initMap.waterDeepRgb[0],
          initMap.waterDeepRgb[1],
          initMap.waterDeepRgb[2]
        ),
      },
      uMidColor: {
        value: new THREE.Color(
          initMap.waterMidRgb[0],
          initMap.waterMidRgb[1],
          initMap.waterMidRgb[2]
        ),
      },
      uFoamColor: {
        value: new THREE.Color(
          initMap.waterFoamRgb[0],
          initMap.waterFoamRgb[1],
          initMap.waterFoamRgb[2]
        ),
      },
      uWaveAmp: { value: initMap.waveAmp },
      uFlowSpeed: { value: initMap.flowSpeed },
    };
    const waterGeo = new THREE.PlaneGeometry(240, 24, 120, 22);
    waterGeo.rotateX(-Math.PI / 2);

    const waterMat = new THREE.MeshStandardMaterial({
      color: initMap.waterBaseHex,
      roughness: 0.14,
      metalness: 0.3,
      transparent: true,
      opacity: initMap.waterOpacity,
    });

    waterMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = waterUniforms.uTime;
      shader.uniforms.uDeepColor = waterUniforms.uDeepColor;
      shader.uniforms.uMidColor = waterUniforms.uMidColor;
      shader.uniforms.uFoamColor = waterUniforms.uFoamColor;
      shader.uniforms.uWaveAmp = waterUniforms.uWaveAmp;
      shader.uniforms.uFlowSpeed = waterUniforms.uFlowSpeed;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uTime;
           uniform float uWaveAmp;
           uniform float uFlowSpeed;
           varying float vWaveCrest;
           varying vec2 vRiverUv;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float tFlow = uTime * uFlowSpeed;
           float w1 = sin(position.x * 0.44 - tFlow * 3.8 + position.z * 0.28) * 0.14 * uWaveAmp;
           float w2 = cos(position.x * 0.25 - tFlow * 2.6 - position.z * 0.48) * 0.11 * uWaveAmp;
           float w3 = sin(position.x * 0.92 - tFlow * 5.2 + position.z * 0.78) * 0.05 * uWaveAmp;
           transformed.y += w1 + w2 + w3;
           vWaveCrest = clamp((w1 + w2 + w3) * 3.1 + 0.5, 0.0, 1.0);
           vRiverUv = vec2(position.x * 0.2 - tFlow * 1.85, position.z * 0.4);`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform vec3 uDeepColor;
           uniform vec3 uMidColor;
           uniform vec3 uFoamColor;
           varying float vWaveCrest;
           varying vec2 vRiverUv;`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float streakA = sin(vRiverUv.x * 4.5 + sin(vRiverUv.y * 5.0)) * 0.5 + 0.5;
           float streakB = cos(vRiverUv.x * 8.2 - vRiverUv.y * 3.2) * 0.5 + 0.5;
           float sunGlint = smoothstep(0.84, 0.99, vWaveCrest * 0.68 + streakA * 0.22 + streakB * 0.16);
           float whitewater = smoothstep(0.66, 0.95, vWaveCrest * 0.7 + streakA * 0.35);
           diffuseColor.rgb = mix(uDeepColor, uMidColor, vWaveCrest);
           diffuseColor.rgb = mix(diffuseColor.rgb, uFoamColor, whitewater * 0.42);
           diffuseColor.rgb += vec3(0.24, 0.28, 0.30) * sunGlint;`
        );
    };

    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.receiveShadow = true;
    scene.add(waterMesh);

    const bedGeo = new THREE.PlaneGeometry(280, 36);
    bedGeo.rotateX(-Math.PI / 2);
    const bedMat = new THREE.MeshStandardMaterial({ color: initMap.bedHex, roughness: 0.95 });
    const bedMesh = new THREE.Mesh(bedGeo, bedMat);
    bedMesh.position.y = -1.65;
    scene.add(bedMesh);

    const duckGroup = new THREE.Group();
    const sceneryGroup = new THREE.Group();
    const hazardGroup = new THREE.Group();
    const finishGroup = new THREE.Group();
    scene.add(sceneryGroup, hazardGroup, finishGroup, duckGroup);

    // Pooled Foam + Flame Particles
    const foamGeo = new THREE.SphereGeometry(0.18, 6, 5);
    const foamMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      emissive: '#38BDF8',
      emissiveIntensity: 0.25,
      roughness: 0.35,
      transparent: true,
      opacity: 0.88,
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
      isFlame: false,
    }));
    _pos.set(0, -50, 0);
    _quat.identity();
    _scale.set(0.001, 0.001, 0.001);
    _mat4.compose(_pos, _quat, _scale);
    _color.set('#E0F2FE');
    for (let i = 0; i < MAX_FOAM_PARTICLES; i++) {
      foamMesh.setMatrixAt(i, _mat4);
      foamMesh.setColorAt(i, _color);
    }
    scene.add(foamMesh);

    // Weapon & Hazard InstancedMeshes
    const crateTex = createCrateTexture();
    const bazookaGeo = new THREE.SphereGeometry(0.42, 12, 10);
    const bazookaMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#06B6D4',
      emissiveIntensity: 1.25,
      roughness: 0.15,
    });
    const bazookaMesh = new THREE.InstancedMesh(bazookaGeo, bazookaMat, MAX_PROJECTILES);
    bazookaMesh.frustumCulled = false;

    const gloveGeo = new THREE.SphereGeometry(0.48, 12, 10);
    gloveGeo.scale(1.25, 0.92, 0.95);
    const gloveMat = new THREE.MeshStandardMaterial({
      color: '#FF0033',
      emissive: '#991B1B',
      emissiveIntensity: 0.45,
      roughness: 0.28,
    });
    const gloveMesh = new THREE.InstancedMesh(gloveGeo, gloveMat, MAX_PROJECTILES);
    gloveMesh.frustumCulled = false;

    const bananaGeo = createBananaGeometry();
    const bananaMat = new THREE.MeshStandardMaterial({
      color: '#FACC15',
      emissive: '#CA8A04',
      emissiveIntensity: 0.3,
      roughness: 0.32,
    });
    const bananaMesh = new THREE.InstancedMesh(bananaGeo, bananaMat, MAX_BANANAS);
    bananaMesh.frustumCulled = false;

    const waveGeo = new THREE.CylinderGeometry(0.85, 1.35, 1.25, 14, 1, false, 0, Math.PI);
    waveGeo.rotateZ(Math.PI / 2);
    const waveMat = new THREE.MeshStandardMaterial({
      color: '#7DD3FC',
      emissive: '#0284C7',
      emissiveIntensity: 0.5,
      roughness: 0.18,
      transparent: true,
      opacity: 0.82,
    });
    const waveMesh = new THREE.InstancedMesh(waveGeo, waveMat, 12);
    waveMesh.frustumCulled = false;

    for (let i = 0; i < MAX_PROJECTILES; i++) {
      bazookaMesh.setMatrixAt(i, _mat4);
      gloveMesh.setMatrixAt(i, _mat4);
    }
    for (let i = 0; i < MAX_BANANAS; i++) bananaMesh.setMatrixAt(i, _mat4);
    for (let i = 0; i < 12; i++) waveMesh.setMatrixAt(i, _mat4);
    scene.add(bazookaMesh, gloveMesh, bananaMesh, waveMesh);

    const statusTextures = createAllStatusTextures();

    const bannerCanvas = document.createElement('canvas');
    bannerCanvas.width = 1024;
    bannerCanvas.height = 256;
    paintBannerCanvas(bannerCanvas, hubConfig.channelName, initMap.shortName, null, null);
    const bannerTex = new THREE.CanvasTexture(bannerCanvas);
    bannerTex.colorSpace = THREE.SRGBColorSpace;
    bannerTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const builtInPalette = preloadBuiltInDuckPalette(maxAniso);
    const customDuckEntry = customDuckDataUrl
      ? createDuckBillboardMaterial(customDuckDataUrl, '#F5B800', maxAniso)
      : null;

    const duckBillboardGeo = new THREE.PlaneGeometry(2.15, 2.15);
    duckBillboardGeo.translate(0, 1.075, 0);

    const duckRippleGeo = new THREE.RingGeometry(0.55, 0.92, 20);
    const duckRippleMat = new THREE.MeshBasicMaterial({
      color: '#E0F2FE',
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const sharedGeos = {
      foamRing: new THREE.RingGeometry(0.86, 1.24, 24),
      crate: new THREE.BoxGeometry(0.88, 0.88, 0.88),
      rocket: new THREE.CylinderGeometry(0.11, 0.15, 0.62, 10),
      bazooka: bazookaGeo,
      glove: gloveGeo,
      banana: bananaGeo,
      wave: waveGeo,
    };

    const sharedMats = {
      foamRing: new THREE.MeshStandardMaterial({
        color: '#E0F2FE',
        emissive: '#38BDF8',
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.68,
        side: THREE.DoubleSide,
        roughness: 0.3,
      }),
      crate: new THREE.MeshStandardMaterial({
        map: crateTex,
        emissive: '#F59E0B',
        emissiveIntensity: 0.25,
        roughness: 0.3,
      }),
      rocket: new THREE.MeshStandardMaterial({
        color: '#EF4444',
        metalness: 0.72,
        roughness: 0.24,
      }),
      bazooka: bazookaMat,
      glove: gloveMat,
      banana: bananaMat,
      wave: waveMat,
    };

    const engine: SceneEngine = {
      scene,
      camera,
      renderer,
      envTex,
      hemiLight,
      keyLight,
      rimLight,
      duckGroup,
      sceneryGroup,
      hazardGroup,
      finishGroup,
      waterUniforms,
      waterMesh,
      waterMat,
      bedMesh,
      bedMat,
      bannerTex,
      bannerCanvas,
      flagMesh: null,
      instancedCrates: null,
      obstacleFoamMesh: null,
      boostPadsMesh: null,
      rainMesh: null,
      rainCount: 0,
      obstacles: [],
      boostPads: [],
      crates: [],
      builtInPalette,
      customDuckEntry,
      duckBillboardGeo,
      duckRippleGeo,
      duckRippleMat,
      instancedRockets: null,
      bazookaMesh,
      gloveMesh,
      bananaMesh,
      waveMesh,
      foamMesh,
      foamPool,
      foamCursor: 0,
      projectiles: Array.from({ length: MAX_PROJECTILES }, () => ({
        active: false,
        kind: 'bazooka',
        ownerIdx: 0,
        ownerName: '',
        targetIdx: -1,
        x: 0,
        y: -20,
        z: 0,
        vx: 0,
        vz: 0,
        life: 0,
        maxLife: 2,
      })),
      bananas: Array.from({ length: MAX_BANANAS }, () => ({
        active: false,
        ownerIdx: 0,
        ownerName: '',
        x: 0,
        z: 0,
        life: 0,
        rot: 0,
      })),
      statusTextures,
      crateTex,
      sharedGeos,
      sharedMats,
      sharedGeoSet: new Set(Object.values(sharedGeos)),
      sharedMatSet: new Set(Object.values(sharedMats)),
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

    const triggerWeapon = (duckIdx: number, weapon: WeaponKind) => {
      const ducks = ducksRef.current;
      const d = ducks[duckIdx];
      if (!d || d.finishedRank !== null) return;

      const baseSpeed = courseLengthRef.current / Math.max(8, durationSecRef.current);
      actionZoomRef.current = Math.max(actionZoomRef.current, 0.78);

      if (weapon === 'rocket') {
        d.turboTimer = 2.25;
        d.statusKind = 'rocket';
        d.statusTimer = 2.25;
        audioEngine.playRocketWhoosh();
        setLiveAlert({ text: `TURBO! ${d.name} fired Jet Pack!`, tone: 'rocket' });
        return;
      }

      if (weapon === 'tsunami') {
        d.waveTimer = 2.0;
        d.statusKind = 'wave';
        d.statusTimer = 2.0;
        audioEngine.playTsunamiWave();
        for (let j = 0; j < ducks.length; j++) {
          if (j === duckIdx) continue;
          const rival = ducks[j];
          if (rival.finishedRank !== null || rival.hitCooldown > 0) continue;
          const dx = rival.x - d.x;
          const dz = rival.z - d.z;
          if (Math.abs(dx) < 3.8 && Math.abs(dz) < 3.8) {
            rival.vz += (dz >= 0 ? 1 : -1) * 7.5;
            rival.speed *= 0.65;
            rival.hitCooldown = 1.1;
            spawnFoam(engine, rival.x, 0.3, rival.z, -2, 2.2, (dz >= 0 ? 1 : -1) * 2.5, 1.3, 0.65);
          }
        }
        setLiveAlert({ text: `TSUNAMI! ${d.name} rides a tidal wave!`, tone: 'tsunami' });
        return;
      }

      if (weapon === 'banana') {
        const slot = engine.bananas.find((b) => !b.active);
        if (slot) {
          slot.active = true;
          slot.ownerIdx = duckIdx;
          slot.ownerName = d.name;
          slot.x = Math.max(1, d.x - 1.5);
          slot.z = d.z;
          slot.life = 9.0;
          slot.rot = 0;
        }
        d.speed = Math.max(d.speed, baseSpeed * 1.18);
        audioEngine.playBrushPop(1.2);
        setLiveAlert({ text: `TRAP! ${d.name} dropped a Banana Peel!`, tone: 'banana' });
        return;
      }

      if (weapon === 'bazooka') {
        let bestTarget = -1;
        let bestDist = Infinity;
        for (let j = 0; j < ducks.length; j++) {
          if (j === duckIdx) continue;
          const o = ducks[j];
          if (o.finishedRank !== null) continue;
          if (o.x > d.x + 1.0 && o.x < d.x + 30) {
            const dist = Math.hypot(o.x - d.x, o.z - d.z);
            if (dist < bestDist) {
              bestDist = dist;
              bestTarget = j;
            }
          }
        }
        const slot = engine.projectiles.find((pr) => !pr.active);
        if (slot) {
          slot.active = true;
          slot.kind = 'bazooka';
          slot.ownerIdx = duckIdx;
          slot.ownerName = d.name;
          slot.targetIdx = bestTarget;
          slot.x = d.x + 1.1;
          slot.y = 0.72;
          slot.z = d.z;
          slot.vx = baseSpeed * 2.4 + 14;
          slot.vz = 0;
          slot.life = 0;
          slot.maxLife = 1.8;
        }
        d.statusKind = 'bazooka';
        d.statusTimer = 1.1;
        audioEngine.playBazookaBlast();
        setLiveAlert({ text: `WATER BAZOOKA! ${d.name} opened fire!`, tone: 'bazooka' });
        return;
      }

      // Giant Cartoon Boxing Glove / Hammer
      let nearTarget = -1;
      let nearDist = Infinity;
      for (let j = 0; j < ducks.length; j++) {
        if (j === duckIdx) continue;
        const o = ducks[j];
        if (o.finishedRank !== null) continue;
        const dist = Math.hypot(o.x - d.x, o.z - d.z);
        if (dist < 7.5 && dist < nearDist) {
          nearDist = dist;
          nearTarget = j;
        }
      }
      if (nearTarget >= 0) {
        const victim = ducks[nearTarget];
        const slot = engine.projectiles.find((pr) => !pr.active);
        if (slot) {
          slot.active = true;
          slot.kind = 'glove';
          slot.ownerIdx = duckIdx;
          slot.ownerName = d.name;
          slot.targetIdx = nearTarget;
          slot.x = d.x;
          slot.y = 0.85;
          slot.z = d.z;
          slot.vx = (victim.x - d.x) * 6;
          slot.vz = (victim.z - d.z) * 6;
          slot.life = 0;
          slot.maxLife = 0.55;
        }
        d.statusKind = 'glove';
        d.statusTimer = 1.0;
      } else {
        d.turboTimer = 1.6;
        d.statusKind = 'rocket';
        d.statusTimer = 1.6;
        audioEngine.playRocketWhoosh();
      }
    };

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

      // Animate obstacle whitewater foam rings, boost pads, rain & mystery crates
      if (!isPausedRef.current) {
        if (engine.obstacleFoamMesh && engine.obstacles.length > 0) {
          engine.obstacles.forEach((b, idx) => {
            const pulse = 1.15 + 0.22 * Math.sin(ambientTime * 4.5 + b.foamPhase);
            _pos.set(b.x, 0.07, b.z);
            _euler.set(Math.PI / 2, 0, ambientTime * 0.8 + b.foamPhase);
            _quat.setFromEuler(_euler);
            _scale.set(b.radius * pulse, b.radius * pulse, 1);
            _mat4.compose(_pos, _quat, _scale);
            engine.obstacleFoamMesh!.setMatrixAt(idx, _mat4);
          });
          engine.obstacleFoamMesh.instanceMatrix.needsUpdate = true;
        }

        if (engine.boostPadsMesh && engine.boostPads.length > 0) {
          engine.boostPads.forEach((bp, idx) => {
            const pulse = 0.94 + 0.14 * Math.sin(ambientTime * 6 + idx);
            _pos.set(bp.x, 0.09, bp.z);
            _euler.set(0, ambientTime * 1.4 + idx, 0);
            _quat.setFromEuler(_euler);
            _scale.set(pulse, 1, pulse);
            _mat4.compose(_pos, _quat, _scale);
            engine.boostPadsMesh!.setMatrixAt(idx, _mat4);
          });
          engine.boostPadsMesh.instanceMatrix.needsUpdate = true;
        }

        if (engine.rainMesh && engine.rainCount > 0) {
          const camX = _camLookCurrent.x;
          for (let r = 0; r < engine.rainCount; r++) {
            const rx = camX + (((r * 19.7 + ambientTime * 2) % 44) - 22);
            const ry = 14 - ((ambientTime * 24 + r * 3.1) % 14.5);
            const rz = ((r * 13.3) % 36) - 18;
            _pos.set(rx, ry, rz);
            _euler.set(0, 0, 0.16);
            _quat.setFromEuler(_euler);
            _scale.set(1, 1, 1);
            _mat4.compose(_pos, _quat, _scale);
            engine.rainMesh.setMatrixAt(r, _mat4);
          }
          engine.rainMesh.instanceMatrix.needsUpdate = true;
        }

        if (engine.instancedCrates && engine.crates.length > 0) {
          engine.crates.forEach((cr, idx) => {
            if (cr.collected) {
              _pos.set(0, -50, 0);
              _quat.identity();
              _scale.set(0.001, 0.001, 0.001);
            } else {
              _pos.set(cr.x, 0.56 + Math.sin(ambientTime * 3.4 + cr.bobPhase) * 0.14, cr.z);
              _euler.set(
                0.15 * Math.sin(ambientTime * 2 + cr.bobPhase),
                ambientTime * 1.9 + cr.bobPhase,
                0
              );
              _quat.setFromEuler(_euler);
              _scale.set(1, 1, 1);
            }
            _mat4.compose(_pos, _quat, _scale);
            engine.instancedCrates!.setMatrixAt(idx, _mat4);
          });
          engine.instancedCrates.instanceMatrix.needsUpdate = true;
        }
      }

      // Waving 3D flag animation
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
      const riverHalfWidth = Math.min(
        22,
        Math.max(10.5, 8.2 + Math.sqrt(Math.max(1, ducks.length)) * 1.15)
      );
      const usableHalfZ = riverHalfWidth - 1.2;

      let maxDuckX = 0;
      let secondDuckX = -100;
      let leaderZ = 0;
      let packSumX = 0;
      let packCount = 0;
      let currentLeader = ducks[0]?.name || '';

      if (isRacingRef.current && !isPausedRef.current && ducks.length > 0) {
        elapsedSecRef.current += dt;
        const targetDur = durationSecRef.current;
        const baseSpeed = courseLen / Math.max(8, targetDur);
        const timeRatio = elapsedSecRef.current / targetDur;
        const finished = finishedOrderRef.current;
        const weaponsList: WeaponKind[] = ['rocket', 'bazooka', 'glove', 'banana', 'tsunami'];

        // Balanced Comedy spontaneous gadget trigger
        if (
          ducks.length >= 2 &&
          finished.length === 0 &&
          elapsedSecRef.current >= nextAutoGadgetAtRef.current &&
          timeRatio < 0.92
        ) {
          nextAutoGadgetAtRef.current = elapsedSecRef.current + 3.0 + Math.random() * 1.8;
          const activeCandidates = ducks
            .map((dk, idx) => ({ dk, idx }))
            .filter((item) => item.dk.finishedRank === null && item.dk.stunTimer <= 0);
          if (activeCandidates.length > 0) {
            const pick = activeCandidates[Math.floor(Math.random() * activeCandidates.length)];
            const w = weaponsList[Math.floor(Math.random() * weaponsList.length)];
            triggerWeapon(pick.idx, w);
          }
        }

        for (let i = 0; i < ducks.length; i++) {
          const d = ducks[i];
          if (d.finishedRank !== null) {
            d.x += baseSpeed * 0.26 * dt;
            d.statusKind = 'none';
            if (d.x > maxDuckX) {
              secondDuckX = maxDuckX;
              maxDuckX = d.x;
              leaderZ = d.z;
            } else if (d.x > secondDuckX) {
              secondDuckX = d.x;
            }
            continue;
          }

          if (d.hitCooldown > 0) d.hitCooldown = Math.max(0, d.hitCooldown - dt);
          if (d.bumpCooldown > 0) d.bumpCooldown = Math.max(0, d.bumpCooldown - dt);
          if (d.boostCooldown > 0) d.boostCooldown = Math.max(0, d.boostCooldown - dt);
          if (d.statusTimer > 0) {
            d.statusTimer = Math.max(0, d.statusTimer - dt);
            if (d.statusTimer === 0) d.statusKind = 'none';
          }

          if (d.turboTimer > 0) d.turboTimer = Math.max(0, d.turboTimer - dt);
          if (d.waveTimer > 0) d.waveTimer = Math.max(0, d.waveTimer - dt);

          if (d.stunTimer > 0) {
            d.stunTimer = Math.max(0, d.stunTimer - dt);
            d.spinAngle += d.spinRate * dt;
            if (d.stunTimer === 0) {
              d.spinAngle = 0;
              d.spinRate = 0;
            }
          }

          d.surgeTimer -= dt;
          if (d.surgeTimer <= 0) {
            d.surgeTimer = 0.45 + Math.random() * 0.85;
            const packFactor = timeRatio > 0.82 && maxDuckX < courseLen * 0.8 ? 1.38 : 1.0;
            d.targetSpeed = baseSpeed * (0.64 + Math.random() * 0.78) * packFactor;
          }

          const boostMult =
            d.turboTimer > 0 ? 1.75 : d.waveTimer > 0 ? 1.58 : d.stunTimer > 0 ? 0.36 : 1.0;
          d.speed += (d.targetSpeed * boostMult - d.speed) * Math.min(1, dt * 4.0);
          d.x += d.speed * dt;

          // Steering around map-specific obstacles + return gently toward home lane
          let steerZ = (d.baseZ - d.z) * 0.65;
          for (let bIdx = 0; bIdx < engine.obstacles.length; bIdx++) {
            const b = engine.obstacles[bIdx];
            const dx = b.x - d.x;
            if (dx > -0.4 && dx < 7.5) {
              const dz = d.z - b.z;
              const safeR = b.radius + 1.55;
              if (Math.abs(dz) < safeR) {
                steerZ += (dz >= 0 ? 1 : -1) * (safeR - Math.abs(dz)) * 3.2;
              }
            }
            const dist = Math.hypot(d.x - b.x, d.z - b.z);
            const hitR = b.radius + 0.72;
            if (dist < hitR && dist > 0.001) {
              const nx = (d.x - b.x) / dist;
              const nz = (d.z - b.z) / dist;
              d.x = b.x + nx * (hitR + 0.06);
              d.z = b.z + nz * (hitR + 0.06);
              d.vz += nz * 6.5;
              d.speed *= 0.64;
              actionZoomRef.current = Math.max(actionZoomRef.current, 0.45);
              if (now - lastSplashSfxAtRef.current > 240) {
                lastSplashSfxAtRef.current = now;
                audioEngine.playSplash();
              }
              spawnFoam(engine, d.x, 0.3, d.z, -2, 2.2, nz * 2.5, 1.3, 0.55);
            }
          }

          // Waterpark boost pads
          for (let bpIdx = 0; bpIdx < engine.boostPads.length; bpIdx++) {
            const bp = engine.boostPads[bpIdx];
            if (d.boostCooldown <= 0 && Math.hypot(d.x - bp.x, d.z - bp.z) < bp.radius + 0.6) {
              d.boostCooldown = 2.0;
              d.turboTimer = Math.max(d.turboTimer, 1.25);
              d.statusKind = 'rocket';
              d.statusTimer = Math.max(d.statusTimer, 1.25);
              audioEngine.playRocketWhoosh();
            }
          }

          d.vz += steerZ * dt;
          d.vz *= Math.pow(0.86, dt * 60);
          d.z = Math.max(-usableHalfZ, Math.min(usableHalfZ, d.z + d.vz * dt));

          // Mystery Crate pickup
          for (let cIdx = 0; cIdx < engine.crates.length; cIdx++) {
            const cr = engine.crates[cIdx];
            if (!cr.collected && Math.hypot(d.x - cr.x, d.z - cr.z) < 1.45) {
              cr.collected = true;
              const w = weaponsList[Math.floor(Math.random() * weaponsList.length)];
              triggerWeapon(i, w);
              spawnFoam(engine, cr.x, 0.5, cr.z, 0, 3.0, 0, 1.2, 0.6);
            }
          }

          packSumX += d.x;
          packCount++;
          if (d.x > maxDuckX) {
            secondDuckX = maxDuckX;
            maxDuckX = d.x;
            leaderZ = d.z;
            currentLeader = d.name;
          } else if (d.x > secondDuckX) {
            secondDuckX = d.x;
          }

          // Wake foam & Turbo Jet Pack flame exhaust
          if (d.turboTimer > 0) {
            spawnFoam(
              engine,
              d.x - 0.85,
              0.38,
              d.z + (Math.random() - 0.5) * 0.2,
              -d.speed * 0.45 - 2,
              0.3 + Math.random() * 0.5,
              (Math.random() - 0.5) * 0.9,
              1.1,
              0.34,
              true
            );
          } else if (Math.random() < (ducks.length > 60 ? 0.16 : 0.45)) {
            spawnFoam(
              engine,
              d.x - 0.72,
              0.08,
              d.z + (Math.random() - 0.5) * 0.36,
              -d.speed * 0.25 - Math.random() * 0.8,
              0.35 + Math.random() * 0.55,
              (Math.random() - 0.5) * 0.9,
              0.65 + Math.random() * 0.65,
              0.45 + Math.random() * 0.3
            );
          }

          if (d.x >= courseLen) {
            d.finishedRank = finished.length + 1;
            d.statusKind = 'none';
            finished.push(d.name);
            if (d.finishedRank === 1) {
              audioEngine.playSplash();
              audioEngine.playQuack();
            }
          }
        }

        // Duck-on-Duck Bumping Physics (Banggaan)
        for (let i = 0; i < ducks.length; i++) {
          const a = ducks[i];
          if (a.finishedRank !== null) continue;
          for (let j = i + 1; j < ducks.length; j++) {
            const b = ducks[j];
            if (b.finishedRank !== null) continue;
            const dx = b.x - a.x;
            const dz = b.z - a.z;
            if (Math.abs(dx) < 1.25 && Math.abs(dz) < 0.96) {
              const pushSign = dz >= 0 ? 1 : -1;
              const overlapZ = 0.96 - Math.abs(dz);
              a.z = Math.max(-usableHalfZ, a.z - pushSign * overlapZ * 0.5);
              b.z = Math.min(usableHalfZ, b.z + pushSign * overlapZ * 0.5);
              if (a.bumpCooldown <= 0 && b.bumpCooldown <= 0) {
                a.vz -= pushSign * 4.4;
                b.vz += pushSign * 4.4;
                a.bumpCooldown = 0.36;
                b.bumpCooldown = 0.36;
                actionZoomRef.current = Math.max(actionZoomRef.current, 0.55);
                audioEngine.playDuckBonk(false);
                spawnFoam(
                  engine,
                  (a.x + b.x) * 0.5,
                  0.25,
                  (a.z + b.z) * 0.5,
                  0,
                  2.0,
                  0,
                  1.0,
                  0.45
                );
              }
            }
          }
        }

        // Update Active Weapon Projectiles (Bazooka & Boxing Glove)
        for (let pIdx = 0; pIdx < MAX_PROJECTILES; pIdx++) {
          const pr = engine.projectiles[pIdx];
          if (!pr.active) continue;
          pr.life += dt;
          if (pr.life >= pr.maxLife) {
            pr.active = false;
            continue;
          }

          if (pr.targetIdx >= 0 && ducks[pr.targetIdx] && ducks[pr.targetIdx].finishedRank === null) {
            const tgt = ducks[pr.targetIdx];
            if (pr.kind === 'bazooka') {
              pr.vz = THREE.MathUtils.clamp((tgt.z - pr.z) * 5.5, -14, 14);
            } else {
              pr.vx = (tgt.x - pr.x) * 10;
              pr.vz = (tgt.z - pr.z) * 10;
            }
          }

          pr.x += pr.vx * dt;
          pr.z += pr.vz * dt;

          for (let j = 0; j < ducks.length; j++) {
            if (j === pr.ownerIdx) continue;
            const victim = ducks[j];
            if (victim.finishedRank !== null || victim.hitCooldown > 0) continue;
            if (Math.hypot(victim.x - pr.x, victim.z - pr.z) < 1.35) {
              pr.active = false;
              victim.hitCooldown = 1.25;
              victim.stunTimer = 1.1;
              victim.spinRate = pr.kind === 'bazooka' ? 18 : 12;
              victim.vz += (Math.random() < 0.5 ? -1 : 1) * (pr.kind === 'glove' ? 9.5 : 5.5);
              victim.speed *= 0.42;
              victim.statusKind = 'dizzy';
              victim.statusTimer = 1.35;
              actionZoomRef.current = Math.max(actionZoomRef.current, 0.92);
              if (pr.kind === 'glove') {
                audioEngine.playDuckBonk(true);
                setLiveAlert({
                  text: `BONK! ${pr.ownerName} hammered ${victim.name}!`,
                  tone: 'glove',
                });
              } else {
                audioEngine.playSplash();
                setLiveAlert({
                  text: `SPLASHED! ${pr.ownerName} bazooka'd ${victim.name}!`,
                  tone: 'bazooka',
                });
              }
              spawnFoam(engine, victim.x, 0.45, victim.z, 0, 3.2, 0, 1.5, 0.65);
              break;
            }
          }
        }

        // Sync Projectile InstancedMeshes
        for (let pIdx = 0; pIdx < MAX_PROJECTILES; pIdx++) {
          const pr = engine.projectiles[pIdx];
          if (pr.active && pr.kind === 'bazooka') {
            _pos.set(pr.x, pr.y, pr.z);
            _quat.identity();
            _scale.set(1, 1, 1);
            _mat4.compose(_pos, _quat, _scale);
            engine.bazookaMesh.setMatrixAt(pIdx, _mat4);
          } else {
            _pos.set(0, -50, 0);
            _quat.identity();
            _scale.set(0.001, 0.001, 0.001);
            _mat4.compose(_pos, _quat, _scale);
            engine.bazookaMesh.setMatrixAt(pIdx, _mat4);
          }

          if (pr.active && pr.kind === 'glove') {
            _pos.set(pr.x, pr.y, pr.z);
            _euler.set(0, Math.atan2(-pr.vz, pr.vx), 0);
            _quat.setFromEuler(_euler);
            _scale.set(1.2, 1.2, 1.2);
            _mat4.compose(_pos, _quat, _scale);
            engine.gloveMesh.setMatrixAt(pIdx, _mat4);
          } else {
            _pos.set(0, -50, 0);
            _quat.identity();
            _scale.set(0.001, 0.001, 0.001);
            _mat4.compose(_pos, _quat, _scale);
            engine.gloveMesh.setMatrixAt(pIdx, _mat4);
          }
        }
        engine.bazookaMesh.instanceMatrix.needsUpdate = true;
        engine.gloveMesh.instanceMatrix.needsUpdate = true;

        // Update Floating Banana Peels
        for (let bIdx = 0; bIdx < MAX_BANANAS; bIdx++) {
          const bn = engine.bananas[bIdx];
          if (!bn.active) {
            _pos.set(0, -50, 0);
            _quat.identity();
            _scale.set(0.001, 0.001, 0.001);
            _mat4.compose(_pos, _quat, _scale);
            engine.bananaMesh.setMatrixAt(bIdx, _mat4);
            continue;
          }
          bn.life -= dt;
          bn.rot += dt * 1.5;
          if (bn.life <= 0) {
            bn.active = false;
            continue;
          }

          for (let j = 0; j < ducks.length; j++) {
            if (j === bn.ownerIdx) continue;
            const victim = ducks[j];
            if (victim.finishedRank !== null || victim.hitCooldown > 0) continue;
            if (Math.hypot(victim.x - bn.x, victim.z - bn.z) < 1.25) {
              bn.active = false;
              victim.hitCooldown = 1.25;
              victim.stunTimer = 1.05;
              victim.spinRate = 22;
              victim.speed *= 0.4;
              victim.statusKind = 'slipped';
              victim.statusTimer = 1.3;
              actionZoomRef.current = Math.max(actionZoomRef.current, 0.9);
              audioEngine.playBananaSlip();
              setLiveAlert({
                text: `WHOOPS! ${victim.name} slipped on ${bn.ownerName}'s banana!`,
                tone: 'banana',
              });
              spawnFoam(engine, victim.x, 0.35, victim.z, 0, 2.5, 0, 1.3, 0.55);
              break;
            }
          }

          if (bn.active) {
            _pos.set(bn.x, 0.22 + Math.sin(ambientTime * 4 + bIdx) * 0.05, bn.z);
            _euler.set(0, bn.rot, 0);
            _quat.setFromEuler(_euler);
            _scale.set(1.25, 1.25, 1.25);
            _mat4.compose(_pos, _quat, _scale);
            engine.bananaMesh.setMatrixAt(bIdx, _mat4);
          }
        }
        engine.bananaMesh.instanceMatrix.needsUpdate = true;

        // Overtake & Photo Finish detection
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

        actionZoomRef.current = THREE.MathUtils.damp(actionZoomRef.current, 0, 1.6, dt);
        overtakeZoomRef.current = THREE.MathUtils.damp(
          overtakeZoomRef.current,
          isTightDuel || leadChanged ? 1 : actionZoomRef.current,
          isSoftwareGl ? 6 : 3.2,
          dt
        );

        if (
          (leadChanged || (isTightDuel && maxDuckX > courseLen * 0.65)) &&
          now - lastOvertakeSfxAtRef.current > 3800
        ) {
          lastOvertakeSfxAtRef.current = now;
          audioEngine.playOvertakeDrama();
          setLiveAlert({
            text: leadChanged ? `OVERTAKE! ${currentLeader} takes the lead!` : 'PHOTO FINISH DUEL!',
            tone: 'overtake',
          });
        }

        // Update pooled foam & flame particles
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
            p.vy -= (p.isFlame ? 0.5 : 2.4) * dt;
            p.z += p.vz * dt;
            const s = p.scale * (1 - p.life / p.maxLife);
            _pos.set(p.x, p.y, p.z);
            _quat.identity();
            _scale.set(s, s * 0.75, s);
            _mat4.compose(_pos, _quat, _scale);
            engine.foamMesh.setMatrixAt(i, _mat4);
          }
        }
        engine.foamMesh.instanceMatrix.needsUpdate = true;

        if (now - lastQuackAtRef.current > 1800 && finished.length === 0) {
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

        const neededFinishers = Math.min(3, ducks.length);
        if (finished.length >= neededFinishers || elapsedSecRef.current >= targetDur + 14) {
          isRacingRef.current = false;
          isPausedRef.current = false;
          podiumPhaseRef.current = true;
          overtakeZoomRef.current = 0;
          actionZoomRef.current = 0;
          audioEngine.stopRiverAmbience();
          setIsRacing(false);
          setIsPaused(false);
          setRemainingSec(0);
          setLiveAlert(null);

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
            d.spinAngle = 0;
            d.turboTimer = 0;
            d.waveTimer = 0;
            d.statusKind = 'none';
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
            winnerTimeoutRef.current = window.setTimeout(() => {
              setWinner(champion);
              winnerTimeoutRef.current = null;
            }, 1300);
          }
        }
      } else if (podiumPhaseRef.current) {
        const podiumX = courseLen + 9.2;
        const dampP = isSoftwareGl ? 10 : 5.2;
        for (let i = 0; i < ducks.length; i++) {
          const d = ducks[i];
          if (d.podiumSlot === 1) {
            d.x = THREE.MathUtils.damp(d.x, podiumX, dampP, dt);
            d.y = THREE.MathUtils.damp(d.y, 2.75, dampP, dt);
            d.z = THREE.MathUtils.damp(d.z, 0, dampP, dt);
          } else if (d.podiumSlot === 2) {
            d.x = THREE.MathUtils.damp(d.x, podiumX, dampP, dt);
            d.y = THREE.MathUtils.damp(d.y, 2.02, dampP, dt);
            d.z = THREE.MathUtils.damp(d.z, -2.85, dampP, dt);
          } else if (d.podiumSlot === 3) {
            d.x = THREE.MathUtils.damp(d.x, podiumX, dampP, dt);
            d.y = THREE.MathUtils.damp(d.y, 1.56, dampP, dt);
            d.z = THREE.MathUtils.damp(d.z, 2.85, dampP, dt);
          }
        }
      } else {
        overtakeZoomRef.current = THREE.MathUtils.damp(overtakeZoomRef.current, 0, 4, dt);
        actionZoomRef.current = THREE.MathUtils.damp(actionZoomRef.current, 0, 4, dt);
        for (let i = 0; i < ducks.length; i++) {
          if (ducks[i].x > maxDuckX) maxDuckX = ducks[i].x;
        }
      }

      // =========================================================================
      // AUTOMATIC FPV DRONE CAMERA CHOREOGRAPHY + WIDE / FINISH / PODIUM MODES
      // =========================================================================
      const preset = cameraPresetRef.current;
      const clampedLeaderX = Math.min(maxDuckX, courseLen + 4);
      const avgPackX = packCount > 0 ? packSumX / packCount : clampedLeaderX;
      const focusX = THREE.MathUtils.lerp(avgPackX, clampedLeaderX, 0.72);
      const zoomT = overtakeZoomRef.current;
      let targetFov = 46;
      let targetRoll = 0;

      if (preset === 'podium' || podiumPhaseRef.current) {
        const podiumX = courseLen + 9.2;
        const orbitAngle = Math.sin(ambientTime * 0.6) * 0.34;
        _camTargetPos.set(
          podiumX + 10.6 * Math.cos(orbitAngle),
          5.3,
          10.6 * Math.sin(orbitAngle) + 1.8
        );
        _camTargetLook.set(podiumX - 0.8, 2.35, 0);
        targetFov = 44;
      } else if (preset === 'drone') {
        const remainingEst = durationSecRef.current - elapsedSecRef.current;
        if (!isRacingRef.current) {
          // Pre-race Starting Gate Pan sweeping smoothly across the lineup
          const panZ = Math.sin(ambientTime * 0.52) * Math.min(10.5, riverHalfWidth * 0.7);
          _camTargetPos.set(-8.5 + Math.cos(ambientTime * 0.35) * 1.8, 5.4, panZ + 6.5);
          _camTargetLook.set(5.5, 1.35, panZ * 0.32);
          targetFov = 46;
          targetRoll = Math.cos(ambientTime * 0.52) * 0.018;
        } else if (remainingEst <= 5.2 || maxDuckX >= courseLen * 0.82) {
          // Final 5 Seconds Dramatic Finish-Line Drone Dive
          const diveZ = THREE.MathUtils.lerp(11.5, 7.2, Math.min(1, maxDuckX / courseLen));
          _camTargetPos.set(courseLen + 11.5, 4.7, diveZ);
          _camTargetLook.set(Math.min(courseLen - 1.5, clampedLeaderX + 1.0), 1.45, leaderZ * 0.35);
          targetFov = 42;
          targetRoll = -0.025;
        } else if (elapsedSecRef.current < 2.8) {
          // Starting Gate Launch Sweep
          const launchT = elapsedSecRef.current / 2.8;
          const sweepZ = THREE.MathUtils.lerp(14.5, 11.2, launchT);
          _camTargetPos.set(
            focusX + THREE.MathUtils.lerp(5.5, -8.2, launchT),
            THREE.MathUtils.lerp(4.4, 6.2, launchT),
            sweepZ
          );
          _camTargetLook.set(focusX + 2.8, 1.35, leaderZ * 0.35);
          targetFov = 50;
          targetRoll = 0.03 * (1 - launchT);
        } else {
          // Mid-Race Organic FPV Drone Orbit & Action Zoom
          const orbitSwayZ = Math.sin(ambientTime * 0.45) * 4.2;
          const orbitSwayY = Math.cos(ambientTime * 0.62) * 0.85;
          const chaseBack = THREE.MathUtils.lerp(9.8, 6.4, zoomT);
          const chaseHeight = THREE.MathUtils.lerp(6.4, 4.2, zoomT) + orbitSwayY;
          const lateralDist = THREE.MathUtils.lerp(12.2, 7.8, zoomT) + orbitSwayZ * (1 - zoomT * 0.5);

          _camTargetPos.set(
            focusX - chaseBack,
            Math.max(3.6, chaseHeight),
            lateralDist + leaderZ * 0.32
          );
          _camTargetLook.set(
            THREE.MathUtils.lerp(focusX + 4.8, clampedLeaderX + 2.0, zoomT),
            1.28,
            leaderZ * (0.35 + zoomT * 0.35)
          );
          targetFov = THREE.MathUtils.lerp(51, 43, zoomT);
          targetRoll = Math.cos(ambientTime * 0.45) * 0.032 * (1 - zoomT * 0.4);
        }
      } else if (preset === 'wide') {
        // Elevated Broadcast Wide View across full lane width
        _camTargetPos.set(focusX - 3.5, 13.5, riverHalfWidth + 14.5);
        _camTargetLook.set(focusX + 4.5, 0.9, 0);
        targetFov = 52;
      } else {
        // Finish Line Fixed Cam
        _camTargetPos.set(courseLen + 14.5, 5.4, 9.5);
        _camTargetLook.set(Math.max(courseLen - 22, clampedLeaderX - 2), 1.2, 0);
        targetFov = 46;
      }

      const dampLambda = isSoftwareGl ? 10 : 4.2;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTargetPos.x, dampLambda, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTargetPos.y, dampLambda, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTargetPos.z, dampLambda, dt);

      _camLookCurrent.x = THREE.MathUtils.damp(_camLookCurrent.x, _camTargetLook.x, dampLambda, dt);
      _camLookCurrent.y = THREE.MathUtils.damp(_camLookCurrent.y, _camTargetLook.y, dampLambda, dt);
      _camLookCurrent.z = THREE.MathUtils.damp(_camLookCurrent.z, _camTargetLook.z, dampLambda, dt);
      camera.lookAt(_camLookCurrent);

      droneRollRef.current = THREE.MathUtils.damp(droneRollRef.current, targetRoll, 3.8, dt);
      if (Math.abs(droneRollRef.current) > 0.0005) {
        camera.rotateZ(droneRollRef.current);
      }

      if (Math.abs(camera.fov - targetFov) > 0.04) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 3.4, dt);
        camera.updateProjectionMatrix();
      }

      // Sync billboarded glossy cartoon duck sprites AFTER camera transforms
      syncDuckMatrices(engine, ambientTime);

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
      window.removeEventListener('resize', scheduleResize);
      if (resizeRafId) window.cancelAnimationFrame(resizeRafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      ducksRef.current.forEach((d) => {
        if (d.sprite.material.map) d.sprite.material.map.dispose();
        d.sprite.material.dispose();
        d.statusSprite.material.dispose();
      });
      ducksRef.current = [];

      disposeGroupExceptShared(scene, engine.sharedGeoSet, engine.sharedMatSet);
      engine.builtInPalette.forEach((entry) => {
        entry.texture.dispose();
        entry.material.dispose();
      });
      if (engine.customDuckEntry) {
        engine.customDuckEntry.texture.dispose();
        engine.customDuckEntry.material.dispose();
      }
      engine.duckBillboardGeo.dispose();
      engine.duckRippleGeo.dispose();
      engine.duckRippleMat.dispose();
      envTex.dispose();
      bannerTex.dispose();
      crateTex.dispose();
      Object.values(statusTextures).forEach((t) => t.dispose());
      Object.values(engine.sharedGeos).forEach((g) => g.dispose());
      Object.values(engine.sharedMats).forEach((m) => m.dispose());
      renderer.dispose();
      engineRef.current = null;
    };
  }, [spawnFoam, syncDuckMatrices]);

  // Sync Finish Banner Texture when channel branding or active map changes
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    let active = true;

    Promise.all([
      loadSafeImage(hubConfig.bannerUrl, '/assets/kuya_rey_banner.png'),
      loadSafeImage(hubConfig.avatarUrl, '/assets/kuya_rey_avatar.png'),
    ]).then(([bannerImg, avatarImg]) => {
      if (!active || !engineRef.current) return;
      paintBannerCanvas(
        engine.bannerCanvas,
        hubConfig.channelName,
        activeMapConfig.shortName,
        bannerImg,
        avatarImg
      );
      engine.bannerTex.needsUpdate = true;
    });

    return () => {
      active = false;
    };
  }, [hubConfig.channelName, hubConfig.bannerUrl, hubConfig.avatarUrl, activeMapConfig.shortName]);

  // Sync Custom Uploaded Duck Texture without tearing down whole WebGL context
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    if (engine.customDuckEntry) {
      engine.customDuckEntry.texture.dispose();
      engine.customDuckEntry.material.dispose();
      engine.customDuckEntry = null;
    }

    if (customDuckDataUrl) {
      const maxAniso = engine.renderer.capabilities.getMaxAnisotropy();
      engine.customDuckEntry = createDuckBillboardMaterial(customDuckDataUrl, '#F5B800', maxAniso);
    }

    if (!isRacingRef.current && ducksRef.current.length > 0) {
      const playerOne = ducksRef.current[0];
      playerOne.duckMesh.material = engine.customDuckEntry
        ? engine.customDuckEntry.material
        : engine.builtInPalette[0].material;
    }
  }, [customDuckDataUrl]);

  // Rebuild scenery, obstacles & duck fleet when participants, duration, or active map changes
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
    actionZoomRef.current = 0;
    lastLeaderNameRef.current = '';
    elapsedSecRef.current = 0;
    finishedOrderRef.current = [];
    setIsRacing(false);
    setIsPaused(false);
    setRemainingSec(null);
    setPodium([]);
    setLeaderName('');
    setLiveAlert(null);

    rebuildSceneryAndFinish(
      engine,
      activeMapConfig,
      activeDurationMeta.courseLength,
      participants.length
    );
    rebuildDuckFleet(engine, participants, activeDurationMeta.courseLength);
    syncDuckMatrices(engine, 0);
  }, [
    participants,
    activeDurationMeta,
    activeMapConfig,
    rebuildSceneryAndFinish,
    rebuildDuckFleet,
    syncDuckMatrices,
  ]);

  useEffect(() => {
    if (!liveAlert) return;
    const id = window.setTimeout(() => setLiveAlert(null), 2600);
    return () => window.clearTimeout(id);
  }, [liveAlert]);

  const advanceAutoMapIfNeeded = useCallback(() => {
    if (mapSelection !== 'auto') return;
    setAutoMapIndex((prev) => {
      const next = (prev + 1) % DUCK_MAPS.length;
      try {
        localStorage.setItem(MAP_SEQ_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage quota issues
      }
      return next;
    });
  }, [mapSelection]);

  const resetRace = useCallback(
    (rotateMap = false) => {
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
      actionZoomRef.current = 0;
      lastLeaderNameRef.current = '';
      elapsedSecRef.current = 0;
      finishedOrderRef.current = [];
      setIsRacing(false);
      setIsPaused(false);
      setRemainingSec(null);
      setWinner(null);
      setPodium([]);
      setLeaderName('');
      setLiveAlert(null);
      if (cameraPresetRef.current === 'podium' || cameraPresetRef.current === 'finish') {
        setCameraPreset('drone');
        cameraPresetRef.current = 'drone';
      }

      if (rotateMap) {
        advanceAutoMapIfNeeded();
      }

      if (engine) {
        rebuildDuckFleet(engine, participants, activeDurationMeta.courseLength);
        engine.foamPool.forEach((p, idx) => {
          p.active = false;
          _pos.set(0, -50, 0);
          _quat.identity();
          _scale.set(0.001, 0.001, 0.001);
          _mat4.compose(_pos, _quat, _scale);
          engine.foamMesh.setMatrixAt(idx, _mat4);
        });
        engine.foamMesh.instanceMatrix.needsUpdate = true;
        for (let i = 0; i < MAX_PROJECTILES; i++) {
          engine.bazookaMesh.setMatrixAt(i, _mat4);
          engine.gloveMesh.setMatrixAt(i, _mat4);
        }
        for (let i = 0; i < MAX_BANANAS; i++) engine.bananaMesh.setMatrixAt(i, _mat4);
        for (let i = 0; i < 12; i++) engine.waveMesh.setMatrixAt(i, _mat4);
        engine.bazookaMesh.instanceMatrix.needsUpdate = true;
        engine.gloveMesh.instanceMatrix.needsUpdate = true;
        engine.bananaMesh.instanceMatrix.needsUpdate = true;
        engine.waveMesh.instanceMatrix.needsUpdate = true;
        syncDuckMatrices(engine, 0);
      }
    },
    [
      advanceAutoMapIfNeeded,
      participants,
      activeDurationMeta.courseLength,
      rebuildDuckFleet,
      syncDuckMatrices,
    ]
  );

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
    actionZoomRef.current = 0;
    lastLeaderNameRef.current = '';
    lastOvertakeSfxAtRef.current = 0;
    nextAutoGadgetAtRef.current = 2.6 + Math.random() * 1.4;
    rebuildDuckFleet(engine, participants, activeDurationMeta.courseLength);
    elapsedSecRef.current = 0;
    finishedOrderRef.current = [];
    lastQuackAtRef.current = performance.now();
    lastUiSyncAtRef.current = 0;

    if (cameraPresetRef.current === 'podium' || cameraPresetRef.current === 'finish') {
      setCameraPreset('drone');
      cameraPresetRef.current = 'drone';
    }
    setPodium([]);
    setWinner(null);
    setLiveAlert(null);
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
    resetRace(false);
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
    resetRace(true);
    audioEngine.playBrushPop(1.08);
  }, [resetRace]);

  const handleCustomDuckUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeCustomDuckImageFile(file);
      try {
        localStorage.setItem(CUSTOM_DUCK_STORAGE_KEY, dataUrl);
      } catch {
        // Still apply in memory even if storage quota is tight
      }
      setCustomDuckDataUrl(dataUrl);
      audioEngine.playBrushPop(1.15);
    } catch {
      // Ignore unreadable image files
    }
  };

  const handleClearCustomDuck = () => {
    try {
      localStorage.removeItem(CUSTOM_DUCK_STORAGE_KEY);
    } catch {
      // Ignore
    }
    setCustomDuckDataUrl(null);
    audioEngine.playBrushPop(0.92);
  };

  const alertColorClass =
    liveAlert?.tone === 'rocket'
      ? 'bg-gradient-to-r from-[#EA580C] to-[#F59E0B] border-[#FEF08A] text-slate-950'
      : liveAlert?.tone === 'bazooka' || liveAlert?.tone === 'tsunami'
      ? 'bg-gradient-to-r from-[#0284C7] to-[#06B6D4] border-[#A5F3FC] text-slate-950'
      : liveAlert?.tone === 'banana'
      ? 'bg-gradient-to-r from-[#EAB308] to-[#FDE047] border-white text-slate-950'
      : 'bg-[#FF0033] border-[#F5B800] text-white';

  return (
    <div className="flex flex-col gap-3.5 h-full">
      {/* Header & Race Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            3D Duck Race Chaos
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            <span className="font-mono-tabular text-[#F5B800] font-bold">
              {participants.length}
            </span>{' '}
            ducks racing in{' '}
            <span className="text-[#06B6D4] font-semibold">{activeMapConfig.shortName}</span>
            {leaderName && isRacing && (
              <>
                <span className="mx-1.5 text-slate-500">·</span>
                <span>
                  Leading: <strong className="text-[#FDE047]">{leaderName}</strong>
                </span>
              </>
            )}
            {remainingSec !== null && isRacing && (
              <>
                <span className="mx-1.5 text-slate-500">·</span>
                <span className="font-mono-tabular font-bold text-[#FDE047]">
                  {isPaused
                    ? `PAUSED (${remainingSec.toFixed(1)}s)`
                    : `${remainingSec.toFixed(1)}s`}
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Map Auto / Choose Map Dropdown */}
          <div className="flex items-center gap-1.5 bg-[#090B14]/85 border border-white/15 rounded-xl px-2.5 py-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#F5B800] shrink-0" />
            <label htmlFor="duck-map-select" className="text-[11px] font-bold text-slate-300 whitespace-nowrap">
              Map:
            </label>
            <select
              id="duck-map-select"
              disabled={isRacing}
              value={mapSelection}
              onChange={(e) => setMapSelection(e.target.value as 'auto' | DuckMapId)}
              className="bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer disabled:opacity-50"
            >
              <option value="auto" className="bg-[#090B14] text-white">
                Auto ({activeMapConfig.shortName})
              </option>
              {DUCK_MAPS.map((m) => (
                <option key={m.id} value={m.id} className="bg-[#090B14] text-white">
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          {/* Optional Custom Duck Upload */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleCustomDuckUpload}
            className="hidden"
          />
          <div className="flex items-center">
            <button
              type="button"
              disabled={isRacing}
              onClick={() => fileInputRef.current?.click()}
              title="Upload custom duck image for Player #1"
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer disabled:opacity-45 whitespace-nowrap ${
                customDuckDataUrl
                  ? 'bg-[#F5B800]/20 border-[#F5B800]/60 text-[#FDE047] rounded-r-none border-r-0'
                  : 'bg-[#090B14]/85 hover:bg-white/10 border-white/15 text-slate-200'
              }`}
            >
              <ImagePlus className="w-3.5 h-3.5 shrink-0" />
              <span>{customDuckDataUrl ? 'Custom #1 Active' : 'Upload Duck'}</span>
            </button>
            {customDuckDataUrl && (
              <button
                type="button"
                disabled={isRacing}
                onClick={handleClearCustomDuck}
                aria-label="Reset custom duck image"
                className="px-2 py-2 rounded-r-xl border border-[#F5B800]/60 bg-[#F5B800]/20 hover:bg-red-500/30 text-[#FDE047] hover:text-white transition-colors cursor-pointer disabled:opacity-45"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Timer Selectors */}
          <div className="flex items-center gap-1 bg-[#090B14]/85 border border-white/10 rounded-xl p-1">
            <Timer className="w-3.5 h-3.5 text-[#06B6D4] ml-1.5 mr-0.5" />
            {DURATION_OPTIONS.map((d) => (
              <button
                key={d.value}
                type="button"
                disabled={isRacing}
                onClick={() => setRaceDuration(d.value)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:opacity-45 whitespace-nowrap ${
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

      {/* 3D WebGL Multi-Map River Stage */}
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

        {/* Channel & Map Watermark HUD */}
        <div className="absolute top-3 left-3 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#090B14]/92 border border-[#F5B800]/50 pointer-events-none">
          <Flag className="w-3.5 h-3.5 text-[#FF0033]" />
          <img
            src={hubConfig.avatarUrl}
            alt={hubConfig.channelName}
            referrerPolicy="no-referrer"
            className="w-5 h-5 rounded-full object-cover"
          />
          <span className="text-[11px] font-bold text-white">{hubConfig.channelName}</span>
          <span className="text-slate-500 text-[11px]">·</span>
          <span className="text-[11px] font-semibold text-[#06B6D4]">
            {activeMapConfig.shortName}
          </span>
        </div>

        {/* Live Sabotage & Overtake Callout Banner */}
        {liveAlert && (
          <div
            className={`absolute top-3 right-3 px-3.5 py-1.5 rounded-xl border text-xs font-extrabold tracking-wide shadow-[0_0_24px_rgba(0,0,0,0.55)] pointer-events-none animate-bounce ${alertColorClass}`}
          >
            {liveAlert.text}
          </div>
        )}

        {/* Bottom-Center Camera Mode & Drone Toggle Dock */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#090B14]/94 border border-white/15 shadow-lg max-w-[95vw] overflow-x-auto">
          <Camera className="w-3.5 h-3.5 text-[#06B6D4] shrink-0 ml-1" />
          <button
            type="button"
            onClick={() => {
              setCameraPreset('drone');
              cameraPresetRef.current = 'drone';
              podiumPhaseRef.current = false;
            }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
              cameraPreset === 'drone'
                ? 'bg-[#06B6D4] text-slate-950'
                : 'text-slate-300 hover:text-white hover:bg-white/10'
            }`}
          >
            Auto Drone
          </button>
          <button
            type="button"
            onClick={() => {
              setCameraPreset('wide');
              cameraPresetRef.current = 'wide';
              podiumPhaseRef.current = false;
            }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
              cameraPreset === 'wide'
                ? 'bg-[#F5B800] text-slate-950'
                : 'text-slate-300 hover:text-white hover:bg-white/10'
            }`}
          >
            Wide View
          </button>
          <button
            type="button"
            onClick={() => {
              setCameraPreset('finish');
              cameraPresetRef.current = 'finish';
              podiumPhaseRef.current = false;
            }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
              cameraPreset === 'finish'
                ? 'bg-[#F5B800] text-slate-950'
                : 'text-slate-300 hover:text-white hover:bg-white/10'
            }`}
          >
            Finish Line Cam
          </button>
          <button
            type="button"
            onClick={() => {
              setCameraPreset('podium');
              cameraPresetRef.current = 'podium';
            }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
              cameraPreset === 'podium'
                ? 'bg-[#F5B800] text-slate-950'
                : 'text-slate-300 hover:text-white hover:bg-white/10'
            }`}
          >
            3D Podium Cam
          </button>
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
        subtitle={
          podium.length > 1
            ? `2nd: ${podium[1]}${podium[2] ? ` • 3rd: ${podium[2]}` : ''}`
            : undefined
        }
        onClose={handleCloseModal}
        onRemoveWinner={(name) => removeParticipantByName(name)}
        onNewGame={handleNewGame}
      />
    </div>
  );
};
