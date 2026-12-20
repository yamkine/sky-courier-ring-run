// Synthesised sound only: a puttering engine, ring chimes and warnings.
// Nothing is loaded; the AudioContext starts on the first user gesture.

export class CourierAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
  }

  unlock() {
    if (this.ctx || typeof AudioContext === "undefined") return;
    this.ctx = new AudioContext();
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = "sawtooth";
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter).connect(this.engineGain).connect(this.ctx.destination);
    this.engineOsc.start();
  }

  engine(throttle, speed) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(52 + throttle * 74 + speed * 0.22, t, 0.08);
    this.engineGain.gain.setTargetAtTime(this.muted ? 0 : 0.018 + throttle * 0.045, t, 0.1);
  }

  tone(freq, dur, type = "sine", gain = 0.08, when = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  ring() { this.tone(880, 0.22); this.tone(1318, 0.34, "sine", 0.07, 0.09); }
  warn() { this.tone(196, 0.18, "square", 0.035); }
  thud() { this.tone(64, 0.4, "triangle", 0.16); }
  fanfare() { [523, 659, 784, 1046].forEach((n, i) => this.tone(n, 0.42, "triangle", 0.09, i * 0.13)); }
}
