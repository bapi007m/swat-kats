import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type P3 = [number, number, number];
export const std = (color: number, metalness = 0.5, roughness = 0.4, extra: object = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
export const glow = (hex: number, k = 3) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });

/** Collects primitives per material and merges them, so a detailed model stays cheap to draw. */
export class Kit {
  private m = new Map<THREE.Material, THREE.BufferGeometry[]>();
  add(mat: THREE.Material, g: THREE.BufferGeometry, p: P3 = [0, 0, 0], r: P3 = [0, 0, 0], s: P3 | number = 1) {
    const q = g.index ? g.toNonIndexed() : g.clone();
    for (const k of Object.keys(q.attributes)) if (k !== "position" && k !== "normal") q.deleteAttribute(k);
    const S = typeof s === "number" ? [s, s, s] : s;
    q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...S as P3)));
    (this.m.get(mat) ?? this.m.set(mat, []).get(mat)!).push(q); return this;
  }
  /** Add on both sides of the x = 0 plane. */
  pair(mat: THREE.Material, g: THREE.BufferGeometry, p: P3, r: P3 = [0, 0, 0], s: P3 | number = 1) {
    return this.add(mat, g, p, r, s).add(mat, g, [-p[0], p[1], p[2]], [r[0], -r[1], -r[2]], s);
  }
  build() {
    const G = new THREE.Group();
    for (const [mat, gs] of this.m) { const x = new THREE.Mesh(mergeGeometries(gs)!, mat); x.castShadow = !(mat instanceof THREE.MeshBasicMaterial); x.receiveShadow = x.castShadow; G.add(x); }
    return G;
  }
}
export const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
export const sph = (r: number, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b);
export const cyl = (a: number, b: number, h: number, s = 20) => new THREE.CylinderGeometry(a, b, h, s);
const cap = (r: number, h: number) => new THREE.CapsuleGeometry(r, h, 6, 14);
export const cone = (r: number, h: number, s = 14) => new THREE.ConeGeometry(r, h, s);
export const tor = (r: number, t: number, a = 28) => new THREE.TorusGeometry(r, t, 10, a);

/** Superellipse cross-sections joined along z: [z, halfWidth, halfHeight, y, exponent]. z must increase. */
export function loft(S: [number, number, number, number, number?][], seg = 28) {
  const P: number[] = [], I: number[] = [];
  S.forEach(([z, w, h, y, n = 2]) => {
    for (let j = 0; j < seg; j++) {
      const a = j / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 2 / n;
      P.push(w * Math.sign(c) * Math.abs(c) ** e, y + h * Math.sign(s) * Math.abs(s) ** e, z);
    }
  });
  for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < seg; j++) {
    const a = i * seg + j, b = i * seg + (j + 1) % seg, c = a + seg, d = b + seg; I.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** Flat plate from [x, z] outline, lying in the xz plane. */
export function plate(pts: [number, number][], t = 0.2) {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p)));
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelThickness: t * 0.45, bevelSize: t * 0.8, bevelSegments: 2 });
  g.rotateX(Math.PI / 2); g.translate(0, t / 2, 0); return g;
}
export const mir = (p: [number, number][]) => p.map(([x, z]) => [-x, z] as [number, number]);

const foeMats = () => ({ hull: std(0x2b2433, 0.8, 0.38), plate: std(0x5a4a66, 0.7, 0.42), rust: std(0x7a2f3a, 0.6, 0.45), hot: glow(0xff2f6e, 3.2), amber: glow(0xff8a2a, 3) });

