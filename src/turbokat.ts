import * as THREE from "three";
import { Kit, box, cyl, glow, loft, makeHero, plate, std, tor } from "./core/models";
import { Jet, at, flat, flip, lathe } from "./jet";

type P2 = [number, number]; type P3 = [number, number, number]; type Station = [number, number, number, number, number];
const HP = Math.PI / 2;
/** Clean, flat paint: no panel seams, and a little light of its own so the shape reads when backlit. */
const paint = (color: number, roughness = 0.58, extra: object = {}) => new THREE.MeshPhysicalMaterial({ color, metalness: 0.08, roughness, emissive: color, emissiveIntensity: 0.12, envMapIntensity: 0.5, specularIntensity: 0.5, ...extra });

// ---------------------------------------------------------------- painting on a hull
/** Cut an outline into small triangles and lay each corner where `to` says. */
function lay(pts: P2[], to: (a: number, b: number) => THREE.Vector3, cuts = 3) {
  const V = pts.map(p => new THREE.Vector2(...p)); let T = THREE.ShapeUtils.triangulateShape(V, []).map(t => t.map(i => V[i!]!)); for (let n = 0; n < cuts; n++) T = T.flatMap(([a, b, c]) => { const p = a!.clone().lerp(b!, 0.5), q = b!.clone().lerp(c!, 0.5), r = c!.clone().lerp(a!, 0.5); return [[a!, p, r], [p, b!, q], [r, q, c!], [p, q, r]]; });
  const F = T.map(t => t.map(p => to(p.x, p.y)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3]); let out = 0; for (const [a, b, c] of F) { const n = b.clone().sub(a).cross(c.clone().sub(a)); out += n.x * a.x + n.y * a.y; } if (out < 0) for (const t of F) t.reverse(); // the painted side faces away from the hull
  const g = new THREE.BufferGeometry().setFromPoints(F.flat()); g.computeVertexNormals(); return g;
}

/** Smooth values between stations, so a long body has no corners. */
function ease(S: number[][], z: number) { let i = 0; while (i < S.length - 2 && S[i + 1]![0]! < z) i++; const a = S[i]!, b = S[i + 1]!, p = S[i - 1] ?? a, q = S[i + 2] ?? b, w = b[0]! - a[0]!, u = THREE.MathUtils.clamp((z - a[0]!) / w, 0, 1), u2 = u * u, u3 = u2 * u; return a.map((_, j) => j ? a[j]! * (2 * u3 - 3 * u2 + 1) + (b[j]! - p[j]!) / (b[0]! - p[0]!) * w * (u3 - 2 * u2 + u) + b[j]! * (3 * u2 - 2 * u3) + (q[j]! - a[j]!) / (q[0]! - a[0]!) * w * (u3 - u2) : z); }
/** A point on a rounded body. v runs from 0 on top to 6 underneath. */
function round(S: Station[], z: number, v: number) { const [, w, t, c, b] = ease(S, z) as Station, a = v / 6 * Math.PI, k = Math.cos(a); return new THREE.Vector3(w * Math.sin(a), c + (k > 0 ? t - c : c - b) * k, z); }
/** The right half of a rounded body, with smooth shading. */
function half(S: Station[], rows = 48, cols = 18) { const P: number[] = [], I: number[] = [], z0 = S[0]![0], z1 = S[S.length - 1]![0]; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) P.push(...round(S, z0 + (z1 - z0) * i / rows, j / cols * 6).toArray()); for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * (cols + 1) + j, b = a + cols + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; }

/** A smooth sheet from a function of two numbers, 0 to 1. `out` tells which way its painted side should face. */
function sheet(fn: (u: number, v: number) => THREE.Vector3, nu: number, nv: number, out: (p: THREE.Vector3) => THREE.Vector3) {
  const P: THREE.Vector3[] = [], I: number[] = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) P.push(fn(i / nu, j / nv)); let side = 0; const N = nv + 1; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * N + j; I.push(a, a + 1, a + N, a + 1, a + N + 1, a + N); const n = P[a + 1]!.clone().sub(P[a]!).cross(P[a + N]!.clone().sub(P[a]!)); side += n.dot(out(P[a]!)); }
  if (side < 0) I.reverse(); const g = new THREE.BufferGeometry().setFromPoints(P); g.setIndex(I); g.computeVertexNormals(); return g;
}

