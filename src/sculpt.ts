import * as THREE from "three";

/**
 * Sculpting for cartoon characters. Soft shapes are melted together into one smooth skin, coloured from a small
 * painted picture, shaded in flat tones and outlined in ink.
 */
export type V3 = [number, number, number];
type F = (x: number, y: number, z: number) => number;
/** A solid: how far any point is from its surface, and a box that contains it. */
export interface Solid { f: F; lo: V3; hi: V3 }
export type Bone = V3[];
const { abs, max, min, sqrt, hypot } = Math;

const spin = (r?: V3) => { if (!r) return null; return new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r))).transpose().elements; };
const around = (c: V3, q: number): [V3, V3] => [[c[0] - q, c[1] - q, c[2] - q], [c[0] + q, c[1] + q, c[2] + q]];
/** Egg: centre, radii, turn. */
export function egg(c: V3, r: V3, turn?: V3): Solid {
  const m = spin(turn), [lo, hi] = around(c, max(...r)), [a, b, d] = r; return { lo, hi, f(x, y, z) { x -= c[0]; y -= c[1]; z -= c[2]; if (m) { const X = m[0]! * x + m[3]! * y + m[6]! * z, Y = m[1]! * x + m[4]! * y + m[7]! * z; z = m[2]! * x + m[5]! * y + m[8]! * z; x = X; y = Y; } const p = sqrt((x / a) ** 2 + (y / b) ** 2 + (z / d) ** 2), q = sqrt((x / a / a) ** 2 + (y / b / b) ** 2 + (z / d / d) ** 2); return q < 1e-9 ? -min(a, b, d) : p * (p - 1) / q; } };
}
/** Sausage from a to b, with its own radius at each end. `flat` squashes it front to back. */
export function rod(a: V3, b: V3, ra: number, rb: number, flat = 1): Solid {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = (b[2] - a[2]) / flat, L = dx * dx + dy * dy + dz * dz || 1e-9, q = max(ra, rb) * max(1, flat); return { lo: [min(a[0], b[0]) - q, min(a[1], b[1]) - q, min(a[2], b[2]) - q], hi: [max(a[0], b[0]) + q, max(a[1], b[1]) + q, max(a[2], b[2]) + q], f(x, y, z) { x -= a[0]; y -= a[1]; z = (z - a[2]) / flat; let t = (x * dx + y * dy + z * dz) / L; t = t < 0 ? 0 : t > 1 ? 1 : t; return (hypot(x - dx * t, y - dy * t, z - dz * t) - ra - (rb - ra) * t) * min(1, flat); } };
}
/** Box with rounded edges: centre, half sizes, rounding, turn. */
export function slab(c: V3, h: V3, r: number, turn?: V3): Solid {
  const m = spin(turn), [lo, hi] = around(c, hypot(...h) + r), [a, b, d] = [h[0] - r, h[1] - r, h[2] - r]; return { lo, hi, f(x, y, z) { x -= c[0]; y -= c[1]; z -= c[2]; if (m) { const X = m[0]! * x + m[3]! * y + m[6]! * z, Y = m[1]! * x + m[4]! * y + m[7]! * z; z = m[2]! * x + m[5]! * y + m[8]! * z; x = X; y = Y; } const p = abs(x) - a, q = abs(y) - b, s = abs(z) - d; return hypot(max(p, 0), max(q, 0), max(s, 0)) + min(max(p, q, s), 0) - r; } };
}
/** Melt solids into each other; `k` is how softly. */
export function melt(k: number, ...S: Solid[]): Solid {
  const n = S.length; return { lo: [0, 1, 2].map(i => min(...S.map(s => s.lo[i]!)) - k / 4) as V3, hi: [0, 1, 2].map(i => max(...S.map(s => s.hi[i]!)) + k / 4) as V3, f(x, y, z) { let d = S[0]!.f(x, y, z); for (let i = 1; i < n; i++) { const e = S[i]!.f(x, y, z), h = max(k - abs(d - e), 0) / (k || 1); d = min(d, e) - h * h * k * 0.25; } return d; } };
}
/** Keep only the part of a solid where `g` is negative, with a slightly rounded edge. */
export function trim(s: Solid, g: F, k = 0.03): Solid { return { ...s, f(x, y, z) { const a = s.f(x, y, z), b = g(x, y, z), h = max(k - abs(a - b), 0) / k; return max(a, b) + h * h * k * 0.25; } }; }
/** The same solid on both sides. */
export const twin = (s: Solid): Solid => { const q = max(abs(s.lo[0]), abs(s.hi[0])); return { f: (x, y, z) => s.f(abs(x), y, z), lo: [-q, s.lo[1], s.lo[2]], hi: [q, s.hi[1], s.hi[2]] }; };
export const mirror = (s: Solid): Solid => ({ f: (x, y, z) => s.f(-x, y, z), lo: [-s.hi[0], s.lo[1], s.lo[2]], hi: [-s.lo[0], s.hi[1], s.hi[2]] });