/** Dart: a three-bladed interceptor drone. */
export function makeDart() {
  const m = foeMats(), k = new Kit();
  k.add(m.hull, loft([[-5, 0.05, 0.05, 0], [-3, 0.7, 0.55, 0, 3], [0, 1.1, 0.95, 0, 3], [3, 0.8, 0.8, 0, 3], [3.8, 0.5, 0.5, 0]]));
  const b: [number, number][] = [[0.8, -1], [5.2, 2.6], [5.6, 5], [3.6, 3.6], [0.8, 2.6]];
  for (const a of [Math.PI / 2, Math.PI / 2 + 2.094, Math.PI / 2 - 2.094]) { k.add(m.rust, plate(b, 0.26), [0, 0, 0], [0, 0, a]); k.add(m.hot, box(0.12, 0.34, 2.4), [Math.cos(a) * 5.35, Math.sin(a) * 5.35, 3.8], [0, 0, a]); }
  k.add(m.hot, sph(0.42), [0, 0.35, -3], [0, 0, 0], [1.2, 0.6, 1.4]).add(m.amber, new THREE.CircleGeometry(0.5, 18), [0, 0, 3.85]);
  return k.build();
}
/** Mauler: heavy twin-boom missile carrier. */
export function makeMauler() {
  const m = foeMats(), k = new Kit();
  k.add(m.hull, loft([[-7, 0.6, 0.5, 0, 4], [-5, 2.2, 1.5, 0, 4], [1, 2.8, 1.9, 0, 4], [6, 1.8, 1.4, 0, 4], [7, 1, 0.8, 0, 4]]));
  k.pair(m.plate, loft([[-6, 0.4, 0.4, 0, 3], [-4, 1.3, 1.3, 0, 3], [6, 1.3, 1.3, 0, 3], [8, 0.9, 0.9, 0, 3]]), [7, -0.6, 0]);
  k.add(m.rust, box(13, 0.5, 4), [0, 0.2, 1]).pair(m.rust, box(0.3, 3.4, 3), [7, 2, 6], [0.3, 0, -0.2]);
  k.pair(m.amber, new THREE.CircleGeometry(0.85, 20), [7, -0.6, 8.05]).add(m.hot, box(2.6, 0.28, 0.4), [0, 0.6, -6]);
  for (const x of [-1, 0, 1]) k.pair(m.plate, cyl(0.35, 0.35, 3), [4.4 + x * 0.1, -1.1, x * 0.2], [Math.PI / 2, 0, 0]);
  return k.build();
}
export const FORT = { x: 40, y: 27, z: 155 };
/** Sky fortress hull; its turrets, generators and core are separate targets. */
export function makeFortress() {
  const m = foeMats(), k = new Kit(), { x: X, y: Y, z: Z } = FORT;
  k.add(m.hull, loft([[-Z, 3, 3, 0], [-Z * 0.9, X * 0.4, Y * 0.42, 0], [-Z * 0.6, X * 0.8, Y * 0.8, 0], [-Z * 0.1, X, Y, 0], [Z * 0.4, X * 0.93, Y * 0.92, 0], [Z * 0.8, X * 0.55, Y * 0.6, 0], [Z, 5, 7, 0]], 40));
  for (let i = -5; i <= 5; i++) { const z = i * 24, q = Math.sqrt(1 - (z / Z) ** 2); k.add(i % 2 ? m.rust : m.plate, tor(1, 0.022, 44), [0, 0, z], [0, 0, 0], [X * q * 1.02, Y * q * 1.02, 60]); }
  k.add(m.plate, loft([[-60, 3, 2, 0, 4], [-40, 12, 8, 0, 4], [40, 14, 9, 0, 4], [60, 6, 4, 0, 4]]), [0, -Y - 2, 0]);
  k.add(m.plate, loft([[-22, 4, 3, 0, 4], [-10, 9, 8, 0, 4], [22, 9, 8, 0, 4], [30, 5, 5, 0, 4]]), [0, Y + 3, -20]).add(m.amber, box(18.6, 1.2, 26), [0, Y + 6, -14]);
  for (const s of [-1, 1]) { k.add(m.rust, box(34, 2, 26), [s * 50, 0, 95], [0, s * 0.3, 0]).add(m.rust, box(2.4, 34, 28), [0, s * 32, 118], [s * 0.25, 0, 0]); }
  for (const z of [-70, 60]) k.pair(m.plate, cyl(3, 5, 24), [X + 6, 0, z], [0, 0, Math.PI / 2]);
  for (let i = -4; i <= 4; i++) k.pair(m.hot, box(0.6, 1.4, 9), [X * Math.sqrt(1 - (i * 25 / Z) ** 2) * 0.985, 7, i * 25]);
  k.pair(m.plate, loft([[-14, 6, 6, 0], [0, 8, 8, 0], [16, 6, 6, 0]]), [58, 0, 105]).pair(m.amber, new THREE.CircleGeometry(5.4, 28), [58, 0, 121.1]);
  return k.build();
}
export function makeEmitter() {
  const m = foeMats(); return new Kit().add(m.plate, sph(6), [0, 0, 0], [0, 0, 0], [1, 0.7, 1]).add(m.hot, tor(8, 0.7, 36), [0, 0, 0], [Math.PI / 2, 0, 0]).add(m.hot, sph(3.4), [0, 3.4, 0]).add(m.hot, sph(3.4), [0, -3.4, 0]).build();
}
export function makeTurret() {
  const m = foeMats(); return new Kit().add(m.plate, sph(4), [0, 0, 0], [0, 0, 0], [1, 0.8, 1]).pair(m.hull, cyl(0.6, 0.7, 9), [1.4, 0.6, -5], [Math.PI / 2, 0, 0]).add(m.hot, box(2, 0.7, 0.6), [0, 1.8, -3]).build();
}
export function makeCore() {
  const m = foeMats(); return new Kit().add(m.amber, new THREE.IcosahedronGeometry(8, 1)).add(m.hull, tor(11, 1.6, 36), [0, 0, 0], [Math.PI / 2, 0, 0]).add(m.hull, tor(11, 1.2, 36), [0, 0, 0], [0, 0.8, 0]).build();
}
/** Coilwyrm: machine serpent head and one body segment. */
export function makeWyrmHead() {
  const m = foeMats(), k = new Kit();
  k.add(m.hull, loft([[-26, 2, 1.4, 2, 3], [-18, 7, 4.5, 2.4, 3], [-6, 11, 7, 3, 3], [8, 12, 10, 1, 3], [16, 9, 9, 0]]));
  k.add(m.plate, loft([[-22, 2, 1, -5, 3], [-12, 7, 2.4, -6.4, 3], [6, 9, 3, -6, 3], [10, 6, 2, -5, 3]]), [0, 0, 0], [0.12, 0, 0]);
  k.pair(m.hot, sph(1.7), [7.4, 6.4, -9], [0, 0.5, 0], [0.7, 0.7, 2]).add(m.amber, sph(3.6), [0, -2.4, -9], [0, 0, 0], [1.4, 0.7, 2]);
  for (let i = 0; i < 6; i++) k.pair(m.plate, cone(0.7, 4), [2 + i * 1, -2.2, -21 + i * 3], [Math.PI, 0, 0]);
  k.pair(m.rust, cone(2.4, 26), [9, 9, 12], [1.25, 0, -0.35]).pair(m.rust, cone(1.8, 18), [12, 2, 12], [1.35, 0, -0.8]).add(m.rust, cone(2, 18), [0, 12, 10], [1.1, 0, 0]);
  return k.build();
}
export function makeWyrmSeg(s: number, node: boolean) {
  const m = foeMats(), k = new Kit();
  k.add(m.hull, loft([[-11, 7 * s, 7 * s, 0], [-6, 9.5 * s, 9 * s, 0, 3], [5, 9.5 * s, 9 * s, 0, 3], [10, 6 * s, 6 * s, 0]]));
  k.add(m.plate, tor(9.6 * s, 1.2, 30), [0, 0, 0]).add(m.rust, cone(2.2 * s, 13 * s, 5), [0, 13 * s, 3], [0.6, 0, 0]).pair(m.rust, cone(1.4 * s, 10 * s, 5), [11 * s, 3, 3], [0.6, 0, -1.2]);
  if (!node) k.add(m.hot, tor(8.2 * s, 0.4, 30), [0, 0, -7]);
  return k.build();
}
export function makeNode() { return new Kit().add(glow(0xffb030, 3), new THREE.IcosahedronGeometry(4.6, 1)).add(std(0x5a4a66, 0.8, 0.3), tor(5.6, 0.9, 30), [0, 0, 0], [Math.PI / 2, 0, 0]).build(); }

