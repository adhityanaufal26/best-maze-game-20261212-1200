// Procedural WebAudio sounds. No audio files; every effect is synthesised.
// The context is created lazily on first user interaction and every call is
// guarded so headless screenshot runs stay silent and error-free.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let stepFlip = false;

  function ensure() {
    if (muted) return null;
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch (err) {
      return null;
    }
  }

  function tone(freq, dur, type, gain, slideTo, delay) {
    const ac = ensure();
    if (!ac) return;
    try {
      const t0 = ac.currentTime + (delay || 0);
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(gain || 0.12, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(g).connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch (err) {
      // Sound is decorative; never let it break the game.
    }
  }

  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    unlock() {
      ensure();
    },
    playStep() {
      stepFlip = !stepFlip;
      tone(stepFlip ? 190 : 165, 0.07, 'triangle', 0.05, 120);
    },
    playBump() {
      tone(90, 0.12, 'square', 0.07, 55);
    },
    playPickup() {
      tone(660, 0.09, 'sine', 0.1);
      tone(990, 0.12, 'sine', 0.09, null, 0.07);
    },
    playKey() {
      tone(880, 0.1, 'triangle', 0.12);
      tone(1174, 0.14, 'triangle', 0.11, null, 0.08);
      tone(1568, 0.2, 'sine', 0.1, null, 0.16);
    },
    playGate() {
      tone(523, 0.16, 'sine', 0.12);
      tone(659, 0.16, 'sine', 0.12, null, 0.1);
      tone(784, 0.24, 'sine', 0.13, null, 0.2);
      tone(1046, 0.34, 'sine', 0.12, null, 0.3);
    },
    playLocked() {
      tone(220, 0.12, 'square', 0.08);
      tone(185, 0.16, 'square', 0.08, null, 0.1);
    },
    playWispWarn() {
      tone(1244, 0.22, 'sine', 0.07, 830);
      tone(1244, 0.22, 'sine', 0.05, 830, 0.26);
    },
    playHurt() {
      tone(320, 0.25, 'sawtooth', 0.12, 90);
      tone(160, 0.3, 'triangle', 0.1, 60, 0.05);
    },
    playWin() {
      const notes = [523, 659, 784, 1046, 784, 1046, 1318];
      notes.forEach((n, i) => tone(n, 0.22, 'triangle', 0.11, null, i * 0.12));
    },
    playClick() {
      tone(540, 0.06, 'sine', 0.07);
    },
  };
}
