import { BALL_RADIUS, CABINET_INNER_RIGHT, PALETTE, PLUNGER_WALL_X, TABLE_H, TABLE_W } from './config.js';
import { sampleRampPoint } from './tableLayout.js';

function drawInsertLamp(ctx, x, y, radius, label, color, lit, pulse = 0, shape = 'circle') {
  ctx.save();
  ctx.translate(x, y);
  if (lit || pulse > 0.05) {
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, radius * 2.1);
    glow.addColorStop(0, color);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.globalAlpha = Math.min(1, (lit ? 0.55 : 0) + pulse * 0.65);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = lit ? color : '#15203E';
  ctx.strokeStyle = lit ? '#FFF4C8' : PALETTE.brassDim;
  ctx.lineWidth = 1.8;

  if (shape === 'diamond') {
    ctx.beginPath();
    ctx.moveTo(0, -radius);
    ctx.lineTo(radius, 0);
    ctx.lineTo(0, radius);
    ctx.lineTo(-radius, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (label) {
    ctx.fillStyle = lit ? '#0E0A04' : '#8CA0CA';
    ctx.font = 'bold 9.5px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 0.5);
  }
  ctx.restore();
}

function drawChromeBall(ctx, ball, time, elevated = false) {
  const scale = elevated ? 1.16 : 1.0;
  const r = BALL_RADIUS * scale;
  const shadowOffsetX = elevated ? 11 : 4;
  const shadowOffsetY = elevated ? 15 : 5;

  // Ball trail (subtle motion streak)
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 260) {
    const trailSteps = 4;
    for (let i = 1; i <= trailSteps; i++) {
      const alpha = (0.24 * (trailSteps - i + 1)) / trailSteps;
      const tx = ball.x - (ball.vx * 0.0085 * i);
      const ty = ball.y - (ball.vy * 0.0085 * i);
      ctx.fillStyle = elevated ? `rgba(255, 200, 90, ${alpha})` : `rgba(180, 225, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(tx, ty, r * (1 - i * 0.12), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Drop shadow
  ctx.fillStyle = elevated ? 'rgba(0, 0, 0, 0.58)' : 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.ellipse(ball.x + shadowOffsetX, ball.y + shadowOffsetY, r * 1.02, r * 0.88, 0, 0, Math.PI * 2);
  ctx.fill();

  // Polished steel chrome gradient
  const grad = ctx.createRadialGradient(
    ball.x - r * 0.36,
    ball.y - r * 0.36,
    r * 0.1,
    ball.x,
    ball.y,
    r,
  );
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.28, '#E6EEF8');
  grad.addColorStop(0.62, '#8F9EB3');
  grad.addColorStop(0.88, '#465266');
  grad.addColorStop(1, '#1E2532');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, r, 0, Math.PI * 2);
  ctx.fill();

  // Warm brass rim reflection
  ctx.strokeStyle = elevated ? 'rgba(255, 215, 110, 0.7)' : 'rgba(212, 175, 55, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Crisp specular glint
  const glintPulse = 0.82 + 0.18 * Math.sin(time * 8);
  ctx.fillStyle = `rgba(255, 255, 255, ${glintPulse})`;
  ctx.beginPath();
  ctx.arc(ball.x - r * 0.34, ball.y - r * 0.34, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
}

function drawFlipper(ctx, f) {
  ctx.save();
  ctx.translate(f.px, f.py);
  ctx.rotate(f.angle);

  // Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.arc(2, 5, f.baseR, Math.PI / 2, -Math.PI / 2);
  ctx.lineTo(f.length + 2, -f.tipR + 5);
  ctx.arc(f.length + 2, 5, f.tipR, -Math.PI / 2, Math.PI / 2);
  ctx.closePath();
  ctx.fill();

  // Crimson rubber sleeve
  ctx.fillStyle = '#C1121F';
  ctx.beginPath();
  ctx.arc(0, 0, f.baseR + 1.5, Math.PI / 2, -Math.PI / 2);
  ctx.lineTo(f.length, -f.tipR - 1.5);
  ctx.arc(f.length, 0, f.tipR + 1.5, -Math.PI / 2, Math.PI / 2);
  ctx.closePath();
  ctx.fill();

  // Ivory inner body
  const bodyGrad = ctx.createLinearGradient(0, -f.baseR, 0, f.baseR);
  bodyGrad.addColorStop(0, '#FFFDF7');
  bodyGrad.addColorStop(0.55, '#EFE5CC');
  bodyGrad.addColorStop(1, '#B8A887');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.arc(0, 0, f.baseR - 1.5, Math.PI / 2, -Math.PI / 2);
  ctx.lineTo(f.length, -f.tipR + 1.2);
  ctx.arc(f.length, 0, f.tipR - 1.2, -Math.PI / 2, Math.PI / 2);
  ctx.closePath();
  ctx.fill();

  // Brass pivot cap
  const capGrad = ctx.createRadialGradient(-2, -2, 1, 0, 0, f.baseR * 0.65);
  capGrad.addColorStop(0, '#FFF0B2');
  capGrad.addColorStop(0.6, PALETTE.brass);
  capGrad.addColorStop(1, '#5B4310');
  ctx.fillStyle = capGrad;
  ctx.beginPath();
  ctx.arc(0, 0, f.baseR * 0.62, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawElevatedRamps(ctx, layout, state, time) {
  for (const ramp of layout.ramps) {
    const isOrbital = ramp.id === 'orbital';
    const isHot = state.multiballActive || state.jackpotLit || state.comboCount > 0;
    const accent = state.jackpotLit ? '#FFB703' : ramp.color;

    // Animated entrance chevrons on the playfield leading into the ramp
    for (let c = 0; c < 3; c++) {
      const wave = ((time * 4.5 - c * 0.35) % 1 + 1) % 1;
      const litStrength = wave > 0.45 ? 1 : 0.28;
      const cy = ramp.entryY + 34 + c * 22;
      const cx = ramp.entryX + (isOrbital ? c * 11 : -c * 11);
      const tilt = isOrbital ? -0.45 : 0.45;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tilt);
      ctx.fillStyle = accent;
      ctx.globalAlpha = isHot ? Math.min(1, litStrength + 0.25) : litStrength * 0.85;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(10, 4);
      ctx.lineTo(4, 4);
      ctx.lineTo(0, 0);
      ctx.lineTo(-4, 4);
      ctx.lineTo(-10, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Elevated ramp shadow on floor
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.lineWidth = 28;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ramp.points.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x + 8, pt.y + 12);
      else ctx.lineTo(pt.x + 8, pt.y + 12);
    });
    ctx.stroke();

    // Translucent smoked-glass track body with crisp center sheen
    ctx.strokeStyle = isOrbital ? 'rgba(46, 196, 182, 0.24)' : 'rgba(255, 159, 28, 0.24)';
    ctx.lineWidth = 24;
    ctx.beginPath();
    ramp.points.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ramp.points.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();

    // Twin wireform brass guide rails
    for (const offset of [-12, 12]) {
      ctx.strokeStyle = PALETTE.brassBright;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let d = 0; d <= ramp.totalLength; d += 14) {
        const s = sampleRampPoint(ramp, d);
        const nx = -s.ty;
        const ny = s.tx;
        const px = s.x + nx * offset;
        const py = s.y + ny * offset;
        if (d === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Ramp entrance arch sign
    ctx.fillStyle = '#131C3A';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(ramp.entryX - 38, ramp.entryY - 10, 76, 16, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = state.jackpotLit ? '#FFE082' : accent;
    ctx.font = 'bold 8.5px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.jackpotLit ? 'JACKPOT LIT' : ramp.name, ramp.entryX, ramp.entryY - 2);
    ctx.restore();
  }
}

export function createRenderer(canvas, bakedArtwork) {
  const ctx = canvas.getContext('2d');

  return {
    render({ layout, balls, state, time }) {
      ctx.save();
      ctx.clearRect(0, 0, TABLE_W, TABLE_H);

      // Cabinet nudge shake
      if (state.shakeTime > 0) {
        const sx = Math.sin(time * 95) * state.shakeIntensity;
        const sy = Math.cos(time * 82) * state.shakeIntensity * 0.6;
        ctx.translate(sx, sy);
      }

      // 1. Pre-baked Art Deco Celestial Floor & Mahogany Cabinet
      ctx.drawImage(bakedArtwork, 0, 0);

      // Multiball ambient ruby-gold cabinet glow
      if (state.multiballActive) {
        const pulse = 0.14 + 0.08 * Math.sin(time * 9);
        ctx.fillStyle = `rgba(255, 130, 30, ${pulse})`;
        ctx.fillRect(28, 28, 544, 678);
      }

      // 2. Playfield Guide Rails & Walls
      for (const w of layout.walls) {
        if (w.kind === 'arch' || w.kind === 'wall' || w.kind === 'apron' || w.kind === 'plunger_floor') continue;
        ctx.strokeStyle = w.kind === 'inlane' || w.kind === 'mini_inlane' ? PALETTE.brassBright : PALETTE.brass;
        ctx.lineWidth = w.kind === 'lane_fin' ? 4 : 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(w.x1, w.y1);
        ctx.lineTo(w.x2, w.y2);
        ctx.stroke();
      }

      // One-way plunger gate wire
      const g = layout.oneWayGate;
      ctx.strokeStyle = 'rgba(255, 224, 130, 0.72)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(g.x1, g.y1);
      ctx.lineTo(g.x2, g.y2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 3. Top S-U-N Rollover Lamps
      for (const r of layout.rollovers) {
        drawInsertLamp(ctx, r.x, r.y, 13, r.label, '#2EC4B6', r.lit, r.pulse);
      }

      // 4. Lower Playfield Status Lamps: BALL SAVE, KICKBACK, VAULT LOCK, DRAIN
      const ballSaveBlink = state.ballSaveTimer > 0 && (state.ballSaveTimer > 3 || Math.floor(time * 8) % 2 === 0);
      drawInsertLamp(ctx, 300, 566, 16, 'SAVE', '#FF9F1C', ballSaveBlink, 0, 'diamond');
      drawInsertLamp(ctx, 52, 540, 14, 'KICK', '#2EC4B6', state.kickbackLit, layout.kickback.pulse);

      // Drain hazard chevrons
      ctx.fillStyle = state.ballSaveTimer > 0 ? 'rgba(255, 159, 28, 0.45)' : 'rgba(231, 29, 54, 0.45)';
      ctx.font = 'bold 9.5px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('DRAIN', 300, 694);

      // Kickback solenoid coil visual at left outlane
      ctx.save();
      ctx.fillStyle = state.kickbackLit ? '#2EC4B6' : '#32426A';
      ctx.strokeStyle = PALETTE.brass;
      ctx.lineWidth = 1.5;
      const kickRecoil = layout.kickback.pulse * 12;
      ctx.fillRect(46, 594 - kickRecoil, 12, 20);
      ctx.strokeRect(46, 594 - kickRecoil, 12, 20);
      ctx.restore();

      // 5. Celestial Vault Lock Kickout Hole
      const v = layout.vault;
      const vaultGlow = state.lockLit || state.multiballActive || v.pulse > 0.1;
      const vGrad = ctx.createRadialGradient(v.x, v.y, 4, v.x, v.y, v.radius + 14);
      vGrad.addColorStop(0, '#04060D');
      vGrad.addColorStop(0.55, '#090F22');
      vGrad.addColorStop(0.75, vaultGlow ? '#FF9F1C' : PALETTE.brassDim);
      vGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = vGrad;
      ctx.beginPath();
      ctx.arc(v.x, v.y, v.radius + 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#03050A';
      ctx.strokeStyle = state.lockLit ? '#FFE082' : PALETTE.brass;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(v.x, v.y, v.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = state.lockLit ? '#FFB703' : '#9EB1D8';
      ctx.font = 'bold 8.5px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.lockLit ? 'LOCK LIT' : `VAULT ${state.vaultLocks}/3`, v.x, v.y + 29);

      // 6. Upper-Left Spinner
      const sp = layout.spinner;
      const spinHeight = Math.max(2, Math.abs(Math.cos(sp.phase)) * 12);
      ctx.strokeStyle = PALETTE.brassDim;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sp.x1, sp.cy);
      ctx.lineTo(sp.x2, sp.cy);
      ctx.stroke();

      ctx.fillStyle = '#F3D06B';
      ctx.strokeStyle = '#6A4C10';
      ctx.lineWidth = 1.2;
      ctx.fillRect(sp.cx - 26, sp.cy - spinHeight / 2, 52, spinHeight);
      ctx.strokeRect(sp.cx - 26, sp.cy - spinHeight / 2, 52, spinHeight);

      // 7. A-R-C Drop Targets
      for (const t of layout.dropTargets) {
        const mx = (t.x1 + t.x2) / 2;
        const my = (t.y1 + t.y2) / 2;
        drawInsertLamp(ctx, mx + 22, my - 10, 9.5, t.label, '#2EC4B6', !t.up, t.hitFlash);

        ctx.strokeStyle = t.up ? '#E71D36' : 'rgba(120, 140, 180, 0.35)';
        ctx.lineWidth = t.up ? 6 : 2.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(t.x1, t.y1);
        ctx.lineTo(t.x2, t.y2);
        ctx.stroke();

        if (t.up) {
          ctx.strokeStyle = '#FFE8B8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(t.x1, t.y1);
          ctx.lineTo(t.x2, t.y2);
          ctx.stroke();
        }
      }

      // 8. Slingshots with brass decorative plastics
      for (const s of layout.slingshots) {
        ctx.fillStyle = s.pulse > 0.1 ? '#2A3F7A' : '#18254A';
        ctx.strokeStyle = s.pulse > 0.1 ? '#FFE082' : PALETTE.brass;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(s.ax, s.ay);
        ctx.lineTo(s.bx, s.by);
        ctx.lineTo(s.cx, s.cy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Active crimson rubber edge with elastic deflection flash
        ctx.strokeStyle = s.pulse > 0.1 ? '#FFB703' : '#FF4D6D';
        ctx.lineWidth = 4 + s.pulse * 2;
        ctx.beginPath();
        ctx.moveTo(s.ax, s.ay);
        ctx.lineTo(s.bx, s.by);
        ctx.stroke();

        // Corner brass posts
        for (const [px, py] of [[s.ax, s.ay], [s.bx, s.by], [s.cx, s.cy]]) {
          ctx.fillStyle = PALETTE.brassBright;
          ctx.beginPath();
          ctx.arc(px, py, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 9. Rubber Posts
      for (const p of layout.posts) {
        ctx.fillStyle = '#E71D36';
        ctx.strokeStyle = PALETTE.brassBright;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // 10. Pop Bumpers (SUN, MOON, COMET)
      for (const b of layout.bumpers) {
        const expand = b.pulse * 4;
        if (b.pulse > 0.05) {
          ctx.strokeStyle = b.color;
          ctx.globalAlpha = b.pulse * 0.85;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.radius + 10 + (1 - b.pulse) * 20, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        // Outer skirt glow
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.arc(b.x + 3, b.y + 4, b.radius + expand, 0, Math.PI * 2);
        ctx.fill();

        const bGrad = ctx.createRadialGradient(
          b.x - 6, b.y - 6, 3,
          b.x, b.y, b.radius + expand,
        );
        bGrad.addColorStop(0, '#FFF8DF');
        bGrad.addColorStop(0.45, b.color);
        bGrad.addColorStop(0.85, '#6C4A12');
        bGrad.addColorStop(1, '#2B1B06');
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius + expand, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#FFF3C4';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#180E03';
        ctx.font = 'bold 9px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.label, b.x, b.y);
      }

      // 11. Mechanical Plunger Spring inside Shooter Lane
      const springTopY = 660 + state.plungerCharge * 24;
      const springBaseY = 686;
      const laneCenterX = (PLUNGER_WALL_X + CABINET_INNER_RIGHT) / 2;
      ctx.strokeStyle = PALETTE.brassBright;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      const coils = 6;
      for (let i = 0; i <= coils; i++) {
        const y = springTopY + ((springBaseY - springTopY) * i) / coils;
        const x = laneCenterX + (i % 2 === 0 ? -9 : 9);
        if (i === 0) ctx.moveTo(laneCenterX, springTopY);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      // Plunger tip cap
      ctx.fillStyle = '#C1121F';
      ctx.strokeStyle = PALETTE.brassBright;
      ctx.lineWidth = 1.5;
      ctx.fillRect(laneCenterX - 11, springTopY - 4, 22, 6);
      ctx.strokeRect(laneCenterX - 11, springTopY - 4, 22, 6);

      // 12. Layer 0 Balls (on playfield)
      for (const ball of balls) {
        if (ball.layer === 0 && !ball.capturedByVault) {
          drawChromeBall(ctx, ball, time, false);
        }
      }

      // 13. Flippers
      for (const f of layout.flippers) {
        drawFlipper(ctx, f);
      }

      // 14. Layer 1 Elevated Ramps & Elevated Balls
      drawElevatedRamps(ctx, layout, state, time);
      for (const ball of balls) {
        if (ball.layer === 1) {
          drawChromeBall(ctx, ball, time, true);
        }
      }

      // 15. Sparks & Floating Score Callouts
      for (const spk of state.sparks) {
        ctx.globalAlpha = Math.max(0, spk.life / spk.maxLife);
        ctx.fillStyle = spk.color;
        ctx.beginPath();
        ctx.arc(spk.x, spk.y, spk.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      for (const pop of state.floatingPopups) {
        const alpha = Math.min(1, (pop.life / pop.maxLife) * 1.4);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(7, 11, 24, 0.92)';
        ctx.lineWidth = 4;
        ctx.strokeText(pop.text, pop.x, pop.y);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }

      // TILT overlay flash on table if tilted
      if (state.tilted) {
        ctx.fillStyle = 'rgba(231, 29, 54, 0.24)';
        ctx.fillRect(28, 28, 544, 678);
        ctx.fillStyle = '#FFCCD5';
        ctx.strokeStyle = '#4A0410';
        ctx.lineWidth = 5;
        ctx.font = 'bold 44px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.strokeText('TILT', 300, 360);
        ctx.fillText('TILT', 300, 360);
      }

      ctx.restore();
    },
  };
}
