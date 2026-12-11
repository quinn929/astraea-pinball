import * as THREE from '../vendor/three.module.min.js';
import {
  BALL_RADIUS,
  CABINET_INNER_RIGHT,
  OBSERVATORY_PETALS,
  PLAYFIELD_LEFT,
  PLUNGER_WALL_X,
  TABLE_H,
  TABLE_W,
  WORLD_SCALE,
  toWorldX,
  toWorldY,
  toWorldZ,
} from './config.js';
import {
  makeApronCardTexture,
  makeBadgeTexture,
  makeRoundInsertTexture,
  makeSlingshotPlasticTexture,
} from './playfieldArt.js';
import { buildObservatoryBackbox } from './backboxShowcase.js';

function createRampRibbonGeometry(curve, width, segments = 48) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const halfW = width * 0.5;
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const side = new THREE.Vector3().crossVectors(up, tangent).normalize();
    if (side.lengthSq() < 0.01) side.set(1, 0, 0);

    const left = p.clone().addScaledVector(side, -halfW);
    const right = p.clone().addScaledVector(side, halfW);
    positions.push(left.x, left.y, left.z, right.x, right.y, right.z);
    uvs.push(0, t * 6, 1, t * 6);

    if (i < segments) {
      const idx = i * 2;
      indices.push(idx, idx + 1, idx + 2, idx + 1, idx + 3, idx + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createOffsetRailCurve(points, offsetDist, liftY) {
  const vectors = points.map((p) => new THREE.Vector3(toWorldX(p.x), toWorldY(p.z) + liftY, toWorldZ(p.y)));
  const base = new THREE.CatmullRomCurve3(vectors);
  const up = new THREE.Vector3(0, 1, 0);
  const offsetPts = [];
  const samples = 24;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const p = base.getPointAt(t);
    const tan = base.getTangentAt(t);
    const side = new THREE.Vector3().crossVectors(up, tan).normalize();
    offsetPts.push(p.addScaledVector(side, offsetDist));
  }
  return new THREE.CatmullRomCurve3(offsetPts);
}

function createFlipperMesh(flipper, brassMat, ivoryMat, rubberMat) {
  const len = flipper.length * WORLD_SCALE;
  const r0 = flipper.baseR * WORLD_SCALE;
  const r1 = flipper.tipR * WORLD_SCALE;
  const height = 0.34;

  const makeCapsuleShape = (pad) => {
    const a = r0 + pad;
    const b = r1 + pad;
    const shape = new THREE.Shape();
    const ang = Math.asin(Math.max(-0.95, Math.min(0.95, (a - b) / len)));
    shape.absarc(0, 0, a, Math.PI / 2 - ang, (Math.PI * 3) / 2 + ang, false);
    shape.absarc(len, 0, b, -Math.PI / 2 + ang, Math.PI / 2 - ang, false);
    shape.closePath();
    return shape;
  };

  const group = new THREE.Group();
  group.position.set(toWorldX(flipper.px), 0.02, toWorldZ(flipper.py));

  const rubberGeo = new THREE.ExtrudeGeometry(makeCapsuleShape(0.035), {
    depth: height * 0.78,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  rubberGeo.rotateX(-Math.PI / 2);
  const rubberMesh = new THREE.Mesh(rubberGeo, rubberMat);
  rubberMesh.position.y = 0.02;
  rubberMesh.castShadow = true;
  group.add(rubberMesh);

  const coreGeo = new THREE.ExtrudeGeometry(makeCapsuleShape(-0.02), {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  coreGeo.rotateX(-Math.PI / 2);
  const coreMesh = new THREE.Mesh(coreGeo, ivoryMat);
  coreMesh.position.y = 0.03;
  coreMesh.castShadow = true;
  group.add(coreMesh);

  const bolt = new THREE.Mesh(new THREE.CylinderGeometry(r0 * 0.58, r0 * 0.58, height + 0.08, 16), brassMat);
  bolt.position.y = height * 0.5 + 0.02;
  group.add(bolt);

  // Subtle additive swing blur fan trailing behind the upward stroke
  const fanShape = new THREE.Shape();
  fanShape.moveTo(0, 0);
  if (flipper.side === 'left') {
    fanShape.absarc(0, 0, len + r1, -0.52, 0.02, false);
  } else {
    fanShape.absarc(0, 0, len + r1, -0.02, 0.52, false);
  }
  fanShape.closePath();
  const fanMat = new THREE.MeshBasicMaterial({
    color: 0xffe082,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const fanMesh = new THREE.Mesh(new THREE.ShapeGeometry(fanShape), fanMat);
  fanMesh.rotation.x = -Math.PI / 2;
  fanMesh.position.y = height * 0.65;
  group.add(fanMesh);

  return { group, fanMat };
}

function makeGearMesh(outerR, innerR, teeth, thickness, mat) {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.25;
    const a2 = a0 + step * 0.5;
    const a3 = a0 + step * 0.75;
    const rIn = outerR * 0.84;
    if (i === 0) shape.moveTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
    else shape.lineTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
    shape.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * rIn, Math.sin(a3) * rIn);
  }
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 1,
  });
  geo.center();
  return new THREE.Mesh(geo, mat);
}

/**
 * Builds the entire 3D pinball cabinet, rotating brass orrery, elevated wireform ramps,
 * bumpers, flippers, drop targets, slingshots, plunger, and mirror-chrome balls.
 */
export function buildPinballScene({ scene, layout, textures }) {
  scene.environment = textures.envTex;
  scene.background = new THREE.Color('#090E1E');
  scene.fog = new THREE.FogExp2('#090E1E', 0.011);

  // Studio + dramatic overhead observatory lighting
  const hemiLight = new THREE.HemisphereLight('#9ed0ff', '#3a1d0e', 1.45);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#fff5de', 2.85);
  keyLight.position.set(-4.5, 16, 6);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 36;
  keyLight.shadow.camera.left = -9;
  keyLight.shadow.camera.right = 9;
  keyLight.shadow.camera.top = 10;
  keyLight.shadow.camera.bottom = -10;
  keyLight.shadow.bias = -0.0008;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#4cf2ff', 1.55);
  rimLight.position.set(7, 9, -8);
  scene.add(rimLight);

  const warmBounce = new THREE.PointLight('#ffaa2b', 2.0, 20);
  warmBounce.position.set(0, 4.8, 2.5);
  scene.add(warmBounce);

  // Shared PBR Materials
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#e5bc55',
    metalness: 0.92,
    roughness: 0.22,
    envMapIntensity: 1.5,
  });
  const darkBrassMat = new THREE.MeshStandardMaterial({
    color: '#9b7422',
    metalness: 0.88,
    roughness: 0.34,
    envMapIntensity: 1.2,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: '#eef5ff',
    metalness: 0.98,
    roughness: 0.05,
    envMapIntensity: 2.1,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: '#b8c8dc',
    metalness: 0.92,
    roughness: 0.16,
    envMapIntensity: 1.6,
  });
  const walnutMat = new THREE.MeshStandardMaterial({
    map: textures.woodTex,
    roughness: 0.42,
    metalness: 0.08,
  });
  const ivoryMat = new THREE.MeshStandardMaterial({
    color: '#fff5e0',
    roughness: 0.24,
    metalness: 0.05,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: '#e62240',
    roughness: 0.38,
    metalness: 0.05,
  });

  // Playfield Deck
  const deckGeo = new THREE.PlaneGeometry(TABLE_W * WORLD_SCALE, TABLE_H * WORLD_SCALE);
  const deckMat = new THREE.MeshStandardMaterial({
    map: textures.albedoTex,
    emissiveMap: textures.emissiveTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0.85,
    roughness: 0.16,
    metalness: 0.18,
    envMapIntensity: 0.9,
  });
  const deckMesh = new THREE.Mesh(deckGeo, deckMat);
  deckMesh.rotation.x = -Math.PI / 2;
  deckMesh.receiveShadow = true;
  scene.add(deckMesh);

  // Cabinet Base Box & Walnut Outer Frame
  const cabW = TABLE_W * WORLD_SCALE;
  const cabH = TABLE_H * WORLD_SCALE;
  const underBox = new THREE.Mesh(
    new THREE.BoxGeometry(cabW + 0.9, 1.3, cabH + 0.9),
    walnutMat,
  );
  underBox.position.set(0, -0.68, 0);
  scene.add(underBox);

  const sideRailGeo = new THREE.BoxGeometry(0.46, 1.05, cabH + 0.9);
  const leftRail = new THREE.Mesh(sideRailGeo, walnutMat);
  leftRail.position.set(-cabW * 0.5 - 0.22, 0.35, 0);
  leftRail.castShadow = true;
  scene.add(leftRail);

  const rightRail = new THREE.Mesh(sideRailGeo, walnutMat);
  rightRail.position.set(cabW * 0.5 + 0.22, 0.35, 0);
  rightRail.castShadow = true;
  scene.add(rightRail);

  // Inner brass mirror blades along rails
  const bladeMat = new THREE.MeshStandardMaterial({
    color: '#d9b243',
    metalness: 0.94,
    roughness: 0.14,
    envMapIntensity: 1.7,
  });
  const leftBlade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.65, cabH), bladeMat);
  leftBlade.position.set(-cabW * 0.5 + 0.02, 0.34, 0);
  scene.add(leftBlade);

  const rightBlade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.65, cabH), bladeMat);
  rightBlade.position.set(cabW * 0.5 - 0.02, 0.34, 0);
  scene.add(rightBlade);

  // Brass top trim rails & bottom Lockdown Bar
  const topTrimGeo = new THREE.BoxGeometry(0.14, 0.08, cabH + 0.9);
  for (const sx of [-cabW * 0.5 - 0.22, cabW * 0.5 + 0.22]) {
    const trim = new THREE.Mesh(topTrimGeo, brassMat);
    trim.position.set(sx, 0.90, 0);
    scene.add(trim);
  }
  const lockdownBar = new THREE.Mesh(new THREE.BoxGeometry(cabW + 0.94, 0.42, 0.48), chromeMat);
  lockdownBar.position.set(0, 0.34, cabH * 0.5 + 0.24);
  lockdownBar.castShadow = true;
  scene.add(lockdownBar);

  const backHeaderBar = new THREE.Mesh(new THREE.BoxGeometry(cabW + 0.94, 1.35, 0.55), walnutMat);
  backHeaderBar.position.set(0, 0.55, -cabH * 0.5 - 0.24);
  scene.add(backHeaderBar);

  // Illuminated 3D Observatory Backbox & Marquee
  const backbox = buildObservatoryBackbox({
    scene,
    textures,
    brassMat,
    darkBrassMat,
    walnutMat,
    chromeMat,
  });

  // Sculpted Lower Drain Apron Plates with Classic Ivory Instruction Cards
  const leftCardTex = makeApronCardTexture('ECLIPSE MULTIBALL', [
    'CLEAR A-R-C TO LIGHT LOCK',
    'LOCK 3 IN VAULT FOR 3-BALL',
    'HIT 4 PETALS: 8X WIZARD',
  ], '#FF9E1B');
  const rightCardTex = makeApronCardTexture('OBSERVATORY IV', [
    'RING BELL FOR LOCK CHARGE',
    'COMPLETE O-R-B FOR SAVER',
    'CHAIN RAMPS FOR JACKPOTS',
  ], '#2BF0DF');

  const apronCardLeft = new THREE.Mesh(
    new THREE.PlaneGeometry(2.15, 0.98),
    new THREE.MeshStandardMaterial({ map: leftCardTex, roughness: 0.28 }),
  );
  apronCardLeft.rotation.x = -Math.PI / 2;
  apronCardLeft.rotation.z = -0.43;
  apronCardLeft.position.set(-4.35, 0.08, 6.45);
  scene.add(apronCardLeft);

  const apronCardRight = new THREE.Mesh(
    new THREE.PlaneGeometry(2.15, 0.98),
    new THREE.MeshStandardMaterial({ map: rightCardTex, roughness: 0.28 }),
  );
  apronCardRight.rotation.x = -Math.PI / 2;
  apronCardRight.rotation.z = 0.43;
  apronCardRight.position.set(3.25, 0.08, 6.45);
  scene.add(apronCardRight);

  // Backlit Circular Playfield Multiplier Inserts (2X, 4X, 6X, 8X)
  const multValues = [2, 4, 6, 8];
  const multInserts = multValues.map((val, idx) => {
    const mx = 228 + idx * 48;
    const my = 528 - (idx === 1 || idx === 2 ? 12 : 0);
    const tex = makeRoundInsertTexture(`${val}X`, '#FF9E1B');
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: new THREE.Color('#FFFFFF'),
      emissiveMap: tex,
      emissiveIntensity: 0.25,
      roughness: 0.16,
    });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24), mat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(toWorldX(mx), 0.018, toWorldZ(my));
    scene.add(disc);

    const bezel = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.38, 24), brassMat);
    bezel.rotation.x = -Math.PI / 2;
    bezel.position.set(toWorldX(mx), 0.02, toWorldZ(my));
    scene.add(bezel);
    return { val, mat };
  });

  // Brass top trim along Lockdown & Header
  const lockAccent = new THREE.Mesh(new THREE.BoxGeometry(cabW + 0.88, 0.06, 0.12), brassMat);
  lockAccent.position.set(0, 0.56, cabH * 0.5 + 0.24);
  scene.add(lockAccent);

  // Build Playfield Walls (arch, shooter divider, aprons, inlanes, lane fins)
  const wallGroup = new THREE.Group();
  for (const w of layout.walls) {
    const dx = w.x2 - w.x1;
    const dz = w.y2 - w.y1;
    const len = Math.hypot(dx, dz) * WORLD_SCALE;
    if (len < 0.01) continue;
    const isApron = w.kind === 'apron';
    const isFin = w.kind === 'lane_fin';
    const thick = isApron ? 0.18 : isFin ? 0.09 : 0.12;
    const h = isApron ? 0.44 : isFin ? 0.36 : 0.42;
    const mat = isApron ? walnutMat : w.kind === 'arch' || w.kind === 'divider' ? darkBrassMat : steelMat;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(len, h, thick), mat);
    mesh.position.set(toWorldX((w.x1 + w.x2) * 0.5), h * 0.5, toWorldZ((w.y1 + w.y2) * 0.5));
    mesh.rotation.y = -Math.atan2(dz, dx);
    mesh.castShadow = true;
    wallGroup.add(mesh);

    if (isApron || w.kind === 'arch' || w.kind === 'inlane' || w.kind === 'divider') {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, thick + 0.03), brassMat);
      cap.position.set(mesh.position.x, h + 0.025, mesh.position.z);
      cap.rotation.y = mesh.rotation.y;
      wallGroup.add(cap);
    }
  }
  scene.add(wallGroup);

  // Rubber Posts
  const postMat = new THREE.MeshStandardMaterial({ color: '#1b2848', roughness: 0.4, metalness: 0.2 });
  for (const p of layout.posts) {
    const r = p.radius * WORLD_SCALE;
    const postMesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, 0.38, 16), postMat);
    postMesh.position.set(toWorldX(p.x), 0.19, toWorldZ(p.y));
    postMesh.castShadow = true;
    scene.add(postMesh);

    const capMesh = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.68, r * 0.68, 0.08, 12), brassMat);
    capMesh.position.set(toWorldX(p.x), 0.41, toWorldZ(p.y));
    scene.add(capMesh);
  }

  // Center Observatory Compass 4 Glowing Petals + Center Gem
  const petalMeshes = {};
  OBSERVATORY_PETALS.forEach((petal, idx) => {
    const ang = -Math.PI / 2 + (idx * Math.PI) / 2;
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(Math.cos(-0.24) * 0.85, Math.sin(-0.24) * 0.85);
    shape.lineTo(Math.cos(0) * 1.45, Math.sin(0) * 1.45);
    shape.lineTo(Math.cos(0.24) * 0.85, Math.sin(0.24) * 0.85);
    shape.closePath();

    const mat = new THREE.MeshStandardMaterial({
      color: petal.color,
      emissive: new THREE.Color(petal.color),
      emissiveIntensity: 0.18,
      roughness: 0.2,
      metalness: 0.15,
      transparent: true,
      opacity: 0.85,
    });
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = -ang;
    mesh.position.set(toWorldX(300) + Math.cos(ang) * 0.4, 0.015, toWorldZ(428) + Math.sin(ang) * 0.4);
    scene.add(mesh);
    petalMeshes[petal.id] = mat;
  });

  // Ball Save Diamond Insert & Kickback Insert
  const ballSaveMat = new THREE.MeshStandardMaterial({
    color: '#ff9e1b',
    emissive: new THREE.Color('#ff9e1b'),
    emissiveIntensity: 0.4,
    roughness: 0.2,
  });
  const ballSaveDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), ballSaveMat);
  ballSaveDiamond.scale.set(1, 0.16, 1.3);
  ballSaveDiamond.position.set(toWorldX(300), 0.02, toWorldZ(646));
  scene.add(ballSaveDiamond);

  const kickbackMat = new THREE.MeshStandardMaterial({
    color: '#2bf0df',
    emissive: new THREE.Color('#2bf0df'),
    emissiveIntensity: 0.4,
    roughness: 0.2,
  });
  const kickbackOrb = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.08, 20), kickbackMat);
  kickbackOrb.position.set(toWorldX(layout.kickback.x), 0.04, toWorldZ(layout.kickback.y));
  scene.add(kickbackOrb);

  // Slingshots (Triangular illuminated brass & ruby rubber bands)
  const slingMeshes = [];
  for (const s of layout.slingshots) {
    const shape = new THREE.Shape();
    shape.moveTo((s.ax - 320) * WORLD_SCALE, -(s.ay - 360) * WORLD_SCALE);
    shape.lineTo((s.bx - 320) * WORLD_SCALE, -(s.by - 360) * WORLD_SCALE);
    shape.lineTo((s.cx - 320) * WORLD_SCALE, -(s.cy - 360) * WORLD_SCALE);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.36, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02 });
    geo.rotateX(-Math.PI / 2);
    const plasticTex = makeSlingshotPlasticTexture(s.id.startsWith('left') ? 'left' : 'right');
    const mat = new THREE.MeshStandardMaterial({
      map: plasticTex,
      emissive: new THREE.Color('#ff9e1b'),
      emissiveIntensity: 0.22,
      roughness: 0.22,
      metalness: 0.25,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 0.04;
    mesh.castShadow = true;
    scene.add(mesh);

    // Kicker neon rubber face strip
    const dx = s.bx - s.ax;
    const dz = s.by - s.ay;
    const len = Math.hypot(dx, dz) * WORLD_SCALE;
    const kickerMat = new THREE.MeshStandardMaterial({
      color: '#ff2a4b',
      emissive: new THREE.Color('#ff2a4b'),
      emissiveIntensity: 0.6,
      roughness: 0.3,
    });
    const kicker = new THREE.Mesh(new THREE.BoxGeometry(len, 0.16, 0.09), kickerMat);
    kicker.position.set(toWorldX((s.ax + s.bx) * 0.5), 0.22, toWorldZ((s.ay + s.by) * 0.5));
    kicker.rotation.y = -Math.atan2(dz, dx);
    scene.add(kicker);

    for (const [px, py] of [[s.ax, s.ay], [s.bx, s.by], [s.cx, s.cy]]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.44, 14), brassMat);
      cap.position.set(toWorldX(px), 0.22, toWorldZ(py));
      scene.add(cap);
      const acorn = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), chromeMat);
      acorn.position.set(toWorldX(px), 0.46, toWorldZ(py));
      scene.add(acorn);
    }

    slingMeshes.push({ data: s, mat, kickerMat, basePos: kicker.position.clone() });
  }

  // Flippers
  const flipperMeshes = layout.flippers.map((f) => {
    const built = createFlipperMesh(f, brassMat, ivoryMat, rubberMat);
    scene.add(built.group);
    return { data: f, ...built };
  });

  // 3 Pop Bumpers (SUN, MOON, COMET) with dedicated dynamic PointLights
  const bumperMeshes = [];
  for (const b of layout.bumpers) {
    const bGroup = new THREE.Group();
    const wx = toWorldX(b.x);
    const wz = toWorldZ(b.y);
    bGroup.position.set(wx, 0, wz);
    const r = b.radius * WORLD_SCALE;

    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.05, r * 1.22, 0.16, 24), chromeMat);
    skirt.position.y = 0.08;
    bGroup.add(skirt);

    const jewelMat = new THREE.MeshStandardMaterial({
      color: b.color,
      emissive: new THREE.Color(b.color),
      emissiveIntensity: 0.75,
      roughness: 0.14,
      metalness: 0.15,
    });
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r * 0.96, 0.38, 24), jewelMat);
    dome.position.y = 0.34;
    dome.castShadow = true;
    bGroup.add(dome);

    const badgeTex = makeBadgeTexture(b.label, '', b.color);
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.92, r * 0.92, 0.07, 24),
      [brassMat, new THREE.MeshStandardMaterial({ map: badgeTex, roughness: 0.25 }), brassMat],
    );
    cap.position.y = 0.56;
    bGroup.add(cap);

    const starburstRing = new THREE.Mesh(
      new THREE.RingGeometry(r * 1.15, r * 1.56, 16),
      new THREE.MeshBasicMaterial({ color: b.color, transparent: true, opacity: 0.42 }),
    );
    starburstRing.rotation.x = -Math.PI / 2;
    starburstRing.position.y = 0.015;
    bGroup.add(starburstRing);

    const haloMat = new THREE.MeshBasicMaterial({
      color: b.color,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const haloRing = new THREE.Mesh(new THREE.RingGeometry(r * 1.1, r * 1.54, 32), haloMat);
    haloRing.rotation.x = -Math.PI / 2;
    haloRing.position.y = 0.025;
    bGroup.add(haloRing);

    const light = new THREE.PointLight(b.color, 1.8, 5.8);
    light.position.set(0, 0.85, 0);
    bGroup.add(light);

    scene.add(bGroup);
    bumperMeshes.push({ data: b, group: bGroup, jewelMat, haloMat, haloRing, light });
  }

  // O-R-B Mid-Right Brass Standup Targets
  const standupMeshes = [];
  for (const st of layout.standupTargets) {
    const dx = st.x2 - st.x1;
    const dz = st.y2 - st.y1;
    const len = Math.hypot(dx, dz) * WORLD_SCALE;
    const tex = makeBadgeTexture(st.label, '', '#FF9E1B');
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: new THREE.Color('#FF9E1B'),
      emissiveIntensity: 0.35,
      roughness: 0.22,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(len, 0.42, 0.14), mat);
    mesh.position.set(toWorldX((st.x1 + st.x2) * 0.5), 0.22, toWorldZ((st.y1 + st.y2) * 0.5));
    mesh.rotation.y = -Math.atan2(dz, dx);
    mesh.castShadow = true;
    scene.add(mesh);
    standupMeshes.push({ data: st, mesh, mat });
  }

  // Physical Captive Brass Ball + Dual Guide Rails + Starlight Bell Target
  const cap = layout.captiveBall;
  const trackDx = cap.endX - cap.startX;
  const trackDz = cap.endY - cap.startY;
  const trackLen = Math.hypot(trackDx, trackDz) * WORLD_SCALE;
  const trackAng = -Math.atan2(trackDz, trackDx);
  const trackGroup = new THREE.Group();
  trackGroup.position.set(
    toWorldX((cap.startX + cap.endX) * 0.5),
    0.18,
    toWorldZ((cap.startY + cap.endY) * 0.5),
  );
  trackGroup.rotation.y = trackAng;
  for (const offsetZ of [-0.26, 0.26]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(trackLen + 0.32, 0.12, 0.05), chromeMat);
    rail.position.z = offsetZ;
    trackGroup.add(rail);
  }
  scene.add(trackGroup);

  const bellMat = new THREE.MeshStandardMaterial({
    color: '#ffe082',
    emissive: new THREE.Color('#ff9e1b'),
    emissiveIntensity: 0.65,
    metalness: 0.9,
    roughness: 0.15,
  });
  const bellDome = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.38, 20), bellMat);
  bellDome.position.set(toWorldX(cap.endX), 0.2, toWorldZ(cap.endY));
  scene.add(bellDome);

  const captiveSphere = new THREE.Mesh(
    new THREE.SphereGeometry(cap.radius * WORLD_SCALE * 1.1, 24, 18),
    brassMat,
  );
  captiveSphere.castShadow = true;
  captiveSphere.position.set(toWorldX(cap.startX), cap.radius * WORLD_SCALE, toWorldZ(cap.startY));
  scene.add(captiveSphere);

  // A-R-C Drop Targets (physically slide down on hit)
  const dropTargetMeshes = [];
  for (const t of layout.dropTargets) {
    const dx = t.x2 - t.x1;
    const dz = t.y2 - t.y1;
    const len = Math.hypot(dx, dz) * WORLD_SCALE;
    const tex = makeBadgeTexture(t.label, '', '#2BF0DF');
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: new THREE.Color('#2BF0DF'),
      emissiveIntensity: 0.35,
      roughness: 0.22,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(len, 0.44, 0.14), mat);
    mesh.position.set(toWorldX((t.x1 + t.x2) * 0.5), 0.22, toWorldZ((t.y1 + t.y2) * 0.5));
    mesh.rotation.y = -Math.atan2(dz, dx);
    mesh.castShadow = true;
    scene.add(mesh);
    dropTargetMeshes.push({ data: t, mesh, mat });
  }

  // S-U-N Top Rollover Jewel Sensors
  const rolloverMeshes = [];
  for (const r of layout.rollovers) {
    const mat = new THREE.MeshStandardMaterial({
      color: '#2BF0DF',
      emissive: new THREE.Color('#2BF0DF'),
      emissiveIntensity: 0.2,
      roughness: 0.2,
    });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.05, 20), mat);
    disc.position.set(toWorldX(r.x), 0.025, toWorldZ(r.y));
    scene.add(disc);
    rolloverMeshes.push({ data: r, mat, disc });
  }

  // Upper-Left Comet Spinner
  const spinnerGroup = new THREE.Group();
  spinnerGroup.position.set(toWorldX(layout.spinner.cx), 0.48, toWorldZ(layout.spinner.cy));
  const spinnerArch = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.06, 0.06), steelMat);
  spinnerArch.position.y = 0.22;
  spinnerGroup.add(spinnerArch);
  for (const sx of [-0.75, 0.75]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.68, 8), steelMat);
    leg.position.set(sx, -0.14, 0);
    spinnerGroup.add(leg);
  }
  const spinnerBlade = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.42, 0.04), brassMat);
  spinnerGroup.add(spinnerBlade);
  scene.add(spinnerGroup);

  // Celestial Vault Kickout Hole
  const vaultGroup = new THREE.Group();
  vaultGroup.position.set(toWorldX(layout.vault.x), 0, toWorldZ(layout.vault.y));
  const vaultWell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 0.06, 24),
    new THREE.MeshBasicMaterial({ color: '#03050a' }),
  );
  vaultWell.position.y = 0.015;
  vaultGroup.add(vaultWell);
  const vaultRingMat = new THREE.MeshStandardMaterial({
    color: '#ff9e1b',
    emissive: new THREE.Color('#ff9e1b'),
    emissiveIntensity: 0.8,
  });
  const vaultRing = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.045, 12, 32), vaultRingMat);
  vaultRing.rotation.x = Math.PI / 2;
  vaultRing.position.y = 0.04;
  vaultGroup.add(vaultRing);
  const vaultLight = new THREE.PointLight('#ff9e1b', 1.2, 4);
  vaultLight.position.y = 0.6;
  vaultGroup.add(vaultLight);
  scene.add(vaultGroup);

  // Two 3D Elevated Wireform Ramps (Twin Steel Rails + Tinted Acrylic Bed + Brass Pillars + Chasing LEDs)
  const rampVisuals = [];
  for (const ramp of layout.ramps) {
    const centerVecs = ramp.points.map((p) => new THREE.Vector3(toWorldX(p.x), toWorldY(p.z), toWorldZ(p.y)));
    const centerCurve = new THREE.CatmullRomCurve3(centerVecs);

    const acrylicMat = new THREE.MeshPhysicalMaterial({
      color: ramp.color,
      emissive: new THREE.Color(ramp.color),
      emissiveIntensity: 0.18,
      transparent: true,
      opacity: 0.44,
      roughness: 0.14,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    const ribbon = new THREE.Mesh(createRampRibbonGeometry(centerCurve, 0.64, 52), acrylicMat);
    scene.add(ribbon);

    // Twin steel bottom guide rails + raised side wireform rails
    for (const sideOffset of [-0.31, 0.31]) {
      const railCurve = createOffsetRailCurve(ramp.points, sideOffset, 0.16);
      const railMesh = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 56, 0.036, 8, false), chromeMat);
      railMesh.castShadow = true;
      scene.add(railMesh);
    }

    // Brass support pillars bolted to playfield deck
    for (const t of [0.16, 0.36, 0.56, 0.78]) {
      const pt = centerCurve.getPointAt(t);
      if (pt.y > 0.25) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, pt.y, 10), brassMat);
        pillar.position.set(pt.x, pt.y * 0.5, pt.z);
        pillar.castShadow = true;
        scene.add(pillar);
      }
    }

    // Glowing Entrance Arch Gantry with Crisp Signboard
    const startPt = centerCurve.getPointAt(0.02);
    const startTan = centerCurve.getTangentAt(0.02);
    const gantry = new THREE.Group();
    gantry.position.set(startPt.x, 0, startPt.z);
    gantry.rotation.y = Math.atan2(startTan.x, startTan.z);

    for (const px of [-0.42, 0.42]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.92, 10), brassMat);
      post.position.set(px, 0.46, 0);
      gantry.add(post);
    }
    const signTex = makeBadgeTexture(ramp.id === 'orbital' ? 'ORBITAL' : 'ECLIPSE', 'RAMP SHOT', ramp.color);
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.75,
      roughness: 0.25,
    });
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.42, 0.08), signMat);
    signBoard.position.set(0, 0.94, 0);
    gantry.add(signBoard);
    scene.add(gantry);

    // Chasing LED chevron orbs along ramp spline
    const ledDots = [];
    for (let k = 0; k < 6; k++) {
      const dotMat = new THREE.MeshBasicMaterial({ color: ramp.color });
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), dotMat);
      const tPos = (k + 0.5) / 6;
      const p = centerCurve.getPointAt(tPos);
      dot.position.set(p.x, p.y + 0.04, p.z);
      scene.add(dot);
      ledDots.push({ mesh: dot, mat: dotMat, phaseOffset: k });
    }

    rampVisuals.push({ ramp, acrylicMat, signMat, ledDots });
  }

  // Signature Centerpiece: Elevated 3D Rotating Brass Orrery + 3 Lock Sphere Cradles
  const orreryGroup = new THREE.Group();
  orreryGroup.position.set(toWorldX(layout.orrery.x), 1.56, -7.25);

  // Brass bridge struts supporting Orrery from top header
  for (const bx of [-2.4, 2.4]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 1.7, 12), darkBrassMat);
    strut.position.set(bx, -0.68, 0.1);
    strut.rotation.z = bx < 0 ? -0.45 : 0.45;
    orreryGroup.add(strut);
  }

  const solarCoreMat = new THREE.MeshStandardMaterial({
    color: '#ffe082',
    emissive: new THREE.Color('#ff9e1b'),
    emissiveIntensity: 1.8,
    roughness: 0.15,
  });
  const solarCore = new THREE.Mesh(new THREE.SphereGeometry(0.46, 24, 18), solarCoreMat);
  orreryGroup.add(solarCore);

  const orreryLight = new THREE.PointLight('#ffae2b', 2.4, 9);
  orreryLight.position.set(0, 0.2, 0.6);
  orreryGroup.add(orreryLight);

  const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.065, 12, 48), brassMat);
  const ringMid = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.055, 12, 42), chromeMat);
  const ringInner = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.045, 10, 36), brassMat);
  orreryGroup.add(ringOuter, ringMid, ringInner);

  const gearMain = makeGearMesh(1.38, 1.08, 22, 0.09, darkBrassMat);
  gearMain.rotation.x = Math.PI / 2 - 0.3;
  orreryGroup.add(gearMain);

  // 3 Physical Vault Lock Cradles suspended along upper observatory rail
  const lockOrbMats = [];
  for (let i = 0; i < 3; i++) {
    const lx = (i - 1) * 1.15;
    const cradle = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 10, 24), brassMat);
    cradle.position.set(lx, -0.78, 0.55);
    cradle.rotation.x = Math.PI / 2 - 0.35;
    orreryGroup.add(cradle);

    const orbMat = new THREE.MeshStandardMaterial({
      color: '#1b2848',
      emissive: new THREE.Color('#ff9e1b'),
      emissiveIntensity: 0.08,
      metalness: 0.92,
      roughness: 0.12,
    });
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 16), orbMat);
    orb.position.set(lx, -0.74, 0.55);
    orreryGroup.add(orb);
    lockOrbMats.push(orbMat);
  }
  scene.add(orreryGroup);

  // Plunger Rod & Spring Coil in Shooter Lane
  const shooterX = toWorldX((PLUNGER_WALL_X + CABINET_INNER_RIGHT) * 0.5);
  const plungerGroup = new THREE.Group();
  plungerGroup.position.set(shooterX, 0.22, toWorldZ(675));
  const plungerTip = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 16), rubberMat);
  plungerTip.rotation.x = Math.PI / 2;
  plungerTip.position.z = -0.22;
  plungerGroup.add(plungerTip);

  const plungerRod = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.3, 12), chromeMat);
  plungerRod.rotation.x = Math.PI / 2;
  plungerRod.position.z = 0.45;
  plungerGroup.add(plungerRod);

  const springPts = [];
  for (let i = 0; i <= 36; i++) {
    const t = i / 36;
    const a = t * Math.PI * 10;
    springPts.push(new THREE.Vector3(Math.cos(a) * 0.15, Math.sin(a) * 0.15, -0.15 + t * 0.85));
  }
  const springCoil = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(springPts), 48, 0.025, 6, false),
    brassMat,
  );
  plungerGroup.add(springCoil);
  scene.add(plungerGroup);

  // Dynamic Pinball Mesh Pool (supports up to 4 balls for Grand Eclipse Wizard Mode!)
  const ballGeo = new THREE.SphereGeometry(BALL_RADIUS * WORLD_SCALE * 1.12, 32, 24);
  const ballMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: new THREE.Color('#305082'),
    emissiveIntensity: 0.28,
    metalness: 0.96,
    roughness: 0.05,
    envMapIntensity: 2.3,
  });
  const shadowGeo = new THREE.CircleGeometry(BALL_RADIUS * WORLD_SCALE * 1.15, 24);
  const shadowMatBase = new THREE.MeshBasicMaterial({
    color: '#000000',
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });

  const ballPool = Array.from({ length: 4 }, () => {
    const mesh = new THREE.Mesh(ballGeo, ballMat);
    mesh.castShadow = true;
    mesh.visible = false;
    scene.add(mesh);

    const shadowMat = shadowMatBase.clone();
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.012;
    shadow.visible = false;
    scene.add(shadow);

    return { mesh, shadow, shadowMat };
  });

  // Eclipse Lighting controller state
  let eclipseBlend = 0;
  const normalBg = new THREE.Color('#090E1E');
  const eclipseBg = new THREE.Color('#23092C');
  const rimNormal = new THREE.Color('#4cf2ff');
  const rimEclipse = new THREE.Color('#ff3e9d');

  return {
    sync({ layout: curLayout, balls, state, time, dt }) {
      const targetEclipse = state.multiballActive || state.wizardModeActive ? 1 : 0;
      eclipseBlend = dt <= 0 ? targetEclipse : eclipseBlend + (targetEclipse - eclipseBlend) * Math.min(1, dt * 4);
      scene.background.lerpColors(normalBg, eclipseBg, eclipseBlend);
      scene.fog.color.copy(scene.background);
      hemiLight.intensity = 1.45 - eclipseBlend * 0.45;
      keyLight.intensity = 2.85 - eclipseBlend * 0.7;
      rimLight.color.lerpColors(rimNormal, rimEclipse, eclipseBlend);
      rimLight.intensity = 1.55 + eclipseBlend * 1.6;
      warmBounce.color.setHex(eclipseBlend > 0.5 ? 0xff2a4b : 0xffaa2b);
      warmBounce.intensity = 2.0 + eclipseBlend * 1.9;
      deckMat.emissiveIntensity = 0.9 + eclipseBlend * 0.75;

      backbox.sync({ state, time });

      // Multiplier Deck Inserts
      for (const mi of multInserts) {
        mi.mat.emissiveIntensity = state.multiplier >= mi.val ? 1.55 : 0.22;
      }

      // Standup Targets & Captive Brass Ball
      for (const sm of standupMeshes) {
        const litBoost = sm.data.lit ? 1.35 : 0.35;
        sm.mat.emissiveIntensity = litBoost + (sm.data.hitFlash ?? 0) * 2.0;
      }
      const cState = curLayout.captiveBall;
      const cx = cState.startX + (cState.endX - cState.startX) * cState.progress;
      const cy = cState.startY + (cState.endY - cState.startY) * cState.progress;
      captiveSphere.position.set(toWorldX(cx), cState.radius * WORLD_SCALE, toWorldZ(cy));
      bellMat.emissiveIntensity = 0.65 + (cState.bellPulse ?? 0) * 2.5;

      // Sync Flippers + Motion Trail Fan
      for (const fm of flipperMeshes) {
        fm.group.rotation.y = -fm.data.angle;
        const speedNorm = Math.min(1, Math.abs(fm.data.angularVel) / 20);
        fm.fanMat.opacity = speedNorm * 0.34;
      }

      // Sync Pop Bumpers + PointLights
      for (const bm of bumperMeshes) {
        const p = bm.data.pulse ?? 0;
        bm.jewelMat.emissiveIntensity = 0.75 + p * 2.2;
        bm.light.intensity = 1.2 + p * 4.5 + eclipseBlend * 0.8;
        bm.haloMat.opacity = 0.25 + p * 0.65;
        const s = 1 + p * 0.16;
        bm.group.scale.set(s, 1 + p * 0.12, s);
      }

      // Sync Drop Targets
      for (const dm of dropTargetMeshes) {
        const drop = dm.data.dropAnim ?? (dm.data.up ? 0 : 1);
        dm.mesh.position.y = 0.22 - drop * 0.36;
        dm.mat.emissiveIntensity = 0.35 + (dm.data.hitFlash ?? 0) * 1.8;
      }

      // Sync Rollover Jewels
      for (const rm of rolloverMeshes) {
        const isSkill = state.skillShotTimer > 0 && rm.data.id === state.skillShotId;
        const pulse = Math.sin(time * 9) * 0.5 + 0.5;
        rm.mat.emissiveIntensity = rm.data.lit ? 1.55 : isSkill ? 0.4 + pulse * 1.1 : 0.16;
      }

      // Sync Slingshots
      for (const sm of slingMeshes) {
        const p = sm.data.pulse ?? 0;
        sm.mat.emissiveIntensity = 0.15 + p * 1.4;
        sm.kickerMat.emissiveIntensity = 0.55 + p * 2.0;
      }

      // Sync Spinner rotation
      spinnerBlade.rotation.x = curLayout.spinner.phase;

      // Sync Vault & Observatory Compass Petals
      const lockPulse = 0.6 + 0.4 * Math.sin(time * 5);
      vaultRingMat.emissiveIntensity = state.lockLit || state.multiballActive ? 1.1 + lockPulse * 1.4 : 0.45;
      vaultLight.intensity = state.lockLit || state.multiballActive ? 2.4 : 0.8;

      for (const petal of OBSERVATORY_PETALS) {
        const lit = Boolean(state.petals?.[petal.id]);
        petalMeshes[petal.id].emissiveIntensity = lit ? 1.65 : 0.16 + eclipseBlend * 0.3;
      }

      ballSaveMat.emissiveIntensity =
        state.ballSaveTimer > 0 ? (Math.sin(time * 10) > 0 ? 1.8 : 0.6) : 0.12;
      kickbackMat.emissiveIntensity = state.kickbackLit ? 1.5 : 0.12;

      // Sync Ramps & Chasing LEDs
      for (const rv of rampVisuals) {
        const jackpotGlow = state.multiballActive && state.jackpotLit ? 1.4 : 0.55;
        rv.signMat.emissiveIntensity = jackpotGlow;
        rv.acrylicMat.emissiveIntensity = 0.16 + eclipseBlend * 0.25;
        const chase = Math.floor(time * 7) % 6;
        rv.ledDots.forEach((d, idx) => {
          const active = idx === chase || (state.multiballActive && idx % 2 === chase % 2);
          d.mat.color.set(active ? '#ffffff' : rv.ramp.color);
          d.mesh.scale.setScalar(active ? 1.45 : 0.85);
        });
      }

      // Rotate 3D Brass Orrery & Lock Cradles
      ringOuter.rotation.x = 0.45 + Math.sin(time * 0.7) * 0.22;
      ringOuter.rotation.y = time * 0.55;
      ringMid.rotation.x = -0.65;
      ringMid.rotation.y = -time * 0.85;
      ringInner.rotation.z = time * 1.15;
      gearMain.rotation.z = time * 0.42;
      solarCoreMat.emissiveIntensity = 1.6 + eclipseBlend * 1.4 + Math.sin(time * 4) * 0.25;
      orreryLight.color.setHex(eclipseBlend > 0.5 ? 0xff4565 : 0xffae2b);

      lockOrbMats.forEach((mat, i) => {
        const locked = i < state.vaultLocks || state.multiballActive;
        mat.color.setHex(locked ? 0xf5f8ff : 0x1b2848);
        mat.emissiveIntensity = locked ? 1.1 : 0.08;
      });

      // Plunger compression
      plungerGroup.position.z = toWorldZ(675 + (state.plungerCharge ?? 0) * 26);

      // Sync Balls & Dynamic Height Shadows
      ballPool.forEach((bp, i) => {
        const b = balls[i];
        if (!b) {
          bp.mesh.visible = false;
          bp.shadow.visible = false;
          return;
        }
        bp.mesh.visible = true;
        const wx = toWorldX(b.x);
        const wz = toWorldZ(b.y);
        const wy = toWorldY(b.z ?? 0) + BALL_RADIUS * WORLD_SCALE;
        bp.mesh.position.set(wx, wy, wz);
        bp.mesh.rotation.x += b.vy * dt * 0.04;
        bp.mesh.rotation.z -= b.vx * dt * 0.04;

        bp.shadow.visible = !b.capturedByVault;
        const hRatio = Math.min(1, (b.z ?? 0) / 70);
        bp.shadow.position.set(wx + hRatio * 0.14, 0.015, wz + hRatio * 0.14);
        bp.shadowMat.opacity = 0.52 - hRatio * 0.26;
        bp.shadow.scale.setScalar(1 + hRatio * 0.32);
      });
    },
  };
}
