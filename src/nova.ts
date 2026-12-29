import * as THREE from "three";
import { V, clamp, rand, type Input } from "./core/engine"; import { Kit, box, cone, cyl, glow, plate, std, tor } from "./core/models";
import { Ribbon, type FX } from "./core/fx"; import type { Sound } from "./core/audio"; import type { Hud } from "./core/hud"; import { armour } from "./jet";

/** Something the Nova Lance can lock on to. `key` tells the same target from one frame to the next. */
export interface Prey { key: object; name: string; r: number; p: THREE.Vector3; vel?: THREE.Vector3; /** Lower is looked at last. */ rank?: number; gone(): boolean; destroy(from: THREE.Vector3): void }
/** What the weapon needs from the jet that carries it. */
export interface Mount { scene: THREE.Scene; fx: FX; input: Input; audio: Sound; hud: Hud; pos(): THREE.Vector3; aim(): THREE.Vector3; carry(): THREE.Vector3; eye(): THREE.Vector3; /** Everything in reach right now. */ prey(range: number): Prey[]; solid(p: THREE.Vector3): boolean; /** Damage to whatever stands near the target. */ burst(p: THREE.Vector3): void; quake(flash: number, shake: number): void }
interface Lance { o: THREE.Group; p: THREE.Vector3; d: THREE.Vector3; sp: number; t: number; to: Prey; tr: Ribbon[] }

const RANGE = 2200, MAX = 2, RELOAD = 11, LOCK = 0.9, RED = new THREE.Color(7, 0.9, 0.6), BLUE = new THREE.Color(0.8, 2.6, 7), HP = Math.PI / 2;
function makeLance() {
  const k = new Kit(), black = armour(0x1b1d23), red = armour(0xc40d18, 0.08, 0.42), gold = armour(0xf2aa00, 0.2, 0.4), blue = glow(0x2a92ff, 3);
  k.add(black, cyl(0.42, 0.42, 4.6, 18), [0, 0, 0], [HP, 0, 0]).add(red, cone(0.42, 1.5, 18), [0, 0, -3.05], [-HP, 0, 0]).add(gold, tor(0.43, 0.07), [0, 0, -2.2]).add(blue, tor(0.44, 0.05), [0, 0, -0.6]).add(blue, tor(0.44, 0.05), [0, 0, 0.6]).add(std(0x9aa1ab, 0.95, 0.28), cyl(0.3, 0.4, 0.5, 18), [0, 0, 2.5], [HP, 0, 0]).add(glow(0x9cd8ff, 5), cyl(0.26, 0.26, 0.1, 18), [0, 0, 2.78], [HP, 0, 0]);
  for (let i = 0; i < 4; i++) k.add(red, plate([[0.4, 0.6], [1.35, 1.7], [1.35, 2.3], [0.4, 2.2]], 0.08), [0, 0, 0], [0, 0, i * HP + HP / 2]).add(black, box(0.05, 0.05, 1.2), [Math.cos(i * HP) * 0.44, Math.sin(i * HP) * 0.44, 0]); return k.build();
}

