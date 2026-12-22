// Keyboard and mouse: arrows/WASD drive, Shift drifts, Space or click
// fires the item, mouse position steers when it is moving.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouseX = null;
    this.mouseSteerUntil = 0;
    this.itemPressed = false;
    this.restartPressed = false;
    this.anyPressed = false;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) {
        this.anyPressed = true;
        if (e.code === 'Space' || e.code === 'KeyE') this.itemPressed = true;
        if (e.code === 'KeyR' || e.code === 'Enter') this.restartPressed = true;
      }
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouseSteerUntil = performance.now() + 1400;
    });
    canvas.addEventListener('mousedown', () => {
      this.anyPressed = true;
      this.itemPressed = true;
      this.restartPressed = true;
    });
  }

  get up() { return this.keys.has('ArrowUp') || this.keys.has('KeyW'); }
  get down() { return this.keys.has('ArrowDown') || this.keys.has('KeyS'); }
  get drift() { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('KeyJ'); }

  steer() {
    let s = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) s -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) s += 1;
    if (s === 0 && this.mouseX !== null && performance.now() < this.mouseSteerUntil) {
      s = Math.max(-1, Math.min(1, this.mouseX * 1.5));
      if (Math.abs(s) < 0.14) s = 0;
    }
    return s;
  }

  consume() {
    const out = { item: this.itemPressed, restart: this.restartPressed, any: this.anyPressed };
    this.itemPressed = false;
    this.restartPressed = false;
    this.anyPressed = false;
    return out;
  }
}
