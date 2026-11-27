// Keyboard and pointer input for a runner: held keys give a slide, one-shot presses
// (jump, dash, start, pause, mute) are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice. A mouse click
// jumps (or starts the game on a menu screen), so the game plays with mouse alone too.

export const ACTION_JUMP = 1;
export const ACTION_DASH = 2;
export const ACTION_CONFIRM = 4;
export const ACTION_PAUSE = 8;
export const ACTION_MUTE = 16;

const JUMP = new Set(['Space', 'ArrowUp', 'KeyW']);
const DASH = new Set(['ShiftLeft', 'ShiftRight', 'KeyX']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const SLIDE = new Set(['ArrowDown', 'KeyS']);

export function createInput(target) {
  let sliding = false;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (JUMP.has(event.code)) {
      if (!event.repeat) actions |= ACTION_JUMP;
    } else if (DASH.has(event.code)) {
      if (!event.repeat) actions |= ACTION_DASH;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (SLIDE.has(event.code)) {
      sliding = true;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (SLIDE.has(event.code)) sliding = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    sliding = false;
  });
  target.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    actions |= ACTION_JUMP | ACTION_CONFIRM;
  });

  return {
    /** True while the slide key is held down. */
    isSliding() {
      return sliding;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
