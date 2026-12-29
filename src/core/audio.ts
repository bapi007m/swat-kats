import { clamp } from "./engine";
/** Every sound and all music is synthesised here; there are no audio files. */
export class Sound {
  ac?: AudioContext; master!: GainNode; sfx!: GainNode; mus!: GainNode; noise!: AudioBuffer; muted = false;
  private eng?: { o: OscillatorNode; o2: OscillatorNode; f: BiquadFilterNode; g: GainNode }; private next = 0; private step = 0; private theme = ""; private last: Record<string, number> = {};
  unlock() {
    if (this.ac) { void this.ac.resume(); return; }
    const a = this.ac = new AudioContext(), c = a.createDynamicsCompressor();
    this.master = a.createGain(); this.master.gain.value = this.muted ? 0 : 0.7; this.master.connect(c).connect(a.destination);
    this.sfx = a.createGain(); this.sfx.gain.value = 0.55; this.sfx.connect(this.master);
    this.mus = a.createGain(); this.mus.gain.value = 0.26; this.mus.connect(this.master);
    this.noise = a.createBuffer(1, a.sampleRate * 2, a.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const o = a.createOscillator(), o2 = a.createOscillator(), n = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    o.type = "sawtooth"; o2.type = "triangle"; n.buffer = this.noise; n.loop = true; f.type = "lowpass"; g.gain.value = 0;
    const og = a.createGain(); og.gain.value = 0.18; o.connect(og); o2.connect(og); og.connect(f); n.connect(f); f.connect(g).connect(this.sfx); o.start(); o2.start(); n.start(); this.eng = { o, o2, f, g };
    setInterval(() => this.sequence(), 60);
  }
  toggle() { this.muted = !this.muted; if (this.ac) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.7, this.ac.currentTime, 0.03); return this.muted; }
  engine(level: number) {
    if (!this.ac || !this.eng) return; const t = this.ac.currentTime, e = this.eng;
    e.g.gain.setTargetAtTime(level <= 0 ? 0 : 0.09 + level * 0.13, t, 0.12); e.f.frequency.setTargetAtTime(240 + level * 1100, t, 0.12); e.o.frequency.setTargetAtTime(48 + level * 42, t, 0.12); e.o2.frequency.setTargetAtTime(97 + level * 85, t, 0.12);
  }
  private tone(type: OscillatorType, f0: number, f1: number, d: number, v: number, at = 0, out: AudioNode = this.sfx) {
    const a = this.ac!, t = at || a.currentTime, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.02);
  }
  private hiss(type: BiquadFilterType, f0: number, f1: number, d: number, v: number, at = 0, out: AudioNode = this.sfx) {
    const a = this.ac!, t = at || a.currentTime, n = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); n.buffer = this.noise; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); n.connect(f).connect(g).connect(out); n.start(t, Math.random()); n.stop(t + d + 0.02);
  }
  play(k: string, vol = 1) {
    if (!this.ac || this.muted) return; const now = this.ac.currentTime; if (now - (this.last[k] ?? 0) < 0.035) return; this.last[k] = now; const v = clamp(vol, 0, 1); if (v < 0.02) return;
    switch (k) {
      case "gun": this.tone("square", 900, 160, 0.09, 0.14 * v); this.hiss("highpass", 3000, 900, 0.05, 0.14 * v); break;
      case "scatter": this.tone("sawtooth", 320, 50, 0.22, 0.35 * v); this.hiss("lowpass", 4000, 300, 0.25, 0.5 * v); break;
      case "enemy": this.tone("sawtooth", 420, 110, 0.14, 0.1 * v); break;
      case "missile": this.hiss("bandpass", 500, 2600, 0.7, 0.55 * v); this.tone("sawtooth", 130, 380, 0.5, 0.12 * v); break;
      case "boom": this.hiss("lowpass", 1500, 50, 1, 1 * v); this.tone("sine", 120, 28, 0.7, 0.8 * v); break;
      case "bigboom": this.hiss("lowpass", 2400, 40, 2.4, 1.2 * v); this.tone("sine", 90, 22, 2, 1 * v); this.hiss("lowpass", 900, 60, 1.6, 0.8 * v, now + 0.25); break;
      case "hit": this.tone("triangle", 1500, 600, 0.05, 0.12 * v); break;
      case "hurt": this.hiss("lowpass", 900, 100, 0.3, 0.7 * v); this.tone("square", 180, 60, 0.25, 0.22 * v); break;
      case "lock": this.tone("square", 1500, 1500, 0.06, 0.07 * v); this.tone("square", 2000, 2000, 0.07, 0.07 * v, now + 0.08); break;
      case "warn": this.tone("square", 760, 760, 0.09, 0.09 * v); break;
      case "pulse": this.tone("sine", 60, 900, 0.5, 0.5 * v); this.hiss("bandpass", 200, 5000, 0.8, 0.6 * v); this.tone("sawtooth", 1200, 60, 1, 0.2 * v, now + 0.3); break;
      case "dash": this.hiss("bandpass", 700, 3200, 0.25, 0.4 * v); break;
      case "pick": this.tone("sine", 660, 880, 0.12, 0.25 * v); this.tone("sine", 990, 1320, 0.18, 0.2 * v, now + 0.09); break;
      case "ui": this.tone("triangle", 520, 780, 0.07, 0.16 * v); break;
      case "radio": this.hiss("bandpass", 1800, 1500, 0.09, 0.2 * v); this.tone("square", 1100, 1100, 0.04, 0.05 * v, now + 0.09); break;
      case "thunder": this.hiss("lowpass", 420, 45, 3, 0.9 * v, now + 0.35); break;
      case "slam": this.tone("sine", 100, 26, 0.6, 1 * v); this.hiss("lowpass", 700, 60, 0.5, 0.8 * v); break;
      case "win": [440, 554, 659, 880].forEach((f, i) => this.tone("sawtooth", f, f, 0.6, 0.12 * v, now + i * 0.13)); break;
      case "lose": [330, 277, 220, 165].forEach((f, i) => this.tone("sawtooth", f, f * 0.97, 0.7, 0.12 * v, now + i * 0.2)); break;
    }
  }
  music(t: "" | "menu" | "sky" | "ground" | "boss") { if (this.theme !== t) { this.theme = t; this.step = 0; } }
  private sequence() {
    const a = this.ac!; if (!this.theme || a.state !== "running") { this.next = 0; return; }
    if (this.next < a.currentTime) this.next = a.currentTime + 0.05;
    const T = { menu: { bpm: 92, r: [38, 34, 41, 36] }, sky: { bpm: 144, r: [40, 40, 36, 38] }, ground: { bpm: 122, r: [37, 37, 40, 35] }, boss: { bpm: 160, r: [36, 37, 36, 32] } }[this.theme]!;
    const hz = (n: number) => 440 * 2 ** ((n - 69) / 12), calm = this.theme === "menu";
    while (this.next < a.currentTime + 0.2) {
      const s = this.step++, t = this.next, b = s % 16, bar = Math.floor(s / 16), root = T.r[Math.floor(bar / 2) % 4]!, out = this.mus; this.next += 60 / T.bpm / 4;
      const minor = [0, 7, 12, 15, 19, 24, 19, 15], n = root + 24 + minor[(s * (calm ? 1 : 3) + bar) % 8]!;
      if (!calm || b % 2 === 0) this.tone(calm ? "triangle" : "sawtooth", hz(n), hz(n), 0.16, bar % 4 === 3 ? 0.13 : 0.085, t, out);
      if (calm ? b % 8 === 0 : [0, 3, 6, 8, 11, 14].includes(b)) this.tone("sawtooth", hz(root), hz(root), calm ? 0.9 : 0.17, 0.3, t, out);
      if (b === 0) for (const d of [0, 7, 15]) this.tone("triangle", hz(root + 24 + d), hz(root + 24 + d), 1.6, 0.1, t, out);
      if (calm) continue;
      if (b % 4 === 0 || (this.theme === "boss" && b % 4 === 2)) this.tone("sine", 150, 38, 0.17, 0.85, t, out);
      if (b === 4 || b === 12) { this.hiss("bandpass", 1900, 900, 0.16, 0.7, t, out); }
      if (b % 2 === 0) this.hiss("highpass", 8000, 7000, 0.04, 0.2, t, out);
      if (bar % 8 >= 4 && [0, 6, 10].includes(b)) { const m = root + 36 + [12, 10, 7, 3][(bar + b) % 4]!; this.tone("square", hz(m), hz(m), 0.42, 0.075, t, out); }
    }
  }
}
