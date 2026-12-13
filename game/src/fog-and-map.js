// fog-and-map.js: survey charting — the pencil maze inks in vivid colour
// around the surveyor, the side chart fills as you go, and the full
// survey-chart view shows the depths ladder and legend.

'use strict';

function inkCellsAround(state, x, y) {
  const cells = cellsWithinRadius(state.survey.maze, x, y, MERIDIAN.tuning.chartRadius);
  for (const c of cells) state.survey.charted.add(c.x + ',' + c.y);
}

function chartedPercent(state) {
  const total = state.survey.maze.w * state.survey.maze.h;
  return Math.round((state.survey.charted.size / total) * 100);
}

function isCharted(state, x, y) {
  return state.survey.charted.has(x + ',' + y);
}

function exitDiscovered(state) {
  const e = state.survey.exit;
  return isCharted(state, e.x, e.y);
}

function keyDiscovered(state) {
  const k = state.survey.key;
  return !!k && (k.taken || isCharted(state, k.x, k.y));
}

// ---- Side chart (minimap): fills in teal as the survey is charted. ----

function drawSideChart(ctx, state, x, y, w, h) {
  const P = MERIDIAN.palette;
  const s = state.survey;
  const maze = s.maze;
  const cell = Math.min(w / maze.w, h / maze.h);
  const ox = x + (w - cell * maze.w) / 2;
  const oy = y + (h - cell * maze.h) / 2;

  ctx.fillStyle = P.boardPaper;
  ctx.fillRect(ox - 3, oy - 3, cell * maze.w + 6, cell * maze.h + 6);

  for (const c of maze.cells) {
    const cx = ox + c.x * cell, cy = oy + c.y * cell;
    ctx.fillStyle = isCharted(state, c.x, c.y)
      ? ((c.x + c.y) % 2 === 0 ? P.chartedDeep : P.chartedB)
      : P.unchartedFill;
    ctx.fillRect(cx, cy, cell + 0.5, cell + 0.5);
  }
  // Walls on the chart: inked where charted, pencil elsewhere.
  ctx.lineCap = 'round';
  for (const c of maze.cells) {
    const cx = ox + c.x * cell, cy = oy + c.y * cell;
    const inked = isCharted(state, c.x, c.y);
    ctx.strokeStyle = inked ? P.inkWall : P.unchartedWall;
    ctx.lineWidth = inked ? Math.max(1.4, cell * 0.16) : 1;
    ctx.beginPath();
    if (c.walls.n) { ctx.moveTo(cx, cy); ctx.lineTo(cx + cell, cy); }
    if (c.walls.w) { ctx.moveTo(cx, cy); ctx.lineTo(cx, cy + cell); }
    if (c.y === maze.h - 1 && c.walls.s) { ctx.moveTo(cx, cy + cell); ctx.lineTo(cx + cell, cy + cell); }
    if (c.x === maze.w - 1 && c.walls.e) { ctx.moveTo(cx + cell, cy); ctx.lineTo(cx + cell, cy + cell); }
    ctx.stroke();
  }

  // Compass route on the chart too.
  if (state.compassShowT > 0 && state.compassRoute.length > 1) {
    ctx.strokeStyle = P.compassMagenta;
    ctx.lineWidth = Math.max(2, cell * 0.3);
    ctx.setLineDash([cell * 0.5, cell * 0.3]);
    ctx.beginPath();
    state.compassRoute.forEach((p, i) => {
      const px = ox + (p.x + 0.5) * cell, py = oy + (p.y + 0.5) * cell;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Pins, key, exit, wardens, player.
  for (const pin of s.pins) {
    ctx.fillStyle = P.threadOrange;
    ctx.beginPath();
    ctx.arc(ox + (pin.x + 0.5) * cell, oy + (pin.y + 0.5) * cell, Math.max(2.5, cell * 0.28), 0, Math.PI * 2);
    ctx.fill();
  }
  if (s.key && !s.key.taken && keyDiscovered(state)) {
    drawChartStar(ctx, ox + (s.key.x + 0.5) * cell, oy + (s.key.y + 0.5) * cell, Math.max(4, cell * 0.4), P.keyBrass);
  }
  // The gate bearing is always charted (the beacon points to it); the
  // star sits on the chart from the first step so the way out is marked.
  drawChartStar(ctx, ox + (s.exit.x + 0.5) * cell, oy + (s.exit.y + 0.5) * cell, Math.max(5, cell * 0.52), P.exitGold);
  for (const w of state.wardens) {
    ctx.fillStyle = w.mode === 'chase' ? P.wardenAlarm : P.wardenNavy;
    ctx.beginPath();
    ctx.arc(ox + (w.px + 0.5) * cell, oy + (w.py + 0.5) * cell, Math.max(2.5, cell * 0.26), 0, Math.PI * 2);
    ctx.fill();
  }
  const p = state.player;
  ctx.fillStyle = P.player;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ox + (p.px + 0.5) * cell, oy + (p.py + 0.5) * cell, Math.max(4, cell * 0.38), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  return { ox, oy, cell };
}

function drawChartStar(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.strokeStyle = '#7a5200';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(ang) * rad, py = y + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

// ---- Full survey-chart view (M): big filling chart + ladder + legend. ----

function drawSurveyChartView(ctx, state) {
  const P = MERIDIAN.palette;
  ctx.fillStyle = P.page;
  ctx.fillRect(0, 0, MERIDIAN.stageW, MERIDIAN.stageH);
  drawPageDots(ctx);

  ctx.fillStyle = P.barTeal;
  ctx.fillRect(0, 0, MERIDIAN.stageW, 64);
  ctx.fillStyle = P.cream;
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SURVEY CHART — ' + chartedPercent(state) + '% CHARTED', 28, 42);
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillStyle = P.hudGold;
  ctx.fillText('SURVEY ' + state.surveyNumber + ' OF 8 · TIME ' + formatTime(state.timeSec + state.penaltySec) +
    ' · STEPS ' + state.player.steps, 640, 42);

  // Big chart.
  panelCard(ctx, 28, 84, 760, 560);
  ctx.fillStyle = P.textDark;
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText('CHART OF SURVEY ' + state.surveyNumber + ' — teal is inked ground', 48, 116);
  drawSideChart(ctx, state, 48, 128, 720, 470);
  drawChartLegendRow(ctx, 48, 618);

  // Ladder of the eight surveys.
  panelCard(ctx, 812, 84, 440, 560);
  ctx.fillStyle = P.textDark;
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText('THE EIGHT SURVEYS', 832, 116);
  for (let i = 0; i < 8; i++) {
    const cfg = MERIDIAN.surveys[i];
    const y = 140 + i * 52;
    const done = state.results[i];
    const current = state.surveyNumber === i + 1;
    ctx.fillStyle = current ? '#ffe9a8' : (done ? '#d9f2e4' : '#f6ecd2');
    roundRect(ctx, 832, y, 400, 42, 8);
    ctx.fill();
    ctx.strokeStyle = current ? P.exitGold : P.panelEdge;
    ctx.lineWidth = current ? 3 : 1;
    ctx.stroke();
    ctx.fillStyle = P.textDark;
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText('SURVEY ' + cfg.n, 848, y + 27);
    ctx.font = '600 13.5px system-ui, sans-serif';
    ctx.fillStyle = P.textMid;
    ctx.fillText(cfg.w + '×' + cfg.h + ' · ' + cfg.wardens + 'W' + (cfg.key ? ' · KEY' : ''), 946, y + 27);
    ctx.textAlign = 'right';
    ctx.font = '800 16px system-ui, sans-serif';
    if (done) {
      ctx.fillStyle = P.good;
      ctx.fillText('✓ ' + formatClock(done.timeSec) + ' · ' + done.score, 1216, y + 27);
    } else if (current) {
      ctx.fillStyle = P.bannerGold;
      ctx.fillText(chartedPercent(state) + '% CHARTED', 1216, y + 27);
    } else {
      ctx.fillStyle = P.textMid;
      ctx.fillText('NOT STARTED', 1216, y + 27);
    }
    ctx.textAlign = 'left';
  }
  ctx.fillStyle = P.textMid;
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('Press M or ESC to return to the board.', 832, 588);
  ctx.fillText('The chart fills as you walk: inked cells stay inked.', 832, 612);
}

function drawChartLegendRow(ctx, x, y) {
  const P = MERIDIAN.palette;
  const items = [
    [P.player, 'YOU'],
    [P.exitGold, 'EXIT ★'],
    [P.keyBrass, 'KEY ★'],
    [P.wardenNavy, 'WARDEN'],
    [P.threadOrange, 'PIN'],
    [P.compassMagenta, 'COMPASS ROUTE'],
  ];
  ctx.font = '700 14px system-ui, sans-serif';
  let cx = x;
  for (const [color, label] of items) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx + 7, y - 4, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = P.textDark;
    ctx.fillText(label, cx + 18, y);
    cx += 18 + ctx.measureText(label).width + 22;
  }
}