/** Turn a solid into a smooth skin (surface nets, then each point is pulled exactly onto the surface). */
export function skin(s: Solid, cell = 0.026): THREE.BufferGeometry {
  const o = s.lo.map(v => v - cell * 1.7), N = s.hi.map((v, i) => Math.ceil((v - o[i]!) / cell + 2.7)), [nx, ny, nz] = N as V3, D = new Float32Array(nx * ny * nz).fill(1), at = (i: number, j: number, k: number) => i + nx * (j + ny * k), B = 4;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) { // skip whole blocks far from the surface
    const c = s.f(o[0]! + (i + 1.5) * cell, o[1]! + (j + 1.5) * cell, o[2]! + (k + 1.5) * cell), far = abs(c) > cell * B * 1.6; for (let c2 = k; c2 < min(k + B, nz); c2++) for (let b = j; b < min(j + B, ny); b++) for (let a = i; a < min(i + B, nx); a++) D[at(a, b, c2)] = far ? c : s.f(o[0]! + a * cell, o[1]! + b * cell, o[2]! + c2 * cell);
  }
  const id = new Int32Array(D.length).fill(-1), P: number[] = [], M: number[] = [], I: number[] = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let X = 0, Y = 0, Z = 0, n = 0, m = 0; for (let q = 0; q < 8; q++) if (D[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]! < 0) m++; if (!m || m === 8) continue;
    for (let q = 0; q < 8; q++) for (const b of [1, 2, 4]) { if (q & b) continue; const r = q | b, u = D[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]!, v = D[at(i + (r & 1), j + (r >> 1 & 1), k + (r >> 2))]!; if (u < 0 === v < 0) continue; const t = u / (u - v); X += (q & 1) + (b === 1 ? t : 0); Y += (q >> 1 & 1) + (b === 2 ? t : 0); Z += (q >> 2) + (b === 4 ? t : 0); n++; }
    id[at(i, j, k)] = P.length / 3; let x = o[0]! + (i + X / n) * cell, y = o[1]! + (j + Y / n) * cell, z = o[2]! + (k + Z / n) * cell, gx = 0, gy = 0, gz = 1; const e = cell * 0.12;
    for (let r = 0; r < 3; r++) { gx = s.f(x + e, y, z) - s.f(x - e, y, z); gy = s.f(x, y + e, z) - s.f(x, y - e, z); gz = s.f(x, y, z + e) - s.f(x, y, z - e); const l = hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; if (r < 2) { const d = max(-cell * 0.6, min(cell * 0.6, s.f(x, y, z) / max(0.4, l / (2 * e)))); x -= gx * d; y -= gy * d; z -= gz * d; } } P.push(x, y, z); M.push(gx, gy, gz);
  }
  const quad = (a: number, b: number, c: number, d: number, f: boolean) => { if (min(a, b, c, d) < 0) return; if (f) I.push(a, b, c, a, c, d); else I.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = D[at(i, j, k)]! < 0; if (a !== D[at(i + 1, j, k)]! < 0) quad(id[at(i, j - 1, k - 1)]!, id[at(i, j, k - 1)]!, id[at(i, j, k)]!, id[at(i, j - 1, k)]!, a); if (a !== D[at(i, j + 1, k)]! < 0) quad(id[at(i - 1, j, k - 1)]!, id[at(i - 1, j, k)]!, id[at(i, j, k)]!, id[at(i, j, k - 1)]!, a); if (a !== D[at(i, j, k + 1)]! < 0) quad(id[at(i - 1, j - 1, k)]!, id[at(i, j - 1, k)]!, id[at(i, j, k)]!, id[at(i - 1, j, k)]!, a); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(M, 3)); g.setIndex(I); return g;
}
/** Note where each point sits on a limb: round it (measured from `out`) and along it, from 0 to 1. */
export function along(g: THREE.BufferGeometry, bone: Bone, out: V3) {
  const P = g.attributes.position!, A = new Float32Array(P.count * 3), B = bone.map(b => new THREE.Vector3(...b)), len = B.slice(1).map((b, i) => b.distanceTo(B[i]!)), tot = len.reduce((a, b) => a + b, 0), p = new THREE.Vector3(), q = new THREE.Vector3(), O = new THREE.Vector3(...out);
  for (let v = 0; v < P.count; v++) { p.fromBufferAttribute(P, v); let best = 1e9, s = 0; B.slice(1).forEach((b, i) => { const a = B[i]!, d = b.clone().sub(a), l = len[i]!, t = max(0, min(1, q.copy(p).sub(a).dot(d) / l / l)), c = a.clone().addScaledVector(d, t), e = c.distanceTo(p); if (e < best) { best = e; const y = d.normalize(), x = O.clone().addScaledVector(y, -O.dot(y)).normalize(), z = x.clone().cross(y), r = p.clone().sub(c); A[v * 3] = r.dot(x); A[v * 3 + 1] = r.dot(z); A[v * 3 + 2] = (s + l * t) / tot; } s += len[i]!; }); }
  g.setAttribute("bone", new THREE.BufferAttribute(A, 3)); return g;
}

