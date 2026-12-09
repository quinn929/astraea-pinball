import { CABINET_INNER_RIGHT, PALETTE, PLAYFIELD_LEFT, PLUNGER_WALL_X, TABLE_H, TABLE_W } from './config.js';

function drawBrassRivet(ctx, x, y, r = 3.5) {
  const grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  grad.addColorStop(0, '#FFF1B8');
  grad.addColorStop(0.55, PALETTE.brass);
  grad.addColorStop(1, '#4A350B');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawStar(ctx, x, y, outerR, innerR, points = 4) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = (Math.PI * i) / points - Math.PI / 2;
    const px = x + Math.cos(ang) * r;
    const py = y + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/**
 * Pre-renders the Art Deco Celestial Observatory playfield base, wood rails,
 * astrolabe geometry, constellation inlays, and apron onto an offscreen canvas.
 */
export function buildPlayfieldArtwork() {
  const canvas = document.createElement('canvas');
  canvas.width = TABLE_W;
  canvas.height = TABLE_H;
  const ctx = canvas.getContext('2d');

  // 1. Mahogany cabinet outer shell
  const woodGrad = ctx.createLinearGradient(0, 0, TABLE_W, TABLE_H);
  woodGrad.addColorStop(0, '#4E2417');
  woodGrad.addColorStop(0.5, '#35180F');
  woodGrad.addColorStop(1, '#240F09');
  ctx.fillStyle = woodGrad;
  ctx.fillRect(0, 0, TABLE_W, TABLE_H);

  // Subtle wood grain stripes
  ctx.strokeStyle = 'rgba(255, 210, 155, 0.035)';
  ctx.lineWidth = 2;
  for (let x = 6; x < TABLE_W; x += 10) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + ((x % 3) - 1) * 8, TABLE_H);
    ctx.stroke();
  }

  // 2. Clip inside playfield arch & walls for enamel floor
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(PLAYFIELD_LEFT, 610);
  ctx.lineTo(PLAYFIELD_LEFT, 175);
  ctx.ellipse(320, 175, 292, 147, 0, Math.PI, 0, false);
  ctx.lineTo(CABINET_INNER_RIGHT, 686);
  ctx.lineTo(PLUNGER_WALL_X, 686);
  ctx.lineTo(PLUNGER_WALL_X, 610);
  ctx.lineTo(364, 706);
  ctx.lineTo(236, 706);
  ctx.closePath();
  ctx.clip();

  // Deep midnight enamel gradient
  const floorGrad = ctx.createRadialGradient(300, 330, 30, 300, 360, 420);
  floorGrad.addColorStop(0, '#1B2E5C');
  floorGrad.addColorStop(0.55, '#0F1C3D');
  floorGrad.addColorStop(1, '#070E21');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, 0, TABLE_W, TABLE_H);

  // Art Deco stained-glass sunburst rays around celestial center (300, 355)
  const cx = 300;
  const cy = 355;
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 24; i++) {
    const a0 = (Math.PI * 2 * i) / 24;
    const a1 = a0 + Math.PI / 24;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(212, 175, 55, 0.045)' : 'rgba(46, 196, 182, 0.035)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 390, a0, a1);
    ctx.closePath();
    ctx.fill();
  }

  // Astrolabe concentric brass degree rings
  const ringRadii = [78, 128, 176, 232];
  for (const r of ringRadii) {
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.28)';
    ctx.lineWidth = r === 176 ? 2 : 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Degree tick marks on outer astrolabe dial
  ctx.strokeStyle = 'rgba(243, 208, 107, 0.34)';
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    const inner = deg % 30 === 0 ? 164 : deg % 15 === 0 ? 169 : 172;
    ctx.lineWidth = deg % 30 === 0 ? 1.8 : 0.9;
    ctx.beginPath();
    ctx.moveTo(Math.cos(rad) * inner, Math.sin(rad) * inner);
    ctx.lineTo(Math.cos(rad) * 176, Math.sin(rad) * 176);
    ctx.stroke();
  }

  // Center compass rose emblem
  ctx.fillStyle = 'rgba(212, 175, 55, 0.12)';
  ctx.strokeStyle = 'rgba(243, 208, 107, 0.45)';
  ctx.lineWidth = 1.5;
  drawStar(ctx, 0, 0, 56, 16, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(46, 196, 182, 0.16)';
  drawStar(ctx, 0, 0, 34, 10, 4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Constellation accents across upper/mid playfield
  const constellations = [
    [
      [148, 125], [186, 148], [216, 130], [244, 152],
    ],
    [
      [386, 145], [418, 126], [452, 142], [488, 118],
    ],
    [
      [130, 420], [168, 456], [212, 444], [250, 474],
    ],
    [
      [352, 472], [396, 446], [442, 462], [472, 424],
    ],
  ];
  ctx.strokeStyle = 'rgba(130, 210, 235, 0.20)';
  ctx.lineWidth = 1.1;
  for (const chain of constellations) {
    ctx.beginPath();
    chain.forEach(([sx, sy], idx) => {
      if (idx === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    ctx.stroke();
    for (const [sx, sy] of chain) {
      ctx.fillStyle = 'rgba(243, 208, 107, 0.55)';
      drawStar(ctx, sx, sy, 4.5, 1.5, 4);
      ctx.fill();
    }
  }

  // Plunger lane brushed brass track shading
  const laneGrad = ctx.createLinearGradient(PLUNGER_WALL_X, 0, CABINET_INNER_RIGHT, 0);
  laneGrad.addColorStop(0, 'rgba(212, 175, 55, 0.12)');
  laneGrad.addColorStop(0.5, 'rgba(14, 24, 52, 0.55)');
  laneGrad.addColorStop(1, 'rgba(212, 175, 55, 0.15)');
  ctx.fillStyle = laneGrad;
  ctx.fillRect(PLUNGER_WALL_X, 175, CABINET_INNER_RIGHT - PLUNGER_WALL_X, 515);

  // Subtle vertical speed markings in shooter lane
  ctx.strokeStyle = 'rgba(243, 208, 107, 0.25)';
  ctx.lineWidth = 1;
  for (let y = 210; y <= 630; y += 28) {
    ctx.beginPath();
    ctx.moveTo(PLUNGER_WALL_X + 6, y);
    ctx.lineTo(CABINET_INNER_RIGHT - 6, y);
    ctx.stroke();
  }

  // Bottom shooter apron Art Deco brass plates
  ctx.fillStyle = '#180B07';
  ctx.beginPath();
  ctx.moveTo(PLAYFIELD_LEFT, 608);
  ctx.lineTo(236, 706);
  ctx.lineTo(PLAYFIELD_LEFT, 706);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(PLUNGER_WALL_X, 608);
  ctx.lineTo(364, 706);
  ctx.lineTo(PLUNGER_WALL_X, 706);
  ctx.closePath();
  ctx.fill();

  // Apron brass trim & title inscription
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(PLAYFIELD_LEFT, 608);
  ctx.lineTo(236, 706);
  ctx.moveTo(PLUNGER_WALL_X, 608);
  ctx.lineTo(364, 706);
  ctx.stroke();

  ctx.fillStyle = 'rgba(243, 208, 107, 0.72)';
  ctx.font = 'bold 10px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.save();
  ctx.translate(104, 678);
  ctx.rotate(0.43);
  ctx.fillText('ASTRAEA OBSERVATORY', 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(494, 678);
  ctx.rotate(-0.43);
  ctx.fillText('CLOCKWORK NO. IV', 0, 0);
  ctx.restore();

  ctx.restore();

  // 3. Outer brass arch & wall rails around the playfield perimeter
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(PLAYFIELD_LEFT, 608);
  ctx.lineTo(PLAYFIELD_LEFT, 175);
  ctx.ellipse(320, 175, 292, 147, 0, Math.PI, 0, false);
  ctx.lineTo(CABINET_INNER_RIGHT, 686);
  ctx.lineTo(PLUNGER_WALL_X, 686);
  ctx.lineTo(PLUNGER_WALL_X, 175);
  ctx.stroke();

  // Inner bright brass highlight bevel
  ctx.strokeStyle = 'rgba(255, 240, 180, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(PLAYFIELD_LEFT + 2, 608);
  ctx.lineTo(PLAYFIELD_LEFT + 2, 175);
  ctx.ellipse(320, 175, 290, 145, 0, Math.PI, 0, false);
  ctx.stroke();

  // Top Cabinet Brass Nameplate (compact, integrated into top mahogany header)
  ctx.fillStyle = '#1D1109';
  ctx.strokeStyle = PALETTE.brassBright;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(198, 4, 244, 18, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = PALETTE.brassBright;
  ctx.font = 'bold 10.5px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ASTRAEA: CLOCKWORK PINBALL', 320, 13.5);

  // Brass rivets along cabinet corners
  const rivets = [
    [14, 14], [626, 14], [14, 704], [626, 704],
    [14, 180], [626, 180], [14, 440], [626, 440],
  ];
  for (const [rx, ry] of rivets) drawBrassRivet(ctx, rx, ry, 4);

  return canvas;
}
