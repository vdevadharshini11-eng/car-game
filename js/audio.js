export class AudioManager {
  constructor(initialEnabled = true) {
    this.enabled = initialEnabled;
    this.ctx = null;
    this.masterGain = null;
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.skidGain = null;
    this.skidFilter = null;
    this.sirenOsc = null;
    this.sirenGain = null;
    this.sirenPhase = 0;
    this.musicTimer = null;
    this.musicStep = 0;
    this.musicPlaying = false;
    this.engineActive = false;
    this.unlocked = false;
  }

  unlock() {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? 0.5 : 0;
      this.masterGain.connect(this.ctx.destination);

      this._setupEngineNodes();
      this._setupSkidNode();
      this._setupSirenNode();
      this.unlocked = true;
    } catch {
      // Audio unavailable
    }
  }

  _setupEngineNodes() {
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 320;
    this.engineFilter.Q.value = 3.5;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0001;

    this.engineOsc1 = this.ctx.createOscillator();
    this.engineOsc1.type = 'sawtooth';
    this.engineOsc1.frequency.value = 55;

    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'triangle';
    this.engineOsc2.frequency.value = 110;

    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.engineOsc1.start();
    this.engineOsc2.start();
  }

  _setupSkidNode() {
    const bufferSize = this.ctx.sampleRate * 1.5;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    this.skidFilter = this.ctx.createBiquadFilter();
    this.skidFilter.type = 'bandpass';
    this.skidFilter.frequency.value = 1400;
    this.skidFilter.Q.value = 5;

    this.skidGain = this.ctx.createGain();
    this.skidGain.gain.value = 0.0001;

    noise.connect(this.skidFilter);
    this.skidFilter.connect(this.skidGain);
    this.skidGain.connect(this.masterGain);
    noise.start();
  }

  _setupSirenNode() {
    this.sirenOsc = this.ctx.createOscillator();
    this.sirenOsc.type = 'sine';
    this.sirenOsc.frequency.value = 650;

    this.sirenGain = this.ctx.createGain();
    this.sirenGain.gain.value = 0.0001;

    this.sirenOsc.connect(this.sirenGain);
    this.sirenGain.connect(this.masterGain);
    this.sirenOsc.start();
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(enabled ? 0.5 : 0, this.ctx.currentTime, 0.05);
    }
    if (!enabled) {
      this.stopMusic();
    }
  }

  startEngine() {
    this.engineActive = true;
  }

  stopEngine() {
    this.engineActive = false;
    if (!this.ctx || !this.engineGain) return;
    const now = this.ctx.currentTime;
    this.engineGain.gain.setTargetAtTime(0.0001, now, 0.08);
    this.skidGain.gain.setTargetAtTime(0.0001, now, 0.08);
    this.sirenGain.gain.setTargetAtTime(0.0001, now, 0.08);
  }

  updateEngine(speedRatio, isBraking, isDrifting, accelerating, sirenIntensity = 0, dt = 0.016) {
    if (!this.ctx || !this.unlocked || !this.engineActive || !this.enabled) return;
    const now = this.ctx.currentTime;
    const clamped = Math.max(0, Math.min(1.2, speedRatio));
    // Simulate virtual gear pitch jumps
    const gearMod = ((clamped * 5) % 1) * 0.45 + 0.55;
    const baseFreq = 46 + clamped * 115 + gearMod * 42 + (accelerating ? 16 : 0);

    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.06);
    this.engineFilter.frequency.setTargetAtTime(280 + clamped * 1400 + (accelerating ? 350 : 0), now, 0.08);
    this.engineGain.gain.setTargetAtTime(0.05 + clamped * 0.11 + (accelerating ? 0.04 : 0), now, 0.07);

    const skidTarget = (isDrifting || (isBraking && clamped > 0.2)) ? Math.min(0.09, clamped * 0.09) : 0.0001;
    this.skidGain.gain.setTargetAtTime(skidTarget, now, 0.05);

    if (sirenIntensity > 0.01) {
      this.sirenPhase += dt * 4.5;
      const freq = 640 + Math.sin(this.sirenPhase) * 260;
      this.sirenOsc.frequency.setTargetAtTime(freq, now, 0.04);
      this.sirenGain.gain.setTargetAtTime(Math.min(0.075, sirenIntensity * 0.075), now, 0.08);
    } else {
      this.sirenGain.gain.setTargetAtTime(0.0001, now, 0.12);
    }
  }

  playCoin() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1480, now + 0.08);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  playCollision(strength = 0.7) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;

    // Low thud
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.24);
    g.gain.setValueAtTime(Math.min(0.45, 0.22 + strength * 0.22), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.27);

    // Metallic crunch noise burst
    const len = Math.floor(this.ctx.sampleRate * 0.18);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1100;
    const ng = this.ctx.createGain();
    ng.gain.value = 0.28 * Math.min(1, strength);
    src.connect(filter);
    filter.connect(ng);
    ng.connect(this.masterGain);
    src.start(now);
  }

  playJump() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.25);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  playBeep(high = false) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = high ? 920 : 480;
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (high ? 0.32 : 0.14));
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + (high ? 0.34 : 0.16));
  }

  playVictory(grand = false) {
    if (!this.ctx || !this.enabled) return;
    const notes = grand
      ? [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5]
      : [523.25, 659.25, 783.99, 1046.5];
    const now = this.ctx.currentTime;
    notes.forEach((freq, idx) => {
      const start = now + idx * (grand ? 0.11 : 0.09);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.16, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.44);
    });
  }

  playGameOver() {
    if (!this.ctx || !this.enabled) return;
    const notes = [392, 349.23, 311.13, 261.63];
    const now = this.ctx.currentTime;
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.14;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 700;
      gain.gain.setValueAtTime(0.12, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(f);
      f.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.38);
    });
  }

  startMusic(tempoBpm = 124) {
    if (!this.enabled || !this.ctx || this.musicPlaying) return;
    this.musicPlaying = true;
    const bassLine = [110, 110, 130.81, 110, 146.83, 130.81, 98, 123.47];
    const interval = (60 / tempoBpm) * 500; // eighth note Feel
    this.musicTimer = window.setInterval(() => {
      if (!this.enabled || !this.ctx || !this.musicPlaying || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const freq = bassLine[this.musicStep % bassLine.length];
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(620, now);
      filter.frequency.exponentialRampToValueAtTime(180, now + 0.18);
      gain.gain.setValueAtTime(0.048, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.23);

      // Subtle hi-hat tick on odd steps
      if (this.musicStep % 2 === 1) {
        const hi = this.ctx.createOscillator();
        const hg = this.ctx.createGain();
        hi.type = 'square';
        hi.frequency.value = 3200;
        hg.gain.setValueAtTime(0.009, now);
        hg.gain.exponentialRampToValueAtTime(0.0005, now + 0.03);
        hi.connect(hg);
        hg.connect(this.masterGain);
        hi.start(now);
        hi.stop(now + 0.035);
      }

      this.musicStep++;
    }, interval);
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
