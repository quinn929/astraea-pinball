import * as THREE from '../vendor/three.module.min.js';
import { PALETTE, TABLE_H, TABLE_W } from './config.js';

function drawStarCompass(ctx, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);

  // Outer brass rings & graduation ticks
  for (const ringR of [r, r * 0.82, r * 0.52]) {
    ctx.strokeStyle = 'rgba(217, 178, 67, 0.36)';
    ctx.lineWidth = ringR === r ? 2.6 : 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (let i = 0; i < 72; i++) {
    const a = (Math.PI * 2 * i) / 72;
    const major = i % 6 === 0;
    const r0 = major ? r * 0.84 : r * 0.92;
    ctx.strokeStyle = major ? 'rgba(255, 224, 130, 0.5)' : 'rgba(217, 178, 67, 0.24)';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
  }

  // 8-point observatory compass rose
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * i) / 4;
    const len = i % 2 === 0 ? r * 0.48 : r * 0.30;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(217, 178, 67, 0.28)' : 'rgba(43, 240, 223, 0.16)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a - 0.14) * len * 0.32, Math.sin(a - 0.14) * len * 0.32);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.lineTo(Math.cos(a + 0.14) * len * 0.32, Math.sin(a + 0.14) * len * 0.32);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 224, 130, 0.48)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();
}

function drawChevrons(ctx, points, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const pt of points) {
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.ang);
    ctx.beginPath();
    ctx.moveTo(-10, 7);
    ctx.lineTo(0, -6);
    ctx.lineTo(10, 7);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Generates high-resolution procedural PBR maps (albedo, emissive, roughness),
 * walnut woodgrain, and an observatory studio environment map for realistic
 * chrome ball & brass gear reflections with zero network assets.
 */
