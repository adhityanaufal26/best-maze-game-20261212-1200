// main.js: game state machine, keyboard + mouse input, the frame loop,
// survey scoring, dusk retries and the win grade.

'use strict';

function makeState(seed) {
  return {
    seed,
    rng: makeRng(seed ^ 0x9e3779b9),
    mode: 'title',           // title | play | pause | map | interstitial | dusk | win
    difficulty: 'normal',
    surveyNumber: 1,
    survey: null,
    player: null,
    wardens: [],
    timeSec: 0,
    penaltySec: 0,
    score: 0,
    results: [],
    lastResult: null,
    totalTimeSec: 0,
    totalSteps: 0,
    banner: null,
    compassRoute: [],
    compassTarget: null,
    compassShowT: 0,
    compassCooldownT: 0,
    chaseBannerShown: false,
    chaseBannerAt: -99,
    animT: 0,
    muted: false,
    audioCtx: null,
    shotMode: false,
    titlePreview: null,
  };
}

function startSurvey(state, n) {
  state.surveyNumber = n;
  state.survey = buildSurvey(n, state.seed);
  state.player = makePlayer(state.survey.start);
  state.wardens = makeWardens(state.survey, state.rng);
  state.timeSec = 0;
  state.penaltySec = 0;
  state.compassRoute = [];
  state.compassShowT = 0;
  state.compassCooldownT = 0;
  state.chaseBannerShown = false;
  inkCellsAround(state, state.survey.start.x, state.survey.start.y);
  state.player.thread = [{ x: state.survey.start.x, y: state.survey.start.y }];
}

function startExpedition(state) {
  state.score = 0;
  state.results = [];
  state.totalTimeSec = 0;
  state.totalSteps = 0;
  startSurvey(state, 1);
  state.mode = 'play';
  showBanner(state, 'SURVEY 1 — reach the gold EXIT gate', 'info', 3);
}

function surveyScore(state) {
  const s = state.survey;
  const totalTime = state.timeSec + state.penaltySec;
  const underPar = Math.max(0, Math.round(s.parSec - totalTime));
  return 1000 + underPar * 10 + chartedPercent(state) * 5 + Math.round(state.player.daylight) * 2;
}

function completeSurvey(state) {
  const s = state.survey;
  const totalTime = state.timeSec + state.penaltySec;
  const score = surveyScore(state);
  const result = {
    survey: state.surveyNumber,
    timeSec: Math.round(totalTime),
    parSec: s.parSec,
    steps: state.player.steps,
    chartedPct: chartedPercent(state),
    daylightLeft: Math.round(state.player.daylight),
    score,
  };
  state.results[state.surveyNumber - 1] = result;
  state.lastResult = result;
  state.score += score;
  state.totalTimeSec += totalTime;
  state.totalSteps += state.player.steps;
  if (state.surveyNumber >= 8) {
    state.mode = 'win';
    playSound(state, 'win');
  } else {
    state.mode = 'interstitial';
    playSound(state, 'gate');
  }
}

function duskFell(state) {
  state.mode = 'dusk';
  playSound(state, 'dusk');
}

function retryAfterDusk(state) {
  const charted = state.survey.charted;
  const pins = state.survey.pins;
  const keyTaken = state.survey.key ? state.survey.key.taken : false;
  const flasksTaken = state.survey.flasks.map(f => f.taken);
  const stepsBefore = state.player.steps;
  startSurvey(state, state.surveyNumber);
  state.survey.charted = charted;
  state.survey.pins = pins;
  if (state.survey.key) state.survey.key.taken = keyTaken;
  state.player.hasKey = keyTaken;
  state.survey.flasks.forEach((f, i) => { f.taken = !!flasksTaken[i]; });
  state.player.steps = stepsBefore;
  state.penaltySec += MERIDIAN.tuning.duskRetryPenaltySec;
  state.mode = 'play';
  showBanner(state, 'DAWN — retry at +' + MERIDIAN.tuning.duskRetryPenaltySec + 's; inked ground stays inked', 'gold', 3.5);
}

function updateGame(state, dt) {
  state.animT += dt;
  updateBanner(state, dt);
  if (state.mode !== 'play') return;
  state.timeSec += dt;
  if (state.compassShowT > 0) state.compassShowT -= dt;
  if (state.compassCooldownT > 0) state.compassCooldownT -= dt;
  updatePlayer(state, dt);
  if (state.mode !== 'play') return; // dusk or gate may have fired
  updateWardens(state, dt);
}

function renderGame(ctx, state) {
  switch (state.mode) {
    case 'title': drawTitleScreen(ctx, state); break;
    case 'map': drawSurveyChartView(ctx, state); break;
    case 'interstitial': drawInterstitial(ctx, state); break;
    case 'dusk': drawDuskScreen(ctx, state); break;
    case 'win': drawWinScreen(ctx, state); break;
    default: drawPlayScreen(ctx, state); break;
  }
}

// ---- Input ----

const KEY_DIRS = {
  ArrowUp: 'n', KeyW: 'n',
  ArrowRight: 'e', KeyD: 'e',
  ArrowDown: 's', KeyS: 's',
  ArrowLeft: 'w', KeyA: 'w',
};

