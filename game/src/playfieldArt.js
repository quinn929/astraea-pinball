import * as THREE from '../vendor/three.module.min.js';
import { PALETTE, TABLE_H, TABLE_W } from './config.js';

function drawStarCompass(ctx, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);

  // Backlit sapphire halo behind center astrolabe
  const halo = ctx.createRadialGradient(0, 0, 8, 0, 0, r * 1.15);
  halo.addColorStop(0, 'rgba(56, 160, 255, 0.28)');
  halo.addColorStop(0.55, 'rgba(217, 178, 67, 0.14)');
  halo.addColorStop(1, 'rgba(10, 24, 54, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
  ctx.fill();

  for (const ringR of [r, r * 0.84, r * 0.56]) {
    ctx.strokeStyle = ringR === r ? 'rgba(255, 224, 130, 0.58)' : 'rgba(217, 178, 67, 0.36)';
    ctx.lineWidth = ringR === r ? 3 : 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (let i = 0; i < 72; i++) {
    const a = (Math.PI * 2 * i) / 72;
    const major = i % 6 === 0;
    const r0 = major ? r * 0.84 : r * 0.92;
    ctx.strokeStyle = major ? 'rgba(255, 224, 130, 0.72)' : 'rgba(217, 178, 67, 0.30)';
    ctx.lineWidth = major ? 2.4 : 1.1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
  }

  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * i) / 4;
    const len = i % 2 === 0 ? r * 0.52 : r * 0.34;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 210, 100, 0.36)' : 'rgba(43, 240, 223, 0.24)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a - 0.14) * len * 0.34, Math.sin(a - 0.14) * len * 0.34);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.lineTo(Math.cos(a + 0.14) * len * 0.34, Math.sin(a + 0.14) * len * 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 232, 160, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.restore();
}

