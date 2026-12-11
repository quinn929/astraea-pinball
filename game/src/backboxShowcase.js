import * as THREE from '../vendor/three.module.min.js';
import { TABLE_H, TABLE_W, WORLD_SCALE } from './config.js';

/**
 * Builds the 3D Illuminated Observatory Backbox, marquee chase lights,
 * and warm arcade atelier surface surrounding the pinball cabinet.
 */
export function buildObservatoryBackbox({ scene, textures, brassMat, darkBrassMat, walnutMat, chromeMat }) {
  const cabW = TABLE_W * WORLD_SCALE;
  const cabH = TABLE_H * WORLD_SCALE;

  // Warm illuminated arcade floor beneath the machine (eliminates stark void)
  const floorTexCanvas = document.createElement('canvas');
  floorTexCanvas.width = 512;
  floorTexCanvas.height = 512;
  const fctx = floorTexCanvas.getContext('2d');
  const fgrad = fctx.createRadialGradient(256, 256, 20, 256, 256, 256);
  fgrad.addColorStop(0, '#2B2046');
  fgrad.addColorStop(0.55, '#171530');
  fgrad.addColorStop(1, '#090D1C');
  fctx.fillStyle = fgrad;
  fctx.fillRect(0, 0, 512, 512);
  const floorTex = new THREE.CanvasTexture(floorTexCanvas);
  floorTex.colorSpace = THREE.SRGBColorSpace;

  const floorMat = new THREE.MeshBasicMaterial({ map: floorTex, color: new THREE.Color('#ffffff') });
  const atelierFloor = new THREE.Mesh(new THREE.PlaneGeometry(46, 46), floorMat);
  atelierFloor.rotation.x = -Math.PI / 2;
  atelierFloor.position.set(0, -1.6, 0);
  scene.add(atelierFloor);

  // Backbox Shell & Backglass Art (compact height so entire crown frames cleanly!)
  const backboxGroup = new THREE.Group();
  backboxGroup.position.set(0, 3.05, -cabH * 0.5 - 0.58);

  const headShell = new THREE.Mesh(
    new THREE.BoxGeometry(cabW + 1.2, 4.6, 1.1),
    walnutMat,
  );
  backboxGroup.add(headShell);

  // Illuminated Backglass Art Plane
  const backglassMat = new THREE.MeshStandardMaterial({
    map: textures.backglassTex,
    emissiveMap: textures.backglassTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0.92,
    roughness: 0.14,
    metalness: 0.1,
  });
  const backglassMesh = new THREE.Mesh(new THREE.PlaneGeometry(cabW + 0.3, 3.85), backglassMat);
  backglassMesh.position.z = 0.56;
  backboxGroup.add(backglassMesh);

  // Brass Frame & Crown Molding
  const topCrown = new THREE.Mesh(new THREE.BoxGeometry(cabW + 1.45, 0.24, 1.3), brassMat);
  topCrown.position.y = 2.34;
  backboxGroup.add(topCrown);

  const bottomTrim = new THREE.Mesh(new THREE.BoxGeometry(cabW + 1.35, 0.2, 1.2), darkBrassMat);
  bottomTrim.position.y = -2.28;
  backboxGroup.add(bottomTrim);

  for (const sx of [-(cabW + 0.72) * 0.5, (cabW + 0.72) * 0.5]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 4.6, 12), chromeMat);
    col.position.set(sx, 0, 0.56);
    backboxGroup.add(col);
  }

  // Animated Marquee Bulbs across Top Crown
  const bulbs = [];
  for (let i = 0; i < 9; i++) {
    const bx = ((i - 4) / 4) * (cabW * 0.45);
    const mat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? '#FFE082' : '#2BF0DF' });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), mat);
    bulb.position.set(bx, 2.08, 0.62);
    backboxGroup.add(bulb);
    bulbs.push({ mesh: bulb, mat, idx: i });
  }

  scene.add(backboxGroup);

  return {
    sync({ state, time }) {
      const chase = Math.floor(time * (state.multiballActive ? 10 : 4.5));
      const fever = state.multiballActive || state.wizardModeActive;
      backglassMat.emissiveIntensity = fever ? 1.32 : 0.96;
      backglassMat.emissive.set(fever ? '#ff9eb8' : '#ffffff');
      floorMat.color.set(fever ? '#ff5c93' : '#ffffff');
      for (const b of bulbs) {
        const lit = (b.idx + chase) % 3 === 0;
        b.mat.color.set(
          state.wizardModeActive
            ? lit
              ? '#FF2A4B'
              : '#FFE082'
            : lit
              ? '#FFFFFF'
              : b.idx % 2 === 0
                ? '#FF9E1B'
                : '#2BF0DF',
        );
        b.mesh.scale.setScalar(lit ? 1.35 : 0.85);
      }
    },
  };
}
