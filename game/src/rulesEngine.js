import {
  BALL_SAVE_DURATION,
  COMBO_WINDOW,
  DEFAULT_HIGH_SCORES,
  MULTIBALL_SAVE_DURATION,
  OBSERVATORY_PETALS,
  SCORES,
  SKILL_SHOT_WINDOW,
  WIZARD_SAVE_DURATION,
} from './config.js';

const STORAGE_KEY = 'astraea_pinball_highscores_v2';

export function loadHighScores() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed.slice(0, 5);
    }
  } catch {
    // Storage optional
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
    // Storage optional
  }
  return trimmed;
}

export function createGameState() {
  const highScores = loadHighScores();
  return {
    phase: 'title',
    score: 0,
    highScore: highScores[0]?.score ?? 250000,
    highScores,
    ballNumber: 1,
    totalBalls: 3,
    multiplier: 1,
    bonusBase: 1000,
    comboCount: 0,
    bestCombo: 0,
    comboTimer: 0,
    rampShots: 0,
    bumperHits: 0,
    vaultLocks: 0,
    lockLit: false,
    multiballActive: false,
    wizardModeActive: false,
    jackpotLit: false,
    kickbackLit: false,
    ballSaveTimer: 0,
    skillShotTimer: 0,
    skillShotId: 'U',
    petals: { solar: false, lunar: false, comet: false, astral: false },
    ballInShooter: true,
    plungerCharge: 0,
    tiltMeter: 0,
    tilted: false,
    shakeTime: 0,
    shakeIntensity: 0,
    cameraPreset: 'player',
    dmdBannerText: 'ASTRAEA ORRERY',
    dmdSubText: 'HOLD SPACE TO LAUNCH',
    dmdBannerTimer: 0,
    scoreLog: [],
    floatingPopups: [],
    sparks: [],
    shockwaves: [],
  };
}

export function pushScoreLog(state, tag, pts, tone = 'amber') {
  state.scoreLog.unshift({ tag, pts, tone });
  if (state.scoreLog.length > 4) state.scoreLog.length = 4;
}

export function addPopup(state, x, y, text, color = '#FFE082', z = 24) {
  state.floatingPopups.push({ x, y, z, text, color, life: 1.35, maxLife: 1.35 });
}

export function addShockwave(state, x, y, color = '#FF9E1B', maxRadius = 72, z = 2) {
  state.shockwaves.push({ x, y, z, color, life: 0.42, maxLife: 0.42, maxRadius });
}

export function spawnSparks(state, rng, x, y, color, count = 14, speed = 240, z = 12) {
  for (let i = 0; i < count; i++) {
    const ang = rng.range(0, Math.PI * 2);
    const spd = rng.range(speed * 0.35, speed);
    state.sparks.push({
      x,
      y,
      z,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      vz: rng.range(80, 260),
      life: rng.range(0.28, 0.58),
      maxLife: 0.58,
      color,
      size: rng.range(2.2, 4.4),
    });
  }
}

export function triggerDmdBanner(state, title, sub, duration = 2.1) {
  state.dmdBannerText = title;
  state.dmdSubText = sub;
  state.dmdBannerTimer = duration;
}

function awardPoints(state, basePoints) {
  const awarded = Math.round(basePoints * state.multiplier);
  state.score += awarded;
  if (state.score > state.highScore) state.highScore = state.score;
  return awarded;
}

function lightObservatoryPetal(state, petalId, label, rng, layout, onSpawnBall) {
  if (state.petals[petalId]) return;
  state.petals[petalId] = true;
  state.bonusBase += 2500;
  addShockwave(state, 300, 420, OBSERVATORY_PETALS.find((p) => p.id === petalId)?.color ?? '#FFE082', 120);
  const allLit = Object.values(state.petals).every(Boolean);
  if (allLit && !state.wizardModeActive) {
    triggerGrandEclipseWizardMode(state, layout, rng, onSpawnBall);
  } else {
    triggerDmdBanner(state, `${label} ALIGNED`, 'OBSERVATORY PETAL LIT', 1.8);
  }
}

