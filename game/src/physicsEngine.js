import {
  BALL_RADIUS,
  CABINET_INNER_RIGHT,
  GRAVITY,
  MAX_BALL_SPEED,
  PLUNGER_WALL_X,
  SUBSTEPS,
} from './config.js';
import { sampleRampPoint3D } from './tableGeometry.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function closestPointOnSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) return { x: x1, y: y1, t: 0 };
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return { x: x1 + dx * t, y: y1 + dy * t, t };
}

function collideBallSegment(ball, x1, y1, x2, y2, restitution, minKick = 0) {
  const cp = closestPointOnSegment(ball.x, ball.y, x1, y1, x2, y2);
  const dx = ball.x - cp.x;
  const dy = ball.y - cp.y;
  const distSq = dx * dx + dy * dy;
  if (distSq >= BALL_RADIUS * BALL_RADIUS || distSq < 1e-10) return false;

  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;
  ball.x = cp.x + nx * (BALL_RADIUS + 0.05);
  ball.y = cp.y + ny * (BALL_RADIUS + 0.05);

  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    let impulse = -(1 + restitution) * vn;
    if (minKick > 0 && impulse < minKick) {
      impulse = minKick - vn;
    }
    ball.vx += nx * impulse;
    ball.vy += ny * impulse;
    return true;
  }
  return false;
}

function collideBallCircle(ball, cx, cy, radius, restitution, kickSpeed = 0) {
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const minDist = BALL_RADIUS + radius;
  const distSq = dx * dx + dy * dy;
  if (distSq >= minDist * minDist || distSq < 1e-10) return false;

  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;
  ball.x = cx + nx * (minDist + 0.08);
  ball.y = cy + ny * (minDist + 0.08);

  const vn = ball.vx * nx + ball.vy * ny;
  if (kickSpeed > 0) {
    const outSpeed = Math.max(kickSpeed, Math.abs(vn) * restitution);
    const tx = -ny;
    const ty = nx;
    const vt = ball.vx * tx + ball.vy * ty;
    ball.vx = nx * outSpeed + tx * vt * 0.45;
    ball.vy = ny * outSpeed + ty * vt * 0.45;
    return true;
  }
  if (vn < 0) {
    ball.vx -= (1 + restitution) * vn * nx;
    ball.vy -= (1 + restitution) * vn * ny;
    return true;
  }
  return false;
}

function resolveSweptFlipperImpact(ball, flipper) {
  const cos = Math.cos(flipper.angle);
  const sin = Math.sin(flipper.angle);
  const tipX = flipper.px + cos * flipper.length;
  const tipY = flipper.py + sin * flipper.length;

  const cp = closestPointOnSegment(ball.x, ball.y, flipper.px, flipper.py, tipX, tipY);
  const localRadius = flipper.baseR + (flipper.tipR - flipper.baseR) * cp.t;
  const minDist = BALL_RADIUS + localRadius;
  const dx = ball.x - cp.x;
  const dy = ball.y - cp.y;
  const distSq = dx * dx + dy * dy;
  if (distSq >= minDist * minDist || distSq < 1e-10) return false;

  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;
  ball.x = cp.x + nx * (minDist + 0.14);
  ball.y = cp.y + ny * (minDist + 0.14);

  const rx = cp.x - flipper.px;
  const ry = cp.y - flipper.py;
  const surfVx = -flipper.angularVel * ry;
  const surfVy = flipper.angularVel * rx;

  const relVx = ball.vx - surfVx;
  const relVy = ball.vy - surfVy;
  const relVn = relVx * nx + relVy * ny;

  if (relVn < 0) {
    const isSnappingUp =
      (flipper.side === 'left' && flipper.angularVel < -1.4) ||
      (flipper.side === 'right' && flipper.angularVel > 1.4);
    const isRestingHeld = flipper.pressed && Math.abs(flipper.angularVel) < 0.25 && ny < -0.5;
    const restitution = isSnappingUp ? 0.60 : isRestingHeld ? 0.12 : 0.24;
    const j = -(1 + restitution) * relVn;
    ball.vx += nx * j;
    ball.vy += ny * j;

    if (isSnappingUp) {
      const rLen = Math.hypot(rx, ry);
      const boost = clamp(rLen / flipper.length, 0.25, 1.0) * 355;
      ball.vx += nx * boost * 0.36 + surfVx * 0.23;
      ball.vy += ny * boost * 0.88 + surfVy * 0.23;
      flipper.cradleBoost = 1;
    } else if (isRestingHeld) {
      ball.vx *= 0.88;
    }
    return true;
  }
  return false;
}

