import * as THREE from "three";
import { V, clamp, rand } from "./core/engine"; import { segDist, type FX } from "./core/fx"; import type { World } from "./core/world"; import type { Solid } from "./airport"; import type { Prey } from "./nova";

/** Something solid. `safe` can never be broken; `own` belongs to a ship or plane, which takes the damage instead. */
export interface Box extends Solid { safe?: boolean; own?: Mover }
/** A plane, ship, airship or train carriage. */
export interface Mover { name: string; hp: number; dead: boolean; box(): Solid | null; kill(): void }
/** A car or truck: one hit is enough. */
export interface Small { p: THREE.Vector3; dead?: boolean }
interface Lot { zone: Solid; h: number; hp: number; max: number; parts: [THREE.InstancedMesh, number][]; down?: boolean }
interface Fall { c: THREE.Vector3; H: number; t: number; T: number; ax: THREE.Vector3; parts: { im: THREE.InstancedMesh; i: number; m: THREE.Matrix4 }[]; bits: { o: THREE.Mesh; m: THREE.Matrix4 }[]; zone: Solid }
/** What the wreckage needs from the city and the chapter. */
export interface Site { add(b: Box): void; within(x: number, z: number, m: number): Set<Box>; fell(x: number, z: number, r: number): void }
export interface Crew { fx: FX; play(s: string, v?: number): void; shake(n: number): void; eye(): THREE.Vector3; news(what: string, name: string): void }

/** Mark something that can be broken: "hard" falls with its building, "soft" (trees, lamps, parked cars) is blown away. */
export const breakable = <T extends THREE.Object3D>(o: T, how: "hard" | "soft" = "hard") => { o.traverse(q => { q.userData.raze = how; }); return o; };
const over = (a: Solid, b: Solid) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0)), area = (b: Solid) => (b.x1 - b.x0) * (b.z1 - b.z0), LONG = 75;
/** Does the step from o to p touch the box, grown by m? */
function crosses(o: THREE.Vector3, p: THREE.Vector3, b: Solid, m: number) { let a = 0, e = 1; for (const [s, d, lo, hi] of [[o.x, p.x - o.x, b.x0 - m, b.x1 + m], [o.y, p.y - o.y, Math.min(b.y0, b.h) - m, Math.max(b.y0, b.h) + m], [o.z, p.z - o.z, b.z0 - m, b.z1 + m]] as const) { if (Math.abs(d) < 1e-6) { if (s < lo || s > hi) return false; continue; } const u = (lo - s) / d, v = (hi - s) / d; a = Math.max(a, Math.min(u, v)); e = Math.min(e, Math.max(u, v)); if (a > e) return false; } return true; }

