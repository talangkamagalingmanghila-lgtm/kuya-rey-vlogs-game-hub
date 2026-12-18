import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Camera,
  Flame,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Square,
  Timer,
  Users,
} from 'lucide-react';
import { useHub } from '../context/HubContext';
import { WinnerModal } from '../components/WinnerModal';
import { audioEngine } from '../utils/audioEngine';
import {
  afterDraw,
  createStudioRenderer,
  detectSoftwareWebGL,
  disposeMaterialWithTextures,
  disposeObject3D,
  setupStudioEnvironment,
} from '../utils/threeHelpers';
import { buildZombieBackyardScene } from './zombieAttack/zombieSceneBuilder';
import {
  BADGE_ACCENTS,
  DefenderPlant,
  LANE_Z,
  PlantKind,
  ZombieCostume,
  ZombieRig,
  ZombieSharedAssets,
  buildZombieRig,
  createPlantBattery,
  createZombieSharedAssets,
} from './zombieAttack/zombieModels';

type ZombieCameraMode = 'auto' | 'wide';
type BattlePhase = 'idle' | 'fighting' | 'finale' | 'won';

const DURATION_OPTIONS = [
  { label: '20s', value: 20 },
  { label: '30s', value: 30 },
  { label: '1m', value: 60 },
  { label: '1m 30s', value: 90 },
  { label: '2m', value: 120 },
] as const;

const COSTUMES: ZombieCostume[] = ['classic', 'cone', 'bucket', 'fedora'];
const MAX_ACTIVE_RIGS = 34;
const MAX_PROJECTILES = 96;
const MAX_PARTICLES = 360;
const FINAL_SURGE_WINDOW_SEC = 6;

interface ZombieEntry {
  index: number;
  name: string;
  laneNumber: number;
  lane: number;
  costume: ZombieCostume;
  accentHex: string;
  isWinner: boolean;
  spawned: boolean;
  alive: boolean;
  spawnAtSec: number;
  killAtSec: number | null;
  x: number;
  y: number;
  z: number;
  speed: number;
  shamblePhase: number;
  chillTimer: number;
  hitFlash: number;
  dyingTimer: number;
  rig: ZombieRig | null;
}