/** The Nova Lance: hold one target in view until it locks, fire, and that target is gone. */
export class Nova {
  on = false; ammo = MAX; lock = 0; target: Prey | null = null; readonly max = MAX; private load = 0; private live: Lance[] = []; private skip = new Set<object>(); private beep = 0; private spin = 0; private side = 1; private m4 = new THREE.Matrix4();
  constructor(private m: Mount) {}
  toggle(on = !this.on) { if (on === this.on) return; this.on = on; this.lock = 0; this.target = null; this.skip.clear(); this.m.audio.play(on ? "pulse" : "ui", 0.5); if (on) this.m.hud.banner("NOVA LANCE"); }
  /** True while the mode is on, so the ordinary missiles stay on their rails. */
  update(dt: number, armed: boolean) {
    const I = this.m.input; this.spin += dt; if (this.ammo < MAX && (this.load += dt) > RELOAD) { this.load = 0; this.ammo++; this.m.audio.play("pick", 0.6); }
    if (armed && I.hit("KeyL")) this.toggle(); else if (armed && this.on && I.hit("Digit1", "Digit2", "Digit3", "Digit4")) this.toggle(false);
    if (this.on && armed) this.seek(dt, I.hit("Tab")); else { this.lock = 0; this.target = null; }
    if (this.on && armed && I.hit("KeyF", "M2")) { if (!this.ammo) { this.m.hud.pop(`Nova Lance reloading: ${Math.ceil(RELOAD - this.load)} s`, ""); this.m.audio.play("ui"); } else if (!this.target || this.lock < 1) { this.m.hud.pop(this.target ? "Hold the target in view until it locks" : "No target in view", ""); this.m.audio.play("ui"); } else this.fire(this.target); }
    this.fly(dt); return this.on;
  }
  private seen(q: Prey) { const o = this.m.pos(), d = q.p.clone().sub(o), l = d.length(); d.divideScalar(l || 1); const p = V(); for (let s = 24; s < l - q.r - 14; s += 16) if (this.m.solid(p.copy(o).addScaledVector(d, s))) return false; return true; }
  private seek(dt: number, next: boolean) {
    const o = this.m.pos(), a = this.m.aim(), dot = (q: Prey) => q.p.clone().sub(o).normalize().dot(a), all = this.m.prey(RANGE).filter(q => !q.gone() && !this.live.some(l => l.to.key === q.key)), was = this.target?.key;
    let now = all.find(q => q.key === was && dot(q) > 0.86 && this.seen(q)) ?? null; const old = this.target; if (!now && old && old.name === "BUILDING" && !old.gone() && dot(old) > 0.86 && this.seen(old)) now = old; if (next) { if (was) this.skip.add(was); now = null; }
    const pick = () => all.filter(q => !this.skip.has(q.key) && dot(q) > 0.92).sort((x, y) => dot(y) + (y.rank ?? 0) - dot(x) - (x.rank ?? 0)).slice(0, 6).find(q => this.seen(q)) ?? null; if (now) { const q = pick(); if (q && q.key !== was && dot(q) > 0.992 && dot(q) - dot(now) > 0.018) now = q; /* whatever she points straight at wins */ } else { now = pick(); if (!now && this.skip.size) { this.skip.clear(); now = pick(); } }
    if (now?.key !== was) this.lock = 0; this.target = now; if (!now) { this.lock = 0; return; } const had = this.lock; this.lock = Math.min(1, had + dt / LOCK);
    if (had < 1 && this.lock >= 1) this.m.audio.play("lock"); else if (this.lock < 1 && (this.beep -= dt) < 0) { this.beep = 0.2 - this.lock * 0.12; this.m.audio.play("warn", 0.45); }
  }
  private fire(to: Prey) {
    this.ammo--; this.lock = 0; this.target = null; this.side *= -1; const a = this.m.aim().clone().normalize(), r = V().crossVectors(a, V(0, 1, 0)).normalize(), p = this.m.pos().clone().addScaledVector(r, this.side * 3.2).add(V(0, -2, 0)), o = makeLance(); o.scale.setScalar(1.3); this.m.scene.add(o);
    this.live.push({ o, p, d: a, sp: 130 + this.m.carry().length(), t: 0, to, tr: [new Ribbon(this.m.scene, 46, 1.7, BLUE), new Ribbon(this.m.scene, 30, 0.7, RED)] }); this.m.audio.play("missile"); this.m.audio.play("slam", 0.5); this.m.quake(0.12, 0.45); this.m.hud.pop(`NOVA AWAY  ${to.name}`, "");
  }
  private fly(dt: number) {
    for (const l of this.live) {
      l.t += dt; l.sp = Math.min(l.sp + dt * 900, 950 + this.m.carry().length()); const lost = l.to.gone(), to = l.to.p.clone().addScaledVector(l.to.vel ?? V(), 0.02).sub(l.p), d = to.length(), step = l.sp * dt;
      // A lock is a promise: she turns harder and harder until she arrives.
      if (!lost) l.d.lerp(to.divideScalar(d || 1), d < 160 ? 1 : 1 - Math.exp(-dt * (2 + l.t * 9))).normalize(); if ((!lost && d < step + l.to.r) || l.t > 7) { if (!lost) this.hit(l); this.end(l); continue; } if (lost && l.t < 6.6) l.t = 6.6;
      l.p.addScaledVector(l.d, step); l.o.position.copy(l.p); l.o.quaternion.setFromRotationMatrix(this.m4.lookAt(V(), l.d, Math.abs(l.d.y) > 0.98 ? V(1, 0, 0) : V(0, 1, 0))); l.o.rotateZ(l.t * 7); for (const t of l.tr) { t.push(l.p); t.update(this.m.eye()); }
      for (let i = 0; i < 3; i++) { const b = l.p.clone().addScaledVector(l.d, -4 - i * step / 3); this.m.fx.glow.emit(b, 0, 0, 0, 0.3, 9, 1, 0.8, 2.4, 6); this.m.fx.smoke.emit(b, rand(-4, 4), rand(-4, 4), rand(-4, 4), 1.3, 2.5, 11, 0.5, 0.52, 0.58, 0.3); }
    } this.live = this.live.filter(l => l.o.parent);
  }
  private end(l: Lance) { l.o.removeFromParent(); l.o.traverse(q => { const m = q as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); for (const t of l.tr) t.remove(); }
  private hit(l: Lance) {
    const p = l.to.p.clone(), { fx, audio } = this.m, near = clamp(1.3 - p.distanceTo(this.m.pos()) / 1600, 0.25, 1); l.to.destroy(l.p); this.m.burst(p);
    fx.explode(p, 2.5, new THREE.Color(1, 0.4, 0.15)); fx.explode(p, 1.2, new THREE.Color(0.35, 0.7, 1)); for (let i = 0; i < 4; i++) fx.explode(p.clone().add(V(rand(-26, 26), rand(-14, 26), rand(-26, 26))), rand(0.6, 1.2)); fx.ring(p, 170, BLUE, 1.1, true); fx.ring(p, 120, RED, 0.8); fx.ring(p, 90, BLUE, 0.6); audio.play("bigboom", near + 0.2); audio.play("pulse", near * 0.7); this.m.quake(0.22 * near, near);
  }
  draw(g: CanvasRenderingContext2D, w: number, h: number, y: number, project: (p: THREE.Vector3, w: number, h: number) => { x: number; y: number; ok: boolean }, metres: (d: number) => string) {
    const H = this.m.hud; g.fillStyle = this.on ? "rgba(168,20,32,.86)" : "rgba(6,14,22,.6)"; g.fillRect(w - 236, y - 15, 212, 31); H.text(g, "L", w - 224, y, 15, "#b9c9cc"); H.text(g, "NOVA LANCE", w - 204, y, 17, this.on ? "#fff" : "#cfd8d8"); for (let k = 0; k < MAX; k++) { const x = w - 45 + k * 11, full = k < this.ammo; g.fillStyle = "rgba(255,255,255,.13)"; g.fillRect(x, y - 7, 6, 14); const v = full ? 1 : k === this.ammo ? this.load / RELOAD : 0; g.fillStyle = full ? "#ff6a5a" : "rgba(255,106,90,.45)"; g.fillRect(x, y + 7 - 14 * v, 6, 14 * v); }
    for (const l of this.live) { const q = project(l.to.p, w, h); if (q.ok && !l.to.gone()) H.text(g, "INBOUND", q.x, q.y - 34, 15, "#ff8a7a", "center", 700); }
    if (!this.on) return; const t = this.target; if (!t) { H.text(g, "NOVA LANCE: point at a target", w / 2, h * 0.6, 17, "#ff9a8a", "center"); return; } const q = project(t.p, w, h); if (!q.ok) return;
    const full = this.lock >= 1, r = 34 + (1 - this.lock) * 60, c = full ? "#ff4a3a" : "#ffb09a"; g.save(); g.translate(q.x, q.y); g.strokeStyle = c; g.lineWidth = 3; g.rotate(this.spin * (full ? 0.8 : 3)); for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(0, 0, r, i * HP + 0.25, i * HP + HP - 0.25); g.stroke(); g.beginPath(); g.moveTo(Math.cos(i * HP) * (r - 9), Math.sin(i * HP) * (r - 9)); g.lineTo(Math.cos(i * HP) * (r + 11), Math.sin(i * HP) * (r + 11)); g.stroke(); } g.restore();
    g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 2; g.beginPath(); g.arc(q.x, q.y, r + 16, -HP, -HP + this.lock * Math.PI * 2); g.stroke(); H.text(g, `${t.name} · ${metres(t.p.distanceTo(this.m.pos()))}`, q.x, q.y - r - 32, 16, c, "center", 700); H.text(g, !full ? `LOCKING ${Math.round(this.lock * 100)}%` : this.ammo ? "LOCKED · FIRE (F)" : `LOCKED · RELOADING ${Math.ceil(RELOAD - this.load)} s`, q.x, q.y + r + 32, 18, full ? "#fff" : c, "center", 700);
  }
}
