// Fog of war and the filling minimap. Explored cells stay dimly remembered;
// the exit appears on the map only once its cell has been lit.

import { visibleCells, keyOf } from './pathfinding.js';
import { PALETTE } from './config.js';

export function computeVisibility(state) {
  const p = state.player;
  const lit = visibleCells(state.maze, p.gx, p.gy, state.lanternRadius);
  state.lit = lit;
  for (const k of lit) state.explored.add(k);
  const gateKey = keyOf(state.maze.gate.x, state.maze.gate.y);
  if (lit.has(gateKey)) state.gateSeen = true;
  const keyCell = state.maze.key;
  if (keyCell && lit.has(keyOf(keyCell.x, keyCell.y))) state.keySeen = true;
  return lit;
}

export function exploredPercent(state) {
  const total = state.maze.w * state.maze.h;
  return Math.round((state.explored.size / total) * 100);
}

export function drawMinimap(ctx, state, x, y, size) {
  const maze = state.maze;
  const cell = size / Math.max(maze.w, maze.h);
  const ox = x + (size - cell * maze.w) / 2;
  const oy = y + 12 + (size - cell * maze.h) / 2;

  ctx.save();
  ctx.fillStyle = 'rgba(7,16,24,0.92)';
  ctx.strokeStyle = '#2dd4bf';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - 6, y - 26, size + 12, size + 96, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MAP  ' + exploredPercent(state) + '% explored', x, y - 8);
  // Fill bar: the map visibly fills as the run explores.
  ctx.fillStyle = '#16324a';
  ctx.beginPath();
  ctx.roundRect(x, y - 2, size, 6, 3);
  ctx.fill();
  ctx.fillStyle = '#2dd4bf';
  ctx.beginPath();
  ctx.roundRect(x, y - 2, Math.max(6, (size * exploredPercent(state)) / 100), 6, 3);
  ctx.fill();

  for (let cy = 0; cy < maze.h; cy++) {
    for (let cx = 0; cx < maze.w; cx++) {
      const k = keyOf(cx, cy);
      const px = ox + cx * cell;
      const py = oy + cy * cell;
      if (!state.explored.has(k)) {
        ctx.fillStyle = '#0a1420';
        ctx.fillRect(px, py, cell, cell);
        continue;
      }
      ctx.fillStyle = state.lit.has(k) ? '#63a8dc' : '#3d74ad';
      ctx.fillRect(px, py, cell, cell);
      // Mini walls so the map reads as a maze, not a blob.
      ctx.strokeStyle = '#0b3520';
      ctx.lineWidth = Math.max(1, cell * 0.22);
      const walls = maze.cells[cy][cx].walls;
      ctx.beginPath();
      if (walls.N) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
      if (walls.S) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
      if (walls.W) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
      if (walls.E) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
      ctx.stroke();
    }
  }

  // Ariadne thread on the map.
  if (state.player.threadOn && state.player.trail.length > 1) {
    ctx.strokeStyle = PALETTE.thread;
    ctx.lineWidth = 2;
    ctx.beginPath();
    state.player.trail.forEach((c, i) => {
      const px = ox + (c.x + 0.5) * cell;
      const py = oy + (c.y + 0.5) * cell;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }

  // Chalk marks.
  ctx.fillStyle = PALETTE.chalk;
  ctx.font = 'bold ' + Math.max(9, cell) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const c of state.player.chalk) {
    ctx.fillText('✕', ox + (c.x + 0.5) * cell, oy + (c.y + 0.72) * cell);
  }

  // Flasks once explored.
  for (const f of maze.flasks) {
    if (f.taken || !state.explored.has(keyOf(f.x, f.y))) continue;
    ctx.fillStyle = PALETTE.flask;
    ctx.beginPath();
    ctx.arc(ox + (f.x + 0.5) * cell, oy + (f.y + 0.5) * cell, Math.max(2, cell * 0.3), 0, Math.PI * 2);
    ctx.fill();
  }

  // Brass key once seen: gold disc with a K so it reads at any size.
  if (maze.key && !state.player.hasKey && state.keySeen) {
    const kx = ox + (maze.key.x + 0.5) * cell;
    const ky = oy + (maze.key.y + 0.5) * cell;
    ctx.fillStyle = PALETTE.key;
    ctx.beginPath();
    ctx.arc(kx, ky, Math.max(4, cell * 0.5), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#451a03';
    ctx.font = 'bold ' + Math.max(8, cell * 0.75) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('K', kx, ky + Math.max(3, cell * 0.27));
  }

  // Exit gate once discovered: pulsing cyan marker.
  if (state.gateSeen) {
    const gx = ox + (maze.gate.x + 0.5) * cell;
    const gy = oy + (maze.gate.y + 0.5) * cell;
    const pulse = 3 + Math.sin(state.time * 4) * 1.2;
    ctx.fillStyle = PALETTE.gate;
    ctx.beginPath();
    ctx.arc(gx, gy, Math.max(3, cell * 0.45) + pulse * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.gateCore;
    ctx.beginPath();
    ctx.arc(gx, gy, Math.max(1.5, cell * 0.2), 0, Math.PI * 2);
    ctx.fill();
  }

  // Wisps show on the map only while lit (fair warning, not radar).
  for (const wisp of state.wisps) {
    if (!state.lit.has(keyOf(wisp.gx, wisp.gy))) continue;
    ctx.fillStyle = PALETTE.wisp;
    ctx.beginPath();
    ctx.arc(ox + (wisp.fx + 0.5) * cell, oy + (wisp.fy + 0.5) * cell, Math.max(2, cell * 0.32), 0, Math.PI * 2);
    ctx.fill();
  }

  // Start cell: green ring so the thread's home end reads on the map too.
  if (state.explored.has(keyOf(maze.start.x, maze.start.y))) {
    ctx.strokeStyle = PALETTE.good;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ox + (maze.start.x + 0.5) * cell, oy + (maze.start.y + 0.5) * cell, Math.max(3, cell * 0.42), 0, Math.PI * 2);
    ctx.stroke();
  }

  // Player dot with white ring.
  const ppx = ox + (state.player.fx + 0.5) * cell;
  const ppy = oy + (state.player.fy + 0.5) * cell;
  ctx.fillStyle = PALETTE.lantern;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ppx, ppy, Math.max(3, cell * 0.42), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Legend strip under the map so every marker reads without the manual.
  const ly = y + size + 28;
  ctx.strokeStyle = 'rgba(45,212,191,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, ly - 12);
  ctx.lineTo(x + size, ly - 12);
  ctx.stroke();
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const legendDot = (lx, rowY, color, label) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(lx + 5, rowY - 4, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(label, lx + 14, rowY);
  };
  // Row 1: gate, key, oil.
  legendDot(x, ly + 4, PALETTE.gate, 'EXIT gate');
  ctx.fillStyle = PALETTE.key;
  ctx.beginPath();
  ctx.arc(x + 88 + 5, ly, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#451a03';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('K', x + 93, ly + 3);
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('brass key', x + 102, ly + 4);
  legendDot(x + 178, ly + 4, PALETTE.flask, 'oil');
  // Row 2: thread, chalk, you.
  ctx.strokeStyle = PALETTE.thread;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, ly + 22);
  ctx.lineTo(x + 12, ly + 22);
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('thread', x + 16, ly + 26);
  ctx.fillStyle = PALETTE.chalk;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('✕', x + 88, ly + 27);
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('chalk', x + 104, ly + 26);
  legendDot(x + 178, ly + 26, PALETTE.lantern, 'you');
  ctx.restore();
}