export function triggerGrandEclipseWizardMode(state, layout, rng, onSpawnBall) {
  state.wizardModeActive = true;
  state.multiballActive = true;
  state.jackpotLit = true;
  state.kickbackLit = true;
  state.multiplier = 8;
  state.ballSaveTimer = Math.max(state.ballSaveTimer, WIZARD_SAVE_DURATION);
  const pts = awardPoints(state, SCORES.WIZARD_START);
  pushScoreLog(state, 'GRAND ECLIPSE!', pts, 'ruby');
  addPopup(state, 300, 390, `GRAND ECLIPSE +${pts.toLocaleString()}`, '#FF2A4B', 42);
  addShockwave(state, 300, 400, '#FF2A4B', 180, 8);
  spawnSparks(state, rng, layout.vault.x, layout.vault.y, '#FF2A4B', 32, 320, 20);
  triggerDmdBanner(state, 'GRAND ECLIPSE!', '4-BALL WIZARD FRENZY • 8X', 4.0);
  onSpawnBall?.(3);
}

export function cycleRolloverLamps(rollovers, direction) {
  const lit = rollovers.map((r) => r.lit);
  if (direction > 0) {
    rollovers[0].lit = lit[2];
    rollovers[1].lit = lit[0];
    rollovers[2].lit = lit[1];
  } else {
    rollovers[0].lit = lit[1];
    rollovers[1].lit = lit[2];
    rollovers[2].lit = lit[0];
  }
}

export function nudgeTable(state, balls, dirX, dirY, audio) {
  if (state.phase !== 'playing' || state.tilted) return;
  state.tiltMeter += 0.36;
  state.shakeTime = 0.22;
  state.shakeIntensity = 6.5;

  if (state.tiltMeter >= 1.0) {
    state.tilted = true;
    state.ballSaveTimer = 0;
    state.kickbackLit = false;
    state.comboCount = 0;
    audio.playTilt();
    triggerDmdBanner(state, 'TILT! TILT!', 'PENDULUM TRIPPED', 3.0);
    pushScoreLog(state, 'TILT PENALTY', 0, 'ruby');
    return;
  }

  audio.playNudge();
  triggerDmdBanner(state, 'DANGER!', 'HEAVY CABINET NUDGE', 1.2);
  for (const b of balls) {
    if (b.layer === 0 && !b.capturedByVault) {
      b.vx += dirX * 95;
      b.vy += dirY * 68;
    }
  }
}

