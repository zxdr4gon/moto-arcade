/**
 * Synthesised audio (no asset files): RPM-pitched engine, tire squeal while drifting,
 * gravel/wind noise. Must be created from a user gesture (the PLAY click).
 */
export class AudioManager {
  constructor() { this.ctx = null; this.muted = false; this.kind = 'bike'; }
  init() {
    if (this.ctx) return;
    try {
      const c = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
      this.master = c.createGain(); this.master.gain.value = 0.5; this.master.connect(c.destination);
      this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 900;
      this.eg = c.createGain(); this.eg.gain.value = 0;
      this.lp.connect(this.eg); this.eg.connect(this.master);
      this.o1 = c.createOscillator(); this.o2 = c.createOscillator();
      this.o1.connect(this.lp); this.o2.connect(this.lp); this.o1.start(); this.o2.start();
      const buf = c.createBuffer(1, c.sampleRate, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const noise = (type, freq, q) => {
        const s = c.createBufferSource(); s.buffer = buf; s.loop = true;
        const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
        const g = c.createGain(); g.gain.value = 0;
        s.connect(f); f.connect(g); g.connect(this.master); s.start();
        return g;
      };
      this.squeal = noise('bandpass', 1800, 6);
      this.wind = noise('lowpass', 500, 0.5);
      this.setKind(this.kind);
    } catch (e) { this.ctx = null; }
  }
  setKind(k) {
    this.kind = k;
    if (!this.ctx) return;
    const t = { bike: ['sawtooth', 'square', 55], car: ['sawtooth', 'triangle', 38], hover: ['sine', 'sine', 90] }[k] || ['sawtooth', 'square', 55];
    this.o1.type = t[0]; this.o2.type = t[1]; this.base = t[2];
  }
  toggleMute() { this.muted = !this.muted; }
  update({ ratio, thr, drifting, road, active }) {
    if (!this.ctx) return;
    const T = this.ctx.currentTime, pitch = 0.75 + ratio * 1.45; // spec 6.3: 0.75 + speed/max * 1.45
    this.o1.frequency.setTargetAtTime(this.base * pitch, T, 0.05);
    this.o2.frequency.setTargetAtTime(this.base * pitch * (this.kind === 'hover' ? 1.5 : 2.01), T, 0.05);
    this.lp.frequency.setTargetAtTime(500 + ratio * 1800 + (thr ? 600 : 0), T, 0.1);
    const on = active && !this.muted;
    this.eg.gain.setTargetAtTime(on ? 0.07 + (thr ? 0.04 : 0) : 0, T, 0.1);
    this.squeal.gain.setTargetAtTime(on && drifting ? 0.05 : 0, T, 0.05);
    this.wind.gain.setTargetAtTime(on ? ratio * (road ? 0.04 : 0.09) : 0, T, 0.1);
  }
}
