// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One in-game day lasts this many real seconds at 1x speed. */
export const DAY_SECONDS = 30;

export const MAP = { x: 200, y: 56, cols: 18, rows: 11, tile: 60 };
export const HUD = { height: 56 };
export const MENU = { width: 200 };

export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const SEASON_DAYS = 10;
export const CAMPAIGN_DAYS = 30;

/** Food each colonist eats at dawn; a day with no food makes a colonist hungry. */
export const FOOD_PER_COLONIST = 1;
/** A new settler walks in every this many dawns, while a house has room and food is stored. */
export const ARRIVAL_EVERY_DAWNS = 3;
/** A hungry colonist leaves after this many hungry dawns in a row. */
export const HUNGER_LIMIT = 2;

/** One work cycle (walk, work, carry home) yields this much of the building's resource. */
export const CYCLE_SECONDS = 4;

export const BUILDINGS = {
  house:    { name: 'House',       key: '1', wood: 10, stone: 0,  color: '#c98a4b', roof: '#a34d2d', desc: '+4 settlers',  needsWorker: false, buildTime: 3 },
  lumber:   { name: 'Lumber Camp', key: '2', wood: 8,  stone: 0,  color: '#8a6b3f', roof: '#5d4a26', desc: '+3 Wood / trip', needsWorker: true,  buildTime: 3, yields: 'wood', yield: 3 },
  quarry:   { name: 'Quarry',      key: '3', wood: 8,  stone: 4,  color: '#8d9299', roof: '#5f646b', desc: '+2 Stone / trip', needsWorker: true, buildTime: 3, yields: 'stone', yield: 2 },
  farm:     { name: 'Farm',        key: '4', wood: 6,  stone: 0,  color: '#7fae4e', roof: '#5d8a35', desc: '+4 Food / trip', needsWorker: true,  buildTime: 3, yields: 'food', yield: 4 },
  workshop: { name: 'Workshop',    key: '5', wood: 12, stone: 8,  color: '#b06a8a', roof: '#7d4360', desc: '2W+1S → 6 Gold', needsWorker: true, buildTime: 4, yields: 'gold', yield: 6, consumes: { wood: 2, stone: 1 } },
  well:     { name: 'Well',        key: '6', wood: 4,  stone: 4,  color: '#6fa8b8', roof: '#4a7d8c', desc: '+1 Food / trip', needsWorker: false, buildTime: 2 },
  market:   { name: 'Market',      key: '7', wood: 10, stone: 10, color: '#d9a441', roof: '#9c6f1e', desc: 'Sells 5 Food → 5 Gold', needsWorker: true, buildTime: 4, yields: 'gold', yield: 5, consumes: { food: 5 } },
};

export const BUILD_ORDER = ['house', 'lumber', 'quarry', 'farm', 'workshop', 'well', 'market'];

export const COLONIST_NAMES = ['Mira', 'Bram', 'Sora', 'Tove', 'Ash', 'Nia', 'Pip', 'Wren', 'Juno', 'Kip', 'Lena', 'Otto'];
export const JOB_COLORS = { woodcutter: '#7fb069', miner: '#9aa0a8', farmer: '#e0a458', smith: '#c96f9b', trader: '#e8c547', builder: '#8d7ff0', gatherer: '#6fb3a8', idle: '#b8bec9' };
export const JOB_LABELS = { woodcutter: 'Woodcutter', miner: 'Miner', farmer: 'Farmer', smith: 'Smith', trader: 'Trader', builder: 'Builder', gatherer: 'Gatherer', idle: 'Idle' };
export const BUILDING_JOBS = { lumber: 'woodcutter', quarry: 'miner', farm: 'farmer', workshop: 'smith', market: 'trader' };

/** Season multiplier on farm yield: summer bounty, winter frost. */
export function seasonFoodMult(seasonIndex) {
  return [1, 1.5, 1, 0.5][seasonIndex] ?? 1;
}

export const PALETTE = {
  backdrop: '#20241f',
  sky: '#2c332a',
  hud: '#232a22',
  hudEdge: '#3a463a',
  panel: '#2b332b',
  panelEdge: '#4a5a48',
  text: '#f2efe4',
  muted: '#a8b39f',
  gold: '#f2c94c',
  wood: '#d9a05b',
  stone: '#b9bec6',
  food: '#8fce62',
  grassA: '#5d8a48',
  grassB: '#547e41',
  grassC: '#67994f',
  fertile: '#8a6b3f',
  forest: '#2f6b34',
  rock: '#7d838c',
  pond: '#5b8fb0',
  path: '#a98f66',
  danger: '#e5534b',
  ok: '#7fce62',
  selected: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'emberfall-colony.best';
