// audio.js: procedural WebAudio sounds — no external assets, no network.

'use strict';

function ensureAudio(state) {
  if (state.audioCtx) return state.audioCtx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    state.audioCtx = new AC();
  } catch (e) {
    state.audioCtx = null;
  }
  return state.audioCtx;
}

function tone(state, freq, durSec, type, gainValue, slideTo) {
  const ctx = ensureAudio(state);
  if (!ctx || state.muted) return;
  if (ctx.state === 'suspended') ctx.resume();
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + durSec);
  gain.gain.setValueAtTime(gainValue || 0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + durSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + durSec + 0.02);
}

function playSound(state, name) {
  if (state.muted) return;
  switch (name) {
    case 'click': tone(state, 660, 0.06, 'triangle', 0.08); break;
    case 'bump': tone(state, 140, 0.08, 'square', 0.06); break;
    case 'key':
      tone(state, 880, 0.12, 'triangle', 0.14);
      setTimeout(() => tone(state, 1320, 0.16, 'triangle', 0.14), 90);
      break;
    case 'flask': tone(state, 520, 0.14, 'sine', 0.13, 780); break;
    case 'pin': tone(state, 980, 0.07, 'triangle', 0.1); break;
    case 'compass': tone(state, 440, 0.2, 'sine', 0.12, 880); break;
    case 'locked': tone(state, 220, 0.16, 'square', 0.09, 160); break;
    case 'alarm': tone(state, 740, 0.12, 'sawtooth', 0.07, 520); break;
    case 'hit': tone(state, 180, 0.22, 'sawtooth', 0.14, 90); break;
    case 'gate':
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(state, f, 0.18, 'triangle', 0.13), i * 95));
      break;
    case 'dusk': tone(state, 392, 0.5, 'sine', 0.12, 196); break;
    case 'win':
      [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(state, f, 0.22, 'triangle', 0.13), i * 120));
      break;
    default: break;
  }
}
