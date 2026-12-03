// The game's rules and state, with no drawing and no browser in it: the settlement grid,
// its buildings and production chains, named colonists who walk to work and carry goods
// home, food and hunger, seasons, dawn events, arrivals and departures, and the score.
// step() advances one fixed step and returns what happened as bit flags. Nothing here
// allocates after createWorld returns, and nothing here touches the DOM, so the same
// rules run in the browser, in the screenshot scenes and in the balance simulation.
import {
  ARRIVAL_EVERY_DAWNS, BUILDINGS, BUILDING_JOBS, CAMPAIGN_DAYS, COLONIST_NAMES,
  CYCLE_SECONDS, DAY_SECONDS, FOOD_PER_COLONIST, HUNGER_LIMIT, MAP, SEASON_DAYS,
  seasonFoodMult, STEP,
} from './config.js';

export const EVENT_DAY = 1;
export const EVENT_OVER = 2;
export const EVENT_PLACE = 4;
export const EVENT_HARVEST = 8;
export const EVENT_LEAVE = 16;

const HALL = { col: 8, row: 5 };
const START_NAMES = ['Mira', 'Bram', 'Sora', 'Tove', 'Ash', 'Nia'];

function tileCenter(col, row) {
  return { x: MAP.x + col * MAP.tile + MAP.tile / 2, y: MAP.y + row * MAP.tile + MAP.tile / 2 };
}

