import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { V, clamp } from "./core/engine";
import type { World, Terrain } from "./core/world";
import { Kit, box, cyl, cone, glow, loft, makeMercy, sph, std, tor } from "./core/models";
import { makeCargoShip, makeTrainCar } from "./craft";
import { Wreck, breakable, type Box, type Small } from "./wreck"; import type { Isle } from "./island"; import { Airport, FIELD, TOWN, airside, paved } from "./airport"; import { HALF, Hangar, Home, LIP, MOUTH, TOP, X } from "./base";

/** Megakat City. The layout is seeded, so it is the same city every time you visit. */
export const PITCH = 90, SHORE = 2100, CORE = 810;
/** What is under the jet: the surface height, why she cannot land there (empty if she can), and how high to stay until she can. */
export interface Spot { y: number; why: string; gap: number; sea: boolean }
type Kind = "city" | "park" | "forest" | "golf" | "paved" | "sand";
export interface Place { name: string; p: THREE.Vector3 }
export const PLACES: Record<"airport" | "station" | "stadium" | "port" | "golf" | "park" | "cove" | "forest" | "skerry" | "beacon" | "plant", Place> = {
  airport: { name: "Megakat International", p: V(-1862, 0, 120) }, station: { name: "Grand Megakat Station", p: V(0, 0, -810) },
  stadium: { name: "Tideway Stadium", p: V(720, 0, 1170) }, port: { name: "The Sea Port", p: V(1800, 0, -90) },
  golf: { name: "Larkmoor Golf Links", p: V(-450, 0, 1350) }, park: { name: "Lantern Park", p: V(-270, 0, 270) },
  cove: { name: "Breakers' Cove", p: V(1350, 0, 1350) }, forest: { name: "The Greenwold", p: V(0, 0, -1530) },
  skerry: { name: "Skerry Light", p: V(2650, 0, -1150) }, beacon: { name: "Beacon Tower", p: V(45, 0, 45) },
  plant: { name: "Megakat Nuclear Plant", p: V(1290, 0, -1180) },
};
export function seeded(s: number) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

function district(x: number, z: number): Kind {
  const r = Math.hypot(x, z);
  if (r > SHORE - 110) return "sand";
  if (x < -1080 && z > -480 && z < 900) return "paved"; // airport
  if (x > 1500 && z > -760 && z < 620) return "paved"; // sea port
  if (x > 1090 && z > 1090) return "paved"; // Breakers' Cove
  if (Math.abs(x - 720) < 180 && Math.abs(z - 1170) < 180) return "paved"; // stadium
  if (x > -1000 && x < 180 && z > 1080) return "golf";
  if (z < -1080 || (x < -1080 && z <= -480) || (x < -1000 && z >= 900) || (x > 1080 && z < -760)) return "forest";
  if (x > -450 && x < -90 && z > 90 && z < 450) return "park";
  return "city";
}

