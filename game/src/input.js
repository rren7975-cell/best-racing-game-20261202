// Keyboard and mouse, read as one state. Arrows/WASD drive, Space fires nitro, Shift is the
// handbrake, P pauses, M mutes. The mouse clicks menus and can also steer: hold the button and
// the car steers toward the pointer while it accelerates.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_NITRO = 8;
export const ACTION_HANDBRAKE = 16;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let numberKey = 0;
  let letterKey = '';
  let pointer = { x: 0, y: 0, down: false };
  let clicked = null;

  function key(e) {
    return e.key.toLowerCase();
  }

  window.addEventListener('keydown', (e) => {
    const k = key(e);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k >= '1' && k <= '9') numberKey = Number.parseInt(k, 10);
    if (k.length === 1 && k >= 'a' && k <= 'z') letterKey = k;
    if (k === ' ' || k === 'enter') actions |= ACTION_CONFIRM;
    if (k === 'p' || k === 'escape') actions |= ACTION_PAUSE;
    if (k === 'm') actions |= ACTION_MUTE;
  });
  window.addEventListener('keyup', (e) => keys.delete(key(e)));
  window.addEventListener('blur', () => keys.clear());

  function updatePointer(e) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = e.clientX - rect.left;
    pointer.y = e.clientY - rect.top;
  }
  canvas.addEventListener('pointermove', updatePointer);
  canvas.addEventListener('pointerdown', (e) => {
    updatePointer(e);
    pointer.down = true;
    clicked = { x: pointer.x, y: pointer.y };
  });
  window.addEventListener('pointerup', () => {
    pointer.down = false;
  });

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  function takeClick() {
    const c = clicked;
    clicked = null;
    return c;
  }

  /** The last number key (1–9) pressed since the last read, or 0. */
  function takeNumber() {
    const n = numberKey;
    numberKey = 0;
    return n;
  }

  /** The last letter key (a–z) pressed since the last read, or ''. */
  function takeLetter() {
    const l = letterKey;
    letterKey = '';
    return l;
  }

  /** -1 left, 0, 1 right from keys; pointer steering overrides when the button is held. */
  function steer() {
    if (pointer.down) {
      const dx = pointer.x - window.innerWidth / 2;
      if (dx > 40) return 1;
      if (dx < -40) return -1;
      return 0;
    }
    const left = keys.has('arrowleft') || keys.has('a');
    const right = keys.has('arrowright') || keys.has('d');
    return (right ? 1 : 0) - (left ? 1 : 0);
  }

  function throttle() {
    if (pointer.down) return 1;
    const up = keys.has('arrowup') || keys.has('w');
    const down = keys.has('arrowdown') || keys.has('s');
    return (up ? 1 : 0) - (down ? 1 : 0);
  }

  function flags() {
    let f = 0;
    if (keys.has(' ')) f |= ACTION_NITRO;
    if (keys.has('shift')) f |= ACTION_HANDBRAKE;
    return f;
  }

  return { takeActions, takeClick, takeNumber, takeLetter, steer, throttle, flags, pointer: () => pointer };
}