function drawChevrons(ctx, points, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const pt of points) {
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.ang);
    ctx.beginPath();
    ctx.moveTo(-11, 8);
    ctx.lineTo(0, -6);
    ctx.lineTo(11, 8);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Generates luminous 1024x1152 playfield PBR maps, painted slingshot plastics,
 * bottom instruction apron cards, illuminated arcade backglass art, and chrome envMap.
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

  // Rich sunlit-sapphire & midnight-cobalt hardwood base (much higher contrast in thumbnails)
  const bgGrad = ctx.createRadialGradient(300, 380, 32, 310, 360, 520);
  bgGrad.addColorStop(0, '#204A8C');
  bgGrad.addColorStop(0.52, '#112A58');
  bgGrad.addColorStop(1, '#07122B');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, TABLE_W, TABLE_H);

  // Subtle brass filigree corner scrollwork & hardwood gloss lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
  ctx.lineWidth = 1.4;
  for (let x = 14; x < TABLE_W; x += 11) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + 8, 220, x - 8, 480, x, TABLE_H);
    ctx.stroke();
  }

  // Upper arch nebula ribbon behind bumpers
  const upperGlow = ctx.createRadialGradient(300, 175, 16, 300, 195, 195);
  upperGlow.addColorStop(0, 'rgba(255, 195, 90, 0.22)');
  upperGlow.addColorStop(0.6, 'rgba(43, 240, 223, 0.12)');
  upperGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = upperGlow;
  ctx.fillRect(40, 28, 520, 290);

  // Constellations & star medallions
  const stars = [
    [135, 118], [182, 86], [420, 92], [472, 134], [218, 344],
    [390, 355], [448, 424], [160, 442], [235, 512], [372, 515],
  ];
  ctx.strokeStyle = 'rgba(155, 215, 255, 0.25)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  for (let i = 0; i < stars.length - 1; i += 2) {
    ctx.moveTo(stars[i][0], stars[i][1]);
    ctx.lineTo(stars[i + 1][0], stars[i + 1][1]);
  }
  ctx.stroke();
  for (const [x, y] of stars) {
    ctx.fillStyle = 'rgba(255, 236, 175, 0.72)';
    ctx.beginPath();
    ctx.arc(x, y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawStarCompass(ctx, 300, 428, 136);

  drawChevrons(
    ctx,
    [
      { x: 164, y: 256, ang: -0.25 },
      { x: 440, y: 258, ang: 0.26 },
      { x: 204, y: 356, ang: -0.45 },
      { x: 378, y: 372, ang: 0.56 },
    ],
    'rgba(43, 240, 223, 0.85)',
  );

  ctx.fillStyle = 'rgba(217, 178, 67, 0.28)';
  for (let y = 210; y < 605; y += 34) {
    ctx.fillRect(581, y, 22, 2.5);
  }

  // Clean inlaid labels (zero overlap with chevrons or captive bell dome)
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(43, 240, 223, 0.96)';
  ctx.font = '800 10.5px system-ui, sans-serif';
  ctx.fillText('ORBITAL', 150, 282);
  ctx.fillStyle = 'rgba(255, 170, 50, 0.96)';
  ctx.fillText('ECLIPSE', 466, 252);
  ctx.fillStyle = 'rgba(255, 224, 130, 0.95)';
  ctx.fillText('VAULT', 182, 344);
  ctx.fillText('A • R • C', 114, 340);
  ctx.fillText('BELL', 368, 392);
  ctx.fillText('O • R • B', 480, 426);

  ctx.fillStyle = 'rgba(255, 224, 130, 0.85)';
  ctx.font = '700 12px Georgia, serif';
  ctx.fillText('OBSERVATORY NO. IV', 300, 566);

  const albedoTex = new THREE.CanvasTexture(albedoCanvas);
  albedoTex.colorSpace = THREE.SRGBColorSpace;
  albedoTex.anisotropy = 8;

  // Emissive map for luminous backlit inlays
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
      { x: 378, y: 374, ang: 0.56 },
    ],
    'rgba(43, 240, 223, 0.92)',
  );
  ectx.strokeStyle = 'rgba(255, 210, 100, 0.42)';
  ectx.lineWidth = 2.4;
  ectx.beginPath();
  ectx.arc(300, 428, 136, 0, Math.PI * 2);
  ectx.stroke();

  const emissiveTex = new THREE.CanvasTexture(emissiveCanvas);
  emissiveTex.colorSpace = THREE.SRGBColorSpace;

  // Rich Mahogany Walnut Wood Texture
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 512;
  woodCanvas.height = 512;
  const wctx = woodCanvas.getContext('2d');
  const wgrad = wctx.createLinearGradient(0, 0, 512, 0);
  wgrad.addColorStop(0, '#36160B');
  wgrad.addColorStop(0.5, '#592716');
  wgrad.addColorStop(1, '#301309');
  wctx.fillStyle = wgrad;
  wctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) {
    wctx.strokeStyle = i % 2 === 0 ? 'rgba(20, 8, 4, 0.42)' : 'rgba(145, 78, 38, 0.22)';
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

  // Bright Studio + Observatory Reflection Map for mirror-chrome steel balls & brass rails
  const envCanvas = document.createElement('canvas');
  envCanvas.width = 512;
  envCanvas.height = 256;
  const envCtx = envCanvas.getContext('2d');
  const skyGrad = envCtx.createLinearGradient(0, 0, 0, 256);
  skyGrad.addColorStop(0, '#2E5EA8');
  skyGrad.addColorStop(0.45, '#192F64');
  skyGrad.addColorStop(0.65, '#4E2B14');
  skyGrad.addColorStop(1, '#090F20');
  envCtx.fillStyle = skyGrad;
  envCtx.fillRect(0, 0, 512, 256);

  const softboxes = [
    { x: 96, y: 28, w: 136, h: 52, col: 'rgba(255, 252, 236, 1.0)' },
    { x: 280, y: 26, w: 144, h: 50, col: 'rgba(175, 252, 255, 1.0)' },
    { x: 196, y: 98, w: 118, h: 38, col: 'rgba(255, 210, 125, 0.96)' },
    { x: 26, y: 80, w: 78, h: 62, col: 'rgba(255, 234, 175, 0.88)' },
    { x: 400, y: 108, w: 94, h: 48, col: 'rgba(190, 235, 255, 0.90)' },
  ];
  for (const box of softboxes) {
    envCtx.fillStyle = box.col;
    envCtx.fillRect(box.x, box.y, box.w, box.h);
  }
  const envTex = new THREE.CanvasTexture(envCanvas);
  envTex.colorSpace = THREE.SRGBColorSpace;
  envTex.mapping = THREE.EquirectangularReflectionMapping;

  // Illuminated Arcade Backglass Art (1024x512)
  const bgGlassCanvas = document.createElement('canvas');
  bgGlassCanvas.width = 1024;
  bgGlassCanvas.height = 512;
  const gx = bgGlassCanvas.getContext('2d');
  const gbg = gx.createRadialGradient(512, 260, 40, 512, 250, 520);
  gbg.addColorStop(0, '#3C2368');
  gbg.addColorStop(0.45, '#1B2D64');
  gbg.addColorStop(1, '#0B1228');
  gx.fillStyle = gbg;
  gx.fillRect(0, 0, 1024, 512);

  // Brass astrolabe backglass arcs & luminous rays
  gx.save();
  gx.translate(512, 268);
  for (let i = 0; i < 24; i++) {
    const a = (Math.PI * 2 * i) / 24;
    gx.strokeStyle = i % 2 === 0 ? 'rgba(255, 210, 100, 0.20)' : 'rgba(43, 240, 223, 0.14)';
    gx.lineWidth = 4;
    gx.beginPath();
    gx.moveTo(0, 0);
    gx.lineTo(Math.cos(a) * 440, Math.sin(a) * 260);
    gx.stroke();
  }
  for (const rr of [210, 155, 96]) {
    gx.strokeStyle = 'rgba(255, 224, 130, 0.55)';
    gx.lineWidth = 4;
    gx.beginPath();
    gx.arc(0, 0, rr, 0, Math.PI * 2);
    gx.stroke();
  }
  gx.restore();

  gx.textAlign = 'center';
  gx.fillStyle = '#FFE082';
  gx.shadowColor = '#FF9E1B';
  gx.shadowBlur = 24;
  gx.font = '900 92px Georgia, serif';
  gx.fillText('ASTRAEA', 512, 218);
  gx.shadowColor = '#2BF0DF';
  gx.shadowBlur = 16;
  gx.fillStyle = '#2BF0DF';
  gx.font = '800 30px system-ui, sans-serif';
  gx.fillText('GRAND ORRERY CLOCKWORK PINBALL', 512, 286);
  gx.shadowBlur = 0;
  gx.fillStyle = '#FFE8B8';
  gx.font = '700 20px ui-monospace, monospace';
  gx.fillText('480HZ PHYSICS • CHRONO CAPTIVE BALL • 4-BALL GRAND ECLIPSE', 512, 344);

  gx.strokeStyle = '#D9B243';
  gx.lineWidth = 10;
  gx.strokeRect(12, 12, 1000, 488);

  const backglassTex = new THREE.CanvasTexture(bgGlassCanvas);
  backglassTex.colorSpace = THREE.SRGBColorSpace;

  return { albedoTex, emissiveTex, woodTex, envTex, backglassTex };
}

export function makeBadgeTexture(title, subtitle, accent = '#2BF0DF') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#0B1633';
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

export function makeRoundInsertTexture(label, accent = '#FF9E1B') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#09142B';
  ctx.fillRect(0, 0, 128, 128);
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 56);
  g.addColorStop(0, accent);
  g.addColorStop(0.75, '#1D3368');
  g.addColorStop(1, '#09142B');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 64, 66);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeSlingshotPlasticTexture(side = 'left') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#142958');
  grad.addColorStop(1, '#261438');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#FFE082';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(side === 'left' ? 76 : 180, 165, 58, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#2BF0DF';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(side === 'left' ? 76 : 180, 165, 36, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeApronCardTexture(title, lines, accent = '#FF9E1B') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#F7EFE0';
  ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = '#26150A';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 246, 150);

  ctx.fillStyle = accent;
  ctx.fillRect(12, 12, 232, 32);
  ctx.fillStyle = '#120A04';
  ctx.font = '900 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 128, 34);

  ctx.fillStyle = '#1B2542';
  ctx.font = '700 13px system-ui, sans-serif';
  lines.forEach((line, idx) => {
    ctx.fillText(line, 128, 68 + idx * 24);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
