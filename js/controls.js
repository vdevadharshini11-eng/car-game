export class Controls {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.keys = new Set();
    this.touch = { left: false, right: false, gas: false, brake: false };
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onBlur = this._onBlur.bind(this);
  }

  attach() {
    window.addEventListener('keydown', this._onKeyDown, { passive: false });
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    this._bindTouchButtons();
  }

  detach() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
  }

  _bindTouchButtons() {
    const map = [
      ['touch-left', 'left'],
      ['touch-right', 'right'],
      ['touch-gas', 'gas'],
      ['touch-brake', 'brake']
    ];
    for (const [id, prop] of map) {
      const el = document.getElementById(id);
      if (!el) continue;
      const start = (e) => {
        e.preventDefault();
        this.touch[prop] = true;
        el.classList.add('pressed');
        if (this.callbacks.onUserInteract) this.callbacks.onUserInteract();
      };
      const end = (e) => {
        e.preventDefault();
        this.touch[prop] = false;
        el.classList.remove('pressed');
      };
      el.addEventListener('pointerdown', start);
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
      el.addEventListener('pointerleave', end);
    }
  }

  _onKeyDown(e) {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    if (this.callbacks.onUserInteract) this.callbacks.onUserInteract();

    if (!e.repeat) {
      if (code === 'KeyP' || code === 'Escape') {
        if (this.callbacks.onPause) this.callbacks.onPause();
      } else if (code === 'KeyC') {
        if (this.callbacks.onCamera) this.callbacks.onCamera();
      } else if (code === 'KeyM') {
        if (this.callbacks.onMute) this.callbacks.onMute();
      }
    }
    this.keys.add(code);
  }

  _onKeyUp(e) {
    this.keys.delete(e.code);
  }

  _onBlur() {
    this.keys.clear();
    this.touch.left = false;
    this.touch.right = false;
    this.touch.gas = false;
    this.touch.brake = false;
  }

  getState() {
    return {
      accelerate: this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touch.gas,
      brake: this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touch.brake,
      left: this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touch.left,
      right: this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touch.right,
      handbrake: this.keys.has('Space')
    };
  }
}
