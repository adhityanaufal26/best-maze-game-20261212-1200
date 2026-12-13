// player.js: the surveyor — cell-to-cell movement, route thread, survey
// pins, daylight, checkpoints, key and flask pickups, gate rules.

'use strict';

function makePlayer(start) {
  return {
    cx: start.x, cy: start.y,       // current cell
    tx: start.x, ty: start.y,       // cell being walked into
    px: start.x, py: start.y,       // smooth position in cell units
    moving: false,
    moveT: 0,
    facing: 'e',
    steps: 0,
    pathQueue: [],                  // click-to-walk route
    heldDir: null,
    hasKey: false,
    daylight: MERIDIAN.tuning.daylightMax,
    threadOn: true,
    thread: [],                     // walked cells, newest last
    threadCapacity: MERIDIAN.tuning.threadBaseCapacity,
    checkpoint: { x: start.x, y: start.y },
    invulnerableT: 0,
    walkPhase: 0,
  };
}

function playerEnterCell(state, x, y) {
  const p = state.player;
  const s = state.survey;
  p.cx = x; p.cy = y;
  p.steps += 1;
  inkCellsAround(state, x, y);

  // Route thread: remember the walk back to the start, trimmed to ink.
  p.thread.push({ x, y });
  while (p.thread.length > p.threadCapacity) p.thread.shift();

  // Brass key pickup.
  if (s.key && !s.key.taken && s.key.x === x && s.key.y === y) {
    s.key.taken = true;
    p.hasKey = true;
    showBanner(state, 'BRASS KEY TAKEN — the EXIT gate will open', 'good', 3);
    playSound(state, 'key');
  }

  // Ink flask: daylight + thread ink + checkpoint.
  for (const f of s.flasks) {
    if (!f.taken && f.x === x && f.y === y) {
      f.taken = true;
      p.daylight = Math.min(MERIDIAN.tuning.daylightMax, p.daylight + MERIDIAN.tuning.flaskDaylight);
      p.threadCapacity += MERIDIAN.tuning.flaskInkCapacity;
      p.checkpoint = { x, y };
      showBanner(state, 'INK FLASK: +' + MERIDIAN.tuning.flaskDaylight + ' daylight, checkpoint set', 'good', 3);
      playSound(state, 'flask');
    }
  }

  // Exit gate.
  if (s.exit.x === x && s.exit.y === y) {
    if (s.cfg.key && !p.hasKey) {
      showBanner(state, 'GATE LOCKED — find the brass KEY first', 'bad', 3);
      playSound(state, 'locked');
    } else {
      completeSurvey(state);
    }
  }
}

function tryStartStep(state, dirName) {
  const p = state.player;
  const s = state.survey;
  if (p.moving) return false;
  if (!canStep(s.maze, p.cx, p.cy, dirName)) {
    playSound(state, 'bump');
    return false;
  }
  const d = DIRS.find(dd => dd.name === dirName);
  p.tx = p.cx + d.dx;
  p.ty = p.cy + d.dy;
  p.facing = dirName;
  p.moving = true;
  p.moveT = 0;
  return true;
}

function updatePlayer(state, dt) {
  const p = state.player;
  const diff = MERIDIAN.difficulties[state.difficulty];

  if (p.invulnerableT > 0) p.invulnerableT -= dt;

  // Daylight drains: wrong turns cost the day.
  p.daylight -= diff.daylightDrain * dt * (100 / Math.max(60, state.survey.parSec * 1.6));
  if (p.daylight <= 0) {
    p.daylight = 0;
    duskFell(state);
    return;
  }

  if (!p.moving) {
    if (p.pathQueue.length > 0) {
      const next = p.pathQueue[0];
      const dir = directionBetween(p.cx, p.cy, next.x, next.y);
      if (dir && tryStartStep(state, dir)) {
        p.pathQueue.shift();
      } else {
        p.pathQueue = [];
      }
    } else if (p.heldDir) {
      tryStartStep(state, p.heldDir);
    }
  }

  if (p.moving) {
    p.moveT += dt * MERIDIAN.tuning.playerCellsPerSec;
    p.walkPhase += dt * 14;
    const t = Math.min(1, p.moveT);
    p.px = p.cx + (p.tx - p.cx) * t;
    p.py = p.cy + (p.ty - p.cy) * t;
    if (t >= 1) {
      p.moving = false;
      p.px = p.tx; p.py = p.ty;
      playerEnterCell(state, p.tx, p.ty);
    }
  }
}

function directionBetween(x1, y1, x2, y2) {
  for (const d of DIRS) {
    if (x1 + d.dx === x2 && y1 + d.dy === y2) return d.name;
  }
  return null;
}

function setClickWalkTarget(state, x, y) {
  const p = state.player;
  const path = bfsPath(state.survey.maze, p.cx, p.cy, x, y);
  if (!path || path.length < 2) return;
  p.pathQueue = path.slice(1);
  p.heldDir = null;
  playSound(state, 'click');
}

function dropSurveyPin(state) {
  const p = state.player;
  const s = state.survey;
  const existing = s.pins.findIndex(pin => pin.x === p.cx && pin.y === p.cy);
  if (existing >= 0) {
    s.pins.splice(existing, 1);
    playSound(state, 'pin');
    return;
  }
  if (s.pins.length >= MERIDIAN.tuning.maxPins) {
    showBanner(state, 'PIN LIMIT ' + MERIDIAN.tuning.maxPins + ' — walk to a pin and press C to lift it', 'bad', 2.5);
    return;
  }
  s.pins.push({ x: p.cx, y: p.cy, n: s.pins.length + 1 });
  playSound(state, 'pin');
}

function toggleThread(state) {
  state.player.threadOn = !state.player.threadOn;
  playSound(state, 'click');
}

function useCompass(state) {
  if (state.compassCooldownT > 0) {
    showBanner(state, 'COMPASS RESETTING — ' + Math.ceil(state.compassCooldownT) + 's', 'bad', 1.5);
    return;
  }
  const route = compassRouteFor(state);
  state.compassRoute = route.path;
  state.compassTarget = route.target;
  state.compassShowT = MERIDIAN.tuning.compassShowSec;
  state.compassCooldownT = MERIDIAN.tuning.compassCooldownSec;
  state.penaltySec += MERIDIAN.tuning.compassPenaltySec;
  showBanner(state, 'COMPASS ROUTE to ' + route.target.label + ' shown (+' +
    MERIDIAN.tuning.compassPenaltySec + 's cost)', 'gold', 3);
  playSound(state, 'compass');
}

function knockPlayerToCheckpoint(state, reason) {
  const p = state.player;
  p.cx = p.checkpoint.x; p.cy = p.checkpoint.y;
  p.tx = p.cx; p.ty = p.cy; p.px = p.cx; p.py = p.cy;
  p.moving = false;
  p.pathQueue = [];
  p.invulnerableT = MERIDIAN.tuning.invulnerableSec;
  inkCellsAround(state, p.cx, p.cy);
  showBanner(state, reason, 'bad', 3.5);
}
