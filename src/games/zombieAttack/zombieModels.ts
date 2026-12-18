import * as THREE from 'three';

export type PlantKind = 'pea' | 'ice' | 'fire' | 'melon';
export type ZombieCostume = 'classic' | 'cone' | 'bucket' | 'fedora';

export const LANE_Z = [-7.35, -4.41, -1.47, 1.47, 4.41, 7.35];

export const BADGE_ACCENTS = [
  '#22C55E',
  '#F5B800',
  '#06B6D4',
  '#FF0033',
  '#EC4899',
  '#A855F7',
  '#F97316',
];

export interface DefenderPlant {
  kind: PlantKind;
  lane: number;
  x: number;
  z: number;
  group: THREE.Group;
  headGroup: THREE.Group;
  armGroup?: THREE.Group;
  recoil: number;
  fireCooldown: number;
}

export function createZombieNameBadgeSprite(
  name: string,
  laneNumber: number,
  accentHex: string,
  maxAniso: number
): THREE.Sprite {
  const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
  const w = Math.round(320 * dpr);
  const h = Math.round(72 * dpr);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, 320, 72);

    ctx.fillStyle = 'rgba(9, 11, 20, 0.94)';
    ctx.beginPath();
    ctx.roundRect(6, 8, 308, 54, 27);
    ctx.fill();

    ctx.lineWidth = 3.5;
    ctx.strokeStyle = accentHex;
    ctx.beginPath();
    ctx.roundRect(6, 8, 308, 54, 27);
    ctx.stroke();

    const numStr = `#${laneNumber}`;
    const pillW = numStr.length >= 4 ? 72 : 56;
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.roundRect(14, 15, pillW, 40, 20);
    ctx.fill();

    ctx.fillStyle = '#090B14';
    ctx.font = '900 21px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(numStr, 14 + pillW / 2, 36);

    const label = name.length > 14 ? `${name.slice(0, 13)}…` : name;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 24px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 24 + pillW, 36);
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
  sprite.scale.set(2.85, 0.64, 1);
  return sprite;
}

