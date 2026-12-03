// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps scaled by the chosen game speed (several in a slow frame, none in a fast one),
// and the renderer paints what is there. The game moves between four screens: title,
// play, paused and season's end.
//
// Clicks: on a build-menu card they pick a building; on the map they place the picked
// building (or select the settler or building under the cursor). Keys 1-7 pick a
// building, Space starts or pauses, F cycles speed, M mutes, R restarts, Esc cancels.
// ?seed=N fixes the settlement. ?shot=start|play|build|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, BUILDINGS, BUILD_ORDER, MAP, MENU, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DAY, EVENT_HARVEST, EVENT_LEAVE, EVENT_OVER } from './world.js';
import { ACTION_CANCEL, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, ACTION_SPEED, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* Storage can be off. */ }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) { status.textContent = message; }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Found your colony: build, feed your settlers, survive 30 days.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) { best = world.state.score; saveBest(best); }
    announce(`Season's end. Score ${world.state.score}. Best ${best}.`);
  }

  function tileAt(x, y) {
    const col = Math.floor((x - MAP.x) / MAP.tile);
    const row = Math.floor((y - 56) / MAP.tile);
    if (col < 0 || col >= MAP.cols || row < 0 || row >= MAP.rows) return null;
    return { col, row };
  }

  function handleClick(click) {
    if (!click) return;
    audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) { startGame(); return; }
    if (screen !== SCREEN_PLAY) return;
    const state = world.state;
    // Speed buttons in the HUD.
    if (click.y < 56 && click.x > 1280 - 148) {
      const i = Math.floor((click.x - (1280 - 148)) / 34);
      if (i === 0) { state.paused = !state.paused; }
      else if (i >= 1 && i <= 3) { state.paused = false; state.speed = i; }
      return;
    }
    // Build menu cards.
    if (click.x < MENU.width && click.y > 56) {
      const index = Math.floor((click.y - (56 + 52)) / 84);
      if (index >= 0 && index < BUILD_ORDER.length) {
        const type = BUILD_ORDER[index];
        state.selectedBuild = state.selectedBuild === type ? null : type;
        state.ghost = null;
        state.selectedColonist = null;
      }
      return;
    }
    const tile = tileAt(click.x, click.y);
    if (!tile) return;
    // Placing a building.
    if (state.selectedBuild) {
      const type = state.selectedBuild;
      if (world.placeBuilding(type, tile.col, tile.row, false)) {
        audio.place();
        state.selectedBuild = null;
        state.ghost = null;
      } else {
        audio.warn();
        announce(state.lastError);
      }
      return;
    }
    // Select a settler (nearest within a tile) or a building.
    let nearest = null; let nearestD = 40;
    for (const c of state.colonists) {
      const d = Math.hypot(c.x - click.x, c.y - click.y);
      if (d < nearestD) { nearestD = d; nearest = c; }
    }
    if (nearest) {
      state.selectedColonist = nearest.id;
      announce(`${nearest.name}, ${nearest.job}.`);
      return;
    }
    const b = world.buildingAt(tile.col, tile.row);
    if (b) {
      state.selectedColonist = null;
      announce(b.type === 'hall' ? 'Town Hall — the stockpile.' : `${BUILDINGS[b.type].name}${b.built < 1 ? ' — under construction.' : '.'}`);
      return;
    }
    state.selectedColonist = null;
  }

  function handleHover(click) { /* Ghost preview follows the last click position; pointermove updates it. */ }

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (1280 / rect.width);
    const y = (event.clientY - rect.top) * (720 / rect.height);
    const state = world.state;
    if (screen !== SCREEN_PLAY || !state.selectedBuild) { state.ghost = null; return; }
    const tile = tileAt(x, y);
    if (!tile) { state.ghost = null; return; }
    state.ghost = { col: tile.col, row: tile.row, valid: world.canBuild(state.selectedBuild, tile.col, tile.row) };
  });

  function handleActions() {
    const actions = input.takeActions();
    const buildKey = input.takeBuildKey();
    if (buildKey) {
      const index = Number(buildKey.replace('Digit', '')) - 1;
      if (screen === SCREEN_PLAY && index >= 0 && index < BUILD_ORDER.length) {
        world.state.selectedBuild = BUILD_ORDER[index];
        world.state.ghost = null;
      }
    }
    if (actions & ACTION_CANCEL) {
      world.state.selectedBuild = null;
      world.state.ghost = null;
      world.state.selectedColonist = null;
    }
    if (actions & ACTION_MUTE) {
      audio.setMuted(!audio.isMuted());
      world.state.muted = audio.isMuted();
    }
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) startGame();
    const speedPresses = input.takeSpeedPresses();
    if (speedPresses > 0 && screen === SCREEN_PLAY) {
      for (let i = 0; i < speedPresses; i += 1) world.state.speed = world.state.speed >= 3 ? 1 : world.state.speed + 1;
      world.state.paused = false;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      world.state.paused = !world.state.paused;
      announce(world.state.paused ? 'Paused.' : 'Playing.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      world.state.paused = false;
      announce('Playing.');
    }
    handleClick(input.takeClick());
    handleHover();
  }

  function step() {
    if (screen === SCREEN_TITLE) { world.step(STEP, true); return; }
    const scaled = STEP * world.state.speed;
    const events = world.step(scaled, false);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_DAY) { audio.dawn(); announce(`Day ${world.state.day} dawns.`); }
    else if (events & EVENT_LEAVE) audio.warn();
    else if (events & EVENT_HARVEST) audio.harvest();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) { world.state.paused = true; announce('Paused.'); }
  });

  // Read-only handle for automated playtests (not used by the game itself).
  window.__gameState = world.state;

  announce('Emberfall Colony. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
