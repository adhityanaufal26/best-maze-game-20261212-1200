// Deterministic screenshot presets (?shot=play|title|tools|win&seed=N).
// Each preset stages state through the game's own systems: a real generated
// maze, a genuinely walked exploration path (so fog, map and thread are
// honest), placed wisps and plausible run counters. The frame is then frozen.

import { DEPTHS, lanternRadius } from './config.js';
import { createRng } from './random.js';
import { generateMaze } from './maze-generator.js';
import { findPath, bfsDistances, keyOf } from './pathfinding.js';
import { createPlayer } from './player.js';
import { createWisps } from './wisps.js';
import { computeVisibility, exploredPercent } from './fog-and-map.js';

function stageDepth(state, depth, seed) {
  const cfg = DEPTHS[depth - 1];
  const rng = createRng(seed + depth * 7919);
  state.depth = depth;
  state.maze = generateMaze(cfg, rng);
  state.player = createPlayer(state.maze.start);
  state.player.threadCapacity = 170; // base 90 + two flask refills: staged but plausible
  state.wisps = createWisps(state.maze, cfg, rng);
  state.explored = new Set();
  state.lit = new Set();
  state.gateSeen = false;
  state.keySeen = false;
  state.floaters = [];
  state.keyFlash = null;
  state.callout = '';
  state.calloutTimer = 0;
  state.lanternRadius = lanternRadius(state.player.oil);
  computeVisibility(state);
  state.camera.x = state.player.fx + 0.5;
  state.camera.y = state.player.fy + 0.5;
  return rng;
}

// Walk one cell at a time along a real path, updating fog and thread exactly
// as live play does. Stops early when stopAt(cell) returns true.
function walkPath(state, path, stopAt) {
  if (!path) return;
  for (const cell of path) {
    state.player.gx = cell.x;
    state.player.gy = cell.y;
    state.player.fx = cell.x;
    state.player.fy = cell.y;
    state.player.tx = cell.x;
    state.player.ty = cell.y;
    state.player.steps += 1;
    const last = state.player.trail[state.player.trail.length - 1];
    if (!last || last.x !== cell.x || last.y !== cell.y) {
      state.player.trail.push({ x: cell.x, y: cell.y });
    }
    computeVisibility(state);
    if (stopAt && stopAt(cell)) return;
  }
}

function walkTo(state, tx, ty, stopAt) {
  const path = findPath(state.maze, state.player.gx, state.player.gy, tx, ty);
  walkPath(state, path ? path.slice(1) : [], stopAt);
}

// Explore by walking to far cells and dead ends until the map reaches the
// target fill, mimicking a real player's route through the maze.
function exploreUntil(state, targetPct, rng) {
  const maze = state.maze;
  let guard = 0;
  while (exploredPercent(state) < targetPct && guard < 40) {
    guard += 1;
    const dist = bfsDistances(maze, state.player.gx, state.player.gy);
    const candidates = [];
    for (let y = 0; y < maze.h; y++) {
      for (let x = 0; x < maze.w; x++) {
        if (dist[y][x] > 6 && dist[y][x] < Infinity) candidates.push({ x, y });
      }
    }
    if (candidates.length === 0) break;
    const target = candidates[Math.floor(rng.next() * candidates.length)];
    walkTo(state, target.x, target.y);
  }
}

function placeWispNearPlayer(state, cellsBehind) {
  if (state.wisps.length === 0) return;
  const trail = state.player.trail;
  const idx = Math.max(0, trail.length - 1 - cellsBehind);
  const spot = trail[idx];
  const wisp = state.wisps[0];
  wisp.gx = spot.x;
  wisp.gy = spot.y;
  wisp.fx = spot.x;
  wisp.fy = spot.y;
  wisp.tx = spot.x;
  wisp.ty = spot.y;
  wisp.mode = 'chase';
  wisp.alert = 1;
  wisp.trail = trail.slice(Math.max(0, idx - 6), idx + 1).map((c) => ({ x: c.x, y: c.y }));
  // Keep any other wisps far away so the staged frame stays readable.
  for (let i = 1; i < state.wisps.length; i++) {
    const wp = state.maze.waypoints[i % state.maze.waypoints.length];
    if (wp) {
      state.wisps[i].gx = wp.x;
      state.wisps[i].gy = wp.y;
      state.wisps[i].fx = wp.x;
      state.wisps[i].fy = wp.y;
      state.wisps[i].mode = 'patrol';
    }
  }
}

function snapCamera(state) {
  state.camera.x = state.player.fx + 0.5;
  state.camera.y = state.player.fy + 0.5;
}

