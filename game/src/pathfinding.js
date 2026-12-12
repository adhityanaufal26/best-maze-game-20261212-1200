// BFS pathfinding over maze cells. Walls live on each cell as N/E/S/W flags.

export const DIRS = [
  { dx: 0, dy: -1, wall: 'N', opp: 'S' },
  { dx: 1, dy: 0, wall: 'E', opp: 'W' },
  { dx: 0, dy: 1, wall: 'S', opp: 'N' },
  { dx: -1, dy: 0, wall: 'W', opp: 'E' },
];

export function keyOf(x, y) {
  return x + ',' + y;
}

export function inBounds(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.w && y < maze.h;
}

export function openNeighbors(maze, x, y) {
  const cell = maze.cells[y][x];
  const out = [];
  for (const d of DIRS) {
    if (cell.walls[d.wall]) continue;
    const nx = x + d.dx;
    const ny = y + d.dy;
    if (inBounds(maze, nx, ny)) out.push({ x: nx, y: ny, dir: d });
  }
  return out;
}

export function canStep(maze, x, y, dx, dy) {
  if (!inBounds(maze, x, y)) return false;
  const cell = maze.cells[y][x];
  for (const d of DIRS) {
    if (d.dx === dx && d.dy === dy) {
      if (cell.walls[d.wall]) return false;
      return inBounds(maze, x + dx, y + dy);
    }
  }
  return false;
}

// Full BFS distance field from (sx, sy). Unreachable cells stay Infinity.
export function bfsDistances(maze, sx, sy) {
  const dist = [];
  for (let y = 0; y < maze.h; y++) dist.push(new Array(maze.w).fill(Infinity));
  if (!inBounds(maze, sx, sy)) return dist;
  dist[sy][sx] = 0;
  const queue = [{ x: sx, y: sy }];
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    for (const n of openNeighbors(maze, cur.x, cur.y)) {
      if (dist[n.y][n.x] === Infinity) {
        dist[n.y][n.x] = dist[cur.y][cur.x] + 1;
        queue.push({ x: n.x, y: n.y });
      }
    }
  }
  return dist;
}

// Shortest open path from start to target, inclusive of both ends, or null.
export function findPath(maze, sx, sy, tx, ty) {
  if (!inBounds(maze, sx, sy) || !inBounds(maze, tx, ty)) return null;
  if (sx === tx && sy === ty) return [{ x: sx, y: sy }];
  const prev = new Map();
  const seen = new Set([keyOf(sx, sy)]);
  const queue = [{ x: sx, y: sy }];
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    for (const n of openNeighbors(maze, cur.x, cur.y)) {
      const k = keyOf(n.x, n.y);
      if (seen.has(k)) continue;
      seen.add(k);
      prev.set(k, cur);
      if (n.x === tx && n.y === ty) {
        const path = [{ x: tx, y: ty }];
        let p = cur;
        while (p) {
          path.push({ x: p.x, y: p.y });
          p = prev.get(keyOf(p.x, p.y));
        }
        path.reverse();
        return path;
      }
      queue.push({ x: n.x, y: n.y });
    }
  }
  return null;
}

// Cells lit by a lantern at (px, py): reachable through open corridors and
// within the Euclidean lantern radius, so light bends around corners a little
// but never leaks through hedge walls.
export function visibleCells(maze, px, py, radius) {
  const dist = bfsDistances(maze, px, py);
  const lit = new Set();
  const maxSteps = Math.ceil(radius * 1.6);
  for (let y = 0; y < maze.h; y++) {
    for (let x = 0; x < maze.w; x++) {
      if (dist[y][x] > maxSteps) continue;
      const euclid = Math.hypot(x - px, y - py);
      if (euclid <= radius + 0.35) lit.add(keyOf(x, y));
    }
  }
  lit.add(keyOf(px, py));
  return lit;
}

// BFS distance between two cells (Infinity when walled off).
export function bfsDistance(maze, ax, ay, bx, by) {
  const dist = bfsDistances(maze, ax, ay);
  if (!inBounds(maze, bx, by)) return Infinity;
  return dist[by][bx];
}
