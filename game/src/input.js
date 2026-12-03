// Keyboard and pointer input. Clicks carry their canvas position; one-shot presses
// (start, pause, speed, mute, restart, build keys) are queued as bit flags and taken
// once by the loop, so a press between two frames is never lost or counted twice.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;
export const ACTION_SPEED = 16;
export const ACTION_CANCEL = 32;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP']);
const MUTE = new Set(['KeyM']);
const RESTART = new Set(['KeyR']);
const SPEED = new Set(['KeyF', 'Tab']);
const CANCEL = new Set(['Escape']);
const BUILD_KEYS = new Set(['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7']);

export function createInput(target) {
  let actions = 0;
  let buildKey = null;
  let click = null;
  let speedPresses = 0;

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (MUTE.has(event.code)) { if (!event.repeat) actions |= ACTION_MUTE; }
    else if (RESTART.has(event.code)) { if (!event.repeat) actions |= ACTION_RESTART; }
    else if (SPEED.has(event.code)) { if (!event.repeat) speedPresses += 1; }
    else if (CANCEL.has(event.code)) { if (!event.repeat) actions |= ACTION_CANCEL; }
    else if (BUILD_KEYS.has(event.code)) { if (!event.repeat) buildKey = event.code; }
    else return;
    event.preventDefault();
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    click = { x: (event.clientX - rect.left) * (1280 / rect.width), y: (event.clientY - rect.top) * (720 / rect.height) };
  });

  return {
    takeActions() { const taken = actions; actions = 0; return taken; },
    takeSpeedPresses() { const taken = speedPresses; speedPresses = 0; return taken; },
    takeBuildKey() { const taken = buildKey; buildKey = null; return taken; },
    takeClick() { const taken = click; click = null; return taken; },
  };
}