export function createWorld(random) {
  const state = {
    day: 1, timeOfDay: 0.3, elapsed: 0, dawns: 0,
    resources: { wood: 20, stone: 10, food: 24, gold: 0 },
    tiles: [], buildings: [], colonists: [],
    score: 0, over: false, overReason: '',
    selectedBuild: null, ghost: null, selectedColonist: null,
    speed: 1, paused: false, muted: false,
    log: [], toast: '', toastTimer: 0, floaters: [],
    stats: { built: 0, harvests: 0, earned: 0, lost: 0 },
    lastError: '',
  };
  let nextBuildingId = 1;
  let nextColonistId = 1;
  let nameIndex = 0;

  function seasonIndex() { return Math.floor((state.day - 1) / SEASON_DAYS) % 4; }
  function popCap() { return 4 + state.buildings.filter((b) => b.type === 'house' && b.built >= 1).length * 4; }
  function buildingAt(col, row) {
    return state.buildings.find((b) => b.col === col && b.row === row) ?? null;
  }
  function canBuild(type, col, row) {
    if (col < 0 || col >= MAP.cols || row < 0 || row >= MAP.rows) return false;
    const tile = state.tiles[row * MAP.cols + col];
    if (tile.kind !== 'grass' && tile.kind !== 'fertile') return false;
    if (buildingAt(col, row)) return false;
    return true;
  }
  function costOf(type) {
    const def = BUILDINGS[type];
    return { wood: def.wood, stone: def.stone };
  }
  function afford(type) {
    const c = costOf(type);
    return state.resources.wood >= c.wood && state.resources.stone >= c.stone;
  }

  function addColonist(name, col, row) {
    const at = tileCenter(col ?? HALL.col, row ?? HALL.row);
    const c = {
      id: nextColonistId++, name: name ?? COLONIST_NAMES[nameIndex++ % COLONIST_NAMES.length],
      x: at.x + (random() - 0.5) * 30, y: at.y + (random() - 0.5) * 30,
      tx: at.x, ty: at.y, job: 'idle', state: 'idle', workTimer: 0, carry: null,
      hunger: 0, speed: 68 + random() * 16, bob: random() * 6.28, buildTarget: null, workTarget: null, workTile: null,
    };
    state.colonists.push(c);
    return c;
  }

  function addBuilding(type, col, row, built) {
    const b = { id: nextBuildingId++, type, col, row, built: built ?? 0, workerId: null, progress: 0 };
    state.buildings.push(b);
    return b;
  }

  function hallCenter() { return tileCenter(HALL.col, HALL.row); }

  function generateTerrain() {
    state.tiles = [];
    for (let row = 0; row < MAP.rows; row += 1) {
      for (let col = 0; col < MAP.cols; col += 1) {
        let kind = 'grass';
        const r = random();
        if (r < 0.10) kind = 'forest';
        else if (r < 0.16) kind = 'rock';
        else if (r < 0.24) kind = 'fertile';
        state.tiles.push({ kind, shade: random(), forage: kind === 'forest' ? 4 : 0 });
      }
    }
    // A pond in the north-east corner and a clear plaza around the hall.
    for (let row = 0; row < 2; row += 1) for (let col = 15; col < 18; col += 1) state.tiles[row * MAP.cols + col].kind = 'pond';
    for (let row = HALL.row - 1; row <= HALL.row + 1; row += 1) {
      for (let col = HALL.col - 1; col <= HALL.col + 1; col += 1) state.tiles[row * MAP.cols + col].kind = 'grass';
    }
    state.tiles[HALL.row * MAP.cols + HALL.col].kind = 'grass';
  }

  function assignWorkers() {
    for (const b of state.buildings) {
      if (b.built < 1 || !BUILDINGS[b.type] || !BUILDINGS[b.type].needsWorker) continue;
      // A worker pulled away to raise a building no longer works this one.
      const current = state.colonists.find((c) => c.id === b.workerId);
      if (b.workerId !== null && (!current || current.job !== BUILDING_JOBS[b.type])) b.workerId = null;
      if (b.workerId !== null) continue;
      const worker = state.colonists.find((c) => c.job === 'idle' || c.job === 'gatherer');
      if (!worker) continue;
      b.workerId = worker.id;
      worker.job = BUILDING_JOBS[b.type];
      worker.state = 'idle';
      worker.workTarget = b.id;
    }
    for (const c of state.colonists) {
      if (c.job !== 'idle' && c.job !== 'gatherer') continue;
      if (c.job === 'gatherer') continue;
      c.job = 'gatherer';
    }
  }

  function note(message) {
    state.log.unshift(message);
    if (state.log.length > 4) state.log.length = 4;
    state.toast = message;
    state.toastTimer = 5;
  }

  function placeBuilding(type, col, row, free) {
    state.lastError = '';
    if (!BUILDINGS[type]) { state.lastError = 'Unknown building.'; return false; }
    if (!canBuild(type, col, row)) { state.lastError = 'Cannot build there — clear ground only.'; return false; }
    if (!free) {
      if (!afford(type)) { state.lastError = 'Not enough wood and stone.'; return false; }
      const c = costOf(type);
      state.resources.wood -= c.wood;
      state.resources.stone -= c.stone;
    }
    const b = addBuilding(type, col, row, 0);
    state.stats.built += 1;
    // The nearest free colonist walks over to raise it; a worker at a finished
    // building is only taken when nobody is free.
    const at = tileCenter(col, row);
    let best = null; let bestD = Infinity;
    for (const c of state.colonists) {
      if (c.job === 'builder') continue;
      if (c.job !== 'idle' && c.job !== 'gatherer') continue;
      const d = Math.hypot(c.x - at.x, c.y - at.y);
      if (d < bestD) { bestD = d; best = c; }
    }
    if (!best) {
      for (const c of state.colonists) {
        if (c.job === 'builder') continue;
        const d = Math.hypot(c.x - at.x, c.y - at.y);
        if (d < bestD) { bestD = d; best = c; }
      }
    }
    if (best) {
      best.job = 'builder';
      best.buildTarget = b.id;
      best.state = 'idle';
    }
    note(`${BUILDINGS[type].name} started — a settler is raising it.`);
    return true;
  }

  function depositYield(building, colonist) {
    const def = BUILDINGS[building.type];
    if (!def.yields) return;
    if (def.consumes) {
      for (const [res, amount] of Object.entries(def.consumes)) {
        if (state.resources[res] < amount) { colonist.carry = null; return; }
      }
      for (const [res, amount] of Object.entries(def.consumes)) state.resources[res] -= amount;
    }
    let amount = def.yield;
    if (building.type === 'farm') {
      amount = Math.round(amount * seasonFoodMult(seasonIndex()));
      const tile = state.tiles[building.row * MAP.cols + building.col];
      if (tile.kind === 'fertile') amount += 2;
    }
    if (building.type === 'well') amount = 2;
    state.resources[def.yields] += amount;
    state.stats.harvests += 1;
    state.stats.earned += amount;
    colonist.carry = def.yields;
    return amount;
  }

  function nearestForest(colonist) {
    let best = null; let bestD = Infinity;
    for (let row = 0; row < MAP.rows; row += 1) {
      for (let col = 0; col < MAP.cols; col += 1) {
        const tile = state.tiles[row * MAP.cols + col];
        if (tile.kind !== 'forest' || (tile.forage ?? 0) <= 0) continue;
        const at = tileCenter(col, row);
        const d = Math.hypot(colonist.x - at.x, colonist.y - at.y);
        if (d < bestD) { bestD = d; best = { x: at.x, y: at.y, col, row }; }
      }
    }
    return best;
  }

  function homeTile(colonist) {
    const house = state.buildings.find((b) => b.type === 'house' && b.built >= 1);
    return house ? tileCenter(house.col, house.row) : hallCenter();
  }

  function isNight() { return state.timeOfDay > 0.72; }

  function stepColonist(c, dt) {
    c.bob += dt * 6;
    const target = (x, y) => { c.tx = x; c.ty = y; };
    const moveToward = () => {
      const dx = c.tx - c.x; const dy = c.ty - c.y;
      const d = Math.hypot(dx, dy);
      if (d < 3) return true;
      const stepLen = Math.min(d, c.speed * dt);
      c.x += (dx / d) * stepLen;
      c.y += (dy / d) * stepLen;
      return false;
    };
    if (c.state === 'sleep') {
      if (!isNight()) { c.state = 'idle'; }
      return;
    }
    if (isNight() && c.state !== 'toHome') {
      c.state = 'toHome';
      const home = homeTile(c);
      target(home.x, home.y);
    }
    if (c.state === 'toHome') {
      if (moveToward()) c.state = 'sleep';
      return;
    }
    if (c.state === 'toWork' || c.state === 'toBuild' || c.state === 'toForest') {
      if (moveToward()) {
        if (c.state === 'toBuild') { c.state = 'build'; c.workTimer = 0.5; }
        else { c.state = 'work'; c.workTimer = CYCLE_SECONDS; }
      }
      return;
    }
    if (c.state === 'build') {
      const b = state.buildings.find((x) => x.id === c.buildTarget);
      if (!b) { c.job = 'gatherer'; c.buildTarget = null; c.state = 'idle'; return; }
      c.workTimer -= dt;
      if (c.workTimer <= 0) {
        b.built = Math.min(1, b.built + 0.25);
        c.workTimer = 0.5;
        if (b.built >= 1) {
          c.job = 'gatherer'; c.buildTarget = null; c.state = 'idle';
          note(`${BUILDINGS[b.type].name} finished.`);
          assignWorkers();
        }
      }
      return;
    }
    if (c.state === 'work') {
      // A worker stays at the worksite and produces every cycle; the yield lands
      // in the stockpile at once, with a floating note over the worker.
      c.workTimer -= dt;
      if (c.workTimer > 0) return;
      c.workTimer = CYCLE_SECONDS;
      if (c.job === 'gatherer') {
        const spot = c.workTile ? state.tiles[c.workTile.row * MAP.cols + c.workTile.col] : null;
        if (!spot || spot.kind !== 'forest' || spot.forage <= 0) { c.state = 'idle'; return; }
        spot.forage -= 1;
        if (spot.forage <= 0) spot.kind = 'grass';
        state.resources.food += 1;
        state.stats.harvests += 1;
        c.carry = 'food';
        state.floaters.push({ x: c.x, y: c.y - 24, text: '+1 Food', timer: 1.5, color: '#8fce62' });
      } else {
        const b = state.buildings.find((x) => x.id === c.workTarget);
        if (!b || b.built < 1) { c.state = 'idle'; return; }
        const before = { ...state.resources };
        depositYield(b, c);
        const def = BUILDINGS[b.type];
        if (def.yields) {
          const gained = state.resources[def.yields] - before[def.yields];
          if (gained > 0) {
            const label = def.yields === 'wood' ? 'Wood' : def.yields === 'stone' ? 'Stone' : def.yields === 'food' ? 'Food' : 'Gold';
            state.floaters.push({ x: c.x, y: c.y - 24, text: `+${gained} ${label}`, timer: 1.5, color: '#f2c94c' });
          }
        }
      }
      return;
    }
    // idle: choose the next job
    if (c.job === 'builder' && c.buildTarget !== null) {
      const b = state.buildings.find((x) => x.id === c.buildTarget);
      if (b) { const at = tileCenter(b.col, b.row); target(at.x, at.y - 34); c.state = 'toBuild'; return; }
      c.job = 'gatherer'; c.buildTarget = null;
    }
    if (c.job === 'gatherer') {
      const at = nearestForest(c);
      if (!at) { c.state = 'idle'; c.workTimer = 1; return; }
      c.workTile = { col: at.col, row: at.row };
      target(at.x, at.y);
      c.state = 'toForest';
      return;
    }
    const b = state.buildings.find((x) => x.id === c.workTarget && x.built >= 1);
    if (b) {
      const at = tileCenter(b.col, b.row);
      target(at.x, at.y - 34);
      c.state = 'toWork';
    }
  }

  function dawn() {
    state.day += 1;
    state.dawns += 1;
    let events = EVENT_DAY;
    const need = state.colonists.length * FOOD_PER_COLONIST;
    if (state.resources.food >= need) {
      state.resources.food -= need;
      for (const c of state.colonists) c.hunger = 0;
    } else {
      state.resources.food = 0;
      for (const c of state.colonists) c.hunger += 1;
      note('No food at dawn — settlers go hungry.');
    }
    for (const b of state.buildings) {
      if (b.type === 'well' && b.built >= 1) state.resources.food += 2;
    }
    const left = [];
    for (const c of state.colonists) {
      if (c.hunger >= HUNGER_LIMIT) left.push(c);
    }
    for (const c of left) {
      state.colonists = state.colonists.filter((x) => x.id !== c.id);
      state.stats.lost += 1;
      note(`${c.name} left Emberfall, hungry and unheard.`);
      events |= EVENT_LEAVE;
    }
    if (state.dawns % ARRIVAL_EVERY_DAWNS === 0 && state.colonists.length < popCap() && state.resources.food >= 10) {
      const newcomer = addColonist();
      note(`${newcomer.name} walked in from the road and joined us.`);
    }
    const roll = random();
    if (roll < 0.12) { state.resources.food += 6; note('Rain overnight — the fields drink deep. +6 Food.'); }
    else if (roll < 0.2) { state.resources.food = Math.max(0, state.resources.food - 5); note('Wolves in the night stole stores. −5 Food.'); }
    else if (roll < 0.26 && seasonIndex() === 3) { state.resources.food = Math.max(0, state.resources.food - 3); note('A cold snap froze the stores. −3 Food.'); }
    if (state.colonists.length === 0) {
      state.over = true;
      state.overReason = 'The last settler left Emberfall.';
      events |= EVENT_OVER;
    } else if (state.day > CAMPAIGN_DAYS) {
      state.over = true;
      state.overReason = `Season's End — ${CAMPAIGN_DAYS} days survived.`;
      events |= EVENT_OVER;
    }
    return events;
  }

  function computeScore() {
    const built = state.buildings.filter((b) => b.built >= 1).length;
    const r = state.resources;
    state.score = built * 50 + state.colonists.length * 100 + Math.floor((r.wood + r.stone + r.food) / 2) + r.gold * 2 + (state.day - 1) * 10;
  }

  function step(dt, harmless) {
    if (state.over || state.paused) return 0;
    let events = 0;
    state.elapsed += dt;
    const prevTime = state.timeOfDay;
    state.timeOfDay += dt / DAY_SECONDS;
    if (state.timeOfDay >= 1) {
      state.timeOfDay -= 1;
      if (!harmless) events |= dawn();
    }
    if (state.toastTimer > 0) state.toastTimer -= dt;
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      state.floaters[i].timer -= dt;
      state.floaters[i].y -= dt * 18;
      if (state.floaters[i].timer <= 0) state.floaters.splice(i, 1);
    }
    for (const c of state.colonists) stepColonist(c, dt);
    assignWorkers();
    computeScore();
    return events;
  }

  function reset() {
    nextBuildingId = 1;
    nextColonistId = 1;
    nameIndex = START_NAMES.length;
    state.day = 1;
    state.timeOfDay = 0.3;
    state.elapsed = 0;
    state.dawns = 0;
    state.resources = { wood: 20, stone: 10, food: 18, gold: 0 };
    state.buildings = [];
    state.colonists = [];
    state.score = 0;
    state.over = false;
    state.overReason = '';
    state.selectedBuild = null;
    state.ghost = null;
    state.selectedColonist = null;
    state.speed = 1;
    state.paused = false;
    state.log = [];
    state.toast = '';
    state.toastTimer = 0;
    state.floaters = [];
    state.stats = { built: 0, harvests: 0, earned: 0, lost: 0 };
    state.lastError = '';
    generateTerrain();
    addBuilding('hall', HALL.col, HALL.row, 1);
    for (const name of START_NAMES) addColonist(name);
    computeScore();
  }

  /** Build a staged settlement for a screenshot scene, then let it run a little. */
  function demo(kind) {
    reset();
    const place = (type, col, row) => {
      const b = addBuilding(type, col, row, 1);
      return b;
    };
    if (kind === 'start') {
      place('house', 6, 4); place('lumber', 4, 6); place('farm', 10, 4);
      state.resources = { wood: 18, stone: 12, food: 26, gold: 0 };
      state.timeOfDay = 0.35;
      assignWorkers();
      for (let i = 0; i < 6 * 60; i += 1) step(STEP, true);
      state.selectedBuild = null;
      return;
    }
    if (kind === 'build') {
      place('house', 6, 4); place('lumber', 4, 6); place('farm', 10, 4); place('quarry', 12, 7);
      const rising = addBuilding('house', 7, 7, 0.45);
      rising.built = 0.45;
      const builder = state.colonists[1];
      builder.job = 'builder'; builder.buildTarget = rising.id; builder.state = 'build';
      const at = tileCenter(7, 7); builder.x = at.x; builder.y = at.y - 34;
      addColonist('Pip'); addColonist('Wren');
      state.day = 5; state.resources = { wood: 34, stone: 22, food: 41, gold: 6 };
      state.timeOfDay = 0.4;
      state.selectedBuild = 'farm';
      state.ghost = { col: 11, row: 6, valid: true };
      assignWorkers();
      for (let i = 0; i < 1 * 60; i += 1) step(STEP, true);
      rising.built = 0.5;
      builder.job = 'builder'; builder.buildTarget = rising.id; builder.state = 'build';
      const at2 = tileCenter(7, 7); builder.x = at2.x; builder.y = at2.y - 34;
      state.selectedBuild = 'farm';
      state.ghost = { col: 11, row: 6, valid: true };
      return;
    }
    if (kind === 'end') {
      place('house', 6, 4); place('house', 6, 6); place('house', 10, 6);
      place('lumber', 4, 6); place('lumber', 3, 4); place('quarry', 12, 7);
      place('farm', 10, 4); place('farm', 11, 4); place('workshop', 9, 7); place('market', 7, 3); place('well', 9, 4);
      for (const n of ['Pip', 'Wren', 'Juno', 'Kip']) addColonist(n);
      state.day = 30; state.timeOfDay = 0.55;
      state.resources = { wood: 74, stone: 58, food: 96, gold: 88 };
      state.stats = { built: 12, harvests: 214, earned: 640, lost: 0 };
      assignWorkers();
      for (let i = 0; i < 5 * 60; i += 1) step(STEP, true);
      computeScore();
      state.over = true;
      state.overReason = `Season's End — ${CAMPAIGN_DAYS} days survived.`;
      return;
    }
    // 'play' — the cover: a busy Day 12 Summer settlement, build menu open.
    place('house', 6, 4); place('house', 6, 6); place('house', 10, 6);
    place('lumber', 4, 6); place('lumber', 3, 4); place('quarry', 12, 7);
    place('farm', 10, 4); place('farm', 11, 4); place('workshop', 9, 7); place('market', 7, 3); place('well', 9, 4);
    for (const n of ['Pip', 'Wren', 'Juno']) addColonist(n);
    state.day = 12; state.timeOfDay = 0.42;
    state.resources = { wood: 86, stone: 64, food: 73, gold: 42 };
    state.selectedBuild = 'workshop';
    state.ghost = { col: 12, row: 3, valid: true };
    assignWorkers();
    for (let i = 0; i < 8 * 60; i += 1) step(STEP, true);
    state.selectedBuild = 'workshop';
    state.ghost = { col: 12, row: 3, valid: true };
    computeScore();
  }

  reset();
  return {
    state, reset, step, placeBuilding, canBuild, afford, costOf, buildingAt,
    seasonIndex, popCap, assignWorkers, demo, tileCenter, note,
  };
}
