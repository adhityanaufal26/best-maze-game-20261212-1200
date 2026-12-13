// MERIDIAN — Chart the Sunken Survey. Bright daylight surveyor maze.
// config.js: survey table, palette, tuning constants.

'use strict';

const MERIDIAN = {
  title: 'MERIDIAN',
  subtitle: 'Chart the Sunken Survey',

  // Canvas is a fixed 1280x720 stage; CSS scales it to the window.
  stageW: 1280,
  stageH: 720,

  // Board geometry: the whole maze is always on the board (pencil sketch),
  // and charting inks it in vivid colour as the surveyor walks.
  board: { x: 24, y: 84, w: 856, h: 612 },
  panel: { x: 896, w: 360 },
  topBarH: 68,

  palette: {
    page: '#f3e5c3',
    pageDot: '#e3d0a4',
    boardPaper: '#fbf3da',
    boardEdge: '#8a6b3f',
    unchartedFill: '#f0dfb8',
    unchartedWall: '#c2ab7d',
    chartedA: '#8fe3cf',
    chartedB: '#6fd3bc',
    chartedDeep: '#3fbfa5',
    inkWall: '#33241a',
    inkWallHi: '#5a4030',
    player: '#d7263d',
    playerRing: '#ffffff',
    exitGold: '#f5b301',
    exitGreen: '#1faa59',
    exitGlow: '#ffe27a',
    keyBrass: '#c98a12',
    flaskBlue: '#2266cc',
    threadOrange: '#ff7a1a',
    compassMagenta: '#e91e8c',
    wardenNavy: '#1d3557',
    wardenAlarm: '#e63946',
    startFlag: '#14524a',
    barTeal: '#14524a',
    barTealDark: '#0d3a34',
    cream: '#fff8e6',
    hudGold: '#ffd23f',
    textDark: '#2b2118',
    textMid: '#6b5636',
    panelCard: '#fffaf0',
    panelEdge: '#c9a86a',
    bannerRed: '#c1121f',
    bannerGold: '#9a6a00',
    good: '#1faa59',
  },

  // Eight surveys, harder for a reason: bigger boards, more wardens,
  // locked gates that send you to a far dead end for the brass key.
  surveys: [
    { n: 1, w: 13, h: 9,  wardens: 0, key: false, braid: 0.10 },
    { n: 2, w: 15, h: 11, wardens: 1, key: false, braid: 0.11 },
    { n: 3, w: 17, h: 11, wardens: 1, key: true,  braid: 0.12 },
    { n: 4, w: 19, h: 13, wardens: 2, key: false, braid: 0.12 },
    { n: 5, w: 21, h: 13, wardens: 2, key: true,  braid: 0.13 },
    { n: 6, w: 23, h: 15, wardens: 3, key: false, braid: 0.13 },
    { n: 7, w: 25, h: 15, wardens: 3, key: true,  braid: 0.14 },
    { n: 8, w: 27, h: 17, wardens: 4, key: true,  braid: 0.15 },
  ],

  difficulties: {
    calm:   { label: 'Calm',   daylightDrain: 0.55, wardenSpeed: 0.8,  chaseSpeed: 2.6 },
    normal: { label: 'Normal', daylightDrain: 0.8,  wardenSpeed: 1.0,  chaseSpeed: 3.3 },
    harsh:  { label: 'Harsh',  daylightDrain: 1.1,  wardenSpeed: 1.2,  chaseSpeed: 4.0 },
  },

  tuning: {
    playerCellsPerSec: 6.2,
    chartRadius: 3,          // BFS steps through passages that get inked
    daylightMax: 100,
    flaskDaylight: 32,
    flaskInkCapacity: 24,
    threadBaseCapacity: 46,  // cells of route ribbon kept
    maxPins: 8,
    compassPenaltySec: 15,   // named cost of the compass route reveal
    compassShowSec: 5,
    compassCooldownSec: 10,
    wardenTouchPenaltySec: 10,
    wardenTouchDaylight: 15,
    wardenSightSteps: 6,
    wardenPatrolCellsPerSec: 2.1,
    duskRetryPenaltySec: 30,
    invulnerableSec: 2.5,
  },

  grades: [
    { grade: 'S', minScore: 15000, note: 'Master cartographer' },
    { grade: 'A', minScore: 11500, note: 'Chief surveyor' },
    { grade: 'B', minScore: 8000,  note: 'Licensed chartmaker' },
    { grade: 'C', minScore: 0,     note: 'Apprentice of the line' },
  ],
};

function surveyConfig(n) {
  return MERIDIAN.surveys[Math.min(Math.max(n, 1), 8) - 1];
}

function gradeForScore(score) {
  for (const g of MERIDIAN.grades) {
    if (score >= g.minScore) return g;
  }
  return MERIDIAN.grades[MERIDIAN.grades.length - 1];
}

function formatTime(totalSec) {
  const s = Math.max(0, totalSec);
  const m = Math.floor(s / 60);
  const sec = s - m * 60;
  const secStr = sec < 10 ? '0' + sec.toFixed(1) : sec.toFixed(1);
  return (m < 10 ? '0' : '') + m + ':' + secStr;
}

function formatClock(totalSec) {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return (m < 10 ? '0' : '') + m + ':' + (sec < 10 ? '0' : '') + sec;
}
