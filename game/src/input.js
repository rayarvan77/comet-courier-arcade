// Comet Courier — keyboard and mouse input.
// One job: turn keys and the pointer into one thrust direction, a dash
// request, and "any key was pressed" edges for the menus. Nothing here
// knows what the game does with those signals.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set(); // keydown edges, consumed once each
    this.mouse = { x: 0, y: 0, down: false, inside: false };
    this.dashQueued = false;
    this.anyQueued = false;
    this.startQueued = false; // Space / Enter / click: the "start the game" edge
    this._onKeyDown = (e) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        this.keys.add(code);
        this.pressed.add(code);
        this.anyQueued = true;
        if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
          this.dashQueued = true;
        }
        if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter') {
          this.startQueued = true;
        }
      }
    };
    this._onKeyUp = (e) => this.keys.delete(e.code);
    this._onBlur = () => {
      this.keys.clear();
      this.pressed.clear();
      this.mouse.down = false;
    };
    this._onMouseMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.canvas.width / Math.max(1, rect.width);
      const scaleY = this.canvas.height / Math.max(1, rect.height);
      this.mouse.x = (e.clientX - rect.left) * scaleX;
      this.mouse.y = (e.clientY - rect.top) * scaleY;
      this.mouse.inside = true;
    };
    this._onMouseDown = (e) => {
      this._onMouseMove(e);
      this.mouse.down = true;
      this.anyQueued = true;
      this.startQueued = true;
    };
    this._onMouseUp = () => {
      this.mouse.down = false;
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    this.canvas.addEventListener('mousemove', this._onMouseMove);
    this.canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
  }

  held(code) {
    return this.keys.has(code);
  }

  // Thrust direction, unit length or zero. Arrow keys / WASD win; holding
  // the mouse steers toward the cursor instead.
  thrustVector(droneX, droneY) {
    let x = 0;
    let y = 0;
    if (this.held('ArrowLeft') || this.held('KeyA')) x -= 1;
    if (this.held('ArrowRight') || this.held('KeyD')) x += 1;
    if (this.held('ArrowUp') || this.held('KeyW')) y -= 1;
    if (this.held('ArrowDown') || this.held('KeyS')) y += 1;
    if (x !== 0 || y !== 0) {
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    }
    if (this.mouse.down && this.mouse.inside) {
      const dx = this.mouse.x - droneX;
      const dy = this.mouse.y - droneY;
      const len = Math.hypot(dx, dy);
      if (len > 12) return { x: dx / len, y: dy / len };
    }
    return { x: 0, y: 0 };
  }

  // One keydown edge: true once per press, however briefly the key was
  // held, so a quick tap of P or M is never missed between frames.
  consumePressed(code) {
    const had = this.pressed.has(code);
    this.pressed.delete(code);
    return had;
  }

  consumeDash() {
    const queued = this.dashQueued;
    this.dashQueued = false;
    return queued;
  }

  // The start edge: Space, Enter or a click. Mute (M) and pause (P) must
  // not start the game by accident, so they set anyQueued but not this.
  consumeStart() {
    const queued = this.startQueued;
    this.startQueued = false;
    return queued;
  }

  consumeAny() {
    const queued = this.anyQueued;
    this.anyQueued = false;
    return queued;
  }

  // Synthetic presses for the scripted screenshot poses and the headless
  // play-test: pretend a key went down this frame.
  press(code) {
    this.keys.add(code);
    this.pressed.add(code);
    this.anyQueued = true;
    if (code === 'Space') {
      this.dashQueued = true;
      this.startQueued = true;
    }
  }

  release(code) {
    this.keys.delete(code);
    this.pressed.delete(code);
  }
}
