/**
 * Synchronizes the Left Mission Glass, Telemetry Score Log, High Score Board,
 * and Title / Game-Over overlay with current game state.
 */
export function createHudController({ onStartGame, onToggleAudio }) {
  const lockLamps = [
    document.getElementById('lock-lamp-1'),
    document.getElementById('lock-lamp-2'),
    document.getElementById('lock-lamp-3'),
  ];
  const pillKickback = document.getElementById('pill-kickback');
  const pillBallSave = document.getElementById('pill-ballsave');
  const pillMultiball = document.getElementById('pill-multiball');

  const multSteps = [
    { val: 1, el: document.getElementById('mult-1') },
    { val: 2, el: document.getElementById('mult-2') },
    { val: 4, el: document.getElementById('mult-4') },
    { val: 6, el: document.getElementById('mult-6') },
    { val: 8, el: document.getElementById('mult-8') },
  ];

  const hudCombo = document.getElementById('hud-combo');
  const hudBonus = document.getElementById('hud-bonus');
  const missionTitle = document.getElementById('mission-title');
  const missionDesc = document.getElementById('mission-desc');
  const indArcVal = document.getElementById('ind-arc-val');
  const indSunVal = document.getElementById('ind-sun-val');
  const indRampsVal = document.getElementById('ind-ramps-val');

  const dmdBallBadge = document.getElementById('dmd-ball-badge');
  const dmdHighscore = document.getElementById('dmd-highscore');
  const scoreLogList = document.getElementById('score-log-list');
  const tiltStatusLabel = document.getElementById('tilt-status-label');
  const plungerPowerLabel = document.getElementById('plunger-power-label');

  const overlayCard = document.getElementById('overlay-card');
  const overlayHeading = document.getElementById('overlay-heading');
  const overlaySubtitle = document.getElementById('overlay-subtitle');
  const gameoverStats = document.getElementById('overlay-gameover-stats');
  const finalScoreVal = document.getElementById('final-score-val');
  const finalComboVal = document.getElementById('final-combo-val');
  const highscoreList = document.getElementById('highscore-list');
  const btnLaunch = document.getElementById('btn-launch');
  const btnSound = document.getElementById('btn-sound');
  const a11yStatus = document.getElementById('a11y-status');

  btnLaunch.addEventListener('click', () => onStartGame());
  btnSound.addEventListener('click', () => {
    const isOn = onToggleAudio();
    btnSound.textContent = `AUDIO: ${isOn ? 'ON' : 'OFF'}`;
  });

  let lastLogSignature = null;
  let lastOverlaySignature = '';

  function renderScoreLog(scoreLog) {
    const sig = scoreLog.map((e) => `${e.tag}:${e.pts}`).join('|');
    if (sig === lastLogSignature) return;
    lastLogSignature = sig;

    scoreLogList.innerHTML = '';
    if (scoreLog.length === 0) {
      const defaults = [
        { tag: 'ECLIPSE JACKPOT', pts: 25000, tone: 'ruby' },
        { tag: 'VAULT LOCK BONUS', pts: 10000, tone: 'gold' },
        { tag: 'A-R-C BANK CLEAR', pts: 8000, tone: 'teal' },
        { tag: 'ECLIPSE RAMP', pts: 7500, tone: 'amber' },
        { tag: 'ORBITAL RAMP', pts: 6000, tone: 'teal' },
      ];
      for (const entry of defaults) {
        const li = document.createElement('li');
        li.className = `tone-${entry.tone}`;
        li.innerHTML = `<span class="log-tag">${entry.tag}</span><span class="log-pts">${entry.pts.toLocaleString()}+</span>`;
        scoreLogList.appendChild(li);
      }
      return;
    }
    for (const entry of scoreLog) {
      const li = document.createElement('li');
      li.className = `tone-${entry.tone}`;
      const tagSpan = document.createElement('span');
      tagSpan.className = 'log-tag';
      tagSpan.textContent = entry.tag;
      const ptsSpan = document.createElement('span');
      ptsSpan.className = 'log-pts';
      ptsSpan.textContent = entry.pts > 0 ? `+${entry.pts.toLocaleString()}` : '---';
      li.appendChild(tagSpan);
      li.appendChild(ptsSpan);
      scoreLogList.appendChild(li);
    }
  }

  function renderHighScores(scores) {
    highscoreList.innerHTML = '';
    scores.slice(0, 5).forEach((row, idx) => {
      const li = document.createElement('li');
      if (idx === 0) li.className = 'top-rank';
      const left = document.createElement('span');
      left.textContent = `${idx + 1}. ${row.name}`;
      const right = document.createElement('span');
      right.textContent = row.score.toLocaleString('en-US');
      li.appendChild(left);
      li.appendChild(right);
      highscoreList.appendChild(li);
    });
  }

  return {
    syncAudioLabel(isOn) {
      btnSound.textContent = `AUDIO: ${isOn ? 'ON' : 'OFF'}`;
    },
    update(state, layout) {
      // Lock lamps
      for (let i = 0; i < 3; i++) {
        const el = lockLamps[i];
        el.classList.toggle('lit', i < state.vaultLocks);
        el.classList.toggle('ready', i === state.vaultLocks && state.lockLit);
      }

      pillKickback.className = `status-pill ${state.kickbackLit ? 'on-teal' : ''}`;
      pillBallSave.className = `status-pill ${state.ballSaveTimer > 0 ? 'on-amber' : ''}`;
      pillMultiball.className = `status-pill ${state.multiballActive ? 'on-ruby' : ''}`;

      for (const step of multSteps) {
        step.el.classList.toggle('active', state.multiplier === step.val);
      }

      hudCombo.textContent = `${state.comboCount}X`;
      hudBonus.textContent = state.bonusBase.toLocaleString('en-US');

      const arcDone = layout.dropTargets.filter((t) => !t.up).length;
      const sunDone = layout.rollovers.filter((r) => r.lit).length;
      indArcVal.textContent = `${arcDone}/3`;
      indSunVal.textContent = `${sunDone}/3`;
      indRampsVal.textContent = `${state.rampShots}`;

      if (state.multiballActive) {
        missionTitle.textContent = 'ECLIPSE MULTIBALL ACTIVE!';
        missionDesc.textContent = 'Shoot either Elevated Ramp for 3X Jackpots while keeping all 3 balls alive!';
      } else if (state.lockLit) {
        missionTitle.textContent = 'VAULT LOCK IS LIT!';
        missionDesc.textContent = `Shoot the Celestial Vault hole (${state.vaultLocks}/3) to lock a ball toward Multiball.`;
      } else {
        missionTitle.textContent = 'IGNITE A-R-C & ORBITAL RAMPS';
        missionDesc.textContent = 'Drop A-R-C targets to light Kickback & Vault Lock, or chain elevated Ramps.';
      }

      dmdBallBadge.textContent = state.phase === 'gameover'
        ? 'GAME OVER'
        : `BALL ${state.ballNumber} / ${state.totalBalls}`;
      dmdHighscore.textContent = state.highScore.toLocaleString('en-US').padStart(7, '0');

      renderScoreLog(state.scoreLog);

      if (state.tilted) {
        tiltStatusLabel.textContent = 'TILT! LOCKED';
        tiltStatusLabel.className = 'tilt-ok danger';
      } else if (state.tiltMeter >= 1.5) {
        tiltStatusLabel.textContent = 'DANGER! STEADY';
        tiltStatusLabel.className = 'tilt-ok warn';
      } else {
        tiltStatusLabel.textContent = 'PLUMB LEVEL';
        tiltStatusLabel.className = 'tilt-ok';
      }

      if (state.ballInShooter) {
        const pct = Math.round(state.plungerCharge * 100);
        plungerPowerLabel.textContent = pct > 4 ? `POWER ${pct}%` : 'PULL TO LAUNCH';
      } else {
        plungerPowerLabel.textContent = 'BALL IN PLAY';
      }

      // Overlay card visibility
      const overlaySig = `${state.phase}:${state.score}:${state.highScore}`;
      if (overlaySig !== lastOverlaySignature) {
        lastOverlaySignature = overlaySig;
        if (state.phase === 'playing') {
          overlayCard.classList.add('overlay-hidden');
        } else {
          overlayCard.classList.remove('overlay-hidden');
          renderHighScores(state.highScores);
          if (state.phase === 'gameover') {
            overlayHeading.textContent = 'OBSERVATORY SESSION COMPLETE';
            overlaySubtitle.textContent = 'Your score has been recorded in the Clockwork Ledger.';
            gameoverStats.classList.remove('hidden');
            finalScoreVal.textContent = state.score.toLocaleString('en-US');
            finalComboVal.textContent = `${state.bestCombo}X`;
            btnLaunch.textContent = 'PLAY AGAIN';
          } else {
            overlayHeading.textContent = 'CLOCKWORK PINBALL';
            overlaySubtitle.textContent = 'Precision Brass Mechanics • Elevated Starlight Ramps • 3-Ball Eclipse Multiball';
            gameoverStats.classList.add('hidden');
            btnLaunch.textContent = 'LAUNCH BALL';
          }
        }
        a11yStatus.textContent = `${state.phase}, score ${state.score}, ball ${state.ballNumber}`;
      }
    },
  };
}