export function createPlantBattery(
  root: THREE.Group,
  isSoftwareGl: boolean
): DefenderPlant[] {
  const plants: DefenderPlant[] = [];
  const leafBaseMat = new THREE.MeshStandardMaterial({ color: '#16A34A', roughness: 0.65 });
  const stemMat = new THREE.MeshStandardMaterial({ color: '#4ADE80', roughness: 0.55 });
  const eyeWhiteMat = new THREE.MeshPhysicalMaterial({ color: '#FFFFFF', roughness: 0.14, clearcoat: 0.8 });
  const pupilMat = new THREE.MeshPhysicalMaterial({ color: '#090B14', roughness: 0.1, clearcoat: 0.9 });
  const holeMat = new THREE.MeshBasicMaterial({ color: '#0F172A' });

  const palettes: Record<PlantKind, { head: string; snout: string; crown: string; emissive: string }> = {
    pea: { head: '#84CC16', snout: '#65A30D', crown: '#4D7C0F', emissive: '#000000' },
    ice: { head: '#38BDF8', snout: '#0EA5E9', crown: '#BAE6FD', emissive: '#0284C7' },
    fire: { head: '#F97316', snout: '#EA580C', crown: '#FACC15', emissive: '#EA580C' },
    melon: { head: '#22C55E', snout: '#15803D', crown: '#166534', emissive: '#000000' },
  };

  // Two clean defender columns on the left lawn matching the reference artwork
  const colPositions: { x: number; kinds: PlantKind[] }[] = [
    { x: -4.9, kinds: ['pea', 'pea', 'pea', 'melon', 'pea', 'pea'] },
    { x: -1.8, kinds: ['ice', 'fire', 'ice', 'fire', 'ice', 'fire'] },
  ];

  colPositions.forEach((col, cIdx) => {
    LANE_Z.forEach((lz, lane) => {
      const kind = col.kinds[lane % col.kinds.length];
      const pal = palettes[kind];
      const grp = new THREE.Group();
      grp.position.set(col.x, 0, lz);

      // Soft ground shadow disc
      const shadow = new THREE.Mesh(
        new THREE.CircleGeometry(0.75, 16),
        new THREE.MeshBasicMaterial({ color: '#14532D', transparent: true, opacity: 0.35 })
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.02;
      grp.add(shadow);

      // 4 Base Leaves
      const leafMat =
        kind === 'ice'
          ? new THREE.MeshStandardMaterial({ color: '#0284C7', roughness: 0.45 })
          : kind === 'fire'
          ? new THREE.MeshStandardMaterial({ color: '#EA580C', roughness: 0.45 })
          : leafBaseMat;

      for (let l = 0; l < 4; l++) {
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), leafMat);
        const angle = (l * Math.PI) / 2 + Math.PI / 4;
        leaf.scale.set(1.35, 0.28, 0.72);
        leaf.position.set(Math.cos(angle) * 0.42, 0.14, Math.sin(angle) * 0.42);
        leaf.rotation.y = -angle;
        grp.add(leaf);
      }

      const headGroup = new THREE.Group();
      let armGroup: THREE.Group | undefined;

      if (kind === 'melon') {
        // Melon / Bomb Catapult cradling a glossy striped watermelon
        const cradle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.55, 0.45, 0.55, 12),
          new THREE.MeshPhysicalMaterial({ color: pal.head, roughness: 0.28, clearcoat: 0.45 })
        );
        cradle.position.y = 0.48;
        cradle.castShadow = !isSoftwareGl;
        headGroup.add(cradle);

        armGroup = new THREE.Group();
        armGroup.position.set(0, 0.72, 0);
        const armStem = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.95, 8), stemMat);
        armStem.position.set(-0.2, 0.35, 0);
        armStem.rotation.z = 0.42;
        const melonCup = new THREE.Mesh(
          new THREE.SphereGeometry(0.36, 12, 10),
          new THREE.MeshPhysicalMaterial({ color: '#16A34A', roughness: 0.2, clearcoat: 0.8 })
        );
        melonCup.scale.set(1.18, 0.92, 0.95);
        melonCup.position.set(-0.42, 0.82, 0);
        armGroup.add(armStem, melonCup);
        headGroup.add(armGroup);

        // Cute eyes on cradle
        [-0.22, 0.22].forEach((ez) => {
          const ew = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), eyeWhiteMat);
          ew.position.set(0.46, 0.56, ez);
          const ep = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), pupilMat);
          ep.position.set(0.57, 0.56, ez);
          headGroup.add(ew, ep);
        });
      } else {
        // Curved Stem
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.72, 8), stemMat);
        stem.position.y = 0.45;
        grp.add(stem);

        headGroup.position.set(0, 0.98, 0);

        const headMat = new THREE.MeshPhysicalMaterial({
          color: pal.head,
          emissive: pal.emissive,
          emissiveIntensity: kind === 'pea' ? 0 : 0.22,
          roughness: 0.22,
          clearcoat: 0.75,
        });
        const snoutMat = new THREE.MeshPhysicalMaterial({
          color: pal.snout,
          emissive: pal.emissive,
          emissiveIntensity: kind === 'pea' ? 0 : 0.25,
          roughness: 0.22,
          clearcoat: 0.7,
        });
        const crownMat = new THREE.MeshStandardMaterial({
          color: pal.crown,
          emissive: pal.emissive,
          emissiveIntensity: kind === 'fire' ? 0.55 : 0.15,
          roughness: 0.35,
        });

        const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 14), headMat);
        headSphere.castShadow = !isSoftwareGl;
        headGroup.add(headSphere);

        // Flared Snout Barrel
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.18, 0.52, 14), snoutMat);
        barrel.rotation.z = -Math.PI / 2;
        barrel.position.set(0.48, -0.02, 0);
        const lip = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.065, 10, 18), snoutMat);
        lip.rotation.y = Math.PI / 2;
        lip.position.set(0.73, -0.02, 0);
        const innerHole = new THREE.Mesh(new THREE.CircleGeometry(0.22, 14), holeMat);
        innerHole.rotation.y = Math.PI / 2;
        innerHole.position.set(0.74, -0.02, 0);
        headGroup.add(barrel, lip, innerHole);

        // Glossy Cartoon Eyes
        [-0.2, 0.2].forEach((ez) => {
          const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), eyeWhiteMat);
          eyeW.position.set(0.32, 0.2, ez);
          const eyeP = new THREE.Mesh(
            new THREE.SphereGeometry(0.088, 8, 8),
            kind === 'fire'
              ? new THREE.MeshStandardMaterial({
                  color: '#FDE047',
                  emissive: '#FACC15',
                  emissiveIntensity: 1.4,
                })
              : pupilMat
          );
          eyeP.position.set(0.43, 0.2, ez);
          headGroup.add(eyeW, eyeP);
        });

        // Crown Spikes (Ice crystals / Fire flames / Green back-leaf)
        const spikeCount = kind === 'pea' ? 1 : 4;
        for (let s = 0; s < spikeCount; s++) {
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.44, 7), crownMat);
          spike.position.set(-0.36 - (s % 2) * 0.08, 0.34 - s * 0.09, (s - (spikeCount - 1) / 2) * 0.16);
          spike.rotation.z = 0.85 + s * 0.12;
          headGroup.add(spike);
        }
      }

      grp.add(headGroup);
      root.add(grp);

      plants.push({
        kind,
        lane,
        x: col.x,
        z: lz,
        group: grp,
        headGroup,
        armGroup,
        recoil: 0,
        fireCooldown: 0.4 + cIdx * 0.45 + (lane % 3) * 0.25,
      });
    });
  });

  return plants;
}

