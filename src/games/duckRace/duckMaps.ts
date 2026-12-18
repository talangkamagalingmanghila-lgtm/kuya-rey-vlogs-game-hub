import * as THREE from 'three';

export type DuckMapId = 'river' | 'pool' | 'flood' | 'beach' | 'waterpark' | 'jungle';
export type DuckStatusKind = 'none' | 'rocket' | 'dizzy' | 'slipped' | 'wave' | 'bazooka' | 'glove';
export type WeaponKind = 'rocket' | 'bazooka' | 'glove' | 'banana' | 'tsunami';

export interface CourseObstacle {
  x: number;
  z: number;
  radius: number;
  foamPhase: number;
  kind: 'boulder' | 'floatie' | 'beachball' | 'tire' | 'drum' | 'plank' | 'buoy' | 'tube' | 'log';
}

export interface BoostPad {
  x: number;
  z: number;
  radius: number;
}

export interface MysteryCrate {
  x: number;
  z: number;
  bobPhase: number;
  collected: boolean;
}

export interface DuckMapConfig {
  id: DuckMapId;
  label: string;
  shortName: string;
  skyHex: string;
  fogHex: string;
  fogDensity: number;
  hemiSkyHex: string;
  hemiGroundHex: string;
  keyLightHex: string;
  keyLightIntensity: number;
  rimLightHex: string;
  waterBaseHex: string;
  waterDeepRgb: [number, number, number];
  waterMidRgb: [number, number, number];
  waterFoamRgb: [number, number, number];
  bedHex: string;
  waveAmp: number;
  flowSpeed: number;
  waterOpacity: number;
  hasRain: boolean;
}

export const DUCK_MAPS: DuckMapConfig[] = [
  {
    id: 'river',
    label: 'Wild Mountain River (Ilog)',
    shortName: 'Mountain River',
    skyHex: '#0A2540',
    fogHex: '#0A2540',
    fogDensity: 0.0062,
    hemiSkyHex: '#7DD3FC',
    hemiGroundHex: '#134E4A',
    keyLightHex: '#FFF6D8',
    keyLightIntensity: 2.25,
    rimLightHex: '#06B6D4',
    waterBaseHex: '#0A85B5',
    waterDeepRgb: [0.02, 0.22, 0.42],
    waterMidRgb: [0.07, 0.62, 0.82],
    waterFoamRgb: [0.80, 0.96, 1.0],
    bedHex: '#052236',
    waveAmp: 1.0,
    flowSpeed: 1.0,
    waterOpacity: 0.92,
    hasRain: false,
  },
  {
    id: 'pool',
    label: 'Luxury Resort Swimming Pool',
    shortName: 'Resort Pool',
    skyHex: '#0C3559',
    fogHex: '#0C3559',
    fogDensity: 0.005,
    hemiSkyHex: '#BAE6FD',
    hemiGroundHex: '#0284C7',
    keyLightHex: '#FFFFFF',
    keyLightIntensity: 2.4,
    rimLightHex: '#38BDF8',
    waterBaseHex: '#0EA5E9',
    waterDeepRgb: [0.02, 0.42, 0.72],
    waterMidRgb: [0.10, 0.76, 0.97],
    waterFoamRgb: [0.88, 0.98, 1.0],
    bedHex: '#0284C7',
    waveAmp: 0.48,
    flowSpeed: 0.72,
    waterOpacity: 0.82,
    hasRain: false,
  },
  {
    id: 'flood',
    label: 'Pinoy Street Flood (Baha sa Barangay)',
    shortName: 'Pinoy Street Flood',
    skyHex: '#1E293B',
    fogHex: '#1E293B',
    fogDensity: 0.0085,
    hemiSkyHex: '#94A3B8',
    hemiGroundHex: '#3F2E21',
    keyLightHex: '#E2E8F0',
    keyLightIntensity: 1.95,
    rimLightHex: '#F5B800',
    waterBaseHex: '#6B4F35',
    waterDeepRgb: [0.22, 0.15, 0.09],
    waterMidRgb: [0.43, 0.31, 0.21],
    waterFoamRgb: [0.68, 0.60, 0.50],
    bedHex: '#27272A',
    waveAmp: 0.78,
    flowSpeed: 1.15,
    waterOpacity: 0.94,
    hasRain: true,
  },
  {
    id: 'beach',
    label: 'Tropical Beach & Ocean Waves (Dagat)',
    shortName: 'Tropical Beach',
    skyHex: '#0E4C73',
    fogHex: '#0E4C73',
    fogDensity: 0.0055,
    hemiSkyHex: '#A5F3FC',
    hemiGroundHex: '#D97706',
    keyLightHex: '#FFF1C9',
    keyLightIntensity: 2.45,
    rimLightHex: '#2DD4BF',
    waterBaseHex: '#0891B2',
    waterDeepRgb: [0.02, 0.30, 0.48],
    waterMidRgb: [0.06, 0.72, 0.74],
    waterFoamRgb: [0.95, 0.99, 1.0],
    bedHex: '#C2A265',
    waveAmp: 1.38,
    flowSpeed: 1.05,
    waterOpacity: 0.88,
    hasRain: false,
  },
  {
    id: 'waterpark',
    label: 'Giant Neon Waterpark Slide',
    shortName: 'Waterpark Slide',
    skyHex: '#13163B',
    fogHex: '#13163B',
    fogDensity: 0.0056,
    hemiSkyHex: '#67E8F9',
    hemiGroundHex: '#701A75',
    keyLightHex: '#FFFFFF',
    keyLightIntensity: 2.35,
    rimLightHex: '#EC4899',
    waterBaseHex: '#00B4D8',
    waterDeepRgb: [0.03, 0.34, 0.68],
    waterMidRgb: [0.02, 0.82, 0.98],
    waterFoamRgb: [0.96, 0.99, 1.0],
    bedHex: '#075985',
    waveAmp: 0.85,
    flowSpeed: 1.48,
    waterOpacity: 0.86,
    hasRain: false,
  },
  {
    id: 'jungle',
    label: 'Jungle Rapids & Waterfall (Kagubatan)',
    shortName: 'Jungle Rapids',
    skyHex: '#08291F',
    fogHex: '#08291F',
    fogDensity: 0.0072,
    hemiSkyHex: '#6EE7B7',
    hemiGroundHex: '#14532D',
    keyLightHex: '#FEF3C7',
    keyLightIntensity: 2.15,
    rimLightHex: '#34D399',
    waterBaseHex: '#047857',
    waterDeepRgb: [0.02, 0.22, 0.16],
    waterMidRgb: [0.06, 0.56, 0.40],
    waterFoamRgb: [0.76, 0.98, 0.88],
    bedHex: '#052E23',
    waveAmp: 1.12,
    flowSpeed: 1.18,
    waterOpacity: 0.91,
    hasRain: false,
  },
];

