// Player movement (smooth tweened grid steps), Ariadne thread, chalk marks
// and lantern oil. The main loop owns the state object; these helpers move it.

import { canStep, findPath, keyOf } from './pathfinding.js';
import { PLAYER_SPEED, MAX_CHALK, THREAD_CAPACITY, THREAD_REFILL, OIL_MAX } from './config.js';

export function createPlayer(start) {
  return {
    gx: start.x,
    gy: start.y,
    fx: start.x,
    fy: start.y,
    tx: start.x,
    ty: start.y,
    moving: false,
    pathQueue: [],
    steps: 0,
    oil: OIL_MAX,
    hasKey: false,
    threadOn: true,
    trail: [{ x: start.x, y: start.y }],
    threadCapacity: THREAD_CAPACITY,
    chalk: [],
    checkpoint: { x: start.x, y: start.y },
    invuln: 0,
    bumpShake: 0,
    facing: 1,
  };
}

export function queueStep(state, dx, dy) {
  const p = state.player;
  if (p.moving) {
    p.pathQueue = [{ x: p.tx + dx, y: p.ty + dy }];
    return;
  }
  p.pathQueue = [{ x: p.gx + dx, y: p.gy + dy }];
}

// Click-to-walk: BFS from the player's current target cell to the clicked one.
export function queuePathTo(state, tx, ty) {
  const p = state.player;
  const sx = p.moving ? p.tx : p.gx;
  const sy = p.moving ? p.ty : p.gy;
  const path = findPath(state.maze, sx, sy, tx, ty);
  if (!path || path.length < 2) return false;
  p.pathQueue = path.slice(1);
  return true;
}

function beginStep(state, nx, ny) {
  const p = state.player;
  p.tx = nx;
  p.ty = ny;
  p.moving = true;
  if (nx > p.gx) p.facing = 1;
  if (nx < p.gx) p.facing = -1;
}

function arriveCell(state) {
  const p = state.player;
  p.gx = p.tx;
  p.gy = p.ty;
  p.fx = p.tx;
  p.fy = p.ty;
  p.moving = false;
  p.steps += 1;
  // Ariadne thread: remember the walked route, trimmed to held capacity.
  const last = p.trail[p.trail.length - 1];
  if (!last || last.x !== p.gx || last.y !== p.gy) {
    p.trail.push({ x: p.gx, y: p.gy });
    while (p.trail.length > p.threadCapacity) p.trail.shift();
  }
  state.onPlayerEnterCell(p.gx, p.gy);
}

// Returns true when a wall bump happened this frame.
export function updatePlayer(state, dt) {
  const p = state.player;
  let bumped = false;
  if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
  if (p.bumpShake > 0) p.bumpShake = Math.max(0, p.bumpShake - dt * 6);

  if (!p.moving && p.pathQueue.length > 0) {
    const next = p.pathQueue[0];
    const dx = next.x - p.gx;
    const dy = next.y - p.gy;
    if (Math.abs(dx) + Math.abs(dy) === 1 && canStep(state.maze, p.gx, p.gy, dx, dy)) {
      p.pathQueue.shift();
      beginStep(state, next.x, next.y);
      state.audio.playStep();
    } else {
      p.pathQueue.shift();
      if (Math.abs(dx) + Math.abs(dy) === 1) {
        bumped = true;
        p.bumpShake = 1;
        state.audio.playBump();
      }
    }
  }

  if (p.moving) {
    const speed = PLAYER_SPEED * dt;
    const dx = p.tx - p.fx;
    const dy = p.ty - p.fy;
    const dist = Math.hypot(dx, dy);
    if (dist <= speed) {
      arriveCell(state);
    } else {
      p.fx += (dx / dist) * speed;
      p.fy += (dy / dist) * speed;
    }
  }
  return bumped;
}

export function dropChalk(state, x, y) {
  const p = state.player;
  const cx = x === undefined ? p.gx : x;
  const cy = y === undefined ? p.gy : y;
  const existing = p.chalk.findIndex((c) => c.x === cx && c.y === cy);
  if (existing >= 0) {
    p.chalk.splice(existing, 1);
    state.audio.playPickup();
    return true;
  }
  if (p.chalk.length >= MAX_CHALK) {
    state.showCallout('Chalk pouch empty — pick a mark back up (C on it)');
    return false;
  }
  p.chalk.push({ x: cx, y: cy });
  state.audio.playPickup();
  return true;
}

export function refillFromFlask(state) {
  const p = state.player;
  p.threadCapacity += THREAD_REFILL;
  p.checkpoint = { x: p.gx, y: p.gy };
}

export function knockBackToCheckpoint(state) {
  const p = state.player;
  p.gx = p.checkpoint.x;
  p.gy = p.checkpoint.y;
  p.fx = p.gx;
  p.fy = p.gy;
  p.tx = p.gx;
  p.ty = p.gy;
  p.moving = false;
  p.pathQueue = [];
  p.invuln = 2.5;
  p.trail = [{ x: p.gx, y: p.gy }];
}

export function threadCells(player) {
  return player.threadOn ? player.trail : [];
}

export function chalkSet(player) {
  return new Set(player.chalk.map((c) => keyOf(c.x, c.y)));
}
