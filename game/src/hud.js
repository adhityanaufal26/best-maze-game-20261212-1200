// hud.js: top bar (timed + counted run), side panel with the filling
// chart and tools, banners naming costs, title manual, interstitials,
// dusk-fell retry and the graded win screen.

'use strict';

function showBanner(state, text, kind, seconds) {
  state.banner = { text, kind: kind || 'info', t: seconds || 3 };
}

function updateBanner(state, dt) {
  if (state.banner && state.banner.t > 0) state.banner.t -= dt;
}

function drawBanner(ctx, state) {
  if (!state.banner || state.banner.t <= 0) return;
  const P = MERIDIAN.palette;
  const colors = { bad: P.bannerRed, good: P.good, gold: P.bannerGold, info: P.barTeal };
  const text = state.banner.text;
  ctx.font = '800 19px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 36;
  const x = (MERIDIAN.stageW - w) / 2;
  const y = 76;
  ctx.fillStyle = colors[state.banner.kind] || P.barTeal;
  roundRect(ctx, x, y, w, 36, 18);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(text, MERIDIAN.stageW / 2, y + 24);
  ctx.textAlign = 'left';
}

function drawTopBar(ctx, state) {
  const P = MERIDIAN.palette;
  ctx.fillStyle = P.barTeal;
  ctx.fillRect(0, 0, MERIDIAN.stageW, MERIDIAN.topBarH);
  ctx.fillStyle = P.barTealDark;
  ctx.fillRect(0, MERIDIAN.topBarH - 4, MERIDIAN.stageW, 4);

  ctx.fillStyle = P.hudGold;
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText('MERIDIAN', 24, 33);
  ctx.fillStyle = P.cream;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('Chart the Sunken Survey', 24, 54);

  const s = state.survey;
  const totalTime = state.timeSec + state.penaltySec;
  const stats = [
    ['SURVEY', state.surveyNumber + ' / 8'],
    ['TIME', formatTime(totalTime)],
    ['STEPS', String(state.player.steps)],
    ['PAR', formatClock(s.parSec)],
    ['CHARTED', chartedPercent(state) + '%'],
    ['SCORE', String(state.score)],
  ];
  let x = 330;
  for (const [label, value] of stats) {
    ctx.fillStyle = '#9fd8c9';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText(label, x, 24);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 25px system-ui, sans-serif';
    ctx.fillText(value, x, 54);
    x += Math.max(92, ctx.measureText(value).width + 34);
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = P.cream;
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText(MERIDIAN.difficulties[state.difficulty].label + (state.muted ? ' · MUTED' : ''), MERIDIAN.stageW - 24, 30);
  ctx.fillStyle = '#9fd8c9';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText('WASD move · click walk · F compass · M chart', MERIDIAN.stageW - 24, 52);
  ctx.textAlign = 'left';
}

function meterBar(ctx, x, y, w, frac, color, label, valueText) {
  const P = MERIDIAN.palette;
  ctx.fillStyle = P.textDark;
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText(label, x, y - 4);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w, y - 4);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e8dcc0';
  roundRect(ctx, x, y, w, 14, 7);
  ctx.fill();
  ctx.fillStyle = color;
  const fw = Math.max(0, Math.min(1, frac)) * w;
  if (fw > 4) {
    roundRect(ctx, x, y, fw, 14, 7);
    ctx.fill();
  }
  ctx.strokeStyle = P.panelEdge;
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, 14, 7);
  ctx.stroke();
}