export function processEvents({ events, state, layout, balls, rng, audio, onSpawnBall }) {
  for (const ev of events) {
    switch (ev.type) {
      case 'plunger_launch': {
        audio.playLaunch();
        if (state.ballSaveTimer <= 0) state.ballSaveTimer = BALL_SAVE_DURATION;
        state.skillShotTimer = SKILL_SHOT_WINDOW;
        triggerDmdBanner(state, 'BALL IN PLAY', `SKILL SHOT: HIT "${state.skillShotId}"`, 2.0);
        spawnSparks(state, rng, ev.x, ev.y, '#FFE082', 14, 170, 12);
        break;
      }
      case 'flipper_hit': {
        audio.playFlipperHit();
        spawnSparks(state, rng, ev.x, ev.y, '#FFE082', 7, 150, 10);
        break;
      }
      case 'bumper': {
        audio.playBumper(ev.bumperId);
        state.bumperHits += 1;
        state.bonusBase += 250;
        const pts = awardPoints(state, SCORES.BUMPER);
        spawnSparks(state, rng, ev.x, ev.y, ev.color, 18, 260, 18);
        addShockwave(state, ev.x, ev.y, ev.color, 82, 4);
        addPopup(state, ev.x, ev.y - 34, `+${pts.toLocaleString()} ${ev.label}`, ev.color, 34);
        pushScoreLog(state, `${ev.label} BUMPER`, pts, 'amber');
        if (state.bumperHits >= 12) lightObservatoryPetal(state, 'solar', 'SOLAR FLARE', rng, layout, onSpawnBall);
        break;
      }
      case 'slingshot': {
        audio.playSlingshot();
        const pts = awardPoints(state, SCORES.SLINGSHOT);
        spawnSparks(state, rng, ev.x, ev.y, '#FFE082', 10, 190, 10);
        addShockwave(state, ev.x, ev.y, '#FFE082', 44, 3);
        pushScoreLog(state, 'SLINGSHOT', pts, 'amber');
        break;
      }
      case 'drop_target': {
        audio.playDropTarget();
        state.bonusBase += 500;
        const pts = awardPoints(state, SCORES.DROP_TARGET);
        spawnSparks(state, rng, ev.x, ev.y, '#2BF0DF', 14, 210, 14);
        addShockwave(state, ev.x, ev.y, '#2BF0DF', 48, 4);
        pushScoreLog(state, `TARGET ${ev.targetId}`, pts, 'teal');

        if (layout.dropTargets.every((t) => !t.up)) {
          const bankPts = awardPoints(state, SCORES.DROP_BANK_CLEAR);
          state.kickbackLit = true;
          state.lockLit = true;
          state.bonusBase += 2000;
          addPopup(state, 128, 345, `+${bankPts.toLocaleString()} BANK CLEAR`, '#FFE082', 30);
          addShockwave(state, 75, 352, '#2BF0DF', 95, 5);
          triggerDmdBanner(state, 'A-R-C CLEARED!', 'KICKBACK & VAULT LIT', 2.4);
          pushScoreLog(state, 'A-R-C CLEAR', bankPts, 'gold');
          lightObservatoryPetal(state, 'astral', 'ASTRAL BANK', rng, layout, onSpawnBall);
          setTimeout(() => {
            for (const t of layout.dropTargets) t.up = true;
          }, 900);
        }
        break;
      }
      case 'standup_target': {
        audio.playDropTarget();
        state.bonusBase += 600;
        const pts = awardPoints(state, SCORES.STANDUP_TARGET);
        spawnSparks(state, rng, ev.x, ev.y, '#FF9E1B', 14, 210, 14);
        addShockwave(state, ev.x, ev.y, '#FF9E1B', 48, 4);
        pushScoreLog(state, `STANDUP ${ev.label}`, pts, 'amber');

        if (layout.standupTargets.every((t) => t.lit)) {
          const clearPts = awardPoints(state, SCORES.STANDUP_BANK_CLEAR);
          state.ballSaveTimer = Math.max(state.ballSaveTimer, 10.0);
          const ladder = [1, 2, 4, 6, 8];
          const curIdx = ladder.indexOf(state.multiplier);
          state.multiplier = ladder[Math.min(ladder.length - 1, Math.max(0, curIdx) + 1)];
          for (const t of layout.standupTargets) t.lit = false;
          addPopup(state, 456, 412, `O-R-B +${clearPts.toLocaleString()}`, '#FF9E1B', 32);
          addShockwave(state, 508, 430, '#FFE082', 90, 5);
          triggerDmdBanner(state, 'O-R-B STANDUPS!', `BALL SAVE + ${state.multiplier}X`, 2.4);
          pushScoreLog(state, 'O-R-B COMPLETE', clearPts, 'gold');
        }
        break;
      }
      case 'captive_hit': {
        audio.playFlipperHit();
        spawnSparks(state, rng, ev.x, ev.y, '#FFE082', 12, 180, 14);
        break;
      }
      case 'captive_bell': {
        audio.playJackpot();
        state.bonusBase += 2500;
        const pts = awardPoints(state, SCORES.CAPTIVE_BELL);
        spawnSparks(state, rng, ev.x, ev.y, '#FFE082', 24, 250, 18);
        addShockwave(state, ev.x, ev.y, '#FFE082', 90, 5);
        addPopup(state, ev.x - 16, ev.y - 28, `CHRONO BELL +${pts.toLocaleString()}`, '#FFE082', 36);
        triggerDmdBanner(state, 'CHRONO BELL RUNG!', `+${pts.toLocaleString()} LOCK CHARGED`, 2.2);
        pushScoreLog(state, 'CHRONO BELL', pts, 'gold');
        state.lockLit = true;
        break;
      }
      case 'rollover': {
        audio.playRollover();
        const lane = layout.rollovers.find((r) => r.id === ev.id);
        if (lane) lane.lit = true;

        if (state.skillShotTimer > 0 && ev.id === state.skillShotId) {
          state.skillShotTimer = 0;
          const sPts = awardPoints(state, SCORES.SKILL_SHOT);
          addPopup(state, ev.x, ev.y + 18, `SKILL SHOT +${sPts.toLocaleString()}`, '#2BF0DF', 28);
          addShockwave(state, ev.x, ev.y, '#2BF0DF', 74, 4);
          triggerDmdBanner(state, 'SKILL SHOT!', `+${sPts.toLocaleString()} POINTS`, 2.2);
          pushScoreLog(state, 'SKILL SHOT', sPts, 'teal');
        }

        const pts = awardPoints(state, SCORES.ROLLOVER_LANE);
        spawnSparks(state, rng, ev.x, ev.y, '#2BF0DF', 9, 140, 10);

        if (layout.rollovers.every((r) => r.lit)) {
          const setPts = awardPoints(state, SCORES.ROLLOVER_SET);
          const ladder = [1, 2, 4, 6, 8];
          const curIdx = ladder.indexOf(state.multiplier);
          state.multiplier = ladder[Math.min(ladder.length - 1, Math.max(0, curIdx) + 1)];
          state.bonusBase += 1500;
          for (const r of layout.rollovers) r.lit = false;
          triggerDmdBanner(state, `MULTIPLIER ${state.multiplier}X`, `S-U-N SET +${setPts.toLocaleString()}`, 2.2);
          addShockwave(state, 300, 98, '#2BF0DF', 96, 4);
          pushScoreLog(state, `S-U-N ${state.multiplier}X`, setPts, 'teal');
          lightObservatoryPetal(state, 'lunar', 'LUNAR TIDE', rng, layout, onSpawnBall);
        } else {
          pushScoreLog(state, `LANE ${ev.id}`, pts, 'teal');
        }
        break;
      }
      case 'spinner_tick': {
        audio.playSpinnerTick();
        const pts = awardPoints(state, SCORES.SPINNER_TICK * ev.count);
        state.scoreLog[0]?.tag?.startsWith('SPINNER')
          ? (state.scoreLog[0].pts += pts)
          : pushScoreLog(state, `SPINNER X${ev.count}`, pts, 'amber');
        spawnSparks(state, rng, ev.x, ev.y, '#FFE082', 4, 115, 14);
        break;
      }
      case 'ramp_enter': {
        audio.playRampEnter();
        spawnSparks(state, rng, ev.x, ev.y, '#2BF0DF', 18, 220, 16);
        addShockwave(state, ev.x, ev.y, '#2BF0DF', 62, 6);
        break;
      }
      case 'ramp_complete': {
        audio.playRampComplete();
        state.rampShots += 1;
        state.comboCount += 1;
        state.bestCombo = Math.max(state.bestCombo, state.comboCount);
        state.comboTimer = COMBO_WINDOW;
        state.bonusBase += 2000;

        if (state.rampShots >= 4) lightObservatoryPetal(state, 'comet', 'COMET CHAIN', rng, layout, onSpawnBall);

        const baseRamp = ev.rampId === 'eclipse' ? SCORES.ECLIPSE_RAMP : SCORES.ORBITAL_RAMP;
        const comboBonus = Math.min(4, state.comboCount);
        const pts = awardPoints(state, baseRamp * comboBonus);
        const rampName = ev.rampId === 'eclipse' ? 'ECLIPSE RAMP' : 'ORBITAL RAMP';
        addPopup(state, ev.x, ev.y - 20, `+${pts.toLocaleString()} ${rampName}`, '#2BF0DF', 28);
        addShockwave(state, ev.x, ev.y, '#2BF0DF', 74, 4);
        pushScoreLog(state, `${rampName} ${comboBonus}X`, pts, 'teal');

        if (state.multiballActive && state.jackpotLit) {
          const jBase = state.wizardModeActive ? SCORES.SUPER_JACKPOT : SCORES.JACKPOT;
          const jPts = awardPoints(state, jBase);
          audio.playJackpot();
          addPopup(state, 300, 180, `JACKPOT +${jPts.toLocaleString()}!`, '#FF6D1A', 46);
          addShockwave(state, 300, 200, '#FF6D1A', 150, 12);
          spawnSparks(state, rng, 300, 200, '#FF6D1A', 30, 300, 24);
          triggerDmdBanner(
            state,
            state.wizardModeActive ? 'SUPER JACKPOT!' : 'RAMP JACKPOT!',
            `+${jPts.toLocaleString()} POINTS`,
            2.6,
          );
          pushScoreLog(state, state.wizardModeActive ? 'SUPER JACKPOT' : 'RAMP JACKPOT', jPts, 'ruby');
        } else {
          triggerDmdBanner(state, `${rampName}!`, `COMBO ${comboBonus}X  +${pts.toLocaleString()}`, 2.0);
        }
        break;
      }
      case 'vault_capture': {
        audio.playVaultLock();
        state.skillShotTimer = 0;
        spawnSparks(state, rng, ev.x, ev.y, '#FF9E1B', 22, 220, 16);
        addShockwave(state, ev.x, ev.y, '#FF9E1B', 84, 5);
        if (!state.multiballActive) {
          if (state.lockLit || state.vaultLocks < 2) {
            state.vaultLocks = Math.min(3, state.vaultLocks + 1);
            state.lockLit = false;
            const pts = awardPoints(state, SCORES.VAULT_LOCK);
            pushScoreLog(state, `VAULT LOCK ${state.vaultLocks}`, pts, 'gold');

            if (state.vaultLocks >= 3) {
              state.multiballActive = true;
              state.jackpotLit = true;
              state.ballSaveTimer = Math.max(state.ballSaveTimer, MULTIBALL_SAVE_DURATION);
              const mPts = awardPoints(state, SCORES.MULTIBALL_START);
              audio.playMultiballStart();
              triggerDmdBanner(state, 'ECLIPSE MULTIBALL!', '3 BALLS • SHOOT RAMPS FOR JACKPOT', 3.4);
              addPopup(state, ev.x, ev.y - 36, `MULTIBALL! +${mPts.toLocaleString()}`, '#FF2A4B', 38);
              pushScoreLog(state, 'ECLIPSE MULTIBALL', mPts, 'ruby');
              onSpawnBall?.(2);
            } else {
              triggerDmdBanner(state, `VAULT LOCK ${state.vaultLocks} / 3`, 'CLEAR A-R-C TO RELIGHT LOCK', 2.4);
              addPopup(state, ev.x, ev.y - 32, `LOCK ${state.vaultLocks}/3 +${pts.toLocaleString()}`, '#FFE082', 32);
            }
          } else {
            const pts = awardPoints(state, 3500);
            triggerDmdBanner(state, 'VAULT CHARGED', 'DROP A-R-C BANK TO LOCK BALL', 2.0);
            pushScoreLog(state, 'VAULT CHARGE', pts, 'amber');
          }
        } else {
          const jPts = awardPoints(state, SCORES.JACKPOT);
          audio.playJackpot();
          triggerDmdBanner(state, 'VAULT JACKPOT!', `+${jPts.toLocaleString()}`, 2.2);
          pushScoreLog(state, 'VAULT JACKPOT', jPts, 'ruby');
        }
        break;
      }
      case 'vault_eject': {
        audio.playVaultEject();
        spawnSparks(state, rng, ev.x, ev.y, '#FFE082', 14, 180, 12);
        break;
      }
      case 'kickback_fire': {
        audio.playKickback();
        const pts = awardPoints(state, SCORES.KICKBACK_SAVE);
        spawnSparks(state, rng, ev.x, ev.y, '#2BF0DF', 20, 260, 14);
        addShockwave(state, ev.x, ev.y, '#2BF0DF', 74, 4);
        addPopup(state, ev.x + 28, ev.y - 24, `KICKBACK +${pts.toLocaleString()}`, '#2BF0DF', 28);
        triggerDmdBanner(state, 'KICKBACK FIRE!', 'OUTLANE DRAIN SAVED', 1.8);
        pushScoreLog(state, 'KICKBACK SAVE', pts, 'teal');
        break;
      }
      default:
        break;
    }
  }
}