export function getMapConfig(mapId: DuckMapId): DuckMapConfig {
  return DUCK_MAPS.find((m) => m.id === mapId) || DUCK_MAPS[0];
}

// Reusable scratch transforms inside scenery builder
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _e = new THREE.Euler();
const _m = new THREE.Matrix4();
const _c = new THREE.Color();

function createBoulderGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const col = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const n =
      1 +
      0.16 * Math.sin(vx * 3.7 + vz * 2.3) +
      0.11 * Math.cos(vy * 4.1 - vx * 2.9);
    posAttr.setXYZ(i, vx * n, vy * (vy > 0 ? n * 0.88 : 0.72), vz * n);

    if (vy > 0.32) col.set('#2D5A3C');
    else if (vy > 0.05) col.set('#4B5563');
    else col.set('#1F2937');

    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function createPoolTileTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0284C7';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 256; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
    // Classic dark blue lane line stripe
    ctx.fillStyle = '#0C4A6E';
    ctx.fillRect(0, 118, 256, 20);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createAsphaltRoadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1F242B';
    ctx.fillRect(0, 0, 256, 256);
    // Dashed yellow street center line
    ctx.fillStyle = '#EAB308';
    ctx.fillRect(16, 120, 96, 14);
    ctx.fillRect(144, 120, 96, 14);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createWaterparkStripeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const palette = ['#06B6D4', '#EC4899', '#FACC15', '#3B82F6'];
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = palette[i];
      ctx.fillRect(i * 64, 0, 64, 256);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export interface BuiltMapOutput {
  obstacles: CourseObstacle[];
  boostPads: BoostPad[];
  foamRingsMesh: THREE.InstancedMesh | null;
  boostPadsMesh: THREE.InstancedMesh | null;
  rainMesh: THREE.InstancedMesh | null;
  rainCount: number;
}