function drawSidePanel(ctx, state) {
  const P = MERIDIAN.palette;
  const x = MERIDIAN.panel.x;
  const w = MERIDIAN.panel.w;
  panelCard(ctx, x, 84, w, 612);
  const ix = x + 16;
  const iw = w - 32;

  ctx.fillStyle = P.textDark;
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.fillText('SURVEY CHART', ix, 114);
  ctx.fillStyle = P.textMid;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('fills as you chart · ★ = EXIT', ix + 150, 114);

  drawSideChart(ctx, state, ix, 124, iw, 252);

  meterBar(ctx, ix, 404, iw, chartedPercent(state) / 100, P.chartedDeep,
    'CHARTED', chartedPercent(state) + '%');
  const daylight = state.player.daylight;
  meterBar(ctx, ix, 446, iw, daylight / 100, daylight < 25 ? P.bannerRed : P.exitGold,
    'DAYLIGHT (wrong turns cost it)', Math.ceil(daylight) + '');
  const threadFrac = state.player.threadCapacity > 0
    ? state.player.thread.length / state.player.threadCapacity : 0;
  meterBar(ctx, ix, 488, iw, threadFrac, P.threadOrange,
    'ROUTE THREAD (T)', state.player.thread.length + '/' + state.player.threadCapacity);

  // Key + compass state chips.
  const s = state.survey;
  const chipY = 516;
  ctx.font = '800 14px system-ui, sans-serif';
  if (s.cfg.key) {
    const held = state.player.hasKey;
    ctx.fillStyle = held ? '#ffe9a8' : '#f3d9d9';
    roundRect(ctx, ix, chipY, iw / 2 - 4, 30, 8);
    ctx.fill();
    ctx.strokeStyle = held ? P.exitGold : P.bannerRed;
    ctx.stroke();
    ctx.fillStyle = P.textDark;
    ctx.fillText(held ? 'KEY: HELD ✓' : 'KEY: FIND IT', ix + 10, chipY + 20);
  } else {
    ctx.fillStyle = '#d9f2e4';
    roundRect(ctx, ix, chipY, iw / 2 - 4, 30, 8);
    ctx.fill();
    ctx.strokeStyle = P.good;
    ctx.stroke();
    ctx.fillStyle = P.textDark;
    ctx.fillText('GATE: OPEN', ix + 10, chipY + 20);
  }
  const compassReady = state.compassCooldownT <= 0;
  ctx.fillStyle = compassReady ? '#fbd7ec' : '#ece5d3';
  roundRect(ctx, ix + iw / 2 + 4, chipY, iw / 2 - 4, 30, 8);
  ctx.fill();
  ctx.strokeStyle = compassReady ? P.compassMagenta : P.panelEdge;
  ctx.stroke();
  ctx.fillStyle = P.textDark;
  ctx.fillText(compassReady ? 'F COMPASS +' + MERIDIAN.tuning.compassPenaltySec + 's' :
    'F COMPASS ' + Math.ceil(state.compassCooldownT) + 's', ix + iw / 2 + 14, chipY + 20);

  // Tools + costs legend.
  ctx.fillStyle = P.textDark;
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillText('TOOLS & COSTS', ix, 576);
  ctx.font = '600 13.5px system-ui, sans-serif';
  ctx.fillStyle = P.textMid;
  const lines = [
    'T thread — your orange route home',
    'C pin — mark a junction (max ' + MERIDIAN.tuning.maxPins + ')',
    'F compass — magenta route, +' + MERIDIAN.tuning.compassPenaltySec + 's',
    'Warden touch — +' + MERIDIAN.tuning.wardenTouchPenaltySec + 's, -' +
      MERIDIAN.tuning.wardenTouchDaylight + ' daylight',
    'INK flask — +' + MERIDIAN.tuning.flaskDaylight + ' daylight, checkpoint',
  ];
  lines.forEach((line, i) => ctx.fillText(line, ix, 598 + i * 19));
}

function drawPlayScreen(ctx, state) {
  const P = MERIDIAN.palette;
  ctx.fillStyle = P.page;
  ctx.fillRect(0, 0, MERIDIAN.stageW, MERIDIAN.stageH);
  drawPageDots(ctx);
  drawTopBar(ctx, state);
  drawBoard(ctx, state);
  drawSidePanel(ctx, state);
  drawBanner(ctx, state);
  if (state.mode === 'pause') drawPauseOverlay(ctx, state);
}

function drawPauseOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(20,40,36,0.55)';
  ctx.fillRect(0, 0, MERIDIAN.stageW, MERIDIAN.stageH);
  panelCard(ctx, 440, 270, 400, 180);
  ctx.fillStyle = MERIDIAN.palette.textDark;
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', 640, 340);
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText('ESC / P to resume · M chart · R restart survey', 640, 380);
  ctx.textAlign = 'left';
}

// ---- Title screen: live survey-1 preview + manual. ----