// ---------------------------------------------------------------- the broad body
/** Half-width of the body: a rolled leading edge from the tip of the outer prong (z = -5.15) back to the wing. */
const EDGE = [[-5.15, 4.1], [-4.75, 4.45], [-3.9, 4.86], [-2, 5.52], [0.2, 6.15], [2.7, 6.75], [4.6, 5.75], [6.4, 4.2]], wide = (z: number) => ease(EDGE, z)[1]!;
/** Heights along the middle: top and underside. */
const DEEP = [[-6.9, 0.52, -0.3], [-5, 0.68, -0.5], [-3.5, 0.84, -0.66], [-1, 1.02, -0.8], [2, 1.1, -0.86], [4.6, 0.98, -0.76], [6.4, 0.8, -0.5]];
/** The slot between the two prongs, where the intake sits. */
const SLOT = { in: 2.3, out: 4.1, z: -4.75, k: 0.65 }, slotBack = (x: number) => SLOT.z + (x - SLOT.in) * SLOT.k, BACK = slotBack(SLOT.out);
/** Every free edge of the body, with the radius it is rounded to. */
const RIMS: { p: P2[]; r: number }[] = [
  { r: 0.8, p: Array.from({ length: 90 }, (_, i) => { const z = -5.15 + 11.55 * i / 89; return [wide(z), z] as P2; }) },
  { r: 0.42, p: [[1.5, -6.92], [1.82, -6.86], [2.06, -6.66], [2.22, -6.3], [2.29, -5.8], [2.3, -5.2]] },
  { r: 0.07, p: [[2.3, -5.2], [SLOT.in, SLOT.z], [SLOT.out, BACK], [SLOT.out, -5.15]] },
  { r: 0.3, p: [[4.2, 6.4], [0, 6.4]] },
];
/** 0 on an edge, 1 well inside: the share of the full thickness at a point. */
function fullness(x: number, z: number) {
  let f = 1;
  for (const { p, r } of RIMS) {
    let d = r * r; // squared; anything further than the rounding radius makes no difference
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i]!, b = p[i + 1]!, ax = a[0], az = a[1], bx = b[0], bz = b[1];
      if (z < Math.min(az, bz) - r || z > Math.max(az, bz) + r || x < Math.min(ax, bx) - r || x > Math.max(ax, bx) + r) continue;
      const dx = bx - ax, dz = bz - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), ex = x - ax - dx * u, ez = z - az - dz * u; d = Math.min(d, ex * ex + ez * ez);
    }
    const t = Math.min(1, Math.max(0, Math.sqrt(d) - 0.004) / (r - 0.004)); f *= Math.sqrt(1 - (1 - t) ** 2); // the small allowance shuts the top and underside together at the edge
  }
  return f;
}
const MID = 0.1, surf = (x: number, z: number, under = false) => { const d = ease(DEEP, z), q = Math.min(1, Math.abs(x) / 7); return MID + ((under ? d[2]! : d[1]!) - MID) * (1 - (under ? 0.95 : 0.3) * q * q) * fullness(Math.abs(x), z); };
/** The right half of the body, top or underside: the inner prong, the outer prong, and everything behind them. */
function slab(under: boolean) {
  const prong = RIMS[1]!.p, inner = (z: number) => { if (z > SLOT.z) return SLOT.in + (z - SLOT.z) / SLOT.k; let i = 0; while (i < prong.length - 2 && prong[i + 1]![1] < z) i++; const [a, b] = [prong[i]!, prong[i + 1]!]; return Math.min(2.3, a[0] + (b[0] - a[0]) * THREE.MathUtils.clamp((z - a[1]) / (b[1] - a[1]), 0, 1)); };
  const parts: [number, number, number, number, (z: number) => number, (z: number) => number][] = [[-6.92, BACK + 0.12, 52, 48, () => 0, inner], [-5.15, BACK + 0.12, 34, 24, () => SLOT.out, wide], [BACK, 6.4, 74, 64, () => 0, wide]];
  return parts.map(([z0, z1, nz, nx, a, b]) => { const g = sheet((v, u) => { const z = z0 + (z1 - z0) * (z1 > 6 ? Math.sin(v * HP) : v ** 1.7), x = a(z) + (b(z) - a(z)) * (a(z) ? 0.5 - Math.cos(u * Math.PI) / 2 : Math.sin(u * HP)); return new THREE.Vector3(x, surf(x, z, under), z); }, nz, nx, () => new THREE.Vector3(0, under ? -1 : 1, 0)); const P = g.attributes.position!, N = g.attributes.normal!, e = 0.012, n = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); n.set(surf(x - e, z, under) - surf(x + e, z, under), 2 * e, surf(x, z - e, under) - surf(x, z + e, under)); if (under) n.multiplyScalar(-1).setY(-2 * e); n.normalize(); if (fullness(x, z) > 0.12) N.setXYZ(i, n.x, n.y, n.z); } return g; });
}

