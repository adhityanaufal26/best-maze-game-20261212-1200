// renderer.js: bright daylight board rendering — pencil maze inked in
// vivid teal as you chart it, thick ink walls, saturated route colours,
// a gold EXIT gate and an unmistakable ringed surveyor.

'use strict';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function panelCard(ctx, x, y, w, h) {
  const P = MERIDIAN.palette;
  ctx.fillStyle = P.panelCard;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = P.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawPageDots(ctx) {
  const P = MERIDIAN.palette;
  ctx.fillStyle = P.pageDot;
  for (let x = 18; x < MERIDIAN.stageW; x += 36) {
    for (let y = 18; y < MERIDIAN.stageH; y += 36) {
      ctx.fillRect(x, y, 3, 3);
    }
  }
}

function boardGeometry(state) {
  const b = MERIDIAN.board;
  const maze = state.survey.maze;
  const cell = Math.min(b.w / maze.w, b.h / maze.h);
  return {
    cell,
    ox: b.x + (b.w - cell * maze.w) / 2,
    oy: b.y + (b.h - cell * maze.h) / 2,
  };
}

function cellCenter(geo, x, y) {
  return { px: geo.ox + (x + 0.5) * geo.cell, py: geo.oy + (y + 0.5) * geo.cell };
}

function labelPill(ctx, x, y, text, fill, fontPx) {
  ctx.font = '800 ' + (fontPx || 13) + 'px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 14;
  ctx.fillStyle = fill;
  roundRect(ctx, x - w / 2, y - 11, w, 22, 11);
  ctx.fill();
  ctx.strokeStyle = 'rgba(43,33,24,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y + 4.5);
  ctx.textAlign = 'left';
}

function drawBoard(ctx, state) {
  const P = MERIDIAN.palette;
  const s = state.survey;
  const maze = s.maze;
  const geo = boardGeometry(state);
  const { cell, ox, oy } = geo;

  // Board card + paper.
  panelCard(ctx, MERIDIAN.board.x - 8, MERIDIAN.board.y - 8, MERIDIAN.board.w + 16, MERIDIAN.board.h + 16);
  ctx.fillStyle = P.boardPaper;
  ctx.fillRect(ox - 4, oy - 4, cell * maze.w + 8, cell * maze.h + 8);

  // Cell fills: pencil parchment until charted, then vivid teal ink.
  for (const c of maze.cells) {
    const cx = ox + c.x * cell, cy = oy + c.y * cell;
    if (isCharted(state, c.x, c.y)) {
      ctx.fillStyle = (c.x + c.y) % 2 === 0 ? P.chartedA : P.chartedB;
    } else {
      ctx.fillStyle = P.unchartedFill;
    }
    ctx.fillRect(cx, cy, cell + 0.5, cell + 0.5);
  }

  // Route thread: the walked way back to START, vivid orange ribbon.
  if (state.player.threadOn && state.player.thread.length > 1) {
    ctx.strokeStyle = P.threadOrange;
    ctx.lineWidth = Math.max(4, cell * 0.3);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    state.player.thread.forEach((p, i) => {
      const c = cellCenter(geo, p.x, p.y);
      if (i === 0) ctx.moveTo(c.px, c.py); else ctx.lineTo(c.px, c.py);
    });
    const pc = cellCenter(geo, state.player.px, state.player.py);
    ctx.lineTo(pc.px, pc.py);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.6, cell * 0.11);
    ctx.stroke();
  }

  // Compass route: magenta dashed solution line (costs +15s).
  if (state.compassShowT > 0 && state.compassRoute.length > 1) {
    ctx.strokeStyle = P.compassMagenta;
    ctx.lineWidth = Math.max(5, cell * 0.34);
    ctx.setLineDash([cell * 0.55, cell * 0.3]);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    state.compassRoute.forEach((p, i) => {
      const c = cellCenter(geo, p.x, p.y);
      if (i === 0) ctx.moveTo(c.px, c.py); else ctx.lineTo(c.px, c.py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Walls: pencil where uncharted, thick dark ink where charted.
  ctx.lineCap = 'round';
  for (const c of maze.cells) {
    const cx = ox + c.x * cell, cy = oy + c.y * cell;
    const inked = isCharted(state, c.x, c.y);
    ctx.strokeStyle = inked ? P.inkWall : P.unchartedWall;
    ctx.lineWidth = inked ? Math.max(3.5, cell * 0.17) : Math.max(1.6, cell * 0.07);
    ctx.beginPath();
    if (c.walls.n) { ctx.moveTo(cx, cy); ctx.lineTo(cx + cell, cy); }
    if (c.walls.w) { ctx.moveTo(cx, cy); ctx.lineTo(cx, cy + cell); }
    if (c.y === maze.h - 1 && c.walls.s) { ctx.moveTo(cx, cy + cell); ctx.lineTo(cx + cell, cy + cell); }
    if (c.x === maze.w - 1 && c.walls.e) { ctx.moveTo(cx + cell, cy); ctx.lineTo(cx + cell, cy + cell); }
    ctx.stroke();
  }
  // Outer frame.
  ctx.strokeStyle = P.boardEdge;
  ctx.lineWidth = 5;
  ctx.strokeRect(ox - 2, oy - 2, cell * maze.w + 4, cell * maze.h + 4);

  drawStartFlag(ctx, state, geo);
  drawFlasks(ctx, state, geo);
  drawKeyItem(ctx, state, geo);
  drawExitGate(ctx, state, geo);
  drawPins(ctx, state, geo);
  for (const w of state.wardens) drawWarden(ctx, state, geo, w);
  drawSurveyor(ctx, state, geo);
  drawExitBeacon(ctx, state, geo);
}

function drawStartFlag(ctx, state, geo) {
  const P = MERIDIAN.palette;
  const c = cellCenter(geo, state.survey.start.x, state.survey.start.y);
  const r = geo.cell * 0.3;
  ctx.strokeStyle = P.startFlag;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(c.px - r * 0.4, c.py + r);
  ctx.lineTo(c.px - r * 0.4, c.py - r * 1.1);
  ctx.stroke();
  ctx.fillStyle = P.startFlag;
  ctx.beginPath();
  ctx.moveTo(c.px - r * 0.4, c.py - r * 1.1);
  ctx.lineTo(c.px + r * 0.9, c.py - r * 0.75);
  ctx.lineTo(c.px - r * 0.4, c.py - r * 0.4);
  ctx.closePath();
  ctx.fill();
  labelPill(ctx, c.px, c.py + geo.cell * 0.62, 'START', P.startFlag, 11);
}

function drawFlasks(ctx, state, geo) {
  const P = MERIDIAN.palette;
  for (const f of state.survey.flasks) {
    if (f.taken) continue;
    const c = cellCenter(geo, f.x, f.y);
    const s = geo.cell * 0.26;
    ctx.fillStyle = P.flaskBlue;
    roundRect(ctx, c.px - s, c.py - s * 0.6, s * 2, s * 1.7, s * 0.5);
    ctx.fill();
    ctx.fillStyle = '#7fb2ff';
    ctx.fillRect(c.px - s * 0.45, c.py - s * 1.05, s * 0.9, s * 0.5);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 ' + Math.max(9, geo.cell * 0.3) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('INK', c.px, c.py + s * 0.55);
    ctx.textAlign = 'left';
  }
}

function drawKeyItem(ctx, state, geo) {
  const s = state.survey;
  if (!s.key || s.key.taken) return;
  const P = MERIDIAN.palette;
  const c = cellCenter(geo, s.key.x, s.key.y);
  const r = geo.cell * 0.3;
  const pulse = 1 + Math.sin(state.animT * 4) * 0.08;
  ctx.strokeStyle = P.keyBrass;
  ctx.lineWidth = Math.max(3, geo.cell * 0.12);
  ctx.beginPath();
  ctx.arc(c.px - r * 0.4, c.py - r * 0.3, r * 0.55 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(c.px, c.py + r * 0.1);
  ctx.lineTo(c.px + r * 0.9, c.py + r * 0.8);
  ctx.moveTo(c.px + r * 0.55, c.py + r * 0.45);
  ctx.lineTo(c.px + r * 0.85, c.py + r * 0.15);
  ctx.stroke();
  labelPill(ctx, c.px, c.py - geo.cell * 0.62, 'KEY', P.keyBrass, 12);
}

function drawExitGate(ctx, state, geo) {
  const P = MERIDIAN.palette;
  const s = state.survey;
  const c = cellCenter(geo, s.exit.x, s.exit.y);
  const cell = geo.cell;
  const locked = s.cfg.key && !state.player.hasKey;
  const pulse = 0.5 + Math.sin(state.animT * 3.2) * 0.5;

  // Glow disc behind the gate.
  ctx.fillStyle = 'rgba(255,226,122,' + (0.35 + pulse * 0.3) + ')';
  ctx.beginPath();
  ctx.arc(c.px, c.py, cell * (0.62 + pulse * 0.08), 0, Math.PI * 2);
  ctx.fill();

  // Gate arch: gold posts, green doors (barred red when locked).
  const gw = cell * 0.72, gh = cell * 0.8;
  ctx.fillStyle = locked ? '#b23a48' : P.exitGreen;
  roundRect(ctx, c.px - gw / 2, c.py - gh / 2, gw, gh, 6);
  ctx.fill();
  ctx.strokeStyle = P.exitGold;
  ctx.lineWidth = Math.max(4, cell * 0.16);
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(c.px, c.py - gh / 2);
  ctx.lineTo(c.px, c.py + gh / 2);
  ctx.stroke();
  if (locked) {
    ctx.strokeStyle = '#5c1a1a';
    ctx.lineWidth = Math.max(3, cell * 0.1);
    ctx.beginPath();
    ctx.moveTo(c.px - gw / 2, c.py);
    ctx.lineTo(c.px + gw / 2, c.py);
    ctx.stroke();
  }
  // Star finial.
  drawChartStar(ctx, c.px, c.py - gh / 2 - cell * 0.12, cell * 0.2, P.exitGold);
  labelPill(ctx, c.px, c.py + cell * 0.68, locked ? 'EXIT · LOCKED' : 'EXIT', locked ? P.bannerRed : P.exitGreen, 13);
}

function drawPins(ctx, state, geo) {
  const P = MERIDIAN.palette;
  for (const pin of state.survey.pins) {
    const c = cellCenter(geo, pin.x, pin.y);
    const r = geo.cell * 0.24;
    ctx.fillStyle = P.threadOrange;
    ctx.beginPath();
    ctx.moveTo(c.px, c.py + r);
    ctx.lineTo(c.px - r * 0.7, c.py - r * 0.4);
    ctx.lineTo(c.px + r * 0.7, c.py - r * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 ' + Math.max(9, geo.cell * 0.3) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(pin.n), c.px, c.py - r * 0.05);
    ctx.textAlign = 'left';
  }
}

function drawWarden(ctx, state, geo, w) {
  const P = MERIDIAN.palette;
  const c = cellCenter(geo, w.px, w.py);
  const cell = geo.cell;
  const chasing = w.mode === 'chase';
  if (chasing) {
    const rr = cell * (0.55 + Math.sin(w.alarmPhase) * 0.1);
    ctx.strokeStyle = P.wardenAlarm;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(c.px, c.py, rr, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Hooded warden: navy body, pale face, red sash when chasing.
  ctx.fillStyle = P.wardenNavy;
  ctx.beginPath();
  ctx.arc(c.px, c.py - cell * 0.08, cell * 0.3, Math.PI, 0);
  ctx.lineTo(c.px + cell * 0.3, c.py + cell * 0.32);
  ctx.lineTo(c.px - cell * 0.3, c.py + cell * 0.32);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f1faee';
  ctx.beginPath();
  ctx.arc(c.px, c.py - cell * 0.1, cell * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = P.wardenNavy;
  ctx.beginPath();
  ctx.arc(c.px - cell * 0.06, c.py - cell * 0.12, cell * 0.035, 0, Math.PI * 2);
  ctx.arc(c.px + cell * 0.06, c.py - cell * 0.12, cell * 0.035, 0, Math.PI * 2);
  ctx.fill();
  if (chasing) {
    ctx.fillStyle = P.wardenAlarm;
    ctx.fillRect(c.px - cell * 0.3, c.py + cell * 0.14, cell * 0.6, cell * 0.1);
  }
  labelPill(ctx, c.px, c.py - cell * 0.62, 'WARDEN', chasing ? P.wardenAlarm : P.wardenNavy, 10);
}

function drawSurveyor(ctx, state, geo) {
  const P = MERIDIAN.palette;
  const p = state.player;
  const c = cellCenter(geo, p.px, p.py);
  const cell = geo.cell;
  const blink = p.invulnerableT > 0 && Math.floor(state.animT * 10) % 2 === 0;
  if (blink) ctx.globalAlpha = 0.45;

  // Ring + body: unmistakable at thumbnail size.
  ctx.fillStyle = P.playerRing;
  ctx.beginPath();
  ctx.arc(c.px, c.py, cell * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = P.player;
  ctx.beginPath();
  ctx.arc(c.px, c.py, cell * 0.34, 0, Math.PI * 2);
  ctx.fill();
  // Face + surveyor cap brim toward facing.
  const d = DIRS.find(dd => dd.name === p.facing) || DIRS[1];
  ctx.fillStyle = '#ffe0d1';
  ctx.beginPath();
  ctx.arc(c.px, c.py - cell * 0.04, cell * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8c1d2f';
  ctx.beginPath();
  ctx.arc(c.px + d.dx * cell * 0.1, c.py - cell * 0.14 + d.dy * cell * 0.06, cell * 0.16, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = '#8c1d2f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(c.px + d.dx * cell * 0.1 - cell * 0.18, c.py - cell * 0.14 + d.dy * cell * 0.06);
  ctx.lineTo(c.px + d.dx * cell * 0.1 + cell * 0.18, c.py - cell * 0.14 + d.dy * cell * 0.06);
  ctx.stroke();
  // Walking bob.
  if (p.moving) {
    ctx.fillStyle = '#8c1d2f';
    const bob = Math.sin(p.walkPhase) * cell * 0.06;
    ctx.beginPath();
    ctx.arc(c.px - cell * 0.12, c.py + cell * 0.3 + bob, cell * 0.06, 0, Math.PI * 2);
    ctx.arc(c.px + cell * 0.12, c.py + cell * 0.3 - bob, cell * 0.06, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  labelPill(ctx, c.px, c.py - cell * 0.68, 'YOU', P.player, 12);
}

function drawExitBeacon(ctx, state, geo) {
  // Edge arrow pointing at the EXIT so the way out is always worth finding.
  const P = MERIDIAN.palette;
  const p = state.player;
  const e = state.survey.exit;
  if (p.cx === e.x && p.cy === e.y) return;
  const pc = cellCenter(geo, p.px, p.py);
  const ec = cellCenter(geo, e.x, e.y);
  const ang = Math.atan2(ec.py - pc.py, ec.px - pc.px);
  const bx = pc.px + Math.cos(ang) * geo.cell * 1.05;
  const by = pc.py + Math.sin(ang) * geo.cell * 1.05;
  ctx.fillStyle = P.exitGold;
  ctx.strokeStyle = '#7a5200';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(bx + Math.cos(ang) * 11, by + Math.sin(ang) * 11);
  ctx.lineTo(bx + Math.cos(ang + 2.5) * 8, by + Math.sin(ang + 2.5) * 8);
  ctx.lineTo(bx + Math.cos(ang - 2.5) * 8, by + Math.sin(ang - 2.5) * 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}
