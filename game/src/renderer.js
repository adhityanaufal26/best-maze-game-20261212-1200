// World rendering: stone floors, hedge walls with leaf speckle, lantern
// lighting, gate/key/flask art, wisps with trails, thread and chalk, plus
// the edge beacon that keeps the way out findable through fog.

import { CELL, PALETTE, VIEW_W, VIEW_H, depthTint } from './config.js';
import { keyOf } from './pathfinding.js';
import { cellHash } from './random.js';

export function cellToScreen(state, cx, cy) {
  return {
    x: (cx - state.camera.x) * CELL + VIEW_W / 2,
    y: (cy - state.camera.y) * CELL + VIEW_H / 2 + 24,
  };
}

export function screenToCell(state, sx, sy) {
  const cx = Math.floor((sx - VIEW_W / 2) / CELL + state.camera.x);
  const cy = Math.floor((sy - VIEW_H / 2 - 24) / CELL + state.camera.y);
  return { x: cx, y: cy };
}

function drawFloorTile(ctx, sx, sy, cx, cy, dim) {
  const alt = (cx + cy) % 2 === 0;
  ctx.fillStyle = alt ? PALETTE.floorA : PALETTE.floorB;
  ctx.fillRect(sx, sy, CELL, CELL);
  ctx.strokeStyle = PALETTE.floorEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(sx + 0.5, sy + 0.5, CELL - 1, CELL - 1);
  // Stone speckle, deterministic per cell.
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 3; i++) {
    const rx = sx + 6 + cellHash(cx, cy, i) * (CELL - 12);
    const ry = sy + 6 + cellHash(cx, cy, i + 7) * (CELL - 12);
    ctx.fillRect(rx, ry, 3, 2);
  }
  if (dim) {
    // Remembered corridors stay clearly readable: dim, never murky.
    ctx.fillStyle = 'rgba(4,10,18,0.27)';
    ctx.fillRect(sx, sy, CELL, CELL);
  }
}

