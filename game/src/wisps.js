// Wisp AI: patrol between waypoints with BFS paths; chase the player when
// the BFS distance through corridors is within sight range.

import { bfsDistances, findPath, keyOf } from './pathfinding.js';
import { WISP_SIGHT } from './config.js';

export function createWisps(maze, depthCfg, rng) {
  const wisps = [];
  const dist = bfsDistances(maze, maze.start.x, maze.start.y);
  const spawnPool = maze.waypoints
    .filter((w) => dist[w.y][w.x] > 8)
    .concat([{ x: maze.gate.x, y: maze.gate.y }]);
  for (let i = 0; i < depthCfg.wisps; i++) {
    const spot = spawnPool[i % spawnPool.length] || { x: maze.w - 1, y: 0 };
    wisps.push({
      gx: spot.x,
      gy: spot.y,
      fx: spot.x,
      fy: spot.y,
      tx: spot.x,
      ty: spot.y,
      moving: false,
      path: [],
      mode: 'patrol',
      waypointIdx: i % Math.max(1, maze.waypoints.length),
      speed: depthCfg.wispSpeed * (0.92 + i * 0.06),
      trail: [],
      alert: 0,
      warnCooldown: 0,
    });
  }
  return wisps;
}

function nextPatrolPath(state, wisp) {
  const maze = state.maze;
  if (maze.waypoints.length === 0) return;
  wisp.waypointIdx = (wisp.waypointIdx + 1) % maze.waypoints.length;
  const target = maze.waypoints[wisp.waypointIdx];
  const path = findPath(maze, wisp.gx, wisp.gy, target.x, target.y);
  wisp.path = path ? path.slice(1) : [];
}

function chasePath(state, wisp) {
  const p = state.player;
  const path = findPath(state.maze, wisp.gx, wisp.gy, p.gx, p.gy);
  wisp.path = path ? path.slice(1) : [];
}

// Returns the wisp that caught the player this frame, or null.
export function updateWisps(state, dt) {
  const p = state.player;
  const distFromPlayer = bfsDistances(state.maze, p.gx, p.gy);
  let caught = null;

  for (const wisp of state.wisps) {
    if (wisp.warnCooldown > 0) wisp.warnCooldown -= dt;
    const sightDist = distFromPlayer[wisp.gy][wisp.gx];
    const canSee = sightDist <= WISP_SIGHT;
    const wasChasing = wisp.mode === 'chase';
    wisp.mode = canSee ? 'chase' : 'patrol';
    wisp.alert = canSee ? 1 : Math.max(0, wisp.alert - dt * 2);
    if (canSee && !wasChasing && wisp.warnCooldown <= 0) {
      state.audio.playWispWarn();
      wisp.warnCooldown = 2.5;
    }

    if (!wisp.moving) {
      if (wisp.mode === 'chase') chasePath(state, wisp);
      else if (wisp.path.length === 0) nextPatrolPath(state, wisp);
      if (wisp.path.length > 0) {
        const next = wisp.path.shift();
        wisp.tx = next.x;
        wisp.ty = next.y;
        wisp.moving = true;
      }
    }

    if (wisp.moving) {
      const speedMul = state.difficultyCfg.wispSpeedMul;
      const speed = wisp.speed * speedMul * dt;
      const dx = wisp.tx - wisp.fx;
      const dy = wisp.ty - wisp.fy;
      const dist = Math.hypot(dx, dy);
      if (dist <= speed) {
        wisp.gx = wisp.tx;
        wisp.gy = wisp.ty;
        wisp.fx = wisp.tx;
        wisp.fy = wisp.ty;
        wisp.moving = false;
        if (wisp.mode === 'chase') wisp.path = [];
      } else {
        wisp.fx += (dx / dist) * speed;
        wisp.fy += (dy / dist) * speed;
      }
    }

    wisp.trail.push({ x: wisp.fx, y: wisp.fy });
    if (wisp.trail.length > 14) wisp.trail.shift();

    const touching =
      Math.hypot(wisp.fx - p.fx, wisp.fy - p.fy) < 0.55 ||
      (wisp.gx === p.gx && wisp.gy === p.gy);
    if (touching && p.invuln <= 0) caught = wisp;
  }
  return caught;
}

export function wispCellKey(wisp) {
  return keyOf(wisp.gx, wisp.gy);
}
