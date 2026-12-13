// pathfinding.js: BFS distances and paths through open passages.
// Used for click-to-walk, warden patrol/chase, charting radius and the
// compass route reveal.

'use strict';

function openNeighbours(maze, x, y) {
  const cell = maze.cells[cellIndex(maze, x, y)];
  const out = [];
  for (const d of DIRS) {
    if (cell.walls[d.name]) continue;
    const nx = x + d.dx, ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= maze.w || ny >= maze.h) continue;
    out.push({ x: nx, y: ny, dir: d.name });
  }
  return out;
}

function canStep(maze, x, y, dirName) {
  const cell = maze.cells[cellIndex(maze, x, y)];
  if (cell.walls[dirName]) return false;
  const d = DIRS.find(dd => dd.name === dirName);
  const nx = x + d.dx, ny = y + d.dy;
  return nx >= 0 && ny >= 0 && nx < maze.w && ny < maze.h;
}

function bfsDistances(maze, sx, sy) {
  const dist = new Array(maze.w * maze.h).fill(-1);
  const queue = [{ x: sx, y: sy }];
  dist[cellIndex(maze, sx, sy)] = 0;
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const cd = dist[cellIndex(maze, cur.x, cur.y)];
    for (const nb of openNeighbours(maze, cur.x, cur.y)) {
      const i = cellIndex(maze, nb.x, nb.y);
      if (dist[i] !== -1) continue;
      dist[i] = cd + 1;
      queue.push(nb);
    }
  }
  return dist;
}

function bfsPath(maze, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [{ x: sx, y: sy }];
  const prev = new Map();
  const seen = new Set([sx + ',' + sy]);
  const queue = [{ x: sx, y: sy }];
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    for (const nb of openNeighbours(maze, cur.x, cur.y)) {
      const k = nb.x + ',' + nb.y;
      if (seen.has(k)) continue;
      seen.add(k);
      prev.set(k, cur);
      if (nb.x === tx && nb.y === ty) {
        const path = [{ x: tx, y: ty }];
        let p = cur;
        while (p) {
          path.unshift({ x: p.x, y: p.y });
          p = prev.get(p.x + ',' + p.y);
        }
        return path;
      }
      queue.push(nb);
    }
  }
  return null;
}

function bfsDistanceBetween(maze, sx, sy, tx, ty) {
  const dist = bfsDistances(maze, sx, sy);
  return dist[cellIndex(maze, tx, ty)];
}

// Cells within `radius` corridor steps of (x, y): what the surveyor inks.
function cellsWithinRadius(maze, x, y, radius) {
  const dist = bfsDistances(maze, x, y);
  const out = [];
  for (const c of maze.cells) {
    const d = dist[cellIndex(maze, c.x, c.y)];
    if (d >= 0 && d <= radius) out.push(c);
  }
  return out;
}

function compassTargetFor(state) {
  const s = state.survey;
  if (s.cfg.key && s.key && !s.key.taken && !state.player.hasKey) {
    return { x: s.key.x, y: s.key.y, label: 'KEY' };
  }
  return { x: s.exit.x, y: s.exit.y, label: 'EXIT' };
}

function compassRouteFor(state) {
  const t = compassTargetFor(state);
  const p = state.player;
  const path = bfsPath(state.survey.maze, p.cx, p.cy, t.x, t.y);
  return { target: t, path: path || [] };
}