export function buildPlayfieldTextures() {
  const W = 1024;
  const H = 1152;
  const sx = W / TABLE_W;
  const sy = H / TABLE_H;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = W;
  albedoCanvas.height = H;
  const ctx = albedoCanvas.getContext('2d');
  ctx.scale(sx, sy);

  // Lacquered midnight Prussian-indigo base
  const bgGrad = ctx.createRadialGradient(300, 380, 40, 310, 360, 540);
  bgGrad.addColorStop(0, '#183264');
  bgGrad.addColorStop(0.55, '#0C1A3A');
  bgGrad.addColorStop(1, '#050B1C');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, TABLE_W, TABLE_H);

  // Subtle woodgrain clearcoat shimmer
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.02)';
  ctx.lineWidth = 1.2;
  for (let x = 14; x < TABLE_W; x += 11) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + 8, 220, x - 8, 480, x, TABLE_H);
    ctx.stroke();
  }

  // Constellation threads & glowing stars
  const stars = [
    [135, 118], [182, 86], [420, 92], [472, 134], [220, 344],
    [390, 355], [442, 420], [160, 442], [235, 512], [372, 515],
  ];
  ctx.strokeStyle = 'rgba(130, 195, 255, 0.16)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let i = 0; i < stars.length - 1; i += 2) {
    ctx.moveTo(stars[i][0], stars[i][1]);
    ctx.lineTo(stars[i + 1][0], stars[i + 1][1]);
  }
  ctx.stroke();

  for (const [x, y] of stars) {
    ctx.fillStyle = 'rgba(255, 232, 170, 0.55)';
    ctx.beginPath();
    ctx.arc(x, y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Center Observatory Compass & Astrolabe
  drawStarCompass(ctx, 300, 428, 136);

  // Orbital & Eclipse ramp entrance painted arrows
  drawChevrons(
    ctx,
    [
      { x: 170, y: 266, ang: -0.25 },
      { x: 162, y: 242, ang: -0.22 },
      { x: 430, y: 274, ang: 0.28 },
      { x: 438, y: 248, ang: 0.25 },
      { x: 204, y: 356, ang: -0.45 },
    ],
    'rgba(43, 240, 223, 0.65)',
  );

  // Shooter lane chevron track
  ctx.fillStyle = 'rgba(217, 178, 67, 0.24)';
  for (let y = 210; y < 605; y += 34) {
    ctx.fillRect(581, y, 22, 2.5);
  }

  // Clean non-overlapping inlaid deck callouts
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(43, 240, 223, 0.9)';
  ctx.font = '800 10.5px system-ui, sans-serif';
  ctx.fillText('ORBITAL', 150, 270);
  ctx.fillStyle = 'rgba(255, 158, 27, 0.9)';
  ctx.fillText('ECLIPSE', 432, 292);
  ctx.fillStyle = 'rgba(255, 224, 130, 0.92)';
  ctx.fillText('VAULT', 182, 344);
  ctx.fillText('A • R • C', 114, 340);

  // Bottom engraved brass title inlay cleanly positioned between flippers
  ctx.fillStyle = 'rgba(217, 178, 67, 0.72)';
  ctx.font = '700 12px Georgia, serif';
  ctx.fillText('OBSERVATORY NO. IV', 300, 560);

  const albedoTex = new THREE.CanvasTexture(albedoCanvas);
  albedoTex.colorSpace = THREE.SRGBColorSpace;
  albedoTex.anisotropy = 8;

  // Emissive map for subtle ambient astrolabe lines & inserts
  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = W;
  emissiveCanvas.height = H;
  const ectx = emissiveCanvas.getContext('2d');
  ectx.scale(sx, sy);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, TABLE_W, TABLE_H);

  drawChevrons(
    ectx,
    [
      { x: 170, y: 266, ang: -0.25 },
      { x: 162, y: 242, ang: -0.22 },
      { x: 430, y: 274, ang: 0.28 },
      { x: 438, y: 248, ang: 0.25 },
    ],
    'rgba(43, 240, 223, 0.75)',
  );
  ectx.strokeStyle = 'rgba(217, 178, 67, 0.26)';
  ectx.lineWidth = 2;
  ectx.beginPath();
  ectx.arc(300, 428, 136, 0, Math.PI * 2);
  ectx.stroke();

  const emissiveTex = new THREE.CanvasTexture(emissiveCanvas);
  emissiveTex.colorSpace = THREE.SRGBColorSpace;

  // Walnut cabinet wood texture
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 512;
  woodCanvas.height = 512;
  const wctx = woodCanvas.getContext('2d');
  const wgrad = wctx.createLinearGradient(0, 0, 512, 0);
  wgrad.addColorStop(0, '#2A120A');
  wgrad.addColorStop(0.5, '#421E11');
  wgrad.addColorStop(1, '#261009');
  wctx.fillStyle = wgrad;
  wctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) {
    wctx.strokeStyle = i % 2 === 0 ? 'rgba(20, 8, 4, 0.42)' : 'rgba(110, 58, 28, 0.18)';
    wctx.lineWidth = 1.5 + (i % 3);
    const x = (i / 90) * 512;
    wctx.beginPath();
    wctx.moveTo(x, 0);
    wctx.bezierCurveTo(x + 18, 160, x - 16, 350, x, 512);
    wctx.stroke();
  }
  const woodTex = new THREE.CanvasTexture(woodCanvas);
  woodTex.colorSpace = THREE.SRGBColorSpace;
  woodTex.wrapS = THREE.RepeatWrapping;
  woodTex.wrapT = THREE.RepeatWrapping;

  // Equirectangular Observatory Studio Reflection Map for chrome balls & brass gears
  const envCanvas = document.createElement('canvas');
  envCanvas.width = 512;
  envCanvas.height = 256;
  const envCtx = envCanvas.getContext('2d');
  const skyGrad = envCtx.createLinearGradient(0, 0, 0, 256);
  skyGrad.addColorStop(0, '#1B3A75');
  skyGrad.addColorStop(0.45, '#0F1B3D');
  skyGrad.addColorStop(0.65, '#3E2212');
  skyGrad.addColorStop(1, '#060914');
  envCtx.fillStyle = skyGrad;
  envCtx.fillRect(0, 0, 512, 256);

  // Studio softbox highlights so chrome steel pinballs gleam intensely
  const softboxes = [
    { x: 110, y: 36, w: 120, h: 48, col: 'rgba(255, 252, 236, 1.0)' },
    { x: 290, y: 32, w: 130, h: 46, col: 'rgba(165, 250, 255, 0.98)' },
    { x: 200, y: 102, w: 110, h: 36, col: 'rgba(255, 205, 120, 0.95)' },
    { x: 32, y: 84, w: 72, h: 58, col: 'rgba(255, 232, 170, 0.85)' },
    { x: 400, y: 112, w: 88, h: 44, col: 'rgba(180, 230, 255, 0.85)' },
  ];
  for (const box of softboxes) {
    envCtx.fillStyle = box.col;
    envCtx.fillRect(box.x, box.y, box.w, box.h);
  }
  const envTex = new THREE.CanvasTexture(envCanvas);
  envTex.colorSpace = THREE.SRGBColorSpace;
  envTex.mapping = THREE.EquirectangularReflectionMapping;

  return { albedoTex, emissiveTex, woodTex, envTex };
}

/**
 * Generates crisp metallic nameplate sign textures for 3D ramp arches & caps.
 */
export function makeBadgeTexture(title, subtitle, accent = '#2BF0DF') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#081126';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, 248, 88);

  ctx.fillStyle = PALETTE.ivory;
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 128, subtitle ? 36 : 48);

  if (subtitle) {
    ctx.fillStyle = accent;
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText(subtitle, 128, 66);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