function onKeyDown(state, ev) {
  const code = ev.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)) {
    ev.preventDefault();
  }
  ensureAudio(state);

  if (state.mode === 'title') {
    if (code === 'Digit1') state.difficulty = 'calm';
    if (code === 'Digit2') state.difficulty = 'normal';
    if (code === 'Digit3') state.difficulty = 'harsh';
    if (code === 'Enter' || code === 'Space') startExpedition(state);
    return;
  }
  if (state.mode === 'interstitial') {
    if (code === 'Enter' || code === 'Space') {
      startSurvey(state, state.surveyNumber + 1);
      state.mode = 'play';
      showBanner(state, 'SURVEY ' + state.surveyNumber + ' — reach the gold EXIT' +
        (state.survey.cfg.key ? ' (find the KEY)' : ''), 'info', 3);
    }
    return;
  }
  if (state.mode === 'dusk') {
    if (code === 'Enter' || code === 'Space') retryAfterDusk(state);
    return;
  }
  if (state.mode === 'win') {
    if (code === 'Enter' || code === 'Space') {
      state.mode = 'title';
      buildTitlePreview(state);
    }
    return;
  }
  if (state.mode === 'map') {
    if (code === 'KeyM' || code === 'Escape' || code === 'Tab') state.mode = 'play';
    return;
  }
  if (state.mode === 'pause') {
    if (code === 'Escape' || code === 'KeyP') state.mode = 'play';
    if (code === 'KeyM') state.mode = 'map';
    if (code === 'KeyR') { startSurvey(state, state.surveyNumber); state.mode = 'play'; }
    return;
  }
  // play mode
  if (KEY_DIRS[code]) {
    state.player.heldDir = KEY_DIRS[code];
    state.player.pathQueue = [];
    return;
  }
  switch (code) {
    case 'KeyT': toggleThread(state); break;
    case 'KeyC': dropSurveyPin(state); break;
    case 'KeyF': case 'Space': useCompass(state); break;
    case 'KeyM': case 'Tab': state.mode = 'map'; break;
    case 'Escape': case 'KeyP': state.mode = 'pause'; break;
    case 'KeyR': startSurvey(state, state.surveyNumber); break;
    case 'KeyX': state.muted = !state.muted; break;
    default: break;
  }
}

function onKeyUp(state, ev) {
  if (KEY_DIRS[ev.code] && state.player && state.player.heldDir === KEY_DIRS[ev.code]) {
    state.player.heldDir = null;
  }
}

function canvasCellFromEvent(state, canvas, ev) {
  const rect = canvas.getBoundingClientRect();
  const x = (ev.clientX - rect.left) * (MERIDIAN.stageW / rect.width);
  const y = (ev.clientY - rect.top) * (MERIDIAN.stageH / rect.height);
  const geo = boardGeometry(state);
  const cx = Math.floor((x - geo.ox) / geo.cell);
  const cy = Math.floor((y - geo.oy) / geo.cell);
  if (cx < 0 || cy < 0 || cx >= state.survey.maze.w || cy >= state.survey.maze.h) return null;
  return { x: cx, y: cy, px: x, py: y };
}

function onCanvasClick(state, canvas, ev) {
  ensureAudio(state);
  if (state.mode === 'title') {
    const rect = canvas.getBoundingClientRect();
    const x = (ev.clientX - rect.left) * (MERIDIAN.stageW / rect.width);
    const y = (ev.clientY - rect.top) * (MERIDIAN.stageH / rect.height);
    const diffs = ['calm', 'normal', 'harsh'];
    diffs.forEach((d, i) => {
      const bx = 724 + i * 168;
      if (x >= bx && x <= bx + 152 && y >= 520 && y <= 560) state.difficulty = d;
    });
    if (x >= 724 && x <= 1220 && y >= 576 && y <= 624) startExpedition(state);
    return;
  }
  if (state.mode !== 'play') return;
  const cell = canvasCellFromEvent(state, canvas, ev);
  if (!cell) return;
  if (ev.button === 2) {
    dropSurveyPin(state);
    return;
  }
  setClickWalkTarget(state, cell.x, cell.y);
}

function buildTitlePreview(state) {
  const survey = buildSurvey(1, state.seed);
  const player = makePlayer(survey.start);
  const wardens = makeWardens(survey, state.rng);
  const holder = { survey, player, wardens, compassShowT: 0, compassRoute: [] };
  chartAlongPath(holder, survey.solution, 0.55);
  stagePlayerOnPath(holder, survey.solution, 0.45);
  state.titlePreview = holder;
}

// ---- Boot ----

function bootMeridian() {
  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d');
  const seed = seedFromQuery();
  const state = makeState(seed);
  startSurvey(state, 1);
  buildTitlePreview(state);
  const shot = shotFromQuery();
  const staged = applyShotPreset(state, shot);
  if (!staged) state.mode = 'title';

  window.addEventListener('keydown', ev => onKeyDown(state, ev));
  window.addEventListener('keyup', ev => onKeyUp(state, ev));
  canvas.addEventListener('mousedown', ev => onCanvasClick(state, canvas, ev));
  canvas.addEventListener('contextmenu', ev => ev.preventDefault());

  // Exposed for headless play-tests.
  window.__meridian = { state, startExpedition, startSurvey, useCompass, dropSurveyPin, setClickWalkTarget };

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!state.shotMode) updateGame(state, dt);
    else { state.animT += dt; }
    renderGame(ctx, state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

document.addEventListener('DOMContentLoaded', bootMeridian);