export function buildMapEnvironment(params: {
  mapConfig: DuckMapConfig;
  courseLen: number;
  riverHalfWidth: number;
  sceneryGroup: THREE.Group;
  hazardGroup: THREE.Group;
  foamRingGeo: THREE.BufferGeometry;
  foamRingMat: THREE.MeshStandardMaterial;
  isSoftwareGl: boolean;
}): BuiltMapOutput {
  const {
    mapConfig,
    courseLen,
    riverHalfWidth,
    sceneryGroup,
    hazardGroup,
    foamRingGeo,
    foamRingMat,
    isSoftwareGl,
  } = params;
  const totalSpanX = courseLen + 125;
  const usableHalfZ = riverHalfWidth - 2.1;

  const obstacles: CourseObstacle[] = [];
  const boostPads: BoostPad[] = [];
  let foamRingsMesh: THREE.InstancedMesh | null = null;
  let boostPadsMesh: THREE.InstancedMesh | null = null;
  let rainMesh: THREE.InstancedMesh | null = null;
  let rainCount = 0;

  // Helpers to populate palm trees
  const addPalmTrees = (countPerSide: number, trunkHex: string, sandOffsetY = 0.56) => {
    const total = countPerSide * 2;
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 4.4, 7);
    trunkGeo.translate(0, 2.2, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: trunkHex, roughness: 0.88 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, total);

    const frondGeo = new THREE.ConeGeometry(2.2, 1.35, 7);
    frondGeo.translate(0, 4.5, 0);
    const frondMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.72 });
    const fronds = new THREE.InstancedMesh(frondGeo, frondMat, total);

    let idx = 0;
    for (const side of [-1, 1]) {
      for (let i = 0; i < countPerSide; i++) {
        const tx = -18 + (i / countPerSide) * (courseLen + 56);
        const tz = side * (riverHalfWidth + 4.8 + ((i * 5) % 10));
        const s = 0.85 + ((i * 11) % 28) * 0.01;
        _p.set(tx, sandOffsetY, tz);
        _e.set(0.08 * side, i * 1.3, -0.06);
        _q.setFromEuler(_e);
        _s.set(s, s, s);
        _m.compose(_p, _q, _s);
        trunks.setMatrixAt(idx, _m);
        fronds.setMatrixAt(idx, _m);
        _c.setHSL(0.32 + (i % 3) * 0.025, 0.68, 0.32 + (i % 3) * 0.04);
        fronds.setColorAt(idx, _c);
        idx++;
      }
    }
    trunks.computeBoundingSphere();
    fronds.computeBoundingSphere();
    if (fronds.instanceColor) fronds.instanceColor.needsUpdate = true;
    sceneryGroup.add(trunks, fronds);
  };

  // ===========================================================================
  // MAP 1: WILD MOUNTAIN RIVER (ILOG)
  // ===========================================================================
  if (mapConfig.id === 'river') {
    const bankMat = new THREE.MeshStandardMaterial({ color: '#14382E', roughness: 0.92 });
    const shoreMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.86 });

    [-1, 1].forEach((side) => {
      const shore = new THREE.Mesh(new THREE.BoxGeometry(totalSpanX + 60, 1.8, 3.2), shoreMat);
      shore.position.set(courseLen * 0.5, -0.35, side * (riverHalfWidth + 1.4));
      shore.receiveShadow = true;

      const grassGeo = new THREE.PlaneGeometry(totalSpanX + 80, 90);
      grassGeo.rotateX(-Math.PI / 2);
      const grass = new THREE.Mesh(grassGeo, bankMat);
      grass.position.set(courseLen * 0.5, 0.56, side * (riverHalfWidth + 47));
      grass.receiveShadow = true;
      sceneryGroup.add(shore, grass);
    });

    // Overhead Wooden Bridges crossing the river
    const woodMat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.86 });
    const bridgeCount = courseLen > 190 ? 3 : 2;
    for (let b = 0; b < bridgeCount; b++) {
      const bx = courseLen * ((b + 1) / (bridgeCount + 1));
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.35, riverHalfWidth * 2 + 6),
        woodMat
      );
      deck.position.set(bx, 4.4, 0);
      deck.castShadow = !isSoftwareGl;
      sceneryGroup.add(deck);

      [-1, 1].forEach((side) => {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.95, riverHalfWidth * 2 + 6),
          woodMat
        );
        rail.position.set(bx + side * 1.15, 5.0, 0);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 4.8, 8), woodMat);
        post.position.set(bx, 2.2, side * (riverHalfWidth + 1.8));
        sceneryGroup.add(rail, post);
      });
    }

    // Pine/Mountain Trees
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

    let idx = 0;
    for (const side of [-1, 1]) {
      for (let i = 0; i < treeCountPerSide; i++) {
        const tx = -22 + (i / treeCountPerSide) * (courseLen + 64) + ((i % 3) - 1) * 1.4;
        const tz = side * (riverHalfWidth + 5.5 + ((i * 7) % 14));
        const s = 0.85 + ((i * 13) % 30) * 0.01;
        _p.set(tx, 0.56, tz);
        _e.set(0, (i * 1.1) % (Math.PI * 2), 0);
        _q.setFromEuler(_e);
        _s.set(s, s, s);
        _m.compose(_p, _q, _s);
        trunks.setMatrixAt(idx, _m);
        foliages.setMatrixAt(idx, _m);
        _c.setHSL(0.39 + ((i % 5) - 2) * 0.015, 0.55, 0.24 + (i % 4) * 0.03);
        foliages.setColorAt(idx, _c);
        idx++;
      }
    }
    trunks.computeBoundingSphere();
    foliages.computeBoundingSphere();
    if (foliages.instanceColor) foliages.instanceColor.needsUpdate = true;
    sceneryGroup.add(trunks, foliages);

    // Mossy River Boulders
    const count = Math.max(10, Math.min(26, Math.round(courseLen / 10)));
    for (let i = 0; i < count; i++) {
      const bx = courseLen * (0.12 + (i / count) * 0.74) + ((i % 3) - 1) * 1.6;
      const bz = Math.sin(i * 2.37 + courseLen * 0.13) * usableHalfZ;
      const radius = 1.15 + ((i * 17) % 7) * 0.1;
      if (!obstacles.some((o) => Math.hypot(o.x - bx, o.z - bz) < o.radius + radius + 3.4)) {
        obstacles.push({ x: bx, z: bz, radius, foamPhase: i * 0.9, kind: 'boulder' });
      }
    }
    if (obstacles.length > 0) {
      const bGeo = createBoulderGeometry();
      const bMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
      const bMesh = new THREE.InstancedMesh(bGeo, bMat, obstacles.length);
      foamRingsMesh = new THREE.InstancedMesh(foamRingGeo, foamRingMat, obstacles.length);
      bMesh.castShadow = !isSoftwareGl;
      obstacles.forEach((b, i) => {
        _p.set(b.x, 0.25, b.z);
        _e.set(0.1 * (i % 3), i * 1.3, 0.08 * ((i % 2) - 0.5));
        _q.setFromEuler(_e);
        _s.set(b.radius * 1.12, b.radius * 0.92, b.radius);
        _m.compose(_p, _q, _s);
        bMesh.setMatrixAt(i, _m);

        _p.set(b.x, 0.07, b.z);
        _e.set(Math.PI / 2, 0, 0);
        _q.setFromEuler(_e);
        _s.set(b.radius * 1.28, b.radius * 1.28, 1);
        _m.compose(_p, _q, _s);
        foamRingsMesh!.setMatrixAt(i, _m);
      });
      bMesh.computeBoundingSphere();
      foamRingsMesh.computeBoundingSphere();
      hazardGroup.add(bMesh, foamRingsMesh);
    }
  }

  // ===========================================================================
  // MAP 2: LUXURY RESORT SWIMMING POOL
  // ===========================================================================
  else if (mapConfig.id === 'pool') {
    const tileTex = createPoolTileTexture();
    tileTex.repeat.set(Math.round(totalSpanX / 8), Math.round(riverHalfWidth / 2));
    const poolFloorMat = new THREE.MeshStandardMaterial({
      map: tileTex,
      roughness: 0.25,
      metalness: 0.08,
    });
    const poolFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(totalSpanX, riverHalfWidth * 2 + 2),
      poolFloorMat
    );
    poolFloor.rotation.x = -Math.PI / 2;
    poolFloor.position.set(courseLen * 0.5, -1.25, 0);
    sceneryGroup.add(poolFloor);

    const deckMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.48 });
    const copingMat = new THREE.MeshStandardMaterial({ color: '#38BDF8', roughness: 0.28 });
    [-1, 1].forEach((side) => {
      const coping = new THREE.Mesh(new THREE.BoxGeometry(totalSpanX + 60, 1.4, 1.6), copingMat);
      coping.position.set(courseLen * 0.5, -0.05, side * (riverHalfWidth + 0.8));

      const deckGeo = new THREE.PlaneGeometry(totalSpanX + 80, 90);
      deckGeo.rotateX(-Math.PI / 2);
      const deck = new THREE.Mesh(deckGeo, deckMat);
      deck.position.set(courseLen * 0.5, 0.58, side * (riverHalfWidth + 46.5));
      deck.receiveShadow = true;
      sceneryGroup.add(coping, deck);
    });

    // Floating Lane Rope Buoys along pool edges + Beach Umbrellas
    const umbrellaPoleGeo = new THREE.CylinderGeometry(0.1, 0.1, 3.6, 8);
    umbrellaPoleGeo.translate(0, 1.8, 0);
    const umbrellaCanopyGeo = new THREE.ConeGeometry(2.1, 0.85, 8);
    umbrellaCanopyGeo.translate(0, 3.65, 0);
    const umbCount = Math.max(10, Math.round(courseLen / 16)) * 2;
    const poles = new THREE.InstancedMesh(
      umbrellaPoleGeo,
      new THREE.MeshStandardMaterial({ color: '#F8FAFC', metalness: 0.6, roughness: 0.3 }),
      umbCount
    );
    const canopies = new THREE.InstancedMesh(
      umbrellaCanopyGeo,
      new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.55 }),
      umbCount
    );
    const umbPalette = ['#FF0033', '#06B6D4', '#F5B800', '#EC4899', '#22C55E'];
    let uIdx = 0;
    for (const side of [-1, 1]) {
      const perSide = umbCount / 2;
      for (let i = 0; i < perSide; i++) {
        const ux = -10 + (i / perSide) * (courseLen + 30);
        const uz = side * (riverHalfWidth + 4.4);
        _p.set(ux, 0.58, uz);
        _q.identity();
        _s.set(1, 1, 1);
        _m.compose(_p, _q, _s);
        poles.setMatrixAt(uIdx, _m);
        canopies.setMatrixAt(uIdx, _m);
        _c.set(umbPalette[i % umbPalette.length]);
        canopies.setColorAt(uIdx, _c);
        uIdx++;
      }
    }
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
    sceneryGroup.add(poles, canopies);

    addPalmTrees(Math.max(12, Math.round(courseLen / 14)), '#7C4A2D', 0.58);

    // Inflatable Donut Floaties + Beach Balls as Obstacles
    const obsCount = Math.max(12, Math.min(26, Math.round(courseLen / 9.5)));
    for (let i = 0; i < obsCount; i++) {
      const bx = courseLen * (0.1 + (i / obsCount) * 0.78) + ((i % 3) - 1) * 1.4;
      const bz = Math.sin(i * 2.15 + 0.7) * usableHalfZ;
      const radius = 1.05 + (i % 3) * 0.18;
      if (!obstacles.some((o) => Math.hypot(o.x - bx, o.z - bz) < o.radius + radius + 3.0)) {
        obstacles.push({
          x: bx,
          z: bz,
          radius,
          foamPhase: i * 1.1,
          kind: i % 2 === 0 ? 'floatie' : 'beachball',
        });
      }
    }
    const floaties = obstacles.filter((o) => o.kind === 'floatie');
    const balls = obstacles.filter((o) => o.kind === 'beachball');

    if (floaties.length > 0) {
      const ringGeo = new THREE.TorusGeometry(0.85, 0.34, 12, 22);
      ringGeo.rotateX(Math.PI / 2);
      const ringMat = new THREE.MeshPhysicalMaterial({
        color: '#FFFFFF',
        roughness: 0.18,
        clearcoat: 0.8,
      });
      const floatMesh = new THREE.InstancedMesh(ringGeo, ringMat, floaties.length);
      const colors = ['#EC4899', '#F5B800', '#22C55E', '#A855F7', '#F97316'];
      floaties.forEach((f, idx) => {
        _p.set(f.x, 0.24, f.z);
        _q.identity();
        _s.set(f.radius, f.radius, f.radius);
        _m.compose(_p, _q, _s);
        floatMesh.setMatrixAt(idx, _m);
        _c.set(colors[idx % colors.length]);
        floatMesh.setColorAt(idx, _c);
      });
      if (floatMesh.instanceColor) floatMesh.instanceColor.needsUpdate = true;
      hazardGroup.add(floatMesh);
    }

    if (balls.length > 0) {
      const ballGeo = new THREE.SphereGeometry(0.95, 16, 14);
      const ballMat = new THREE.MeshPhysicalMaterial({
        color: '#FFFFFF',
        roughness: 0.14,
        clearcoat: 0.9,
      });
      const ballMesh = new THREE.InstancedMesh(ballGeo, ballMat, balls.length);
      const colors = ['#FF0033', '#06B6D4', '#FACC15', '#38BDF8'];
      balls.forEach((b, idx) => {
        _p.set(b.x, 0.45, b.z);
        _q.identity();
        _s.set(b.radius, b.radius, b.radius);
        _m.compose(_p, _q, _s);
        ballMesh.setMatrixAt(idx, _m);
        _c.set(colors[idx % colors.length]);
        ballMesh.setColorAt(idx, _c);
      });
      if (ballMesh.instanceColor) ballMesh.instanceColor.needsUpdate = true;
      hazardGroup.add(ballMesh);
    }

    if (obstacles.length > 0) {
      foamRingsMesh = new THREE.InstancedMesh(foamRingGeo, foamRingMat, obstacles.length);
      obstacles.forEach((b, idx) => {
        _p.set(b.x, 0.06, b.z);
        _e.set(Math.PI / 2, 0, 0);
        _q.setFromEuler(_e);
        _s.set(b.radius * 1.25, b.radius * 1.25, 1);
        _m.compose(_p, _q, _s);
        foamRingsMesh!.setMatrixAt(idx, _m);
      });
      hazardGroup.add(foamRingsMesh);
    }
  }

  // ===========================================================================
  // MAP 3: PINOY STREET FLOOD (BAHA SA BARANGAY)
  // ===========================================================================
  else if (mapConfig.id === 'flood') {
    const roadTex = createAsphaltRoadTexture();
    roadTex.repeat.set(Math.round(totalSpanX / 12), 1);
    const roadBed = new THREE.Mesh(
      new THREE.PlaneGeometry(totalSpanX, riverHalfWidth * 2 + 2),
      new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.9 })
    );
    roadBed.rotation.x = -Math.PI / 2;
    roadBed.position.set(courseLen * 0.5, -0.55, 0);
    sceneryGroup.add(roadBed);

    const sidewalkMat = new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.88 });
    const groundMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.92 });
    [-1, 1].forEach((side) => {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(totalSpanX + 60, 1.3, 3.0), sidewalkMat);
      curb.position.set(courseLen * 0.5, 0.05, side * (riverHalfWidth + 1.4));

      const lotGeo = new THREE.PlaneGeometry(totalSpanX + 80, 90);
      lotGeo.rotateX(-Math.PI / 2);
      const lot = new THREE.Mesh(lotGeo, groundMat);
      lot.position.set(courseLen * 0.5, 0.45, side * (riverHalfWidth + 46.5));
      sceneryGroup.add(curb, lot);
    });

    // Pinoy Houses (Bahay) & Sari-Sari Stores along both sides
    const housePerSide = Math.max(8, Math.round(courseLen / 16));
    const totalHouses = housePerSide * 2;
    const wallGeo = new THREE.BoxGeometry(5.8, 3.8, 4.6);
    wallGeo.translate(0, 1.9, 0);
    const wallMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.8 });
    const walls = new THREE.InstancedMesh(wallGeo, wallMat, totalHouses);

    const roofGeo = new THREE.ConeGeometry(4.4, 1.8, 4);
    roofGeo.rotateY(Math.PI / 4);
    roofGeo.translate(0, 4.7, 0);
    const roofMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.5, metalness: 0.35 });
    const roofs = new THREE.InstancedMesh(roofGeo, roofMat, totalHouses);

    const awningGeo = new THREE.BoxGeometry(4.2, 0.25, 1.6);
    awningGeo.translate(0, 2.2, -2.9);
    const awningMat = new THREE.MeshStandardMaterial({ color: '#FF0033', roughness: 0.5 });
    const awnings = new THREE.InstancedMesh(awningGeo, awningMat, totalHouses);

    const houseColors = ['#FDE68A', '#BAE6FD', '#BBF7D0', '#FED7AA', '#E9D5FF', '#FECDD3'];
    const roofColors = ['#991B1B', '#1E40AF', '#065F46', '#9A3412', '#475569'];

    let hIdx = 0;
    for (const side of [-1, 1]) {
      for (let i = 0; i < housePerSide; i++) {
        const hx = -14 + (i / housePerSide) * (courseLen + 38);
        const hz = side * (riverHalfWidth + 6.4);
        const sc = 0.9 + (i % 3) * 0.14;
        _p.set(hx, 0.42, hz);
        _e.set(0, side > 0 ? 0 : Math.PI, 0);
        _q.setFromEuler(_e);
        _s.set(sc, sc, sc);
        _m.compose(_p, _q, _s);
        walls.setMatrixAt(hIdx, _m);
        roofs.setMatrixAt(hIdx, _m);
        awnings.setMatrixAt(hIdx, _m);
        _c.set(houseColors[(i + (side > 0 ? 2 : 0)) % houseColors.length]);
        walls.setColorAt(hIdx, _c);
        _c.set(roofColors[(i + (side > 0 ? 1 : 0)) % roofColors.length]);
        roofs.setColorAt(hIdx, _c);
        hIdx++;
      }
    }
    if (walls.instanceColor) walls.instanceColor.needsUpdate = true;
    if (roofs.instanceColor) roofs.instanceColor.needsUpdate = true;
    sceneryGroup.add(walls, roofs, awnings);

    // Concrete Electric Posts (Poste ng Kuryente)
    const poleCount = Math.max(7, Math.round(courseLen / 20)) * 2;
    const ePoleGeo = new THREE.CylinderGeometry(0.18, 0.24, 7.6, 8);
    ePoleGeo.translate(0, 3.8, 0);
    const ePoleMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.9 });
    const ePoles = new THREE.InstancedMesh(ePoleGeo, ePoleMat, poleCount);
    let eIdx = 0;
    for (const side of [-1, 1]) {
      const perSide = poleCount / 2;
      for (let i = 0; i < perSide; i++) {
        const px = 2 + (i / Math.max(1, perSide - 1)) * (courseLen + 8);
        const pz = side * (riverHalfWidth + 2.2);
        _p.set(px, 0.4, pz);
        _q.identity();
        _s.set(1, 1, 1);
        _m.compose(_p, _q, _s);
        ePoles.setMatrixAt(eIdx++, _m);
      }
    }
    sceneryGroup.add(ePoles);

    // Floating Tires, Wooden Planks, and Plastic Drums
    const obsCount = Math.max(12, Math.min(26, Math.round(courseLen / 9.5)));
    for (let i = 0; i < obsCount; i++) {
      const bx = courseLen * (0.1 + (i / obsCount) * 0.78) + ((i % 3) - 1) * 1.4;
      const bz = Math.sin(i * 2.55 + 0.3) * usableHalfZ;
      const kind = i % 3 === 0 ? 'tire' : i % 3 === 1 ? 'drum' : 'plank';
      const radius = kind === 'plank' ? 1.25 : 1.05;
      if (!obstacles.some((o) => Math.hypot(o.x - bx, o.z - bz) < o.radius + radius + 3.0)) {
        obstacles.push({ x: bx, z: bz, radius, foamPhase: i * 1.0, kind });
      }
    }

    const tires = obstacles.filter((o) => o.kind === 'tire');
    const drums = obstacles.filter((o) => o.kind === 'drum');
    const planks = obstacles.filter((o) => o.kind === 'plank');

    if (tires.length > 0) {
      const tGeo = new THREE.TorusGeometry(0.75, 0.32, 10, 18);
      tGeo.rotateX(Math.PI / 2);
      const tMesh = new THREE.InstancedMesh(
        tGeo,
        new THREE.MeshStandardMaterial({ color: '#18181B', roughness: 0.78 }),
        tires.length
      );
      tires.forEach((t, i) => {
        _p.set(t.x, 0.2, t.z);
        _q.identity();
        _s.set(t.radius, t.radius, t.radius);
        _m.compose(_p, _q, _s);
        tMesh.setMatrixAt(i, _m);
      });
      hazardGroup.add(tMesh);
    }
    if (drums.length > 0) {
      const dGeo = new THREE.CylinderGeometry(0.62, 0.62, 1.35, 14);
      dGeo.rotateZ(Math.PI / 2);
      const dMesh = new THREE.InstancedMesh(
        dGeo,
        new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.35 }),
        drums.length
      );
      drums.forEach((d, i) => {
        _p.set(d.x, 0.22, d.z);
        _e.set(0, i * 0.7, 0);
        _q.setFromEuler(_e);
        _s.set(d.radius, d.radius, d.radius);
        _m.compose(_p, _q, _s);
        dMesh.setMatrixAt(i, _m);
        _c.set(i % 2 === 0 ? '#0284C7' : '#F59E0B');
        dMesh.setColorAt(i, _c);
      });
      if (dMesh.instanceColor) dMesh.instanceColor.needsUpdate = true;
      hazardGroup.add(dMesh);
    }
    if (planks.length > 0) {
      const pGeo = new THREE.BoxGeometry(2.2, 0.22, 0.78);
      const pMesh = new THREE.InstancedMesh(
        pGeo,
        new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.88 }),
        planks.length
      );
      planks.forEach((pl, i) => {
        _p.set(pl.x, 0.12, pl.z);
        _e.set(0, ((i % 5) - 2) * 0.25, 0);
        _q.setFromEuler(_e);
        _s.set(1, 1, 1);
        _m.compose(_p, _q, _s);
        pMesh.setMatrixAt(i, _m);
      });
      hazardGroup.add(pMesh);
    }

    if (obstacles.length > 0) {
      foamRingsMesh = new THREE.InstancedMesh(foamRingGeo, foamRingMat, obstacles.length);
      obstacles.forEach((b, idx) => {
        _p.set(b.x, 0.06, b.z);
        _e.set(Math.PI / 2, 0, 0);
        _q.setFromEuler(_e);
        _s.set(b.radius * 1.22, b.radius * 1.22, 1);
        _m.compose(_p, _q, _s);
        foamRingsMesh!.setMatrixAt(idx, _m);
      });
      hazardGroup.add(foamRingsMesh);
    }

    // Light Rain Streaks
    rainCount = isSoftwareGl ? 90 : 180;
    const rainGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.5, 4);
    const rainMat = new THREE.MeshBasicMaterial({
      color: '#CBD5E1',
      transparent: true,
      opacity: 0.45,
    });
    rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
    rainMesh.frustumCulled = false;
    sceneryGroup.add(rainMesh);
  }

  // ===========================================================================
  // MAP 4: TROPICAL BEACH & OCEAN WAVES (DAGAT / BEACH)
  // ===========================================================================
  else if (mapConfig.id === 'beach') {
    const sandMat = new THREE.MeshStandardMaterial({ color: '#E8C57B', roughness: 0.88 });
    [-1, 1].forEach((side) => {
      const beachGeo = new THREE.PlaneGeometry(totalSpanX + 80, 90);
      beachGeo.rotateX(-Math.PI / 2);
      const beach = new THREE.Mesh(beachGeo, sandMat);
      beach.position.set(courseLen * 0.5, 0.35, side * (riverHalfWidth + 44));
      beach.receiveShadow = true;

      const foamBar = new THREE.Mesh(
        new THREE.BoxGeometry(totalSpanX + 60, 0.3, 1.4),
        new THREE.MeshStandardMaterial({ color: '#E0F2FE', roughness: 0.3, transparent: true, opacity: 0.72 })
      );
      foamBar.position.set(courseLen * 0.5, 0.12, side * (riverHalfWidth + 0.5));
      sceneryGroup.add(beach, foamBar);
    });

    addPalmTrees(Math.max(14, Math.round(courseLen / 11)), '#78350F', 0.35);

    // Coral Reefs & Starfish along sandbars
    const decorCount = Math.max(20, Math.round(courseLen / 6));
    const coralGeo = new THREE.DodecahedronGeometry(0.55, 0);
    const coralMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.6 });
    const corals = new THREE.InstancedMesh(coralGeo, coralMat, decorCount);
    const coralPalette = ['#FB7185', '#F97316', '#A855F7', '#FACC15', '#2DD4BF'];
    for (let i = 0; i < decorCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const cx = -12 + (i / decorCount) * (courseLen + 36);
      const cz = side * (riverHalfWidth + 1.8 + (i % 4) * 1.1);
      _p.set(cx, 0.45, cz);
      _e.set(i * 0.3, i * 0.8, 0);
      _q.setFromEuler(_e);
      _s.set(0.8 + (i % 3) * 0.3, 0.5 + (i % 2) * 0.35, 0.8 + (i % 3) * 0.25);
      _m.compose(_p, _q, _s);
      corals.setMatrixAt(i, _m);
      _c.set(coralPalette[i % coralPalette.length]);
      corals.setColorAt(i, _c);
    }
    if (corals.instanceColor) corals.instanceColor.needsUpdate = true;
    sceneryGroup.add(corals);

    // Ocean Navigation Buoys as Obstacles
    const obsCount = Math.max(11, Math.min(24, Math.round(courseLen / 10)));
    for (let i = 0; i < obsCount; i++) {
      const bx = courseLen * (0.11 + (i / obsCount) * 0.76) + ((i % 3) - 1) * 1.5;
      const bz = Math.sin(i * 2.25 + 0.9) * usableHalfZ;
      const radius = 1.05 + (i % 3) * 0.14;
      if (!obstacles.some((o) => Math.hypot(o.x - bx, o.z - bz) < o.radius + radius + 3.2)) {
        obstacles.push({ x: bx, z: bz, radius, foamPhase: i * 0.85, kind: 'buoy' });
      }
    }
    if (obstacles.length > 0) {
      const buoyGeo = new THREE.CylinderGeometry(0.45, 0.82, 1.85, 14);
      const buoyMesh = new THREE.InstancedMesh(
        buoyGeo,
        new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.32, metalness: 0.15 }),
        obstacles.length
      );
      foamRingsMesh = new THREE.InstancedMesh(foamRingGeo, foamRingMat, obstacles.length);
      obstacles.forEach((b, i) => {
        _p.set(b.x, 0.55, b.z);
        _q.identity();
        _s.set(b.radius, b.radius, b.radius);
        _m.compose(_p, _q, _s);
        buoyMesh.setMatrixAt(i, _m);
        _c.set(i % 2 === 0 ? '#EF4444' : '#FACC15');
        buoyMesh.setColorAt(i, _c);

        _p.set(b.x, 0.08, b.z);
        _e.set(Math.PI / 2, 0, 0);
        _q.setFromEuler(_e);
        _s.set(b.radius * 1.32, b.radius * 1.32, 1);
        _m.compose(_p, _q, _s);
        foamRingsMesh!.setMatrixAt(i, _m);
      });
      if (buoyMesh.instanceColor) buoyMesh.instanceColor.needsUpdate = true;
      hazardGroup.add(buoyMesh, foamRingsMesh);
    }
  }

  // ===========================================================================
  // MAP 5: GIANT NEON WATERPARK SLIDE
  // ===========================================================================
  else if (mapConfig.id === 'waterpark') {
    const slideTex = createWaterparkStripeTexture();
    slideTex.repeat.set(Math.round(totalSpanX / 10), 1);
    const wallMat = new THREE.MeshPhysicalMaterial({
      map: slideTex,
      roughness: 0.16,
      clearcoat: 0.9,
      metalness: 0.08,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: '#FACC15',
      emissive: '#F59E0B',
      emissiveIntensity: 0.55,
      roughness: 0.25,
    });

    [-1, 1].forEach((side) => {
      const chuteWall = new THREE.Mesh(
        new THREE.CylinderGeometry(1.75, 1.75, totalSpanX + 50, 12, 1, false, 0, Math.PI),
        wallMat
      );
      chuteWall.rotation.z = Math.PI / 2;
      chuteWall.rotation.x = side > 0 ? Math.PI * 0.25 : -Math.PI * 0.75;
      chuteWall.position.set(courseLen * 0.5, 0.65, side * (riverHalfWidth + 1.0));

      const topRail = new THREE.Mesh(new THREE.BoxGeometry(totalSpanX + 50, 0.38, 0.55), trimMat);
      topRail.position.set(courseLen * 0.5, 2.25, side * (riverHalfWidth + 1.65));
      sceneryGroup.add(chuteWall, topRail);
    });

    // Overhead Glowing Splash Rings along the slide
    const archCount = Math.max(4, Math.round(courseLen / 28));
    const archGeo = new THREE.TorusGeometry(riverHalfWidth + 1.4, 0.45, 10, 28, Math.PI);
    const archMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      emissive: '#EC4899',
      emissiveIntensity: 0.65,
      roughness: 0.2,
    });
    const arches = new THREE.InstancedMesh(archGeo, archMat, archCount);
    const archPalette = ['#EC4899', '#06B6D4', '#FACC15', '#22C55E'];
    for (let i = 0; i < archCount; i++) {
      const ax = courseLen * ((i + 0.8) / (archCount + 0.8));
      _p.set(ax, 0.4, 0);
      _e.set(0, Math.PI / 2, 0);
      _q.setFromEuler(_e);
      _s.set(1, 0.72, 1);
      _m.compose(_p, _q, _s);
      arches.setMatrixAt(i, _m);
      _c.set(archPalette[i % archPalette.length]);
      arches.setColorAt(i, _c);
    }
    if (arches.instanceColor) arches.instanceColor.needsUpdate = true;
    sceneryGroup.add(arches);

    // Speed Boost Pads on the Water Surface
    const padCount = Math.max(8, Math.round(courseLen / 18));
    for (let i = 0; i < padCount; i++) {
      const px = courseLen * (0.14 + (i / padCount) * 0.72);
      const pz = Math.cos(i * 2.4) * (usableHalfZ * 0.78);
      boostPads.push({ x: px, z: pz, radius: 1.5 });
    }
    if (boostPads.length > 0) {
      const padGeo = new THREE.RingGeometry(0.45, 1.45, 6);
      padGeo.rotateX(-Math.PI / 2);
      const padMat = new THREE.MeshStandardMaterial({
        color: '#22D3EE',
        emissive: '#06B6D4',
        emissiveIntensity: 1.35,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.86,
      });
      boostPadsMesh = new THREE.InstancedMesh(padGeo, padMat, boostPads.length);
      boostPads.forEach((bp, i) => {
        _p.set(bp.x, 0.08, bp.z);
        _q.identity();
        _s.set(1, 1, 1);
        _m.compose(_p, _q, _s);
        boostPadsMesh!.setMatrixAt(i, _m);
      });
      hazardGroup.add(boostPadsMesh);
    }

    // Giant Glowing Waterpark Tubes as Obstacles
    const obsCount = Math.max(9, Math.min(20, Math.round(courseLen / 12)));
    for (let i = 0; i < obsCount; i++) {
      const bx = courseLen * (0.12 + (i / obsCount) * 0.76);
      const bz = Math.sin(i * 2.75) * usableHalfZ;
      const radius = 1.1;
      if (
        !obstacles.some((o) => Math.hypot(o.x - bx, o.z - bz) < o.radius + radius + 3.2) &&
        !boostPads.some((bp) => Math.hypot(bp.x - bx, bp.z - bz) < 2.6)
      ) {
        obstacles.push({ x: bx, z: bz, radius, foamPhase: i * 1.1, kind: 'tube' });
      }
    }
    if (obstacles.length > 0) {
      const tGeo = new THREE.TorusGeometry(0.9, 0.36, 12, 20);
      tGeo.rotateX(Math.PI / 2);
      const tMesh = new THREE.InstancedMesh(
        tGeo,
        new THREE.MeshPhysicalMaterial({ color: '#FFFFFF', roughness: 0.16, clearcoat: 0.85 }),
        obstacles.length
      );
      foamRingsMesh = new THREE.InstancedMesh(foamRingGeo, foamRingMat, obstacles.length);
      const colors = ['#FACC15', '#EC4899', '#22C55E', '#A855F7'];
      obstacles.forEach((b, i) => {
        _p.set(b.x, 0.25, b.z);
        _q.identity();
        _s.set(b.radius, b.radius, b.radius);
        _m.compose(_p, _q, _s);
        tMesh.setMatrixAt(i, _m);
        _c.set(colors[i % colors.length]);
        tMesh.setColorAt(i, _c);

        _p.set(b.x, 0.07, b.z);
        _e.set(Math.PI / 2, 0, 0);
        _q.setFromEuler(_e);
        _s.set(b.radius * 1.25, b.radius * 1.25, 1);
        _m.compose(_p, _q, _s);
        foamRingsMesh!.setMatrixAt(i, _m);
      });
      if (tMesh.instanceColor) tMesh.instanceColor.needsUpdate = true;
      hazardGroup.add(tMesh, foamRingsMesh);
    }
  }

  // ===========================================================================
  // MAP 6: JUNGLE RAPIDS & WATERFALL (KAGUBATAN)
  // ===========================================================================
  else {
    const jungleBankMat = new THREE.MeshStandardMaterial({ color: '#0B2F21', roughness: 0.94 });
    const ruinStoneMat = new THREE.MeshStandardMaterial({ color: '#4B5563', roughness: 0.9 });

    [-1, 1].forEach((side) => {
      const cliff = new THREE.Mesh(
        new THREE.BoxGeometry(totalSpanX + 60, 2.2, 3.6),
        ruinStoneMat
      );
      cliff.position.set(courseLen * 0.5, -0.2, side * (riverHalfWidth + 1.5));

      const jungleGeo = new THREE.PlaneGeometry(totalSpanX + 80, 90);
      jungleGeo.rotateX(-Math.PI / 2);
      const jungleFloor = new THREE.Mesh(jungleGeo, jungleBankMat);
      jungleFloor.position.set(courseLen * 0.5, 0.65, side * (riverHalfWidth + 46.5));
      sceneryGroup.add(cliff, jungleFloor);
    });

    addPalmTrees(Math.max(18, Math.round(courseLen / 9)), '#3F2817', 0.65);

    // Ancient Stone Ruins + Cliff Waterfalls
    const ruinCount = Math.max(6, Math.round(courseLen / 22)) * 2;
    const pillarGeo = new THREE.BoxGeometry(1.4, 4.6, 1.4);
    pillarGeo.translate(0, 2.3, 0);
    const pillars = new THREE.InstancedMesh(pillarGeo, ruinStoneMat, ruinCount);
    const wfGeo = new THREE.PlaneGeometry(3.2, 4.8);
    const wfMat = new THREE.MeshBasicMaterial({
      color: '#A7F3D0',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    const waterfalls = new THREE.InstancedMesh(wfGeo, wfMat, Math.max(4, Math.round(ruinCount / 2)));

    let rIdx = 0;
    let wIdx = 0;
    for (const side of [-1, 1]) {
      const perSide = ruinCount / 2;
      for (let i = 0; i < perSide; i++) {
        const rx = 8 + (i / perSide) * (courseLen + 12);
        const rz = side * (riverHalfWidth + 2.8);
        _p.set(rx, 0.65, rz);
        _e.set(0, i * 0.5, 0);
        _q.setFromEuler(_e);
        _s.set(1, 0.8 + (i % 3) * 0.25, 1);
        _m.compose(_p, _q, _s);
        pillars.setMatrixAt(rIdx++, _m);

        if (i % 2 === 0 && wIdx < waterfalls.count) {
          _p.set(rx + 4.5, 1.8, side * (riverHalfWidth + 0.4));
          _q.identity();
          _s.set(1, 1, 1);
          _m.compose(_p, _q, _s);
          waterfalls.setMatrixAt(wIdx++, _m);
        }
      }
    }
    sceneryGroup.add(pillars, waterfalls);

    // Floating Lily Pads near edges (non-blocking visual accents)
    const lilyCount = Math.max(16, Math.round(courseLen / 8));
    const lilyGeo = new THREE.CylinderGeometry(0.9, 0.9, 0.08, 12, 1, false, 0.25, Math.PI * 1.85);
    const lilyMat = new THREE.MeshStandardMaterial({ color: '#16A34A', roughness: 0.55 });
    const lilies = new THREE.InstancedMesh(lilyGeo, lilyMat, lilyCount);
    for (let i = 0; i < lilyCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      _p.set(6 + (i / lilyCount) * (courseLen - 12), 0.07, side * (riverHalfWidth - 0.8 - (i % 3) * 0.35));
      _e.set(0, i * 1.2, 0);
      _q.setFromEuler(_e);
      _s.set(1, 1, 1);
      _m.compose(_p, _q, _s);
      lilies.setMatrixAt(i, _m);
    }
    sceneryGroup.add(lilies);

    // Drifting Logs as Obstacles
    const obsCount = Math.max(10, Math.min(24, Math.round(courseLen / 10)));
    for (let i = 0; i < obsCount; i++) {
      const bx = courseLen * (0.11 + (i / obsCount) * 0.76) + ((i % 3) - 1) * 1.4;
      const bz = Math.sin(i * 2.4 + 0.5) * usableHalfZ;
      const radius = 1.2;
      if (!obstacles.some((o) => Math.hypot(o.x - bx, o.z - bz) < o.radius + radius + 3.4)) {
        obstacles.push({ x: bx, z: bz, radius, foamPhase: i * 0.95, kind: 'log' });
      }
    }
    if (obstacles.length > 0) {
      const logGeo = new THREE.CylinderGeometry(0.45, 0.52, 2.5, 10);
      logGeo.rotateX(Math.PI / 2);
      const logMesh = new THREE.InstancedMesh(
        logGeo,
        new THREE.MeshStandardMaterial({ color: '#5C3A21', roughness: 0.92 }),
        obstacles.length
      );
      foamRingsMesh = new THREE.InstancedMesh(foamRingGeo, foamRingMat, obstacles.length);
      obstacles.forEach((b, i) => {
        _p.set(b.x, 0.2, b.z);
        _e.set(0, ((i % 5) - 2) * 0.18, 0);
        _q.setFromEuler(_e);
        _s.set(1, 1, 1);
        _m.compose(_p, _q, _s);
        logMesh.setMatrixAt(i, _m);

        _p.set(b.x, 0.07, b.z);
        _e.set(Math.PI / 2, 0, 0);
        _q.setFromEuler(_e);
        _s.set(b.radius * 1.25, b.radius * 1.25, 1);
        _m.compose(_p, _q, _s);
        foamRingsMesh!.setMatrixAt(i, _m);
      });
      hazardGroup.add(logMesh, foamRingsMesh);
    }
  }

  return {
    obstacles,
    boostPads,
    foamRingsMesh,
    boostPadsMesh,
    rainMesh,
    rainCount,
  };
}
