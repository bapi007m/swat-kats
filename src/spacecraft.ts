import * as THREE from "three";
import { Kit, box, cone, cyl, glow, loft, plate, sph, std, tor } from "./core/models";

/** Things in space that can be hit: rocks, satellites, an old station, traffic and raiders. All face -z. */
const HP = Math.PI / 2;
const mats = () => ({ white: std(0xe4e6ea, 0.25, 0.5), foil: std(0xd9a13a, 0.85, 0.35), dark: std(0x23262d, 0.6, 0.5), steel: std(0x9aa1ab, 0.9, 0.35), cell: std(0x14306e, 0.6, 0.25, { emissive: 0x0a2050, emissiveIntensity: 0.5 }), red: std(0xb01820, 0.3, 0.45), blue: glow(0x5cc8ff, 2.4), warm: glow(0xffc070, 2), hot: glow(0xff4a30, 2.6) });

/** A few lumpy rocks shared by the whole belt. */
export function rocks() {
  return [3, 11, 23, 37].map(seed => { const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position!, v = new THREE.Vector3(), w = (x: number, y: number, z: number) => Math.sin(x * 1.7 + seed) * Math.cos(y * 2.1 - seed * 0.7) + Math.sin(z * 2.6 + seed * 1.3) * 0.6; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const k = 0.84 + w(v.x * 1.4, v.y * 1.4, v.z * 1.4) * 0.17 + w(v.y * 4, v.z * 4, v.x * 4) * 0.05 - Math.max(0, 0.42 - v.distanceTo(new THREE.Vector3(Math.sin(seed), 0.5, Math.cos(seed)).normalize())) * 0.5; p.setXYZ(i, v.x * k * 1.12, v.y * k * 0.88, v.z * k); } g.computeVertexNormals(); return g; });
}
export function makeSatellite(kind: number) {
  const m = mats(), k = new Kit(), wing = (x: number, w: number, n: number) => { for (let i = 0; i < n; i++) { k.pair(m.cell, box(w * 0.92, 0.12, 4.4), [x + i * w, 0, 0]).pair(m.steel, box(w, 0.08, 0.16), [x + i * w, 0, 0]); for (const z of [-1.4, 0, 1.4]) k.pair(m.steel, box(w * 0.92, 0.14, 0.05), [x + i * w, 0, z]); } k.pair(m.steel, cyl(0.12, 0.12, x), [x / 2, 0, 0], [0, 0, HP]); }, dish = (r: number, p: [number, number, number], a: number) => k.add(m.white, new THREE.SphereGeometry(r, 26, 10, 0, 6.2832, 0, 0.95).scale(1, 0.7, 1), p, [a + Math.PI, 0, 0]).add(m.steel, cyl(0.06, 0.06, r), [p[0], p[1] + Math.cos(a) * r * 0.2, p[2]], [a, 0, 0]);
  if (kind === 0) { k.add(m.foil, box(3, 3.4, 3)).add(m.white, box(3.1, 0.5, 3.1), [0, 1.8, 0]).add(m.warm, sph(0.16), [0, 2.4, 0]); wing(3.6, 3.4, 3); dish(2, [0, -1.8, -1.6], 0.5); }
  else if (kind === 1) { k.add(m.white, cyl(1.5, 1.5, 7, 28), [0, 0, 0], [HP, 0, 0]).add(m.foil, cyl(1.55, 1.7, 2.4, 28), [0, 0, 2.6], [HP, 0, 0]).add(m.dark, cyl(1.4, 1.4, 0.1, 28), [0, 0, -3.52], [HP, 0, 0]).add(m.white, box(2.4, 0.1, 2.4), [0, 1.8, -4], [0.8, 0, 0]).add(m.blue, tor(1.52, 0.05), [0, 0, -1.4]); wing(3.4, 2.6, 2); }
  else if (kind === 2) { k.add(m.steel, sph(1.6, 24, 16)).add(m.foil, tor(1.62, 0.12, 30), [0, 0, 0], [HP, 0, 0]).add(m.hot, sph(0.16), [0, 0, -1.65]); for (let i = 0; i < 4; i++) k.add(m.steel, cyl(0.04, 0.06, 7), [i % 2 ? 1.6 : -1.6, i > 1 ? 1.4 : -1.4, 3.6], [HP + (i > 1 ? -0.35 : 0.35), 0, i % 2 ? -0.35 : 0.35]); }
  else { k.add(m.foil, cyl(1.4, 1.8, 4, 8)).add(m.dark, cyl(1.2, 1.2, 0.4, 8), [0, 2.2, 0]).add(m.blue, sph(0.2), [0, -2.2, 0]); dish(3, [0, 3.4, 0], 0); wing(3, 3, 2); }
  const g = k.build(); g.scale.setScalar(2.2); g.traverse(o => { o.castShadow = false; }); return g;
}
/** Two turning rings on a long spine. Nobody has lived here for years. */
export function makeStation() {
  const m = mats(), k = new Kit(), r = new Kit(), g = new THREE.Group(); k.add(m.white, cyl(5, 5, 74, 28), [0, 0, 0], [HP, 0, 0]).add(m.foil, cyl(5.3, 5.3, 8, 28), [0, 0, 18], [HP, 0, 0]).add(m.dark, cyl(6.6, 5, 8, 28), [0, 0, 38], [HP, 0, 0]).add(m.steel, cyl(2, 5, 9, 28), [0, 0, -41], [-HP, 0, 0]).add(m.blue, tor(5.2, 0.2, 40), [0, 0, -26]).add(m.blue, tor(5.2, 0.2, 40), [0, 0, 30]);
  for (const z of [-22, 28]) { k.pair(m.steel, cyl(0.5, 0.5, 46), [28, 0, z], [0, 0, HP]); for (let i = 0; i < 4; i++) k.pair(m.cell, box(9, 0.3, 17), [16 + i * 10.4, 0, z]).pair(m.steel, box(9.4, 0.4, 0.4), [16 + i * 10.4, 0, z]); }
  r.add(m.white, tor(27, 3.2, 72)).add(m.dark, tor(27, 3.26, 72), [0, 0, 0], [0, 0, 0], [1, 1, 0.35]); for (let i = 0; i < 6; i++) { const a = i * 1.047; r.add(m.steel, cyl(1, 1, 24), [Math.cos(a) * 14, Math.sin(a) * 14, 0], [0, 0, a + HP]); } for (let i = 0; i < 36; i++) { const a = i / 36 * 6.283; if (i % 5) r.add(m.warm, box(0.4, 1.7, 0.7), [Math.cos(a) * 30.1, Math.sin(a) * 30.1, 0], [0, 0, a]); }
  const ring = r.build(); ring.position.z = 2; g.add(k.build(), ring); g.traverse(o => { o.castShadow = false; }); return { obj: g, ring };
}
export function makeShuttle() {
  const m = mats(), k = new Kit(); k.add(m.white, loft([[-13, 0.4, 0.4, -0.4], [-11, 1.7, 1.4, 0], [-7, 2.5, 2.4, 0.3, 3], [9, 2.6, 2.5, 0.3, 3], [12, 2.4, 2.3, 0.4, 3]], 30)).add(m.dark, loft([[-12.4, 0.8, 0.5, -0.7], [-7, 2.3, 0.9, -1.4, 3], [11, 2.5, 0.9, -1.5, 3]], 24)).pair(m.white, plate([[1, -4], [9, 7], [9, 10], [1, 10]], 0.4), [0, -1, 0]).pair(m.dark, plate([[1, -4.4], [9.2, 6.6], [9.2, 7.6], [1, -2.6]], 0.5), [0, -1.05, 0]).add(m.white, plate([[0, 3], [7, 9], [7, 12], [0, 11]], 0.4), [0, 2, 0], [0, 0, HP]).add(m.dark, box(2.6, 0.9, 0.9), [0, 1.7, -8.6], [0.5, 0, 0]);
  for (const [x, y] of [[0, 1.7], [1.2, -0.2], [-1.2, -0.2]] as const) k.add(m.steel, cyl(0.6, 1, 1.8), [x, y, 12.6], [-HP, 0, 0]).add(m.blue, cyl(0.7, 0.7, 0.1), [x, y, 13.4], [HP, 0, 0]); return k.build();
}
export function makeFreighter() {
  const m = mats(), k = new Kit(); k.add(m.steel, box(3, 3, 60)).add(m.dark, box(9, 8, 10), [0, 1, -33]).add(m.warm, box(7, 1, 0.3), [0, 3, -38.1]).add(m.dark, box(14, 10, 10), [0, 0, 32]).add(m.red, box(9.2, 1.4, 10.2), [0, 4.6, -33]); for (let i = 0; i < 5; i++) k.pair(i % 2 ? m.foil : m.red, box(6, 6.4, 9), [5, 0, -20 + i * 10]).pair(m.dark, box(6.2, 0.5, 9.2), [5, 0, -20 + i * 10]); for (const x of [-4, 4]) k.add(m.steel, cyl(2, 3, 5), [x, 0, 39], [-HP, 0, 0]).add(m.blue, cyl(2.3, 2.3, 0.2), [x, 0, 41], [HP, 0, 0]); return k.build();
}
export function makeRaider() {
  const m = mats(), k = new Kit(); k.add(m.dark, loft([[-8, 0.1, 0.1, 0], [-4, 1, 0.8, 0], [2, 1.7, 1.3, 0], [5, 1.2, 1, 0]], 8)).add(m.hot, sph(0.7), [0, 0.9, -2], [0, 0, 0], [0.8, 0.6, 2]).pair(m.red, plate([[1, -2], [7, -6], [8.4, -7], [6, 2], [1, 4]], 0.35), [0, 0, 0], [0, 0, 0.35]).pair(m.dark, plate([[1, 0], [5, 3], [5, 5], [1, 4]], 0.3), [0, -0.2, 0], [0, 0, -0.6]).pair(m.steel, cyl(0.16, 0.2, 5), [6.6, 2.1, -6], [HP, 0, 0]).pair(m.dark, cyl(0.8, 1, 4), [1.8, 0, 3.6], [HP, 0, 0]).pair(m.hot, cyl(0.7, 0.7, 0.2), [1.8, 0, 5.6], [HP, 0, 0]); return k.build();
}
export function makeCruiser() {
  const m = mats(), k = new Kit(); k.add(m.dark, loft([[-52, 1, 1, 0, 4], [-30, 8, 5, 0, 4], [10, 13, 8, 0, 4], [44, 10, 7, 0, 4]], 12)).add(m.red, loft([[-46, 1, 1, 3, 4], [-20, 5, 4, 5, 4], [30, 7, 4, 7, 4]], 12)).add(m.steel, box(9, 7, 14), [0, 13, 18]).add(m.hot, box(9.2, 1.2, 0.4), [0, 14.4, 10.8]).pair(m.red, plate([[10, -14], [36, -30], [38, -18], [28, 26], [10, 36]], 2), [0, 0, 0], [0, 0, 0.18]).pair(m.dark, cone(3, 30, 8), [32, 6, -30], [-HP, 0, 0]);
  for (const [x, z] of [[7, -22], [10, 0], [9, 26]] as const) k.pair(m.steel, sph(2.4), [x, 7, z]).pair(m.steel, cyl(0.5, 0.6, 9), [x, 8, z - 5], [HP, 0, 0]); for (const x of [-7, 0, 7]) k.add(m.steel, cyl(2.4, 3.6, 7), [x, 0, 47], [-HP, 0, 0]).add(m.hot, cyl(2.8, 2.8, 0.3), [x, 0, 50.4], [HP, 0, 0]); return k.build();
}