export interface ZombieRig {
  group: THREE.Group;
  bodyRoot: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  skinMeshes: THREE.Mesh[];
  sprite: THREE.Sprite;
}

export interface ZombieSharedAssets {
  skinMatNormal: THREE.MeshPhysicalMaterial;
  skinMatChilled: THREE.MeshPhysicalMaterial;
  coatMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  tieMat: THREE.MeshStandardMaterial;
  shoeMat: THREE.MeshStandardMaterial;
  eyeMat: THREE.MeshPhysicalMaterial;
  pupilMat: THREE.MeshBasicMaterial;
  mouthMat: THREE.MeshBasicMaterial;
  coneMat: THREE.MeshPhysicalMaterial;
  bucketMat: THREE.MeshPhysicalMaterial;
  fedoraMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  shadowMat: THREE.MeshBasicMaterial;
  headGeo: THREE.SphereGeometry;
  torsoGeo: THREE.BoxGeometry;
  tieGeo: THREE.BoxGeometry;
  limbGeo: THREE.CylinderGeometry;
  shadowGeo: THREE.CircleGeometry;
  coneGeo: THREE.ConeGeometry;
  coneBrimGeo: THREE.BoxGeometry;
  bucketGeo: THREE.CylinderGeometry;
  fedoraTopGeo: THREE.CylinderGeometry;
  fedoraBrimGeo: THREE.CylinderGeometry;
  hairGeo: THREE.SphereGeometry;
}

