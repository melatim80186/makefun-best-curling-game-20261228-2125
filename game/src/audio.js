// WebAudio sound bank: ice hiss, granite clack, sweep brush, soft crowd.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.iceGain = null;
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer; src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass"; filter.frequency.value = 2400; filter.Q.value = 0.6;
    this.iceGain = this.ctx.createGain(); this.iceGain.gain.value = 0;
    src.connect(filter).connect(this.iceGain).connect(this.ctx.destination);
    src.start();
  }

  setIceLevel(level, sweeping) {
    if (!this.ctx || !this.iceGain) return;
    const target = this.muted ? 0 : Math.min(0.16, level * (sweeping ? 1.9 : 1));
    this.iceGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  }

  clack(strength) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1900 + strength * 6, t);
    osc.frequency.exponentialRampToValueAtTime(720, t + 0.09);
    gain.gain.setValueAtTime(Math.min(0.5, 0.08 + strength / 380), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + 0.18);
  }

  cheer(big) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass"; filter.frequency.value = 900; filter.Q.value = 0.4;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(big ? 0.22 : 0.1, t + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t); src.stop(t + 1.7);
    for (const freq of [523, 659, 784]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle"; osc.frequency.value = freq;
      g.gain.setValueAtTime(0.05, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t); osc.stop(t + 0.95);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.setIceLevel(0, false);
    return this.muted;
  }
}