export interface Rig { root: THREE.Group; torso: THREE.Group; legs: THREE.Group[]; arms: THREE.Group[]; tail?: THREE.Group; muzzle: THREE.Object3D; head: THREE.Group }

/** Talon (red panda pilot) and Wrecker (badger gunner). Facing -z, feet at y = 0. */
export function makeHero(who: "pim" | "brannock"): Rig {
  const pim = who === "pim", B = pim ? 1 : 1.28;
  const fur = std(pim ? 0xb4481c : 0x6d7078, 0, 0.85), pale = std(0xf3e8d8, 0, 0.85), dk = std(pim ? 0x3a1a12 : 0x24262b, 0, 0.8);
  const suit = std(pim ? 0x0d6d78 : 0x7a3f1f, 0.15, 0.6), arm = std(pim ? 0xe9e3d3 : 0x2f5d50, 0.5, 0.35), cop = std(0xc8703a, 0.9, 0.3), eye = std(0x14100e, 0.2, 0.1), lens = std(0x08222a, 0.9, 0.08, { emissive: pim ? 0x1a8896 : 0x8a4a10, emissiveIntensity: 0.8 }), hot = glow(pim ? 0x4ff0ff : 0xffa040, 3), steel = std(0x2a3036, 0.85, 0.35);
  const root = new THREE.Group(), torso = new Kit()
    .add(suit, cap(0.46 * B, 0.5), [0, 1.35, 0], [0, 0, 0], [1, 1, 0.8]).add(arm, loft([[-0.42 * B, 0.3 * B, 0.28, 1.6, 3], [0, 0.52 * B, 0.36, 1.58, 3], [0.38 * B, 0.36 * B, 0.3, 1.6, 3]]))
    .add(cop, tor(0.46 * B, 0.06), [0, 1.05, 0], [Math.PI / 2, 0, 0], [1, 0.82, 1]).add(steel, box(0.6 * B, 0.62, 0.3), [0, 1.55, 0.48 * B]).pair(hot, box(0.07, 0.4, 0.05), [0.18, 1.55, 0.66 * B])
    .pair(arm, sph(0.25 * B), [0.55 * B, 1.8, 0]).add(cop, cyl(0.3, 0.34, 0.12), [0, 2.0, 0]).build() as THREE.Group;
  const hk = new Kit().add(fur, sph(0.5), [0, 0.38, 0], [0, 0, 0], [1.08, 0.94, 0.95]).add(pale, sph(0.27), [0, 0.24, -0.4], [0, 0, 0], [1.05, 0.72, 1]).add(eye, sph(0.09), [0, 0.33, -0.67], [0, 0, 0], [1.2, 0.8, 0.8]);
  if (pim) hk.pair(pale, sph(0.17), [0.32, 0.24, -0.28]).pair(fur, cone(0.2, 0.34), [0.36, 0.86, 0.02], [0, 0, -0.35]).pair(pale, cone(0.13, 0.24), [0.36, 0.84, -0.09], [0, 0, -0.35]);
  else hk.add(pale, sph(0.17), [0, 0.62, -0.24], [0.5, 0, 0], [0.8, 0.5, 2.0]).pair(dk, sph(0.17), [0.25, 0.46, -0.32], [0, 0, 0], [0.7, 1.1, 0.8]).pair(dk, sph(0.15), [0.42, 0.74, 0.05]).pair(pale, sph(0.09), [0.43, 0.77, -0.05]);
  hk.pair(lens, sph(0.155), [0.21, 0.48, -0.4], [0, 0, 0], [1, 0.85, 0.6]).pair(cop, tor(0.155, 0.035, 20), [0.21, 0.48, -0.44]).add(steel, tor(0.5, 0.045), [0, 0.5, 0], [Math.PI / 2 - 0.08, 0, 0], [1.06, 0.95, 1.6]);
  const head = hk.build(); head.position.y = 2.02; torso.add(head); root.add(torso);
  const legs = [-1, 1].map(s => { const l = new Kit().add(suit, cap(0.19 * B, 0.36), [0, -0.3, 0]).add(arm, cap(0.17 * B, 0.2), [0, -0.68, 0]).add(steel, box(0.32 * B, 0.2, 0.52), [0, -0.86, -0.08]).build(); l.position.set(s * 0.24 * B, 0.96, 0); root.add(l); return l; });
  const muzzle = new THREE.Object3D();
  const arms = [-1, 1].map(s => {
    const k = new Kit().add(suit, cap(0.14 * B, 0.3), [0, 0, -0.22], [Math.PI / 2, 0, 0]).add(arm, cap(0.15 * B, 0.2), [0, 0, -0.62], [Math.PI / 2, 0, 0]).add(dk, sph(0.15 * B), [0, 0, -0.84]);
    if (pim) k.add(steel, box(0.13, 0.22, 0.6), [0, 0.08, -1.05]).add(hot, box(0.05, 0.05, 0.5), [0, 0.2, -1.08]);
    else if (s > 0) k.add(steel, box(0.3, 0.34, 1.3), [-0.25, 0.05, -1.05]).pair(steel, cyl(0.1, 0.1, 0.7), [0.09, 0.1, -1.9], [Math.PI / 2, 0, 0]).add(hot, box(0.34, 0.06, 0.6), [-0.25, 0.24, -1.1]);
    const a = k.build(); a.position.set(s * 0.52 * B, 1.68, 0); a.rotation.y = s * (pim ? 0.22 : 0.4); torso.add(a); return a;
  });
  muzzle.position.set(0, 1.7, -1.5); torso.add(muzzle);
  const tk = new Kit(); // ringed tail for Talon, stub for Wrecker
  if (pim) for (let i = 0; i < 7; i++) tk.add(i % 2 ? pale : fur, sph(0.2 + Math.sin(i / 6 * 3.1) * 0.08), [0, Math.sin(i * 0.35) * 0.35, 0.15 + i * 0.22]); else tk.add(fur, sph(0.2), [0, 0, 0.2]);
  const tail = tk.build(); tail.position.set(0, 0.98, 0.32 * B); root.add(tail);
  return { root, torso, legs, arms, tail, muzzle, head };
}