export class Wreck {
  movers: Mover[] = []; small: Small[] = []; /** Places the story still needs. */ guards: Solid[] = []; fallen = 0; crew?: Crew; razed: Solid[] = []; /** Told whenever something comes down. */ onRaze?: (z: Solid) => void;
  private lots = new Map<Box, Map<string, Lot>>(); private falls: Fall[] = []; private fires: { p: THREE.Vector3; t: number; s: number }[] = []; private later: { t: number; f: () => void }[] = []; private stock?: { hard: THREE.InstancedMesh[]; soft: THREE.InstancedMesh[]; solid: THREE.Mesh[] };
  private marks: THREE.InstancedMesh; private markAt: THREE.Vector3[] = []; private mi = 0; private rubble: THREE.InstancedMesh; private ri = 0; private D = new THREE.Object3D(); private origin = new WeakMap<THREE.InstancedMesh, Float32Array>(); private none = new THREE.Matrix4().makeScale(0, 0, 0);
  constructor(private world: World, private site: Site) {
    const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d")!, r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, "rgba(6,5,5,1)"); r.addColorStop(0.45, "rgba(12,10,9,.92)"); r.addColorStop(1, "rgba(20,16,14,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    this.marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 420);
    this.rubble = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), 1600); this.rubble.castShadow = this.rubble.receiveShadow = true; this.rubble.setColorAt(0, new THREE.Color());
    for (const m of [this.marks, this.rubble]) { m.count = 0; m.frustumCulled = false; world.scene.add(m); } world.onTick(dt => this.update(dt));
  }

  // ---- being hit
  /** One round, on its way from o to p. True if it hit something in the city. */
  strike(o: THREE.Vector3, p: THREE.Vector3, dmg: number): boolean {
    if (!this.crew) return false; const { fx } = this.crew;
    for (const m of this.movers) { const b = m.box(); if (b && crosses(o, p, b, 1)) { fx.sparks(p, 5, new THREE.Color(3, 1.8, 0.6), 34); if (dmg) this.harm(m, dmg, p); return true; } }
    if (p.y < 5) for (const s of this.small) if (!s.dead && segDist(o, p, s.p) < 3.2) { if (dmg) this.wipe(s); return true; }
    const b = this.at(p) ?? this.at(o); if (b) { if (dmg) this.hit(b, p, o, dmg, 3.2); return true; }
    if (p.y < 0.6 && this.site.within(p.x, p.z, 0)) { if (dmg) { this.fell(p, 3); fx.smoke.emit(p, 0, 7, 0, 0.8, 2, 7, 0.4, 0.36, 0.3, 0.5); } return p.y < 0; } return false;
  }
  /** A missile going off. */
  blast(p: THREE.Vector3, r: number, dmg: number) {
    if (!this.crew) return; for (const m of [...this.movers]) { const b = m.box(); if (b && Math.hypot(p.x - clamp(p.x, b.x0, b.x1), p.y - clamp(p.y, Math.min(b.y0, b.h), Math.max(b.y0, b.h)), p.z - clamp(p.z, b.z0, b.z1)) < r) this.harm(m, dmg, p); }
    if (p.y < r + 3) for (const s of this.small) if (!s.dead && s.p.distanceTo(p) < r) this.wipe(s);
    const done = new Set<Lot>(); for (const b of this.site.within(p.x, p.z, r)) { const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1); if (b.h < 3 || (b.own && this.movers.includes(b.own)) || p.y - r > b.h || Math.hypot(p.x - cx, p.z - cz) > r) continue; const q = V(cx, Math.min(p.y, b.h - 0.5), cz), l = b.own || b.safe ? null : this.lot(b, q); if (l && done.has(l)) continue; if (l) done.add(l); this.hit(b, q, p, dmg, 10); } if (p.y < r + 6) this.fell(p, r * 0.7);
  }
  /** What a jet at o, looking along d, could lock on to: anything that moves, and the building in its sights. */
  prey(o: THREE.Vector3, d: THREE.Vector3, range: number): Prey[] {
    const L: Prey[] = []; if (!this.crew) return L;
    for (const m of this.movers) { const b = m.dead ? null : m.box(); if (!b) continue; const p = V((b.x0 + b.x1) / 2, (b.y0 + b.h) / 2, (b.z0 + b.z1) / 2); if (p.distanceTo(o) < range) L.push({ key: m, name: m.name, r: 8, get p() { const q = m.box(); return q ? p.set((q.x0 + q.x1) / 2, (q.y0 + q.h) / 2, (q.z0 + q.z1) / 2) : p; }, rank: 0.02, gone: () => m.dead, destroy: () => { if (!m.dead) this.harm(m, 1e9, p); } }); }
    const p = o.clone(); for (let s = 20; s < range; s += 7) { p.copy(o).addScaledVector(d, s); if (p.y < 0) break; const b = this.at(p); if (!b) continue; if (b.own || b.safe || this.guards.some(g => over(g, b) > 0)) break; const wide = b.x1 - b.x0 > LONG || b.z1 - b.z0 > LONG, q = wide ? p.clone() : V((b.x0 + b.x1) / 2, clamp(p.y, 4, b.h * 0.7), (b.z0 + b.z1) / 2); L.push({ key: b, name: "BUILDING", r: wide ? 6 : Math.max(b.x1 - b.x0, b.z1 - b.z0) / 2, p: q, rank: 0.01, gone: () => b.x0 > 1e6, destroy: from => this.hit(b, q, from, 1e9, 14) }); break; }
    return L;
  }
  private at(p: THREE.Vector3) { let best: Box | null = null; for (const b of this.site.within(p.x, p.z, 0)) if (b.h >= 3 && p.x >= b.x0 && p.x <= b.x1 && p.z >= b.z0 && p.z <= b.z1 && p.y <= b.h && p.y >= b.y0 && (!best || b.own || b.h < best.h)) best = b; return best; }
  private harm(m: Mover, n: number, p: THREE.Vector3) { m.hp -= n; if (m.hp > 0) { if (Math.random() < 0.3) this.burn(p, 0.6, 4); return; } const first = !m.dead; m.kill(); this.crew!.play("bigboom", 1.1 - p.distanceTo(this.crew!.eye()) / 1600); if (first) this.crew!.news("mover", m.name); }
  private wipe(s: Small) { s.dead = true; const p = s.p.clone().setY(s.p.y + 1); this.crew!.fx.explode(p, 0.5); this.crew!.play("boom", 0.9 - p.distanceTo(this.crew!.eye()) / 900); this.burn(p, 0.6, 7); }
  private hit(b: Box, p: THREE.Vector3, from: THREE.Vector3, dmg: number, size: number) {
    const { fx } = this.crew!; fx.sparks(p, 4, new THREE.Color(2.6, 1.7, 0.8), 30); if (b.own) { if (!b.own.dead || b.own.hp > 0) this.harm(b.own, dmg, p); return; } if (b.safe) { this.crew!.news("home", ""); return; }
    const l = this.lot(b, p); if (l.down) return; if (this.guards.some(g => over(g, l.zone) > 0)) { this.crew!.news("guard", ""); return; }
    // scorch the wall it struck
    const e = [Math.abs(from.x - b.x0) + (from.x > b.x0 ? 1e4 : 0), Math.abs(from.x - b.x1) + (from.x < b.x1 ? 1e4 : 0), Math.abs(from.z - b.z0) + (from.z > b.z0 ? 1e4 : 0), Math.abs(from.z - b.z1) + (from.z < b.z1 ? 1e4 : 0), Math.abs(from.y - b.h) + (from.y < b.h ? 1e4 : 0)], i = e.indexOf(Math.min(...e)), q = p.clone(), n = V(); if (i < 2) { q.x = i ? b.x1 : b.x0; n.x = i ? 1 : -1; } else if (i < 4) { q.z = i === 3 ? b.z1 : b.z0; n.z = i === 3 ? 1 : -1; } else { q.y = b.h; n.y = 1; }
    q.addScaledVector(n, 0.2); const D = this.D, k = this.mi++ % 420; D.position.copy(q); D.lookAt(q.clone().add(n)); D.scale.setScalar(size * rand(0.8, 1.5)); D.updateMatrix(); this.marks.setMatrixAt(k, D.matrix); this.markAt[k] = q.clone(); this.marks.count = Math.min(420, this.mi); this.marks.instanceMatrix.needsUpdate = true;
    if (Math.random() < 0.5) fx.smoke.emit(q, n.x * 8, 4, n.z * 8, 1.1, 2, 9, 0.35, 0.33, 0.3, 0.5); l.hp -= dmg; const hurt = 1 - Math.max(0, l.hp) / l.max; for (const [im, j] of l.parts) { const a = im.geometry.getAttribute("aD") as THREE.InstancedBufferAttribute | undefined; if (a) { a.setY(j, hurt); a.needsUpdate = true; } }
    if (hurt > 0.4 && Math.random() < (size > 5 ? 0.9 : 0.12)) this.burn(q, 1 + l.h / 160, 24); if (l.hp <= 0) this.raze(l, from);
  }
  /** Set something smouldering. */
  burn(p: THREE.Vector3, s: number, t: number) { this.fires.push({ p: p.clone(), s, t }); if (this.fires.length > 22) this.fires.shift(); }
  after(t: number, f: () => void) { this.later.push({ t, f }); }

  // ---- buildings
  /** The part of the city that stands or falls with this wall: a whole building, or one length of a very long one. */
  private lot(b: Box, p: THREE.Vector3): Lot {
    const w = b.x1 - b.x0, d = b.z1 - b.z0, map = this.lots.get(b) ?? this.lots.set(b, new Map()).get(b)!; let key = "", zone: Solid; const set = new Set([b]);
    if (w > LONG || d > LONG) { const nx = Math.max(1, Math.round(w / 46)), nz = Math.max(1, Math.round(d / 46)), i = clamp(Math.floor((p.x - b.x0) / w * nx), 0, nx - 1), j = clamp(Math.floor((p.z - b.z0) / d * nz), 0, nz - 1); key = i + ":" + j; const old = map.get(key); if (old) return old; zone = { x0: b.x0 + w * i / nx - (i ? 0 : 3), x1: b.x0 + w * (i + 1) / nx + (i < nx - 1 ? 0 : 3), z0: b.z0 + d * j / nz - (j ? 0 : 3), z1: b.z0 + d * (j + 1) / nz + (j < nz - 1 ? 0 : 3), y0: 0, h: b.h }; }
    else {
      const old = map.get(key); if (old) return old; zone = { ...b }; for (let n = 0; n < 3; n++) for (const o of this.site.within((zone.x0 + zone.x1) / 2, (zone.z0 + zone.z1) / 2, 46)) { if (set.has(o) || o.safe || o.own || o.h < 3 || Math.max(o.x1 - o.x0, o.z1 - o.z0) > LONG || over(o, zone) < 0.5 * Math.min(area(o), area(zone))) continue; const x0 = Math.min(o.x0, zone.x0), x1 = Math.max(o.x1, zone.x1), z0 = Math.min(o.z0, zone.z0), z1 = Math.max(o.z1, zone.z1); if (x1 - x0 > 90 || z1 - z0 > 90) continue; set.add(o); zone = { x0, x1, z0, z1, y0: 0, h: Math.max(o.h, zone.h) }; }
      const gx = Math.max(2, 6 - (zone.x1 - zone.x0) / 2), gz = Math.max(2, 6 - (zone.z1 - zone.z0) / 2); zone = { x0: zone.x0 - gx, x1: zone.x1 + gx, z0: zone.z0 - gz, z1: zone.z1 + gz, y0: 0, h: zone.h };
    }
    const max = 40 + zone.h * 1.25 + area(zone) * 0.02, l: Lot = { zone, h: zone.h, hp: max, max, parts: [] }; for (const im of this.goods().hard) this.each(im, (x, y, z, i) => { if (x > zone.x0 && x < zone.x1 && z > zone.z0 && z < zone.z1 && y > -1) l.parts.push([im, i]); }); for (const o of set) (this.lots.get(o) ?? this.lots.set(o, new Map()).get(o)!).set(key, l); return l;
  }
  private goods() { if (this.stock) return this.stock; const s = this.stock = { hard: [] as THREE.InstancedMesh[], soft: [] as THREE.InstancedMesh[], solid: [] as THREE.Mesh[] }; this.world.scene.updateMatrixWorld(); this.world.scene.traverse(o => { const m = o as THREE.InstancedMesh; if (!o.userData.raze || !m.isMesh) return; if (m.isInstancedMesh) s[o.userData.raze as "hard" | "soft"].push(m); else s.solid.push(m); }); return s; }
  private each(im: THREE.InstancedMesh, f: (x: number, y: number, z: number, i: number) => void) { let o = this.origin.get(im); if (!o) { const n = im.instanceMatrix.count, a = im.instanceMatrix.array; o = new Float32Array(n * 3); for (let i = 0; i < n; i++) { o[i * 3] = a[i * 16 + 12]!; o[i * 3 + 1] = a[i * 16 + 13]!; o[i * 3 + 2] = a[i * 16 + 14]!; } this.origin.set(im, o); } for (let i = 0; i < o.length / 3; i++) if (o[i * 3 + 1]! > -500) f(o[i * 3]!, o[i * 3 + 1]!, o[i * 3 + 2]!, i); }
  private lose(im: THREE.InstancedMesh, i: number) { this.origin.get(im)![i * 3 + 1] = -1e3; }
  /** Blow away trees, lamps, parked cars and other small things. */
  private fell(p: THREE.Vector3, r: number) { let n = 0; for (const im of this.goods().soft) this.each(im, (x, y, z, i) => { if (Math.abs(x - p.x) > r || Math.abs(z - p.z) > r || Math.hypot(x - p.x, z - p.z) > r || Math.abs(y - p.y) > r + 6) return; im.setMatrixAt(i, this.none); im.instanceMatrix.needsUpdate = true; this.lose(im, i); if (n++ < 6) { this.crew!.fx.sparks(V(x, y + 2, z), 5, new THREE.Color(2.4, 1.2, 0.4), 22); this.crew!.fx.smoke.emit(V(x, y + 2, z), 0, 5, 0, 1.4, 3, 12, 0.16, 0.14, 0.12, 0.6); } }); if (n) { this.site.fell(p.x, p.z, r); if (n > 2) this.burn(V(p.x, Math.max(0, p.y), p.z), 0.7, 9); } }
  private raze(l: Lot, from: THREE.Vector3) {
    l.down = true; this.fallen++; this.razed.push(l.zone); this.onRaze?.(l.zone); const Z = l.zone, c = V((Z.x0 + Z.x1) / 2, 0, (Z.z0 + Z.z1) / 2), away = c.clone().sub(from).setY(0).normalize(), f: Fall = { c, H: l.h, t: 0, T: 1.5 + l.h / 80, ax: V(away.z, 0, -away.x), parts: [], bits: [], zone: Z }, g = this.goods(), inside = (x: number, z: number) => x > Z.x0 && x < Z.x1 && z > Z.z0 && z < Z.z1;
    for (const im of [...g.hard, ...g.soft]) this.each(im, (x, y, z, i) => { if (!inside(x, z) || y < -1) return; const m = new THREE.Matrix4(); im.getMatrixAt(i, m); f.parts.push({ im, i, m }); this.lose(im, i); });
    for (const o of [...g.solid]) { const cut = this.slice(o, Z); if (!cut) continue; if (cut.rest) g.solid.push(cut.rest); if (cut.piece) f.bits.push({ o: cut.piece, m: o.matrixWorld.clone() }); }
    // the walls are gone: what is left of longer ones stays solid
    for (const b of this.site.within(c.x, c.z, Math.max(Z.x1 - Z.x0, Z.z1 - Z.z0) / 2)) { if (b.safe || b.h < 3 || over(b, Z) <= 0) continue; if (b.own) { if (!b.own.dead) b.own.kill(); continue; } const { x0, x1, z0, z1 } = b; b.x0 = b.x1 = 1e7; for (const [a, e, h, k] of [[x0, Math.min(x1, Z.x0), z0, z1], [Math.max(x0, Z.x1), x1, z0, z1], [Math.max(x0, Z.x0), Math.min(x1, Z.x1), z0, Math.min(z1, Z.z0)], [Math.max(x0, Z.x0), Math.min(x1, Z.x1), Math.max(z0, Z.z1), z1]] as const) if (e - a > 2 && k - h > 2) this.site.add({ x0: a, x1: e, z0: h, z1: k, y0: b.y0, h: b.h, flat: b.flat }); }
    this.site.add({ x0: Z.x0 + 2, x1: Z.x1 - 2, z0: Z.z0 + 2, z1: Z.z1 - 2, y0: -5, h: 2.6 }); this.falls.push(f); this.markAt.forEach((p, i) => { if (p && inside(p.x, p.z)) { this.marks.setMatrixAt(i, this.none); this.marks.instanceMatrix.needsUpdate = true; } }); this.fires = this.fires.filter(q => !inside(q.p.x, q.p.z));
    for (const s of this.small) if (!s.dead && inside(s.p.x, s.p.z)) this.wipe(s); for (const m of this.movers) { const b = m.box(); if (b && !m.dead && over(b, Z) > 0 && b.y0 < l.h + 6) m.kill(); }
    const C = this.crew!, d = c.distanceTo(C.eye()); for (let i = 0; i < 5; i++) this.after(i * 0.14, () => C.fx.explode(V(rand(Z.x0, Z.x1), l.h * rand(0.05, 0.7), rand(Z.z0, Z.z1)), 0.8 + Math.min(1.6, l.h / 110))); C.play("bigboom", 1.2 - d / 2200); C.play("slam", 1 - d / 2000); C.shake(clamp(1.1 - d / 900, 0, 1)); C.news("building", "");
  }
  /** Cut the part of a mesh that stands in the zone away from the rest. */
  private slice(o: THREE.Mesh, Z: Solid): { piece?: THREE.Mesh; rest?: THREE.Mesh } | null {
    const G = o.geometry, P = G.attributes.position!; if (!G.index) { const a = new Uint32Array(P.count); for (let i = 0; i < a.length; i++) a[i] = i; G.setIndex(new THREE.BufferAttribute(a, 1)); } const I = G.index!, ix = I.array as Uint32Array, p = P.array as Float32Array, e = o.matrixWorld.elements, names = Object.keys(G.attributes), A = names.map(n => G.attributes[n]!), S = A.reduce((s, a) => s + a.itemSize, 0), pick = (i: number) => { const v: number[] = []; const x = p[i * 3]!, y = p[i * 3 + 1]!, z = p[i * 3 + 2]!; v.push(e[0]! * x + e[4]! * y + e[8]! * z + e[12]!, e[2]! * x + e[6]! * y + e[10]! * z + e[14]!); for (const a of A) for (let k = 0; k < a.itemSize; k++) v.push(a.array[i * a.itemSize + k]!); return v; };
    const inn: number[] = [], out: number[] = [], put = (to: number[], poly: number[][]) => { for (let i = 1; i + 1 < poly.length; i++) for (const v of [poly[0]!, poly[i]!, poly[i + 1]!]) for (let k = 0; k < S; k++) to.push(v[k + 2]!); }; let any = false;
    for (let t = 0; t < ix.length; t += 3) {
      const a = ix[t]!, b = ix[t + 1]!, c = ix[t + 2]!; if (a === b) continue; const X = (i: number) => e[0]! * p[i * 3]! + e[4]! * p[i * 3 + 1]! + e[8]! * p[i * 3 + 2]! + e[12]!, xa = X(a), xb = X(b), xc = X(c); if ((xa < Z.x0 && xb < Z.x0 && xc < Z.x0) || (xa > Z.x1 && xb > Z.x1 && xc > Z.x1)) continue;
      const q = (i: number) => e[2]! * p[i * 3]! + e[6]! * p[i * 3 + 1]! + e[10]! * p[i * 3 + 2]! + e[14]!, za = q(a), zb = q(b), zc = q(c); if ((za < Z.z0 && zb < Z.z0 && zc < Z.z0) || (za > Z.z1 && zb > Z.z1 && zc > Z.z1)) continue; if (Math.max(p[a * 3 + 1]!, p[b * 3 + 1]!, p[c * 3 + 1]!) + e[13]! < 1.8) continue;
      let poly = [pick(a), pick(b), pick(c)]; const outs: number[][][] = []; for (const [k, lim, sgn] of [[0, Z.x0, 1], [0, Z.x1, -1], [1, Z.z0, 1], [1, Z.z1, -1]] as const) { const keep: number[][] = [], off: number[][] = []; for (let i = 0; i < poly.length; i++) { const u = poly[i]!, v = poly[(i + 1) % poly.length]!, du = (u[k]! - lim) * sgn, dv = (v[k]! - lim) * sgn; (du >= 0 ? keep : off).push(u); if (du >= 0 !== dv >= 0) { const s = du / (du - dv), m = u.map((w, j) => w + (v[j]! - w) * s); keep.push(m); off.push(m); } } if (off.length > 2) outs.push(off); poly = keep; if (poly.length < 3) break; }
      if (poly.length < 3) continue; any = true; put(inn, poly); for (const w of outs) put(out, w); ix[t + 1] = ix[t + 2] = a;
    }
    if (!any) return null; I.needsUpdate = true; const make = (d: number[]) => { const g = new THREE.BufferGeometry(), n = d.length / S; let at = 0; A.forEach((a, j) => { const s = a.itemSize, r = new Float32Array(n * s); for (let i = 0; i < n; i++) for (let k = 0; k < s; k++) r[i * s + k] = d[i * S + at + k]!; at += s; g.setAttribute(names[j]!, new THREE.BufferAttribute(r, s)); }); const m = new THREE.Mesh(g, o.material); m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.matrixAutoUpdate = false; m.matrix.copy(o.matrixWorld); this.world.scene.add(m); m.updateMatrixWorld(true); m.userData.raze = "hard"; return m; };
    return { piece: inn.length ? make(inn) : undefined, rest: out.length ? make(out) : undefined };
  }
  private heap(Z: Solid, h: number) { const n = Math.round(clamp(area(Z) / 34, 6, 70)), D = this.D, C = new THREE.Color(); for (let i = 0; i < n; i++) { const k = this.ri++ % 1600, s = rand(1.2, 2.4 + Math.min(3.4, h / 60)), x = rand(-1, 1), z = rand(-1, 1); D.position.set((Z.x0 + Z.x1) / 2 + x * (Z.x1 - Z.x0) * 0.46, rand(-0.3, 1.6) * (1.3 - Math.max(Math.abs(x), Math.abs(z))), (Z.z0 + Z.z1) / 2 + z * (Z.z1 - Z.z0) * 0.46); D.rotation.set(rand(6), rand(6), rand(6)); D.scale.set(s * rand(0.7, 1.7), s * rand(0.4, 0.9), s); D.updateMatrix(); this.rubble.setMatrixAt(k, D.matrix); const g = rand(0.1, 0.42); this.rubble.setColorAt(k, C.setRGB(g * 1.08, g, g * 0.93)); } this.rubble.count = Math.min(1600, this.ri); this.rubble.instanceMatrix.needsUpdate = this.rubble.instanceColor!.needsUpdate = true; }

  // ---- every frame
  private update(dt: number) {
    const C = this.crew; if (!C) return; const fx = C.fx, eye = C.eye(); if (this.later.length) { const now = this.later.filter(q => (q.t -= dt) <= 0); this.later = this.later.filter(q => q.t > 0); now.forEach(q => q.f()); }
    for (const f of this.fires) { f.t -= dt; if (f.p.distanceToSquared(eye) > 1700 ** 2 || Math.random() > dt * 9) continue; fx.glow.emit(f.p.clone().add(V(rand(-2, 2) * f.s, 0, rand(-2, 2) * f.s)), rand(-2, 2), rand(5, 12), rand(-2, 2), 0.7, 5 * f.s, 1, 3, 1.2, 0.3, 0.9); const g = rand(0.04, 0.12); fx.smoke.emit(f.p, rand(-2, 4), rand(9, 16), rand(-2, 2), rand(2.4, 4), 4 * f.s, 24 * f.s, g, g, g, 0.55); } this.fires = this.fires.filter(f => f.t > 0);
    this.falls = this.falls.filter(f => {
      f.t += dt; const u = Math.min(1, f.t / f.T), drop = (f.H + 6) * u ** 2.1, M = new THREE.Matrix4().makeTranslation(f.c.x, -drop, f.c.z).multiply(new THREE.Matrix4().makeRotationAxis(f.ax, 0.13 * u ** 1.6)).multiply(new THREE.Matrix4().makeTranslation(-f.c.x, 0, -f.c.z)), T = new THREE.Matrix4(), used = new Set<THREE.InstancedMesh>();
      for (const q of f.parts) { q.im.setMatrixAt(q.i, u < 1 ? T.multiplyMatrices(M, q.m) : this.none); const a = q.im.geometry.getAttribute("aD") as THREE.InstancedBufferAttribute | undefined; if (a) a.setX(q.i, drop); used.add(q.im); } for (const im of used) { im.instanceMatrix.needsUpdate = true; const a = im.geometry.getAttribute("aD"); if (a) a.needsUpdate = true; } for (const q of f.bits) { q.o.matrix.multiplyMatrices(M, q.m); q.o.matrixWorldNeedsUpdate = true; }
      const Z = f.zone, big = clamp(f.H / 90, 0.5, 2.2); for (let i = 0; i < 2; i++) { const s = Math.floor(rand(4)), x = s < 2 ? rand(Z.x0, Z.x1) : s === 2 ? Z.x0 : Z.x1, z = s > 1 ? rand(Z.z0, Z.z1) : s ? Z.z0 : Z.z1, g = rand(0.42, 0.6); fx.smoke.emit(V(x, rand(1, 6), z), (x - f.c.x) * rand(0.3, 0.9), rand(3, 12), (z - f.c.z) * rand(0.3, 0.9), rand(2, 3.8), 12 * big, 44 * big, g, g * 0.95, g * 0.86, 0.6, 0.9); }
      if (u < 1) return true; for (const q of f.bits) { q.o.removeFromParent(); q.o.geometry.dispose(); } this.heap(Z, f.H); C.shake(clamp(0.8 - f.c.distanceTo(eye) / 900, 0, 0.7)); C.play("boom", 1 - f.c.distanceTo(eye) / 1600); for (let i = 0; i < 2; i++) this.burn(V(rand(Z.x0, Z.x1), 2, rand(Z.z0, Z.z1)), 1.2, 40); return false;
    });
  }

  /** Is the track or road here gone? */
  gap(p: THREE.Vector3) { return this.razed.some(z => p.x > z.x0 && p.x < z.x1 && p.z > z.z0 && p.z < z.z1); }

  // ---- things that move
  /** An object that can be shot: airships fall, carriages jump the rails, ships go down. */
  body(o: THREE.Object3D, name: string, hp: number, how: "air" | "rail" | "sea", done?: () => void): Mover {
    const p0 = o.position.clone(), r0 = o.rotation.clone(); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.updateMatrixWorld(true); const B = new THREE.Box3().setFromObject(o); o.position.copy(p0); o.rotation.copy(r0); const hx = (B.max.x - B.min.x) / 2, hz = (B.max.z - B.min.z) / 2, last = V(), vel = V(), spin = V(), box: Solid = { x0: 0, x1: 0, z0: 0, z1: 0, y0: 0, h: 0 }; let gone = false, t = 0, rest = false;
    const m: Mover = { name, hp, dead: false, box: () => { if (gone) return null; const c = Math.abs(Math.cos(o.rotation.y)), s = Math.abs(Math.sin(o.rotation.y)), X = c * hx + s * hz, Z = s * hx + c * hz, p = o.position; box.x0 = p.x - X; box.x1 = p.x + X; box.z0 = p.z - Z; box.z1 = p.z + Z; box.y0 = p.y + B.min.y; box.h = p.y + B.max.y; return box; }, kill: () => {
      const fx = this.crew!.fx; if (m.dead) { if (rest || how === "sea") { gone = true; o.visible = false; for (let i = 0; i < 3; i++) fx.explode(o.position.clone().add(V(rand(-hx, hx), 3, rand(-hz, hz))), 1.4); } return; } m.dead = true; m.hp = 70; const L = Math.max(hx, hz), a = o.rotation.y; for (let i = 0; i < 4; i++) this.after(i * 0.12, () => fx.explode(o.position.clone().add(V(Math.sin(a) * L * rand(-0.8, 0.8), (B.min.y + B.max.y) / 2, Math.cos(a) * L * rand(-0.8, 0.8))), 0.7 + L / 40)); if (how === "rail") { vel.multiplyScalar(0.75).add(V(Math.cos(a) * rand(-16, 16), 9, Math.sin(a) * rand(-16, 16))); spin.set(rand(-0.5, 0.5), rand(-0.7, 0.7), rand(-1.6, 1.6)); } else if (how === "air") { vel.multiplyScalar(0.8); spin.set(-0.16, 0.12, 0.1); } done?.();
    } }; this.movers.push(m);
    this.world.onTick(dt => {
      if (gone || !dt) return; if (!m.dead) { if (last.lengthSq()) vel.lerp(o.position.clone().sub(last).divideScalar(dt).clampLength(0, 130), 0.3); last.copy(o.position); return; } t += dt; const fx = this.crew!.fx; if (Math.random() < 0.6 && o.position.distanceTo(this.crew!.eye()) < 2000) { fx.smoke.emit(o.position.clone().setY(o.position.y + B.max.y * 0.6), rand(-2, 2), rand(6, 12), rand(-2, 2), rand(1.6, 3), 6, 26, 0.07, 0.06, 0.06, 0.6); fx.glow.emit(o.position.clone().add(V(rand(-hx, hx) * 0.5, B.max.y * 0.5, rand(-hz, hz) * 0.5)), 0, 8, 0, 0.6, 8, 1, 3, 1.1, 0.3, 0.8); }
      if (how === "sea") { o.position.y -= dt * Math.min(3, t * 0.5); o.rotation.z += dt * 0.035; o.rotation.x += dt * 0.012; if (o.position.y < -48) { gone = true; o.visible = false; } return; }
      if (rest) { if (t > 40) { o.position.y -= dt * 2; if (t > 44) { gone = true; o.visible = false; } } return; } vel.y -= dt * (how === "air" ? 11 : 32); o.position.addScaledVector(vel, dt); o.rotation.x += spin.x * dt; o.rotation.y += spin.y * dt; o.rotation.z += spin.z * dt; const floor = Math.hypot(o.position.x, o.position.z) < 2100 ? 1.2 : -4; let top = floor; for (const b of this.site.within(o.position.x, o.position.z, 0)) if (!b.own && o.position.x > b.x0 && o.position.x < b.x1 && o.position.z > b.z0 && o.position.z < b.z1 && o.position.y < b.h && b.h > 3 && area(b) > 40) top = Math.max(top, o.position.y); if (o.position.y > top) return;
      if (how === "air") { gone = true; o.visible = false; for (let i = 0; i < 5; i++) fx.explode(o.position.clone().add(V(rand(-20, 20), rand(0, 10), rand(-20, 20))), 2); this.crew!.play("bigboom", 1.2 - o.position.distanceTo(this.crew!.eye()) / 2000); this.blast(o.position.clone(), 34, 130); this.burn(o.position, 2, 40); } else { rest = true; t = 0; o.position.y = Math.max(o.position.y, floor); fx.explode(o.position, 1); this.blast(o.position.clone(), 10, 30); this.burn(o.position, 1.2, 30); }
    }); return m;
  }
}