/** Draws the nose in, so that she reaches no further forward than the landing places allow, and fits them all. */
const NOSE = 0.73, snub = <T extends THREE.Object3D>(g: T) => { g.traverse(o => { if (!(o instanceof THREE.Mesh)) return; const a = o.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < a.count; i++) if (a.getZ(i) < -7) a.setZ(i, -7 + (a.getZ(i) + 7) * NOSE); a.needsUpdate = true; o.geometry.computeBoundingSphere(); }); return g; };

/** Turbokat: a satin black delta with a long rounded nose, a silver tip, red claw marks, a clear canopy in red frames, gold intakes under red lids, tall swept fins and three engines. Faces -z. */
export class Turbokat extends Jet {
  constructor() {
    super(); const put = this.put, D = { side: THREE.DoubleSide }, satin = { metalness: 0.2, envMapIntensity: 0.8, specularIntensity: 0.35 };
    const black = paint(0x23262a, 0.4, satin), blackIn = paint(0x050607, 0.8, D), belly = paint(0x5c5e5c, 0.42, satin), shade = paint(0x1a1c1f, 0.5, satin), matt = paint(0x1b1d21, 0.6, { metalness: 0, envMapIntensity: 0.5, specularIntensity: 0.1 }), red = paint(0xcc1218, 0.42), redIn = paint(0xcc1218, 0.42, D), gold = paint(0xe0a01e, 0.55, { ...D, metalness: 0, specularIntensity: 0.15, emissiveIntensity: 0.05 }), blue = paint(0x1c2fd0, 0.45), seam = paint(0x5d646c, 0.6, D), steel = std(0xb4b9c0, 0.95, 0.26), white = paint(0xe4e8ea, 0.4), tyre = std(0x1b1d1f, 0, 0.9), hub = std(0x7c857e, 0.4, 0.5), grey = std(0x565c64, 0.3, 0.6), dark = std(0x0b0d10, 0.6, 0.55), core = glow(0x7cc8ff, 3), lamp = glow(0x2a92ff, 2.4), screen = glow(0x3dff6a, 1.5);
    const both = (k: Kit, m: THREE.Material, g: THREE.BufferGeometry) => k.add(m, g).add(m, flip(g)), face = (...P: P3[]) => { const g = new THREE.BufferGeometry().setFromPoints(P.slice(2).flatMap((p, i) => [P[0]!, P[i + 1]!, p].map(q => new THREE.Vector3(...q)))); g.computeVertexNormals(); return g; };

    // ---- the body: a smooth delta with a rolled edge, and the long rounded nose that runs into its spine
    const N: Station[] = [[-13.4, 0.42, -0.06, -0.42, -0.78], [-12.4, 0.72, 0.18, -0.38, -0.96], [-10.4, 1.14, 0.54, -0.3, -1.12], [-7.6, 1.5, 0.9, -0.14, -1.2], [-4.6, 1.62, 1.24, 0, -1.16], [-2, 1.3, 1.46, 0.3, -1], [1, 0.72, 1.4, 0.7, -0.6], [4, 0.04, 1.08, 1, 0.4]];
    const f = new Kit(); for (const g of slab(false)) both(f, black, g); for (const g of slab(true)) both(f, shade, g); both(f, black, half(N));
    f.add(steel, loft([[-16.9, 0.015, 0.015, -0.62], [-15.3, 0.05, 0.05, -0.57], [-15.2, 0.11, 0.1, -0.56], [-14.4, 0.25, 0.21, -0.49], [-13.38, 0.43, 0.365, -0.42]], 28));
    const over = (x: number, z: number, l: number, under = false) => { const X = Math.min(x, z > BACK ? wide(z) - 0.004 : 9), e = 0.01, n = new THREE.Vector3(surf(X - e, z) - surf(X + e, z), 2 * e, surf(X, z - e) - surf(X, z + e)).normalize(); return under ? new THREE.Vector3(X, surf(X, z, true) - l, z) : new THREE.Vector3(X, surf(X, z), z).addScaledVector(n, l); }, deck = (m: THREE.Material, p: P2[], lift = 0.045, cuts = 4, under = false) => both(f, m, lay(p, (x, z) => over(x, z, lift, under), cuts));
    const strip = (a: P2, b: P2, w: number, off = 0): P2[] => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, A = off + w / 2, C = off - w / 2; return [[a[0] + nx * A, a[1] + nz * A], [b[0] + nx * A, b[1] + nz * A], [b[0] + nx * C, b[1] + nz * C], [a[0] + nx * C, a[1] + nz * C]]; };
    // a seam is a dark groove with a thin lit edge beside it
    const seams = (P: P2[], shut = true) => P.forEach((a, i) => { const b = P[i + 1] ?? (shut ? P[0]! : null); if (!b) return; const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.7)); for (let q = 0; q < n; q++) { const mix = (u: number): P2 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], A = mix(q / n), C = mix((q + 1) / n); deck(blackIn, strip(A, C, 0.05), 0.022, 3); deck(seam, strip(A, C, 0.018, 0.032), 0.024, 3); } }), rivets = (a: P2, b: P2, n: number, off = 0.13) => { const [p, r] = strip(a, b, 0, off) as [P2, P2]; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, x = p[0] + (r[0] - p[0]) * u, z = p[1] + (r[1] - p[1]) * u; deck(seam, Array.from({ length: 6 }, (_, k) => [x + Math.cos(k * 1.0472) * 0.026, z + Math.sin(k * 1.0472) * 0.026] as P2), 0.022, 0); } };
    // red panel on each shoulder: three bars side by side, each stepped above the next, in a dark recess
    { const front = (x: number) => -2.75 + (x - 2.5) * 0.74, back = (x: number) => -1.5 + (x - 2.5) * 1.34; deck(blackIn, [[2.36, front(2.36) - 0.06], [5, front(5) - 0.05], [5, back(5) + 0.14], [2.36, back(2.36) + 0.14]], 0.02);
      for (const [a, b] of [[2.42, 3.2], [3.25, 4.05], [4.1, 4.95]] as const) { const Y = (x: number, z: number) => over(x, z, 0.03 + 0.045 * (x - a) / (b - a)); both(f, redIn, lay([[a, front(a)], [b, front(b)], [b, back(b)], [a, back(a)]], Y, 4)); both(f, redIn, sheet((u, v) => { const z = front(b) + (back(b) - front(b)) * u; return Y(b, z).lerp(over(b, z, 0), v); }, 14, 1, () => new THREE.Vector3(1, 0, 0))); both(f, redIn, sheet((u, v) => { const x = a + (b - a) * u, z = front(x); return Y(x, z).lerp(over(x, z, 0), v); }, 6, 1, () => new THREE.Vector3(0, 0, -1))); } }
    // seams, hatches and rivets
    { const line = (x: number) => -3.95 + (x - 1.75) * 0.72; seams([[1.75, line(1.75)], [3.6, line(3.6)], [5.2, line(5.2)], [wide(-1.35) - 0.03, -1.35]], false); rivets([3.9, line(3.9)], [5.2, line(5.2)], 9); rivets([1.9, line(1.9)], [2.9, line(2.9)], 6, -0.13); seams([[2, -2.45], [2.5, -2.05]], false); seams([[2.05, -0.95], [1.9, -0.35], [1.9, 0.95], [3.05, 1.75], [3.55, 0.35]]); seams([[1.2, 2.1], [2, 2.6], [1.7, 4.6], [0.9, 4.6]]); seams([[5.2, 1], [5.75, 1.45], [5.6, 2.75], [4.95, 2.35]]); seams([[2.6, 2.1], [2.5, 5.8]], false); seams([[0, 5], [4.6, 5]], false); rivets([2.6, 5], [4.6, 5], 9);
      for (const [a, b] of [[-0.75, 0.55], [1.1, 2.35]] as const) seams([[wide(a) - 0.02, a], [wide(a) - 0.62, a + 0.25], [wide(b) - 0.62, b], [wide(b) - 0.02, b - 0.2]], false); }
    // a long dark slot tucked under the rolled edge
    { const A: P2[] = [], C: P2[] = []; for (let i = 0; i <= 14; i++) { const u = i / 14, z = -1.1 + 3.6 * u, h = 0.17 * Math.sqrt(Math.min(1, u * 9)) * (1 - 0.45 * u); A.push([wide(z) - 0.5 - h, z]); C.unshift([wide(z) - 0.5 + h, z]); } deck(blackIn, [...A, ...C], 0.02, 2, true); }
    // on the nose: three curved claw marks hanging from the canopy, gill slits, a hatch and seams
    const nose = (m: THREE.Material, p: P2[], out = 0.055) => both(f, m, lay(p, (z, v) => { const q = round(N, z, v), n = round(N, z, v + 0.05).sub(round(N, z, v - 0.05)).normalize(); return q.add(new THREE.Vector3(-n.y, n.x, 0).multiplyScalar(out)); }, 4));
    for (const z of [-6.7, -7.95, -9.2]) { const A: P2[] = [], C: P2[] = []; for (let i = 0; i <= 10; i++) { const t = i / 10, v = 1.34 + 2.8 * t, m = z - 1.35 * t ** 1.8, w = (0.2 + 0.4 * t) * (1 - t) ** 0.75 + 0.005; A.push([m - w, v]); C.unshift([m + w, v]); } nose(redIn, [...A, ...C]); }
    for (let i = 0; i < 4; i++) { const z = -7.15 + i * 0.24, p: P2[] = Array.from({ length: 12 }, (_, k) => { const a = k * 0.5236, q = Math.sin(a); return [z + Math.cos(a) * 0.055 + q * 0.1, 3.35 + q * 0.3] as P2; }); nose(blackIn, p, 0.02); }; for (const [a, b] of [[[-9.1, 3.35], [-7.9, 3.35]], [[-7.9, 3.35], [-7.9, 4.2]], [[-9.1, 4.2], [-7.9, 4.2]], [[-9.1, 3.35], [-9.1, 4.2]], [[-11.3, 0], [-11.3, 6]], [[-13, 2.8], [-10, 2.8]]] as [P2, P2][]) nose(seam, strip(a, b, 0.045), 0.035);
    put(snub(f.build()));

    // ---- canopy: long clear glass in red frames, with a red sill and red fairings front and back
    const G = [[-12, 0.04, 0.04, 0.2], [-11.2, 0.36, 0.34, 0.38], [-10.3, 0.62, 0.62, 0.52], [-9, 0.84, 0.88, 0.7], [-7.4, 0.95, 1.03, 0.88], [-5.8, 0.93, 0.98, 1.06], [-4.4, 0.76, 0.76, 1.22], [-3.2, 0.44, 0.42, 1.36], [-1.8, 0.04, 0.05, 1.46]], cut = (z: number, d = 0) => { const q = ease(G, z); return [z, q[1]! + d, q[2]! + d, q[3]!] as [number, number, number, number]; }, shell = (a: number, b: number, d = 0, n = 10) => loft(Array.from({ length: n + 1 }, (_, i) => cut(a + (b - a) * i / n, d)), 40);
    const c = new Kit().add(dark, loft([[-10.3, 0.5, 0.2, 0.42], [-8, 0.76, 0.34, 0.6], [-5.4, 0.76, 0.38, 0.92], [-4.2, 0.6, 0.34, 1.1]], 24)).add(red, shell(-12, -10.3, 0.02)).add(red, shell(-4.5, -1.8, 0.02)); for (const z of [-9.1, -6.6]) c.add(red, shell(z - 0.2, z + 0.2, 0.05, 2));
    for (let i = 0; i < 16; i++) { const a = cut(-10.4 + i * 0.375, 0.045), b = cut(-10.4 + (i + 1) * 0.375, 0.045), P = (q: number[], h: number): P3 => [q[1]! * Math.sqrt(1 - h * h), q[3]! + q[2]! * h, q[0]!]; both(c, redIn, face(P(a, -0.6), P(b, -0.6), P(b, -0.25), P(a, -0.25))); both(c, redIn, face(P(a, -0.25), P(b, -0.25), P(b, 0.1), P(a, 0.1))); }
    for (const [z, y] of [[-6.95, 1.02], [-4.85, 1.24]] as const) c.add(grey, box(0.6, 0.95, 0.16), [0, y + 0.12, z], [0.16, 0, 0]).add(grey, box(0.5, 0.14, 0.7), [0, y - 0.28, z - 0.4]); for (const [z, y] of [[-9.1, 0.86], [-6.35, 1.1]] as const) c.add(grey, box(0.86, 0.36, 0.3), [0, y, z]).add(screen, box(0.3, 0.16, 0.03), [0.14, y + 0.08, z + 0.17], [-0.3, 0, 0]).add(lamp, box(0.24, 0.16, 0.03), [-0.2, y + 0.08, z + 0.17], [-0.3, 0, 0]); put(snub(c.build()));
    for (const [w, z, y] of [["pim", -7.4, 1.05], ["brannock", -5.3, 1.24]] as const) { const h = makeHero(w).head; h.removeFromParent(); h.scale.setScalar(0.5); h.traverse(o => { o.castShadow = false; }); put(h, 0, y, z); this.heads.push(h); }
    this.obj.add(snub(new THREE.Mesh(shell(-10.3, -4.5, 0, 24), new THREE.MeshPhysicalMaterial({ color: 0x9fb6c4, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.24, envMapIntensity: 2.2, clearcoat: 1, clearcoatRoughness: 0.03, depthWrite: false }))));

    // ---- intakes: a red lid that curves down between the two prongs, over a rounded gold scoop with curved vanes
    const n = new Kit(), UPW = () => new THREE.Vector3(0, 1, 0), lid = (u: number, v: number, l = 0) => { const at = (U: number, V: number) => { const x = 2.35 + 1.7 * U, z0 = slotBack(x) + 0.05, y0 = surf(x, z0 + 0.12); return new THREE.Vector3(x, y0 - 0.02 - 0.05 * V - 0.4 * Math.max(0, V) ** 2.2 - 0.05 * U * V, z0 - 1.42 * V); }, p = at(u, v); if (!l) return p; const e = 0.02, a = at(u + e, v).sub(at(u - e, v)), b = at(u, v + e).sub(at(u, v - e)), k = a.cross(b).normalize(); if (k.y < 0) k.negate(); return p.addScaledVector(k, l); };
    both(n, red, sheet((u, v) => lid(u, v), 20, 28, UPW)); for (const e of [0, 1]) both(n, blackIn, sheet((v, d) => lid(e, v).add(new THREE.Vector3(0, -0.34 * d, 0)), 20, 2, () => new THREE.Vector3(e ? 1 : -1, 0, 0)));
    both(n, red, sheet((u, d) => { const a = d * HP; return lid(u, 1).add(new THREE.Vector3(0, -0.13 * Math.sin(a) - 0.03 * d, -0.05 * Math.sin(a * 2))); }, 20, 6, () => new THREE.Vector3(0, 0, -1))); // rolled front lip
    { const inset = (m: number): P2[] => { const u0 = 0.09 - m, u1 = 0.93 + m, v0 = 0.05 - m, v1 = 0.58 + m, r = 0.13, P: P2[] = [[u0, v0]]; for (let i = 0; i <= 6; i++) { const a = i / 6 * HP; P.push([u0 + r - Math.cos(a) * r, v1 - r + Math.sin(a) * r]); } for (let i = 0; i <= 6; i++) { const a = i / 6 * HP; P.push([u1 - r + Math.sin(a) * r, v1 - r + Math.cos(a) * r]); } P.push([u1, v0]); return P; }, Q = inset(0); both(n, blackIn, lay(inset(0.028), (u, v) => lid(u, v, 0.014), 3)); both(n, redIn, lay(Q, (u, v) => lid(u, v, 0.05), 3)); Q.forEach((a, i) => { const b = Q[(i + 1) % Q.length]!; both(n, redIn, sheet((u, d) => lid(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, 0.05 * (1 - d)), 4, 1, p => p.clone().sub(lid(0.5, 0.3)))); }); }
    // the scoop. Across is -1 (by the nose) to 1, up is -1 (chin) to 1 (under the lid); `back` runs along the duct, `size` shrinks the ring.
    { const TL = lid(0.02, 1).add(new THREE.Vector3(0, -0.14, 0.02)), TR = lid(0.9, 1).add(new THREE.Vector3(0, -0.12, 0.02)), spot = (a: number, b: number, back = 0) => TL.clone().lerp(TR, (a + 1) / 2).add(new THREE.Vector3(0, -0.92 * (1 - b) / 2 * (1 - 0.1 * a), 0.78 * (1 - b) / 2 + back));
      const ring = (q: number): P2 => { const t = q * Math.PI * 2, c = Math.cos(t), k = Math.sin(t), p = k > 0 ? 9 : 2.9, r = (Math.abs(c) ** p + Math.abs(k) ** p) ** (-1 / p); return [c * r, k * r]; }, hub = spot(0, 0), away = (p: THREE.Vector3) => p.clone().sub(hub).setZ(0), toward = (p: THREE.Vector3) => away(p).negate();
      // outside: swells a little behind the lip, then runs back under the body and thins to a point
      both(n, gold, sheet((q, v) => { const [a, b] = ring(q), w = v ** 1.15, wx = 1 + 0.02 * Math.sin(Math.min(1, v * 5) * HP) - 0.5 * w, drop = (1 - b) / 2, p = TL.clone().lerp(TR, (a * wx + 1 - 0.12 * w) / 2); return p.add(new THREE.Vector3(-0.1 * w, -0.92 * drop * (1 - 0.1 * a) * (1 + 0.05 * Math.sin(Math.min(1, v * 5) * HP) - 0.42 * w) - 0.4 * THREE.MathUtils.smoothstep(v, 0.02, 0.22) * (1 - 0.6 * drop) - 0.05 * w, 0.78 * drop * (1 - w) + 3.7 * v)); }, 64, 30, away));
      // the lip rolls over into the duct: gold at the mouth, dark further in
      both(n, gold, sheet((q, v) => { const [a, b] = ring(q), t = v * Math.PI, k = 1 - 0.045 * (1 - Math.cos(t)); return spot(a * k, b * k, -0.07 * Math.sin(t)); }, 64, 8, p => new THREE.Vector3(0, 0, -1).add(toward(p).multiplyScalar(0.01))));
      both(n, gold, sheet((q, v) => { const [a, b] = ring(q); return spot(a * 0.91, b * 0.91, 0.2 * v); }, 64, 4, toward)); both(n, blackIn, sheet((q, v) => { const [a, b] = ring(q); return spot(a * (0.91 - 0.2 * v), b * (0.91 - 0.15 * v), 0.19 + 1.1 * v); }, 48, 4, toward)); both(n, blackIn, sheet((q, v) => { const [a, b] = ring(q); return spot(a * 0.72 * v, b * 0.78 * v, 1.28); }, 32, 2, () => new THREE.Vector3(0, 0, -1)));
      // three curved vanes, thin at the front and bowed towards the wing
      for (const a of [-0.47, 0.02, 0.5]) { const blade = (t: number, b: number, d: number) => spot(a + 0.13 * Math.cos(b * HP) + 0.07 * d * d + t * (0.018 + 0.05 * Math.sin(Math.min(1, d * 1.6) * HP)), b * 0.9, 0.05 + 0.1 * (1 - b * b) + 0.55 * d); for (const t of [-1, 1]) both(n, gold, sheet((u, d) => blade(t, u * 2 - 1, d), 18, 10, () => new THREE.Vector3(t, 0, 0))); both(n, gold, sheet((u, t) => blade(t * 2 - 1, u * 2 - 1, 0), 18, 1, () => new THREE.Vector3(0, 0, -1))); }
      // a small drain slot in the chin fairing
      { const c = new THREE.Vector3(3.92, -0.36, -3.15); both(n, blackIn, at(new THREE.SphereGeometry(1, 14, 8), [c.x, c.y, c.z], [0, 0.1, 0.5], [0.05, 0.035, 0.2])); } }
    // ---- the engine bulges under each shoulder, with their seams
    { const G2 = [[-3.6, 0.05, 0.04, -0.5], [-2.8, 0.55, 0.32, -0.6], [-1.4, 0.98, 0.56, -0.68], [0.6, 1.14, 0.68, -0.68], [2.8, 1.08, 0.66, -0.56], [4.8, 0.9, 0.6, -0.3], [6.2, 0.7, 0.5, 0]], sec = (z: number, d = 0) => { const q = ease(G2, z); return [z, q[1]! + d, q[2]! + d, q[3]!] as [number, number, number, number]; }, pod = loft(Array.from({ length: 33 }, (_, i) => sec(-3.6 + 9.8 * i / 32)), 36); both(n, belly, pod.translate(3.5, 0, 0)); for (const z of [-2.2, -0.6, 1.2, 3.2]) both(n, blackIn, loft([sec(z - 0.02, 0.008), sec(z + 0.02, 0.008)], 36).translate(3.5, 0, 0)); }
    put(n.build());

    // ---- wings: short, drooping and set well back, with two blue panels let into each trailing edge
    const DROOP = 0.17; this.tip.set(11.25, -0.95, 5.2);
    for (const s of [1, -1]) {
      const side = (g: THREE.BufferGeometry) => s > 0 ? g : flip(g), W = (k: Kit, m: THREE.Material, p: P2[], t: number, y = 0) => k.add(m, side(at(flat(plate(p, t)), [0, y, 0]))), w = new Kit();
      W(w, black, [[-1.2, -2.6], [0, -1.5], [5.3, 1.75], [5.85, 2.4], [5.8, 3], [-1.2, 3]], 0.22); W(w, shade, [[-0.6, -1.6], [1.8, 0], [1.8, 2.3], [-0.6, 2.6]], 0.2, -0.13);
      for (const [A, C] of [[[1.2, -0.6], [1.2, 2.9]], [[1.2, 1.5], [5.6, 2.35]], [[3.4, 0.75], [3.3, 2.9]]] as [P2, P2][]) w.add(seam, side(at(flat(plate(strip(A, C, 0.03), 0.222)), [0, 0, 0])));
      const g = w.build(); g.rotation.z = -s * DROOP; put(g, s * 5.55, 0.05, 1.4);
      const fl = new Kit(); W(fl, black, [[-0.4, 0], [5.8, 0], [5.6, 0.95], [-0.4, 0.95]], 0.18); W(fl, blue, [[0.35, 0.14], [2.4, 0.14], [2.4, 0.72], [0.2, 0.72]], 0.25); W(fl, blue, [[2.75, 0.14], [5.35, 0.14], [5.2, 0.72], [2.75, 0.72]], 0.25); const h = fl.build(); h.position.set(0, 0, 3.05); g.add(h); this.flaps.push(h);
    }
    // ---- tall fins swept back to a point, leaning outwards, with a blue strip down the trailing edge
    { const curve = (p: P2[], q: number) => new THREE.CatmullRomCurve3(p.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal").getPoints(q).map(v => [v.x, v.z] as P2), L = curve([[-0.3, -0.7], [1.2, 0.35], [2.7, 1.55], [4, 3], [5.2, 5.1]], 28), T = curve([[5.2, 5.1], [3.7, 4.2], [1.9, 3.75], [-0.3, 3.7]], 24), back = (x: number) => { let i = 0; while (i < T.length - 2 && T[i + 1]![0] > x) i++; const p = T[i]!, q = T[i + 1]!; return p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]); }, X = Array.from({ length: 13 }, (_, i) => 0.9 + i * 0.27), edge: P2[] = [...X.map(x => [x, back(x) - 0.1] as P2), ...X.map(x => [x, back(x) - 0.1 - (0.62 - (x - 0.9) * 0.1)] as P2).reverse()];
      const F = new Kit().add(matt, flat(plate([...L, ...T.slice(1)], 0.18))).add(blue, flat(plate(edge, 0.26))).add(matt, flat(plate([[-0.3, -0.9], [0.32, 0], [0.3, 3.5], [-0.3, 3.8]], 0.4))); for (const [A, C] of [[[1.9, 1.2], [1.9, 2.9]], [[1.9, 1.7], [3.4, 2.8]], [[0.5, 0.2], [0.5, 3.6]]] as [P2, P2][]) F.add(seam, flat(plate(strip(A, C, 0.03), 0.19)));
      for (const s of [1, -1]) { const g = F.build(); if (s < 0) g.traverse(m => { if (m instanceof THREE.Mesh) m.geometry = flip(m.geometry); }); g.rotation.z = s * 1.02; put(g, s * 3.75, 0.85, 1.5); } }

    // ---- three engines: long black pods with red tail rings
    const TAIL = [[3.1, 0.36], [0, 0], [-3.1, 0.36]] as const, e = new Kit(); for (const [x, y] of TAIL) { const T = (m: THREE.Material, p: P2[], q = 36) => e.add(m, at(lathe(p, q), [x, y, 0])); T(black, [[0.02, 3.4], [0.6, 3.7], [1, 4.3], [1.2, 5.1], [1.24, 6]]); T(red, [[1.26, 5.95], [1.26, 6.4], [1.16, 7.2], [1, 7.72], [0.92, 7.75]]); T(dark, [[0.92, 7.75], [0.86, 6.6]]); e.add(this.ringMat, tor(0.9, 0.04, 36), [x, y, 7.6]).add(seam, tor(1.225, 0.02, 40), [x, y, 5.3]); } put(e.build());
    this.burners(TAIL); this.foldOut({ skin: shade, band: red, metal: steel, trim: gold, core, blue: lamp }); this.hoverJets([[3.05, -1.3, 0.4], [-3.05, -1.3, 0.4], [0, -1.15, -4.4]]);
    this.arms(black, 1.3, 1.12, 0.3); this.wheels(white, white, tyre, hub, [[0, -0.9, -7.6, 1.5, 0.42, true], [3.4, -0.75, 0.6, 1.6, 0.52, false], [-3.4, -0.75, 0.6, 1.6, 0.52, false]]);
    this.animate(0, { power: 0, pitch: 0, roll: 0, brake: false, gear: 0 });
  }
}
