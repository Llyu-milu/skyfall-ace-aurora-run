// Fully synthesised WebAudio sound: engine hum, cannon, chimes, alarms.
// No audio files, no network. Starts only after a user gesture.

export class FlightAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.engineFilter = null;
    this.lastAlarm = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);

    // Twin detuned saws through a low-pass filter = jet engine bed.
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = "lowpass";
    this.engineFilter.frequency.value = 420;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = "sawtooth";
    this.engineOsc.frequency.value = 72;
    const sub = this.ctx.createOscillator();
    sub.type = "triangle";
    sub.frequency.value = 36;
    this.engineSub = sub;
    this.engineOsc.connect(this.engineFilter);
    sub.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    sub.start();
  }

  setEngine(throttle, speedKnots, running) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const level = running ? 0.028 + throttle * 0.055 : 0;
    this.engineGain.gain.setTargetAtTime(level, t, 0.12);
    const freq = 58 + throttle * 92 + speedKnots * 0.06;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.15);
    this.engineSub.frequency.setTargetAtTime(freq / 2, t, 0.15);
    this.engineFilter.frequency.setTargetAtTime(340 + throttle * 900, t, 0.2);
  }

  tone(freq, dur, type = "sine", gain = 0.12, slideTo = null, delay = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  noise(dur, gain = 0.16, filterFreq = 1200) {
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(filter); filter.connect(g); g.connect(this.master);
    src.start();
  }

  shoot() { this.tone(880, 0.09, "square", 0.045, 220); this.noise(0.06, 0.05, 2600); }
  ring(combo = 1) {
    const base = 660 + Math.min(combo, 8) * 55;
    this.tone(base, 0.16, "sine", 0.14);
    this.tone(base * 1.5, 0.22, "sine", 0.11, null, 0.07);
  }
  miss() { this.tone(240, 0.25, "triangle", 0.1, 150); }
  hit() { this.noise(0.28, 0.22, 700); this.tone(120, 0.3, "sawtooth", 0.1, 55); }
  explosion() { this.noise(0.7, 0.3, 500); this.tone(90, 0.7, "sine", 0.22, 34); }
  pickup() { this.tone(520, 0.12, "sine", 0.12); this.tone(780, 0.18, "sine", 0.12, null, 0.09); }
  uiClick() { this.tone(700, 0.07, "triangle", 0.08); }
  fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.34, "triangle", 0.13, null, i * 0.13));
  }
  alarm(nowSeconds) {
    if (nowSeconds - this.lastAlarm < 0.9) return;
    this.lastAlarm = nowSeconds;
    this.tone(980, 0.14, "square", 0.05);
    this.tone(980, 0.14, "square", 0.05, null, 0.2);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.9;
    return this.muted;
  }
}