function updateFlippers(flippers, subDt, tilted) {
  for (const f of flippers) {
    f.prevAngle = f.angle;
    const target = !tilted && f.pressed ? f.activeAngle : f.restAngle;
    const diff = target - f.angle;
    const maxRate = !tilted && f.pressed ? f.upSpeed : f.downSpeed;
    const step = maxRate * subDt;
    if (Math.abs(diff) <= step) {
      f.angle = target;
    } else {
      f.angle += Math.sign(diff) * step;
    }
    f.angularVel = (f.angle - f.prevAngle) / subDt;
  }
}

function limitBallSpeed(ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > MAX_BALL_SPEED) {
    const scale = MAX_BALL_SPEED / speed;
    ball.vx *= scale;
    ball.vy *= scale;
  }
}

function stepRampSplinePhysics(ball, subDt, events) {
  ball.rampDist += ball.ramp.speed * subDt;
  const sample = sampleRampPoint3D(ball.ramp, ball.rampDist);
  ball.x = sample.x;
  ball.y = sample.y;
  ball.z = sample.z;
  ball.vx = sample.tx * ball.ramp.speed;
  ball.vy = sample.ty * ball.ramp.speed;
  if (ball.rampDist >= ball.ramp.totalLength) {
    const finishedRamp = ball.ramp;
    ball.layer = 0;
    ball.ramp = null;
    ball.rampDist = 0;
    ball.z = 0;
    ball.vx = finishedRamp.exitVx;
    ball.vy = finishedRamp.exitVy;
    ball.rampCooldown = 0.4;
    events.push({ type: 'ramp_complete', rampId: finishedRamp.id, x: ball.x, y: ball.y });
  }
}