interface ActiveProjectile {
  active: boolean;
  kind: PlantKind;
  lane: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

interface BurstParticle {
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
  color: THREE.Color;
}

// Reusable scratch transforms (zero GC pressure inside 60fps loop)
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _camLookCurrent = new THREE.Vector3(5.0, 1.4, 0);

function collectSharedSets(assets: ZombieSharedAssets) {
  const sharedGeos = new Set<THREE.BufferGeometry>([
    assets.headGeo,
    assets.torsoGeo,
    assets.tieGeo,
    assets.limbGeo,
    assets.shadowGeo,
    assets.coneGeo,
    assets.coneBrimGeo,
    assets.bucketGeo,
    assets.fedoraTopGeo,
    assets.fedoraBrimGeo,
    assets.hairGeo,
  ]);
  const sharedMats = new Set<THREE.Material>([
    assets.skinMatNormal,
    assets.skinMatChilled,
    assets.coatMat,
    assets.pantsMat,
    assets.tieMat,
    assets.shoeMat,
    assets.eyeMat,
    assets.pupilMat,
    assets.mouthMat,
    assets.coneMat,
    assets.bucketMat,
    assets.fedoraMat,
    assets.hairMat,
    assets.shadowMat,
  ]);
  return { sharedGeos, sharedMats };
}

function disposeZombieRigSafely(
  rig: ZombieRig,
  sharedGeos: Set<THREE.BufferGeometry>,
  sharedMats: Set<THREE.Material>
): void {
  rig.group.traverse((obj) => {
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

function formatTimerClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return mins > 0 ? `${mins}:${rem.toString().padStart(2, '0')}` : `${rem}s`;
}

interface ZombieEngine {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  envTex: THREE.Texture;
  worldGroup: THREE.Group;
  zombieGroup: THREE.Group;
  doorPivot: THREE.Group;
  clouds: THREE.Group[];
  plants: DefenderPlant[];
  zombieAssets: ZombieSharedAssets;
  sharedGeoSet: Set<THREE.BufferGeometry>;
  sharedMatSet: Set<THREE.Material>;
  peaInst: THREE.InstancedMesh;
  iceInst: THREE.InstancedMesh;
  fireInst: THREE.InstancedMesh;
  melonInst: THREE.InstancedMesh;
  particleInst: THREE.InstancedMesh;
  projectiles: ActiveProjectile[];
  particles: BurstParticle[];
  particleCursor: number;
  entries: ZombieEntry[];
  maxAniso: number;
  isSoftwareGl: boolean;
}

export const ZombieAttackGame: React.FC = () => {
  const {
    participants,
    hubConfig,
    autoRemoveWinner,
    removeParticipantByName,
    gameStartSignal,
    loadSampleParticipants,
    fullBoardMode,
  } = useHub();

  const [durationSec, setDurationSec] = useState<number>(30);
  const [phase, setPhase] = useState<BattlePhase>('idle');
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [cameraMode, setCameraMode] = useState<ZombieCameraMode>('auto');
  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const [survivorsLeft, setSurvivorsLeft] = useState<number>(participants.length);
  const [isFinalSurge, setIsFinalSurge] = useState<boolean>(false);
  const [winner, setWinner] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState<boolean>(false);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ZombieEngine | null>(null);

  const phaseRef = useRef<BattlePhase>('idle');
  const pausedRef = useRef<boolean>(false);
  const cameraModeRef = useRef<ZombieCameraMode>('auto');
  const durationRef = useRef<number>(30);
  const elapsedRef = useRef<number>(0);
  const ambientTimeRef = useRef<number>(0);
  const doorSoundPlayedRef = useRef<boolean>(false);
  const lastPeaSfxRef = useRef<number>(0);
  const lastSpecialSfxRef = useRef<number>(0);
  const lastGroanSfxRef = useRef<number>(0);
  const lastCountdownTickRef = useRef<number>(-1);
  const autoRemoveWinnerRef = useRef<boolean>(autoRemoveWinner);
  const participantsRef = useRef<string[]>(participants);

  useEffect(() => {
    autoRemoveWinnerRef.current = autoRemoveWinner;
  }, [autoRemoveWinner]);

  useEffect(() => {
    cameraModeRef.current = cameraMode;
  }, [cameraMode]);

  useEffect(() => {
    durationRef.current = durationSec;
  }, [durationSec]);

  useEffect(() => {
    participantsRef.current = participants;
  }, [participants]);

  // Clear all active zombie rigs cleanly
  const clearZombieMeshes = useCallback((eng: ZombieEngine) => {
    eng.entries.forEach((entry) => {
      if (entry.rig) {
        eng.zombieGroup.remove(entry.rig.group);
        disposeZombieRigSafely(entry.rig, eng.sharedGeoSet, eng.sharedMatSet);
        entry.rig = null;
      }
    });
    eng.entries = [];
  }, []);

  // Build idle preview lineup on the right side of the lawn
  const buildIdleLineup = useCallback(
    (names: string[]) => {
      const eng = engineRef.current;
      if (!eng) return;

      clearZombieMeshes(eng);
      eng.doorPivot.rotation.y = 0;

      // Hide pooled projectiles & particles
      for (let i = 0; i < eng.projectiles.length; i++) eng.projectiles[i].active = false;
      for (let i = 0; i < eng.particles.length; i++) eng.particles[i].active = false;
      eng.peaInst.count = 0;
      eng.iceInst.count = 0;
      eng.fireInst.count = 0;
      eng.melonInst.count = 0;
      eng.particleInst.count = 0;

      const previewCap = Math.min(names.length, 24);
      const entries: ZombieEntry[] = names.map((name, idx) => {
        const lane = idx % LANE_Z.length;
        const col = Math.floor(idx / LANE_Z.length);
        const costume = COSTUMES[(idx + lane) % COSTUMES.length];
        const accentHex = BADGE_ACCENTS[idx % BADGE_ACCENTS.length];
        const baseX = 11.8 + col * 3.1 + (lane % 2) * 1.15;
        const z = LANE_Z[lane] + ((col % 3) - 1) * 0.16;

        let rig: ZombieRig | null = null;
        if (idx < previewCap) {
          rig = buildZombieRig(
            eng.zombieAssets,
            name,
            idx + 1,
            costume,
            accentHex,
            eng.maxAniso,
            eng.isSoftwareGl
          );
          rig.group.position.set(baseX, 0, z);
          eng.zombieGroup.add(rig.group);
        }

        return {
          index: idx,
          name,
          laneNumber: idx + 1,
          lane,
          costume,
          accentHex,
          isWinner: false,
          spawned: idx < previewCap,
          alive: true,
          spawnAtSec: 0,
          killAtSec: null,
          x: baseX,
          y: 0,
          z,
          speed: 0.72,
          shamblePhase: idx * 0.85,
          chillTimer: 0,
          hitFlash: 0,
          dyingTimer: 0,
          rig,
        };
      });

      eng.entries = entries;
      phaseRef.current = 'idle';
      pausedRef.current = false;
      elapsedRef.current = 0;
      doorSoundPlayedRef.current = false;
      setPhase('idle');
      setIsPaused(false);
      setRemainingSec(null);
      setIsFinalSurge(false);
      setSurvivorsLeft(names.length);
    },
    [clearZombieMeshes]
  );

  // Initialize Three.js WebGL stage once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = createStudioRenderer(container, isSoftwareGl, { exposure: 1.1 });
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#60A5FA');
    scene.fog = new THREE.FogExp2('#BAE6FD', 0.0085);

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.25, 220);
    camera.position.set(8.5, 13.8, 22.8);
    _camLookCurrent.set(4.8, 1.4, 0);
    camera.lookAt(_camLookCurrent);

    const envTex = setupStudioEnvironment(renderer, scene);

    // Warm Sunny Backyard 3-Point Lighting
    const hemiLight = new THREE.HemisphereLight('#E0F2FE', '#15803D', 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFFBEB', 2.25);
    keyLight.position.set(16, 26, 18);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.near = 4;
      keyLight.shadow.camera.far = 75;
      keyLight.shadow.camera.left = -26;
      keyLight.shadow.camera.right = 28;
      keyLight.shadow.camera.top = 20;
      keyLight.shadow.camera.bottom = -20;
      keyLight.shadow.bias = -0.0008;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#38BDF8', 0.72);
    rimLight.position.set(-18, 10, -14);
    scene.add(rimLight);

    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    const { doorPivot, clouds } = buildZombieBackyardScene(worldGroup, isSoftwareGl);
    const plants = createPlantBattery(worldGroup, isSoftwareGl);

    const zombieGroup = new THREE.Group();
    scene.add(zombieGroup);

    const zombieAssets = createZombieSharedAssets();
    const { sharedGeos, sharedMats } = collectSharedSets(zombieAssets);

    // Pooled InstancedMeshes for crisp 60 FPS projectiles & bursts
    const peaGeo = new THREE.SphereGeometry(0.24, 12, 10);
    const peaMat = new THREE.MeshPhysicalMaterial({
      color: '#4ADE80',
      emissive: '#22C55E',
      emissiveIntensity: 0.45,
      roughness: 0.16,
      clearcoat: 0.85,
    });
    const peaInst = new THREE.InstancedMesh(peaGeo, peaMat, MAX_PROJECTILES);
    peaInst.frustumCulled = false;
    peaInst.count = 0;

    const iceGeo = new THREE.SphereGeometry(0.25, 12, 10);
    const iceMat = new THREE.MeshPhysicalMaterial({
      color: '#67E8F9',
      emissive: '#06B6D4',
      emissiveIntensity: 0.75,
      roughness: 0.12,
      clearcoat: 0.95,
    });
    const iceInst = new THREE.InstancedMesh(iceGeo, iceMat, MAX_PROJECTILES);
    iceInst.frustumCulled = false;
    iceInst.count = 0;

    const fireGeo = new THREE.SphereGeometry(0.28, 12, 10);
    const fireMat = new THREE.MeshStandardMaterial({
      color: '#FDE047',
      emissive: '#F97316',
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    const fireInst = new THREE.InstancedMesh(fireGeo, fireMat, MAX_PROJECTILES);
    fireInst.frustumCulled = false;
    fireInst.count = 0;

    const melonGeo = new THREE.SphereGeometry(0.36, 12, 10);
    const melonMat = new THREE.MeshPhysicalMaterial({
      color: '#16A34A',
      emissive: '#15803D',
      emissiveIntensity: 0.25,
      roughness: 0.2,
      clearcoat: 0.8,
    });
    const melonInst = new THREE.InstancedMesh(melonGeo, melonMat, MAX_PROJECTILES);
    melonInst.frustumCulled = false;
    melonInst.count = 0;

    const particleGeo = new THREE.SphereGeometry(0.18, 8, 8);
    const particleMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
    const particleInst = new THREE.InstancedMesh(particleGeo, particleMat, MAX_PARTICLES);
    particleInst.frustumCulled = false;
    particleInst.count = 0;

    scene.add(peaInst, iceInst, fireInst, melonInst, particleInst);

    const projectiles: ActiveProjectile[] = Array.from({ length: MAX_PROJECTILES }, () => ({
      active: false,
      kind: 'pea',
      lane: 0,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
    }));

    const particles: BurstParticle[] = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.5,
      scale: 1,
      color: new THREE.Color('#4ADE80'),
    }));

    const engine: ZombieEngine = {
      scene,
      camera,
      renderer,
      envTex,
      worldGroup,
      zombieGroup,
      doorPivot,
      clouds,
      plants,
      zombieAssets,
      sharedGeoSet: sharedGeos,
      sharedMatSet: sharedMats,
      peaInst,
      iceInst,
      fireInst,
      melonInst,
      particleInst,
      projectiles,
      particles,
      particleCursor: 0,
      entries: [],
      maxAniso: renderer.capabilities.getMaxAnisotropy(),
      isSoftwareGl,
    };
    engineRef.current = engine;

    // Populate current participants immediately
    buildIdleLineup(participantsRef.current);

    const spawnParticles = (
      x: number,
      y: number,
      z: number,
      hex: string,
      count: number,
      spread = 3.2
    ) => {
      for (let i = 0; i < count; i++) {
        const p = engine.particles[engine.particleCursor];
        engine.particleCursor = (engine.particleCursor + 1) % MAX_PARTICLES;
        p.active = true;
        p.x = x;
        p.y = y;
        p.z = z;
        p.vx = (Math.random() - 0.5) * spread * 1.4;
        p.vy = 1.6 + Math.random() * spread * 1.1;
        p.vz = (Math.random() - 0.5) * spread * 1.4;
        p.maxLife = 0.34 + Math.random() * 0.28;
        p.life = p.maxLife;
        p.scale = 0.65 + Math.random() * 0.9;
        p.color.set(hex);
      }
    };

    const spawnProjectile = (plant: DefenderPlant, kind: PlantKind, targetX: number, targetZ: number) => {
      const slot = engine.projectiles.find((p) => !p.active);
      if (!slot) return;
      slot.active = true;
      slot.kind = kind;
      slot.lane = plant.lane;
      slot.x = plant.x + 0.78;
      slot.y = kind === 'melon' ? 1.38 : 0.96;
      slot.z = plant.z;
      if (kind === 'melon') {
        const distX = Math.max(4, targetX - slot.x);
        const flightTime = 0.72;
        slot.vx = distX / flightTime;
        slot.vz = (targetZ - slot.z) / flightTime;
        slot.vy = 5.6;
        slot.life = 1.1;
      } else {
        slot.vx = kind === 'fire' ? 18.5 : 16.5;
        slot.vy = 0;
        slot.vz = 0;
        slot.life = 2.0;
      }
    };

    // Guarded ResizeObserver preventing ResizeObserver loop errors
    let resizeRaf = 0;
    const applyResize = () => {
      resizeRaf = 0;
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const ro = new ResizeObserver(() => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(applyResize);
    });
    ro.observe(container);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const timeStep = pausedRef.current ? 0 : dt;
      ambientTimeRef.current += timeStep;
      const amb = ambientTimeRef.current;

      // Drift fluffy sky clouds gently
      for (let i = 0; i < engine.clouds.length; i++) {
        const c = engine.clouds[i];
        c.position.x += timeStep * 0.35;
        if (c.position.x > 46) c.position.x = -24;
      }

      const curPhase = phaseRef.current;
      const totalDur = durationRef.current;

      if ((curPhase === 'fighting' || curPhase === 'finale') && !pausedRef.current) {
        elapsedRef.current += dt;
        const elapsed = elapsedRef.current;
        const rem = Math.max(0, totalDur - elapsed);
        setRemainingSec(rem);

        const inSurge = rem <= FINAL_SURGE_WINDOW_SEC && rem > 0;
        setIsFinalSurge(inSurge);

        // Countdown audio ticks in final 5 seconds
        const ceilSec = Math.ceil(rem);
        if (ceilSec <= 5 && ceilSec >= 1 && ceilSec !== lastCountdownTickRef.current) {
          lastCountdownTickRef.current = ceilSec;
          audioEngine.playTimerTick(true);
        }

        // Spawn any queued wave zombies whose spawnAtSec has arrived (respecting lawn mesh cap)
        let activeRigCount = 0;
        for (let i = 0; i < engine.entries.length; i++) {
          if (engine.entries[i].rig) activeRigCount++;
        }

        for (let i = 0; i < engine.entries.length; i++) {
          const z = engine.entries[i];
          if (!z.spawned && z.alive && elapsed >= z.spawnAtSec) {
            if (activeRigCount < MAX_ACTIVE_RIGS || z.isWinner || rem <= FINAL_SURGE_WINDOW_SEC) {
              z.spawned = true;
              const rig = buildZombieRig(
                engine.zombieAssets,
                z.name,
                z.laneNumber,
                z.costume,
                z.accentHex,
                engine.maxAniso,
                engine.isSoftwareGl
              );
              rig.group.position.set(z.x, z.y, z.z);
              engine.zombieGroup.add(rig.group);
              z.rig = rig;
              activeRigCount++;
            }
          }
        }

        // Eliminate zombies smoothly along the randomized schedule
        let aliveCount = 0;
        let winnerEntry: ZombieEntry | null = null;
        let eliminatedThisFrame = false;

        for (let i = 0; i < engine.entries.length; i++) {
          const z = engine.entries[i];
          if (z.isWinner) winnerEntry = z;

          if (z.alive && !z.isWinner && z.killAtSec !== null && elapsed >= z.killAtSec) {
            z.alive = false;
            eliminatedThisFrame = true;
            if (z.rig) {
              z.dyingTimer = 0.36;
              spawnParticles(z.x, 1.35, z.z, '#86EFAC', 12, 3.8);
              spawnParticles(z.x, 1.15, z.z, '#FDE047', 6, 3.2);
            }
          }
          if (z.alive) aliveCount++;
        }

        if (eliminatedThisFrame) {
          setSurvivorsLeft(aliveCount);
          const perfNow = performance.now();
          if (perfNow - lastGroanSfxRef.current > 420) {
            lastGroanSfxRef.current = perfNow;
            audioEngine.playZombieGroan();
          }
        }

        // Switch into Porch Door Finale in the final 2.2s as the last surviving zombie charges the door
        if (curPhase === 'fighting' && rem <= 2.2) {
          phaseRef.current = 'finale';
          setPhase('finale');
        }

        // Animate all active zombies on the lawn
        for (let i = 0; i < engine.entries.length; i++) {
          const z = engine.entries[i];
          const rig = z.rig;
          if (!rig) continue;

          if (!z.alive) {
            // Shrink & pop away
            z.dyingTimer = Math.max(0, z.dyingTimer - dt);
            const sc = Math.max(0.01, z.dyingTimer / 0.36);
            rig.group.scale.setScalar(sc);
            rig.bodyRoot.rotation.z += dt * 9;
            rig.group.position.y = (1 - sc) * 0.65;
            if (z.dyingTimer <= 0) {
              engine.zombieGroup.remove(rig.group);
              disposeZombieRigSafely(rig, engine.sharedGeoSet, engine.sharedMatSet);
              z.rig = null;
            }
            continue;
          }

          // Chill visual feedback
          if (z.chillTimer > 0) {
            z.chillTimer = Math.max(0, z.chillTimer - dt);
            if (z.chillTimer === 0) {
              for (let m = 0; m < rig.skinMeshes.length; m++) {
                rig.skinMeshes[m].material = engine.zombieAssets.skinMatNormal;
              }
            }
          }
          if (z.hitFlash > 0) {
            z.hitFlash = Math.max(0, z.hitFlash - dt);
          }

          const chillFactor = z.chillTimer > 0 ? 0.56 : 1;

          if (z.isWinner && (phaseRef.current === 'finale' || rem <= 2.2)) {
            // Clear chill & dash smoothly onto the porch stairs and into the front door!
            if (z.chillTimer > 0) {
              z.chillTimer = 0;
              for (let m = 0; m < rig.skinMeshes.length; m++) {
                rig.skinMeshes[m].material = engine.zombieAssets.skinMatNormal;
              }
            }
            const tFinale = Math.min(1, Math.max(0, (2.2 - rem) / 2.15));
            const targetX = -10.85;
            const speedNeed = Math.max(3.6, (z.x - targetX) / Math.max(0.18, rem));
            z.x = Math.max(targetX, z.x - speedNeed * dt);
            // Smoothly steer toward center porch stairs (z = 0)
            z.z = THREE.MathUtils.lerp(z.z, 0, Math.min(1, dt * 3.8));
            // Climb the 3 wooden porch steps once past x = -6.0
            if (z.x < -6.0) {
              const stepProgress = Math.min(1, (-6.0 - z.x) / 3.6);
              z.y = stepProgress * 0.88;
            }
            // Swing front door open!
            if (z.x < -5.2) {
              engine.doorPivot.rotation.y = THREE.MathUtils.lerp(
                engine.doorPivot.rotation.y,
                -1.45,
                Math.min(1, dt * 6.5)
              );
              if (!doorSoundPlayedRef.current) {
                doorSoundPlayedRef.current = true;
                audioEngine.playHouseDoorEnter();
              }
            }
            if (tFinale > 0.85) {
              rig.group.scale.setScalar(Math.max(0.25, 1 - (tFinale - 0.85) * 3.5));
            }
          } else {
            // Standard shamble pace toward the house while staying right of defenders until finale
            const desiredPace = z.isWinner
              ? Math.max(0.85, (z.x - 1.2) / Math.max(1.5, rem - 1.9))
              : z.speed;
            z.x -= desiredPace * chillFactor * dt;
            // Non-winners hold just outside defender line so defenders visibly repel them
            if (!z.isWinner && z.x < -0.4) {
              z.x = -0.4 + Math.sin(amb * 4 + z.index) * 0.15;
            }
          }

          // Articulated comical shamble motion
          z.shamblePhase += dt * 5.2 * chillFactor;
          const s = z.shamblePhase;
          rig.bodyRoot.rotation.z = 0.08 + Math.sin(s) * 0.07;
          rig.bodyRoot.position.y = Math.abs(Math.sin(s)) * 0.09;
          rig.leftLeg.rotation.z = Math.sin(s) * 0.48;
          rig.rightLeg.rotation.z = -Math.sin(s) * 0.48;
          rig.leftArm.rotation.y = Math.sin(s * 0.7) * 0.14;
          rig.rightArm.rotation.y = -Math.sin(s * 0.7) * 0.14;
          rig.leftArm.rotation.z = Math.sin(s) * 0.12;
          rig.rightArm.rotation.z = -Math.sin(s) * 0.12;

          rig.group.position.set(z.x, z.y, z.z);
        }

        // Plant firing logic (targets zombies in lane, or lobs melons anywhere during waves/Final Surge!)
        const cadenceMult = inSurge ? 2.4 : 1.0;
        for (let pIdx = 0; pIdx < engine.plants.length; pIdx++) {
          const plant = engine.plants[pIdx];
          plant.fireCooldown -= dt * cadenceMult;

          // Idle bob & recoil recovery
          plant.recoil = Math.max(0, plant.recoil - dt * 5.2);
          if (plant.armGroup) {
            plant.armGroup.rotation.z = -plant.recoil * 0.9;
          } else {
            plant.headGroup.position.x = -plant.recoil * 0.22;
            plant.headGroup.rotation.z = plant.recoil * 0.24;
          }
          plant.headGroup.rotation.y = Math.sin(amb * 2.2 + pIdx) * 0.06;

          if (plant.fireCooldown <= 0 && phaseRef.current === 'fighting') {
            // Find nearest living zombie in same lane (or any lane for melon catapult)
            let target: ZombieEntry | null = null;
            let bestDist = Infinity;
            for (let zi = 0; zi < engine.entries.length; zi++) {
              const cand = engine.entries[zi];
              if (!cand.alive || !cand.rig || cand.x < plant.x + 0.8) continue;
              if (plant.kind !== 'melon' && cand.lane !== plant.lane) continue;
              const d = cand.x - plant.x;
              if (d < bestDist) {
                bestDist = d;
                target = cand;
              }
            }

            if (target) {
              plant.recoil = 1;
              plant.fireCooldown =
                plant.kind === 'melon'
                  ? 1.55 + Math.random() * 0.45
                  : plant.kind === 'pea'
                  ? 0.85 + Math.random() * 0.35
                  : 1.05 + Math.random() * 0.4;
              spawnProjectile(plant, plant.kind, target.x, target.z);

              const nowMs = performance.now();
              if (plant.kind === 'pea' && nowMs - lastPeaSfxRef.current > 125) {
                lastPeaSfxRef.current = nowMs;
                audioEngine.playPeaPop(0.95 + Math.random() * 0.2);
              } else if (plant.kind !== 'pea' && nowMs - lastSpecialSfxRef.current > 240) {
                lastSpecialSfxRef.current = nowMs;
                if (plant.kind === 'ice') audioEngine.playIceChime();
                else if (plant.kind === 'fire') audioEngine.playFireBlast();
              }
            } else {
              plant.fireCooldown = 0.28;
            }
          }
        }

        // Update pooled projectiles & check lane hits
        for (let i = 0; i < engine.projectiles.length; i++) {
          const pr = engine.projectiles[i];
          if (!pr.active) continue;
          pr.life -= dt;
          pr.x += pr.vx * dt;
          pr.z += pr.vz * dt;
          if (pr.kind === 'melon') {
            pr.vy -= 15.5 * dt;
            pr.y += pr.vy * dt;
          }

          if (pr.life <= 0 || pr.x > 26 || pr.y < 0.05) {
            if (pr.kind === 'melon' && pr.y < 0.35) {
              spawnParticles(pr.x, 0.4, pr.z, '#22C55E', 14, 4.2);
              spawnParticles(pr.x, 0.5, pr.z, '#FACC15', 8, 3.6);
              if (performance.now() - lastSpecialSfxRef.current > 180) {
                lastSpecialSfxRef.current = performance.now();
                audioEngine.playMelonBoom();
              }
            }
            pr.active = false;
            continue;
          }

          // Hit detection against active lawn zombies
          for (let zi = 0; zi < engine.entries.length; zi++) {
            const z = engine.entries[zi];
            if (!z.alive || !z.rig) continue;
            if (Math.abs(pr.x - z.x) < 0.65 && Math.abs(pr.z - z.z) < 0.85) {
              const burstHex =
                pr.kind === 'ice'
                  ? '#38BDF8'
                  : pr.kind === 'fire'
                  ? '#F97316'
                  : pr.kind === 'melon'
                  ? '#FACC15'
                  : '#4ADE80';
              spawnParticles(z.x - 0.2, 1.25, z.z, burstHex, pr.kind === 'melon' ? 14 : 7, 3.4);

              if (pr.kind === 'ice' && !z.isWinner) {
                z.chillTimer = 1.8;
                for (let m = 0; m < z.rig.skinMeshes.length; m++) {
                  z.rig.skinMeshes[m].material = engine.zombieAssets.skinMatChilled;
                }
              }
              if (pr.kind === 'melon' && performance.now() - lastSpecialSfxRef.current > 180) {
                lastSpecialSfxRef.current = performance.now();
                audioEngine.playMelonBoom();
              }
              // Gentle knockback unless it's the final surge winner
              if (!z.isWinner) {
                z.x += pr.kind === 'melon' ? 0.28 : 0.08;
              }
              z.hitFlash = 0.14;
              pr.active = false;
              break;
            }
          }
        }

        // Reach 0s -> Reveal Winner!
        if (rem <= 0 && winnerEntry) {
          phaseRef.current = 'won';
          setPhase('won');
          setRemainingSec(0);
          setIsFinalSurge(false);
          setSurvivorsLeft(1);
          setWinner(winnerEntry.name);
        }
      } else if (curPhase === 'idle') {
        // Gentle idle bobbing for plants & preview zombies
        for (let pIdx = 0; pIdx < engine.plants.length; pIdx++) {
          const plant = engine.plants[pIdx];
          plant.headGroup.rotation.y = Math.sin(amb * 1.8 + pIdx * 0.7) * 0.08;
          plant.headGroup.position.y =
            (plant.kind === 'melon' ? 0 : 0.98) + Math.sin(amb * 2.5 + pIdx) * 0.03;
        }
        for (let zi = 0; zi < engine.entries.length; zi++) {
          const z = engine.entries[zi];
          if (!z.rig) continue;
          const s = amb * 2.4 + z.shamblePhase;
          z.rig.bodyRoot.rotation.z = Math.sin(s) * 0.04;
          z.rig.leftArm.rotation.z = Math.sin(s) * 0.08;
          z.rig.rightArm.rotation.z = -Math.sin(s) * 0.08;
        }
      }

      // Sync InstancedMesh transforms for projectiles & particles
      let peaCount = 0;
      let iceCount = 0;
      let fireCount = 0;
      let melonCount = 0;
      for (let i = 0; i < engine.projectiles.length; i++) {
        const pr = engine.projectiles[i];
        if (!pr.active) continue;
        _pos.set(pr.x, pr.y, pr.z);
        _quat.identity();
        _scale.set(1, 1, 1);
        _mat4.compose(_pos, _quat, _scale);
        if (pr.kind === 'pea') engine.peaInst.setMatrixAt(peaCount++, _mat4);
        else if (pr.kind === 'ice') engine.iceInst.setMatrixAt(iceCount++, _mat4);
        else if (pr.kind === 'fire') engine.fireInst.setMatrixAt(fireCount++, _mat4);
        else engine.melonInst.setMatrixAt(melonCount++, _mat4);
      }
      engine.peaInst.count = peaCount;
      engine.iceInst.count = iceCount;
      engine.fireInst.count = fireCount;
      engine.melonInst.count = melonCount;
      if (peaCount > 0) engine.peaInst.instanceMatrix.needsUpdate = true;
      if (iceCount > 0) engine.iceInst.instanceMatrix.needsUpdate = true;
      if (fireCount > 0) engine.fireInst.instanceMatrix.needsUpdate = true;
      if (melonCount > 0) engine.melonInst.instanceMatrix.needsUpdate = true;

      let partCount = 0;
      for (let i = 0; i < engine.particles.length; i++) {
        const pt = engine.particles[i];
        if (!pt.active) continue;
        pt.life -= timeStep;
        if (pt.life <= 0) {
          pt.active = false;
          continue;
        }
        pt.vy -= 9.8 * timeStep;
        pt.x += pt.vx * timeStep;
        pt.y = Math.max(0.08, pt.y + pt.vy * timeStep);
        pt.z += pt.vz * timeStep;
        const sc = pt.scale * (pt.life / pt.maxLife);
        _pos.set(pt.x, pt.y, pt.z);
        _quat.identity();
        _scale.set(sc, sc, sc);
        _mat4.compose(_pos, _quat, _scale);
        engine.particleInst.setMatrixAt(partCount, _mat4);
        engine.particleInst.setColorAt(partCount, pt.color);
        partCount++;
      }
      engine.particleInst.count = partCount;
      if (partCount > 0) {
        engine.particleInst.instanceMatrix.needsUpdate = true;
        if (engine.particleInst.instanceColor) {
          engine.particleInst.instanceColor.needsUpdate = true;
        }
      }

      // Smooth Damped Camera Choreography ('auto' Drone vs 'wide' Broadcast)
      const camLerp = 1 - Math.exp(-3.4 * dt);
      if (cameraModeRef.current === 'wide') {
        _camTargetPos.set(8.5, 13.8, 22.8);
        _camTargetLook.set(4.8, 1.4, 0);
      } else if (curPhase === 'finale' || curPhase === 'won') {
        const wEntry = engine.entries.find((e) => e.isWinner);
        const wx = wEntry ? wEntry.x : -8.5;
        const wz = wEntry ? wEntry.z : 0;
        _camTargetPos.set(wx + 6.8, 4.6, wz + 8.4);
        _camTargetLook.set(wx - 1.2, 1.6, wz * 0.4);
      } else if (curPhase === 'fighting') {
        // Track average front of active zombies with cinematic drone drift
        let sumX = 0;
        let cnt = 0;
        for (let i = 0; i < engine.entries.length; i++) {
          const z = engine.entries[i];
          if (z.alive && z.rig) {
            sumX += z.x;
            cnt++;
          }
        }
        const focusX = cnt > 0 ? THREE.MathUtils.clamp(sumX / cnt, 1.5, 13) : 6;
        const sweepZ = Math.sin(amb * 0.42) * 2.2;
        const rem = Math.max(0, totalDur - elapsedRef.current);
        const zoomIn = rem <= FINAL_SURGE_WINDOW_SEC ? 0.8 : 1.0;
        _camTargetPos.set(
          focusX * 0.55 + 4.2,
          (10.8 + Math.cos(amb * 0.35) * 0.7) * zoomIn,
          (18.5 + sweepZ) * zoomIn
        );
        _camTargetLook.set(focusX * 0.52, 1.35, sweepZ * 0.15);
      } else {
        // Gentle idle showcase drone pan across house, plants, and lineup
        const driftX = 6.5 + Math.sin(amb * 0.32) * 2.4;
        _camTargetPos.set(driftX, 12.2, 21.0 + Math.cos(amb * 0.25) * 1.2);
        _camTargetLook.set(4.5, 1.4, Math.sin(amb * 0.2) * 0.8);
      }

      camera.position.lerp(_camTargetPos, camLerp);
      _camLookCurrent.lerp(_camTargetLook, camLerp);
      camera.lookAt(_camLookCurrent);

      renderer.render(scene, camera);

      const scheduleNext = () => {
        if (disposed) return;
        rafId = requestAnimationFrame(tick);
      };

      if (isSoftwareGl) {
        afterDraw(renderer, scheduleNext, (id) => {
          timerId = id;
        });
      } else {
        scheduleNext();
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      ro.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      clearZombieMeshes(engine);
      disposeObject3D(worldGroup);
      peaInst.geometry.dispose();
      (peaInst.material as THREE.Material).dispose();
      iceInst.geometry.dispose();
      (iceInst.material as THREE.Material).dispose();
      fireInst.geometry.dispose();
      (fireInst.material as THREE.Material).dispose();
      melonInst.geometry.dispose();
      (melonInst.material as THREE.Material).dispose();
      particleInst.geometry.dispose();
      (particleInst.material as THREE.Material).dispose();
      sharedGeos.forEach((g) => g.dispose());
      sharedMats.forEach((m) => m.dispose());
      envTex.dispose();
      renderer.dispose();
      engineRef.current = null;
    };
  }, [buildIdleLineup, clearZombieMeshes]);

