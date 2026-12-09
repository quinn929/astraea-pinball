/**
 * Zero-dependency Web Audio synthesizer for authentic mechanical pinball sounds.
 */
export function createAudioEngine() {
  let ctx = null;
  let enabled = true;

  function ensureContext() {
    if (!enabled) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, endFreq, duration, type = 'triangle', gainPeak = 0.14, delay = 0) {
    const c = ensureContext();
    if (!c || c.state !== 'running') return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    unlock() {
      ensureContext();
    },
    isEnabled() {
      return enabled;
    },
    toggle() {
      enabled = !enabled;
      return enabled;
    },
    playFlipperUp() {
      tone(190, 95, 0.055, 'square', 0.10);
      tone(540, 260, 0.03, 'triangle', 0.06);
    },
    playFlipperDown() {
      tone(125, 70, 0.04, 'triangle', 0.06);
    },
    playBumper() {
      tone(145, 55, 0.09, 'sawtooth', 0.14);
      tone(660, 880, 0.11, 'sine', 0.09);
    },
    playSlingshot() {
      tone(220, 90, 0.075, 'triangle', 0.12);
    },
    playDropTarget() {
      tone(420, 180, 0.08, 'square', 0.11);
      tone(780, 940, 0.09, 'sine', 0.08, 0.02);
    },
    playBankClear() {
      tone(523.25, 523.25, 0.11, 'triangle', 0.12, 0);
      tone(659.25, 659.25, 0.11, 'triangle', 0.12, 0.07);
      tone(783.99, 783.99, 0.16, 'triangle', 0.14, 0.14);
    },
    playRollover() {
      tone(740, 980, 0.07, 'sine', 0.08);
    },
    playSpinnerTick() {
      tone(1250, 720, 0.025, 'square', 0.045);
    },
    playRampEnter() {
      tone(440, 660, 0.12, 'sine', 0.09);
    },
    playRampComplete() {
      tone(587.33, 587.33, 0.1, 'sine', 0.11, 0);
      tone(783.99, 783.99, 0.12, 'sine', 0.12, 0.06);
      tone(1046.5, 1046.5, 0.2, 'triangle', 0.14, 0.12);
    },
    playVaultLock() {
      tone(330, 440, 0.15, 'triangle', 0.13, 0);
      tone(554.37, 659.25, 0.2, 'sine', 0.12, 0.08);
    },
    playMultiballStart() {
      [440, 554.37, 659.25, 880, 1108.73].forEach((f, idx) => {
        tone(f, f * 1.03, 0.18, 'sawtooth', 0.09, idx * 0.065);
      });
    },
    playJackpot() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        tone(f, f, 0.18, 'triangle', 0.13, idx * 0.055);
      });
    },
    playKickback() {
      tone(240, 580, 0.14, 'sawtooth', 0.12);
    },
    playPlungerLaunch() {
      tone(140, 380, 0.16, 'sawtooth', 0.12);
    },
    playDrain() {
      tone(180, 52, 0.28, 'sawtooth', 0.13);
    },
    playNudge() {
      tone(95, 48, 0.08, 'triangle', 0.11);
    },
    playTilt() {
      tone(140, 110, 0.35, 'sawtooth', 0.16);
      tone(133, 104, 0.35, 'square', 0.11, 0.04);
    },
  };
}
