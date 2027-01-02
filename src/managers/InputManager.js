export class InputManager {
  constructor() {
    this.steer = 0;
    this.throttle = 0;
    this.brake = false;
    this.handbrake = false;
    this.boost = false;
    this.keys = {
      left: false,
      right: false,
      up: false,
      down: false,
      space: false,
      shift: false,
      w: false,
      a: false,
      s: false,
      d: false
    };
    this.touchState = {
      left: false,
      right: false,
      drift: false,
      boost: false,
      throttle: false
    };
    this.driftDialActive = false;
    this.boundListeners = null;
  }

  registerKeyboardEvents(keyboard) {
    if (!keyboard || !keyboard.on) return;

    const handleDown = (event) => {
      if (!event || !event.key) return;
      const key = event.key.toLowerCase();
      if (key === 'arrowleft') this.keys.left = true;
      if (key === 'arrowright') this.keys.right = true;
      if (key === 'arrowup') this.keys.up = true;
      if (key === 'arrowdown') this.keys.down = true;
      if (key === 'a') this.keys.a = true;
      if (key === 'd') this.keys.d = true;
      if (key === 'w') this.keys.w = true;
      if (key === 's') this.keys.s = true;
      if (key === ' ') this.keys.space = true;
      if (key === 'shift') this.keys.shift = true;
    };

    const handleUp = (event) => {
      if (!event || !event.key) return;
      const key = event.key.toLowerCase();
      if (key === 'arrowleft') this.keys.left = false;
      if (key === 'arrowright') this.keys.right = false;
      if (key === 'arrowup') this.keys.up = false;
      if (key === 'arrowdown') this.keys.down = false;
      if (key === 'a') this.keys.a = false;
      if (key === 'd') this.keys.d = false;
      if (key === 'w') this.keys.w = false;
      if (key === 's') this.keys.s = false;
      if (key === ' ') this.keys.space = false;
      if (key === 'shift') this.keys.shift = false;
    };

    // Phaser keyboard plugin emits 'keydown' and 'keyup'
    keyboard.on('keydown', handleDown);
    keyboard.on('keyup', handleUp);

    this.boundListeners = { keyboard, handleDown, handleUp };
  }

  destroy() {
    if (this.boundListeners && this.boundListeners.keyboard && this.boundListeners.keyboard.off) {
      const { keyboard, handleDown, handleUp } = this.boundListeners;
      keyboard.off('keydown', handleDown);
      keyboard.off('keyup', handleUp);
    }
    this.boundListeners = null;
  }

  registerDriftDial(event) {
    if (event.type === 'pointerdown') {
      this.driftDialActive = true;
    } else if (event.type === 'pointerup') {
      this.driftDialActive = false;
    }
    if (this.driftDialActive && typeof event.x === 'number') {
      const dialValue = (event.x / window.innerWidth) * 2 - 1;
      this.steer = Math.max(-1, Math.min(1, dialValue));
    }
  }

  update() {
    const left = this.keys.a || this.keys.left || this.touchState.left;
    const right = this.keys.d || this.keys.right || this.touchState.right;

    if (left && !right) this.steer = -1;
    else if (right && !left) this.steer = 1;
    else if (!this.driftDialActive) this.steer = 0;

    const up = this.keys.w || this.keys.up || this.touchState.throttle;
    const down = this.keys.s || this.keys.down;

    this.throttle = up ? 1 : down ? -1 : 0;
    this.brake = down;
    this.handbrake = this.keys.space || this.touchState.drift;
    this.boost = this.keys.shift || this.touchState.boost;
  }

  getInputs() {
    return {
      steer: this.steer,
      throttle: this.throttle,
      brake: this.brake,
      handbrake: this.handbrake,
      boost: this.boost
    };
  }
}
