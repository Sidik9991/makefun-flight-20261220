// Keyboard and mouse: WASD/arrows fly, Q/E choose which wing tank the
// engine drinks from, hold Z/C to dump the left/right tank, V crossfeed,
// Shift/Ctrl throttle, mouse steers gently when held.
export function makeInput(canvas) {
  const keys = new Set();
  const input = {
    roll: 0, pitch: 0, yaw: 0, throttleDelta: 0, throttleSet: null,
    brake: false, feedSet: null, dumpL: false, dumpR: false,
    pressed: new Set(), mouseX: 0, mouseY: 0, mouseHeld: false,
  };
  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ',
      'pageup', 'pagedown'].includes(k)) e.preventDefault();
    if (!e.repeat) input.pressed.add(k);
    keys.add(k);
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  canvas.addEventListener('pointerdown', (e) => { input.mouseHeld = true; move(e); });
  addEventListener('pointerup', () => { input.mouseHeld = false; });
  addEventListener('pointermove', move);
  function move(e) {
    const r = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - r.left) / r.width) * 2 - 1;
    input.mouseY = ((e.clientY - r.top) / r.height) * 2 - 1;
  }
  input.poll = () => {
    const left = keys.has('a') || keys.has('arrowleft');
    const right = keys.has('d') || keys.has('arrowright');
    const up = keys.has('w') || keys.has('arrowup');
    const down = keys.has('s') || keys.has('arrowdown');
    input.roll = (right ? 1 : 0) - (left ? 1 : 0);
    input.pitch = (up ? 1 : 0) - (down ? 1 : 0);
    input.yaw = (keys.has('.') ? 1 : 0) - (keys.has(',') ? 1 : 0);
    if (input.mouseHeld) {
      input.roll += input.mouseX * 0.9;
      input.pitch += -input.mouseY * 0.8;
    }
    input.roll = Math.max(-1, Math.min(1, input.roll));
    input.pitch = Math.max(-1, Math.min(1, input.pitch));
    input.throttleDelta = (keys.has('shift') ? 1 : 0) - (keys.has('control') ? 1 : 0);
    input.throttleSet = null;
    for (let i = 0; i <= 9; i++) if (keys.has(String(i))) input.throttleSet = i / 9;
    input.brake = keys.has('b') || keys.has(' ');
    input.feedSet = keys.has('q') ? 'L' : keys.has('e') ? 'R' : null;
    input.dumpL = keys.has('z');
    input.dumpR = keys.has('c');
    return input;
  };
  input.take = (key) => {
    if (input.pressed.has(key)) { input.pressed.delete(key); return true; }
    return false;
  };
  input.clearPressed = () => input.pressed.clear();
  return input;
}