/** Clockwork infantry. */
export function makeHusk(kind: "crawler" | "trooper" | "brute"): Rig {
  const m = foeMats(), root = new THREE.Group(), muzzle = new THREE.Object3D(); let torso: THREE.Group, legs: THREE.Group[] = [], arms: THREE.Group[] = [];
  if (kind === "crawler") {
    torso = new Kit().add(m.hull, sph(0.62), [0, 0.75, 0], [0, 0, 0], [1, 0.62, 1.2]).add(m.rust, sph(0.5), [0, 0.95, 0.15], [0, 0, 0], [1, 0.6, 1.1]).add(m.hot, sph(0.2), [0, 0.78, -0.68], [0, 0, 0], [1.7, 0.6, 0.8]).pair(m.plate, cone(0.09, 0.6), [0.2, 0.55, -0.9], [-1.5, 0, 0]).build();
    for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, l = new Kit().add(m.plate, cap(0.06, 0.6), [s * 0.35, 0.2, 0], [0, 0, -s * 1.0]).add(m.plate, cone(0.07, 0.9), [s * 0.72, -0.05, 0], [Math.PI, 0, 0]).build(); l.position.set(s * 0.45, 0.5, (Math.floor(i / 2) - 1) * 0.42); root.add(l); legs.push(l); }
  } else {
    const b = kind === "brute" ? 1.75 : 1;
    torso = new Kit().add(m.hull, loft([[-0.32 * b, 0.36 * b, 0.4 * b, 1.55 * b, 3], [0, 0.55 * b, 0.52 * b, 1.55 * b, 3], [0.34 * b, 0.4 * b, 0.42 * b, 1.55 * b, 3]])).add(m.plate, cyl(0.2 * b, 0.28 * b, 0.4 * b), [0, 1.0 * b, 0])
      .add(m.hot, sph(0.16 * b), [0, 1.55 * b, -0.32 * b]).add(m.plate, sph(0.27 * b), [0, 2.2 * b, 0], [0, 0, 0], [0.9, 1.05, 1]).add(m.hot, box(0.36 * b, 0.08 * b, 0.1), [0, 2.24 * b, -0.25 * b]).pair(m.rust, sph(0.27 * b), [0.62 * b, 1.88 * b, 0]).build();
    if (kind === "brute") torso.add(new Kit().pair(m.rust, cone(0.2, 1), [0.5, 4.3, 0], [0, 0, -0.5]).add(m.rust, box(1.6, 1.5, 0.3), [0, 2.7, -0.75]).build());
    legs = [-1, 1].map(s => { const l = new Kit().add(m.plate, cap(0.12 * b, 0.4 * b), [0, -0.3 * b, 0]).add(m.hull, box(0.26 * b, 0.4 * b, 0.32 * b), [0, -0.72 * b, 0]).build(); l.position.set(s * 0.26 * b, 0.95 * b, 0); root.add(l); return l; });
    arms = [-1, 1].map(s => { const a = new Kit().add(m.plate, cap(0.11 * b, 0.5 * b), [0, 0, -0.35 * b], [Math.PI / 2, 0, 0]).add(kind === "brute" ? m.rust : m.hull, box(0.26 * b, 0.26 * b, 0.8 * b), [0, 0, -0.95 * b]).add(m.hot, box(0.12, 0.12, 0.1), [0, 0, -1.38 * b]).build(); a.position.set(s * 0.6 * b, 1.7 * b, 0); a.rotation.y = s * 0.2; torso.add(a); return a; });
    muzzle.position.set(0, 1.7 * b, -1.4 * b);
  }
  root.add(torso); torso.add(muzzle); return { root, torso, legs, arms, muzzle, head: torso };
}
/** Warden: the Foundry's walking siege engine. */
export function makeWarden(): Rig {
  const m = foeMats(), root = new THREE.Group(), muzzle = new THREE.Object3D();
  const torso = new Kit().add(m.hull, loft([[-2, 1.6, 1.4, 5.6, 4], [-0.5, 2.7, 1.9, 5.8, 4], [1.8, 2.3, 1.7, 5.8, 4]])).add(m.rust, loft([[-2.4, 1.2, 0.5, 6.7, 4], [0, 2.4, 0.6, 7.3, 4], [2, 1.9, 0.5, 7.2, 4]])).add(m.amber, sph(0.85), [0, 5.5, -1.9]).add(m.hull, tor(1.05, 0.2), [0, 5.5, -1.85])
    .pair(m.hot, box(0.6, 0.2, 0.2), [0.7, 6.9, -2.35], [0, 0, 0.25]).pair(m.plate, cyl(0.4, 0.5, 2.4), [1.3, 8.3, 1.3]).pair(m.amber, new THREE.CircleGeometry(0.34, 18).rotateX(-Math.PI / 2), [1.3, 9.52, 1.3]).pair(m.plate, sph(1.15), [3.1, 6.3, 0]).add(m.plate, cyl(0.9, 1.2, 1.3), [0, 3.9, 0]).build();
  const legs = [-1, 1].map(s => { const l = new Kit().add(m.plate, cap(0.55, 1.2), [0, -0.9, 0]).add(m.hull, loft([[-0.8, 0.6, 0.9, -2.3, 4], [0.7, 0.7, 1, -2.3, 4]])).add(m.rust, box(1.7, 0.6, 2.5), [0, -3.4, -0.2]).build(); l.position.set(s * 1.4, 3.7, 0); root.add(l); return l; });
  const arms = [-1, 1].map(s => { const k = new Kit().add(m.plate, cap(0.5, 1.4), [0, -0.3, -0.8], [Math.PI / 2, 0, 0]); if (s < 0) k.add(m.rust, box(1.9, 1.9, 2.2), [0, -0.4, -2.7]).add(m.hot, box(2, 0.2, 1.4), [0, -0.4, -2.8]); else { k.add(m.hull, cyl(0.75, 0.75, 1.6), [0, -0.3, -2.2], [Math.PI / 2, 0, 0]); for (let i = 0; i < 6; i++) k.add(m.plate, cyl(0.15, 0.15, 2.4), [Math.cos(i * 1.047) * 0.45, -0.3 + Math.sin(i * 1.047) * 0.45, -4], [Math.PI / 2, 0, 0]); k.add(m.hot, tor(0.62, 0.08), [0, -0.3, -3.2]); } const a = k.build(); a.position.set(s * 3.3, 5.9, 0); torso.add(a); return a; });
  muzzle.position.set(3.3, 5.6, -5.3); torso.add(muzzle); root.add(torso); return { root, torso, legs, arms, muzzle, head: torso };
}
/** Regent Umbra's bust, for radio messages only: a masked clockwork owl. */
export function makeUmbra() {
  const m = foeMats(), mask = std(0xd8c9b0, 0.4, 0.35);
  return new Kit().add(m.hull, cap(0.75, 0.6), [0, 1.1, 0.1]).add(m.rust, tor(0.7, 0.22), [0, 1.75, 0.05], [Math.PI / 2, 0, 0]).add(m.hull, sph(0.62), [0, 2.4, 0]).pair(mask, cyl(0.3, 0.34, 0.12, 28), [0.27, 2.48, -0.5], [Math.PI / 2, 0, 0.0]).pair(m.hot, sph(0.13), [0.27, 2.48, -0.58]).add(m.amber, cone(0.1, 0.34), [0, 2.26, -0.66], [-2.6, 0, 0]).pair(m.rust, cone(0.14, 0.7), [0.42, 3.02, 0], [0, 0, -0.5]).build();
}

