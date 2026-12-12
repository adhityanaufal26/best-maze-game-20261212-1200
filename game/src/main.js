// Lanterndeep main: game state machine, input (keyboard + mouse), scoring
// and the render loop. Screenshot presets freeze the frame deterministically.

import { VIEW_W, VIEW_H, DEPTHS, DIFFICULTIES, lanternRadius, FLASK_OIL, OIL_MAX, WISP_OIL_PENALTY, WISP_TIME_PENALTY } from './config.js';
import { createRng, hashSeed } from './random.js';
import { generateMaze } from './maze-generator.js';
import { createPlayer, queueStep, queuePathTo, updatePlayer, dropChalk, refillFromFlask, knockBackToCheckpoint } from './player.js';
import { createWisps, updateWisps } from './wisps.js';
import { computeVisibility, exploredPercent, drawMinimap } from './fog-and-map.js';
import { drawWorld, screenToCell } from './renderer.js';
import { drawHUD, drawTitleScreen, drawDepthComplete, drawWinScreen, drawPause } from './hud.js';
import { createAudio } from './audio.js';
import { applyShotPreset } from './shots.js';
import { keyOf } from './pathfinding.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');
const seedParam = params.get('seed');
const baseSeed = seedParam !== null ? hashSeed(seedParam) : (Date.now() % 1000000000);

const state = {
  screen: 'title',
  paused: false,
  frozen: false,
  difficulty: 'normal',
  difficultyCfg: DIFFICULTIES.normal,
  runSeed: baseSeed,
  depth: 1,
  maze: null,
  player: null,
  wisps: [],
  explored: new Set(),
  lit: new Set(),
  gateSeen: false,
  keySeen: false,
  lanternRadius: 5,
  camera: { x: 0, y: 0 },
  time: 0,
  runTime: 0,
  depthTime: 0,
  score: 0,
  totalSteps: 0,
  totalHits: 0,
  depthHits: 0,
  exploredSum: 0,
  avgExplored: 0,
  callout: '',
  calloutTimer: 0,
  hurtFlash: 0,
  floaters: [],
  keyFlash: null,
  buttons: [],
  lastDepthStats: null,
  audio: createAudio(),
  onPlayerEnterCell: null,
  showCallout: null,
};

state.showCallout = (msg) => {
  state.callout = msg;
  state.calloutTimer = 3.2;
};

function startDepth(depth) {
  const cfg = DEPTHS[depth - 1];
  const rng = createRng(state.runSeed + depth * 7919);
  state.depth = depth;
  state.maze = generateMaze(cfg, rng);
  state.player = createPlayer(state.maze.start);
  state.player.oil = state.difficultyCfg.oilStart;
  state.wisps = createWisps(state.maze, cfg, rng);
  state.explored = new Set();
  state.lit = new Set();
  state.gateSeen = false;
  state.keySeen = false;
  state.depthTime = 0;
  state.depthHits = 0;
  state.callout = '';
  state.calloutTimer = 0;
  state.floaters = [];
  state.keyFlash = null;
  state.lanternRadius = lanternRadius(state.player.oil);
  computeVisibility(state);
  state.camera.x = state.player.fx + 0.5;
  state.camera.y = state.player.fy + 0.5;
  state.screen = 'playing';
  state.paused = false;
}

function startRun() {
  state.runSeed = shotParam ? baseSeed : (Date.now() % 1000000000);
  state.score = 0;
  state.runTime = 0;
  state.totalSteps = 0;
  state.totalHits = 0;
  state.exploredSum = 0;
  state.avgExplored = 0;
  startDepth(1);
}

function completeDepth() {
  const cfg = DEPTHS[state.depth - 1];
  const explored = exploredPercent(state);
  const timeBonus = Math.max(0, Math.round((cfg.par - state.depthTime) * 10));
  const bonus = 1000 + timeBonus + explored * 5 + Math.round(state.player.oil) * 5;
  state.score += bonus;
  state.exploredSum += explored;
  state.lastDepthStats = {
    depth: state.depth,
    time: state.depthTime,
    par: cfg.par,
    steps: state.player.steps,
    explored,
    oil: state.player.oil,
    hits: state.depthHits,
    bonus,
  };
  state.audio.playGate();
  if (state.depth >= 8) {
    state.avgExplored = Math.round(state.exploredSum / 8);
    state.screen = 'win';
    state.audio.playWin();
  } else {
    state.screen = 'depthComplete';
  }
}