function drawHedgeSegment(ctx, x, y, w, h, seedX, seedY) {
  ctx.fillStyle = PALETTE.hedgeDark;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = PALETTE.hedge;
  ctx.beginPath();
  ctx.roundRect(x + 1.5, y + 1.5, Math.max(1, w - 3), Math.max(1, h - 3), 4);
  ctx.fill();
  // Leaf speckle highlights.
  ctx.fillStyle = PALETTE.hedgeLight;
  const leaves = Math.max(2, Math.floor((w * h) / 160));
  for (let i = 0; i < leaves; i++) {
    const lx = x + 3 + cellHash(seedX, seedY, i + 20) * Math.max(2, w - 6);
    const ly = y + 3 + cellHash(seedX, seedY, i + 40) * Math.max(2, h - 6);
    ctx.beginPath();
    ctx.arc(lx, ly, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWallsForCell(ctx, maze, cx, cy, sx, sy) {
  const walls = maze.cells[cy][cx].walls;
  const t = 11;
  if (walls.N) drawHedgeSegment(ctx, sx - 2, sy - t / 2, CELL + 4, t, cx, cy);
  if (walls.S) drawHedgeSegment(ctx, sx - 2, sy + CELL - t / 2, CELL + 4, t, cx, cy + 50);
  if (walls.W) drawHedgeSegment(ctx, sx - t / 2, sy - 2, t, CELL + 4, cx + 90, cy);
  if (walls.E) drawHedgeSegment(ctx, sx + CELL - t / 2, sy - 2, t, CELL + 4, cx + 130, cy);
}

function drawGate(ctx, sx, sy, time, locked, hasKey) {
  const cx = sx + CELL / 2;
  const cy = sy + CELL / 2;
  const pulse = 1 + Math.sin(time * 3.2) * 0.12;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 46 * pulse);
  glow.addColorStop(0, 'rgba(125,249,255,0.85)');
  glow.addColorStop(0.4, 'rgba(56,189,248,0.35)');
  glow.addColorStop(1, 'rgba(56,189,248,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, 46 * pulse, 0, Math.PI * 2);
  ctx.fill();
  // Pulsing halo ring: the way out announces itself across the frame.
  ctx.strokeStyle = 'rgba(125,249,255,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy + 4, 22 + Math.sin(time * 3.2) * 2.5, 0, Math.PI * 2);
  ctx.stroke();
  // Arch.
  ctx.strokeStyle = PALETTE.gate;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy + 8, 17, Math.PI, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 17, cy + 8);
  ctx.lineTo(cx - 17, cy + 21);
  ctx.moveTo(cx + 17, cy + 8);
  ctx.lineTo(cx + 17, cy + 21);
  ctx.stroke();
  ctx.fillStyle = PALETTE.gateCore;
  ctx.beginPath();
  ctx.arc(cx, cy + 4, 5.5 * pulse, 0, Math.PI * 2);
  ctx.fill();
  if (locked && !hasKey) {
    // Chain + padlock so the lock reads instantly.
    ctx.strokeStyle = PALETTE.key;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy + 6);
    ctx.lineTo(cx + 14, cy + 14);
    ctx.moveTo(cx + 14, cy + 6);
    ctx.lineTo(cx - 14, cy + 14);
    ctx.stroke();
    ctx.fillStyle = PALETTE.key;
    ctx.beginPath();
    ctx.roundRect(cx - 6, cy + 8, 12, 10, 2);
    ctx.fill();
  }
  // EXIT label on a dark pill so it survives any background at a glance.
  ctx.fillStyle = 'rgba(4,20,28,0.88)';
  ctx.beginPath();
  ctx.roundRect(cx - 24, sy + 1, 48, 18, 6);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gate;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#e0fbff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(locked && hasKey ? 'EXIT ✓' : 'EXIT', cx, sy + 15);
}

function drawKey(ctx, sx, sy, time) {
  const cx = sx + CELL / 2;
  const cy = sy + CELL / 2 + Math.sin(time * 2.4) * 2;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 24);
  glow.addColorStop(0, 'rgba(255,197,61,0.7)');
  glow.addColorStop(1, 'rgba(255,197,61,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.key;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx - 6, cy, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + 13, cy);
  ctx.moveTo(cx + 9, cy);
  ctx.lineTo(cx + 9, cy + 6);
  ctx.moveTo(cx + 13, cy);
  ctx.lineTo(cx + 13, cy + 7);
  ctx.stroke();
  ctx.fillStyle = '#fff7d6';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('KEY', cx, sy + CELL - 4);
}

function drawFlask(ctx, sx, sy, time) {
  const cx = sx + CELL / 2;
  const cy = sy + CELL / 2;
  const bob = Math.sin(time * 2 + sx) * 1.5;
  ctx.fillStyle = 'rgba(255,159,67,0.25)';
  ctx.beginPath();
  ctx.arc(cx, cy + bob, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.flask;
  ctx.beginPath();
  ctx.roundRect(cx - 5, cy - 2 + bob, 10, 13, 3);
  ctx.fill();
  ctx.fillRect(cx - 2.5, cy - 8 + bob, 5, 6);
  ctx.fillStyle = '#fff3e0';
  ctx.beginPath();
  ctx.arc(cx, cy + 5 + bob, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('OIL', cx, sy + CELL - 3);
}

function drawPlayer(ctx, sx, sy, state) {
  const p = state.player;
  const cx = sx + CELL / 2;
  const cy = sy + CELL / 2;
  const blink = p.invuln > 0 && Math.floor(state.time * 10) % 2 === 0;
  if (blink) ctx.globalAlpha = 0.45;
  // Bright keeper ring: the player pops out of any corridor at a glance.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy + 2, 16, 0, Math.PI * 2);
  ctx.stroke();
  // Cloak body.
  ctx.fillStyle = '#7c3aed';
  ctx.beginPath();
  ctx.arc(cx, cy + 3, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(cx, cy - 5, 8, 0, Math.PI * 2);
  ctx.fill();
  // Lantern in hand.
  const lx = cx + p.facing * 13;
  const ly = cy + 4;
  ctx.fillStyle = PALETTE.lanternWarm;
  ctx.beginPath();
  ctx.roundRect(lx - 4, ly - 5, 8, 10, 2);
  ctx.fill();
  ctx.fillStyle = '#fffbe6';
  ctx.beginPath();
  ctx.arc(lx, ly, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(3,8,15,0.92)';
  ctx.lineWidth = 4;
  ctx.strokeText('YOU', cx, sy + 10);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('YOU', cx, sy + 10);
}

function drawWisp(ctx, sx, sy, wisp, time) {
  const cx = sx + CELL / 2;
  const cy = sy + CELL / 2 + Math.sin(time * 3 + wisp.gx) * 2;
  // Trail.
  wisp.trail.forEach((t, i) => {
    ctx.fillStyle = 'rgba(168,216,255,' + (0.05 + (i / wisp.trail.length) * 0.16) + ')';
    ctx.beginPath();
    ctx.arc(sx + CELL / 2 + (t.x - wisp.fx) * CELL, sy + CELL / 2 + (t.y - wisp.fy) * CELL, 7, 0, Math.PI * 2);
    ctx.fill();
  });
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 26);
  glow.addColorStop(0, 'rgba(234,246,255,0.9)');
  glow.addColorStop(0.4, 'rgba(125,211,252,0.45)');
  glow.addColorStop(1, 'rgba(125,211,252,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.wispCore;
  ctx.beginPath();
  ctx.arc(cx, cy, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0c4a6e';
  ctx.beginPath();
  ctx.arc(cx - 3, cy - 1, 1.8, 0, Math.PI * 2);
  ctx.arc(cx + 3, cy - 1, 1.8, 0, Math.PI * 2);
  ctx.fill();
  if (wisp.mode === 'chase') {
    // Alarm ring + oversized alert: a chasing wisp reads as danger instantly.
    ctx.strokeStyle = 'rgba(248,113,113,0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 15 + Math.sin(time * 7) * 1.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#450a0a';
    ctx.lineWidth = 5;
    ctx.strokeText('!', cx + 16, cy - 9);
    ctx.fillStyle = PALETTE.danger;
    ctx.fillText('!', cx + 16, cy - 9);
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.strokeStyle = 'rgba(3,8,15,0.92)';
    ctx.lineWidth = 4;
    ctx.strokeText('WISP', cx, sy + CELL - 2);
    ctx.fillStyle = '#fda4af';
    ctx.fillText('WISP', cx, sy + CELL - 2);
  }
}

function drawThread(ctx, state) {
  const trail = state.player.trail;
  if (!state.player.threadOn || trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const traceRoute = () => {
    ctx.beginPath();
    trail.forEach((c, i) => {
      const s = cellToScreen(state, c.x + 0.5, c.y + 0.5);
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    });
  };
  // Soft glow under a bright core: the route home reads over any floor.
  ctx.strokeStyle = 'rgba(255,107,157,0.28)';
  ctx.lineWidth = 9;
  traceRoute();
  ctx.stroke();
  ctx.strokeStyle = PALETTE.thread;
  ctx.lineWidth = 4.5;
  ctx.setLineDash([9, 5]);
  traceRoute();
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawChalkMarks(ctx, state) {
  ctx.save();
  ctx.strokeStyle = PALETTE.chalk;
  ctx.lineWidth = 3;
  for (const c of state.player.chalk) {
    const s = cellToScreen(state, c.x, c.y);
    const cx = s.x + CELL / 2;
    const cy = s.y + CELL / 2;
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy - 8);
    ctx.lineTo(cx + 8, cy + 8);
    ctx.moveTo(cx + 8, cy - 8);
    ctx.lineTo(cx - 8, cy + 8);
    ctx.stroke();
  }
  ctx.restore();
}

// Edge beacon: a glowing arrow at the viewport edge pointing at the gate so
// the way out always feels findable, even before it is discovered.
function drawGateBeacon(ctx, state) {
  const gate = state.maze.gate;
  const gs = cellToScreen(state, gate.x + 0.5, gate.y + 0.5);
  const margin = 46;
  const onScreen = gs.x > margin && gs.x < VIEW_W - margin && gs.y > 90 && gs.y < VIEW_H - margin;
  if (onScreen) return;
  const cx = VIEW_W / 2;
  const cy = VIEW_H / 2 + 24;
  const angle = Math.atan2(gs.y - cy, gs.x - cx);
  let bx = Math.max(margin, Math.min(VIEW_W - margin, gs.x));
  const by = Math.max(110, Math.min(VIEW_H - margin, gs.y));
  if (bx > 985 && by < 370) bx = 985; // keep clear of the minimap panel
  const pulse = 1 + Math.sin(state.time * 3.2) * 0.15;
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(125,249,255,0.25)';
  ctx.beginPath();
  ctx.arc(0, 0, 26 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.gate;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-8, -9);
  ctx.lineTo(-8, 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#e0fbff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EXIT →', bx, by < 150 ? by + 42 : by - 30);
}

// Floating pickup text ("+35 OIL", "BRASS KEY!") that rises and fades.
function drawFloaters(ctx, state) {
  if (!state.floaters) return;
  for (const f of state.floaters) {
    const s = cellToScreen(state, f.x + 0.5, f.y + 0.5);
    const rise = (f.age || 0) * 30;
    const alpha = Math.max(0, 1 - (f.age || 0) / 1.6);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(3,8,15,0.9)';
    ctx.lineWidth = 5;
    ctx.strokeText(f.text, s.x, s.y - 26 - rise);
    ctx.fillStyle = f.color || '#ffb347';
    ctx.fillText(f.text, s.x, s.y - 26 - rise);
    ctx.restore();
  }
}

// Expanding gold ring the moment the brass key is picked up.
function drawKeyFlash(ctx, state) {
  const kf = state.keyFlash;
  if (!kf) return;
  const s = cellToScreen(state, kf.x + 0.5, kf.y + 0.5);
  const t = Math.min(1, (kf.age || 0) / 0.9);
  ctx.save();
  ctx.globalAlpha = (1 - t) * 0.9;
  ctx.strokeStyle = PALETTE.key;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(s.x, s.y, 10 + t * 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// Pulsing red edge vignette while a wisp is actively chasing: danger you
// can feel at the edge of vision without covering the maze.
function drawChaseVignette(ctx, state) {
  const chasing = state.wisps.some(
    (w) => w.mode === 'chase' && (state.lit.has(keyOf(w.gx, w.gy)) || state.lit.has(keyOf(w.tx, w.ty)))
  );
  if (!chasing) return;
  const pulse = 0.2 + Math.sin(state.time * 6) * 0.07;
  const grad = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2 + 24, 300, VIEW_W / 2, VIEW_H / 2 + 24, 780);
  grad.addColorStop(0, 'rgba(220,38,38,0)');
  grad.addColorStop(0.72, 'rgba(220,38,38,' + (pulse * 0.35).toFixed(3) + ')');
  grad.addColorStop(1, 'rgba(220,38,38,' + pulse.toFixed(3) + ')');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export function drawWorld(ctx, state) {
  ctx.fillStyle = PALETTE.bgDeep;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const maze = state.maze;
  const shake = state.player.bumpShake > 0 ? Math.sin(state.time * 60) * 3 * state.player.bumpShake : 0;

  ctx.save();
  ctx.translate(shake, 0);

  // Visible cell window.
  const minCx = Math.max(0, Math.floor(state.camera.x - VIEW_W / CELL / 2) - 1);
  const maxCx = Math.min(maze.w - 1, Math.ceil(state.camera.x + VIEW_W / CELL / 2) + 1);
  const minCy = Math.max(0, Math.floor(state.camera.y - VIEW_H / CELL / 2) - 1);
  const maxCy = Math.min(maze.h - 1, Math.ceil(state.camera.y + VIEW_H / CELL / 2) + 1);

  // Floors: lit bright, explored dim, unexplored void.
  for (let cy = minCy; cy <= maxCy; cy++) {
    for (let cx = minCx; cx <= maxCx; cx++) {
      const s = cellToScreen(state, cx, cy);
      const k = keyOf(cx, cy);
      if (state.lit.has(k)) drawFloorTile(ctx, s.x, s.y, cx, cy, false);
      else if (state.explored.has(k)) drawFloorTile(ctx, s.x, s.y, cx, cy, true);
      else {
        ctx.fillStyle = '#050b12';
        ctx.fillRect(s.x, s.y, CELL, CELL);
      }
    }
  }

  // Depth tint wash: the garden's colour deepens as the run descends.
  const tint = depthTint(state.depth);
  if (tint) {
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  drawThread(ctx, state);

  // Walls for lit + explored cells.
  for (let cy = minCy; cy <= maxCy; cy++) {
    for (let cx = minCx; cx <= maxCx; cx++) {
      const k = keyOf(cx, cy);
      if (!state.explored.has(k)) continue;
      const s = cellToScreen(state, cx, cy);
      ctx.globalAlpha = state.lit.has(k) ? 1 : 0.88;
      drawWallsForCell(ctx, maze, cx, cy, s.x, s.y);
      ctx.globalAlpha = 1;
    }
  }

  drawChalkMarks(ctx, state);

  // Start marker.
  {
    const s = cellToScreen(state, maze.start.x, maze.start.y);
    if (state.explored.has(keyOf(maze.start.x, maze.start.y))) {
      ctx.fillStyle = PALETTE.good;
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('START', s.x + CELL / 2, s.y + 13);
    }
  }

  // Flasks, key, gate (gate/key glow shows when explored; full art when lit).
  for (const f of maze.flasks) {
    if (f.taken) continue;
    const k = keyOf(f.x, f.y);
    if (!state.explored.has(k)) continue;
    const s = cellToScreen(state, f.x, f.y);
    ctx.globalAlpha = state.lit.has(k) ? 1 : 0.6;
    drawFlask(ctx, s.x, s.y, state.time);
    ctx.globalAlpha = 1;
  }
  if (maze.key && !state.player.hasKey) {
    const k = keyOf(maze.key.x, maze.key.y);
    if (state.explored.has(k)) {
      const s = cellToScreen(state, maze.key.x, maze.key.y);
      ctx.globalAlpha = state.lit.has(k) ? 1 : 0.65;
      drawKey(ctx, s.x, s.y, state.time);
      ctx.globalAlpha = 1;
    }
  }
  {
    const k = keyOf(maze.gate.x, maze.gate.y);
    const s = cellToScreen(state, maze.gate.x, maze.gate.y);
    if (state.explored.has(k)) {
      ctx.globalAlpha = state.lit.has(k) ? 1 : 0.8;
      drawGate(ctx, s.x, s.y, state.time, maze.locked, state.player.hasKey);
      ctx.globalAlpha = 1;
    }
  }

  // Wisps only render when their cell is lit (fog stays honest).
  for (const wisp of state.wisps) {
    if (!state.lit.has(keyOf(wisp.gx, wisp.gy)) && !state.lit.has(keyOf(wisp.tx, wisp.ty))) continue;
    const s = cellToScreen(state, wisp.fx, wisp.fy);
    drawWisp(ctx, s.x, s.y, wisp, state.time);
  }

  // Player.
  {
    const s = cellToScreen(state, state.player.fx, state.player.fy);
    drawPlayer(ctx, s.x, s.y, state);
  }

  // Lantern light: warm radial gradient centred on the player.
  {
    const s = cellToScreen(state, state.player.fx + 0.5, state.player.fy + 0.5);
    const radiusPx = state.lanternRadius * CELL;
    const grad = ctx.createRadialGradient(s.x, s.y, 10, s.x, s.y, radiusPx);
    grad.addColorStop(0, 'rgba(255,217,122,0.34)');
    grad.addColorStop(0.55, 'rgba(255,179,71,0.16)');
    grad.addColorStop(1, 'rgba(255,179,71,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(s.x, s.y, radiusPx, 0, Math.PI * 2);
    ctx.fill();
    // Darkness vignette beyond the lantern: mood at the edges, maze intact.
    const dark = ctx.createRadialGradient(s.x, s.y, radiusPx * 0.7, s.x, s.y, radiusPx * 2.1);
    dark.addColorStop(0, 'rgba(3,8,15,0)');
    dark.addColorStop(1, 'rgba(3,8,15,0.40)');
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  drawKeyFlash(ctx, state);
  drawFloaters(ctx, state);
  drawChaseVignette(ctx, state);

  ctx.restore();

  drawGateBeacon(ctx, state);

  // Hurt flash.
  if (state.hurtFlash > 0) {
    ctx.fillStyle = 'rgba(248,113,113,' + Math.min(0.45, state.hurtFlash) + ')';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}
