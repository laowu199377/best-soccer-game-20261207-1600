// Keyboard and pointer input. Held keys steer; one-shot presses (pass, switch, start,
// pause) are queued as bit flags and taken once by the loop, so a press between two
// frames is never lost and never counted twice. Shooting is a hold-and-release: the
// world charges while SPACE is held and fires on release.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const PASS = new Set(['KeyJ', 'KeyX']);
const SHOOT = new Set(['Space']);
const SWITCH = new Set(['KeyK', 'KeyC']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  const held = new Set();
  let actions = 0;
  let passQueued = false;
  let switchQueued = false;
  let shootReleased = false;

  function code(event) {
    return event.code;
  }

  window.addEventListener('keydown', (event) => {
    const c = code(event);
    if (UP.has(c) || DOWN.has(c) || LEFT.has(c) || RIGHT.has(c) || SPRINT.has(c)) {
      held.add(c);
    } else if (PASS.has(c)) {
      if (!event.repeat) passQueued = true;
    } else if (SHOOT.has(c)) {
      if (!event.repeat) held.add(c);
    } else if (SWITCH.has(c)) {
      if (!event.repeat) switchQueued = true;
    } else if (CONFIRM.has(c)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(c)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    const c = code(event);
    held.delete(c);
    if (SHOOT.has(c)) shootReleased = true;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.clear();
  });
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The steering and action state for this frame. */
    read() {
      let mx = 0; let my = 0;
      for (const c of held) {
        if (LEFT.has(c)) mx -= 1;
        if (RIGHT.has(c)) mx += 1;
        if (UP.has(c)) my -= 1;
        if (DOWN.has(c)) my += 1;
      }
      const sprint = [...held].some((c) => SPRINT.has(c));
      const shootHeld = [...held].some((c) => SHOOT.has(c));
      const out = {
        moveX: mx, moveY: my, sprint,
        pass: passQueued, shootHeld,
        shootReleased, switchPlayer: switchQueued,
      };
      passQueued = false;
      switchQueued = false;
      shootReleased = false;
      return out;
    },
    /** The one-shot menu presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