state.onPlayerEnterCell = (x, y) => {
  state.totalSteps += 1;
  const maze = state.maze;
  const p = state.player;
  // Oil flask pickup: refill, extend thread, set checkpoint.
  for (const flask of maze.flasks) {
    if (!flask.taken && flask.x === x && flask.y === y) {
      flask.taken = true;
      p.oil = Math.min(OIL_MAX, p.oil + FLASK_OIL);
      state.floaters.push({ x, y, text: '+' + FLASK_OIL + ' OIL', color: '#ffb347', age: 0 });
      refillFromFlask(state);
      state.audio.playPickup();
      state.showCallout('Oil flask! Lantern refilled — checkpoint set');
    }
  }
  // Brass key pickup.
  if (maze.key && !p.hasKey && maze.key.x === x && maze.key.y === y) {
    p.hasKey = true;
    state.keyFlash = { x, y, age: 0 };
    state.floaters.push({ x, y, text: 'BRASS KEY!', color: '#ffc53d', age: 0 });
    state.audio.playKey();
    state.showCallout('Brass key found! Now reach the EXIT gate');
  }
  // Exit gate.
  if (maze.gate.x === x && maze.gate.y === y) {
    if (maze.locked && !p.hasKey) {
      state.audio.playLocked();
      state.showCallout('Gate locked — find the brass key');
    } else {
      completeDepth();
    }
  }
  computeVisibility(state);
};

function wispCaught() {
  const p = state.player;
  p.oil = Math.max(0, p.oil - WISP_OIL_PENALTY);
  state.runTime += WISP_TIME_PENALTY;
  state.depthTime += WISP_TIME_PENALTY;
  state.totalHits += 1;
  state.depthHits += 1;
  state.hurtFlash = 0.5;
  state.audio.playHurt();
  knockBackToCheckpoint(state);
  state.showCallout('A wisp caught you! −20 oil, +10s — back to checkpoint');
  computeVisibility(state);
}

const heldKeys = new Set();
const DIR_KEYS = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};

function handleButton(id) {
  state.audio.unlock();
  state.audio.playClick();
  if (id.startsWith('diff:')) {
    state.difficulty = id.slice(5);
    state.difficultyCfg = DIFFICULTIES[state.difficulty];
  } else if (id === 'start') {
    startRun();
  } else if (id === 'next') {
    startDepth(state.depth + 1);
  } else if (id === 'again') {
    startRun();
  } else if (id === 'resume') {
    state.paused = false;
  } else if (id === 'restart') {
    startRun();
  }
}

window.addEventListener('keydown', (e) => {
  if (DIR_KEYS[e.code] || e.code === 'Space') e.preventDefault();
  state.audio.unlock();
  if (e.code === 'KeyM') {
    state.audio.toggleMute();
    return;
  }
  if (state.screen === 'title') {
    if (e.code === 'Enter' || e.code === 'Space') startRun();
    return;
  }
  if (state.screen === 'depthComplete') {
    if (e.code === 'Enter' || e.code === 'Space') startDepth(state.depth + 1);
    return;
  }
  if (state.screen === 'win') {
    if (e.code === 'Enter' || e.code === 'Space') startRun();
    return;
  }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    state.paused = !state.paused;
    return;
  }
  if (state.paused) return;
  heldKeys.add(e.code);
  if (e.code === 'KeyT') {
    state.player.threadOn = !state.player.threadOn;
    state.audio.playClick();
  }
  if (e.code === 'KeyC') dropChalk(state);
});

window.addEventListener('keyup', (e) => {
  heldKeys.delete(e.code);
});

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * VIEW_W,
    y: ((e.clientY - rect.top) / rect.height) * VIEW_H,
  };
}