function drawTitleScreen(ctx, state) {
  const P = MERIDIAN.palette;
  ctx.fillStyle = P.page;
  ctx.fillRect(0, 0, MERIDIAN.stageW, MERIDIAN.stageH);
  drawPageDots(ctx);

  ctx.fillStyle = P.barTeal;
  ctx.fillRect(0, 0, MERIDIAN.stageW, 118);
  ctx.fillStyle = P.hudGold;
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.fillText('MERIDIAN', 36, 62);
  ctx.fillStyle = P.cream;
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText('Chart the Sunken Survey — ink the maze before dusk', 38, 96);
  ctx.textAlign = 'right';
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText('8 SURVEYS · TIMED & COUNTED', MERIDIAN.stageW - 36, 62);
  ctx.fillStyle = '#9fd8c9';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('find the gold EXIT · chart the map · beat par', MERIDIAN.stageW - 36, 88);
  ctx.textAlign = 'left';

  // Live preview of survey 1 on the left.
  const preview = state.titlePreview;
  panelCard(ctx, 36, 140, 640, 500);
  ctx.fillStyle = P.textDark;
  ctx.font = '900 18px system-ui, sans-serif';
  ctx.fillText('SURVEY 1 — LIVE PREVIEW', 56, 172);
  if (preview) {
    const savedSurvey = state.survey;
    const savedPlayer = state.player;
    const savedWardens = state.wardens;
    state.survey = preview.survey;
    state.player = preview.player;
    state.wardens = preview.wardens;
    drawSideChart(ctx, state, 56, 184, 600, 360);
    state.survey = savedSurvey;
    state.player = savedPlayer;
    state.wardens = savedWardens;
  }
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillStyle = P.textMid;
  ctx.fillText('The pencil maze inks teal as you walk. Gold ★ is the EXIT gate.', 56, 578);
  ctx.fillText('Your chart on the right fills in step with the board.', 56, 600);

  // Manual card.
  panelCard(ctx, 700, 140, 544, 500);
  ctx.fillStyle = P.textDark;
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.fillText('HOW TO SURVEY', 724, 176);
  ctx.font = '600 16px system-ui, sans-serif';
  const manual = [
    ['MOVE', 'WASD / arrows, or click a cell to auto-walk'],
    ['GOAL', 'reach the gold EXIT gate; locked gates need the KEY'],
    ['CHART', 'walking inks the map — chart % feeds your score'],
    ['DAYLIGHT', 'drains as you play; wrong turns cost the day'],
    ['WARDENS', 'patrol + chase; a touch is +' + MERIDIAN.tuning.wardenTouchPenaltySec + 's, -' + MERIDIAN.tuning.wardenTouchDaylight + ' daylight'],
    ['T / C / F', 'route thread · survey pin · compass route (+' + MERIDIAN.tuning.compassPenaltySec + 's)'],
    ['M', 'full survey chart + the eight-survey ladder'],
    ['SCORE', 'depth bonus + under-par time + chart % + daylight left'],
  ];
  manual.forEach(([k, v], i) => {
    const y = 210 + i * 34;
    ctx.fillStyle = P.barTeal;
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText(k, 724, y);
    ctx.fillStyle = P.textDark;
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText(v, 840, y);
  });

  ctx.fillStyle = P.textDark;
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillText('DIFFICULTY (keys 1 / 2 / 3):', 724, 506);
  const diffs = ['calm', 'normal', 'harsh'];
  diffs.forEach((d, i) => {
    const x = 724 + i * 168;
    const active = state.difficulty === d;
    ctx.fillStyle = active ? P.hudGold : '#f6ecd2';
    roundRect(ctx, x, 520, 152, 40, 10);
    ctx.fill();
    ctx.strokeStyle = active ? P.bannerGold : P.panelEdge;
    ctx.lineWidth = active ? 3 : 1;
    ctx.stroke();
    ctx.fillStyle = P.textDark;
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText((i + 1) + ' ' + MERIDIAN.difficulties[d].label.toUpperCase(), x + 76, 546);
    ctx.textAlign = 'left';
  });

  ctx.fillStyle = P.exitGreen;
  roundRect(ctx, 724, 576, 496, 48, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▶ START SURVEY 1  (ENTER)', 972, 608);
  ctx.textAlign = 'left';
}

// ---- Interstitial, dusk, win. ----

function drawInterstitial(ctx, state) {
  const P = MERIDIAN.palette;
  drawPlayScreen(ctx, state);
  ctx.fillStyle = 'rgba(20,40,36,0.5)';
  ctx.fillRect(0, 0, MERIDIAN.stageW, MERIDIAN.stageH);
  const r = state.lastResult;
  panelCard(ctx, 340, 190, 600, 340);
  ctx.textAlign = 'center';
  ctx.fillStyle = P.barTeal;
  ctx.font = '900 36px system-ui, sans-serif';
  ctx.fillText('SURVEY ' + r.survey + ' CHARTED ✓', 640, 252);
  ctx.fillStyle = P.textDark;
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('Time ' + formatTime(r.timeSec) + '  (par ' + formatClock(r.parSec) + ')', 640, 300);
  ctx.fillText('Steps ' + r.steps + '  ·  Charted ' + r.chartedPct + '%  ·  Daylight ' + r.daylightLeft, 640, 334);
  ctx.fillStyle = P.bannerGold;
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillText('+' + r.score + ' POINTS', 640, 382);
  ctx.fillStyle = P.textMid;
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText('Total score ' + state.score + ' · next: SURVEY ' + (r.survey + 1) +
    (surveyConfig(r.survey + 1).key ? ' (KEY GATE)' : ''), 640, 424);
  ctx.fillStyle = P.exitGreen;
  roundRect(ctx, 490, 452, 300, 48, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.fillText('ENTER — NEXT SURVEY', 640, 484);
  ctx.textAlign = 'left';
}

function drawDuskScreen(ctx, state) {
  const P = MERIDIAN.palette;
  drawPlayScreen(ctx, state);
  ctx.fillStyle = 'rgba(30,24,48,0.62)';
  ctx.fillRect(0, 0, MERIDIAN.stageW, MERIDIAN.stageH);
  panelCard(ctx, 340, 210, 600, 300);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#3b2d5c';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText('DUSK FELL', 640, 282);
  ctx.fillStyle = P.textDark;
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText('Daylight ran out on SURVEY ' + state.surveyNumber + '.', 640, 326);
  ctx.fillText('Retry costs +' + MERIDIAN.tuning.duskRetryPenaltySec + 's. Your charted ink stays inked.', 640, 356);
  ctx.fillStyle = P.bannerGold;
  roundRect(ctx, 490, 396, 300, 48, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.fillText('ENTER — RETRY AT DAWN', 640, 428);
  ctx.textAlign = 'left';
}

function drawWinScreen(ctx, state) {
  const P = MERIDIAN.palette;
  ctx.fillStyle = P.page;
  ctx.fillRect(0, 0, MERIDIAN.stageW, MERIDIAN.stageH);
  drawPageDots(ctx);
  ctx.fillStyle = P.barTeal;
  ctx.fillRect(0, 0, MERIDIAN.stageW, 92);
  ctx.fillStyle = P.hudGold;
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText('SURVEY COMPLETE — ALL 8 CHARTED', 36, 58);
  ctx.textAlign = 'right';
  ctx.fillStyle = P.cream;
  ctx.font = '800 18px system-ui, sans-serif';
  ctx.fillText('MERIDIAN', MERIDIAN.stageW - 36, 58);
  ctx.textAlign = 'left';

  const grade = gradeForScore(state.score);
  panelCard(ctx, 36, 116, 380, 560);
  ctx.textAlign = 'center';
  ctx.fillStyle = P.textMid;
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText('FINAL GRADE', 226, 156);
  ctx.fillStyle = grade.grade === 'S' ? P.exitGold : P.barTeal;
  ctx.font = '900 170px system-ui, sans-serif';
  ctx.fillText(grade.grade, 226, 320);
  ctx.fillStyle = P.textDark;
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText(grade.note, 226, 356);
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText('SCORE ' + state.score, 226, 396);
  ctx.fillText('TOTAL TIME ' + formatTime(state.totalTimeSec), 226, 428);
  ctx.fillText('TOTAL STEPS ' + state.totalSteps, 226, 460);
  ctx.textAlign = 'left';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = P.textMid;
  ctx.fillText('GRADE SCALE', 64, 498);
  MERIDIAN.grades.forEach((g, i) => {
    const y = 520 + i * 26;
    const active = g.grade === grade.grade;
    ctx.fillStyle = active ? '#ffe9a8' : '#f6ecd2';
    roundRect(ctx, 64, y - 18, 324, 24, 6);
    ctx.fill();
    ctx.fillStyle = P.textDark;
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText(g.grade + '  ≥ ' + g.minScore + '  ·  ' + g.note, 76, y);
  });
  ctx.fillStyle = P.exitGreen;
  roundRect(ctx, 64, 624, 324, 40, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ENTER — NEW EXPEDITION', 226, 650);
  ctx.textAlign = 'left';

  panelCard(ctx, 440, 116, 804, 560);
  ctx.fillStyle = P.textDark;
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.fillText('THE FINISHED CHART — SURVEY 8', 464, 150);
  drawSideChart(ctx, state, 464, 162, 756, 340);
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText('PER-SURVEY RESULTS', 464, 540);
  ctx.font = '600 14.5px system-ui, sans-serif';
  state.results.forEach((r, i) => {
    if (!r) return;
    const col = i < 4 ? 0 : 1;
    const row = i % 4;
    const x = 464 + col * 390;
    const y = 568 + row * 26;
    ctx.fillStyle = P.textDark;
    ctx.fillText('S' + r.survey + '  ' + formatClock(r.timeSec) + ' / par ' + formatClock(r.parSec) +
      '  ·  ' + r.steps + ' steps  ·  ' + r.chartedPct + '%  ·  +' + r.score, x, y);
  });
}
