import * as THREE from "three";
import { Kit, box, cone, cyl, glow, loft, plate, sph, std, tor } from "./core/models"; import { makeCrew, makeRider } from "./heroes";
import { armour, at, crest, decal, flat, flip, hull, lathe, plume } from "./jet";

/** The Turbokat's smaller sisters: same armour, same gold-ringed turbines, same crest. */
export interface Machine { obj: THREE.Group; body: THREE.Group; spin: THREE.Object3D[]; muzzle: THREE.Vector3; riders: THREE.Object3D[]; /** Swivelling gun pods, right then left. */ guns?: THREE.Object3D[]; /** Exhaust flames. */ flames?: THREE.Mesh[]; /** Front and rear axle: [z, radius]. */ axle?: { f: [number, number]; r: [number, number] } }
type P2 = [number, number]; type P3 = [number, number, number];
const HP = Math.PI / 2, W = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const paints = () => ({ black: armour(0x1b1d23), coal: armour(0x33363d, 0.3, 0.52), grey: armour(0x747982, 0.35, 0.48), red: armour(0xc40d18, 0.08, 0.42), gold: armour(0xf2aa00, 0.2, 0.4), dark: std(0x0b0d10, 0.6, 0.55), steel: std(0x9aa1ab, 0.95, 0.28), rubber: std(0x131417, 0, 0.88), blade: std(0x3d6fa8, 0.8, 0.35, { emissive: 0x0b4fd0, emissiveIntensity: 0.9 }), core: glow(0x7cc8ff, 3), blue: glow(0x2a92ff, 2.4), soft: glow(0x0f55ff, 1.5) });
type Paints = ReturnType<typeof paints>;
const both = (k: Kit, m: THREE.Material, g: THREE.BufferGeometry) => k.add(m, g).add(m, flip(g));
const glass = () => new THREE.MeshPhysicalMaterial({ color: 0x1d5fa8, metalness: 0.25, roughness: 0.06, transparent: true, opacity: 0.38, envMapIntensity: 2.4, clearcoat: 1, clearcoatRoughness: 0.04, depthWrite: false, side: THREE.DoubleSide });
/** A round bar between two points. */
const limb = (k: Kit, m: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r0: number, r1 = r0) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), 14).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(W(0, 1, 0), d.clone().normalize())); const c = a.clone().add(b).multiplyScalar(0.5); k.add(m, g, [c.x, c.y, c.z]).add(m, sph(r1, 12, 8), [b.x, b.y, b.z]).add(m, sph(r0, 12, 8), [a.x, a.y, a.z]); };
/** Glowing blue fan, facing along z. */
function fan(p: Paints, r: number, n = 12) { const k = new Kit(); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; k.add(p.blade, box(r * 0.17, r * 0.74, r * 0.03), [Math.sin(a) * r * 0.6, Math.cos(a) * r * 0.6, 0], [0, 0.7, -a]); } return k.add(p.core, sph(r * 0.24, 14, 10), [0, 0, -r * 0.05]).build(); }
/** Splayed tail fin with the dragon. */
function fin(p: Paints, s: number, size: number) {
  const w = new Kit(), side = (g: THREE.BufferGeometry) => s > 0 ? g : flip(g), Q = (m: THREE.Material, o: P2[], t: number) => w.add(m, side(flat(plate(o, t)))); Q(p.black, [[-0.2, -0.3], [3.2, 2.7], [3.5, 4.6], [2.8, 4.4], [-0.2, 3.1]], 0.16); Q(p.red, [[-0.1, -0.5], [3.3, 2.5], [3.3, 3], [-0.1, 0.15]], 0.24); Q(p.red, [[3, 2.3], [3.4, 2.7], [3.8, 5], [3.3, 4.7]], 0.26); w.add(p.blue, side(at(box(0.5, 0.26, 0.4), [2.8, 0, 4.3])));
  const g = w.build(); for (const face of [1, -1]) { const d = decal(3, 2.3, crest); d.scale.setScalar(0.66); const up = W(s, 0, 0), out = W(0, -face, 0), right = new THREE.Vector3().crossVectors(up, out); d.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, out)); d.position.set(s * 1.62, -face * 0.15, 2.75); g.add(d); } g.scale.setScalar(size); return g;
}
const name = (t: string, w: number, h: number) => decal(w, h, g => { g.font = `italic 800 ${h * 0.9}px 'Avenir Next Condensed','Arial Narrow',Arial,sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, w / 2, h * 0.55, w * 0.97); });
/** Lay a sign flat on a flank, reading correctly from both sides. */
const flank = (o: THREE.Object3D, mk: () => THREE.Mesh, x: number, y: number, z: number, tilt = 0, toe = 0) => { for (const s of [1, -1]) { const d = mk(); d.position.set(s * x, y, z); d.rotation.set(0, s * (HP + toe), 0); d.rotateX(-tilt); o.add(d); } };

/** Cyclotron: a heavy, fully faired superbike built round two turbines and an arsenal. T-Bone rides, Razor mans the guns from the pillion. Faces -z. */
export function makeBike(): Machine {
  const p = paints(), obj = new THREE.Group(), body = new THREE.Group(), spin: THREE.Object3D[] = [], k = new Kit(), Zf = -2.12, Zr = 1.95, Rf = 0.7, Rr = 0.76; obj.add(body); for (const m of [p.black, p.red]) { m.clearcoat = 0.7; m.clearcoatRoughness = 0.18; m.envMapIntensity = 0.95; }
  // bulbous nose, full fairing round the motor, belly pan, muscular tank and humped tail
  k.add(p.red, loft([[-3, 0.06, 0.06, 1.3], [-2.88, 0.27, 0.22, 1.32, 2.2], [-2.6, 0.46, 0.35, 1.36, 2.4], [-2.1, 0.64, 0.45, 1.42, 2.5], [-1.5, 0.78, 0.5, 1.44, 2.6], [-0.95, 0.8, 0.46, 1.4, 2.6], [-0.5, 0.6, 0.3, 1.36, 2.4]], 40));
  k.add(p.black, loft([[-1.34, 0.42, 0.3, 1.02, 3], [-1.12, 0.7, 0.55, 0.98, 3], [-0.5, 0.82, 0.62, 0.94, 3.2], [0.3, 0.8, 0.58, 0.92, 3.2], [0.85, 0.62, 0.46, 0.94, 3], [1.15, 0.42, 0.3, 1, 3]], 40)).add(p.coal, loft([[-1.05, 0.3, 0.12, 0.42, 3], [-0.7, 0.62, 0.2, 0.4, 3], [0.6, 0.6, 0.2, 0.4, 3], [1, 0.34, 0.12, 0.46, 3]], 32));
  k.add(p.red, loft([[-1.05, 0.3, 0.14, 1.66, 2.4], [-0.75, 0.52, 0.3, 1.7, 2.5], [-0.35, 0.56, 0.34, 1.68, 2.5], [0, 0.42, 0.26, 1.58, 2.4], [0.22, 0.28, 0.12, 1.48]], 36)).add(p.black, loft([[-0.95, 0.12, 0.05, 1.98], [-0.5, 0.17, 0.07, 2.03], [-0.1, 0.12, 0.05, 1.88]], 20)).add(p.gold, cyl(0.1, 0.1, 0.05, 20), [0, 2.09, -0.5]);
  k.add(p.black, loft([[0.1, 0.34, 0.14, 1.36, 2.6], [0.7, 0.5, 0.24, 1.42, 2.8], [1.3, 0.62, 0.34, 1.5, 2.8], [1.9, 0.58, 0.38, 1.62, 2.7], [2.45, 0.4, 0.3, 1.78, 2.5], [2.85, 0.2, 0.14, 1.9, 2.4], [2.98, 0.04, 0.03, 1.93]], 36)).add(p.red, loft([[1.55, 0.3, 0.14, 1.92, 2.4], [1.85, 0.4, 0.22, 1.98, 2.5], [2.35, 0.32, 0.18, 2.03, 2.4], [2.8, 0.1, 0.06, 2.03]], 28)); both(k, p.red, at(loft([[-0.3, 0.05, 0.05, 0], [0.2, 0.09, 0.12, 0.02, 2.6], [1.3, 0.09, 0.13, 0.24, 2.6], [2.1, 0.03, 0.03, 0.5]], 16), [0.58, 1.38, 0.6]));
  // red slash across the black fairing, side vents, gold spears
  both(k, p.red, at(flat(plate([[-0.42, -0.55], [0.2, -0.2], [0.34, 0.8], [-0.02, 0.4], [-0.24, -0.1]], 0.05)), [0.8, 1.06, -0.45], [0, 0, HP])); for (let i = 0; i < 4; i++) { both(k, p.dark, at(box(0.06, 0.05, 0.42), [0.81, 0.66 + i * 0.1, 0.12 + i * 0.05], [0.5, 0, 0])); both(k, p.blue, at(box(0.03, 0.02, 0.36), [0.83, 0.7 + i * 0.1, 0.14 + i * 0.05], [0.5, 0, 0])); } both(k, p.gold, at(box(0.04, 0.05, 1.5), [0.82, 0.5, -0.2])); both(k, p.blue, at(box(0.03, 0.045, 1.1), [0.795, 1.56, -1.35], [0, -0.03, 0]));
  // face: stacked lamp, blade lights, ram intakes
  k.add(p.dark, loft([[-3.03, 0.12, 0.17, 1.33, 2.4], [-2.8, 0.2, 0.27, 1.38, 2.4]], 24)).add(p.core, sph(0.1, 18, 12), [0, 1.4, -3], [0, 0, 0], [1.05, 0.8, 0.5]).add(p.blue, sph(0.075, 16, 10), [0, 1.25, -3.02], [0, 0, 0], [1.1, 0.7, 0.5]); both(k, p.core, at(box(0.3, 0.05, 0.05), [0.33, 1.45, -2.78], [0, 0.72, 0.28])); both(k, p.dark, at(sph(0.13, 16, 10), [0.4, 1.2, -2.66], [0, 0.6, 0], [1.2, 0.7, 0.6])); both(k, p.gold, at(tor(0.13, 0.025, 22), [0.42, 1.2, -2.72], [0, -0.6, 0], [1.2, 0.72, 1]));
  // fork, calipers, front hugger, bars, mirrors, dash
  both(k, p.gold, at(cyl(0.09, 0.09, 1.05, 14), [0.36, 1.1, Zf + 0.22], [0.36, 0, 0])); both(k, p.steel, at(cyl(0.065, 0.065, 0.6, 14), [0.36, 0.78, Zf + 0.08], [0.36, 0, 0])); both(k, p.red, at(box(0.09, 0.26, 0.2), [0.3, 0.86, Zf + 0.36], [0.5, 0, 0])); k.add(p.red, new THREE.TorusGeometry(Rf + 0.03, 0.09, 10, 28, 2.3).rotateZ(0.55).scale(1, 1, 2.7).rotateY(HP), [0, Rf, Zf]).add(p.steel, cyl(0.08, 0.08, 0.86, 14), [0, Rf, Zf], [0, 0, HP]);
  k.add(p.steel, cyl(0.04, 0.04, 1.3, 10), [0, 1.9, -1.02], [0, 0, HP]); both(k, p.rubber, at(cyl(0.065, 0.065, 0.28, 12), [0.62, 1.9, -1], [0, 0, HP])); both(k, p.gold, at(cyl(0.05, 0.05, 0.04, 12), [0.79, 1.9, -1], [0, 0, HP])); both(k, p.black, at(sph(0.15, 16, 10), [0.86, 2.06, -1.5], [0, 0.2, 0], [1.25, 0.72, 0.8])); both(k, p.black, at(cyl(0.03, 0.03, 0.36, 8), [0.74, 1.94, -1.46], [0, 0, -0.9])); k.add(p.blue, box(0.44, 0.17, 0.02), [0, 1.93, -1.34], [-0.6, 0, 0]);
  // seats and pegs
  k.add(p.rubber, loft([[0.02, 0.3, 0.07, 1.55, 3], [0.4, 0.4, 0.1, 1.58, 3], [0.8, 0.36, 0.1, 1.66, 3]], 20)).add(p.rubber, loft([[0.82, 0.36, 0.1, 1.82, 3], [1.2, 0.4, 0.12, 1.86, 3], [1.56, 0.36, 0.12, 1.94, 3]], 20)); both(k, p.gold, at(cyl(0.05, 0.05, 0.3, 10), [0.86, 0.7, 0.62], [0, 0, HP])); both(k, p.gold, at(cyl(0.05, 0.05, 0.3, 10), [0.8, 0.98, 1.24], [0, 0, HP]));
  // braced swing arm and four gold-lipped turbine exhausts
  both(k, p.steel, at(loft([[0, 0.07, 0.17, 0, 4], [1.35, 0.07, 0.11, 0, 4]], 12), [0.44, 0.74, 0.7])); both(k, p.steel, at(box(0.07, 0.08, 1), [0.44, 0.98, 1.3], [-0.24, 0, 0])); k.add(p.steel, cyl(0.1, 0.1, 1.02, 14), [0, Rr, Zr], [0, 0, HP]);
  const pipe = (x: number, y: number, z: number, r: number, l: number) => { k.add(p.black, flat(lathe([[r * 0.92, -0.2], [r * 1.08, 0.1], [r, l * 0.75], [r * 0.8, l]], 20)), [x, y, z], [-0.12, 0, 0]).add(p.gold, lathe([[r * 0.72, -0.12], [r * 0.8, -0.3], [r, -0.36], [r * 1.18, -0.28], [r * 1.18, -0.12]], 32), [x, y, z], [-0.12, 0, 0]).add(p.red, flat(lathe([[r * 1.07, l * 0.4], [r * 1.06, l * 0.58], [r, l * 0.6]], 20)), [x, y, z], [-0.12, 0, 0]).add(p.soft, new THREE.CircleGeometry(r * 0.76, 24), [x, y + l * 0.115, z + l * 0.985], [-0.12, 0, 0]).add(p.core, new THREE.CircleGeometry(r * 0.36, 18), [x, y + l * 0.118, z + l], [-0.12, 0, 0]); const f = fan(p, r * 0.74, 10); f.position.set(x, y - 0.02, z - 0.2); f.userData.turbine = 1; body.add(f); spin.push(f); };
  for (const s of [1, -1]) { pipe(s * 0.78, 0.74, 1.12, 0.26, 1.5); pipe(s * 0.68, 1.2, 1.55, 0.17, 1.25); }
  // arsenal: nose cannons, missiles racked along both flanks, ammunition, tail launcher
  both(k, p.steel, at(cyl(0.05, 0.06, 1.2, 12), [0.6, 1.02, -1.95], [HP, 0, 0])); both(k, p.dark, at(cyl(0.085, 0.085, 0.26, 12), [0.6, 1.02, -2.5], [HP, 0, 0])); both(k, p.black, at(loft([[-0.3, 0.09, 0.09, 0], [0, 0.14, 0.14, 0, 3], [0.5, 0.1, 0.1, 0]], 14), [0.62, 1.02, -1.4]));
  const tip = [glow(0x5ce6f5, 1.2), glow(0xffb648, 1.2), glow(0x8dff9a, 1.2)]; [0.2, 0.42, 0.64].forEach((y, i) => { const x = 0.98 + (i === 1 ? 0.12 : 0), z = -0.35; both(k, p.grey, at(cyl(0.095, 0.095, 1.25, 14), [x, y + 0.12, z], [HP, 0, 0])); both(k, p.red, at(cyl(0.004, 0.095, 0.3, 14), [x, y + 0.12, z - 0.77], [-HP, 0, 0])); both(k, tip[i]!, at(cyl(0.1, 0.1, 0.06, 14), [x, y + 0.12, z - 0.5], [HP, 0, 0])); for (const a of [0, HP]) both(k, p.black, at(box(0.36, 0.02, 0.22), [x, y + 0.12, z + 0.52], [0, 0, a + 0.78])); both(k, p.dark, at(box(0.3, 0.05, 0.3), [x - 0.14, y + 0.12, z + 0.05])); }); both(k, p.dark, at(box(0.24, 0.3, 0.5), [0.62, 1.62, 1.95])); for (let i = 0; i < 5; i++) both(k, p.gold, at(cyl(0.03, 0.03, 0.2, 8), [0.76, 1.66, 1.77 + i * 0.09], [0, 0, HP]));
  k.add(p.dark, box(0.74, 0.3, 0.5), [0, 2.24, 2.3], [0.2, 0, 0]); for (let i = 0; i < 6; i++) { const x = (i % 3 - 1) * 0.23, y = 2.2 + Math.floor(i / 3) * 0.14; k.add(p.steel, cyl(0.065, 0.065, 0.56, 12), [x, y, 2.3], [HP + 0.2, 0, 0]).add(tip[i % 3]!, cyl(0.05, 0.05, 0.02, 12), [x, y + 0.06, 2.02], [HP + 0.2, 0, 0]); } k.add(p.red, box(0.6, 0.05, 0.05), [0, 1.86, 2.96]).add(glow(0xff2a1a, 2), box(0.5, 0.06, 0.04), [0, 1.86, 2.99]); body.add(k.build());
  for (const s of [1, -1]) { const f = fin(p, s, 0.24); f.position.set(s * 0.34, 1.78, 1.95); f.rotation.z = s * 0.75; body.add(f); }
  const pane = new THREE.Mesh(loft([[-2.62, 0.08, 0.04, 1.66], [-2.3, 0.34, 0.24, 1.72, 2.2], [-1.9, 0.48, 0.42, 1.78, 2.2], [-1.45, 0.52, 0.56, 1.82, 2.2]], 28), glass()); body.add(pane); flank(body, () => name("CYCLOTRON", 1.05, 0.22), 0.825, 1.36, -1.2, 0, 0.02);
  // swivelling gun pods: six-barrel gatling over a four-tube launcher
  const guns = [1, -1].map(s => { const g = new THREE.Group(), q = new Kit().add(p.black, loft([[-0.5, 0.13, 0.15, 0, 3], [-0.2, 0.2, 0.24, 0, 3], [0.4, 0.2, 0.24, 0, 3], [0.62, 0.1, 0.12, 0, 3]], 20)).add(p.gold, tor(0.16, 0.035, 26), [0, 0.07, -0.5]).add(p.red, box(0.42, 0.06, 0.6), [0, 0.24, 0.1]).add(p.blue, box(0.43, 0.03, 0.4), [0, 0.02, 0.1]); for (const [x, y] of [[-0.08, -0.17], [0.08, -0.17], [-0.08, -0.32], [0.08, -0.32]] as const) q.add(p.steel, cyl(0.075, 0.075, 0.8, 12), [x, y, -0.15], [HP, 0, 0]).add(p.red, cyl(0.005, 0.06, 0.16, 12), [x, y, -0.6], [-HP, 0, 0]); g.add(q.build()); const b = new Kit().add(p.dark, cyl(0.05, 0.05, 0.8, 10), [0, 0, -0.85], [HP, 0, 0]); for (let i = 0; i < 6; i++) b.add(p.steel, cyl(0.03, 0.03, 0.85, 8), [Math.cos(i * 1.047) * 0.09, Math.sin(i * 1.047) * 0.09, -0.88], [HP, 0, 0]); b.add(p.dark, tor(0.1, 0.025, 20), [0, 0, -1.2]); const o = b.build(); o.position.y = 0.07; o.userData.barrel = true; g.add(o); g.position.set(s * 1.02, 1.98, 1.72); body.add(g); return g; }); const arm = new Kit(); both(arm, p.steel, at(cyl(0.07, 0.07, 0.56, 12), [0.76, 1.94, 1.76], [0, 0, HP])); body.add(arm.build());
  // fat tyres on turbine wheels with twin brake discs
  const wheel = (z: number, r: number, w: number) => { const t = r * 0.27, q = new Kit().add(p.rubber, tor(r - t, t, 52), [0, 0, 0], [0, HP, 0], [1, 1, w]).add(p.gold, tor(r - t * 1.9, t * 0.3, 44), [0, 0, 0], [0, HP, 0], [1, 1, w * 2.4]); both(q, p.blue, at(tor(r * 0.5, 0.016, 40), [t * w * 0.72, 0, 0], [0, HP, 0])); both(q, p.steel, at(cyl(r * 0.44, r * 0.44, 0.03, 36), [t * w * 0.66, 0, 0], [0, 0, HP])); for (let i = 0; i < 9; i++) { const a = i * 0.698; both(q, p.blade, at(box(0.05, r * 0.42, r * 0.13), [t * w * 0.74, Math.cos(a) * r * 0.27, Math.sin(a) * r * 0.27], [a, 0, 0])); } both(q, p.gold, at(cyl(r * 0.13, r * 0.16, 0.1, 18), [t * w * 0.8, 0, 0], [0, 0, HP])); both(q, p.core, at(cyl(r * 0.07, r * 0.07, 0.03, 14), [t * w * 0.8 + 0.06, 0, 0], [0, 0, HP])); const o = q.build(); o.position.set(0, r, z); body.add(o); spin.push(o); }; wheel(Zf, Rf, 1.25); wheel(Zr, Rr, 1.8);
  const R = [makeRider("tbone", { seat: [0, 1.7, 0.42], lean: 0.62, knee: [0.72, 1.5, -0.3], foot: [0.86, 0.84, 0.5], hand: [0.62, 1.96, -0.98], s: 0.66 }), makeRider("razor", { seat: [0, 1.98, 1.24], lean: 0.2, knee: [0.72, 1.74, 0.62], foot: [0.8, 1.12, 1.12], hand: [0.34, 2.04, 0.42], s: 0.64 })]; R.forEach(r => body.add(r));
  return { obj, body, spin, muzzle: W(0.6, 1.02, -2.7), riders: R, guns, axle: { f: [Zf, Rf], r: [Zr, Rr] } };
}

/** Hovertron: the hovercraft, dressed as the jet's little sister. Faces -z. */
export function makeHover(): Machine {
  const p = paints(), obj = new THREE.Group(), body = new THREE.Group(), spin: THREE.Object3D[] = [], k = new Kit(); obj.add(body); const deck: P2[] = [[0, -6], [1.3, -5.1], [2.5, -2.6], [2.9, 1.6], [2.7, 4], [1.8, 4.7], [0, 4.8]], ring = (sx: number, sz: number) => [...deck, ...deck.map(([x, z]) => [-x, z] as P2).reverse()].map(([x, z]) => [x * sx, z * sz] as P2);
  k.add(p.rubber, plate(ring(1, 1), 0.62), [0, 0.48, 0]).add(p.rubber, plate(ring(0.93, 0.95), 0.3), [0, 0.2, 0]).add(p.soft, plate(ring(1.01, 1.008), 0.06), [0, 0.86, 0]).add(p.red, flat(plate(ring(1.03, 1.02), 0.2)), [0, 1.0, 0]).add(p.black, flat(plate(ring(0.93, 0.93), 0.3)), [0, 1.18, 0]);
  hull(k, [[-5.9, 0.03, 1.32, 1.28, 1.22], [-4.9, 0.55, 1.62, 1.36, 1.2], [-3.6, 0.98, 1.98, 1.5, 1.2], [-1.6, 1.22, 2.1, 1.6, 1.2], [1.2, 1.2, 2.24, 1.62, 1.2], [3, 0.95, 2.05, 1.6, 1.2], [4.3, 0.5, 1.7, 1.5, 1.2]], (i, j) => i === 0 ? p.red : j <= 1 ? (i === 1 ? p.coal : j && i < 4 ? p.red : p.black) : j === 2 ? (i < 3 ? p.black : p.coal) : p.grey);
  // stub wings with drooped red tips, vents, gold trim
  both(k, p.black, flat(plate([[1, -1], [2.8, 0.3], [2.9, 2.2], [1, 2.4]], 0.16)).translate(0, 1.55, 0)); both(k, p.red, flat(plate([[1, -1.25], [2.9, 0.1], [2.95, 0.55], [1, -0.75]], 0.22)).translate(0, 1.55, 0)); both(k, p.red, at(flat(plate([[0, 0], [0.9, 0.6], [1, 1.9], [0, 1.7]], 0.18)), [2.75, 1.54, 0.3], [0, 0, -0.35])); both(k, p.blue, at(box(0.7, 0.06, 0.06), [2, 1.68, -0.42], [0, -0.62, 0])); for (let i = 0; i < 5; i++) k.add(p.grey, box(0.7, 0.05, 0.12), [0, 2.24, 0.9 + i * 0.3], [0.5, 0, 0]); both(k, p.gold, at(box(0.36, 0.05, 0.12), [0.8, 2.16, 0.3], [0, 0.3, 0])); both(k, p.core, at(box(0.34, 0.08, 0.06), [0.42, 1.42, -5.05], [0, 0.55, 0])); both(k, p.blue, at(box(0.05, 0.08, 1), [0.86, 1.66, -4.1], [0, -0.3, 0])); both(k, p.steel, at(cyl(0.09, 0.11, 1.9, 12), [1.35, 1.42, -3.3], [HP, 0, 0])); both(k, p.dark, at(cyl(0.14, 0.14, 0.4, 12), [1.35, 1.42, -4.1], [HP, 0, 0]));
  // twin gold-ringed turbines on the stern
  for (const s of [1, -1]) { const x = s * 1.55, y = 2.75, z = 3; k.add(p.black, flat(lathe([[1.06, -0.5], [1.12, 0.1], [1.06, 1], [0.86, 1.5]], 18)), [x, y, z]).add(p.gold, lathe([[0.88, -0.35], [0.9, -0.68], [1, -0.84], [1.13, -0.78], [1.2, -0.55], [1.18, -0.3]], 44), [x, y, z]).add(p.grey, flat(lathe([[1.14, 0.3], [1.14, 0.6]], 18)), [x, y, z]).add(p.red, flat(lathe([[1.08, 0.9], [0.96, 1.3]], 18)), [x, y, z]).add(p.blue, tor(0.85, 0.025, 40), [x, y, z - 0.2]).add(p.soft, new THREE.CircleGeometry(0.84, 30).rotateY(Math.PI), [x, y, z + 0.05]).add(p.soft, new THREE.CircleGeometry(0.82, 30), [x, y, z + 1.44]).add(p.core, new THREE.CircleGeometry(0.34, 24), [x, y, z + 1.46]).add(p.coal, box(0.3, 1, 1), [x, 1.7, z + 0.2]); const f = fan(p, 0.84, 14); f.position.set(x, y, z - 0.35); body.add(f); spin.push(f); }
  k.add(p.dark, box(1, 0.16, 3), [0, 2.02, -1.6]).add(p.blue, box(0.6, 0.2, 0.03), [0, 2.28, -3.05], [-0.5, 0, 0]); body.add(k.build()); for (const s of [1, -1]) { const f = fin(p, s, 0.62); f.position.set(s * 0.6, 2.1, 1.5); f.rotation.z = s * 1.15; body.add(f); }
  const fr = new Kit(); for (const [z, w, h] of [[-3.7, 0.52, 0.52], [-1.72, 0.84, 1.42], [0.25, 0.68, 1.16]] as const) fr.add(p.black, loft([[z - 0.07, w + 0.03, h + 0.03, 1.98], [z + 0.07, w + 0.03, h + 0.03, 1.98]], 32)); body.add(fr.build()); const pane = new THREE.Mesh(loft([[-4.5, 0.05, 0.04, 1.74], [-3.7, 0.52, 0.52, 1.95], [-2.6, 0.8, 1.22, 1.98], [-1.7, 0.84, 1.42, 1.98], [-0.6, 0.8, 1.4, 1.98], [0.3, 0.66, 1.12, 1.98], [1.3, 0.2, 0.3, 2.08]], 36), glass()); flank(body, () => name("HOVERTRON", 3, 0.56), 3.24, 0.5, -0.4, 0, 0.095);
  const R = [makeRider("tbone", { seat: [0, 2.12, -2.2], lean: 0, knee: [0.26, 2.26, -2.7], foot: [0.26, 2.12, -3.05], hand: [0.24, 2.42, -2.85], s: 0.52 }), makeRider("razor", { seat: [0, 2.16, -0.55], lean: 0, knee: [0.3, 2.28, -1.05], foot: [0.3, 2.14, -1.4], hand: [0.26, 2.46, -1.2], s: 0.5 })]; R.forEach(r => body.add(r)); body.add(pane);
  return { obj, body, spin, muzzle: W(1.35, 1.42, -4.6), riders: R };
}

/** Built along -Z, then turned to face +X in the tunnels. */
export function makeTurbomole(doorOpen = false): Machine {
  const p = paints(), obj = new THREE.Group(), body = new THREE.Group(), ship = new THREE.Group();
  const k = new Kit(), flames: THREE.Mesh[] = [], riders: THREE.Object3D[] = [];
  obj.add(body); body.add(ship); ship.rotation.y = -HP;
  const ink = armour(0x101420), orange = armour(0xef4920), tread = armour(0x514c39);
  const silver = std(0xbfc1be, 0.38, 0.47), edge = std(0xf4ffe9, 0.18, 0.32);
  const windowBlue = armour(0x144880), reflection = armour(0x8edcf0);

  // Extrude a side elevation (longitudinal position, height) across the vehicle.
  function panel(points: P2[], width: number) {
    const shape = new THREE.Shape(points.map(([z,y]) => new THREE.Vector2(-z,y)));
    return new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false })
      .translate(0,0,-width/2).rotateY(HP);
  }
  hull(k, [[-2.85,1.2,0.82,0,-0.85],[-1.75,1.65,1.22,0.32,-1],
    [1.9,1.65,1.18,0.32,-1],[3.4,1.1,0.64,0,-0.8]],
    (i,j) => i === 0 && j < 3 ? orange : ink);
  k.add(ink, box(2.4,1.4,5.9), [0,-0.12,0.44]);

  for (const s of [-1,1]) {
    const x = s*2.02, y = -1.09;
    // Three recessed road wheels inside a continuous belt.
    k.add(p.rubber, box(1.05,1.54,5), [x,y,0.25]);
    for (const z of [-2.25,0.25,2.75]) {
      k.add(p.rubber,cyl(0.77,0.77,1.12,24),[x,y,z],[0,0,HP])
       .add(p.grey,cyl(0.59,0.59,1.16,16),[x,y,z],[0,0,HP])
       .add(p.coal,tor(0.5,0.055,20),[x+s*0.59,y,z],[0,HP,0])
       .add(silver,cyl(0.23,0.23,1.27,12),[x,y,z],[0,0,HP]);
    }
    function shoe(z: number, angle: number, length: number, stud: boolean) {
      const dy = Math.cos(angle), dz = Math.sin(angle);
      k.add(dy > -0.1 ? tread : p.dark, box(1.3,0.19,length-0.035),
        [x,y+0.77*dy,z+0.77*dz],[angle,0,0]);
      if (stud) for (const offset of [-0.32,0.32])
        k.add(edge,cone(0.095,0.31,7),[x+offset,y+dy,z+dz],[angle,0,0]);
    }
    for (let i=0; i<5; i++) {
      shoe(i-1.75,0,1,true);
      shoe(i-1.75,Math.PI,1,false);
    }
    for (const end of [-1,1]) for (let i=0;i<5;i++)
      shoe(0.25+end*2.5,end*(i+0.5)*Math.PI/5,0.5,i===1 || i===2);

    // Swept black fins over the red exhaust bells.
    const tail: P3 = [s*1.24,0.34,0];
    k.add(ink,panel([[1.25,0.75],[3.92,1.54],[3.18,0.48],[2,0.12]],0.16),[s*1.58,0,0])
     .add(silver,flat(lathe([[0.32,1.65],[0.69,2.65],[0.69,3.13]],14)),tail)
     .add(edge,lathe([[0.71,3],[0.71,3.18]],14),tail)
     .add(orange,flat(lathe([[0.7,3.17],[0.6,3.88],[0.45,3.88]],14)),tail)
     .add(p.dark,new THREE.CircleGeometry(0.46,16),[tail[0],tail[1],3.87])
     .add(p.core,new THREE.CircleGeometry(0.27,16),[tail[0],tail[1],3.89]);
    for (const core of [false,true]) {
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.02,core?0.23:0.43,1,22,8,true)
        .rotateX(HP).translate(0,0,0.5),plume(core));
      f.position.set(tail[0],tail[1],3.9); ship.add(f); flames.push(f);
    }
  }

  // Sloping windshield and a sliding rear canopy with a black perimeter frame.
  k.add(ink,panel([[-2.12,1],[-1.82,1.37],[-0.57,1.99],[-0.46,1]],2.1));
  const door = new Kit();
  door.add(ink,panel([[-0.46,0.93],[-0.57,1.99],[1.21,1.99],[1.72,1.05]],2.1));
  for (const s of [-1,1]) {
    k.add(windowBlue,panel([[-1.84,1.28],[-0.64,1.88],[-0.57,1.27]],0.03),[s*1.05,0,0]);
    door.add(windowBlue,panel([[-0.38,1.26],[-0.46,1.89],[1.12,1.89],[1.44,1.26]],0.03),[s*1.05,0,0]);
  }
  k.add(windowBlue,box(1.93,0.045,1.33),[0,1.69,-1.19],[-0.46,0,0])
   .add(reflection,box(1.94,0.02,0.13),[0,1.63,-1.39],[-0.46,0,0]);
  door.add(windowBlue,box(1.92,0.04,1.55),[0,2,0.32])
      .add(reflection,box(1.94,0.012,0.17),[0,2.025,0.28],[0,0.21,0]);
  const hatch = door.build();
  if (doorOpen) hatch.position.z = 0.99;
  ship.add(k.build(),hatch);
  for (const [who,x] of [["tbone",0.48],["razor",-0.48]] as const) {
    const h = makeCrew(who); h.position.set(x,1.48,0); ship.add(h); riders.push(h);
  }

  // Long, alternating knife edges running down the silver cone.
  const d = new Kit(), drill = new THREE.Group();
  d.add(silver,flat(lathe([[0,-3.8],[1.24,-0.51],[1.24,-0.12],[1.09,0.25],[0,0.25]],24)))
   .add(p.coal,tor(1.23,0.035,32),[0,0,-0.5]);
  for (let i=0;i<12;i++) {
    const long = i%2===0;
    const blade = panel([[-3.74,0],[-0.54,1.14],[long?-0.35:-1.34,long?1.72:1.34],
      [-2.12,0.79],[-1.94,0.98]],0.075);
    d.add(long?edge:silver,blade,[0,0,0],[0,0,i*Math.PI/6]);
  }
  const bit = d.build(); bit.rotation.y = -HP; drill.add(bit);
  drill.position.x = 2.7; body.add(drill);
  return { obj, body, spin:[drill], muzzle:W(3.2,1.52,0), riders, flames };
}