  // Rebuild idle preview whenever participants list changes while idle
  useEffect(() => {
    if (phaseRef.current === 'idle') {
      buildIdleLineup(participants);
    }
  }, [participants, buildIdleLineup]);

  const startBattle = useCallback(() => {
    const eng = engineRef.current;
    if (!eng || participants.length === 0) return;

    audioEngine.unlockAudioIfNeeded();
    audioEngine.playZombieGroan();

    clearZombieMeshes(eng);
    eng.doorPivot.rotation.y = 0;
    for (let i = 0; i < eng.projectiles.length; i++) eng.projectiles[i].active = false;
    for (let i = 0; i < eng.particles.length; i++) eng.particles[i].active = false;

    const total = durationSec;
    const count = participants.length;
    // Pure equal random survival odds (1 / N)
    const winnerIdx = Math.floor(Math.random() * count);

    // Shuffle non-winner indices for unpredictable elimination order
    const nonWinners: number[] = [];
    for (let i = 0; i < count; i++) {
      if (i !== winnerIdx) nonWinners.push(i);
    }
    for (let i = nonWinners.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [nonWinners[i], nonWinners[j]] = [nonWinners[j], nonWinners[i]];
    }

    const killTimes = new Map<number, number>();
    const spawnTimes = new Map<number, number>();
    const initialWaveCount = Math.min(count, 24);
    const surgeThreshold = Math.max(2, total - FINAL_SURGE_WINDOW_SEC);
    const surgeCount = Math.min(nonWinners.length, Math.max(2, Math.ceil(nonWinners.length * 0.32)));
    const steadyCount = nonWinners.length - surgeCount;

    for (let k = 0; k < nonWinners.length; k++) {
      const pIdx = nonWinners[k];
      let killAt: number;
      if (k < steadyCount) {
        const frac = (k + 0.5) / Math.max(1, steadyCount);
        killAt = 1.3 + frac * Math.max(1.5, surgeThreshold - 1.5);
      } else {
        const sIdx = k - steadyCount;
        const frac = (sIdx + 0.4) / Math.max(1, surgeCount);
        killAt = surgeThreshold + frac * Math.max(1.2, total - 1.8 - surgeThreshold);
      }
      killAt = Math.min(total - 1.6, Math.max(1.0, killAt));
      killTimes.set(pIdx, killAt);

      // Initial 24 appear immediately on lawn; queued wave players arrive earlier than their elimination
      if (k < initialWaveCount) {
        spawnTimes.set(pIdx, 0);
      } else {
        spawnTimes.set(pIdx, Math.max(0.4, killAt - (2.4 + Math.random() * 2.2)));
      }
    }

    // Ensure winner is either in initial wave (<= 24 players) or spawns smoothly mid-round
    spawnTimes.set(winnerIdx, count <= 24 ? 0 : Math.min(total * 0.4, 8));

    let initialSpawned = 0;
    const entries: ZombieEntry[] = participants.map((name, idx) => {
      const isWinner = idx === winnerIdx;
      const lane = idx % LANE_Z.length;
      const costume = COSTUMES[(idx + lane) % COSTUMES.length];
      const accentHex = BADGE_ACCENTS[idx % BADGE_ACCENTS.length];
      const spawnAtSec = spawnTimes.get(idx) ?? 0;
      const killAtSec = isWinner ? null : killTimes.get(idx) ?? total - 2;
      const startsOnLawn = spawnAtSec === 0 && initialSpawned < MAX_ACTIVE_RIGS;
      const col = Math.floor(initialSpawned / LANE_Z.length);
      const startX = startsOnLawn
        ? 12.2 + col * 2.7 + Math.random() * 1.1
        : 24.4 + Math.random() * 1.4;
      const z = LANE_Z[lane] + ((idx % 3) - 1) * 0.14;

      let rig: ZombieRig | null = null;
      if (startsOnLawn) {
        initialSpawned++;
        rig = buildZombieRig(
          eng.zombieAssets,
          name,
          idx + 1,
          costume,
          accentHex,
          eng.maxAniso,
          eng.isSoftwareGl
        );
        rig.group.position.set(startX, 0, z);
        eng.zombieGroup.add(rig.group);
      }

      const travelDist = startX - 1.0;
      const lifeDur = killAtSec !== null ? Math.max(1.8, killAtSec - spawnAtSec) : total;
      const speed = isWinner
        ? Math.max(0.75, travelDist / Math.max(2.0, total - spawnAtSec - 2.0))
        : Math.min(2.6, Math.max(0.72, travelDist / lifeDur));

      return {
        index: idx,
        name,
        laneNumber: idx + 1,
        lane,
        costume,
        accentHex,
        isWinner,
        spawned: startsOnLawn,
        alive: true,
        spawnAtSec,
        killAtSec,
        x: startX,
        y: 0,
        z,
        speed,
        shamblePhase: idx * 0.75,
        chillTimer: 0,
        hitFlash: 0,
        dyingTimer: 0,
        rig,
      };
    });

    eng.entries = entries;
    elapsedRef.current = 0;
    doorSoundPlayedRef.current = false;
    lastCountdownTickRef.current = -1;
    phaseRef.current = 'fighting';
    pausedRef.current = false;

    setWinner(null);
    setPhase('fighting');
    setIsPaused(false);
    setIsFinalSurge(false);
    setRemainingSec(total);
    setSurvivorsLeft(count);
  }, [clearZombieMeshes, durationSec, participants]);

