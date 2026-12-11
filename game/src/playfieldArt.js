import * as THREE from '../vendor/three.module.min.js';
import { PALETTE, TABLE_H, TABLE_W } from './config.js';

function mkCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function toTex(c) {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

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

  // Illuminated Arcade Backglass Art (1024x300 matches 13.1x3.85 3.4:1 plane aspect)
  const bgGlassCanvas = document.createElement('canvas');
  bgGlassCanvas.width = 1024;
  bgGlassCanvas.height = 300;
  const gx = bgGlassCanvas.getContext('2d');
  const gbg = gx.createRadialGradient(512, 150, 24, 512, 150, 520);
  gbg.addColorStop(0, '#462578');
  gbg.addColorStop(0.45, '#1B2E68');
  gbg.addColorStop(1, '#091024');
  gx.fillStyle = gbg;
  gx.fillRect(0, 0, 1024, 300);

  // Center astrolabe rays & exact-aspect circular rings
  gx.save();
  gx.translate(512, 150);
  for (let i = 0; i < 24; i++) {
    const a = (Math.PI * 2 * i) / 24;
    gx.strokeStyle = i % 2 === 0 ? 'rgba(255, 210, 100, 0.22)' : 'rgba(43, 240, 223, 0.14)';
    gx.lineWidth = 3;
    gx.beginPath();
    gx.moveTo(0, 0);
    gx.lineTo(Math.cos(a) * 460, Math.sin(a) * 145);
    gx.stroke();
  }
  for (const rr of [126, 94, 58]) {
    gx.strokeStyle = 'rgba(255, 224, 130, 0.56)';
    gx.lineWidth = rr === 126 ? 3.5 : 2;
    gx.beginPath();
    gx.arc(0, 0, rr, 0, Math.PI * 2);
    gx.stroke();
  }
  gx.restore();

  // Flanking Solar (left) & Lunar (right) medallions for crisp thumbnail balance
  const drawMedallion = (mx, my, r, accent, isSun) => {
    gx.save();
    gx.translate(mx, my);
    const mg = gx.createRadialGradient(0, 0, 8, 0, 0, r * 1.15);
    mg.addColorStop(0, accent);
    mg.addColorStop(0.55, 'rgba(217, 178, 67, 0.22)');
    mg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    gx.fillStyle = mg;
    gx.beginPath();
    gx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
    gx.fill();
    gx.strokeStyle = '#FFE082';
    gx.lineWidth = 3;
    gx.beginPath();
    gx.arc(0, 0, r, 0, Math.PI * 2);
    gx.stroke();
    gx.beginPath();
    gx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    gx.stroke();
    if (isSun) {
      for (let i = 0; i < 12; i++) {
        const a = (Math.PI * 2 * i) / 12;
        gx.strokeStyle = '#FF9E1B';
        gx.lineWidth = 4;
        gx.beginPath();
        gx.moveTo(Math.cos(a) * (r * 0.45), Math.sin(a) * (r * 0.45));
        gx.lineTo(Math.cos(a) * (r * 0.88), Math.sin(a) * (r * 0.88));
        gx.stroke();
      }
      gx.fillStyle = '#FFE082';
      gx.beginPath();
      gx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
      gx.fill();
    } else {
      gx.fillStyle = '#2BF0DF';
      gx.beginPath();
      gx.arc(0, 0, r * 0.46, 0, Math.PI * 2);
      gx.fill();
      gx.fillStyle = '#142352';
      gx.beginPath();
      gx.arc(r * 0.22, -r * 0.08, r * 0.38, 0, Math.PI * 2);
      gx.fill();
    }
    gx.restore();
  };
  drawMedallion(154, 150, 68, 'rgba(255, 158, 27, 0.55)', true);
  drawMedallion(870, 150, 68, 'rgba(43, 240, 223, 0.50)', false);

  // Upper-framed title & subtitle so 3D Orrery never occludes text
  gx.textAlign = 'center';
  gx.fillStyle = '#FFE694';
  gx.shadowColor = '#FF9E1B';
  gx.shadowBlur = 22;
  gx.font = '900 88px Georgia, serif';
  gx.fillText('ASTRAEA', 512, 118);
  gx.shadowColor = '#2BF0DF';
  gx.shadowBlur = 14;
  gx.fillStyle = '#38F6E8';
  gx.font = '800 25px system-ui, sans-serif';
  gx.fillText('GRAND ORRERY CLOCKWORK PINBALL', 512, 162);
  gx.shadowBlur = 0;

  gx.strokeStyle = '#D9B243';
  gx.lineWidth = 8;
  gx.strokeRect(10, 10, 1004, 280);
  gx.strokeStyle = 'rgba(255, 224, 130, 0.45)';
  gx.lineWidth = 2;
  gx.strokeRect(22, 22, 980, 256);

  const backglassTex = new THREE.CanvasTexture(bgGlassCanvas);
  backglassTex.colorSpace = THREE.SRGBColorSpace;

  return { albedoTex, emissiveTex, woodTex, envTex, backglassTex };
}

export function makeBadgeTexture(title, subtitle, accent = '#2BF0DF') {
  const [c, ctx] = mkCanvas(256, 96);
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
  return toTex(c);
}

export function makeRoundInsertTexture(label, accent = '#FF9E1B') {
  const [c, ctx] = mkCanvas(128, 128);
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
  return toTex(c);
}

export function makeBumperCapTexture(label, accent = '#FF9E1B') {
  const [c, ctx] = mkCanvas(256, 256);
  ctx.fillStyle = '#09142B';
  ctx.fillRect(0, 0, 256, 256);
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 122);
  g.addColorStop(0, '#FFF8DC');
  g.addColorStop(0.38, accent);
  g.addColorStop(0.84, '#13244D');
  g.addColorStop(1, '#081022');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFE082';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(128, 128, 114, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 248, 220, 0.55)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * 2 * i) / 12;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 76, 128 + Math.sin(a) * 76);
    ctx.lineTo(128 + Math.cos(a) * 106, 128 + Math.sin(a) * 106);
    ctx.stroke();
  }
  ctx.fillStyle = '#071126';
  ctx.beginPath();
  ctx.arc(128, 128, 72, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = '#FFF9E6';
  ctx.font = label.length > 4 ? '900 32px system-ui, sans-serif' : '900 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 130);
  return toTex(c);
}

export function makeSlingshotPlasticTexture(side = 'left') {
  const [c, ctx] = mkCanvas(256, 256);
  const isLeft = side === 'left';
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#102554');
  grad.addColorStop(0.55, '#2A184D');
  grad.addColorStop(1, '#581434');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(255, 224, 130, 0.28)';
  ctx.lineWidth = 10;
  for (let i = -256; i < 512; i += 34) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();
  }
  const cx = isLeft ? 92 : 164;
  const cy = 152;
  ctx.strokeStyle = '#FFE082';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(cx, cy, 56, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#2BF0DF';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#FF9E1B';
  ctx.beginPath();
  ctx.arc(cx, cy, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFF5D0';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(isLeft ? 56 : 200, 62);
  ctx.lineTo(isLeft ? 186 : 70, 178);
  ctx.stroke();
  return toTex(c);
}

export function makeApronCardTexture(title, lines, accent = '#FF9E1B') {
  const [c, ctx] = mkCanvas(256, 160);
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
  lines.forEach((line, idx) => ctx.fillText(line, 128, 68 + idx * 24));
  return toTex(c);
}
