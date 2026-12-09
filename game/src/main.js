import { CABINET_INNER_RIGHT, FIXED_DT, PLUNGER_WALL_X } from './config.js';
import { createRng } from './rng.js';
import { createTableLayout, sampleRampPoint } from './tableLayout.js';
import { stepPhysics } from './physics.js';
import {
  addPopup,
  createGameState,
  cycleRolloverLamps,
  nudgeTable,
  processEvents,
  pushScoreLog,
  saveHighScore,
  spawnSparks,
  triggerDmdBanner,
} from './rules.js';
import { createAudioEngine } from './audio.js';
import { buildPlayfieldArtwork } from './artwork.js';
import { createRenderer } from './renderer.js';
import { createDmdRenderer } from './dmd.js';
import { createHudController } from './hud.js';
import { createInputController } from './input.js';

const params = new URLSearchParams(window.location.search);
const shotMode = params.get('shot');
const seedVal = Number(params.get('seed') ?? '1') || 1;

const rng = createRng(seedVal);
const layout = createTableLayout();
const state = createGameState();
const audio = createAudioEngine();

const tableCanvas = document.getElementById('table-canvas');
const dmdCanvas = document.getElementById('dmd-canvas');
const tiltCanvas = document.getElementById('tilt-canvas');
const plungerCanvas = document.getElementById('plunger-canvas');
const plungerInteractive = document.getElementById('plunger-interactive');

const bakedArtwork = buildPlayfieldArtwork();
const tableRenderer = createRenderer(tableCanvas, bakedArtwork);
const dmdRenderer = createDmdRenderer(dmdCanvas, tiltCanvas, plungerCanvas);

function makeBall(x, y, vx = 0, vy = 0) {
  return {
    x,
    y,
    vx,
    vy,
    layer: 0,
    ramp: null,
    rampDist: 0,
    rampCooldown: 0,
    capturedByVault: false,
    vaultTimer: 0,
    insideRollover: {},
    insideSpinner: false,
  };
}

let balls = [makeBall((PLUNGER_WALL_X + CABINET_INNER_RIGHT) / 2, 648)];

function spawnBonusBalls(count) {
  for (let i = 0; i < count; i++) {
    const b = makeBall(layout.vault.x + 12 + i * 16, layout.vault.y + 18, rng.range(120, 260), rng.range(240, 400));
    balls.push(b);
  }
}

function resetPlayfieldForNewGame() {
  state.phase = 'playing';
  state.score = 0;
  state.ballNumber = 1;
  state.multiplier = 1;
  state.bonusBase = 1000;
  state.comboCount = 0;
  state.bestCombo = 0;
  state.comboTimer = 0;
  state.rampShots = 0;
  state.vaultLocks = 0;
  state.lockLit = false;
  state.multiballActive = false;
  state.jackpotLit = false;
  state.kickbackLit = true; // Start Ball 1 with Kickback ready to reward opening play
  state.ballSaveTimer = 0;
  state.ballInShooter = true;
  state.plungerCharge = 0;
  state.tiltMeter = 0;
  state.tilted = false;
  state.scoreLog = [];
  state.floatingPopups = [];
  state.sparks = [];

  for (const t of layout.dropTargets) t.up = true;
  layout.rollovers[0].lit = true;
  layout.rollovers[1].lit = false;
  layout.rollovers[2].lit = false;

  balls = [makeBall((PLUNGER_WALL_X + CABINET_INNER_RIGHT) / 2, 648)];
  triggerDmdBanner(state, 'BALL 1 READY', 'HOLD SPACE TO LAUNCH', 2.4);
  pushScoreLog(state, 'GAME STARTED', 0, 'teal');
}

const hud = createHudController({
  onStartGame() {
    audio.unlock();
    resetPlayfieldForNewGame();
  },
  onToggleAudio() {
    return audio.toggle();
  },
});

