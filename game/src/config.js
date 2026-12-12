// Lanterndeep tuning: depths, palette and shared constants.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const CELL = 52;

export const PALETTE = {
  bgDeep: '#071018',
  bgPanel: '#0d1d2e',
  floorA: '#31536f',
  floorB: '#2a4763',
  floorEdge: '#122636',
  hedge: '#1c7040',
  hedgeLight: '#57d68a',
  hedgeDark: '#0f4426',
  lantern: '#ffd97a',
  lanternWarm: '#ffb347',
  gate: '#7df9ff',
  gateCore: '#e8feff',
  key: '#ffc53d',
  flask: '#ff9f43',
  wisp: '#a8d8ff',
  wispCore: '#eaf6ff',
  thread: '#ff6b9d',
  chalk: '#f8fafc',
  text: '#f1f5f9',
  muted: '#b3c4da',
  danger: '#f87171',
  good: '#4ade80',
};

export const DIFFICULTIES = {
  calm: { label: 'Calm', oilDrain: 0.55, wispSpeedMul: 0.8, oilStart: 100 },
  normal: { label: 'Normal', oilDrain: 0.85, wispSpeedMul: 1.0, oilStart: 100 },
  harsh: { label: 'Harsh', oilDrain: 1.25, wispSpeedMul: 1.2, oilStart: 90 },
};

// size: cells per side. par: seconds. locked: gate needs the brass key.
export const DEPTHS = [
  { depth: 1, size: 15, par: 60, wisps: 0, wispSpeed: 0, locked: false, braid: 0.35, flasks: 2 },
  { depth: 2, size: 17, par: 75, wisps: 1, wispSpeed: 2.1, locked: false, braid: 0.3, flasks: 2 },
  { depth: 3, size: 19, par: 95, wisps: 1, wispSpeed: 2.3, locked: true, braid: 0.28, flasks: 3 },
  { depth: 4, size: 21, par: 110, wisps: 2, wispSpeed: 2.5, locked: false, braid: 0.25, flasks: 3 },
  { depth: 5, size: 23, par: 130, wisps: 2, wispSpeed: 2.7, locked: true, braid: 0.22, flasks: 3 },
  { depth: 6, size: 25, par: 150, wisps: 3, wispSpeed: 2.9, locked: false, braid: 0.2, flasks: 4 },
  { depth: 7, size: 29, par: 175, wisps: 3, wispSpeed: 3.1, locked: true, braid: 0.18, flasks: 4 },
  { depth: 8, size: 33, par: 210, wisps: 4, wispSpeed: 3.3, locked: true, braid: 0.15, flasks: 5 },
];

export const PLAYER_SPEED = 6.5; // cells per second while tweening
export const WISP_SIGHT = 6; // BFS distance at which a wisp starts chasing
export const OIL_MAX = 100;
export const FLASK_OIL = 35;
export const WISP_OIL_PENALTY = 20;
export const WISP_TIME_PENALTY = 10; // seconds added to the run clock
export const MAX_CHALK = 8;
export const THREAD_CAPACITY = 90; // cells of Ariadne thread held at once
export const THREAD_REFILL = 40; // extra capacity granted per flask touched

export function lanternRadius(oil) {
  const t = Math.max(0, Math.min(1, oil / OIL_MAX));
  return 2.6 + t * 3.6; // 2.6 cells at empty, 6.2 at full: oil still shrinks the light
}

// Deeper depths shift hue so escalation reads in a still frame: early
// depths stay teal-green, the deep garden turns violet and cold.
export function depthTint(depth) {
  if (depth >= 7) return 'rgba(124,93,250,0.16)';
  if (depth >= 5) return 'rgba(96,110,240,0.10)';
  if (depth >= 3) return 'rgba(45,160,170,0.05)';
  return null;
}

export function formatTime(seconds) {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const sec = s - m * 60;
  const whole = Math.floor(sec);
  const tenth = Math.floor((sec - whole) * 10);
  return m + ':' + String(whole).padStart(2, '0') + '.' + tenth;
}

export function gradeFor(score, totalPar) {
  if (score >= 14000) return 'S';
  if (score >= 11000) return 'A';
  if (score >= 8000) return 'B';
  return 'C';
}