function presetPlay(state, seed) {
  const rng = stageDepth(state, 3, seed);
  exploreUntil(state, 42, rng);
  // Cover staging: the glowing EXIT gate itself must sit in the main view.
  // The gate (12,0) and key (5,12) are 12 cells apart vertically, so one
  // 720p frame cannot hold both clear of the HUD bars; the key therefore
  // reads on the minimap (gold K) while gate + chasing wisp + player +
  // thread + chalk + a flask pickup all read in the world.
  const gate = state.maze.gate;
  const key = state.maze.key;
  walkTo(state, gate.x, gate.y); // discover the gate
  walkTo(state, key.x, key.y, (cell) => {
    const d = bfsDistances(state.maze, cell.x, cell.y)[key.y][key.x];
    return d <= 2; // key lit and seen, not yet picked up
  });
  const flask = state.maze.flasks[0];
  if (flask) walkTo(state, flask.x, flask.y); // route passes the oil flask
  walkTo(state, gate.x, gate.y, (cell) => {
    const d = bfsDistances(state.maze, cell.x, cell.y)[gate.y][gate.x];
    return d <= 3; // stop close: gate fully lit ahead of the player
  });
  state.player.oil = 68;
  state.lanternRadius = lanternRadius(state.player.oil);
  computeVisibility(state);
  state.player.threadOn = true;
  // Thread capacity is 170: keep the staged trail inside it.
  state.player.trail = state.player.trail.slice(-168);
  // Two chalk marks near the player so the cover shows the marking tool.
  const trail = state.player.trail;
  state.player.chalk = [trail[trail.length - 9], trail[trail.length - 18]]
    .filter(Boolean)
    .map((c) => ({ x: c.x, y: c.y }));
  // Pickup text at the flask on the gate row, clear of the wisp.
  const gateFlask = state.maze.flasks[1] || flask;
  if (gateFlask) {
    state.floaters = [{ x: gateFlask.x, y: gateFlask.y, text: '+35 OIL', color: '#ffb347', age: 0.3 }];
  }
  placeWispNearPlayer(state, 3);
  state.depthTime = 64.2;
  state.runTime = 187.4;
  state.totalSteps = 412;
  state.player.steps = 148;
  state.score = 3420;
  state.totalHits = 0;
  // Frame between player and gate: gate upper-centre, clear of the
  // minimap (right) and the top HUD bar.
  state.camera.x = (state.player.fx + 0.5) * 0.6 + (gate.x + 0.5) * 0.4;
  state.camera.y = (state.player.fy + 0.5) * 0.55 + (gate.y + 0.5) * 0.45;
  state.camera.y = Math.min(state.camera.y, gate.y + 5.2);
  state.screen = 'playing';
}

function presetTools(state, seed) {
  const rng = stageDepth(state, 3, seed);
  exploreUntil(state, 38, rng);
  // Route via an oil flask first so the pickup moment can be staged.
  const flask = state.maze.flasks[0];
  if (flask) walkTo(state, flask.x, flask.y);
  // End standing at the locked gate without the key, thread trailing home.
  const gate = state.maze.gate;
  const path = findPath(state.maze, state.player.gx, state.player.gy, gate.x, gate.y);
  walkPath(state, path ? path.slice(1, -1) : []);
  // A short step back so both player and gate sit nicely in frame.
  const trail = state.player.trail;
  if (trail.length > 3) {
    const back = trail[trail.length - 3];
    state.player.gx = back.x;
    state.player.gy = back.y;
    state.player.fx = back.x;
    state.player.fy = back.y;
  }
  computeVisibility(state);
  state.player.threadOn = true;
  state.player.hasKey = false;
  // Chalk marks along the walked route.
  const marks = [0.25, 0.5, 0.75, 0.92];
  state.player.chalk = marks
    .map((t) => trail[Math.floor(t * (trail.length - 1))])
    .filter(Boolean)
    .map((c) => ({ x: c.x, y: c.y }));
  state.player.oil = 54;
  state.lanternRadius = lanternRadius(state.player.oil);
  computeVisibility(state);
  placeWispNearPlayer(state, 4);
  if (flask) {
    state.floaters = [{ x: flask.x, y: flask.y, text: '+35 OIL', color: '#ffb347', age: 0.3 }];
  }
  state.callout = 'Gate locked — find the brass key';
  state.calloutTimer = 999;
  state.depthTime = 81.6;
  state.runTime = 204.8;
  state.totalSteps = 468;
  state.player.steps = 196;
  state.score = 3610;
  snapCamera(state);
  state.screen = 'playing';
}

function presetWin(state, seed) {
  const rng = stageDepth(state, 8, seed);
  exploreUntil(state, 30, rng);
  // Stage a genuinely finished run: key fetched, final gate reached, so
  // the dimmed HUD behind the win panel reads KEY used / run complete.
  const key = state.maze.key;
  const gate = state.maze.gate;
  if (key) {
    walkTo(state, key.x, key.y, (cell) => bfsDistances(state.maze, cell.x, cell.y)[key.y][key.x] <= 1);
  }
  walkTo(state, gate.x, gate.y, (cell) => bfsDistances(state.maze, cell.x, cell.y)[gate.y][gate.x] <= 2);
  state.player.hasKey = true;
  state.keySeen = true;
  state.gateSeen = true;
  // Thread capacity is 170: keep the staged trail inside it.
  state.player.trail = state.player.trail.slice(-160);
  state.player.threadOn = true;
  state.player.oil = 43;
  state.lanternRadius = lanternRadius(state.player.oil);
  computeVisibility(state);
  state.runTime = 612.3;
  state.depthTime = 188.4;
  state.totalSteps = 1894;
  state.player.steps = 402;
  state.score = 12850;
  state.totalHits = 2;
  state.avgExplored = 71;
  state.player.oil = 43;
  snapCamera(state);
  state.screen = 'win';
}

export function applyShotPreset(state, shot, seed) {
  state.frozen = true;
  state.time = 2.0;
  state.paused = false;
  if (shot === 'play') presetPlay(state, seed);
  else if (shot === 'tools') presetTools(state, seed);
  else if (shot === 'win') presetWin(state, seed);
  else {
    stageDepth(state, 1, seed);
    state.screen = 'title';
  }
  state.buttons = [];
}

export function shotKey(state) {
  return keyOf(state.player.gx, state.player.gy);
}