canvas.addEventListener('click', (e) => {
  state.audio.unlock();
  const pos = canvasPos(e);
  for (const b of state.buttons) {
    if (pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h) {
      handleButton(b.id);
      return;
    }
  }
  if (state.screen !== 'playing' || state.paused) return;
  const cell = screenToCell(state, pos.x, pos.y);
  if (cell.x < 0 || cell.y < 0 || cell.x >= state.maze.w || cell.y >= state.maze.h) return;
  if (!state.explored.has(keyOf(cell.x, cell.y))) {
    state.showCallout('That cell is still unexplored — walk closer first');
    return;
  }
  if (!queuePathTo(state, cell.x, cell.y)) {
    state.showCallout('No open route to that cell');
  }
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (state.screen !== 'playing' || state.paused) return;
  const pos = canvasPos(e);
  const cell = screenToCell(state, pos.x, pos.y);
  if (cell.x < 0 || cell.y < 0 || cell.x >= state.maze.w || cell.y >= state.maze.h) return;
  if (state.explored.has(keyOf(cell.x, cell.y))) dropChalk(state, cell.x, cell.y);
});

canvas.addEventListener('touchstart', (e) => {
  state.audio.unlock();
  if (e.touches.length > 0) {
    const t = e.touches[0];
    canvas.dispatchEvent(new MouseEvent('click', { clientX: t.clientX, clientY: t.clientY, bubbles: true }));
  }
}, { passive: true });

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = Math.floor(VIEW_W * scale) + 'px';
  canvas.style.height = Math.floor(VIEW_H * scale) + 'px';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function update(dt) {
  if (state.frozen) return;
  state.time += dt;
  if (state.calloutTimer > 0) state.calloutTimer -= dt;
  if (state.hurtFlash > 0) state.hurtFlash = Math.max(0, state.hurtFlash - dt * 1.4);
  for (const f of state.floaters) f.age += dt;
  state.floaters = state.floaters.filter((f) => f.age < 1.6);
  if (state.keyFlash) {
    state.keyFlash.age += dt;
    if (state.keyFlash.age >= 0.9) state.keyFlash = null;
  }
  if (state.screen !== 'playing' || state.paused) return;

  state.runTime += dt;
  state.depthTime += dt;
  const p = state.player;
  p.oil = Math.max(0, p.oil - state.difficultyCfg.oilDrain * dt);
  state.lanternRadius = lanternRadius(p.oil);

  // Held-key movement feeds the step queue continuously.
  if (!p.moving && p.pathQueue.length === 0) {
    for (const code of heldKeys) {
      const dir = DIR_KEYS[code];
      if (dir) {
        queueStep(state, dir[0], dir[1]);
        break;
      }
    }
  }

  updatePlayer(state, dt);
  computeVisibility(state);
  const caught = updateWisps(state, dt);
  if (caught) wispCaught();

  // Smooth camera follow.
  const tx = p.fx + 0.5;
  const ty = p.fy + 0.5;
  state.camera.x += (tx - state.camera.x) * Math.min(1, dt * 8);
  state.camera.y += (ty - state.camera.y) * Math.min(1, dt * 8);
}

function render() {
  state.buttons = [];
  if (state.screen === 'title') {
    drawTitleScreen(ctx, state);
    return;
  }
  drawWorld(ctx, state);
  drawMinimap(ctx, state, VIEW_W - 262, 96, 240);
  drawHUD(ctx, state);
  if (state.screen === 'depthComplete') drawDepthComplete(ctx, state);
  if (state.screen === 'win') drawWinScreen(ctx, state);
  if (state.paused) drawPause(ctx, state);
}

// Boot: a backdrop depth exists even on the title screen.
startDepth(1);
state.screen = 'title';
if (shotParam) {
  applyShotPreset(state, shotParam, baseSeed);
}

let lastTs = 0;
function loop(ts) {
  const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
  lastTs = ts;
  update(dt);
  render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
