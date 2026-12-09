import {
  BALL_SAVE_DURATION,
  COMBO_WINDOW,
  DEFAULT_HIGH_SCORES,
  MULTIBALL_SAVE_DURATION,
  SCORES,
} from './config.js';

const STORAGE_KEY = 'astraea_pinball_highscores_v1';

export function loadHighScores() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.slice(0, 5);
      }
    }
  } catch {
    // Ignore storage unavailability
  }
  return DEFAULT_HIGH_SCORES.map((entry) => ({ ...entry }));
}

export function saveHighScore(score) {
  const list = loadHighScores();
  if (score <= 0) return list;
  list.push({ name: 'YOU (PILOT)', score });
  list.sort((a, b) => b.score - a.score);
  const trimmed = list.slice(0, 5);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage unavailability
  }
  return trimmed;
}

export function createGameState() {
  const highScores = loadHighScores();
  return {
    phase: 'title', // 'title' | 'playing' | 'gameover'
    score: 0,
    highScore: highScores[0]?.score ?? 50000,
    highScores,
    ballNumber: 1,
    totalBalls: 3,
    multiplier: 1,
    bonusBase: 1000,
    comboCount: 0,
    bestCombo: 0,
    comboTimer: 0,
    rampShots: 0,
    vaultLocks: 0,
    lockLit: false,
    multiballActive: false,
    jackpotLit: false,
    kickbackLit: false,
    ballSaveTimer: 0,
    ballInShooter: true,
    plungerCharge: 0,
    tiltMeter: 0,
    tilted: false,
    shakeTime: 0,
    shakeIntensity: 0,
    dmdBannerText: 'ASTRAEA ORRERY',
    dmdSubText: 'PULL PLUNGER TO LAUNCH',
    dmdBannerTimer: 0,
    scoreLog: [],
    floatingPopups: [],
    sparks: [],
  };
}

export function pushScoreLog(state, tag, pts, tone = 'amber') {
  state.scoreLog.unshift({ tag, pts, tone });
  if (state.scoreLog.length > 5) state.scoreLog.length = 5;
}

export function addPopup(state, x, y, text, color = '#F3D06B') {
  state.floatingPopups.push({ x, y, text, color, life: 1.3, maxLife: 1.3 });
}

export function spawnSparks(state, rng, x, y, color, count = 12, speed = 220) {
  for (let i = 0; i < count; i++) {
    const ang = rng.range(0, Math.PI * 2);
    const spd = rng.range(speed * 0.35, speed);
    state.sparks.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      life: rng.range(0.25, 0.55),
      maxLife: 0.55,
      color,
      size: rng.range(1.8, 3.6),
    });
  }
}

export function awardPoints(state, basePoints, label, x, y, color = '#FFB703', tone = 'amber') {
  const total = Math.round(basePoints * state.multiplier);
  state.score += total;
  if (state.score > state.highScore) state.highScore = state.score;
  state.bonusBase += Math.round(basePoints * 0.15);
  pushScoreLog(state, label, total, tone);
  if (x != null && y != null) {
    addPopup(state, x, y, `+${total.toLocaleString()} ${label}`, color);
  }
  return total;
}

export function triggerDmdBanner(state, title, subtitle = '', duration = 2.4) {
  state.dmdBannerText = title;
  state.dmdSubText = subtitle;
  state.dmdBannerTimer = duration;
}

export function cycleRolloverLamps(layout, dir) {
  const r = layout.rollovers;
  const states = r.map((lane) => lane.lit);
  if (dir < 0) {
    r[0].lit = states[1];
    r[1].lit = states[2];
    r[2].lit = states[0];
  } else {
    r[0].lit = states[2];
    r[1].lit = states[0];
    r[2].lit = states[1];
  }
}