const input = createInputController({
  tableCanvas,
  plungerElement: plungerInteractive,
  onUnlockAudio: () => audio.unlock(),
  onStartIfOverlay: () => {
    if (state.phase !== 'playing') {
      resetPlayfieldForNewGame();
      return true;
    }
    return false;
  },
  onLeftFlip: (down) => {
    if (state.phase !== 'playing' || state.tilted) return;
    if (down) {
      audio.playFlipperUp();
      cycleRolloverLamps(layout, -1);
    } else {
      audio.playFlipperDown();
    }
  },
  onRightFlip: (down) => {
    if (state.phase !== 'playing' || state.tilted) return;
    if (down) {
      audio.playFlipperUp();
      cycleRolloverLamps(layout, 1);
    } else {
      audio.playFlipperDown();
    }
  },
  onNudge: (dirX) => {
    nudgeTable(state, balls, layout, dirX, audio);
  },
  onToggleAudio: () => {
    const isOn = audio.toggle();
    hud.syncAudioLabel(isOn);
  },
});

// Scale cabinet smoothly if viewport is smaller than 1280x720
function fitCabinetToViewport() {
  const cabinet = document.getElementById('cabinet');
  const scale = Math.min(1, window.innerWidth / 1280, window.innerHeight / 720);
  if (scale < 0.999) {
    cabinet.style.transform = `scale(${scale})`;
    cabinet.style.margin = '0';
  } else {
    cabinet.style.transform = '';
    cabinet.style.margin = '0 auto';
  }
}
window.addEventListener('resize', fitCabinetToViewport);
fitCabinetToViewport();

