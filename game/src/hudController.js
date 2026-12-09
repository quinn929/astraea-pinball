import { OBSERVATORY_PETALS } from './config.js';

/**
 * Updates the compact floating HUD plaques, telemetry log, and showcase title card.
 */
export function createHudController({ onStartClick, onToggleAudio, onCycleCamera }) {
  const els = {
    lock1: document.getElementById('lock-lamp-1'),
    lock2: document.getElementById('lock-lamp-2'),
    lock3: document.getElementById('lock-lamp-3'),
    pillKickback: document.getElementById('pill-kickback'),
    pillBallSave: document.getElementById('pill-ballsave'),
    pillMultiball: document.getElementById('pill-multiball'),
    multBadge: document.getElementById('hud-mult-badge'),
    ballBadge: document.getElementById('hud-ball-badge'),
    highScore: document.getElementById('hud-highscore'),
    missionTitle: document.getElementById('mission-title'),
    missionPetals: document.getElementById('mission-petals'),
    scoreLogList: document.getElementById('score-log-list'),
    camLabel: document.getElementById('cam-label'),
    overlayCard: document.getElementById('overlay-card'),
    overlayHeading: document.getElementById('overlay-heading'),
    overlaySubtitle: document.getElementById('overlay-subtitle'),
    finalScoreBox: document.getElementById('final-score-box'),
    finalScoreValue: document.getElementById('final-score-value'),
    finalStatsLine: document.getElementById('final-stats-line'),
    highScoresList: document.getElementById('high-scores-list'),
    startBtn: document.getElementById('start-btn'),
    audioBtn: document.getElementById('audio-btn'),
    camBtn: document.getElementById('cam-btn'),
  };

  els.startBtn?.addEventListener('click', () => onStartClick());
  els.audioBtn?.addEventListener('click', () => onToggleAudio());
  els.camBtn?.addEventListener('click', () => onCycleCamera());

  return {
    syncAudioButton(enabled) {
      if (els.audioBtn) els.audioBtn.textContent = enabled ? 'SFX: ON' : 'SFX: OFF';
    },

    update(state, layout) {
      const locksLit = state.multiballActive ? 3 : state.vaultLocks;
      els.lock1?.classList.toggle('lit', locksLit >= 1);
      els.lock2?.classList.toggle('lit', locksLit >= 2);
      els.lock3?.classList.toggle('lit', locksLit >= 3);

      els.pillKickback?.classList.toggle('active-teal', state.kickbackLit);
      els.pillBallSave?.classList.toggle('active-amber', state.ballSaveTimer > 0);
      els.pillMultiball?.classList.toggle('active-ruby', state.multiballActive || state.wizardModeActive);

      if (els.multBadge) els.multBadge.textContent = `${state.multiplier}X`;
      if (els.ballBadge) els.ballBadge.textContent = `BALL ${state.ballNumber}/${state.totalBalls}`;
      if (els.highScore) els.highScore.textContent = state.highScore.toLocaleString();
      if (els.camLabel) els.camLabel.textContent = (state.cameraPreset || 'player').toUpperCase();

      if (els.missionTitle) {
        if (state.wizardModeActive) {
          els.missionTitle.textContent = 'GRAND ECLIPSE 4-BALL FRENZY!';
        } else if (state.multiballActive) {
          els.missionTitle.textContent = 'ECLIPSE MULTIBALL • 3X JACKPOT';
        } else if (state.lockLit) {
          els.missionTitle.textContent = `SHOOT VAULT HOLE (${state.vaultLocks}/3)`;
        } else {
          const arcLeft = layout.dropTargets.filter((t) => t.up).length;
          els.missionTitle.textContent =
            arcLeft > 0 ? `DROP A-R-C BANK (${3 - arcLeft}/3)` : 'CHAIN ORBITAL & ECLIPSE RAMPS';
        }
      }

      if (els.missionPetals) {
        const html = OBSERVATORY_PETALS.map(
          (p) =>
            `<span class="petal-chip ${state.petals[p.id] ? 'lit' : ''}" style="--chip-col:${p.color}">${p.label}</span>`,
        ).join('');
        if (els.missionPetals.dataset.last !== html) {
          els.missionPetals.dataset.last = html;
          els.missionPetals.innerHTML = html;
        }
      }

      if (els.scoreLogList) {
        const rows = state.scoreLog
          .slice(0, 4)
          .map(
            (e) =>
              `<li class="tone-${e.tone}"><span>${e.tag}</span><strong>${
                e.pts > 0 ? `+${e.pts.toLocaleString()}` : 'ACTIVE'
              }</strong></li>`,
          )
          .join('');
        if (els.scoreLogList.dataset.last !== rows) {
          els.scoreLogList.dataset.last = rows;
          els.scoreLogList.innerHTML = rows;
        }
      }

      const isOverlay = state.phase === 'title' || state.phase === 'gameover';
      document.body.classList.toggle('phase-overlay', isOverlay);

      if (state.phase === 'title') {
        els.overlayCard?.classList.remove('overlay-hidden');
        if (els.overlayHeading) els.overlayHeading.textContent = 'CLOCKWORK PINBALL';
        if (els.overlaySubtitle) {
          els.overlaySubtitle.textContent = '3D Orrery Brass Hardware • 480Hz Physics • 4-Ball Wizard Mode';
        }
        els.finalScoreBox?.classList.add('hidden');
        if (els.startBtn) els.startBtn.textContent = 'LAUNCH BALL';
      } else if (state.phase === 'gameover') {
        els.overlayCard?.classList.remove('overlay-hidden');
        if (els.overlayHeading) els.overlayHeading.textContent = 'OBSERVATION COMPLETE';
        if (els.overlaySubtitle) els.overlaySubtitle.textContent = 'Final Telemetry Recorded';
        els.finalScoreBox?.classList.remove('hidden');
        if (els.finalScoreValue) els.finalScoreValue.textContent = state.score.toLocaleString();
        if (els.finalStatsLine) {
          els.finalStatsLine.textContent = `Ramps: ${state.rampShots} • Best Combo: ${state.bestCombo}X`;
        }
        if (els.startBtn) els.startBtn.textContent = 'PLAY AGAIN';
      } else {
        els.overlayCard?.classList.add('overlay-hidden');
      }

      if (els.highScoresList) {
        const hsHtml = state.highScores
          .map(
            (row, idx) =>
              `<li><span>${idx + 1}. ${row.name}</span><strong>${row.score.toLocaleString()}</strong></li>`,
          )
          .join('');
        if (els.highScoresList.dataset.last !== hsHtml) {
          els.highScoresList.dataset.last = hsHtml;
          els.highScoresList.innerHTML = hsHtml;
        }
      }
    },
  };
}
