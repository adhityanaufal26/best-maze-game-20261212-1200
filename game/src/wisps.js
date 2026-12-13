// wisps.js: the Drift Wardens — patrol waypoints, chase on corridor sight,
// and a touch with a named cost (+10s, -15 daylight, back to checkpoint).

'use strict';

function makeWardens(survey, rng) {
  return survey.wardenPosts.map((post, i) => ({
    id: i,
    cx: post.x, cy: post.y,
    tx: post.x, ty: post.y,
    px: post.x, py: post.y,
    moving: false,
    moveT: 0,
    mode: 'patrol',          // 'patrol' | 'chase'
    pathQueue: [],
    waypoint: null,
    repickT: rng() * 2,
    alarmPhase: rng() * Math.PI * 2,
  }));
}

function pickWardenWaypoint(state, warden) {
  const maze = state.survey.maze;
  const dist = bfsDistances(maze, warden.cx, warden.cy);
  const candidates = maze.cells.filter(c => {
    const d = dist[cellIndex(maze, c.x, c.y)];
    return d >= 6 && d <= 16;
  });
  if (candidates.length === 0) return;
  const spot = candidates[Math.floor(state.rng() * candidates.length)];
  warden.waypoint = { x: spot.x, y: spot.y };
  const path = bfsPath(maze, warden.cx, warden.cy, spot.x, spot.y);
  warden.pathQueue = path ? path.slice(1) : [];
}

function wardenCanSeePlayer(state, warden) {
  const p = state.player;
  const d = bfsDistanceBetween(state.survey.maze, warden.cx, warden.cy, p.cx, p.cy);
  return d >= 0 && d <= MERIDIAN.tuning.wardenSightSteps;
}

function updateWarden(state, warden, dt) {
  const diff = MERIDIAN.difficulties[state.difficulty];
  const p = state.player;
  warden.alarmPhase += dt * 6;

  const sees = wardenCanSeePlayer(state, warden);
  if (sees && warden.mode !== 'chase') {
    warden.mode = 'chase';
    warden.pathQueue = [];
    if (!state.chaseBannerShown || state.timeSec - state.chaseBannerAt > 8) {
      showBanner(state, 'WARDEN! A touch costs +' + MERIDIAN.tuning.wardenTouchPenaltySec +
        's and ' + MERIDIAN.tuning.wardenTouchDaylight + ' daylight', 'bad', 3);
      state.chaseBannerShown = true;
      state.chaseBannerAt = state.timeSec;
    }
    playSound(state, 'alarm');
  } else if (!sees && warden.mode === 'chase') {
    const d = bfsDistanceBetween(state.survey.maze, warden.cx, warden.cy, p.cx, p.cy);
    if (d > MERIDIAN.tuning.wardenSightSteps + 3) {
      warden.mode = 'patrol';
      warden.pathQueue = [];
    }
  }

  if (!warden.moving) {
    if (warden.mode === 'chase') {
      const path = bfsPath(state.survey.maze, warden.cx, warden.cy, p.cx, p.cy);
      warden.pathQueue = path ? path.slice(1, 4) : [];
    } else if (warden.pathQueue.length === 0) {
      warden.repickT -= dt;
      if (warden.repickT <= 0) {
        pickWardenWaypoint(state, warden);
        warden.repickT = 1 + state.rng() * 2;
      }
    }
    if (warden.pathQueue.length > 0) {
      const next = warden.pathQueue.shift();
      const dir = directionBetween(warden.cx, warden.cy, next.x, next.y);
      if (dir && canStep(state.survey.maze, warden.cx, warden.cy, dir)) {
        warden.tx = next.x; warden.ty = next.y;
        warden.moving = true;
        warden.moveT = 0;
      }
    }
  }

  if (warden.moving) {
    const speed = warden.mode === 'chase'
      ? diff.chaseSpeed
      : MERIDIAN.tuning.wardenPatrolCellsPerSec * diff.wardenSpeed;
    warden.moveT += dt * speed;
    const t = Math.min(1, warden.moveT);
    warden.px = warden.cx + (warden.tx - warden.cx) * t;
    warden.py = warden.cy + (warden.ty - warden.cy) * t;
    if (t >= 1) {
      warden.moving = false;
      warden.cx = warden.tx; warden.cy = warden.ty;
      warden.px = warden.cx; warden.py = warden.cy;
    }
  }

  // Touch: same cell, named cost, back to the checkpoint.
  if (p.invulnerableT <= 0 && state.mode === 'play') {
    const dx = warden.px - p.px, dy = warden.py - p.py;
    if (dx * dx + dy * dy < 0.22) {
      state.penaltySec += MERIDIAN.tuning.wardenTouchPenaltySec;
      p.daylight = Math.max(1, p.daylight - MERIDIAN.tuning.wardenTouchDaylight);
      playSound(state, 'hit');
      knockPlayerToCheckpoint(state, 'WARDEN TOUCH: +' + MERIDIAN.tuning.wardenTouchPenaltySec +
        's, -' + MERIDIAN.tuning.wardenTouchDaylight + ' daylight — back to checkpoint');
      warden.mode = 'patrol';
      warden.pathQueue = [];
    }
  }
}

function updateWardens(state, dt) {
  for (const w of state.wardens) updateWarden(state, w, dt);
}

function anyWardenChasing(state) {
  return state.wardens.some(w => w.mode === 'chase');
}
