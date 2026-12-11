import * as THREE from '../vendor/three.module.min.js';
import { CABINET_INNER_RIGHT, FIXED_DT, PLUNGER_WALL_X } from './config.js';
import { createRng } from './rng.js';
import { createTableGeometry, sampleRampPoint3D } from './tableGeometry.js';
import { stepPhysics } from './physicsEngine.js';
import {
  addPopup,
  addShockwave,
  createGameState,
  cycleRolloverLamps,
  nudgeTable,
  processEvents,
  pushScoreLog,
  saveHighScore,
  spawnSparks,
  triggerDmdBanner,
} from './rulesEngine.js';
import { createSoundEngine } from './soundEngine.js';
import { buildPlayfieldTextures } from './playfieldArt.js';
import { buildPinballScene } from './sceneBuilder.js';
import { createVfxSystem } from './vfxSystem.js';
import { createCameraRig } from './cameraRig.js';
import { createDmdDisplay } from './dmdDisplay.js';
import { createHudController } from './hudController.js';
import { createInputController } from './inputController.js';

const params = new URLSearchParams(window.location.search);
const shotMode = params.get('shot');
const seedVal = Number(params.get('seed') ?? '1') || 1;

const rng = createRng(seedVal);
const layout = createTableGeometry();
const state = createGameState();
const audio = createSoundEngine();

const glCanvas = document.getElementById('gl-canvas');
const calloutLayer = document.getElementById('callout-layer');
const dmdCanvas = document.getElementById('dmd-canvas');
const plungerCanvas = document.getElementById('plunger-canvas');
const plungerInteractive = document.getElementById('plunger-interactive');