/** Stinger: a small suicide drone, all nose and warhead. */
export function makeStinger() {
  const m = foeMats(), k = new Kit();
  k.add(m.amber, cone(0.9, 2.6).rotateX(-Math.PI / 2), [0, 0, -3.2]).add(m.hull, loft([[-2, 1, 1, 0], [0, 1.2, 1.2, 0, 3], [3, 0.6, 0.6, 0]]));
  for (let i = 0; i < 4; i++) k.add(m.rust, plate([[0.6, 0], [3.2, 2.6], [3.2, 4], [0.6, 2.8]], 0.18), [0, 0, 0], [0, 0, i * Math.PI / 2 + 0.785]);
  return k.add(m.hot, new THREE.CircleGeometry(0.5, 16), [0, 0, 3.05]).build();
}
/** Lancer: a hovering beam platform wrapped around one long emitter. */
export function makeLancer() {
  const m = foeMats(), k = new Kit();
  k.add(m.plate, cyl(0.7, 1.1, 15), [0, 0, -2], [-Math.PI / 2, 0, 0]).add(m.hot, sph(0.95), [0, 0, -9.8]).add(m.hull, sph(3), [0, 0, 3], [0, 0, 0], [1.1, 0.9, 1.2]);
  for (const z of [-6, -3.2]) k.add(m.rust, tor(1.9, 0.28), [0, 0, z]);
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + Math.PI / 2, x = Math.cos(a) * 6, y = Math.sin(a) * 6; k.add(m.plate, cap(0.35, 5), [x / 2, y / 2, 3], [0, 0, a - Math.PI / 2]).add(m.hull, tor(1.7, 0.4), [x, y, 3]).add(m.amber, new THREE.CircleGeometry(1.2, 20), [x, y, 3.1]); }
  return k.build();
}
/** Hive: a carrier built like a hanging lantern that launches Stingers. */
export function makeHive() {
  const m = foeMats(), k = new Kit();
  k.add(m.hull, loft([[-16, 3, 2.5, 0, 3], [-10, 9, 7, 0, 3], [6, 11, 8, 0, 3], [16, 5, 4, 0, 3]])).pair(m.rust, plate([[8, -8], [22, 2], [23, 12], [9, 9]], 0.8), [0, 1, 0]);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) k.pair(m.amber, cyl(1.15, 1.15, 0.4, 6), [10.2 - r * 0.7, -2.6 + r * 2.7, -8 + i * 3.1 + (r % 2) * 1.5], [0, 0, Math.PI / 2]);
  k.pair(m.plate, tor(3.2, 0.7), [15, 1, 9]).pair(m.hot, new THREE.CircleGeometry(2.6, 24), [15, 1, 9.2]).add(m.plate, sph(3), [0, 7.5, 2], [0, 0, 0], [1, 0.8, 1.8]).add(m.hot, box(3.4, 0.5, 0.4), [0, 8, -3]);
  return k.build();
}
/** Snare mine: drifts in the canyon and bursts when the jet comes near. */
export function makeMine() {
  const m = foeMats(), k = new Kit().add(m.hull, new THREE.IcosahedronGeometry(3, 1)).add(m.hot, tor(3.1, 0.25), [0, 0, 0], [Math.PI / 2, 0, 0]).add(m.amber, sph(0.9), [0, 3, 0]);
  for (let i = 0; i < 6; i++) k.add(m.rust, cone(0.5, 2.4), [Math.cos(i * 1.047) * 4, 0, Math.sin(i * 1.047) * 4], [0, -i * 1.047, -Math.PI / 2]);
  return k.build();
}
/** Mercy airship: a friendly cargo ship, cream and blue with a lit gondola. */
export function makeMercy() {
  const cream = std(0xf0e6d2, 0.1, 0.55), blue = std(0x2c6fae, 0.2, 0.45), steel = std(0x4a545e, 0.7, 0.4), warm = glow(0xffc870, 2), k = new Kit();
  k.add(cream, loft([[-44, 0.5, 0.5, 0], [-38, 6, 6, 0], [-22, 12, 12, 0], [4, 14, 14, 0], [28, 9.5, 9.5, 0], [44, 2.5, 2.5, 0]], 36));
  for (const z of [-20, 4, 24]) k.add(blue, tor(1, 0.06, 40), [0, 0, z], [0, 0, 0], z === 4 ? [13.9, 13.9, 26] : z < 0 ? [12.2, 12.2, 26] : [10.6, 10.6, 26]);
  k.add(blue, box(30, 0.8, 11), [0, 0, 38]).add(blue, box(0.8, 30, 11), [0, 0, 38]).add(steel, loft([[-17, 1.5, 1.5, -16, 4], [-12, 3.6, 2.6, -16, 4], [12, 3.6, 2.6, -16, 4], [16, 2, 1.6, -16, 4]])).pair(warm, box(0.2, 1, 20), [3.65, -15.6, 0]);
  return k.pair(steel, cyl(1.6, 1.3, 7), [13, -11, 12], [Math.PI / 2, 0, 0]).pair(glow(0x6fe9f7, 2.5), new THREE.CircleGeometry(1.1, 20), [13, -11, 15.6]).build();
}
/** Ironcrawl rolling stock, resting on y = 0 and facing -z. */
export function makeTrain(kind: "engine" | "gun" | "rocket") {
  const m = foeMats(), k = new Kit(), L = kind === "engine" ? 24 : 15;
  k.add(m.hull, box(13, 3, L * 2), [0, 4.5, 0]); for (let i = -2; i <= 2; i++) k.pair(m.plate, cyl(2.5, 2.5, 1.6, 24), [6.6, 2.5, i * L * 0.38], [0, 0, Math.PI / 2]).pair(m.rust, cyl(1, 1, 1.9), [6.7, 2.5, i * L * 0.38], [0, 0, Math.PI / 2]);
  if (kind === "engine") {
    k.add(m.hull, loft([[-22, 5, 5, 12, 3], [-18, 7, 7, 13, 3], [8, 7.4, 7.4, 13, 3], [10, 7, 7, 13, 3]])).add(m.rust, box(15, 19, 13), [0, 15, 16]).add(m.hot, box(15.2, 2, 8), [0, 20, 15]);
    k.pair(m.plate, plate([[0, -14], [9, 0], [9, 5], [0, 3]], 9), [0, 5, -22]).add(m.amber, cyl(3.4, 3.4, 0.6, 28), [0, 13, -22.4], [Math.PI / 2, 0, 0]).add(m.plate, tor(3.8, 0.7), [0, 13, -22.4]);
    for (const z of [-13, -5, 3]) k.add(m.plate, cyl(1.7, 1.2, 7), [0, 22.5, z]).add(m.amber, new THREE.CircleGeometry(1.3, 18).rotateX(-Math.PI / 2), [0, 26.1, z]).add(m.rust, tor(7.4, 0.5, 30), [0, 13, z]);
  } else {
    k.add(m.plate, loft([[-14, 6, 5, 10, 5], [14, 6, 5, 10, 5]])).add(m.plate, box(11, 9, 28), [0, 10, 0]).pair(m.hot, box(0.4, 1, 22), [6.1, 11, 0]);
    if (kind === "gun") k.add(m.rust, sph(5), [0, 15, 0], [0, 0, 0], [1, 0.7, 1]).pair(m.hull, cyl(0.8, 1, 13), [2, 18, -6], [-Math.PI / 2 + 0.35, 0, 0]);
    else for (let i = -1; i <= 1; i++) k.pair(m.rust, cyl(1.7, 1.7, 9), [2.7, 17, i * 8], [-0.6, 0, 0]).pair(m.amber, sph(1.3), [2.7, 20.9, i * 8 - 2.7]);
  }
  return k.build();
}
export function makeDome() { return new Kit().add(std(0xe6d3b3, 0, 0.8), sph(9, 24, 12), [0, 0, 0], [0, 0, 0], [1, 0.8, 1]).add(glow(0xffc870, 1.6), box(3, 4, 18.2), [0, 2, 0]).add(std(0x2c6fae, 0.3, 0.5), cyl(1, 1, 5), [0, 8.5, 0]).build(); }