  // Support global command bar "start" / "/start"
  const lastSignalNonceRef = useRef<number>(0);
  useEffect(() => {
    if (
      gameStartSignal &&
      gameStartSignal.game === 'zombie' &&
      gameStartSignal.nonce !== lastSignalNonceRef.current
    ) {
      lastSignalNonceRef.current = gameStartSignal.nonce;
      if (phaseRef.current === 'idle') {
        startBattle();
      }
    }
  }, [gameStartSignal, startBattle]);

  const togglePause = () => {
    if (phaseRef.current !== 'fighting' && phaseRef.current !== 'finale') return;
    pausedRef.current = !pausedRef.current;
    setIsPaused(pausedRef.current);
    audioEngine.playBrushPop(pausedRef.current ? 0.88 : 1.1);
  };

  const stopBattle = () => {
    if (phaseRef.current === 'idle') return;
    audioEngine.playBrushPop(0.85);
    buildIdleLineup(participants);
  };

  const handleNewGame = useCallback(() => {
    setWinner(null);
    buildIdleLineup(participantsRef.current);
    audioEngine.playBrushPop(1.08);
  }, [buildIdleLineup]);

  const handleCloseModal = () => {
    if (winner && autoRemoveWinnerRef.current) {
      removeParticipantByName(winner);
    }
    setWinner(null);
    buildIdleLineup(participantsRef.current);
  };

