// Procedural WebAudio: engine hum, item chimes, spins and the finish fanfare.
// No audio files; the context starts on the first key press or click.
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    this.engineOsc.connect(filter).connect(this.engineGain).connect(this.ctx.destination);
    this.engineOsc.start();
  }

  engine(speedPct, boosting) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(58 + speedPct * 210 + (boosting ? 46 : 0), t, 0.06);
    this.engineGain.gain.setTargetAtTime(0.016 + speedPct * 0.03, t, 0.09);
  }

  tone(freq, dur, type = 'sine', gain = 0.12, delay = 0, slideTo = null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  pickup() { this.tone(880, 0.12, 'sine', 0.14); this.tone(1318, 0.18, 'sine', 0.14, 0.08); }
  boost() { this.tone(220, 0.5, 'sawtooth', 0.10, 0, 980); }
  orbLaunch() { this.tone(620, 0.35, 'triangle', 0.13, 0, 1560); }
  spin() { this.tone(720, 0.55, 'square', 0.08, 0, 140); }
  blocked() { this.tone(1046, 0.2, 'sine', 0.14); this.tone(1568, 0.28, 'sine', 0.12, 0.09); }
  count(final) { this.tone(final ? 1046 : 523, final ? 0.55 : 0.22, 'square', 0.11); }
  lap() { this.tone(784, 0.16, 'triangle', 0.13); this.tone(1046, 0.3, 'triangle', 0.13, 0.13); }
  fanfare() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.15, i * 0.16));
  }
}
