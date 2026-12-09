/**
 * Crisp high-contrast Amber LED Dot Matrix Display (DMD) and analog plunger gauge.
 */
export function createDmdDisplay(dmdCanvas, plungerCanvas) {
  const ctx = dmdCanvas.getContext('2d');
  const pctx = plungerCanvas?.getContext('2d');

  function drawDotGrid() {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    for (let y = 0; y < dmdCanvas.height; y += 3) {
      ctx.fillRect(0, y, dmdCanvas.width, 1);
    }
    for (let x = 0; x < dmdCanvas.width; x += 3) {
      ctx.fillRect(x, 0, 1, dmdCanvas.height);
    }
  }

  return {
    update(state, time) {
      const w = dmdCanvas.width;
      const h = dmdCanvas.height;

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#140803');
      bg.addColorStop(1, '#090302');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.fillStyle = '#FFB703';
      ctx.shadowColor = '#FF6D1A';
      ctx.shadowBlur = 12;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const scoreNum = Math.max(0, Math.floor(state.score));
      const scoreText = scoreNum === 0 ? '000,000' : scoreNum.toLocaleString('en-US');
      ctx.font = '800 34px ui-monospace, Menlo, Consolas, monospace';
      ctx.fillText(scoreText, w * 0.5, 32);

      let headline = state.dmdBannerText;
      let subline = state.dmdSubText;
      if (state.dmdBannerTimer <= 0) {
        if (state.phase === 'title') {
          headline = 'ASTRAEA ORRERY';
          subline = 'PRESS SPACE TO LAUNCH';
        } else if (state.wizardModeActive) {
          headline = 'GRAND ECLIPSE!';
          subline = `4-BALL WIZARD • ${state.multiplier}X`;
        } else if (state.multiballActive) {
          headline = 'ECLIPSE MULTIBALL!';
          subline = `SHOOT RAMPS • ${state.multiplier}X JACKPOT`;
        } else if (state.ballInShooter) {
          headline = `BALL ${state.ballNumber} READY`;
          subline = `SKILL SHOT: HIT "${state.skillShotId}"`;
        } else {
          headline = state.lockLit ? 'VAULT LOCK IS LIT' : `PLAYFIELD ${state.multiplier}X`;
          subline = `COMBO ${state.comboCount}X • RAMPS ${state.rampShots}`;
        }
      }

      const blink = state.multiballActive && Math.floor(time * 5) % 2 === 0;
      ctx.fillStyle = blink ? '#FFF3D1' : '#FF881B';
      ctx.shadowBlur = 8;
      ctx.font = '800 14px ui-monospace, Menlo, Consolas, monospace';
      ctx.fillText(headline, w * 0.5, 68);

      ctx.fillStyle = '#FFE082';
      ctx.shadowBlur = 4;
      ctx.font = '700 11px ui-monospace, Menlo, Consolas, monospace';
      ctx.fillText(subline, w * 0.5, 92);
      ctx.restore();

      drawDotGrid();

      if (pctx) {
        const pw = plungerCanvas.width;
        const ph = plungerCanvas.height;
        pctx.clearRect(0, 0, pw, ph);
        pctx.fillStyle = '#070c18';
        pctx.fillRect(0, 0, pw, ph);

        const pct = Math.max(0, Math.min(1, state.plungerCharge ?? 0));
        const fillH = Math.max(6, (ph - 12) * pct);
        const grad = pctx.createLinearGradient(0, ph, 0, 0);
        grad.addColorStop(0, '#2BF0DF');
        grad.addColorStop(0.55, '#FF9E1B');
        grad.addColorStop(1, '#FF2A4B');
        pctx.fillStyle = grad;
        pctx.fillRect(6, ph - 6 - fillH, pw - 12, fillH);
      }
    },
  };
}