export function createZombieSharedAssets(): ZombieSharedAssets {
  return {
    skinMatNormal: new THREE.MeshPhysicalMaterial({
      color: '#9BBF9B',
      roughness: 0.34,
      clearcoat: 0.35,
    }),
    skinMatChilled: new THREE.MeshPhysicalMaterial({
      color: '#67E8F9',
      emissive: '#0284C7',
      emissiveIntensity: 0.35,
      roughness: 0.22,
      clearcoat: 0.75,
    }),
    coatMat: new THREE.MeshStandardMaterial({ color: '#6B4423', roughness: 0.82 }),
    pantsMat: new THREE.MeshStandardMaterial({ color: '#1E3A8A', roughness: 0.85 }),
    tieMat: new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.5 }),
    shoeMat: new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.7 }),
    eyeMat: new THREE.MeshPhysicalMaterial({ color: '#FFFFFF', roughness: 0.15, clearcoat: 0.8 }),
    pupilMat: new THREE.MeshBasicMaterial({ color: '#090B14' }),
    mouthMat: new THREE.MeshBasicMaterial({ color: '#450A0A' }),
    coneMat: new THREE.MeshPhysicalMaterial({ color: '#F97316', roughness: 0.32, clearcoat: 0.55 }),
    bucketMat: new THREE.MeshPhysicalMaterial({
      color: '#94A3B8',
      metalness: 0.86,
      roughness: 0.22,
      clearcoat: 0.45,
    }),
    fedoraMat: new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.75 }),
    hairMat: new THREE.MeshStandardMaterial({ color: '#451A03', roughness: 0.8 }),
    shadowMat: new THREE.MeshBasicMaterial({
      color: '#14532D',
      transparent: true,
      opacity: 0.36,
    }),
    headGeo: new THREE.SphereGeometry(0.42, 14, 12),
    torsoGeo: new THREE.BoxGeometry(0.52, 0.78, 0.62),
    tieGeo: new THREE.BoxGeometry(0.08, 0.46, 0.14),
    limbGeo: new THREE.CylinderGeometry(0.11, 0.1, 0.68, 8),
    shadowGeo: new THREE.CircleGeometry(0.62, 14),
    coneGeo: new THREE.ConeGeometry(0.36, 0.82, 12),
    coneBrimGeo: new THREE.BoxGeometry(0.76, 0.08, 0.76),
    bucketGeo: new THREE.CylinderGeometry(0.44, 0.34, 0.66, 14),
    fedoraTopGeo: new THREE.CylinderGeometry(0.3, 0.34, 0.34, 12),
    fedoraBrimGeo: new THREE.CylinderGeometry(0.54, 0.54, 0.06, 14),
    hairGeo: new THREE.SphereGeometry(0.44, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
  };
}

