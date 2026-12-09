import { PALETTE } from './config.js';

/**
 * Renders the right-wing Retro Amber Dot Matrix Display (DMD),
 * the Tilt Pendulum dial, and the interactive Spring Plunger gauge.
 */
export function createDmdRenderer(dmdCanvas, tiltCanvas, plungerCanvas) {
  const dmdCtx = dmdCanvas.getContext('2d');
  const tiltCtx = tiltCanvas.getContext('2d');
  const plungerCtx = plungerCanvas.getContext('2d');

  // Offscreen dot mask pattern for authentic LED matrix look
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = 4;
  maskCanvas.height = 4;
  const mctx = maskCanvas.getContext('2d');
  mctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  mctx.fillRect(0, 0, 4, 4);
  mctx.clearRect(0.6, 0.6, 2.8, 2.8);
  const dotPattern = dmdCtx.createPattern(maskCanvas, 'repeat');

  function renderDmd(state, time) {
    const w = dmdCanvas.width;
    const h = dmdCanvas.height;
    dmdCtx.fillStyle = '#090402';
    dmdCtx.fillRect(0, 0, w, h);

    // Subtle unlit LED grid glow
    dmdCtx.fillStyle = 'rgba(90, 32, 4, 0.22)';
    for (let y = 4; y < h; y += 4) {
      for (let x = 4; x < w; x += 4) {
        dmdCtx.fillRect(x, y, 2, 2);
      }
    }

    // Main score readout (formatted with commas, e.g. 064,850 or 000,000)
    const rawNum = Math.floor(state.score);
    const scoreStr = rawNum === 0
      ? '000,000'
      : rawNum < 100000
        ? `0${rawNum.toLocaleString('en-US')}`
        : rawNum.toLocaleString('en-US');
    dmdCtx.save();
    dmdCtx.shadowColor = '#FF6B1A';
    dmdCtx.shadowBlur = 12;
    dmdCtx.fillStyle = '#FFB703';
    dmdCtx.font = 'bold 34px "Courier New", monospace';
    dmdCtx.textAlign = 'center';
    dmdCtx.textBaseline = 'middle';
    dmdCtx.fillText(scoreStr, w / 2, 42);

    // Banner line
    const banner = state.dmdBannerTimer > 0
      ? state.dmdBannerText
      : state.multiballActive
        ? 'ECLIPSE MULTIBALL!'
        : state.phase === 'title'
          ? 'PRESS LAUNCH BALL'
          : `MULTIPLIER ${state.multiplier}X`;

    const sub = state.dmdBannerTimer > 0
      ? state.dmdSubText
      : state.ballInShooter
        ? 'HOLD SPACE OR DRAG PLUNGER'
        : `BONUS ${state.bonusBase.toLocaleString()} • LOCKS ${state.vaultLocks}/3`;

    const blink = state.multiballActive && Math.floor(time * 6) % 2 === 0;
    dmdCtx.shadowColor = blink ? '#FF9F1C' : '#FF5400';
    dmdCtx.fillStyle = blink ? '#FFF3B0' : '#FF851B';
    dmdCtx.font = 'bold 14px "Courier New", monospace';
    dmdCtx.fillText(banner.slice(0, 24), w / 2, 82);

    dmdCtx.shadowBlur = 6;
    dmdCtx.fillStyle = '#FF9F1C';
    dmdCtx.font = 'bold 11px "Courier New", monospace';
    dmdCtx.fillText(sub.slice(0, 30), w / 2, 108);
    dmdCtx.restore();

    if (dotPattern) {
      dmdCtx.fillStyle = dotPattern;
      dmdCtx.fillRect(0, 0, w, h);
    }
  }

  function renderTiltGauge(state, time) {
    const w = tiltCanvas.width;
    const h = tiltCanvas.height;
    tiltCtx.clearRect(0, 0, w, h);

    // Brass plumb ring
    const cx = w / 2;
    const cy = 22;
    const ringY = 96;

    tiltCtx.strokeStyle = state.tilted ? '#E71D36' : state.tiltMeter >= 1.5 ? '#FF9F1C' : PALETTE.brass;
    tiltCtx.lineWidth = 2.5;
    tiltCtx.beginPath();
    tiltCtx.arc(cx, ringY, 24, 0, Math.PI * 2);
    tiltCtx.stroke();

    // Pendulum swing proportional to tiltMeter
    const swing = state.tilted
      ? 0.42
      : Math.sin(time * 16) * Math.min(0.38, state.tiltMeter * 0.16);
    const bobX = cx + Math.sin(swing) * 74;
    const bobY = cy + Math.cos(swing) * 74;

    tiltCtx.strokeStyle = '#C9B37B';
    tiltCtx.lineWidth = 2;
    tiltCtx.beginPath();
    tiltCtx.moveTo(cx, cy);
    tiltCtx.lineTo(bobX, bobY);
    tiltCtx.stroke();

    // Pendulum bob
    const bobGrad = tiltCtx.createRadialGradient(bobX - 3, bobY - 3, 2, bobX, bobY, 12);
    bobGrad.addColorStop(0, '#FFF1B8');
    bobGrad.addColorStop(0.6, state.tilted ? '#E71D36' : PALETTE.brass);
    bobGrad.addColorStop(1, '#4A3107');
    tiltCtx.fillStyle = bobGrad;
    tiltCtx.beginPath();
    tiltCtx.moveTo(bobX, bobY - 12);
    tiltCtx.lineTo(bobX + 10, bobY);
    tiltCtx.lineTo(bobX, bobY + 12);
    tiltCtx.lineTo(bobX - 10, bobY);
    tiltCtx.closePath();
    tiltCtx.fill();

    // Top pivot screw
    tiltCtx.fillStyle = PALETTE.brassBright;
    tiltCtx.beginPath();
    tiltCtx.arc(cx, cy, 4, 0, Math.PI * 2);
    tiltCtx.fill();
  }

  function renderPlungerGauge(state) {
    const w = plungerCanvas.width;
    const h = plungerCanvas.height;
    plungerCtx.clearRect(0, 0, w, h);

    const cx = w / 2;
    const charge = state.plungerCharge;
    const topY = 20 + charge * 46;
    const baseY = 112;

    // Power ticks beside plunger
    for (let i = 0; i <= 5; i++) {
      const ty = 20 + i * 16;
      const active = charge >= (5 - i) / 5 && charge > 0.02;
      plungerCtx.fillStyle = active ? (i <= 1 ? '#FF4D6D' : '#FFB703') : '#24345A';
      plungerCtx.fillRect(16, ty, 12, 5);
      plungerCtx.fillRect(w - 28, ty, 12, 5);
    }

    // Coiled brass spring
    plungerCtx.strokeStyle = PALETTE.brassBright;
    plungerCtx.lineWidth = 2.8;
    plungerCtx.beginPath();
    const coils = 7;
    for (let i = 0; i <= coils; i++) {
      const y = topY + 14 + ((baseY - (topY + 14)) * i) / coils;
      const x = cx + (i % 2 === 0 ? -12 : 12);
      if (i === 0) plungerCtx.moveTo(cx, topY + 14);
      else plungerCtx.lineTo(x, y);
    }
    plungerCtx.stroke();

    // Plunger shaft & mahogany knob
    plungerCtx.fillStyle = '#9EAEC4';
    plungerCtx.fillRect(cx - 4, 14, 8, topY);

    const knobGrad = plungerCtx.createLinearGradient(cx - 18, topY, cx + 18, topY + 16);
    knobGrad.addColorStop(0, '#D4AF37');
    knobGrad.addColorStop(0.5, '#F3D06B');
    knobGrad.addColorStop(1, '#7F5914');
    plungerCtx.fillStyle = knobGrad;
    plungerCtx.beginPath();
    plungerCtx.roundRect(cx - 18, topY, 36, 15, 4);
    plungerCtx.fill();
  }

  return {
    update(state, time) {
      renderDmd(state, time);
      renderTiltGauge(state, time);
      renderPlungerGauge(state);
    },
  };
}