// Deterministic shot setups for ?shot=cover|flipper|multiball|title&seed=1
function applyDeterministicShot(mode) {
  if (!mode) return false;
  if (mode === 'title') {
    state.phase = 'title';
    state.score = 0;
    state.vaultLocks = 2;
    state.lockLit = true;
    state.kickbackLit = true;
    state.multiplier = 4;
    layout.rollovers[0].lit = true;
    layout.rollovers[1].lit = true;
    layout.rollovers[2].lit = false;
    layout.bumpers[0].pulse = 0.7;
    layout.bumpers[1].pulse = 0.4;
    balls = [makeBall((PLUNGER_WALL_X + CABINET_INNER_RIGHT) / 2, 648)];
    return true;
  }

  state.phase = 'playing';
  state.ballInShooter = false;
  state.scoreLog = [];

  if (mode === 'cover') {
    state.score = 64850;
    state.ballNumber = 2;
    state.multiplier = 4;
    state.comboCount = 3;
    state.rampShots = 4;
    state.vaultLocks = 2;
    state.lockLit = true;
    state.kickbackLit = true;
    state.ballSaveTimer = 9.5;
    state.bonusBase = 8400;
    layout.dropTargets[0].up = false;
    layout.dropTargets[1].up = false;
    layout.dropTargets[2].up = true;
    layout.rollovers[0].lit = true;
    layout.rollovers[1].lit = true;
    layout.rollovers[2].lit = false;
    layout.bumpers[0].pulse = 0.92;
    layout.bumpers[2].pulse = 0.45;
    layout.flippers[0].angle = layout.flippers[0].activeAngle * 0.55;

    const orbital = layout.ramps[0];
    const dist = orbital.totalLength * 0.34;
    const sample = sampleRampPoint(orbital, dist);
    const b1 = makeBall(sample.x, sample.y, sample.tx * orbital.speed, sample.ty * orbital.speed);
    b1.layer = 1;
    b1.ramp = orbital;
    b1.rampDist = dist;
    balls = [b1];

    spawnSparks(state, rng, layout.bumpers[0].x, layout.bumpers[0].y, '#FF9F1C', 20, 220);
    spawnSparks(state, rng, sample.x, sample.y, '#2EC4B6', 14, 150);
    addPopup(state, 122, 92, '+24,000 ORBITAL RAMP 3X', '#2EC4B6');
    addPopup(state, 240, 248, '+3,000 SUN BUMPER', '#FFB703');
    triggerDmdBanner(state, 'ORBITAL RAMP 3X!', '+24,000 SKYWAY COMBO', 5);
    pushScoreLog(state, 'SPINNER X6', 2100, 'gold');
    pushScoreLog(state, 'TARGET R', 4800, 'teal');
    pushScoreLog(state, 'SUN BUMPER', 3000, 'amber');
    pushScoreLog(state, 'LOCK 2 ARMED', 10000, 'gold');
    pushScoreLog(state, 'ORBITAL RAMP 3X', 24000, 'teal');
    return true;
  }

  if (mode === 'flipper') {
    state.score = 41200;
    state.ballNumber = 2;
    state.multiplier = 2;
    state.comboCount = 2;
    state.rampShots = 2;
    state.vaultLocks = 1;
    state.lockLit = true;
    state.kickbackLit = true;
    state.ballSaveTimer = 7.0;
    state.bonusBase = 5200;
    state.tiltMeter = 0.8;
    layout.dropTargets[0].up = false;
    layout.dropTargets[1].up = false;
    layout.dropTargets[2].up = false;
    layout.dropTargets[2].hitFlash = 0.85;
    layout.slingshots[0].pulse = 0.85;
    layout.flippers[1].angle = layout.flippers[1].activeAngle;
    layout.flippers[2].angle = layout.flippers[2].activeAngle;

    const b = makeBall(245, 456, -420, -780);
    balls = [b];
    spawnSparks(state, rng, 102, 386, '#2EC4B6', 18, 210);
    spawnSparks(state, rng, 345, 592, '#F3D06B', 12, 160);
    addPopup(state, 212, 412, '+8,000 DROP TARGET BANK', '#F3D06B');
    triggerDmdBanner(state, 'DROP TARGET BANK', '+8,000 LOCK LIT!', 5);
    pushScoreLog(state, 'MOON BUMPER', 1500, 'amber');
    pushScoreLog(state, 'ECLIPSE RAMP', 15000, 'teal');
    pushScoreLog(state, 'SLINGSHOT', 900, 'amber');
    pushScoreLog(state, 'TARGET C', 2400, 'teal');
    pushScoreLog(state, 'A-R-C BANK CLEAR', 16000, 'gold');
    return true;
  }

  if (mode === 'multiball') {
    state.score = 148650;
    state.ballNumber = 3;
    state.multiplier = 6;
    state.comboCount = 4;
    state.rampShots = 7;
    state.vaultLocks = 3;
    state.multiballActive = true;
    state.jackpotLit = true;
    state.kickbackLit = true;
    state.ballSaveTimer = 11.2;
    state.bonusBase = 16500;
    layout.rollovers[0].lit = true;
    layout.rollovers[1].lit = true;
    layout.rollovers[2].lit = true;
    layout.bumpers[1].pulse = 0.95;
    layout.vault.pulse = 0.8;
    layout.flippers[0].angle = layout.flippers[0].activeAngle * 0.7;

    const eclipse = layout.ramps[1];
    const dist = eclipse.totalLength * 0.23;
    const sample = sampleRampPoint(eclipse, dist);
    const b1 = makeBall(sample.x, sample.y, sample.tx * eclipse.speed, sample.ty * eclipse.speed);
    b1.layer = 1;
    b1.ramp = eclipse;
    b1.rampDist = dist;

    const b2 = makeBall(320, 232, -260, 320);
    const b3 = makeBall(226, 560, 140, 390);
    balls = [b1, b2, b3];

    spawnSparks(state, rng, layout.bumpers[1].x, layout.bumpers[1].y, '#2EC4B6', 24, 240);
    spawnSparks(state, rng, sample.x, sample.y, '#FFB703', 18, 190);
    addPopup(state, 464, 96, '+75,000 3X JACKPOT!', '#FF6B1A');
    addPopup(state, 392, 248, '+4,500 MOON BUMPER', '#2EC4B6');
    triggerDmdBanner(state, 'ECLIPSE MULTIBALL!', '3X RAMP JACKPOT +75,000', 5);
    pushScoreLog(state, 'S-U-N 6X MULT', 24000, 'teal');
    pushScoreLog(state, 'VAULT LOCK 3', 30000, 'gold');
    pushScoreLog(state, 'MOON BUMPER', 4500, 'amber');
    pushScoreLog(state, 'ECLIPSE MULTIBALL', 45000, 'ruby');
    pushScoreLog(state, 'RAMP JACKPOT!', 75000, 'ruby');
    return true;
  }

  return false;
}

const isFrozenShot = applyDeterministicShot(shotMode);