export function buildZombieRig(
  assets: ZombieSharedAssets,
  name: string,
  laneNumber: number,
  costume: ZombieCostume,
  accentHex: string,
  maxAniso: number,
  isSoftwareGl: boolean
): ZombieRig {
  const group = new THREE.Group();
  const shadow = new THREE.Mesh(assets.shadowGeo, assets.shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  group.add(shadow);

  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const skinMeshes: THREE.Mesh[] = [];

  // Torso & Red Tie (facing -x toward the house)
  const torso = new THREE.Mesh(assets.torsoGeo, assets.coatMat);
  torso.position.y = 1.02;
  torso.castShadow = !isSoftwareGl;
  const tie = new THREE.Mesh(assets.tieGeo, assets.tieMat);
  tie.position.set(-0.27, 1.02, 0);
  bodyRoot.add(torso, tie);

  // Legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(0, 0.65, -0.17);
  const lLegMesh = new THREE.Mesh(assets.limbGeo, assets.pantsMat);
  lLegMesh.position.y = -0.32;
  const lShoe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.2), assets.shoeMat);
  lShoe.position.set(-0.07, -0.62, 0);
  leftLeg.add(lLegMesh, lShoe);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0, 0.65, 0.17);
  const rLegMesh = new THREE.Mesh(assets.limbGeo, assets.pantsMat);
  rLegMesh.position.y = -0.32;
  const rShoe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.2), assets.shoeMat);
  rShoe.position.set(-0.07, -0.62, 0);
  rightLeg.add(rLegMesh, rShoe);
  bodyRoot.add(leftLeg, rightLeg);

  // Reaching Arms (with mint zombie hands)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.06, 1.28, -0.36);
  const lArmMesh = new THREE.Mesh(assets.limbGeo, assets.coatMat);
  lArmMesh.rotation.z = Math.PI / 2;
  lArmMesh.position.x = -0.32;
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), assets.skinMatNormal);
  lHand.position.x = -0.66;
  skinMeshes.push(lHand);
  leftArm.add(lArmMesh, lHand);

  const rightArm = new THREE.Group();
  rightArm.position.set(-0.06, 1.28, 0.36);
  const rArmMesh = new THREE.Mesh(assets.limbGeo, assets.coatMat);
  rArmMesh.rotation.z = Math.PI / 2;
  rArmMesh.position.x = -0.32;
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), assets.skinMatNormal);
  rHand.position.x = -0.66;
  skinMeshes.push(rHand);
  rightArm.add(rArmMesh, rHand);
  bodyRoot.add(leftArm, rightArm);

  // Big Expressive Cartoon Head
  const head = new THREE.Mesh(assets.headGeo, assets.skinMatNormal);
  head.position.set(-0.06, 1.72, 0);
  head.castShadow = !isSoftwareGl;
  skinMeshes.push(head);
  bodyRoot.add(head);

  // Comical Wide Eyes (asymmetrical cartoon sizes)
  const lEye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), assets.eyeMat);
  lEye.position.set(-0.42, 1.79, -0.14);
  const lPup = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), assets.pupilMat);
  lPup.position.set(-0.52, 1.79, -0.14);

  const rEye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), assets.eyeMat);
  rEye.position.set(-0.42, 1.77, 0.14);
  const rPup = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), assets.pupilMat);
  rPup.position.set(-0.5, 1.77, 0.14);

  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.24), assets.mouthMat);
  mouth.position.set(-0.42, 1.56, 0);
  bodyRoot.add(lEye, lPup, rEye, rPup, mouth);

  // Costume Accessory
  if (costume === 'cone') {
    const coneGrp = new THREE.Group();
    const brim = new THREE.Mesh(assets.coneBrimGeo, assets.coneMat);
    const cone = new THREE.Mesh(assets.coneGeo, assets.coneMat);
    cone.position.y = 0.42;
    coneGrp.add(brim, cone);
    coneGrp.position.set(-0.04, 2.08, 0);
    coneGrp.rotation.z = -0.15;
    bodyRoot.add(coneGrp);
  } else if (costume === 'bucket') {
    const bucket = new THREE.Mesh(assets.bucketGeo, assets.bucketMat);
    bucket.position.set(-0.05, 2.22, 0);
    bucket.rotation.z = -0.2;
    bodyRoot.add(bucket);
  } else if (costume === 'fedora') {
    const fedGrp = new THREE.Group();
    const brim = new THREE.Mesh(assets.fedoraBrimGeo, assets.fedoraMat);
    const top = new THREE.Mesh(assets.fedoraTopGeo, assets.fedoraMat);
    top.position.y = 0.18;
    fedGrp.add(brim, top);
    fedGrp.position.set(-0.05, 2.1, 0);
    fedGrp.rotation.z = -0.1;
    bodyRoot.add(fedGrp);
  } else {
    const hair = new THREE.Mesh(assets.hairGeo, assets.hairMat);
    hair.position.set(-0.04, 1.74, 0);
    bodyRoot.add(hair);
  }

  // Floating Pill Name Tag above Zombie's Head
  const sprite = createZombieNameBadgeSprite(name, laneNumber, accentHex, maxAniso);
  const hasTallHat = costume === 'cone' || costume === 'bucket';
  sprite.position.set(0, hasTallHat ? 3.18 : 2.75, 0);
  group.add(sprite);

  return {
    group,
    bodyRoot,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    skinMeshes,
    sprite,
  };
}
