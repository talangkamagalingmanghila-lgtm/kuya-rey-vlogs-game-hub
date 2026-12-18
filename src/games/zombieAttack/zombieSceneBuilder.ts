import * as THREE from 'three';

export interface BackyardSceneRefs {
  doorPivot: THREE.Group;
  clouds: THREE.Group[];
}

function createCheckeredLawnTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cols = 8;
    const rows = 6;
    const cw = canvas.width / cols;
    const ch = canvas.height / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const even = (r + c) % 2 === 0;
        ctx.fillStyle = even ? '#64B235' : '#4E9425';
        ctx.fillRect(c * cw, r * ch, cw, ch);

        // Subtle sunlit grass blade texture specks
        ctx.fillStyle = even ? 'rgba(190, 242, 100, 0.14)' : 'rgba(20, 83, 45, 0.14)';
        for (let k = 0; k < 18; k++) {
          const sx = c * cw + ((k * 23 + r * 11) % Math.floor(cw - 4));
          const sy = r * ch + ((k * 17 + c * 13) % Math.floor(ch - 4));
          ctx.fillRect(sx, sy, 3, 5);
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createBrickTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#9A3412';
    ctx.fillRect(0, 0, 256, 256);
    const rowH = 32;
    const brickW = 64;
    for (let r = 0; r < 8; r++) {
      const offset = (r % 2) * 32;
      for (let c = -1; c < 5; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#B45309' : '#C2410C';
        ctx.fillRect(c * brickW + offset + 3, r * rowH + 3, brickW - 6, rowH - 6);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

export function buildZombieBackyardScene(
  root: THREE.Group,
  isSoftwareGl: boolean
): BackyardSceneRefs {
  // 1. Wide surrounding green grass field out to horizon
  const fieldGeo = new THREE.PlaneGeometry(240, 240);
  fieldGeo.rotateX(-Math.PI / 2);
  const fieldMat = new THREE.MeshStandardMaterial({ color: '#4B8E23', roughness: 0.92 });
  const field = new THREE.Mesh(fieldGeo, fieldMat);
  field.position.set(8, -0.04, 0);
  field.receiveShadow = true;
  root.add(field);

  // 2. Main Checkered Playable 6-Lane Lawn (x: -8 .. 24, z: -9 .. 9)
  const lawnTex = createCheckeredLawnTexture();
  const lawnGeo = new THREE.PlaneGeometry(32, 18);
  lawnGeo.rotateX(-Math.PI / 2);
  const lawnMat = new THREE.MeshStandardMaterial({
    map: lawnTex,
    roughness: 0.85,
    metalness: 0.02,
  });
  const lawn = new THREE.Mesh(lawnGeo, lawnMat);
  lawn.position.set(8, 0.0, 0);
  lawn.receiveShadow = true;
  root.add(lawn);

  // 3. Detailed Left-Side Cartoon House & Porch (x: -16 .. -7.6)
  const houseGroup = new THREE.Group();
  const sidingMat = new THREE.MeshStandardMaterial({ color: '#FDE047', roughness: 0.65 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.45 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#C2410C', roughness: 0.72 });
  const brickMat = new THREE.MeshStandardMaterial({ map: createBrickTexture(), roughness: 0.85 });
  const porchWoodMat = new THREE.MeshStandardMaterial({ color: '#B45309', roughness: 0.78 });
  const doorMat = new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.62 });
  const windowGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#7DD3FC',
    roughness: 0.14,
    metalness: 0.1,
    clearcoat: 0.8,
  });

  // Main House Body
  const houseBody = new THREE.Mesh(new THREE.BoxGeometry(7.2, 7.6, 17.6), sidingMat);
  houseBody.position.set(-14.4, 3.8, 0);
  houseBody.castShadow = !isSoftwareGl;
  houseBody.receiveShadow = true;
  houseGroup.add(houseBody);

  // Sloped Terracotta Roof
  const roofMain = new THREE.Mesh(new THREE.ConeGeometry(13.2, 4.4, 4), roofMat);
  roofMain.rotation.y = Math.PI / 4;
  roofMain.position.set(-14.4, 9.7, 0);
  roofMain.scale.set(0.65, 1, 1.38);
  roofMain.castShadow = !isSoftwareGl;
  houseGroup.add(roofMain);

  // Brick Chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.3, 3.2, 1.3), brickMat);
  chimney.position.set(-14.2, 10.2, -4.6);
  houseGroup.add(chimney);

  // Raised Porch Platform + Brick Foundation + Wooden Steps down to Lawn
  const porchBase = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.75, 11.4), brickMat);
  porchBase.position.set(-9.2, 0.375, 0);
  porchBase.receiveShadow = true;
  houseGroup.add(porchBase);

  const porchDeck = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.16, 11.6), porchWoodMat);
  porchDeck.position.set(-9.2, 0.8, 0);
  porchDeck.receiveShadow = true;
  houseGroup.add(porchDeck);

  // Wooden Porch Steps (facing lawn on +x)
  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 3.6), porchWoodMat);
    step.position.set(-7.3 + s * 0.56, 0.62 - s * 0.24, 0);
    step.receiveShadow = true;
    houseGroup.add(step);
  }
  // Doormat on porch
  const doormat = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.05, 1.85),
    new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.95 })
  );
  doormat.position.set(-9.5, 0.9, 0);
  houseGroup.add(doormat);

  // Porch Roof overhang & White Columns
  const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.4, 12.2), roofMat);
  porchRoof.position.set(-9.2, 4.9, 0);
  porchRoof.rotation.z = -0.18;
  porchRoof.castShadow = !isSoftwareGl;
  houseGroup.add(porchRoof);

  [-5.2, -2.1, 2.1, 5.2].forEach((cz) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.9, 0.32), trimMat);
    col.position.set(-7.75, 2.8, cz);
    col.castShadow = !isSoftwareGl;
    houseGroup.add(col);
  });

  // White Porch Railings (leaving center gap for stairs)
  [-3.65, 3.65].forEach((rz) => {
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 3.1), trimMat);
    topRail.position.set(-7.75, 1.9, rz);
    houseGroup.add(topRail);
    for (let p = -1.2; p <= 1.2; p += 0.48) {
      const bal = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 0.1), trimMat);
      bal.position.set(-7.75, 1.38, rz + p);
      houseGroup.add(bal);
    }
  });

  // House Windows with Red Shutters
  const shutterMat = new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.55 });
  [-4.2, 4.2].forEach((wz) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.9, 1.75), trimMat);
    frame.position.set(-10.76, 2.8, wz);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.55, 1.4), windowGlassMat);
    glass.position.set(-10.75, 2.8, wz);
    const sh1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.85, 0.45), shutterMat);
    sh1.position.set(-10.76, 2.8, wz - 1.15);
    const sh2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.85, 0.45), shutterMat);
    sh2.position.set(-10.76, 2.8, wz + 1.15);
    houseGroup.add(frame, glass, sh1, sh2);
  });

  // Swinging Front Door (hinged on left jamb so it opens inward for the winning zombie!)
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.1, 2.2), trimMat);
  doorFrame.position.set(-10.78, 2.38, 0);
  houseGroup.add(doorFrame);

  const doorPivot = new THREE.Group();
  doorPivot.position.set(-10.72, 2.3, -0.88);
  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.85, 1.76), doorMat);
  doorPanel.position.set(0, 0, 0.88);
  const doorknob = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 10, 8),
    new THREE.MeshStandardMaterial({ color: '#F5B800', metalness: 0.9, roughness: 0.2 })
  );
  doorknob.position.set(0.12, -0.05, 1.52);
  doorPivot.add(doorPanel, doorknob);
  houseGroup.add(doorPivot);

  // Warm Porch Lantern Sconce
  const lantern = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 10, 8),
    new THREE.MeshStandardMaterial({
      color: '#FEF08A',
      emissive: '#F59E0B',
      emissiveIntensity: 1.5,
    })
  );
  lantern.position.set(-10.55, 3.3, 1.45);
  houseGroup.add(lantern);

  root.add(houseGroup);

  // 4. White Wooden Picket Fences along Top (z = -9.6), Bottom (z = +9.6), & Right Yard
  const fencePosts: THREE.Matrix4[] = [];
  const pMat = new THREE.Matrix4();
  const pPos = new THREE.Vector3();
  const pQuat = new THREE.Quaternion();
  const pScale = new THREE.Vector3(1, 1, 1);

  [-9.7, 9.7].forEach((fz) => {
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(36, 0.16, 0.16), trimMat);
    railTop.position.set(10, 1.25, fz);
    const railBot = new THREE.Mesh(new THREE.BoxGeometry(36, 0.16, 0.16), trimMat);
    railBot.position.set(10, 0.55, fz);
    root.add(railTop, railBot);

    for (let fx = -7.5; fx <= 27.5; fx += 0.95) {
      pPos.set(fx, 0.85, fz);
      pMat.compose(pPos, pQuat, pScale);
      fencePosts.push(pMat.clone());
    }
  });

  const picketGeo = new THREE.BoxGeometry(0.32, 1.7, 0.12);
  const picketInst = new THREE.InstancedMesh(picketGeo, trimMat, fencePosts.length);
  picketInst.castShadow = !isSoftwareGl;
  fencePosts.forEach((m, i) => picketInst.setMatrixAt(i, m));
  root.add(picketInst);

  // 5. Lush Cartoon Shade Trees, Flower Beds & Neighboring Houses
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.9 });
  const leafColors = ['#22C55E', '#16A34A', '#4ADE80', '#84CC16'];
  const treePositions = [
    [-12, -13.5, 1.3],
    [2, -14.5, 1.15],
    [16, -15, 1.25],
    [27, -12.5, 1.1],
    [-11, 14, 1.2],
    [8, 15.5, 1.15],
    [25, 14, 1.25],
  ];
  treePositions.forEach(([tx, tz, sc], idx) => {
    const tGrp = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 3.6, 10), trunkMat);
    trunk.position.y = 1.8;
    const crownMat = new THREE.MeshStandardMaterial({
      color: leafColors[idx % leafColors.length],
      roughness: 0.72,
    });
    const c1 = new THREE.Mesh(new THREE.SphereGeometry(2.3, 14, 12), crownMat);
    c1.position.set(0, 4.4, 0);
    const c2 = new THREE.Mesh(new THREE.SphereGeometry(1.75, 12, 10), crownMat);
    c2.position.set(1.2, 3.9, 0.6);
    const c3 = new THREE.Mesh(new THREE.SphereGeometry(1.65, 12, 10), crownMat);
    c3.position.set(-1.1, 4.0, -0.5);
    c1.castShadow = !isSoftwareGl;
    tGrp.add(trunk, c1, c2, c3);
    tGrp.position.set(tx, 0, tz);
    tGrp.scale.setScalar(sc);
    root.add(tGrp);
  });

  // Cheerful Flower Bushes near the Porch & Fences
  const bushMat = new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.8 });
  const bloomColors = ['#F472B6', '#FACC15', '#FB923C', '#FFFFFF'];
  for (let i = 0; i < 16; i++) {
    const bx = i < 4 ? -7.2 : -4 + i * 2.1;
    const bz = i < 4 ? (i % 2 === 0 ? -7.6 : 7.6) + (i > 1 ? 1.1 : 0) : i % 2 === 0 ? -9.1 : 9.1;
    const bush = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), bushMat);
    bush.position.set(bx, 0.42, bz);
    bush.scale.set(1.1, 0.75, 1.1);
    const bloom = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 8, 6),
      new THREE.MeshStandardMaterial({ color: bloomColors[i % bloomColors.length], roughness: 0.4 })
    );
    bloom.position.set(bx + 0.15, 0.82, bz);
    root.add(bush, bloom);
  }

  // Distant Pastel Neighbor Houses for Suburban Depth
  [
    { x: 26, z: -22, wall: '#FEF08A', roof: '#EA580C' },
    { x: 35, z: 0, wall: '#BAE6FD', roof: '#B91C1C' },
    { x: 24, z: 22, wall: '#FED7AA', roof: '#0369A1' },
  ].forEach((nh) => {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(7, 5.2, 8.5),
      new THREE.MeshStandardMaterial({ color: nh.wall, roughness: 0.75 })
    );
    body.position.set(nh.x, 2.6, nh.z);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(6.4, 3.0, 4),
      new THREE.MeshStandardMaterial({ color: nh.roof, roughness: 0.72 })
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.set(nh.x, 6.6, nh.z);
    root.add(body, roof);
  });

  // 6. Fluffy Cartoon Clouds overhead
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.9,
    emissive: '#E0F2FE',
    emissiveIntensity: 0.15,
  });
  const clouds: THREE.Group[] = [];
  for (let i = 0; i < 6; i++) {
    const cGrp = new THREE.Group();
    const s1 = new THREE.Mesh(new THREE.SphereGeometry(2.2, 12, 10), cloudMat);
    const s2 = new THREE.Mesh(new THREE.SphereGeometry(1.65, 10, 8), cloudMat);
    s2.position.set(1.9, -0.3, 0.3);
    const s3 = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 8), cloudMat);
    s3.position.set(-1.8, -0.35, -0.2);
    cGrp.add(s1, s2, s3);
    cGrp.position.set(-12 + i * 11, 15.5 + (i % 3) * 1.6, -24 - (i % 2) * 8);
    root.add(cGrp);
    clouds.push(cGrp);
  }

  return { doorPivot, clouds };
}