function handleBallDrain(ballIndex) {
  balls.splice(ballIndex, 1);

  if (state.ballSaveTimer > 0 && !state.tilted) {
    audio.playKickback();
    const savedBall = makeBall((PLUNGER_WALL_X + CABINET_INNER_RIGHT) / 2, 648, 0, -1180);
    balls.push(savedBall);
    state.ballInShooter = false;
    triggerDmdBanner(state, 'BALL SAVED!', 'AUTO-RELAUNCH', 2.0);
    pushScoreLog(state, 'BALL SAVE', 0, 'teal');
    return;
  }

  if (balls.length === 1 && state.multiballActive) {
    state.multiballActive = false;
    state.jackpotLit = false;
    state.vaultLocks = 0;
  }

  if (balls.length > 0) return;

  // All balls drained for current turn
  audio.playDrain();
  const endBonus = state.tilted ? 0 : state.bonusBase * state.multiplier;
  if (endBonus > 0) {
    state.score += endBonus;
    if (state.score > state.highScore) state.highScore = state.score;
    pushScoreLog(state, `END BONUS ${state.multiplier}X`, endBonus, 'gold');
  }

  if (state.ballNumber < state.totalBalls) {
    state.ballNumber += 1;
    state.multiplier = 1;
    state.bonusBase = 1000;
    state.comboCount = 0;
    state.tilted = false;
    state.tiltMeter = 0;
    state.multiballActive = false;
    state.jackpotLit = false;
    state.ballInShooter = true;
    balls = [makeBall((PLUNGER_WALL_X + CABINET_INNER_RIGHT) / 2, 648)];
    triggerDmdBanner(state, `BALL ${state.ballNumber} READY`, 'PULL PLUNGER TO LAUNCH', 2.6);
  } else {
    state.phase = 'gameover';
    state.highScores = saveHighScore(state.score);
    state.highScore = state.highScores[0]?.score ?? state.highScore;
    triggerDmdBanner(state, 'GAME OVER', `FINAL ${state.score.toLocaleString()}`, 4.0);
  }
}

let simTime = 1.4;
let lastFrameTime = performance.now();
let accumulator = 0;

function tick(now) {
  const rawDt = Math.min(0.05, Math.max(0, (now - lastFrameTime) / 1000));
  lastFrameTime = now;

  if (!isFrozenShot) {
    accumulator += rawDt;
    while (accumulator >= FIXED_DT) {
      simTime += FIXED_DT;

      if (state.phase === 'title') {
        // Gentle attract-mode light animation
        const idx = Math.floor(simTime * 3) % 3;
        layout.rollovers.forEach((r, i) => {
          r.lit = i === idx;
        });
      } else if (state.phase === 'playing') {
        if (state.ballSaveTimer > 0) state.ballSaveTimer = Math.max(0, state.ballSaveTimer - FIXED_DT);
        if (state.comboTimer > 0) {
          state.comboTimer = Math.max(0, state.comboTimer - FIXED_DT);
          if (state.comboTimer === 0) state.comboCount = 0;
        }
        if (state.dmdBannerTimer > 0) state.dmdBannerTimer = Math.max(0, state.dmdBannerTimer - FIXED_DT);
        if (state.tiltMeter > 0 && !state.tilted) {
          state.tiltMeter = Math.max(0, state.tiltMeter - FIXED_DT * 0.25);
        }
        if (state.shakeTime > 0) state.shakeTime = Math.max(0, state.shakeTime - FIXED_DT);

        const events = [];
        stepPhysics({ balls, layout, state, input, dt: FIXED_DT, rng, events });
        processEvents({
          events,
          state,
          layout,
          balls,
          rng,
          audio,
          onSpawnBall: spawnBonusBalls,
        });

        for (let i = balls.length - 1; i >= 0; i--) {
          if (balls[i].y > 736) {
            handleBallDrain(i);
          }
        }
      }

      // Decay popups & sparks
      for (let i = state.floatingPopups.length - 1; i >= 0; i--) {
        const p = state.floatingPopups[i];
        p.y -= 24 * FIXED_DT;
        p.life -= FIXED_DT;
        if (p.life <= 0) state.floatingPopups.splice(i, 1);
      }
      for (let i = state.sparks.length - 1; i >= 0; i--) {
        const s = state.sparks[i];
        s.x += s.vx * FIXED_DT;
        s.y += s.vy * FIXED_DT;
        s.vy += 260 * FIXED_DT;
        s.life -= FIXED_DT;
        if (s.life <= 0) state.sparks.splice(i, 1);
      }

      accumulator -= FIXED_DT;
    }
  }

  tableRenderer.render({ layout, balls, state, time: simTime });
  dmdRenderer.update(state, simTime);
  hud.update(state, layout);

  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