// ---------------------------------------------------------------- colour
let steps: THREE.DataTexture | null = null;
const tones = () => { if (!steps) { const d = new Uint8Array(64).map((_, i) => i < 34 ? 92 : i < 36 ? 175 : 255); steps = new THREE.DataTexture(d, 64, 1, THREE.RedFormat); steps.minFilter = steps.magFilter = THREE.LinearFilter; steps.needsUpdate = true; } return steps; };
/** A flat cartoon colour. */
export const flatTone = (c: number, x: object = {}) => { const m = new THREE.MeshToonMaterial({ color: c, gradientMap: tones(), ...x }); m.onBeforeCompile = s => { s.fragmentShader = level(s.fragmentShader); }; m.customProgramCacheKey = () => "tone"; return m; };
/** Paint stays the colour it was painted: no light washes it out, and no shadow hides it completely. */
const level = (f: string) => f.replace("#include <opaque_fragment>", "vec3 paint = max(diffuseColor.rgb, vec3(0.004)), lit = outgoingLight / paint; float peak = max(lit.r, max(lit.g, lit.b)); outgoingLight = max(outgoingLight * min(1.0, 1.05 / max(peak, 0.001)), paint * 0.08);\n#include <opaque_fragment>");
export type Pen = CanvasRenderingContext2D;
/** Painted on the front and the back, seen straight on. `box` is the area covered: x0, y0, x1, y1. */
export function painted(box: [number, number, number, number], front: (g: Pen) => void, back: (g: Pen) => void, size = 512) {
  const [x0, y0, x1, y1] = box, m = flatTone(0xffffff), h = Math.round(size * (y1 - y0) / (x1 - x0)); m.map = sheet(size * 2, h, g => { [front, back].forEach((d, i) => { g.save(); g.beginPath(); g.rect(i * size, 0, size, h); g.clip(); g.translate(i * size, h); g.scale(size / (x1 - x0), -h / (y1 - y0)); g.translate(-x0, -y0); d(g); g.restore(); }); });
  return project(m, "face", `vec2 q = (vAt.xy - vec2(${x0.toFixed(4)}, ${y0.toFixed(4)})) / vec2(${(x1 - x0).toFixed(4)}, ${(y1 - y0).toFixed(4)}); q = clamp(q, 0.004, 0.996); q.x *= 0.5; vec2 gx = dFdx(q), gy = dFdy(q); if (vFace > 0.0) q.x += 0.5;`);
}
/** Painted round a limb. Across is the angle from the outside of the limb (-1 to 1, front is positive), down is along it. */
export function wrapped(draw: (g: Pen) => void, w = 512, h = 512) {
  const m = flatTone(0xffffff); m.map = sheet(w, h, g => { g.translate(w / 2, 0); g.scale(w / 2, h); draw(g); });
  return project(m, "wrap", `float an = atan(vAt.y, vAt.x) / 6.2831853; vec2 q = vec2(an + 0.5, 1.0 - vAt.z), r = vec2(fract(an + 1.0), q.y), gx = dFdx(q), gy = dFdy(q), hx = dFdx(r), hy = dFdy(r); if (dot(hx, hx) + dot(hy, hy) < dot(gx, gx) + dot(gy, gy)) { gx = hx; gy = hy; }`);
}
function sheet(w: number, h: number, draw: (g: Pen) => void) { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d")!; g.lineJoin = g.lineCap = "round"; draw(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function project(m: THREE.MeshToonMaterial, kind: "face" | "wrap", find: string) {
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vAt; varying float vFace;${kind === "wrap" ? " attribute vec3 bone;" : ""}`).replace("#include <begin_vertex>", `#include <begin_vertex>\nvAt = ${kind === "wrap" ? "bone" : "position"}; vFace = normal.z;`);
    s.fragmentShader = level(s.fragmentShader).replace("#include <common>", "#include <common>\nvarying vec3 vAt; varying float vFace;").replace("#include <map_fragment>", `{ ${find} diffuseColor *= textureGrad(map, q, gx, gy); }`);
  }; m.customProgramCacheKey = () => kind + find; return m;
}
let line: THREE.MeshBasicMaterial | null = null;
/** The ink line: the skin again, a little larger and inside out. It keeps about the same width on screen. */
function ink() {
  if (line) return line; line = new THREE.MeshBasicMaterial({ color: 0x08070b, side: THREE.BackSide }); line.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nfloat big = length(modelMatrix[0].xyz), away = -(modelViewMatrix * vec4(position, 1.0)).z; transformed += normal * clamp(away * 0.0017, 0.003, 0.016) / big;"); }; line.customProgramCacheKey = () => "ink"; return line;
}
/** A skin with its colour and its outline. */
export function inked(g: THREE.BufferGeometry, m: THREE.Material, outline = true): THREE.Group {
  if (!g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.attributes.position!.count * 2), 2)); const o = new THREE.Group(), a = new THREE.Mesh(g, m); a.castShadow = true; o.add(a); if (outline) o.add(new THREE.Mesh(g, ink())); return o;
}