export function nudgeTable(state, balls, layout, dirX, audio) {
  if (state.phase !== 'playing' || state.tilted) return;
  state.tiltMeter += 1.0;
  state.shakeTime = 0.16;
  state.shakeIntensity = 6;

  for (const ball of balls) {
    if (ball.layer === 0 && !ball.capturedByVault) {
      ball.vx += dirX * 130;
      ball.vy -= 95;
    }
  }

  if (state.tiltMeter >= 2.6) {
    state.tilted = true;
    state.multiballActive = false;
    state.jackpotLit = false;
    state.ballSaveTimer = 0;
    triggerDmdBanner(state, 'TILT!', 'FLIPPERS LOCKED', 3.5);
    pushScoreLog(state, 'CABINET TILT', 0, 'ruby');
    audio?.playTilt();
  } else if (state.tiltMeter >= 1.5) {
    triggerDmdBanner(state, 'DANGER!', 'STEADY THE CABINET', 1.6);
    audio?.playNudge();
  } else {
    audio?.playNudge();
  }
}

export function processEvents({ events, state, layout, balls, rng, audio, onSpawnBall }) {
  for (const ev of events) {
    switch (ev.type) {
      case 'plunger_launch':
        state.ballSaveTimer = Math.max(state.ballSaveTimer, BALL_SAVE_DURATION);
        triggerDmdBanner(state, 'BALL LAUNCHED', 'AIM A-R-C OR RAMPS', 1.8);
        audio?.playPlungerLaunch();
        break;

      case 'bumper':
        awardPoints(state, SCORES.BUMPER, `${ev.label} BUMPER`, ev.x, ev.y - 18, ev.color, 'amber');
        spawnSparks(state, rng, ev.x, ev.y, ev.color, 14, 240);
        state.shakeTime = 0.08;
        state.shakeIntensity = 2.5;
        audio?.playBumper();
        break;

      case 'slingshot':
        awardPoints(state, SCORES.SLINGSHOT, 'SLINGSHOT', ev.x, ev.y - 12, '#FF9F1C', 'amber');
        spawnSparks(state, rng, ev.x, ev.y, '#FF9F1C', 8, 170);
        audio?.playSlingshot();
        break;

      case 'spinner_start':
        audio?.playSpinnerTick();
        break;

      case 'spinner_tick':
        awardPoints(state, SCORES.SPINNER_TICK * ev.count, 'SPINNER', ev.x, ev.y - 20, '#F3D06B', 'gold');
        audio?.playSpinnerTick();
        break;

      case 'drop_target': {
        awardPoints(state, SCORES.DROP_TARGET, `TARGET ${ev.targetId}`, ev.x + 18, ev.y, '#2EC4B6', 'teal');
        spawnSparks(state, rng, ev.x, ev.y, '#2EC4B6', 10, 190);
        audio?.playDropTarget();
        const allCleared = layout.dropTargets.every((t) => !t.up);
        if (allCleared) {
          awardPoints(state, SCORES.DROP_BANK_CLEAR, 'A-R-C BANK', 105, 345, '#F3D06B', 'gold');
          state.kickbackLit = true;
          state.lockLit = true;
          triggerDmdBanner(state, 'A-R-C CLEARED!', 'LOCK & KICKBACK LIT', 2.4);
          // Reset bank after short clarity pause immediately for continuous play
          for (const t of layout.dropTargets) {
            t.up = true;
            t.hitFlash = 1;
          }
          audio?.playBankClear();
        }
        break;
      }

      case 'rollover': {
        const lane = layout.rollovers.find((r) => r.id === ev.id);
        if (lane) lane.lit = true;
        awardPoints(state, SCORES.ROLLOVER_LANE, `LANE ${ev.id}`, ev.x, ev.y + 18, '#2EC4B6', 'teal');
        audio?.playRollover();
        if (layout.rollovers.every((r) => r.lit)) {
          const tiers = [1, 2, 4, 6, 8];
          const idx = tiers.indexOf(state.multiplier);
          state.multiplier = tiers[Math.min(tiers.length - 1, idx + 1)];
          awardPoints(state, SCORES.ROLLOVER_SET, `S-U-N ${state.multiplier}X`, 300, 128, '#FFB703', 'gold');
          triggerDmdBanner(state, `BONUS ${state.multiplier}X!`, 'S-U-N LANES COMPLETE', 2.2);
          for (const r of layout.rollovers) r.lit = false;
          audio?.playBankClear();
        }
        break;
      }

      case 'ramp_enter':
        audio?.playRampEnter();
        break;

      case 'ramp_complete': {
        state.rampShots += 1;
        state.comboCount += 1;
        state.bestCombo = Math.max(state.bestCombo, state.comboCount);
        state.comboTimer = COMBO_WINDOW;
        const isOrbital = ev.rampId === 'orbital';
        const base = isOrbital ? SCORES.ORBITAL_RAMP : SCORES.ECLIPSE_RAMP;
        const rampName = isOrbital ? 'ORBITAL RAMP' : 'ECLIPSE RAMP';

        if (state.jackpotLit || state.multiballActive) {
          const jp = awardPoints(state, SCORES.JACKPOT, 'RAMP JACKPOT!', ev.x, ev.y - 30, '#FF6B1A', 'ruby');
          triggerDmdBanner(state, `JACKPOT +${jp.toLocaleString()}`, `${state.comboCount}X RAMP COMBO`, 2.6);
          spawnSparks(state, rng, ev.x, ev.y, '#FFB703', 22, 280);
          audio?.playJackpot();
        } else {
          const comboBonus = (state.comboCount - 1) * 2000;
          const pts = awardPoints(
            state,
            base + comboBonus,
            `${rampName} ${state.comboCount}X`,
            ev.x,
            ev.y - 24,
            isOrbital ? '#2EC4B6' : '#FF9F1C',
            'teal',
          );
          triggerDmdBanner(state, `${rampName}`, `+${pts.toLocaleString()} (${state.comboCount}X)`, 2.2);
          spawnSparks(state, rng, ev.x, ev.y, '#2EC4B6', 16, 220);
          audio?.playRampComplete();
        }
        break;
      }

      case 'vault_capture': {
        if (state.multiballActive) {
          awardPoints(state, 5000, 'VAULT BONUS', ev.x, ev.y - 20, '#F3D06B', 'gold');
          audio?.playVaultLock();
          break;
        }
        if (state.lockLit || state.vaultLocks < 3) {
          state.vaultLocks += 1;
          state.lockLit = false;
          if (state.vaultLocks >= 3) {
            state.vaultLocks = 3;
            state.multiballActive = true;
            state.jackpotLit = true;
            state.ballSaveTimer = MULTIBALL_SAVE_DURATION;
            const pts = awardPoints(state, SCORES.MULTIBALL_START, 'ECLIPSE MULTIBALL!', ev.x, ev.y - 24, '#FF6B1A', 'ruby');
            triggerDmdBanner(state, 'ECLIPSE MULTIBALL!', `3X JACKPOTS LIT +${pts.toLocaleString()}`, 3.2);
            spawnSparks(state, rng, ev.x, ev.y, '#FFB703', 28, 320);
            onSpawnBall(2);
            audio?.playMultiballStart();
          } else {
            const pts = awardPoints(state, SCORES.VAULT_LOCK, `BALL ${state.vaultLocks} LOCKED`, ev.x, ev.y - 20, '#FFB703', 'gold');
            triggerDmdBanner(state, `LOCK ${state.vaultLocks} OF 3`, `+${pts.toLocaleString()} VAULT`, 2.4);
            spawnSparks(state, rng, ev.x, ev.y, '#FF9F1C', 18, 240);
            audio?.playVaultLock();
          }
        }
        break;
      }

      case 'vault_eject':
        spawnSparks(state, rng, ev.x, ev.y, '#F3D06B', 10, 180);
        audio?.playBumper();
        break;

      case 'kickback_fire':
        awardPoints(state, SCORES.KICKBACK_SAVE, 'KICKBACK SAVE', ev.x + 20, ev.y - 20, '#2EC4B6', 'teal');
        triggerDmdBanner(state, 'KICKBACK FIRED!', 'BALL SAVED', 1.8);
        spawnSparks(state, rng, ev.x, ev.y, '#2EC4B6', 18, 260);
        audio?.playKickback();
        break;

      default:
        break;
    }
  }
}
