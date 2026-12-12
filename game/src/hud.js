// HUD and screens: in-run heads-up display, the title screen that doubles
// as a full manual, depth-complete interstitial, final win screen and pause.

import { PALETTE, VIEW_W, VIEW_H, DEPTHS, DIFFICULTIES, formatTime, gradeFor, MAX_CHALK } from './config.js';
import { exploredPercent } from './fog-and-map.js';

function panel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill || 'rgba(13,29,46,0.96)';
  ctx.strokeStyle = '#2dd4bf';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
}

function button(ctx, state, id, x, y, w, h, label, active) {
  ctx.fillStyle = active ? '#0f766e' : '#164e63';
  ctx.strokeStyle = active ? '#5eead4' : '#67e8f9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 9);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 6);
  state.buttons.push({ id, x, y, w, h });
}

export function drawHUD(ctx, state) {
  const cfg = DEPTHS[state.depth - 1];
  ctx.save();
  // Top bar.
  ctx.fillStyle = 'rgba(7,16,24,0.92)';
  ctx.fillRect(0, 0, VIEW_W, 72);
  ctx.strokeStyle = '#134e4a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 72);
  ctx.lineTo(VIEW_W, 72);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.lantern;
  ctx.font = 'bold 27px system-ui, sans-serif';
  ctx.fillText('Depth ' + state.depth + ' / 8', 16, 33);
  ctx.fillStyle = state.screen === 'win' ? PALETTE.good : PALETTE.muted;
  ctx.font = 'bold 15.5px system-ui, sans-serif';
  ctx.fillText(
    state.screen === 'win'
      ? 'Run complete ✓'
      : cfg.locked
        ? state.player.hasKey
          ? 'Gate unlocked · key held'
          : 'Locked gate · key needed'
        : 'Open gate',
    16,
    57
  );

  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 27px system-ui, sans-serif';
  ctx.fillText('⏱ ' + formatTime(state.runTime), 250, 33);
  ctx.fillStyle = state.depthTime <= cfg.par ? PALETTE.good : PALETTE.danger;
  ctx.font = 'bold 15.5px system-ui, sans-serif';
  ctx.fillText('Depth ' + formatTime(state.depthTime) + '  ·  Par ' + formatTime(cfg.par), 250, 57);

  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 27px system-ui, sans-serif';
  ctx.fillText('Steps ' + state.totalSteps, 480, 33);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = 'bold 15.5px system-ui, sans-serif';
  ctx.fillText('Explored ' + exploredPercent(state) + '%', 480, 57);

  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 27px system-ui, sans-serif';
  ctx.fillText('Score ' + state.score, 640, 33);
  ctx.font = 'bold 15.5px system-ui, sans-serif';
  const keyText =
    state.screen === 'win'
      ? 'KEY: used ✓'
      : !cfg.locked
        ? 'No key needed'
        : state.player.hasKey
          ? 'KEY held ✓'
          : 'KEY: find it';
  ctx.fillStyle = state.screen === 'win' || (cfg.locked && state.player.hasKey) ? PALETTE.good : PALETTE.muted;
  ctx.fillText(keyText, 640, 57);

  // Oil bar.
  const oil = Math.max(0, Math.min(100, state.player.oil));
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('Lantern oil', 820, 24);
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(820, 30, 170, 16, 6);
  ctx.fill();
  ctx.fillStyle = oil < 25 ? PALETTE.danger : PALETTE.flask;
  if (oil > 0) {
    ctx.beginPath();
    ctx.roundRect(820, 30, (170 * oil) / 100, 16, 6);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(Math.round(oil) + '%  ·  light shrinks as oil falls', 820, 63);

  // Tools line, bottom-left.
  ctx.fillStyle = 'rgba(7,16,24,0.88)';
  ctx.beginPath();
  ctx.roundRect(12, VIEW_H - 58, 560, 46, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(
    'Thread [T] ' + (state.player.threadOn ? 'ON' : 'OFF') + ' (' + state.player.trail.length + '/' + state.player.threadCapacity + ')' +
      '   Chalk [C] ' + state.player.chalk.length + '/' + MAX_CHALK +
      '   Wisps ' + state.wisps.length +
      '   [Esc] pause  [M] ' + (state.audio.muted ? 'unmute' : 'mute'),
    24,
    VIEW_H - 29
  );

  // Objective line, bottom-right.
  ctx.fillStyle = 'rgba(7,16,24,0.88)';
  ctx.beginPath();
  ctx.roundRect(VIEW_W - 470, VIEW_H - 58, 458, 46, 10);
  ctx.fill();
  ctx.fillStyle = state.screen === 'win' ? PALETTE.good : '#a5f3fc';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const objective =
    state.screen === 'win'
      ? 'Run complete — all 8 depths cleared ✓'
      : !cfg.locked
        ? 'Objective: reach the cyan EXIT gate'
        : state.player.hasKey
          ? 'Objective: unlock the EXIT gate with your key'
          : 'Objective: find the brass KEY, then the EXIT gate';
  ctx.fillText(objective, VIEW_W - 241, VIEW_H - 29);
  ctx.textAlign = 'left';

  // Callout banner (locked gate, chalk empty, wisp hit...).
  if (state.callout && state.calloutTimer > 0) {
    ctx.fillStyle = 'rgba(127,29,29,0.94)';
    ctx.strokeStyle = '#fca5a5';
    ctx.lineWidth = 2;
    const w = Math.min(720, 40 + state.callout.length * 9);
    ctx.beginPath();
    ctx.roundRect((VIEW_W - w) / 2, 86, w, 44, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.callout, VIEW_W / 2, 115);
    ctx.textAlign = 'left';
  } else if (state.screen === 'playing' && state.wisps.some((w) => w.mode === 'chase')) {
    // Chase banner: the cost of a wrong turn, named while it happens.
    const label = '⚠ WISP CHASING — a touch costs 20 oil + 10s';
    ctx.font = 'bold 18px system-ui, sans-serif';
    const w = 44 + label.length * 9.2;
    ctx.fillStyle = 'rgba(127,29,29,0.94)';
    ctx.strokeStyle = '#fca5a5';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect((VIEW_W - w) / 2, 86, w, 42, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(label, VIEW_W / 2, 114);
    ctx.textAlign = 'left';
  }
  ctx.restore();
}

// Live preview of this run's Depth 1 maze, drawn from the generated cells
// themselves: the title screen shows a real maze, its START and its EXIT.
function drawTitleMazePreview(ctx, state) {
  const maze = state.maze;
  if (!maze) return;
  const px = 972;
  const py = 10;
  const size = 98;
  const cell = size / Math.max(maze.w, maze.h);
  ctx.save();
  ctx.fillStyle = 'rgba(13,29,46,0.96)';
  ctx.strokeStyle = '#2dd4bf';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(px - 8, py - 6, size + 16, size + 36, 10);
  ctx.fill();
  ctx.stroke();
  for (let cy = 0; cy < maze.h; cy++) {
    for (let cx = 0; cx < maze.w; cx++) {
      const x = px + cx * cell;
      const y = py + cy * cell;
      ctx.fillStyle = '#2a4763';
      ctx.fillRect(x, y, cell, cell);
      ctx.strokeStyle = '#57d68a';
      ctx.lineWidth = Math.max(1.1, cell * 0.2);
      const walls = maze.cells[cy][cx].walls;
      ctx.beginPath();
      if (walls.N) { ctx.moveTo(x, y); ctx.lineTo(x + cell, y); }
      if (walls.S) { ctx.moveTo(x, y + cell); ctx.lineTo(x + cell, y + cell); }
      if (walls.W) { ctx.moveTo(x, y); ctx.lineTo(x, y + cell); }
      if (walls.E) { ctx.moveTo(x + cell, y); ctx.lineTo(x + cell, y + cell); }
      ctx.stroke();
    }
  }
  const dot = (cx, cy, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(px + (cx + 0.5) * cell, py + (cy + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  dot(maze.start.x, maze.start.y, '#4ade80', 4);
  dot(maze.gate.x, maze.gate.y, '#7df9ff', 5);
  ctx.strokeStyle = '#e8feff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(px + (maze.gate.x + 0.5) * cell, py + (maze.gate.y + 0.5) * cell, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 11.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DEPTH 1 · EXIT ●', px + size / 2, py + size + 20);
  ctx.restore();
}

export function drawTitleScreen(ctx, state) {
  ctx.fillStyle = '#071018';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Decorative hedge border + lantern glow.
  const glow = ctx.createRadialGradient(300, 120, 10, 300, 120, 320);
  glow.addColorStop(0, 'rgba(255,217,122,0.35)');
  glow.addColorStop(1, 'rgba(255,217,122,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.lantern;
  ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText('LANTERNDEEP', 40, 78);
  ctx.fillStyle = '#a5f3fc';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('Carry your lantern through 8 depths of a sunken night-garden maze.', 42, 108);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Find the glowing EXIT gate before your oil runs low.', 42, 132);
  drawTitleMazePreview(ctx, state);

  // Left column: how to play + systems.
  panel(ctx, 40, 150, 600, 430);
  ctx.fillStyle = PALETTE.lantern;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('HOW TO PLAY', 62, 182);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '15.5px system-ui, sans-serif';
  const lines = [
    '• Move with WASD / arrow keys, or CLICK a revealed cell to auto-walk there.',
    '• Your lantern lights nearby corridors. Explored cells stay dim on the map;',
    '   the MAP (top-right) fills in as you go and shows your explored %.',
    '• The cyan EXIT beacon arrow at the screen edge always points to the gate.',
    '• Depths 3, 5, 7, 8: the gate is LOCKED. Fetch the brass KEY first —',
    '   it hides at a far dead end, so the detour is the puzzle.',
    '• TOOLS: [T] Ariadne thread draws your walked route back to START',
    '   (limited length; oil flasks extend it). [C] / right-click drops chalk',
    '   marks (max 8) shown in the world and on the map.',
    '• OIL drains as you walk and your light shrinks. Amber OIL flasks',
    '   refill oil, extend thread and become your checkpoint.',
    '• WISPS patrol, then chase when you are near (watch for “!”). A touch',
    '   costs 20 oil + 10 seconds and knocks you back to your checkpoint.',
    '• Score: depth bonus + time under par + explored % + oil left. Beat par!',
    '• WINNING: clear all 8 depths for your final grade (S / A / B / C).',
    '   Fast, thorough, oil-rich runs earn the S. Every depth is timed,',
    '   every step counted — the clock only stops at the last gate.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 62, 206 + i * 21));

  // Right column: controls table + legend + depths.
  panel(ctx, 660, 150, 580, 430);
  ctx.fillStyle = PALETTE.lantern;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('CONTROLS & LEGEND', 682, 182);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '15.5px system-ui, sans-serif';
  const controls = [
    'WASD / Arrows — move        Mouse click — walk to cell',
    'T — thread on/off            C / Right-click — chalk mark',
    'Esc / P — pause              M — mute        Enter — start',
  ];
  controls.forEach((line, i) => ctx.fillText(line, 682, 210 + i * 23));

  const legend = [
    ['#7c3aed', 'YOU — lantern keeper'],
    ['#7df9ff', 'EXIT gate (cyan, pulsing) — reach it to descend'],
    ['#ffc53d', 'Brass KEY — unlocks locked gates'],
    ['#ff9f43', 'OIL flask — refill + checkpoint'],
    ['#a8d8ff', 'WISP — patrols & chases; “!” means it sees you'],
    ['#ff6b9d', 'Ariadne thread — your route back'],
    ['#f8fafc', 'Chalk mark — your own signpost'],
    ['#1e7a45', 'Hedge wall — blocks light and movement'],
  ];
  legend.forEach((entry, i) => {
    const ly = 296 + i * 24;
    ctx.fillStyle = entry[0];
    ctx.beginPath();
    ctx.arc(692, ly - 5, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(entry[1], 712, ly);
  });

  ctx.fillStyle = PALETTE.lantern;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('THE 8 DEPTHS', 682, 500);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '14px system-ui, sans-serif';
  const depthLines = DEPTHS.map(
    (d) => 'D' + d.depth + ' ' + d.size + '×' + d.size + ' par ' + formatTime(d.par) + ' wisp ' + d.wisps + (d.locked ? ' LOCKED' : '')
  );
  ctx.font = '13.5px system-ui, sans-serif';
  ctx.fillText(depthLines.slice(0, 2).join('    '), 682, 522);
  ctx.fillText(depthLines.slice(2, 4).join('    '), 682, 540);
  ctx.fillText(depthLines.slice(4, 6).join('    '), 682, 558);
  ctx.fillText(depthLines.slice(6, 8).join('    '), 682, 576);

  // Difficulty + start.
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('Difficulty:', 40, 622);
  const keys = Object.keys(DIFFICULTIES);
  keys.forEach((k, i) => {
    button(ctx, state, 'diff:' + k, 150 + i * 150, 596, 136, 42, DIFFICULTIES[k].label, state.difficulty === k);
  });
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Difficulty changes oil drain and wisp speed.', 40, 664);
  button(ctx, state, 'start', 660, 592, 580, 64, '▶  START THE DESCENT  (Enter)', true);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Keyboard + mouse · 8 depths · timed & counted · no downloads, all in your browser', 950, 682);
  ctx.textAlign = 'left';
}

export function drawDepthComplete(ctx, state) {
  const s = state.lastDepthStats;
  panel(ctx, 340, 150, 600, 400);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gate;
  ctx.font = 'bold 36px system-ui, sans-serif';
  ctx.fillText('DEPTH ' + s.depth + ' CLEARED!', VIEW_W / 2, 215);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '20px system-ui, sans-serif';
  const rows = [
    'Time  ' + formatTime(s.time) + '   (par ' + formatTime(s.par) + (s.time <= s.par ? ' — under par ✓' : ' — over par') + ')',
    'Steps  ' + s.steps + '      Explored  ' + s.explored + '%',
    'Oil left  ' + Math.round(s.oil) + '%      Wisp hits  ' + s.hits,
    'Depth bonus  +' + s.bonus,
    'Total score  ' + state.score + '      Run time  ' + formatTime(state.runTime),
  ];
  rows.forEach((row, i) => ctx.fillText(row, VIEW_W / 2, 272 + i * 38));
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Depth ' + (s.depth + 1) + ' is larger, darker, and better patrolled…', VIEW_W / 2, 478);
  button(ctx, state, 'next', 490, 496, 300, 52, 'Descend to Depth ' + (s.depth + 1) + '  (Enter)', true);
  ctx.textAlign = 'left';
}

// Fireflies released at the final gate: the finish moment, drifting up
// around the grade. Positions are deterministic so a frozen frame is stable.
function drawFinishFireflies(ctx, state) {
  ctx.save();
  for (let i = 0; i < 46; i++) {
    const seedA = Math.sin(i * 127.1) * 43758.5453;
    const seedB = Math.sin(i * 311.7) * 12543.1234;
    const fx = 320 + (seedA - Math.floor(seedA)) * 640;
    const drift = ((state.time * 14 + i * 23) % 460) + 120;
    const fy = 640 - drift + Math.sin(state.time * 2 + i) * 6;
    const glow = ctx.createRadialGradient(fx, fy, 0.5, fx, fy, 9);
    glow.addColorStop(0, 'rgba(255,231,160,0.95)');
    glow.addColorStop(1, 'rgba(255,231,160,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(fx, fy, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawWinScreen(ctx, state) {
  // Light veil only: the finished maze and its filled map stay visible.
  ctx.fillStyle = 'rgba(7,16,24,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 290, 90, 700, 540);
  drawFinishFireflies(ctx, state);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.lantern;
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('THE GARDEN OPENS', VIEW_W / 2, 165);
  ctx.fillStyle = '#a5f3fc';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('All 8 depths cleared — run complete!', VIEW_W / 2, 198);

  const totalPar = DEPTHS.reduce((sum, d) => sum + d.par, 0);
  const grade = gradeFor(state.score, totalPar);
  ctx.fillStyle = grade === 'S' ? '#fbbf24' : grade === 'A' ? '#4ade80' : '#7dd3fc';
  ctx.font = 'bold 110px Georgia, serif';
  ctx.fillText(grade, VIEW_W / 2, 320);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('GRADE', VIEW_W / 2, 346);

  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 23px system-ui, sans-serif';
  const rows = [
    'Total time  ' + formatTime(state.runTime) + '   (combined par ' + formatTime(totalPar) + ')',
    'Total steps  ' + state.totalSteps + '      Wisp hits  ' + state.totalHits,
    'Average explored  ' + state.avgExplored + '%',
    'Final score  ' + state.score,
  ];
  rows.forEach((row, i) => ctx.fillText(row, VIEW_W / 2, 384 + i * 36));
  ctx.fillStyle = '#a5f3fc';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('8 depths cleared · 4 locked gates opened · final depth patrolled by 4 wisps', VIEW_W / 2, 514);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Grades: S 14000+ · A 11000+ · B 8000+ · C below — beat par, explore, keep oil', VIEW_W / 2, 536);

  button(ctx, state, 'again', 490, 548, 300, 54, '▶  Play Again  (Enter)', true);
  ctx.textAlign = 'left';
}

export function drawPause(ctx, state) {
  ctx.fillStyle = 'rgba(7,16,24,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 440, 220, 400, 260);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, 290);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Depth ' + state.depth + ' · ' + formatTime(state.runTime) + ' · Score ' + state.score, VIEW_W / 2, 326);
  button(ctx, state, 'resume', 520, 352, 240, 48, 'Resume  (Esc)', true);
  button(ctx, state, 'restart', 520, 412, 240, 48, 'Restart run', false);
  ctx.textAlign = 'left';
}
