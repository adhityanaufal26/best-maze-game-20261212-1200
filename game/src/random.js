// random.js: seeded RNG (mulberry32) so a seed always charts the same survey.

'use strict';

function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rngInt(rng, n) {
  return Math.floor(rng() * n);
}

function rngPick(rng, arr) {
  return arr[rngInt(rng, arr.length)];
}

function rngShuffle(rng, arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = rngInt(rng, i + 1);
    const tmp = out[i]; out[i] = out[j]; out[j] = tmp;
  }
  return out;
}

function seedFromQuery() {
  try {
    const q = new URLSearchParams(window.location.search);
    const s = parseInt(q.get('seed') || '', 10);
    if (Number.isFinite(s)) return s >>> 0;
  } catch (e) { /* fall through to the default seed */ }
  return 20261212;
}

function shotFromQuery() {
  try {
    const q = new URLSearchParams(window.location.search);
    return q.get('shot') || '';
  } catch (e) {
    return '';
  }
}