// Three.js WebGL2 Renderer
const renderer = new THREE.WebGLRenderer({
  canvas: glCanvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(41, 1280 / 720, 0.2, 80);

const textures = buildPlayfieldTextures();
const pinball3d = buildPinballScene({ scene, layout, textures });
const vfx = createVfxSystem({ scene, camera, overlayContainer: calloutLayer });
const cameraRig = createCameraRig(camera);
const dmdDisplay = createDmdDisplay(dmdCanvas, plungerCanvas);

function resizeViewport() {
  const w = window.innerWidth || 1280;
  const h = window.innerHeight || 720;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
resizeViewport();
window.addEventListener('resize', resizeViewport);

function makeBall(x, y, vx = 0, vy = 0, z = 0) {
  return {
    x,
    y,
    z,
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
    trail: [],
  };
}

function seedTrail(ball, steps = 12, stepDt = 0.008) {
  ball.trail = [];
  for (let i = 0; i < steps; i++) {
    ball.trail.push({
      x: ball.x - ball.vx * stepDt * i,
      y: ball.y - ball.vy * stepDt * i,
      z: Math.max(0, (ball.z ?? 0) - i * 0.4),
    });
  }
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
  state.bumperHits = 0;
  state.vaultLocks = 0;
  state.lockLit = false;
  state.multiballActive = false;
  state.wizardModeActive = false;
  state.jackpotLit = false;
  state.kickbackLit = true;
  state.ballSaveTimer = 0;
  state.skillShotTimer = 0;
  state.petals = { solar: false, lunar: false, comet: false, astral: false };
  state.ballInShooter = true;
  state.plungerCharge = 0;
  state.tiltMeter = 0;
  state.tilted = false;
  state.scoreLog = [];
  state.floatingPopups = [];
  state.sparks = [];
  state.shockwaves = [];

  for (const t of layout.dropTargets) {
    t.up = true;
    t.dropAnim = 0;
  }
  for (const st of layout.standupTargets) {
    st.lit = false;
    st.hitFlash = 0;
  }
  layout.captiveBall.progress = 0;
  layout.captiveBall.vel = 0;
  layout.captiveBall.bellPulse = 0;
  layout.rollovers[0].lit = true;
  layout.rollovers[1].lit = false;
  layout.rollovers[2].lit = false;

  balls = [makeBall((PLUNGER_WALL_X + CABINET_INNER_RIGHT) / 2, 648)];
  triggerDmdBanner(state, 'BALL 1 READY', 'HOLD SPACE TO LAUNCH', 2.4);
  pushScoreLog(state, 'GAME STARTED', 0, 'teal');
}

const hud = createHudController({
  onStartClick: () => {
    audio.unlock();
    resetPlayfieldForNewGame();
  },
  onToggleAudio: () => {
    const on = audio.toggle();
    hud.syncAudioButton(on);
  },
  onCycleCamera: () => {
    cameraRig.cyclePreset(state);
  },
});
hud.syncAudioButton(audio.isEnabled());

const input = createInputController({
  stageElement: glCanvas,
  plungerElement: plungerInteractive,
  onUnlockAudio: () => audio.unlock(),
  onLeftFlip: (down) => {
    if (down) {
      audio.playFlipperUp();
      cycleRolloverLamps(layout.rollovers, -1);
    } else {
      audio.playFlipperDown();
    }
  },
  onRightFlip: (down) => {
    if (down) {
      audio.playFlipperUp();
      cycleRolloverLamps(layout.rollovers, 1);
    } else {
      audio.playFlipperDown();
    }
  },
  onNudge: (dirX) => nudgeTable(state, balls, dirX, -0.65, audio),
  onToggleAudio: () => {
    const on = audio.toggle();
    hud.syncAudioButton(on);
  },
  onCycleCamera: () => cameraRig.cyclePreset(state),
  onStartIfOverlay: () => {
    if (state.phase === 'title' || state.phase === 'gameover') {
      resetPlayfieldForNewGame();
      return true;
    }
    return false;
  },
});

function applyDeterministicShot(mode) {
  if (!mode) return false;
  cameraRig.setShotCamera(mode);

  if (mode === 'title') {
    state.phase = 'title';
    state.score = 0;
    state.vaultLocks = 2;
    state.lockLit = true;
    state.multiplier = 4;
    state.kickbackLit = true;
    state.petals = { solar: true, lunar: true, comet: false, astral: false };
    layout.rollovers[1].lit = true;
    layout.bumpers[0].pulse = 0.65;
    layout.bumpers[1].pulse = 0.45;
    balls = [makeBall((PLUNGER_WALL_X + CABINET_INNER_RIGHT) / 2, 648)];
    pushScoreLog(state, 'ECLIPSE JACKPOT', 50000, 'ruby');
    pushScoreLog(state, 'VAULT LOCK BONUS', 10000, 'gold');
    pushScoreLog(state, 'ORBITAL RAMP', 6000, 'teal');
    return true;
  }

  state.phase = 'playing';
  state.ballInShooter = false;

  if (mode === 'cover') {
    state.score = 184650;
    state.ballNumber = 2;
    state.multiplier = 4;
    state.comboCount = 3;
    state.rampShots = 4;
    state.vaultLocks = 2;
    state.lockLit = true;
    state.kickbackLit = true;
    state.ballSaveTimer = 9.5;
    state.petals = { solar: true, lunar: true, comet: false, astral: false };
    layout.rollovers[0].lit = true;
    layout.rollovers[1].lit = true;
    layout.bumpers[0].pulse = 0.9;
    layout.bumpers[2].pulse = 0.45;
    layout.vault.pulse = 0.85;
    layout.dropTargets[0].up = false;
    layout.dropTargets[0].dropAnim = 1;

    const orbital = layout.ramps[0];
    const dist = orbital.totalLength * 0.66;
    const sample = sampleRampPoint3D(orbital, dist);
    const b = makeBall(sample.x, sample.y, sample.tx * orbital.speed, sample.ty * orbital.speed, sample.z);
    b.layer = 1;
    b.ramp = orbital;
    b.rampDist = dist;
    seedTrail(b, 14, 0.0115);
    balls = [b];

    addShockwave(state, layout.bumpers[0].x, layout.bumpers[0].y, '#FF9E1B', 96, 4);
    state.shockwaves[0].life = 0.24;
    addShockwave(state, sample.x, sample.y, '#2BF0DF', 58, sample.z + 2);
    state.shockwaves[1].life = 0.28;
    spawnSparks(state, rng, layout.bumpers[0].x, layout.bumpers[0].y, '#FF9E1B', 30, 260, 18);
    spawnSparks(state, rng, sample.x, sample.y, '#52FFF6', 28, 220, sample.z + 10);
    addPopup(state, 166, 250, '+24,000 ORBITAL RAMP 3X', '#2BF0DF', 74);
    triggerDmdBanner(state, 'ORBITAL RAMP 3X!', 'VAULT LOCK LIT • +24,000', 5);
    pushScoreLog(state, 'ORBITAL RAMP 3X', 24000, 'teal');
    pushScoreLog(state, 'SOLAR PETAL LIT', 10000, 'gold');
    pushScoreLog(state, 'SUN BUMPER', 3000, 'amber');
    pushScoreLog(state, 'SPINNER X6', 2100, 'amber');
    return true;
  }

  if (mode === 'flipper') {
    state.score = 84200;
    state.ballNumber = 2;
    state.multiplier = 4;
    state.comboCount = 2;
    state.rampShots = 3;
    state.vaultLocks = 2;
    state.lockLit = true;
    state.kickbackLit = true;
    state.ballSaveTimer = 10.4;
    state.petals = { solar: true, lunar: true, comet: false, astral: true };
    layout.rollovers[0].lit = true;
    layout.dropTargets[0].up = false;
    layout.dropTargets[0].dropAnim = 1;
    layout.dropTargets[1].up = false;
    layout.dropTargets[1].dropAnim = 1;
    layout.dropTargets[2].up = false;
    layout.dropTargets[2].dropAnim = 1;
    layout.standupTargets[0].lit = true;
    layout.standupTargets[1].lit = true;
    layout.standupTargets[2].hitFlash = 0.9;
    layout.captiveBall.progress = 0.88;
    layout.captiveBall.bellPulse = 0.95;
    layout.flippers[0].angle = layout.flippers[0].activeAngle * 0.88;
    layout.flippers[0].angularVel = -19;
    layout.vault.pulse = 0.9;

    const b = makeBall(256, 488, 320, -760, 0);
    seedTrail(b, 14, 0.008);
    balls = [b];

    addShockwave(state, 246, 588, '#FFE082', 64, 4);
    state.shockwaves[0].life = 0.28;
    addShockwave(state, layout.captiveBall.endX, layout.captiveBall.endY, '#FFE082', 78, 4);
    state.shockwaves[1].life = 0.24;
    spawnSparks(state, rng, 250, 594, '#FFE082', 24, 230, 14);
    spawnSparks(state, rng, layout.captiveBall.endX, layout.captiveBall.endY, '#FFE082', 22, 210, 18);
    addPopup(state, 396, 368, '+60,000 CHRONO BELL • AIM O-R-B', '#FFE082', 34);
    triggerDmdBanner(state, 'CHRONO BELL 4X!', 'FLIPPER COMBO +60,000', 5);
    pushScoreLog(state, 'CHRONO BELL 4X', 60000, 'gold');
    pushScoreLog(state, 'A-R-C BANK CLEAR', 16000, 'teal');
    pushScoreLog(state, 'STANDUP O-R', 6000, 'amber');
    return true;
  }

  if (mode === 'multiball') {
    state.score = 384900;
    state.ballNumber = 3;
    state.multiplier = 8;
    state.comboCount = 6;
    state.rampShots = 9;
    state.vaultLocks = 3;
    state.multiballActive = true;
    state.wizardModeActive = true;
    state.jackpotLit = true;
    state.kickbackLit = true;
    state.ballSaveTimer = 14.2;
    state.petals = { solar: true, lunar: true, comet: true, astral: true };
    layout.rollovers.forEach((r) => (r.lit = true));
    layout.bumpers[1].pulse = 1.0;
    layout.bumpers[0].pulse = 0.65;
    layout.bumpers[2].pulse = 0.75;
    layout.captiveBall.progress = 0.95;
    layout.captiveBall.bellPulse = 1.0;
    layout.standupTargets.forEach((st) => (st.lit = true));
    layout.vault.pulse = 0.95;
    layout.flippers[1].angle = layout.flippers[1].activeAngle * 0.78;
    layout.flippers[1].angularVel = 18;

    const eclipse = layout.ramps[1];
    const dist = eclipse.totalLength * 0.48;
    const sample = sampleRampPoint3D(eclipse, dist);
    const b1 = makeBall(sample.x, sample.y, sample.tx * eclipse.speed, sample.ty * eclipse.speed, sample.z);
    b1.layer = 1;
    b1.ramp = eclipse;
    b1.rampDist = dist;
    seedTrail(b1, 14, 0.008);

    const b2 = makeBall(252, 344, -240, 360, 0);
    seedTrail(b2, 13, 0.008);

    const b3 = makeBall(376, 392, 180, -390, 0);
    seedTrail(b3, 13, 0.008);

    const b4 = makeBall(226, 520, -160, 420, 0);
    seedTrail(b4, 13, 0.008);
    balls = [b1, b2, b3, b4];

    addShockwave(state, layout.bumpers[1].x, layout.bumpers[1].y, '#2BF0DF', 92, 4);
    state.shockwaves[0].life = 0.24;
    addShockwave(state, 300, 428, '#FF2A4B', 148, 4);
    state.shockwaves[1].life = 0.26;
    spawnSparks(state, rng, layout.bumpers[1].x, layout.bumpers[1].y, '#2BF0DF', 28, 260, 20);
    spawnSparks(state, rng, sample.x, sample.y, '#FF6D1A', 24, 220, sample.z + 10);
    addPopup(state, 438, 152, '+150,000 SUPER JACKPOT!', '#FF6D1A', 76);
    addPopup(state, 362, 268, '+36,000 MOON HIT', '#2BF0DF', 36);
    triggerDmdBanner(state, 'GRAND ECLIPSE 8X!', '4-BALL FRENZY • +150,000', 5);
    pushScoreLog(state, 'SUPER JACKPOT', 150000, 'ruby');
    pushScoreLog(state, 'GRAND ECLIPSE 8X', 40000, 'ruby');
    pushScoreLog(state, 'CHRONO BELL 8X', 120000, 'gold');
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

  if (balls.length === 1 && (state.multiballActive || state.wizardModeActive)) {
    state.multiballActive = false;
    state.wizardModeActive = false;
    state.jackpotLit = false;
    state.vaultLocks = 0;
  }

  if (balls.length > 0) return;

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
    state.wizardModeActive = false;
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
        const idx = Math.floor(simTime * 3) % 3;
        layout.rollovers.forEach((r, i) => {
          r.lit = i === idx;
        });
      } else if (state.phase === 'playing') {
        if (state.ballSaveTimer > 0) state.ballSaveTimer = Math.max(0, state.ballSaveTimer - FIXED_DT);
        if (state.skillShotTimer > 0) state.skillShotTimer = Math.max(0, state.skillShotTimer - FIXED_DT);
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

      for (let i = state.floatingPopups.length - 1; i >= 0; i--) {
        const p = state.floatingPopups[i];
        p.y -= 20 * FIXED_DT;
        p.life -= FIXED_DT;
        if (p.life <= 0) state.floatingPopups.splice(i, 1);
      }
      for (let i = state.sparks.length - 1; i >= 0; i--) {
        const s = state.sparks[i];
        s.x += s.vx * FIXED_DT;
        s.y += s.vy * FIXED_DT;
        s.z = Math.max(0, (s.z ?? 10) + (s.vz ?? 0) * FIXED_DT);
        s.vz = (s.vz ?? 0) - 480 * FIXED_DT;
        s.life -= FIXED_DT;
        if (s.life <= 0) state.sparks.splice(i, 1);
      }
      for (let i = state.shockwaves.length - 1; i >= 0; i--) {
        const wv = state.shockwaves[i];
        wv.life -= FIXED_DT;
        if (wv.life <= 0) state.shockwaves.splice(i, 1);
      }

      accumulator -= FIXED_DT;
    }
  }

  pinball3d.sync({ layout, balls, state, time: simTime, dt: isFrozenShot ? 0 : FIXED_DT });
  cameraRig.update(isFrozenShot ? 1 : rawDt, balls, state, rng);
  renderer.render(scene, camera);

  vfx.sync({
    balls,
    state,
    width: window.innerWidth || 1280,
    height: window.innerHeight || 720,
  });
  dmdDisplay.update(state, simTime);
  hud.update(state, layout);

  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
