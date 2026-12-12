// Procedural maze generation: recursive backtracker, braid pass for loops,
// then placement of the exit gate, brass key, oil flasks and wisp waypoints.

import { DIRS, bfsDistances, keyOf } from './pathfinding.js';

function blankCells(w, h) {
  const cells = [];
  for (let y = 0; y < h; y++) {
    const row = [];
    for (let x = 0; x < w; x++) {
      row.push({ x, y, walls: { N: true, E: true, S: true, W: true }, visited: false });
    }
    cells.push(row);
  }
  return cells;
}

function carve(cells, x, y, dir) {
  cells[y][x].walls[dir.wall] = false;
  cells[y + dir.dy][x + dir.dx].walls[dir.opp] = false;
}

// Iterative recursive-backtracker: a perfect maze (exactly one route between
// any two cells) before braiding.
export function carvePerfectMaze(w, h, rng) {
  const cells = blankCells(w, h);
  const stack = [{ x: 0, y: h - 1 }];
  cells[h - 1][0].visited = true;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = [];
    for (const d of DIRS) {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      if (nx >= 0 && ny >= 0 && nx < w && ny < h && !cells[ny][nx].visited) {
        options.push(d);
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const dir = rng.choice(options);
    carve(cells, cur.x, cur.y, dir);
    cells[cur.y + dir.dy][cur.x + dir.dx].visited = true;
    stack.push({ x: cur.x + dir.dx, y: cur.y + dir.dy });
  }
  return cells;
}

function openDegree(cells, x, y) {
  const w = cells[y][x].walls;
  return (w.N ? 0 : 1) + (w.E ? 0 : 1) + (w.S ? 0 : 1) + (w.W ? 0 : 1);
}

// Braid: knock extra holes at dead ends so the maze gains loops. Loops give
// the player real route choices and give wisps more than one way to arrive.
export function braidMaze(cells, w, h, rng, braidChance) {
  const deadEnds = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (openDegree(cells, x, y) === 1) deadEnds.push({ x, y });
    }
  }
  for (const cell of rng.shuffle(deadEnds)) {
    if (!rng.chance(braidChance)) continue;
    const closed = DIRS.filter((d) => {
      const nx = cell.x + d.dx;
      const ny = cell.y + d.dy;
      return cells[cell.y][cell.x].walls[d.wall] && nx >= 0 && ny >= 0 && nx < w && ny < h;
    });
    if (closed.length > 0) carve(cells, cell.x, cell.y, rng.choice(closed));
  }
}

function farthestCell(dist, w, h) {
  let best = { x: 0, y: 0 };
  let bestD = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (dist[y][x] > bestD && dist[y][x] !== Infinity) {
        bestD = dist[y][x];
        best = { x, y };
      }
    }
  }
  return best;
}

// Gate goes to the cell farthest from the start. On locked depths the brass
// key goes to the dead end that maximises start-distance + gate-distance, so
// fetching it is a genuine detour. Flasks sit on far cells; waypoints are
// dead ends and far cells for wisp patrols.
export function placeKeyAndGate(maze, depthCfg, rng) {
  const { w, h } = maze;
  const start = { x: 0, y: h - 1 };
  const fromStart = bfsDistances(maze, start.x, start.y);
  const gate = farthestCell(fromStart, w, h);
  const fromGate = bfsDistances(maze, gate.x, gate.y);

  const deadEnds = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (openDegree(maze.cells, x, y) === 1) deadEnds.push({ x, y });
    }
  }

  let key = null;
  if (depthCfg.locked) {
    let bestScore = -1;
    for (const c of deadEnds) {
      if ((c.x === start.x && c.y === start.y) || (c.x === gate.x && c.y === gate.y)) continue;
      const score = fromStart[c.y][c.x] + fromGate[c.y][c.x];
      if (score > bestScore) {
        bestScore = score;
        key = { x: c.x, y: c.y };
      }
    }
    if (!key) key = farthestCell(fromGate, w, h);
  }

  const taken = new Set([keyOf(start.x, start.y), keyOf(gate.x, gate.y)]);
  if (key) taken.add(keyOf(key.x, key.y));

  const farCells = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!taken.has(keyOf(x, y))) farCells.push({ x, y, d: fromStart[y][x] });
    }
  }
  farCells.sort((a, b) => b.d - a.d);
  const flaskPool = rng.shuffle(farCells.slice(0, Math.max(8, Math.floor(farCells.length / 3))));
  const flasks = [];
  for (const c of flaskPool) {
    if (flasks.length >= depthCfg.flasks) break;
    if (flasks.some((f) => Math.abs(f.x - c.x) + Math.abs(f.y - c.y) < 4)) continue;
    flasks.push({ x: c.x, y: c.y, taken: false });
    taken.add(keyOf(c.x, c.y));
  }

  const waypoints = [];
  for (const c of rng.shuffle(deadEnds)) {
    if (waypoints.length >= 8) break;
    if (c.x === start.x && c.y === start.y) continue;
    waypoints.push({ x: c.x, y: c.y });
  }
  if (waypoints.length < 3) {
    for (const c of farCells.slice(0, 6)) waypoints.push({ x: c.x, y: c.y });
  }

  return { start, gate, key, flasks, waypoints };
}

export function generateMaze(depthCfg, rng) {
  const w = depthCfg.size;
  const h = depthCfg.size;
  const cells = carvePerfectMaze(w, h, rng);
  braidMaze(cells, w, h, rng, depthCfg.braid);
  const maze = { w, h, cells };
  const placed = placeKeyAndGate(maze, depthCfg, rng);
  maze.start = placed.start;
  maze.gate = placed.gate;
  maze.key = placed.key;
  maze.flasks = placed.flasks;
  maze.waypoints = placed.waypoints;
  maze.locked = depthCfg.locked;
  return maze;
}
