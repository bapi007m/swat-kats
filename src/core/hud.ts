import { clamp } from "./engine";
type G = CanvasRenderingContext2D;
const F = `"Avenir Next Condensed","Bahnschrift","Arial Narrow",sans-serif`;
/** Speakers' names for the radio, filled in from the cast. */
export const NAMES: Record<string, string> = {};

export class Hud {
  hitT = 0; portraits: Record<string, string> = {}; onRadio = () => {}; private q: [string, string][] = []; private rt = 0; private pops: { a: string; b: string; t: number }[] = []; private ban = ""; private banT = 0;
  private el = document.getElementById("radio")!; private img = this.el.querySelector("img")!; private nm = this.el.querySelector("b")!; private tx = this.el.querySelector("p")!;
  radio(w: string, t: string) { this.q.push([w, t]); if (this.q.length > 3) this.q.shift(); }
  banner(t: string) { this.ban = t; this.banT = 2.6; }
  pop(a: string, b: string) { this.pops.unshift({ a, b, t: 1.8 }); this.pops.length = Math.min(4, this.pops.length); }
  reset() { this.q = []; this.rt = 0; this.pops = []; this.banT = 0; this.el.classList.remove("on"); }
  tick(dt: number) {
    this.hitT -= dt; this.banT -= dt; this.rt -= dt; for (const p of this.pops) p.t -= dt; this.pops = this.pops.filter(p => p.t > 0);
    if (this.rt < 0.35) this.el.classList.remove("on");
    if (this.rt <= 0 && this.q.length) { const [w, t] = this.q.shift()!; this.img.src = this.portraits[w]!; this.nm.textContent = NAMES[w] ?? ""; this.tx.textContent = t; this.el.dataset.who = w; this.el.classList.add("on"); this.rt = 2.4 + t.length * 0.045; this.onRadio(); }
  }
  text(g: G, s: string, x: number, y: number, px: number, c = "#f1ead9", al: CanvasTextAlign = "left", wt = 600) { g.font = `${wt} ${px}px ${F}`; g.textAlign = al; g.textBaseline = "middle"; g.fillStyle = "rgba(4,10,16,.65)"; g.fillText(s, x + 1.2, y + 1.2); g.fillStyle = c; g.fillText(s, x, y); }
  private bar(g: G, x: number, y: number, w: number, h: number, v: number, c: string) { g.fillStyle = "rgba(6,14,22,.62)"; g.fillRect(x, y, w, h); g.fillStyle = c; g.fillRect(x + 1.5, y + 1.5, (w - 3) * clamp(v, 0, 1), h - 3); }
  vitals(g: G, w: number, h: number, rows: [string, number, string][]) { const x = 186; rows.forEach(([n, v, c], i) => { const y = h - 40 - (rows.length - 1 - i) * 34, W = i ? 170 : 220; this.text(g, n, x, y - 11, 13, "#cfd8d8"); this.bar(g, x, y, W, i ? 8 : 13, v, c); }); void w; }
  slots(g: G, w: number, h: number, n: number, max: number, a: string, charge: number, b: string, key: string) {
    const x = w - 36; this.text(g, a, x, h - 98, 13, "#cfd8d8", "right"); for (let i = 0; i < max; i++) { g.fillStyle = i < n ? "#5ce6f5" : "rgba(6,14,22,.62)"; const X = x - (max - i) * 17 + 5; g.beginPath(); g.moveTo(X, h - 66); g.lineTo(X, h - 82); g.lineTo(X + 5, h - 88); g.lineTo(X + 10, h - 82); g.lineTo(X + 10, h - 66); g.fill(); }
    const ok = charge >= 1; this.text(g, ok && key ? `${b} READY · ${key}` : b, x, h - 48, 13, ok && key ? "#ffb648" : "#cfd8d8", "right"); this.bar(g, x - 170, h - 36, 170, 8, charge, ok ? "#ffb648" : "#b8763e");
  }
  top(g: G, w: number, obj: string, score: number, combo: number) {
    this.text(g, obj, 36, 42, 21); g.fillStyle = "#e08a4e"; g.fillRect(24, 31, 3, 22); this.text(g, score.toLocaleString("en-US"), w - 36, 42, 30, "#f1ead9", "right", 700); if (combo > 1) this.text(g, `×${combo} CHAIN`, w - 36, 68, 15, "#ffb648", "right");
    this.pops.forEach((p, i) => { g.globalAlpha = clamp(p.t * 2, 0, 1); this.text(g, p.a, w / 2, innerHeight * 0.66 + i * 24, 18, "#f1ead9", "center"); g.globalAlpha = 1; });
    if (this.banT > 0) { const t = 2.6 - this.banT; g.globalAlpha = clamp(Math.min(t * 5, this.banT * 2.5), 0, 1); const s = clamp(w / 15, 34, 92); this.text(g, this.ban, w / 2 + (1 - Math.min(1, t * 5)) * 80, innerHeight * 0.3, s, "#f1ead9", "center", 800); g.globalAlpha = 1; }
  }
  boss(g: G, w: number, n: string, v: number) { const W = Math.min(520, w * 0.44), y = w < 1400 ? 78 : 26; this.text(g, n, w / 2, y, 15, "#ffd2a0", "center"); this.bar(g, (w - W) / 2, y + 12, W, 12, v, "#ff5a86"); }
  alert(g: G, w: number, h: number, t: string) { g.font = `700 20px ${F}`; const W = g.measureText(t).width + 40; g.fillStyle = "rgba(150,18,28,.78)"; g.fillRect((w - W) / 2, h * 0.2 - 18, W, 36); this.text(g, t, w / 2, h * 0.2, 20, "#fff", "center", 700); }
  reticle(g: G, x: number, y: number, nx: number, ny: number) { g.strokeStyle = this.hitT > 0 ? "#ffb648" : "#7ff0ff"; g.lineWidth = 2; const r = this.hitT > 0 ? 17 : 21; for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * 2.094; g.beginPath(); g.arc(x, y, r, a - 0.62, a + 0.62); g.stroke(); } g.fillStyle = g.strokeStyle; g.fillRect(x - 1.5, y - 1.5, 3, 3); g.globalAlpha = 0.4; g.beginPath(); g.arc(nx, ny, 34, 0, 6.3); g.stroke(); g.globalAlpha = 1; }
  cross(g: G, x: number, y: number) { g.strokeStyle = this.hitT > 0 ? "#ffb648" : "#7ff0ff"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, this.hitT > 0 ? 10 : 13, 0, 6.3); for (let i = 0; i < 4; i++) { const c = Math.cos(i * 1.571), s = Math.sin(i * 1.571); g.moveTo(x + c * 9, y + s * 9); g.lineTo(x + c * 19, y + s * 19); } g.stroke(); }
  bracket(g: G, x: number, y: number, s: number, c: string, hp: number, lock: number, n: string, d: number) {
    g.strokeStyle = c; g.lineWidth = 2; const k = s * 0.35; g.beginPath(); for (const a of [-1, 1]) for (const b of [-1, 1]) { g.moveTo(x + a * s, y + b * (s - k)); g.lineTo(x + a * s, y + b * s); g.lineTo(x + a * (s - k), y + b * s); } g.stroke(); if (hp < 1) this.bar(g, x - s, y - s - 10, s * 2, 6, hp, c); if (n) this.text(g, n, x, y + s + 12, 12, c, "center"); else this.text(g, `${Math.round(d)} m`, x, y + s + 11, 11, "#cfd8d8", "center", 500);
    if (lock > 0) { const r = s * (2.3 - lock * 1.1), t = (1 - lock) * 2; g.strokeStyle = lock >= 1 ? "#ffb648" : "rgba(255,182,72,.6)"; g.beginPath(); for (let i = 0; i <= 4; i++) { const a = t + i * 1.571; g[i ? "lineTo" : "moveTo"](x + Math.cos(a) * r, y + Math.sin(a) * r); } g.stroke(); }
  }
  arrow(g: G, w: number, h: number, nx: number, ny: number, c: string) { const a = Math.atan2(-ny * h, nx * w), R = Math.min(w, h) * 0.36, x = w / 2 + Math.cos(a) * R * 1.25, y = h / 2 + Math.sin(a) * R; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.globalAlpha = 0.85; g.beginPath(); g.moveTo(13, 0); g.lineTo(-5, -8); g.lineTo(-1, 0); g.lineTo(-5, 8); g.fill(); g.restore(); }
  mini(g: G, x: number, y: number, w: number, v: number, c: string, n = "") { this.bar(g, x - w / 2, y, w, 7, v, c); if (n) this.text(g, n, x, y - 10, 13, c, "center"); }
  radar(g: G, x: number, y: number, r: number, yaw: number, pts: { x: number; z: number; c: string }[], range: number) {
    g.fillStyle = "rgba(6,18,26,.6)"; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); g.strokeStyle = "rgba(127,240,255,.4)"; g.lineWidth = 1.5; g.stroke(); g.beginPath(); g.arc(x, y, r / 2, 0, 6.3); g.moveTo(x, y); g.lineTo(x - r * 0.6, y - r * 0.8); g.moveTo(x, y); g.lineTo(x + r * 0.6, y - r * 0.8); g.globalAlpha = 0.5; g.stroke(); g.globalAlpha = 1; const c = Math.cos(yaw), s = Math.sin(yaw);
    for (const p of pts) { let a = (p.x * c - p.z * s) / range, b = (p.x * s + p.z * c) / range; const l = Math.hypot(a, b); if (l > 0.95) { a *= 0.95 / l; b *= 0.95 / l; } g.fillStyle = p.c; g.beginPath(); g.arc(x + a * r, y + b * r, 3.6, 0, 6.3); g.fill(); } g.fillStyle = "#f1ead9"; g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 5, y + 5); g.lineTo(x - 5, y + 5); g.fill();
  }
}