  const isActive = phase === 'fighting' || phase === 'finale';

  return (
    <div className="flex flex-col gap-3.5 h-full">
      {/* Header & Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Zombie Attack
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            Survivors:{' '}
            <span className="font-mono-tabular text-[#4ADE80] font-extrabold">
              {survivorsLeft}
            </span>{' '}
            <span className="text-slate-500">/</span>{' '}
            <span className="font-mono-tabular text-[#F5B800] font-bold">
              {participants.length}
            </span>
            {remainingSec !== null && isActive && (
              <>
                <span className="mx-1.5 text-slate-500">·</span>
                <span
                  className={`font-mono-tabular font-bold ${
                    isFinalSurge ? 'text-[#FF0033] animate-pulse' : 'text-[#FDE047]'
                  }`}
                >
                  {isPaused
                    ? `PAUSED (${formatTimerClock(remainingSec)})`
                    : formatTimerClock(remainingSec)}
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Duration Timer Selectors (20s, 30s, 1m, 1m 30s, 2m) */}
          <div className="flex items-center gap-1 bg-[#090B14]/85 border border-white/10 rounded-xl p-1">
            <Timer className="w-3.5 h-3.5 text-[#4ADE80] ml-1.5 mr-0.5 shrink-0" />
            {DURATION_OPTIONS.map((d) => (
              <button
                key={d.value}
                type="button"
                disabled={isActive}
                onClick={() => setDurationSec(d.value)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:opacity-45 whitespace-nowrap ${
                  durationSec === d.value
                    ? 'bg-[#22C55E] text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={isActive || participants.length === 0}
            onClick={startBattle}
            className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#FF0033] to-[#D90429] hover:brightness-110 disabled:opacity-40 text-white text-xs sm:text-sm font-extrabold shadow-[0_0_24px_rgba(255,0,51,0.45)] transition-all cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{isActive ? (isPaused ? 'Paused' : 'Defending...') : 'START ATTACK'}</span>
          </button>

          <button
            type="button"
            disabled={!isActive}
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
            disabled={!isActive}
            onClick={stopBattle}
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

      {/* 3D WebGL Backyard Lawn Defense Stage */}
      <div
        className={`relative flex-1 min-h-[420px] rounded-2xl overflow-hidden border border-[#22C55E]/40 bg-[#0F291E] shadow-2xl ${
          participants.length === 0 ? 'hidden' : 'block'
        }`}
      >
        <div
          ref={mountRef}
          className={`w-full ${
            fullBoardMode ? 'h-[calc(100vh-170px)] min-h-[480px]' : 'h-[420px] sm:h-[460px]'
          }`}
        />

        {/* Top-Left Channel & Survivors HUD Badge */}
        <div className="absolute top-3 left-3 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#090B14]/92 border border-[#F5B800]/50 pointer-events-none">
          <ShieldAlert className="w-3.5 h-3.5 text-[#4ADE80]" />
          <img
            src={hubConfig.avatarUrl}
            alt={hubConfig.channelName}
            referrerPolicy="no-referrer"
            className="w-5 h-5 rounded-full object-cover"
          />
          <span className="text-[11px] font-bold text-white">{hubConfig.channelName}</span>
          <span className="text-slate-500 text-[11px]">·</span>
          <span className="font-mono-tabular text-[11px] font-extrabold text-[#4ADE80]">
            {survivorsLeft}/{participants.length} Alive
          </span>
        </div>

        {/* Top-Right FINAL SURGE! / Finale Alert */}
        {(isFinalSurge || phase === 'finale') && (
          <div className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#FF0033] to-[#F97316] border border-[#FEF08A] text-white text-xs font-black tracking-wider uppercase shadow-[0_0_24px_rgba(255,0,51,0.75)] pointer-events-none animate-bounce">
            <Flame className="w-4 h-4 text-[#FEF08A] fill-current" />
            <span>{phase === 'finale' ? 'LAST SURVIVOR BREACH!' : 'FINAL SURGE!'}</span>
          </div>
        )}

        {/* Bottom-Center Camera Toggle Dock (Auto / Wide) */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#090B14]/94 border border-white/15 shadow-lg">
          <Camera className="w-3.5 h-3.5 text-[#4ADE80] shrink-0 ml-1" />
          <button
            type="button"
            onClick={() => setCameraMode('auto')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
              cameraMode === 'auto'
                ? 'bg-[#22C55E] text-slate-950'
                : 'text-slate-300 hover:text-white hover:bg-white/10'
            }`}
          >
            Camera: Auto
          </button>
          <button
            type="button"
            onClick={() => setCameraMode('wide')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
              cameraMode === 'wide'
                ? 'bg-[#F5B800] text-slate-950'
                : 'text-slate-300 hover:text-white hover:bg-white/10'
            }`}
          >
            Wide View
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
          <Users className="w-10 h-10 text-[#4ADE80] mb-3" />
          <h3 className="font-display text-xl font-bold text-white mb-1">
            No Zombies on the Lawn Yet
          </h3>
          <p className="text-sm text-slate-400 max-w-md mb-4">
            Add player names in the Sulatan ng Pangalan panel to spawn custom-labeled 3D cartoon
            zombies.
          </p>
          <button
            type="button"
            onClick={loadSampleParticipants}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#22C55E] text-slate-950 text-sm font-bold cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Load Sample Players</span>
          </button>
        </div>
      )}

      <WinnerModal
        winner={winner}
        gameId="zombie"
        gameLabel="Zombie Attack"
        fanfareStyle="victory"
        subtitle="Last Surviving Zombie Entered the House!"
        onClose={handleCloseModal}
        onRemoveWinner={(name) => removeParticipantByName(name)}
        onNewGame={handleNewGame}
      />
    </div>
  );
};