export class Metro implements Terrain {
  /** An island out at sea, when there is one to visit. */ isle?: Isle;
  private cells = new Map<string, Box[]>(); private uTime: { value: number }; places = PLACES; pads: THREE.Vector3[] = []; private wood = new Map<string, { x: number; y: number; z: number; s: number }[]>();
  private cars: (Small & { x: number; z: number; ax: 0 | 1; dir: number; sp: number })[] = []; /** Everything that can be shot to pieces. */ wreck: Wreck; private unlit = false;
  constructor(private world: World, opts: { clear?: number } = {}) {
    this.uTime = world.uTime; this.wreck = new Wreck(world, { add: b => this.add(b), within: (x, z, m) => this.around(x, z, m), fell: (x, z, r) => this.clear(x, z, r) }); this.wreck.onRaze = q => { const in_ = (p: THREE.Vector3) => p.x > q.x0 && p.x < q.x1 && p.z > q.z0 && p.z < q.z1; this.pads = this.pads.filter(p => !in_(p)); if (in_(PLACES.skerry.p)) { this.light(false); this.unlit = true; } this.clear((q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2, 30); }; const R = seeded(4242), rr = (a: number, b: number) => a + R() * (b - a), pick = <T,>(a: readonly T[]) => a[Math.floor(R() * a.length)]!, night = world.mood.night;
    const blocks: { x: number; y: number; z: number; w: number; h: number; d: number; a: number }[] = [], tubes: typeof blocks = [], lights: { x: number; y: number; z: number; w: number; h: number; d: number; a: number; c: number }[] = [];
    const trees: { x: number; y: number; z: number; s: number; pine: boolean }[] = [], neon = [0x35dfff, 0xff62a8, 0xffba55, 0x8f7dff, 0x54ffbb];
    const solid = (x: number, z: number, w: number, d: number, h: number, y0 = 0, flat = false) => { const b: Box = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0, h, flat }; this.add(b); return b; };
    const bk = (x: number, z: number, w: number, d: number, y: number, h: number) => { blocks.push({ x, y, z, w, h, d, a: 0 }); solid(x, z, w, d, y + h, 0, true); };
    const L = (x: number, y: number, z: number, w: number, h: number, d: number, c: number, a = 0) => lights.push({ x, y, z, w, h, d, c, a });
    const tower = (x: number, z: number, s: number, H: number) => {
      const c = pick(neon), kind = R();
      if (H > 120 && kind < 0.24) { // round tower with a halo
        tubes.push({ x, y: 0, z, w: s * 0.92, h: H, d: s * 0.92, a: 0 }, { x, y: H, z, w: s * 0.55, h: H * 0.12, d: s * 0.55, a: 0 }); solid(x, z, s * 0.8, s * 0.8, H, 0, true); solid(x, z, s * 0.42, s * 0.42, H * 1.12, 0, true); for (let i = 0; i < 4; i++) L(x, H * (0.3 + i * 0.22), z, s * 0.95, 0.8, s * 0.95, c, i * 0.4);
      } else if (H > 130 && kind < 0.46) { // twisting tower
        const n = Math.round(H / 7); for (let i = 0; i < n; i++) blocks.push({ x, y: i * 7, z, w: s * 0.68 * (1 - i / n * 0.25), h: 7.05, d: s * 0.68 * (1 - i / n * 0.25), a: i * 0.045 }); solid(x, z, s * 0.78, s * 0.78, H); L(x, H, z, 1, H * 0.16, 1, c);
      } else {
        const T = H > 100 ? [[1, 0, 0.45], [0.8, 0.45, 0.78], [0.55, 0.78, 1]] : H > 48 ? [[1, 0, 0.68], [0.72, 0.68, 1]] : [[1, 0, 1]];
        T.forEach(([k, a, b], i) => { const w = s * k!, y = H * a!, h = H * (b! - a!); bk(x, z, w, w, y, h); if (H > 75 && R() < 0.65) for (const e of [-1, 1]) { L(x + e * w / 2, y + h - 0.5, z, 0.7, 0.9, w + 0.7, c); L(x, y + h - 0.5, z + e * w / 2, w + 0.7, 0.9, 0.7, c); } if (!i && H > 80 && R() < 0.4) { const e = R() < 0.5 ? 1 : -1; L(x + e * (w / 2 + 0.6), y + h * 0.3, z, 1, h * 0.6, 5, pick(neon)); } });
        if (H > 150 && Math.floor(x / PITCH) % 2 === 0) { // a helipad big enough for the Turbokat
          const q = 11; L(x, H, z, q * 2, 0.12, q * 2, 0x18222c); for (const e of [-1, 1]) { L(x + e * q, H, z, 0.7, 0.3, q * 2, 0xffc24a); L(x, H, z + e * q, q * 2, 0.3, 0.7, 0xffc24a); L(x + e * 2.6, H, z, 1, 0.2, 8, 0xf4f4f4); L(x + e * (s * 0.275 - 0.5), H, z + s * 0.275 - 0.5, 0.8, 1.6, 0.8, 0xff4030); } L(x, H, z, 5, 0.2, 1, 0xf4f4f4); this.pads.push(V(x, H, z));
        } else if (H > 150) { solid(x, z, 1, 1, H * 1.14, H); L(x, H, z, 0.9, H * 0.14, 0.9, 0x334455); L(x, H * 1.14, z, 2.4, 2.4, 2.4, 0xff4030); }
      }
    };
    // ---- blocks
    const n = Math.ceil(SHORE / PITCH), N = n * 2, plan = new Uint8Array(N * N * 4), grow = (x: number, z: number, m: number, lo: number, hi: number, pine: number, hole = 0) => { for (let t = 0; t < m; t++) { const a = rr(-40, 40), b = rr(-40, 40); if (Math.hypot(a, b) < hole || Math.hypot(x + a, z + b) > SHORE - 60) continue; trees.push({ x: x + a, y: 0, z: z + b, s: rr(lo, hi), pine: R() < pine }); } };
    for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) {
      const x = (i + 0.5) * PITCH, z = (j + 0.5) * PITCH, r = Math.hypot(x, z), k = district(x, z), o = ((j + n) * N + i + n) * 4; plan[o + 3] = 255;
      plan[o] = { city: 0, park: 60, forest: 90, golf: 130, paved: 180, sand: 230 }[k]; if (r > SHORE + 60 || r < (opts.clear ?? 0)) continue;
      if (k === "forest") { grow(x, z, r > SHORE - 160 ? 12 : 34, 15, 32, 0.62); continue; }
      if (k === "park") { const pond = (i + j) % 2 === 0; plan[o + 1] = pond ? 255 : 0; grow(x, z, 22, 12, 20, 0.12, pond ? 26 : 8); continue; }
      if (k === "golf") { plan[o + 1] = i % 2 ? 255 : 0; plan[o + 2] = (i + j) % 3 === 0 ? 255 : 0; grow(x, z, 7, 10, 17, 0.3, 30); continue; }
      if (k !== "city" || (i === 0 && j === 0) || (Math.abs(x) < 100 && Math.abs(z + 810) < 100)) continue;
      const core = Math.exp(-((r / 560) ** 2)) + 0.55 * Math.exp(-(((x - 990) ** 2 + (z + 400) ** 2) / 260 ** 2)) + 0.5 * Math.exp(-(((x + 720) ** 2 + (z + 630) ** 2) / 230 ** 2)), H = 20 + rr(0, 34) + core * rr(80, 250);
      if (H > 82 || R() < 0.3) tower(x, z, rr(44, 58), H);
      else for (const a of [-1, 1]) for (const b of [-1, 1]) { if (R() < 0.16) { for (let t = 0; t < 4; t++) trees.push({ x: x + a * 16 + rr(-9, 9), y: 0, z: z + b * 16 + rr(-9, 9), s: rr(8, 13), pine: false }); continue; } const w = rr(18, 27), h = H * rr(0.5, 1.1); bk(x + a * 16.5, z + b * 16.5, w, w, 0, h); if (R() < 0.3) for (let t = 0; t < 3; t++) trees.push({ x: x + a * 16.5 + rr(-w, w) * 0.33, y: h, z: z + b * 16.5 + rr(-w, w) * 0.33, s: rr(4, 7), pine: false }); }
      if (R() < 0.7) for (const e of [-1, 1]) for (let t = -2; t <= 2; t++) trees.push({ x: x + (i % 2 ? e * 31 : t * 13), y: 0, z: z + (i % 2 ? t * 13 : e * 31), s: rr(7, 10), pine: false });
    }
    // Clearings, wide enough to land in, among the forest and park trees. Trees are taken away afterwards so the rest of the seeded city stays put.
    for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) { const x = (i + 0.5) * PITCH, z = (j + 0.5) * PITCH, k = district(x, z); if (!(k === "park" && (i + j) % 2) && !(k === "forest" && Math.abs(i * 7 + j * 3) % 5 === 0)) continue; for (let t = trees.length - 1; t >= 0; t--) { const q = trees[t]!; if (!q.y && Math.hypot(q.x - x, q.z - z) < 21 + q.s * 0.3) trees.splice(t, 1); } }
    for (let t = trees.length - 1; t >= 0; t--) if (paved(trees[t]!.x - 8, trees[t]!.z) || paved(trees[t]!.x, trees[t]!.z)) trees.splice(t, 1); for (const q of Airport.grove()) trees.push({ ...q, y: 0, pine: false }); for (let t = trees.length - 1; t >= 0; t--) if (Math.abs(trees[t]!.x - PLACES.plant.p.x) < 172 && Math.abs(trees[t]!.z - PLACES.plant.p.z) < 152) trees.splice(t, 1);
    for (const t of trees) { const c = Math.floor(t.x / PITCH) + "," + Math.floor(t.z / PITCH); (this.wood.get(c) ?? this.wood.set(c, []).get(c)!).push(t); }
    // ---- landmarks
    const steel = std(0x8b98a3, 0.7, 0.35), white = std(0xe9edf0, 0.2, 0.4), dark = std(0x27303a, 0.6, 0.5), glass = std(0x1d4c66, 0.8, 0.12, { emissive: 0x2f8fb0, emissiveIntensity: 0.12 + night * 0.35 }), copper = std(0xc27644, 0.85, 0.3), red = std(0xc2432f, 0.3, 0.5), turf = std(0x2f8f3c, 0, 0.95), warm = glow(0xffc983, 0.7 + night), cool = glow(0x6fe9f7, 0.7 + night), k = new Kit();
    { // Beacon Tower: the centre of the skyline
      const { x, z } = PLACES.beacon.p; k.add(glass, loft([[0, 27, 27, 0, 4], [90, 21, 21, 0, 3], [210, 13, 13, 0, 2.4], [310, 7, 7, 0], [350, 1.5, 1.5, 0]], 40).rotateX(-Math.PI / 2), [x, 0, z]); for (const [y, r] of [[92, 25], [150, 21], [212, 17], [270, 13]] as const) k.add(cool, tor(r, 0.7, 48), [x, y, z], [Math.PI / 2, 0, 0]).add(copper, tor(r + 1.4, 0.5, 48), [x, y, z], [Math.PI / 2, 0, 0]); k.add(warm, sph(4), [x, 354, z]); solid(x, z, 46, 46, 95); solid(x, z, 30, 30, 220); solid(x, z, 16, 16, 350);
    }
    this.airport = new Airport(world, this.wreck, solid, b => this.add(b));
    for (let i = 0; i < 3; i++) { const a = makeMercy(); a.scale.setScalar(0.8); world.scene.add(a); const ship = this.wreck.body(a, "AIRSHIP", 90, "air"); world.onTick(() => { if (ship.dead) return; const t = this.uTime.value * 0.011 + i * 2.094, r = 1150 + i * 220; a.position.set(Math.cos(t) * r, 460 + i * 35 + Math.sin(t * 9) * 5, Math.sin(t) * r); a.rotation.y = Math.PI - t; }); } // sightseeing airships
    { // stadium
      const { x, z } = PLACES.stadium.p; k.add(white, new THREE.CylinderGeometry(118, 92, 34, 56, 1, true), [x, 17, z], [0, 0, 0], [1, 1, 0.82]).add(dark, new THREE.CylinderGeometry(114, 66, 32, 56, 1, true).scale(-1, 1, 1), [x, 17, z], [0, 0, 0], [1, 1, 0.82]).add(cool, tor(118, 0.9, 80), [x, 34.5, z], [Math.PI / 2, 0, 0], [1, 0.82, 1]).add(turf, cyl(66, 66, 0.6, 48), [x, 0.4, z], [0, 0, 0], [1, 1, 0.82]);
      for (const a of [0.7, 2.44, 3.84, 5.58]) { const X = x + Math.cos(a) * 124, Z = z + Math.sin(a) * 104; k.add(steel, cyl(1.2, 1.8, 66), [X, 33, Z]).add(glow(0xeaf6ff, 1.2 + night), box(15, 8, 1.5), [X, 68, Z], [0, -a + Math.PI / 2, 0]); solid(X, Z, 4, 4, 70); } for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283; if (i % 7 === 0) continue; solid(x + Math.cos(a) * 108, z + Math.sin(a) * 88, 22, 20, 35); }
    }
    { // sea port: quays, cranes, containers, ships
      const { x, z } = PLACES.port.p, cols = [0xc2432f, 0x2c6fae, 0xe0a43c, 0x3f8f6a, 0xe9edf0].map(c => std(c, 0.3, 0.55)); for (let q = -2; q <= 2; q++) { k.add(dark, box(300, 9, 44), [x + 370, -3, z + q * 210]); this.add({ x0: x + 220, x1: x + 520, z0: z + q * 210 - 22, z1: z + q * 210 + 22, y0: -8, h: 1.5, flat: true }); }
      for (let q = -2; q <= 2; q++) for (let i = 0; i < 2; i++) { const X = x + 300 + i * 105, Z = z + q * 210; for (const a of [-9, 9]) for (const b of [-13, 13]) k.add(red, box(2, 44, 2), [X + a, 23, Z + b]); k.add(red, box(4, 4, 100), [X, 46, Z + 22]).add(red, box(22, 3, 3), [X, 44, Z - 13]).add(red, box(22, 3, 3), [X, 44, Z + 13]).add(warm, box(3, 1, 3), [X, 43, Z + 40]).add(steel, box(0.4, 20, 0.4), [X, 34, Z + 44]).add(cols[(i + q + 5) % 5]!, box(12, 5, 5), [X, 23, Z + 44]); solid(X, Z, 22, 30, 46, 0); }
      for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) { const h = 1 + Math.floor(R() * 4), X = x - 190 + i * 24, Z = z - 420 + j * 130; if (Math.abs(X - x) < 30) continue; for (let t = 0; t < h; t++) k.add(pick(cols), box(14, 5, 5.4), [X, 2.6 + t * 5.05, Z]); solid(X, Z, 14, 5.4, h * 5); }
      for (let i = 0; i < 4; i++) { const s = makeCargoShip(i); s.position.set(x + 400, -4, z - 315 + i * 210); s.rotation.y = Math.PI / 2; world.scene.add(s); const hold: Box = { x0: x + 310, x1: x + 490, z0: s.position.z - 13, z1: s.position.z + 13, y0: -5, h: 24 }, ship = this.wreck.body(s, "CARGO SHIP", 260, "sea", () => { hold.x0 = hold.x1 = 1e7; }); hold.own = ship; this.add(hold); world.onTick(() => { if (!ship.dead) s.position.y = -4 + Math.sin(this.uTime.value * 0.7 + i) * 0.4; }); }
      const far = makeCargoShip(7); world.scene.add(far); const ship = this.wreck.body(far, "CARGO SHIP", 260, "sea"); world.onTick(() => { if (ship.dead) return; const t = this.uTime.value * 0.006; far.position.set(Math.cos(t) * 4700, -4, Math.sin(t) * 4700); far.rotation.y = -t + Math.PI; });
    }
    { // Grand Megakat Station and the elevated bullet-train loop
      const { x, z } = PLACES.station.p, C = CORE, Q = 130, pts: THREE.Vector3[] = []; for (const [cx, cz, a0] of [[C - Q, C - Q, 0], [-C + Q, C - Q, 1], [-C + Q, -C + Q, 2], [C - Q, -C + Q, 3]] as const) for (let i = 0; i <= 8; i++) { const a = (a0 + i / 8) * Math.PI / 2; pts.push(V(cx + Math.cos(a) * Q, 17, cz + Math.sin(a) * Q)); }
      const loop = new THREE.CatmullRomCurve3(pts, true, "centripetal"), len = loop.getLength(), M = 220, B: THREE.BufferGeometry[] = []; for (let i = 0; i < M; i++) { const a = loop.getPointAt(i / M), b = loop.getPointAt((i + 1) / M % 1), g = box(7, 1.6, a.distanceTo(b) + 0.8); g.rotateY(Math.atan2(b.x - a.x, b.z - a.z)); g.translate((a.x + b.x) / 2, 15.4, (a.z + b.z) / 2); B.push(g); if (i % 3 === 0) { k.add(white, cyl(1.1, 1.6, 15, 10), [a.x, 7.5, a.z]); solid(a.x, a.z, 2.6, 2.6, 15); } } k.add(white, mergeGeometries(B)!);
      for (let t = 0; t < 3; t++) { const cars = Array.from({ length: 7 }, (_, i) => { const c = makeTrainCar(i === 0 ? 1 : i === 6 ? -1 : 0, t); world.scene.add(c); return c; }), hulls = cars.map((c, i) => this.wreck.body(c, "MEGAKAT EXPRESS", 55, "rail", () => { this.wreck.after(0.13, () => { const n = hulls[i + 1]; if (n && !n.dead) n.kill(); }); })); world.onTick(() => { const s = this.uTime.value * 74 / len + t / 3; cars.forEach((c, i) => { if (hulls[i]!.dead) return; const u = ((s - i * 25.4 / len) % 1 + 1) % 1, p = loop.getPointAt(u), d = loop.getTangentAt(u); c.position.copy(p); c.rotation.y = Math.atan2(-d.x, -d.z); if (this.wreck.razed.length && this.wreck.gap(p)) hulls[i]!.kill(); }); }); }
      for (let i = -3; i <= 3; i++) k.add(i % 2 ? glass : white, new THREE.TorusGeometry(36, 2.2, 8, 30, Math.PI), [x + i * 22, 2, z], [0, Math.PI / 2, 0], [1, 1, 5]); k.add(copper, box(8, 46, 8), [x, 23, z + 45]).add(warm, new THREE.CircleGeometry(3.4, 24), [x, 40, z + 49.1]); solid(x, z + 45, 8, 8, 50); for (const s of [-1, 1]) solid(x, z + s * 34, 150, 5, 24);
    }
    { // golf flags, park bandstand, metro entrances
      for (let i = 0; i < 7; i++) { const X = -900 + i * 150, Z = 1200 + (i % 3) * 180; k.add(white, cyl(0.12, 0.12, 9, 6), [X, 4.5, Z]).add(red, box(3, 1.8, 0.1), [X + 1.5, 8, Z]); } const p = PLACES.golf.p; k.add(white, box(60, 10, 26), [p.x, 5, p.z]).add(copper, cone(38, 11, 4), [p.x, 15, p.z], [0, Math.PI / 4, 0], [1, 1, 0.55]); solid(p.x, p.z, 60, 26, 15);
      for (const [a, b] of [[-90, -90], [180, 180], [-450, -270], [450, 270], [270, -450], [-630, 90], [630, -90], [90, 540]] as const) { k.add(glass, new THREE.CylinderGeometry(5, 5, 14, 20, 1, true, 0, Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), [a + 17, 1, b + 24]).add(cool, tor(2.2, 0.35, 24), [a + 17, 8.4, b + 16.5]).add(steel, cyl(0.2, 0.2, 6), [a + 17, 4, b + 16.5]); }
    }
    { // Breakers' Cove: hulks, a gantry and the dry dock where the Turbokat was born
      const { x, z } = PLACES.cove.p, rust = std(0x7a4028, 0.6, 0.7), rust2 = std(0x59463c, 0.6, 0.65); for (let q = 0; q < 3; q++) { const X = x - 120 + q * 120, Z = z + 110; for (let i = -5; i <= 5; i++) k.add(q % 2 ? rust : rust2, new THREE.TorusGeometry(19 - Math.abs(i) * 1.6, 1.1, 6, 18, Math.PI), [X, 17, Z + i * 9], [0, 0, Math.PI]); k.add(rust, box(3, 3, 100), [X, 1.4, Z]); solid(X, Z, 30, 96, 18); }
      k.add(red, box(3, 40, 3), [x - 34, 20, z - 60]).add(red, box(3, 40, 3), [x + 34, 20, z - 60]).add(red, box(76, 4, 5), [x, 41, z - 60]).add(warm, box(5, 1, 2), [x, 38.5, z - 60]); solid(x - 34, z - 60, 4, 4, 42); solid(x + 34, z - 60, 4, 4, 42); for (let i = 0; i < 16; i++) { const X = x + rr(-190, 190), Z = z + rr(-170, 20); if (Math.hypot(X - x, Z - z + 20) < 50) continue; k.add(pick([rust, rust2, steel, copper]), sph(rr(4, 9), 7, 4), [X, 0, Z], [0, rr(0, 6), 0], [1.5, 0.7, 1]); solid(X, Z, 11, 9, 6); }
    }
    { const s = makeSkerry(); s.obj.position.copy(PLACES.skerry.p); breakable(s.obj); s.beam.traverse(q => { q.userData.raze = undefined; }); world.scene.add(s.obj); this.add({ x0: 2610, x1: 2690, z0: -1190, z1: -1110, y0: -5, h: 14 }); this.add({ x0: 2643, x1: 2657, z0: -1157, z1: -1143, y0: 0, h: 74 }); this.beam = s.beam; this.lamp = s.lamp; world.onTick(dt => { s.beam.rotation.y += dt * 0.7; }); this.light(night > 0.5); }
    { // the nuclear power plant, in a clearing of the eastern woods
      const { x, z } = PLACES.plant.p, pad = std(0x8d9296, 0.05, 0.9), pale = std(0xa3a9a8, 0.05, 0.9, { side: THREE.DoubleSide }), shellW = std(0xaab2b6, 0.1, 0.75), sun = std(0xf2c230, 0.2, 0.5), hot = glow(0x7dffd0, 1.6 + night), shell = new THREE.LatheGeometry([[46, 0], [40, 18], [33, 44], [29, 72], [29.5, 92], [32, 106], [30.5, 106], [27.5, 74]].map(([a, b]) => new THREE.Vector2(a, b)), 40);
      k.add(pad, box(320, 0.5, 280), [x, 0.05, z]).add(sun, box(300, 0.2, 1.2), [x, 0.4, z + 128]).add(sun, box(300, 0.2, 1.2), [x, 0.4, z - 128]); for (const [a, b] of [[-88, -66], [18, -66]] as const) { k.add(pale, shell, [x + a, 0, z + b]).add(red, tor(31.6, 1, 48), [x + a, 105, z + b], [Math.PI / 2, 0, 0]).add(red, tor(29.4, 0.8, 48), [x + a, 84, z + b], [Math.PI / 2, 0, 0]); solid(x + a, z + b, 78, 78, 30); solid(x + a, z + b, 56, 56, 106); world.onTick((dt, cam) => { const fx = this.wreck.crew?.fx; if (fx && dt && Math.random() < dt * 5 && cam.position.distanceTo(PLACES.plant.p) < 3200) fx.smoke.emit(V(x + a, 104, z + b), 5 + Math.random() * 5, 14 + Math.random() * 6, Math.random() * 6 - 3, 5 + Math.random() * 3, 30, 90, 0.92, 0.94, 0.96, 0.28, 0.1); }); }
      for (const a of [-70, 30]) { const X = x + a, Z = z + 56; k.add(shellW, cyl(25, 25, 32, 36), [X, 16, Z]).add(shellW, new THREE.SphereGeometry(25, 32, 12, 0, 6.2832, 0, Math.PI / 2), [X, 32, Z]).add(hot, tor(25.3, 0.7, 48), [X, 30, Z], [Math.PI / 2, 0, 0]).add(hot, tor(25.3, 0.5, 48), [X, 8, Z], [Math.PI / 2, 0, 0]).add(sun, cyl(8, 8, 0.6, 28), [X, 19, Z + 25], [Math.PI / 2, 0, 0]).add(dark, cyl(1.5, 1.5, 0.9, 16), [X, 19, Z + 25.1], [Math.PI / 2, 0, 0]); for (let i = 0; i < 3; i++) k.add(dark, new THREE.RingGeometry(2.4, 6.6, 12, 1, i * 2.0944 + 0.52, 1.0472), [X, 19, Z + 25.5]); solid(X, Z, 46, 46, 34); solid(X, Z, 30, 30, 55); }
      k.add(shellW, box(56, 24, 150), [x + 118, 12, z]).add(glass, box(56.6, 5, 144), [x + 118, 17, z]).add(steel, box(100, 4, 6), [x + 40, 14, z + 20]); solid(x + 118, z, 56, 150, 24); for (let i = 0; i < 3; i++) { k.add(white, cyl(2, 2.8, 74, 16), [x + 104 + i * 14, 37, z - 98]).add(red, cyl(2.2, 2.3, 6, 16), [x + 104 + i * 14, 68, z - 98]); solid(x + 104 + i * 14, z - 98, 5, 5, 74); }
      this.wreck.guards.push({ x0: x - 165, x1: x + 165, z0: z - 145, z1: z + 145, y0: 0, h: 120 }); // nobody shoots at a reactor
    }
    world.scene.add(breakable(k.build()));
    // ---- buildings
    const mat = this.facade(night), M4 = new THREE.Matrix4(), D = new THREE.Object3D(), put = (g: THREE.BufferGeometry, list: typeof blocks) => { const aD = new Float32Array(list.length * 4); list.forEach((b, i) => { aD[i * 4 + 2] = b.x; aD[i * 4 + 3] = b.z; }); g.setAttribute("aD", new THREE.InstancedBufferAttribute(aD, 4)); const m = new THREE.InstancedMesh(g, mat, list.length); list.forEach((b, i) => { D.position.set(b.x, b.y, b.z); D.rotation.y = b.a; D.scale.set(b.w, b.h, b.d); D.updateMatrix(); m.setMatrixAt(i, D.matrix); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; world.scene.add(breakable(m)); };
    put(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), blocks); put(new THREE.CylinderGeometry(0.5, 0.5, 1, 28).translate(0, 0.5, 0), tubes);
    const lm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial(), lights.length), C = new THREE.Color(); lights.forEach((b, i) => { D.position.set(b.x, b.y, b.z); D.rotation.y = b.a; D.scale.set(b.w, b.h, b.d); D.updateMatrix(); lm.setMatrixAt(i, D.matrix); lm.setColorAt(i, C.set(b.c).multiplyScalar(0.55 + night * 0.9)); }); lm.frustumCulled = false; world.scene.add(breakable(lm)); void M4;
    addTrees(world, trees, R); this.ground(plan, n, N, night); this.traffic(R, night); this.lamps(night); this.hangar = new Hangar(world); this.home = new Home(world, night, (...a) => { solid(...a).safe = true; }); this.wreck.small.push(...this.cars); this.hangar.mood(V(0, 99, 0)); world.onTick(dt => this.home.update(dt));
  }
  beam!: THREE.Object3D; lamp!: THREE.Mesh; hangar!: Hangar; home!: Home; airport!: Airport;
  light(on: boolean) { if (this.unlit) return; this.beam.visible = on; this.lamp.visible = on; }

  private facade(night: number) {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.3 }), day = night < 0.3 ? 1 : 0;
    m.onBeforeCompile = s => {
      s.uniforms.uN = { value: night }; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 wP,wN; varying float wS,wH; varying vec2 wU; attribute vec4 aD; // aD: how far it has fallen, how badly it is hurt, where it stood").replace("#include <begin_vertex>", `#include <begin_vertex>
        wP=(instanceMatrix*vec4(position,1.)).xyz; wN=normal; vec3 sc=vec3(length(instanceMatrix[0].xyz),0.,length(instanceMatrix[2].xyz)); wU=vec2(abs(normal.x)>.5?position.z*sc.z:position.x*sc.x,wP.y+aD.x); wH=aD.y; wS=fract(sin(dot(aD.zw,vec2(12.98,78.23)))*4375.5);`);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
        varying vec3 wP,wN; varying float wS,wH; varying vec2 wU; uniform float uN; float gW; vec3 gL; float hh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }`)
        .replace("#include <color_fragment>", `vec2 cs=wS>.6?vec2(2.4,3.8):wS>.3?vec2(4.6,3.5):vec2(9.,3.4); vec2 g=wU/cs,id=floor(g),f=fract(g),fw=max(fwidth(g),vec2(1e-4)); float aa=clamp(1.3-max(fw.x,fw.y)*1.6,0.,1.),side=step(abs(wN.y),.5);
        vec2 e=smoothstep(vec2(.1,.2),vec2(.1,.2)+fw,f)*(1.-smoothstep(vec2(.9,.82)-fw,vec2(.9,.82),f)); gW=mix(.5,e.x*e.y,aa)*side; float r=hh(id+floor(wS*991.)),th=.5+wS*.25,on=mix(1.-th,step(th,r),aa);
        gL=mix(vec3(1.,.64,.3),vec3(.5,.8,1.),step(.7,fract(r*17.+wS)))*on*gW*(.35+fract(r*31.))*uN*mix(.5,1.4,smoothstep(40.,420.,distance(wP,cameraPosition)));
        vec3 wall=wS<.2?vec3(.62,.36,.25):wS<.45?vec3(.72,.68,.6):wS<.7?vec3(.42,.5,.58):vec3(.8,.82,.84); wall*=mix(.3,.85,${day}.); diffuseColor.rgb=mix(wall,mix(vec3(.03,.05,.08),vec3(.1,.22,.32),${day}.),gW); if(side<.5) diffuseColor.rgb=wall*.7; if(wH>0.){ float burnt=wH*smoothstep(.15,.85,hh(floor(wU/7.))*.6+wH*.6); diffuseColor.rgb*=1.-.86*burnt; gL*=1.-burnt; gW*=1.-burnt; }`)
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(.78,.1,gW);").replace("#include <metalnessmap_fragment>", "float metalnessFactor=mix(.05,.8,gW);")
        .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance+=gL+vec3(1.,.5,.22)*exp(-wP.y*.07)*mix(.035,.14,smoothstep(60.,500.,distance(wP,cameraPosition)))*uN;");
    }; return m;
  }
  private ground(plan: Uint8Array, n: number, N: number, night: number) {
    const tex = new THREE.DataTexture(plan, N, N); tex.needsUpdate = true; const m = new THREE.MeshStandardMaterial({ roughness: 0.85 }); m.addEventListener("dispose", () => tex.dispose());
    m.onBeforeCompile = s => {
      s.uniforms.uPlan = { value: tex }; s.uniforms.uN = { value: night }; s.uniforms.uTime = this.uTime; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 wP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nwP=position;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
        varying vec3 wP; uniform sampler2D uPlan; uniform float uN,uTime; float gWet; vec4 bk(vec2 c){ return texture2D(uPlan,(c+${n}.5)/${N}.); } float h1(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); } float n1(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y); } float is(float v,float k){ return step(abs(v*255.-k),12.); }`)
        .replace("#include <color_fragment>", `
        if(abs(wP.x-${X}.)<${HALF}.&&wP.z>${LIP}.&&wP.z<${TOP}.) discard; // the hangar mouth
        if((wP.x<${FIELD.x1}.&&wP.z>${FIELD.z0}.&&wP.z<${FIELD.z1}.)||(wP.x<${TOWN.x1}.&&wP.z>${TOWN.z0}.&&wP.z<${TOWN.z1}.)) discard; // the airport lays its own ground
        vec2 q=mod(wP.xz+${PITCH / 2}.,${PITCH}.)-${PITCH / 2}.,cell=floor(wP.xz/${PITCH}.),mid=wP.xz-(cell+.5)*${PITCH}.; vec4 me=bk(cell); vec2 sd=-sign(q); float R=length(wP.xz);
        float cx=bk(cell+vec2(sd.x,0.)).r,cz=bk(cell+vec2(0.,sd.y)).r; bool main_=max(abs(wP.x),abs(wP.z))<2000.;
        vec2 rd=1.-smoothstep(vec2(11.),vec2(11.6),abs(q)); vec2 keep=vec2(max(is(me.r,0.),is(cx,0.)),max(is(me.r,0.),is(cz,0.))); vec2 ave=vec2(step(abs(wP.x),4e1)+step(abs(abs(wP.x)-1080.),20.),step(abs(wP.z),4e1)+step(abs(abs(wP.z)-1080.),20.)); float air=is(me.r,180.)*step(wP.x,-1080.);
        rd*=max(keep,min(ave,1.)*(1.-air))*step(R,${SHORE - 90}.); float road=max(rd.x,rd.y);
        float nz=n1(wP.xz*.09)*.6+n1(wP.xz*.5)*.4; vec3 c=vec3(.3,.29,.28)*(.8+.3*nz); gWet=0.;
        vec3 turf=mix(vec3(.05,.17,.035),vec3(.13,.32,.07),nz);
        float pk=is(me.r,60.),fo=is(me.r,90.),go=is(me.r,130.),pa=is(me.r,180.),sa=is(me.r,230.);
        c=mix(c,turf,pk); c=mix(c,turf*vec3(.6,.62,.55),fo);
        float ml=length(mid)+(n1(wP.xz*.08)-.5)*12.; float pond=pk*step(.5,me.g)*(1.-smoothstep(23.,24.,ml)); c=mix(c,vec3(.55,.45,.32),pk*smoothstep(1.8,1.2,abs(ml-29.))); 
        vec3 fair=mix(vec3(.16,.42,.09),vec3(.22,.52,.13),step(.5,fract((wP.x+wP.z)*.05))); float fw=smoothstep(.42,.5,n1(wP.xz*.006+3.)); vec3 gc=mix(turf*.9,fair,fw); gc=mix(gc,vec3(.86,.76,.52),step(.5,me.g)*(1.-smoothstep(10.,11.,length(mid-vec2(18.,-12.))+(nz-.5)*7.))); gc=mix(gc,vec3(.25,.62,.2),1.-smoothstep(16.,16.6,length(mid+vec2(14.,-10.)))); float gp=step(.5,me.b)*(1.-smoothstep(13.,14.,length(mid-vec2(-24.,-24.))+(nz-.5)*6.)); c=mix(c,gc,go); pond=max(pond,go*gp);
        c=mix(c,vec3(.33,.33,.34)*(.85+.3*nz),pa); c=mix(c,mix(vec3(.72,.62,.43),vec3(.82,.73,.54),nz),max(sa,smoothstep(${SHORE - 80}.,${SHORE - 50}.,R)));
        c=mix(c,vec3(.055,.06,.07)*(.85+.3*n1(wP.xz*1.3)),road); float ds=rd.x*(1.-rd.y)*smoothstep(.35,.15,abs(q.x))*step(.5,fract(wP.z/9.))+rd.y*(1.-rd.x)*smoothstep(.35,.15,abs(q.y))*step(.5,fract(wP.x/9.)); c+=ds*.5;
        float zb=rd.x*(1.-rd.y)*step(12.4,abs(q.y))*step(abs(q.y),16.)*step(.5,fract(q.x/2.2))+rd.y*(1.-rd.x)*step(12.4,abs(q.x))*step(abs(q.x),16.)*step(.5,fract(q.y/2.2)); c+=zb*.4;
        gWet=pond; c=mix(c,vec3(.02,.12,.17),pond); diffuseColor.rgb=c*mix(1.,.62,step(.3,uN));`)
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(mix(.92,.6,road),.08,gWet);")
        .replace("#include <emissivemap_fragment>", "vec2 lp=vec2(abs(abs(q.x)-12.5),mod(wP.z,30.)-15.),lq=vec2(abs(abs(q.y)-12.5),mod(wP.x,30.)-15.); totalEmissiveRadiance+=vec3(1.,.58,.27)*uN*(exp(-dot(lp,lp)*.03)*rd.x+exp(-dot(lq,lq)*.03)*rd.y)*.2;");
    };
    const g = new THREE.Mesh(new THREE.CircleGeometry(SHORE, 180).rotateX(-Math.PI / 2), m); g.receiveShadow = true; this.world.scene.add(g); const w = new THREE.Mesh(new THREE.CylinderGeometry(SHORE, SHORE + 34, 9, 180, 1, true), std(0xb59f74, 0, 0.95)); w.position.y = -4.5; this.world.scene.add(w);
  }
  private traffic(R: () => number, night: number) {
    const cnt = 420, body = new THREE.InstancedMesh(mergeGeometries([box(2.2, 0.9, 4.6).translate(0, 0.8, 0), box(1.9, 0.8, 2.4).translate(0, 1.6, 0.2)])!, new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.5 }), cnt), hl = new THREE.InstancedMesh(box(1.8, 0.3, 0.15).translate(0, 0.9, -2.35), glow(0xfff2cf, 1 + night), cnt), tl = new THREE.InstancedMesh(box(1.8, 0.25, 0.15).translate(0, 0.95, 2.35), glow(0xff2a1a, 1 + night), cnt), C = new THREE.Color(), D = new THREE.Object3D(), cols = [0xd84a34, 0x2f6fb5, 0xf0c040, 0xf2f2ee, 0x25282e, 0x3c9a78, 0xb9c1c8];
    for (let i = 0; i < cnt; i++) { const ax = R() < 0.5 ? 0 : 1, dir = R() < 0.5 ? 1 : -1, line = Math.round((R() * 2 - 1) * 8) * PITCH + (ax ? 1 : -1) * dir * (R() < 0.5 ? 3 : 7.5), s = (R() * 2 - 1) * 1000; this.cars.push({ x: ax ? s : line, z: ax ? line : s, ax: ax as 0 | 1, dir, sp: 11 + R() * 9, p: V() }); body.setColorAt(i, C.set(cols[Math.floor(R() * cols.length)]!)); }
    for (const m of [body, hl, tl]) { m.frustumCulled = false; this.world.scene.add(m); } body.castShadow = true;
    this.world.onTick(dt => { this.cars.forEach((c, i) => { const d = c.dir * c.sp * dt; if (c.ax) { c.x += d; if (Math.abs(c.x) > 1000) c.x = -Math.sign(c.x) * 1000; } else { c.z += d; if (Math.abs(c.z) > 1000) c.z = -Math.sign(c.z) * 1000; } c.p.set(c.x, 0, c.z); D.position.copy(c.p); D.scale.setScalar(c.dead ? 0 : 1); D.rotation.y = c.ax ? (c.dir > 0 ? -Math.PI / 2 : Math.PI / 2) : c.dir > 0 ? Math.PI : 0; D.updateMatrix(); for (const m of [body, hl, tl]) m.setMatrixAt(i, D.matrix); }); for (const m of [body, hl, tl]) m.instanceMatrix.needsUpdate = true; });
  }
  private lamps(night: number) {
    const P: [number, number, number][] = []; for (let a = -9; a <= 9; a++) for (let s = -26; s <= 26; s++) for (const e of [-1, 1]) { const t = s * 30 + 15; if (Math.abs(t) > CORE + 60 || Math.abs(((t % PITCH) + PITCH * 1.5) % PITCH - PITCH / 2) < 14) continue; P.push([a * PITCH + e * 13, t, e], [t, a * PITCH + e * 13, e * 2]); }
    const pole = new THREE.InstancedMesh(mergeGeometries([cyl(0.12, 0.18, 8, 6).translate(0, 4, 0), box(3, 0.15, 0.2).translate(-1.4, 8, 0)])!, std(0x35404a, 0.7, 0.4), P.length), bulb = new THREE.InstancedMesh(box(1.1, 0.15, 0.5).translate(-2.4, 7.88, 0), glow(0xffd9a0, 0.6 + night * 1.6), P.length), D = new THREE.Object3D();
    P.forEach(([x, z, e], i) => { D.position.set(x, 0, z); D.rotation.y = Math.abs(e) === 1 ? (e > 0 ? 0 : Math.PI) : e > 0 ? -Math.PI / 2 : Math.PI / 2; D.updateMatrix(); pole.setMatrixAt(i, D.matrix); bulb.setMatrixAt(i, D.matrix); }); for (const m of [pole, bulb]) { m.frustumCulled = false; this.world.scene.add(breakable(m, "soft")); }
  }
  /** Nearest car to a point, for collisions on the road. */
  bump(p: THREE.Vector3, r: number) { for (const c of this.cars) if (!c.dead && Math.abs(c.x - p.x) < r && Math.abs(c.z - p.z) < r) return c.p; return null; }

  private add(b: Box) { for (let i = Math.floor((b.x0 - 6) / PITCH); i <= Math.floor((b.x1 + 6) / PITCH); i++) for (let j = Math.floor((b.z0 - 6) / PITCH); j <= Math.floor((b.z1 + 6) / PITCH); j++) { const k = i + "," + j; (this.cells.get(k) ?? this.cells.set(k, []).get(k)!).push(b); } }
  private near(x: number, z: number): Box[] { const b = this.cells.get(Math.floor(x / PITCH) + "," + Math.floor(z / PITCH)) ?? []; if (x > FIELD.x1 + 400) return b; const m = this.airport.live.filter(o => x > o.x0 - 30 && x < o.x1 + 30 && z > o.z0 - 30 && z < o.z1 + 30); return m.length ? b.concat(m) : b; }
  /** Is there land here, not sea? */
  dry(x: number, z: number, m = 0) { return Math.hypot(x, z) < SHORE + m || paved(x, z) || (!!this.isle?.over(x, z) && this.isle.ground(x, z) > -3.5); }
  /** Behind the airport fence, where only aircraft may go. */
  secure(x: number, z: number) { return airside(x, z); }
  height(x: number, z: number, m = 5) { if (this.isle?.over(x, z)) return Math.max(0, this.isle.ground(x, z, m)); let h = 0; for (const b of this.near(x, z)) if (x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m) h = Math.max(h, b.h); return h; }
  /** Every solid whose cell touches a square of half-width m. */
  private around(x: number, z: number, m: number) { const s = new Set<Box>(); const e = m ? [-m, 0, m] : [0]; for (const a of e) for (const b of e) for (const o of this.near(x + a, z + b)) s.add(o); return s; }
  /** Trees knocked down no longer get in the way. */
  private clear(x: number, z: number, r: number) { for (let i = Math.floor((x - r) / PITCH); i <= Math.floor((x + r) / PITCH); i++) for (let j = Math.floor((z - r) / PITCH); j <= Math.floor((z + r) / PITCH); j++) { const k = i + "," + j, w = this.wood.get(k); if (w) this.wood.set(k, w.filter(t => Math.hypot(t.x - x, t.z - z) > r)); } }
  private trees(x: number, z: number, y: number, r: number) { let tall = 0; for (let i = Math.floor((x - 20) / PITCH); i <= Math.floor((x + 20) / PITCH); i++) for (let j = Math.floor((z - 20) / PITCH); j <= Math.floor((z + 20) / PITCH); j++) for (const t of this.wood.get(i + "," + j) ?? []) if (Math.abs(t.y - y) < 1.5 && Math.hypot(t.x - x, t.z - z) < r + t.s * 0.26) tall = Math.max(tall, t.s); return tall; }
  /** Trunks close enough to stop a rolling jet. */
  wooded(x: number, z: number, y: number) { return this.trees(x, z, y, 6) > 0; }
  /** Would a camera here be inside leaves? */
  leafy(x: number, z: number, y: number) { return this.trees(x, z, y, 3.5) > 0; }
  /** Highest solid at a point that is not above `from`. */
  private top(x: number, z: number, from: number) { let h = 0, flat = true, inside = false; for (const b of this.near(x, z)) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) { if (b.h > from) { if (b.y0 < from) inside = true; } else if (b.h > h) { h = b.h; flat = !!b.flat; } } return { h, flat, inside }; }
  /** Can the Turbokat stand here? All three wheels need level ground, and nothing may touch her wings. */
  spot(x: number, z: number, yaw: number, from: number): Spot {
    if (this.isle?.over(x, z)) { const I = this.isle, c = Math.cos(yaw), s = Math.sin(yaw), g = I.ground(x, z, 9), h = [[0, -6.4], [3.4, 1.2], [-3.4, 1.2]].map(([a, b]) => I.ground(x + a! * c + b! * s, z - a! * s + b! * c, 0)), y = Math.max(g, ...h); return y < -3 ? { y: -4, why: "Open water: hold C to go under", gap: 0, sea: true } : { y: Math.max(y, -2), why: Math.max(...h) - Math.min(...h) > 2.4 ? "Too steep to stand here" : I.home(x, z) ? "People live here: find a clearing" : I.wooded(x, z) ? "Trees in the way" : "", gap: 9, sea: false }; }
    const deck = this.hangar.deck(x, z, from); if (deck < -0.3) return { y: deck, why: "", gap: 0, sea: false };
    const c = Math.cos(yaw), s = Math.sin(yaw), W = [[0, -6.4], [3.4, 1.2], [-3.4, 1.2]].map(([a, b]) => this.top(x + a! * c + b! * s, z - a! * s + b! * c, from)), mid = this.top(x, z, from), y = Math.max(mid.h, ...W.map(w => w.h)), R = Math.hypot(x, z), no = (why: string, gap: number, sea = false): Spot => ({ y: sea ? -4 : y, why, gap, sea });
    if (y < 0.1 && R > SHORE - 8 && !paved(x, z)) return no("Open water: hold C to go under", 0, true);
    if (W.some(w => w.inside)) return no("Too close to a wall", 3); if (W.some(w => Math.abs(w.h - y) > 0.2)) return no("Not level here", 3); if (W.some(w => !w.flat)) return no("Not a flat surface", 3);
    for (const b of this.around(x, z, 12)) if (b.h > y + 0.7 && b.y0 < y + 6 && Math.hypot(x - clamp(x, b.x0, b.x1), z - clamp(z, b.z0, b.z1)) < 11.8) return no("Too tight for the wings", 3);
    const tall = this.trees(x, z, y, 11); if (tall) return no("Trees in the way", tall);
    if (y < 0.1 && !paved(x, z)) {
      const i = Math.floor(x / PITCH), j = Math.floor(z / PITCH), mx = x - (i + 0.5) * PITCH, mz = z - (j + 0.5) * PITCH, k = district((i + 0.5) * PITCH, (j + 0.5) * PITCH); if ((k === "park" && (i + j) % 2 === 0 && Math.hypot(mx, mz) < 40) || (k === "golf" && (i + j) % 3 === 0 && Math.hypot(mx + 24, mz + 24) < 26)) return no("That is a pond", 4);
      const lane = (a: number, b: number) => Math.abs(a - Math.round(a / PITCH) * PITCH) < 21 && Math.abs(Math.round(a / PITCH)) <= 9 && Math.abs(b) < 1012; if (lane(x, z) || lane(z, x)) return no("Traffic below", 8);
    } return { y, why: "", gap: 0, sea: false };
  }
  /** The nearest clear spot, spiralling out. */
  find(x: number, z: number, yaw: number, from: number, reach = 110): THREE.Vector3 | null { for (let r = 0; r <= reach; r += 5) for (let i = 0, n = r ? Math.ceil(r * 0.9) : 1; i < n; i++) { const a = i / n * 6.283, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, q = this.spot(X, Z, yaw, from); if (!q.why) return V(X, q.y, Z); } return null; }
  /** Push a circle out of anything solid between two heights. */
  shove(p: THREE.Vector3, r: number, lo: number, hi: number) { let hit = false; for (const b of this.around(p.x, p.z, r)) { if (b.h < lo || b.y0 > hi) continue; const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz); if (d >= r) continue; hit = true; if (d > 0.001) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; continue; } const o = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z], i = o.indexOf(Math.min(...o)); if (i === 0) p.x = b.x0 - r; else if (i === 1) p.x = b.x1 + r; else if (i === 2) p.z = b.z0 - r; else p.z = b.z1 + r; } return hit; }
  where(x: number, z: number, y: number) { if (this.isle?.over(x, z)) return "Emberwake Island"; if (Math.abs(x - PLACES.plant.p.x) < 165 && Math.abs(z - PLACES.plant.p.z) < 145) return PLACES.plant.name; if (y < -0.5) return "The hidden runway"; if (Math.hypot(x - MOUTH.x - 40, z - MOUTH.z) < 160) return "The junkyard. Home"; if (y > 5) return `Rooftop, ${Math.round(y)} m up`; if (y > 1) return "The Sea Port quay"; if (Math.hypot(x - PLACES.stadium.p.x, z - PLACES.stadium.p.z) < 100) return "Tideway Stadium"; if (paved(x, z)) return Math.abs(z + 1000) < 32 ? "Runway 27R, Megakat International" : Math.abs(z - 1260) < 32 ? "Runway 27L, Megakat International" : "Megakat International"; const k = district((Math.floor(x / PITCH) + 0.5) * PITCH, (Math.floor(z / PITCH) + 0.5) * PITCH); return k === "paved" ? (x < 0 ? "Megakat International" : z > 1000 ? "Breakers' Cove" : "The Sea Port") : { city: "City square", park: "Lantern Park", forest: "The Greenwold clearing", golf: "Larkmoor Golf Links", sand: "The beach" }[k]; }
  collide(p: THREE.Vector3, r: number): THREE.Vector3 | null {
    for (const b of this.near(p.x, p.z)) {
      if (p.y - r > b.h || p.y + r < b.y0) continue; const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz); if (d >= r) continue;
      if (d > 0.001) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; return V(dx / d, 0, dz / d); }
      const o = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z, b.h - p.y], i = o.indexOf(Math.min(...o)); if (i === 0) { p.x = b.x0 - r; return V(-1); } if (i === 1) { p.x = b.x1 + r; return V(1); } if (i === 2) { p.z = b.z0 - r; return V(0, 0, -1); } if (i === 3) { p.z = b.z1 + r; return V(0, 0, 1); } p.y = b.h + r; return V(0, 1);
    } return null;
  }
}

/** Skerry Light on its rock, with a sweeping beam. */
export function makeSkerry() {
  const rock = std(0x3a3f45, 0.1, 0.95), white = std(0xe8e4da, 0.05, 0.7), red = std(0xb83a2a, 0.1, 0.6), iron = std(0x2a3036, 0.8, 0.4), k = new Kit(); const R = seeded(9);
  for (let i = 0; i < 16; i++) { const a = R() * 6.28, r = R() * 28; k.add(rock, new THREE.DodecahedronGeometry(9 + R() * 11, 0), [Math.cos(a) * r, -4 + R() * 5, Math.sin(a) * r], [R() * 6, R() * 6, 0], [1.2, 0.8, 1]); }
  for (let i = 0; i < 5; i++) k.add(i % 2 ? red : white, cyl(6 - (i + 1) * 0.45, 6 - i * 0.45, 11, 28), [0, 12 + i * 11, 0]); k.add(iron, cyl(6, 6, 1, 28), [0, 62.5, 0]).add(iron, tor(5.9, 0.15, 30), [0, 64.6, 0], [Math.PI / 2, 0, 0]).add(iron, cone(4.6, 5, 20), [0, 73.5, 0]); for (let i = 0; i < 8; i++) k.add(iron, cyl(0.12, 0.12, 8, 6), [Math.cos(i * 0.785) * 3.7, 67, Math.sin(i * 0.785) * 3.7]);
  k.add(white, box(13, 8, 10), [14, 10, 6]).add(red, cone(10, 5, 4), [14, 16.5, 6], [0, Math.PI / 4, 0]); const obj = k.build(), lamp = new THREE.Mesh(sph(2), glow(0xffe2a0, 5)); lamp.position.y = 67; obj.add(lamp);
  const beam = new THREE.Group(), bm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: "varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: "varying vec3 p; void main(){ float t=p.z/900.; gl_FragColor=vec4(vec3(1.,.82,.5)*.16*pow(1.-t,2.),1.); }" }); for (const s of [0, Math.PI]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(46, 1.5, 900, 24, 1, true).rotateX(Math.PI / 2).translate(0, 0, 450), bm); m.rotation.y = s; beam.add(m); } beam.position.y = 67; obj.add(beam); return { obj, beam, lamp };
}

function addTrees(world: World, list: { x: number; y: number; z: number; s: number; pine: boolean }[], R: () => number) {
  const tint = (g: THREE.BufferGeometry, lo: number, hi: number, y0: number, y1: number) => { const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position!, c: number[] = [], a = new THREE.Color(lo), b = new THREE.Color(hi), m = new THREE.Color(); for (let i = 0; i < p.count; i++) { m.copy(a).lerp(b, clamp((p.getY(i) - y0) / (y1 - y0), 0, 1)); c.push(m.r, m.g, m.b); } q.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); q.deleteAttribute("uv"); return q; };
  const trunk = (h: number) => tint(new THREE.CylinderGeometry(0.03, 0.05, h, 4, 1, true).translate(0, h / 2, 0), 0x2a1c14, 0x4a3424, 0, h), cn = (r: number, y: number, h: number) => tint(new THREE.ConeGeometry(r, h, 7, 1, true).translate(0, y + h / 2, 0), 0x0d4527, 0x3a9a52, y, y + h), bl = (r: number, x: number, y: number, z: number) => tint(new THREE.IcosahedronGeometry(r, 0).translate(x, y, z), 0x1b5c22, 0x7cc242, y - r, y + r);
  const pine = mergeGeometries([trunk(0.25), cn(0.28, 0.14, 0.45), cn(0.2, 0.42, 0.34), cn(0.12, 0.68, 0.32)])!, leaf = mergeGeometries([trunk(0.4), bl(0.32, 0, 0.62, 0), bl(0.23, 0.22, 0.46, 0.08), bl(0.21, -0.18, 0.5, -0.14)])!, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
  const T = 540, tiles = new Map<string, typeof list>(), D = new THREE.Object3D(), C = new THREE.Color(), lod: { m: THREE.InstancedMesh; n: number }[] = []; for (const t of list) { const k = `${Math.floor(t.x / T)},${Math.floor(t.z / T)},${t.pine}`; (tiles.get(k) ?? tiles.set(k, []).get(k)!).push(t); }
  for (const ts of tiles.values()) { ts.sort(() => R() - 0.5); const m = new THREE.InstancedMesh(ts[0]!.pine ? pine : leaf, mat, ts.length); ts.forEach((t, i) => { D.position.set(t.x, t.y, t.z); D.rotation.y = R() * 6; D.scale.set(t.s * (0.85 + R() * 0.35), t.s, t.s * (0.85 + R() * 0.35)); D.updateMatrix(); m.setMatrixAt(i, D.matrix); const g = 0.75 + R() * 0.5; m.setColorAt(i, C.setRGB(g * (0.8 + R() * 0.5), g, g * 0.85)); }); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); world.scene.add(breakable(m, "soft")); lod.push({ m, n: ts.length }); }
  world.onTick((_, cam) => { for (const { m, n } of lod) { const c = m.boundingSphere!.center, d = Math.hypot(c.x - cam.position.x, c.z - cam.position.z); m.count = Math.ceil(n * clamp(1.45 - d / 1500, 0.25, 1)); m.castShadow = d < 700; } });
}