export function stepPhysics({ balls, layout, state, input, dt, rng, events }) {
  const subDt = dt / SUBSTEPS;

  if (layout.vault.cooldown > 0) layout.vault.cooldown = Math.max(0, layout.vault.cooldown - dt);
  if (layout.kickback.cooldown > 0) layout.kickback.cooldown = Math.max(0, layout.kickback.cooldown - dt);

  for (const b of layout.bumpers) b.pulse = Math.max(0, b.pulse - dt * 4.2);
  for (const s of layout.slingshots) s.pulse = Math.max(0, s.pulse - dt * 5.0);
  for (const r of layout.rollovers) r.pulse = Math.max(0, r.pulse - dt * 3.5);
  for (const f of layout.flippers) f.cradleBoost = Math.max(0, (f.cradleBoost ?? 0) - dt * 6.5);
  for (const t of layout.dropTargets) {
    t.hitFlash = Math.max(0, t.hitFlash - dt * 4);
    const targetAnim = t.up ? 0 : 1;
    t.dropAnim += (targetAnim - (t.dropAnim ?? 0)) * Math.min(1, dt * 16);
  }
  for (const st of layout.standupTargets) {
    st.hitFlash = Math.max(0, st.hitFlash - dt * 4);
  }
  layout.captiveBall.bellPulse = Math.max(0, layout.captiveBall.bellPulse - dt * 3.5);
  layout.vault.pulse = Math.max(0, layout.vault.pulse - dt * 2.5);
  layout.kickback.pulse = Math.max(0, layout.kickback.pulse - dt * 3.0);

  // Captive Brass Ball slide & return gravity physics along angled cage track
  const cap = layout.captiveBall;
  cap.vel -= 4.2 * dt; // Gravity pulls captive ball back down toward rest cradle
  cap.progress += cap.vel * dt;
  if (cap.progress >= 1.0) {
    cap.progress = 1.0;
    if (cap.vel > 0.35 && !state.tilted) {
      cap.bellPulse = 1.0;
      events.push({ type: 'captive_bell', x: cap.endX, y: cap.endY });
    }
    cap.vel = -Math.abs(cap.vel) * 0.45;
  } else if (cap.progress <= 0) {
    cap.progress = 0;
    if (cap.vel < 0) cap.vel = 0;
  }

  if (Math.abs(layout.spinner.spinVel) > 0.2) {
    const prevRot = Math.floor(layout.spinner.phase / Math.PI);
    layout.spinner.phase += layout.spinner.spinVel * dt;
    const newRot = Math.floor(layout.spinner.phase / Math.PI);
    const ticks = Math.abs(newRot - prevRot);
    if (ticks > 0) {
      events.push({ type: 'spinner_tick', count: ticks, x: layout.spinner.cx, y: layout.spinner.cy });
    }
    layout.spinner.spinVel *= Math.pow(0.24, dt);
    if (Math.abs(layout.spinner.spinVel) < 1.5) layout.spinner.spinVel = 0;
  }

  layout.flippers[0].pressed = input.leftPressed;
  layout.flippers[1].pressed = input.rightPressed;
  layout.flippers[2].pressed = input.rightPressed;

  if (state.ballInShooter) {
    if (input.plungerCharging) {
      state.plungerCharge = clamp(state.plungerCharge + dt * 1.15, 0, 1);
    } else if (input.plungerReleasePending) {
      const launchPower = Math.max(0.28, state.plungerCharge);
      for (const ball of balls) {
        if (ball.x > PLUNGER_WALL_X && ball.y > 580) {
          ball.vy = -(780 + launchPower * 680 + rng.range(-18, 18));
          ball.vx = rng.range(-12, 6);
          state.ballInShooter = false;
          events.push({ type: 'plunger_launch', power: launchPower, x: ball.x, y: ball.y });
        }
      }
      state.plungerCharge = 0;
      input.plungerReleasePending = false;
    }
  }

  for (let s = 0; s < SUBSTEPS; s++) {
    updateFlippers(layout.flippers, subDt, state.tilted);

    for (const ball of balls) {
      if (ball.capturedByVault) {
        ball.vaultTimer -= subDt;
        ball.x = layout.vault.x;
        ball.y = layout.vault.y;
        ball.z = -4;
        ball.vx = 0;
        ball.vy = 0;
        if (ball.vaultTimer <= 0) {
          ball.capturedByVault = false;
          layout.vault.cooldown = 0.85;
          ball.x = layout.vault.x + 12;
          ball.y = layout.vault.y + 18;
          ball.z = 0;
          ball.vx = rng.range(80, 190);
          ball.vy = 420;
          events.push({ type: 'vault_eject', x: ball.x, y: ball.y });
        }
        continue;
      }

      if (ball.layer === 1 && ball.ramp) {
        stepRampSplinePhysics(ball, subDt, events);
        continue;
      }

      ball.z = 0;
      if (ball.rampCooldown > 0) {
        ball.rampCooldown = Math.max(0, ball.rampCooldown - subDt);
      }

      ball.vy += GRAVITY * subDt;
      ball.vx *= 1 - 0.03 * subDt;
      ball.vy *= 1 - 0.03 * subDt;
      ball.x += ball.vx * subDt;
      ball.y += ball.vy * subDt;

      for (const w of layout.walls) {
        collideBallSegment(ball, w.x1, w.y1, w.x2, w.y2, w.restitution);
      }

      const g = layout.oneWayGate;
      const velAlongPass = ball.vx * g.passNormalX + ball.vy * g.passNormalY;
      if (velAlongPass <= 0) {
        collideBallSegment(ball, g.x1, g.y1, g.x2, g.y2, 0.45);
      }

      if (ball.x > PLUNGER_WALL_X && ball.x < CABINET_INNER_RIGHT) {
        const springTopY = 660 + state.plungerCharge * 24;
        if (ball.y + BALL_RADIUS > springTopY && ball.vy > -10) {
          ball.y = springTopY - BALL_RADIUS;
          ball.vy = Math.min(0, -ball.vy * 0.25);
          ball.vx *= 0.8;
          state.ballInShooter = true;
        }
      }

      for (const p of layout.posts) {
        collideBallCircle(ball, p.x, p.y, p.radius, p.restitution);
      }

      for (const b of layout.bumpers) {
        const kick = state.tilted ? 0 : b.kick;
        if (collideBallCircle(ball, b.x, b.y, b.radius, 0.72, kick)) {
          if (!state.tilted && b.pulse < 0.85) {
            b.pulse = 1;
            events.push({ type: 'bumper', bumperId: b.id, label: b.label, x: b.x, y: b.y, color: b.color });
          }
        }
      }

      for (const sling of layout.slingshots) {
        const cp = closestPointOnSegment(ball.x, ball.y, sling.ax, sling.ay, sling.bx, sling.by);
        const dist = Math.hypot(ball.x - cp.x, ball.y - cp.y);
        if (dist < BALL_RADIUS + 2 && dist > 1e-6) {
          const kicked = collideBallSegment(
            ball,
            sling.ax,
            sling.ay,
            sling.bx,
            sling.by,
            0.75,
            state.tilted ? 0 : sling.kickSpeed,
          );
          if (kicked && !state.tilted && sling.pulse < 0.85) {
            sling.pulse = 1;
            events.push({ type: 'slingshot', id: sling.id, x: cp.x, y: cp.y });
          }
        }
      }

      for (const dtgt of layout.dropTargets) {
        if (!dtgt.up) continue;
        if (collideBallSegment(ball, dtgt.x1, dtgt.y1, dtgt.x2, dtgt.y2, 0.72)) {
          if (!state.tilted) {
            dtgt.up = false;
            dtgt.hitFlash = 1;
            events.push({
              type: 'drop_target',
              targetId: dtgt.id,
              x: (dtgt.x1 + dtgt.x2) / 2,
              y: (dtgt.y1 + dtgt.y2) / 2,
            });
          }
        }
      }

      for (const stgt of layout.standupTargets) {
        if (collideBallSegment(ball, stgt.x1, stgt.y1, stgt.x2, stgt.y2, 0.78, 220)) {
          if (!state.tilted && stgt.hitFlash < 0.7) {
            stgt.hitFlash = 1;
            stgt.lit = true;
            events.push({
              type: 'standup_target',
              targetId: stgt.id,
              label: stgt.label,
              x: (stgt.x1 + stgt.x2) / 2,
              y: (stgt.y1 + stgt.y2) / 2,
            });
          }
        }
      }

      // Captive Brass Ball collision
      const cx = cap.startX + (cap.endX - cap.startX) * cap.progress;
      const cy = cap.startY + (cap.endY - cap.startY) * cap.progress;
      if (collideBallCircle(ball, cx, cy, cap.radius, 0.74)) {
        const dx = cap.endX - cap.startX;
        const dy = cap.endY - cap.startY;
        const trackLen = Math.hypot(dx, dy);
        const impact = Math.max(2.2, Math.hypot(ball.vx, ball.vy) * 0.0068);
        if (!state.tilted) {
          cap.vel = Math.max(cap.vel, impact);
          events.push({ type: 'captive_hit', x: cx, y: cy });
        }
        ball.vx -= (dx / trackLen) * 140;
        ball.vy -= (dy / trackLen) * 140;
      }

      for (const f of layout.flippers) {
        const hit = resolveSweptFlipperImpact(ball, f);
        if (hit && f.angularVel !== 0 && !state.tilted) {
          events.push({ type: 'flipper_hit', x: ball.x, y: ball.y });
        }
      }

      for (const r of layout.rollovers) {
        const d = Math.hypot(ball.x - r.x, ball.y - r.y);
        if (d < r.radius) {
          if (!ball.insideRollover[r.id]) {
            ball.insideRollover[r.id] = true;
            if (!state.tilted) {
              r.pulse = 1;
              events.push({ type: 'rollover', id: r.id, x: r.x, y: r.y });
            }
          }
        } else if (d > r.radius + 6) {
          ball.insideRollover[r.id] = false;
        }
      }

      const sp = layout.spinner;
      const inSpinX = ball.x > sp.x1 && ball.x < sp.x2;
      const nearSpinY = Math.abs(ball.y - sp.cy) < 10;
      if (inSpinX && nearSpinY && !ball.insideSpinner && Math.abs(ball.vy) > 120) {
        ball.insideSpinner = true;
        if (!state.tilted) {
          layout.spinner.spinVel = clamp(Math.abs(ball.vy) * 0.085, 14, 58) * Math.sign(ball.vy);
          events.push({ type: 'spinner_start', x: sp.cx, y: sp.cy });
        }
      } else if (!nearSpinY || !inSpinX) {
        ball.insideSpinner = false;
      }

      if (!state.tilted && ball.rampCooldown <= 0 && ball.vy < -180) {
        for (const ramp of layout.ramps) {
          const d = Math.hypot(ball.x - ramp.entryX, ball.y - ramp.entryY);
          if (d < ramp.entryRadius && -ball.vy >= ramp.minUpSpeed) {
            ball.layer = 1;
            ball.ramp = ramp;
            ball.rampDist = 0;
            events.push({ type: 'ramp_enter', rampId: ramp.id, name: ramp.name, x: ramp.entryX, y: ramp.entryY });
            break;
          }
        }
      }

      if (!state.tilted && ball.layer === 0 && layout.vault.cooldown <= 0) {
        const dVault = Math.hypot(ball.x - layout.vault.x, ball.y - layout.vault.y);
        if (dVault < layout.vault.radius && Math.hypot(ball.vx, ball.vy) < 920) {
          ball.capturedByVault = true;
          ball.vaultTimer = 0.65;
          layout.vault.pulse = 1;
          events.push({ type: 'vault_capture', ball, x: layout.vault.x, y: layout.vault.y });
        }
      }

      if (!state.tilted && state.kickbackLit && layout.kickback.cooldown <= 0 && ball.layer === 0) {
        const dKick = Math.hypot(ball.x - layout.kickback.x, ball.y - layout.kickback.y);
        if (dKick < layout.kickback.radius + BALL_RADIUS * 0.5 && ball.vy > 0) {
          ball.vy = -1020;
          ball.vx = rng.range(15, 65);
          layout.kickback.cooldown = 1.0;
          layout.kickback.pulse = 1;
          state.kickbackLit = false;
          events.push({ type: 'kickback_fire', x: layout.kickback.x, y: layout.kickback.y });
        }
      }

      limitBallSpeed(ball);
    }
  }

  // Record 3D trails once per frame for crisp high-speed ribbon VFX
  for (const ball of balls) {
    if (!ball.trail) ball.trail = [];
    ball.trail.unshift({ x: ball.x, y: ball.y, z: ball.z ?? 0 });
    if (ball.trail.length > 16) ball.trail.length = 16;
  }

  if (balls.length > 1) {
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      if (a.layer !== 0 || a.capturedByVault) continue;
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j];
        if (b.layer !== 0 || b.capturedByVault) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = BALL_RADIUS * 2;
        const distSq = dx * dx + dy * dy;
        if (distSq < minDist * minDist && distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minDist - dist) * 0.5;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const relVn = rvx * nx + rvy * ny;
          if (relVn < 0) {
            const jImp = -0.92 * relVn;
            a.vx -= nx * jImp;
            a.vy -= ny * jImp;
            b.vx += nx * jImp;
            b.vy += ny * jImp;
          }
        }
      }
    }
  }
}
