// Keyboard and pointer input for Sunpatch Garden. Held keys move nothing here;
// instead one-shot presses are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice. The
// pointer's position is tracked every move, and clicks are queued the same way.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;

const TOOL_KEYS = new Set(['Digit1', 'Digit2', 'Digit3', 'Digit4']);
const SEED_KEYS = new Set(['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const END_DAY = new Set(['KeyN']);

export function createInput(target) {
  let actions = 0;
  let toolKey = -1;
  let seedKey = -1;
  const pointer = { x: -1, y: -1, inside: false };
  const clicks = [];

  window.addEventListener('keydown', (event) => {
    if (TOOL_KEYS.has(event.code)) {
      if (!event.repeat) toolKey = Number(event.code.slice(-1)) - 1;
    } else if (SEED_KEYS.has(event.code)) {
      if (!event.repeat) seedKey = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY'].indexOf(event.code);
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (END_DAY.has(event.code)) {
      if (!event.repeat) actions |= ACTION_END_DAY;
    } else return;
    event.preventDefault();
  });

  target.addEventListener('pointermove', (event) => {
    const rect = target.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
    pointer.inside = true;
  });
  target.addEventListener('pointerleave', () => {
    pointer.inside = false;
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    clicks.push({ x: event.clientX - rect.left, y: event.clientY - rect.top });
    event.preventDefault();
  });

  return {
    pointer,
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Tool key 0-3 pressed since the last call, or -1. */
    takeToolKey() {
      const taken = toolKey;
      toolKey = -1;
      return taken;
    },
    /** Seed key 0-5 pressed since the last call, or -1. */
    takeSeedKey() {
      const taken = seedKey;
      seedKey = -1;
      return taken;
    },
    /** Clicks since the last call, each {x, y} in canvas CSS pixels. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
