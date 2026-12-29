import type { Sound } from "./core/audio";

export type Theme = "" | "home" | "dread" | "love" | "ride" | "sky" | "marsh" | "deep" | "boss" | "wonder";
/** All the music, played live from small patterns. Notes are semitones above the root. */
const T: Record<Exclude<Theme, "">, { bpm: number; roots: number[]; scale: number[]; lead: (number | null)[]; drums: 0 | 1 | 2; pad: OscillatorType; soft: boolean }> = {
  home: { bpm: 84, roots: [45, 50, 47, 52], scale: [0, 4, 7, 9], lead: [9, null, 7, null, 4, null, null, 2, null, null, 4, null, 7, null, null, null], drums: 0, pad: "triangle", soft: true },
  dread: { bpm: 52, roots: [33, 32, 33, 30], scale: [0, 1, 7, 13], lead: [null, null, null, null, null, null, 13, null, null, null, null, null, 12, null, null, null], drums: 0, pad: "sawtooth", soft: true },
  love: { bpm: 72, roots: [48, 45, 41, 43], scale: [0, 4, 7, 11], lead: [16, null, null, 14, 11, null, null, null, 12, null, 11, null, 7, null, null, null], drums: 0, pad: "sine", soft: true },
  ride: { bpm: 136, roots: [40, 43, 45, 38], scale: [0, 3, 7, 10], lead: [12, null, 10, 12, null, 15, null, 10, null, 7, null, 10, 12, null, null, null], drums: 2, pad: "sawtooth", soft: false },
  sky: { bpm: 128, roots: [38, 41, 36, 43], scale: [0, 7, 12, 14], lead: [14, null, null, 12, null, null, 7, null, 9, null, null, null, 12, null, null, null], drums: 2, pad: "sawtooth", soft: false },
  marsh: { bpm: 108, roots: [42, 42, 40, 45], scale: [0, 5, 7, 10], lead: [null, 10, null, 7, null, 5, null, null, null, 7, null, 12, null, null, 10, null], drums: 1, pad: "triangle", soft: false },
  deep: { bpm: 100, roots: [34, 37, 34, 32], scale: [0, 3, 7, 8], lead: [null, null, 8, null, null, 7, null, null, null, null, 3, null, null, null, null, null], drums: 1, pad: "sawtooth", soft: false },
  boss: { bpm: 152, roots: [36, 39, 35, 41], scale: [0, 1, 7, 8], lead: [13, null, 12, null, 8, null, 7, 8, null, null, 12, null, 13, null, null, null], drums: 2, pad: "sawtooth", soft: false },
  wonder: { bpm: 96, roots: [43, 47, 48, 40], scale: [0, 4, 7, 14], lead: [14, null, 11, null, 7, null, 9, null, 11, null, null, null, 4, null, null, null], drums: 1, pad: "triangle", soft: true },
};
export class Score {
  private theme: Theme = ""; private step = 0; private next = 0;
  constructor(private s: Sound) { setInterval(() => this.run(), 60); }
  play(t: Theme) { if (t !== this.theme) { this.theme = t; this.step = 0; } }
  private note(type: OscillatorType, n: number, t: number, d: number, v: number, cut = 2400, attack = 0.01) {
    const a = this.s.ac!, o = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain(); o.type = type; o.frequency.value = 440 * 2 ** ((n - 69) / 12); f.type = "lowpass"; f.frequency.value = cut;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(0.0008, t + d); o.connect(f).connect(g).connect(this.s.mus); o.start(t); o.stop(t + d + 0.05);
  }
  private hit(t: number, d: number, v: number, freq: number, type: BiquadFilterType) { const a = this.s.ac!, n = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); n.buffer = this.s.noise; f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); n.connect(f).connect(g).connect(this.s.mus); n.start(t, Math.random()); n.stop(t + d); }
  private run() {
    const a = this.s.ac; if (!a || !this.theme || a.state !== "running") { this.next = 0; return; } if (this.next < a.currentTime) this.next = a.currentTime + 0.05;
    while (this.next < a.currentTime + 0.22) {
      const m = T[this.theme], t = this.next, s = this.step++, b = s % 16, bar = Math.floor(s / 16), root = m.roots[Math.floor(bar / 2) % 4]!, beat = 60 / m.bpm; this.next += beat / 4;
      if (b === 0) for (const d of m.scale.slice(0, 3)) this.note(m.pad, root + 12 + d, t, beat * 4.4, m.soft ? 0.13 : 0.07, m.soft ? 900 : 1300, beat * 0.7);
      if (m.soft ? b % 8 === 0 : [0, 3, 6, 10, 13].includes(b)) this.note("sawtooth", root, t, m.soft ? beat * 2 : beat * 0.55, m.soft ? 0.2 : 0.3, 420);
      const l = m.lead[(b + (bar % 4 === 3 ? 4 : 0)) % 16]; if (l != null && bar % 8 !== 7) this.note(m.soft ? "sine" : "square", root + 24 + l, t, m.soft ? beat * 2.2 : beat * 0.8, m.soft ? 0.16 : 0.06, 2600, 0.015);
      if (!m.soft && b % 2 === 0) this.note("triangle", root + 24 + m.scale[(s / 2 + bar) % 4]!, t, 0.14, 0.12, 3000);
      if (m.drums) { if (b % 8 === 0 || (m.drums > 1 && b % 4 === 0)) { this.note("sine", 34, t, 0.18, 0.8, 200, 0.004); } if (b === 4 || b === 12) this.hit(t, 0.15, 0.45, 1800, "bandpass"); if (b % (m.drums > 1 ? 2 : 4) === 2 || m.drums > 1) this.hit(t, 0.035, 0.12, 8000, "highpass"); }
      if (this.theme === "dread" && b === 0) { this.note("sine", 26, t, 0.5, 0.7, 160); this.note("sine", 26, t + 0.32, 0.4, 0.5, 160); } // a slow heartbeat
    }
  }
}
