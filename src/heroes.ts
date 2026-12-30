import * as THREE from "three";
import { along, egg, flatTone, inked, melt, painted, rod, skin, slab, trim, twin, wrapped, type Pen, type Solid, type V3 } from "./sculpt";

/** The two heroes. In flight gear they are T-Bone and Razor; in overalls, Chance and Jake. */
export type HeroId = "tbone" | "razor";
export type Form = "swat" | "civil";
export interface Hero { root: THREE.Group; torso: THREE.Group; head: THREE.Group; arms: THREE.Group[]; legs: THREE.Group[]; tail: THREE.Group }
/** `armed`: Glovatrix launchers on, hands up and ready. `tam`: Chance's brother, in a ferryman's coat. */
export interface Kitted { armed?: boolean; tam?: boolean }
type P2 = [number, number];

const INK = "#0b0a10", BLUE = "#1450c8", RED = "#ee1020", COAL = "#23242d", TEAL = "#2f7886", W = 0.011;
/** Where things join, and how big each one is. T-Bone is broad and heavy, Razor slim and wiry. */
export const BUILD = { tbone: { neck: 2.1, shoulder: [0.6, 1.85], hip: [0.27, 0.92], arm: 1.3, leg: 1.25 }, razor: { neck: 1.9, shoulder: [0.35, 1.7], hip: [0.17, 0.84], arm: 0.85, leg: 0.9 } } as const;

// ---------------------------------------------------------------- shared colours, and a store so each part is only ever sculpted once
const tone = new Map<string, THREE.Material>(), T = (c: string) => { let m = tone.get(c); if (!m) tone.set(c, m = flatTone(new THREE.Color(c).getHex())); return m; };
const store = new Map<string, THREE.Group>(), once = (k: string, f: () => THREE.Group) => { let g = store.get(k); if (!g) store.set(k, g = f()); return g.clone(true); };
const group = (...o: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...o); return g; };
const solid = (s: Solid, c: string | THREE.Material, cell = 0.026, line = true) => inked(skin(s, cell), typeof c === "string" ? T(c) : c, line);
const fur = (who: HeroId) => who === "tbone" ? "#eab23c" : "#cc5f1e", furShade = (who: HeroId) => who === "tbone" ? "#7a4a22" : "#8a4518";

// ---------------------------------------------------------------- drawing
/** A smooth line through points. */
function flow(g: Pen, p: P2[], shut = false) { const n = p.length, at = (i: number) => shut ? p[(i + n) % n]! : p[Math.max(0, Math.min(n - 1, i))]!; g.beginPath(); g.moveTo(...p[0]!); for (let i = 0; i < (shut ? n : n - 1); i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); g.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]); } if (shut) g.closePath(); }
const stroke = (g: Pen, w = W, c = INK) => { g.lineWidth = w; g.strokeStyle = c; g.stroke(); }, wash = (g: Pen, c: string) => { g.fillStyle = c; g.fillRect(-9, -9, 18, 18); };
/** A straight-edged patch with an ink edge. */
const patch = (g: Pen, p: P2[], c: string, w = W) => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.closePath(); g.fillStyle = c; g.fill(); if (w) stroke(g, w); };
const pen = (g: Pen, p: P2[], w = W) => { flow(g, p); stroke(g, w); };
/** Do the same on both sides. */
const each = (g: Pen, f: (g: Pen) => void) => { f(g); g.save(); g.scale(-1, 1); f(g); g.restore(); };

/** A stiff piece of cloth between two edges. */
function cloth(a: V3[], b: V3[], th: number, c: string) {
  const n = a.length, R = 5, P: number[] = [], I: number[] = [], A = a.map(v => new THREE.Vector3(...v)), B = b.map(v => new THREE.Vector3(...v)); for (const s of [1, -1]) for (let i = 0; i < n; i++) for (let j = 0; j < R; j++) { const t = j / (R - 1), p = A[i]!.clone().lerp(B[i]!, t), u = A[Math.min(n - 1, i + 1)]!.clone().lerp(B[Math.min(n - 1, i + 1)]!, 0.5).sub(A[Math.max(0, i - 1)]!.clone().lerp(B[Math.max(0, i - 1)]!, 0.5)), m = u.cross(B[i]!.clone().sub(A[i]!)).normalize(); p.addScaledVector(m, s * th / 2); P.push(p.x, p.y, p.z); }
  const at = (s: number, i: number, j: number) => s * n * R + i * R + j, q = (a: number, b: number, c: number, d: number) => I.push(a, b, c, a, c, d); for (let i = 0; i < n - 1; i++) { for (let j = 0; j < R - 1; j++) { q(at(0, i, j), at(0, i + 1, j), at(0, i + 1, j + 1), at(0, i, j + 1)); q(at(1, i, j), at(1, i, j + 1), at(1, i + 1, j + 1), at(1, i + 1, j)); } q(at(0, i, 0), at(1, i, 0), at(1, i + 1, 0), at(0, i + 1, 0)); q(at(0, i, R - 1), at(0, i + 1, R - 1), at(1, i + 1, R - 1), at(1, i, R - 1)); }
  for (let j = 0; j < R - 1; j++) { q(at(0, 0, j), at(0, 0, j + 1), at(1, 0, j + 1), at(1, 0, j)); q(at(0, n - 1, j), at(1, n - 1, j), at(1, n - 1, j + 1), at(0, n - 1, j + 1)); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return inked(g, T(c));
}
const flip = (p: V3[]): V3[] => p.map(([x, y, z]) => [-x, y, z]);
/** The same cloth on both sides. The far side is walked backwards so that it faces outwards too. */
const cloths = (a: V3[], b: V3[], th: number, c: string) => group(cloth(a, b, th, c), cloth(flip(a).reverse(), flip(b).reverse(), th, c));

// ---------------------------------------------------------------- heads
function sculptHead(who: HeroId, form: Form, tam: boolean) {
  const big = who === "tbone", swat = form === "swat", F = fur(who), g = new THREE.Group();
  const face = big ? melt(0.1, egg([0, 0.46, 0.04], [0.25, 0.25, 0.27]), egg([0, 0.24, 0], [0.37, 0.2, 0.29]), twin(egg([0.25, 0.255, -0.05], [0.17, 0.165, 0.21])), egg([0, 0.23, -0.25], [0.26, 0.135, 0.17]), egg([0, 0.12, -0.19], [0.23, 0.1, 0.18]), egg([0, 0.335, -0.26], [0.095, 0.08, 0.15]))
    : melt(0.07, egg([0, 0.42, 0.04], [0.225, 0.23, 0.25]), egg([0, 0.22, -0.02], [0.2, 0.16, 0.23]), egg([0, 0.2, -0.24], [0.165, 0.095, 0.19]), egg([0, 0.12, -0.19], [0.13, 0.08, 0.15]), egg([0, 0.28, -0.26], [0.075, 0.07, 0.15]), twin(egg([0.22, 0.225, -0.06], [0.14, 0.125, 0.11])), twin(rod([0.16, 0.26, -0.07], [0.44, 0.385, 0.0], 0.1, 0.016, 0.8)), twin(rod([0.18, 0.19, -0.07], [0.4, 0.05, 0.0], 0.09, 0.016, 0.8)));
  const tufts = big ? melt(0.03, twin(rod([0.34, 0.34, 0.02], [0.455, 0.44, 0.05], 0.07, 0.014, 0.7)), twin(rod([0.36, 0.26, 0.02], [0.47, 0.33, 0.05], 0.07, 0.014, 0.7))) : twin(rod([0.28, 0.28, -0.02], [0.425, 0.27, 0.02], 0.06, 0.016, 0.75)), neck = big ? rod([0, 0.14, 0.05], [0, 0.03, 0.06], 0.25, 0.24) : rod([0, 0.12, 0.05], [0, -0.16, 0.03], 0.1, 0.12);
  const lips = (g: Pen) => {
    wash(g, F); if (big && swat) { // the grin, cheek to cheek
      const up: P2[] = [[-0.33, 0.35], [-0.27, 0.268], [-0.15, 0.226], [0, 0.216], [0.15, 0.226], [0.27, 0.268], [0.33, 0.35]], lo: P2[] = [[0.33, 0.35], [0.292, 0.215], [0.17, 0.155], [0, 0.138], [-0.17, 0.155], [-0.292, 0.215], [-0.33, 0.35]]; flow(g, [...up, ...lo.slice(1, -1)], true); g.fillStyle = "#fbfbf6"; g.fill(); stroke(g, 0.015);
      pen(g, [[-0.3, 0.262], [-0.16, 0.192], [0, 0.177], [0.16, 0.192], [0.3, 0.262]], 0.007); for (const x of [-0.21, -0.14, -0.07, 0, 0.07, 0.14, 0.21]) pen(g, [[x, 0.224 + x * x * 0.55], [x, 0.142 + x * x * 0.7]], 0.005); each(g, g => { patch(g, [[0.225, 0.252], [0.265, 0.275], [0.262, 0.19]], "#fbfbf6", 0.008); pen(g, [[0.3, 0.385], [0.345, 0.36], [0.352, 0.32]], 0.013); });
    } else if (big) { pen(g, [[-0.3, 0.3], [-0.22, 0.2], [-0.1, 0.16], [0, 0.168], [0.1, 0.16], [0.22, 0.2], [0.3, 0.3]], 0.013); each(g, g => pen(g, [[0.265, 0.335], [0.31, 0.31], [0.325, 0.27]], 0.011)); }
    else { pen(g, [[-0.265, 0.285], [-0.19, 0.185], [-0.08, 0.135], [0, 0.152], [0.08, 0.135], [0.19, 0.185], [0.265, 0.285]], 0.013); each(g, g => pen(g, [[0.235, 0.315], [0.275, 0.295], [0.285, 0.255]], 0.011)); }
    if (big) each(g, g => { for (const [x, y] of [[0.1, 0.275], [0.13, 0.3], [0.145, 0.262]] as P2[]) pen(g, [[x, y], [x + 0.032, y + 0.004]], 0.006); }); pen(g, big ? [[-0.045, 0.082], [0, 0.074], [0.045, 0.082]] : [[-0.03, 0.088], [0, 0.082], [0.03, 0.088]], 0.009);
  };
  g.add(solid(melt(0.03, face, tufts, neck), painted([-0.52, -0.3, 0.52, 0.8], lips, g => wash(g, F), 768), 0.026));
  // nose
  const nz = big ? -0.41 : -0.43, ny = big ? (swat ? 0.375 : 0.345) : swat ? 0.3 : 0.285; g.add(solid(big ? melt(0.03, rod([-0.078, ny + 0.005, nz], [0.078, ny + 0.005, nz], 0.032, 0.032), rod([-0.05, ny - 0.015, nz - 0.01], [0, ny - 0.095, nz - 0.012], 0.034, 0.018), rod([0.05, ny - 0.015, nz - 0.01], [0, ny - 0.095, nz - 0.012], 0.034, 0.018), rod([0, ny, nz - 0.015], [0, ny - 0.06, nz - 0.02], 0.04, 0.02)) : melt(0.03, rod([-0.058, ny, nz], [0.058, ny, nz], 0.028, 0.028), rod([-0.035, ny - 0.01, nz - 0.01], [0, ny - 0.07, nz - 0.012], 0.03, 0.02), rod([0.035, ny - 0.01, nz - 0.01], [0, ny - 0.07, nz - 0.012], 0.03, 0.02)), big ? "#6d3f1f" : "#2c2c33", 0.013));
  // ears: a tall cup with a dark inside
  const [a, b, r] = big ? [[0.235, 0.52, 0.07], [0.43, 0.785, 0.09], 0.125] as const : [[0.19, 0.47, 0.07], [0.365, 0.83, 0.09], 0.105] as const; g.add(solid(twin(rod([...a], [...b], r, 0.014, 0.6)), F, 0.018), solid(twin(rod([a[0] + 0.022, a[1] + 0.02, a[2] - 0.034], [b[0] - 0.012, b[1] - 0.05, b[2] - 0.028], r * 0.66, 0.01, 0.55)), furShade(who), 0.014, false));
  const top = big ? 0.475 : 0.435, cx = big ? 0.278 : 0.25, cyr = big ? 0.268 : 0.235, cz = big ? 0.305 : 0.28, brow = big ? 0 : -0.052, tail = (c: string, x: number, y: number) => { const o = Math.sign(x); g.add(solid(egg([x * 1.05, y, 0.255], [0.055, 0.05, 0.045]), c, 0.02)); for (const [u, w] of [[0.13, 0], [-0.05, 0.05]] as P2[]) g.add(cloth([[x, y + 0.02, 0.25], [x + o * 0.1, y + u * 0.6 + 0.07, 0.31 + w], [x + o * 0.2, y + u + 0.055, 0.34 + w], [x + o * 0.33, y + u + 0.05, 0.35 + w]], [[x, y - 0.02, 0.25], [x + o * 0.09, y + u * 0.6 - 0.055, 0.31 + w], [x + o * 0.2, y + u - 0.075, 0.34 + w], [x + o * 0.325, y + u + 0.035, 0.35 + w]], 0.02, c)); };
  if (swat) { // cowl: blue helmet above, black mask below, blank white eyes
    const cowl = trim(melt(0.06, egg([0, top, 0.045], [cx, cyr, cz]), egg([0, 0.41 + brow, -0.14], [cx * 0.76, 0.1, 0.135])), (_, y, z) => 0.345 + brow - 0.1 * Math.max(0, Math.min(1, (z + 0.1) / 0.35)) - y);
    const front = (g: Pen) => { wash(g, BLUE); g.save(); g.translate(0, brow); g.scale(big ? 1 : 0.93, 1); flow(g, [[-0.5, 0.2], [-0.5, 0.45], [-0.3, 0.5], [-0.2, 0.548], [-0.1, 0.5], [0, 0.432], [0.1, 0.5], [0.2, 0.548], [0.3, 0.5], [0.5, 0.45], [0.5, 0.2]], true); g.fillStyle = "#16161d"; g.fill(); each(g, g => patch(g, [[0.032, 0.398], [0.085, 0.38], [0.17, 0.398], [0.222, 0.492], [0.16, 0.478], [0.09, 0.44]], "#ffffff", 0.004)); patch(g, [[-0.118, 0.695], [0, 0.668], [0.118, 0.695], [0, 0.462]], RED, 0.013); g.restore(); };
    const back = (g: Pen) => { wash(g, BLUE); g.fillStyle = "#16161d"; g.fillRect(-1, 0, 2, 0.45 + brow); }; g.add(solid(cowl, painted([-0.34, 0.15, 0.34, 0.78], front, back), 0.018)); tail("#1b1b22", big ? -0.2 : 0.17, big ? 0.4 : 0.35);
  } else { // cap on back to front, and big friendly eyes
    const red = tam ? "#24365c" : "#dc1c22", cap = trim(egg([0, top + 0.01, 0.045], [cx, cyr, cz]), (_, y, z) => top + 0.075 - 0.19 * Math.max(0, Math.min(1, (z + 0.12) / 0.4)) - y), y = top + 0.035;
    g.add(solid(cap, painted([-0.34, 0.15, 0.34, 0.78], g => { wash(g, red); patch(g, [[-0.055, y + 0.095], [0.055, y + 0.095], [0.055, y + 0.125], [-0.055, y + 0.125]], "#f0b090", 0.006); }, g => wash(g, red)), 0.018)); tail(red, big ? 0.2 : -0.17, top - 0.06);
    const ex = big ? 0.082 : 0.072, ey = top + 0.025, ez = big ? -0.232 : -0.205; g.add(solid(twin(egg([ex, ey, ez], big ? [0.084, 0.108, 0.06] : [0.07, 0.085, 0.055], [0.12, 0, -0.08])), "#ffffff", 0.014)); g.add(solid(twin(egg([ex - 0.016, ey + 0.006, ez - 0.05], [0.027, 0.036, 0.018])), "#0b0a10", 0.009, false));
  }
  return g;
}
export function heroHead(who: HeroId, form: Form, tam = false) { return once(`head ${who} ${form} ${tam}`, () => sculptHead(who, form, tam)); }

// ---------------------------------------------------------------- bodies
function sculptBody(who: HeroId, form: Form, tam: boolean) {
  const big = who === "tbone", swat = form === "swat", g = new THREE.Group(), C = tam ? "#96702c" : TEAL;
  const body = big ? melt(0.16, egg([0, 1.64, 0], [0.49, 0.36, 0.33]), twin(rod([0, 1.88, 0.04], [0.47, 1.85, 0.03], 0.23, 0.2)), egg([0, 1.25, -0.01], [0.36, 0.4, 0.31]), egg([0, 0.99, 0.01], [0.37, 0.2, 0.29]), egg([0, 2.05, 0.05], [0.3, 0.13, 0.24])) : melt(0.12, egg([0, 1.54, 0], [0.3, 0.29, 0.215]), twin(rod([0.05, 1.72, 0.03], [0.28, 1.69, 0.02], 0.13, 0.125)), egg([0, 1.16, 0], [0.235, 0.3, 0.2]), egg([0, 0.9, 0], [0.265, 0.17, 0.215]));
  const hip = big ? (g: Pen) => patch(g, [[0.55, 1.12], [0.55, 0.96], [0.13, 0.74], [0.09, 0.82], [0.3, 1.02]], RED) : (g: Pen) => patch(g, [[0.4, 1.0], [0.4, 0.86], [0.12, 0.66], [0.07, 0.74], [0.2, 0.97]], RED);
  let front: (g: Pen) => void, back: (g: Pen) => void;
  if (swat && big) {
    front = g => { wash(g, BLUE); each(g, g => { patch(g, [[0.17, 1.96], [0.35, 1.95], [0.6, 2.06], [0.4, 2.3], [0.1, 2.3]], RED); patch(g, [[0.19, 1.3], [0.29, 1.3], [0.33, 2.0], [0.21, 2.0]], RED); patch(g, [[0.3, 1.66], [0.8, 1.69], [0.8, 1.42], [0.3, 1.36]], RED); patch(g, [[0.15, 1.32], [0.26, 1.32], [0.29, 1.12], [0.24, 0.94], [0.15, 0.9], [0.19, 1.1]], RED); hip(g); }); patch(g, [[-0.15, 1.77], [0, 1.735], [0.15, 1.77], [0.15, 1.32], [0, 1.245], [-0.15, 1.32]], RED); patch(g, [[-0.24, 2.3], [0.24, 2.3], [0.2, 2.05], [0, 1.78], [-0.2, 2.05]], "#c9dcfb"); pen(g, [[-0.06, 1.98], [0, 1.955], [0.05, 1.98]], 0.007); };
    back = g => { wash(g, BLUE); each(g, g => { patch(g, [[0.14, 1.4], [0.25, 1.4], [0.35, 2.3], [0.22, 2.3]], RED); hip(g); }); patch(g, [[-1, 1.42], [1, 1.42], [1, 1.66], [-1, 1.66]], RED); };
  } else if (swat) {
    front = g => { wash(g, BLUE); each(g, g => { patch(g, [[0.1, 1.2], [0.2, 1.2], [0.22, 1.6], [0.12, 1.6]], RED); hip(g); }); patch(g, [[-0.2, 1.0], [0.2, 1.0], [0.2, 1.21], [-0.2, 1.21]], RED); patch(g, [[-0.16, 2], [0.16, 2], [0.11, 1.76], [0.04, 1.8], [0, 1.74], [-0.04, 1.8], [-0.11, 1.76]], "#22222a"); pen(g, [[0, 1.75], [0.006, 1.5], [0, 1.21]], 0.009); pen(g, [[0, 1.0], [0.005, 0.85], [0, 0.7]], 0.009); pen(g, [[-0.07, 0.9], [0, 0.885], [0.07, 0.9]], 0.007); };
    back = g => { wash(g, BLUE); each(g, hip); patch(g, [[-1, 1.0], [1, 1.0], [1, 1.21], [-1, 1.21]], RED); };
  } else {
    const w = big ? 1.08 : 1.02, h = big ? 0.055 : 0.042, v = big ? 1.62 : 1.56, t = big ? 2.3 : 2.05, x = big ? 0.27 : 0.13;
    front = g => { wash(g, C); patch(g, [[-x, t], [x, t], [x * 0.9, big ? 2.0 : 1.8], [0, v], [-x * 0.9, big ? 2.0 : 1.8]], "#f7f6f2"); pen(g, [[0, v], [0.012, 1.4], [0, w]], 0.01); pen(g, [[0, w], [0, 0.6]], 0.009); if (big) { pen(g, [[0.2, 1.3], [0.215, 1.22], [0.21, w]], 0.007); pen(g, [[-0.14, 1.34], [-0.155, 1.24], [-0.15, w]], 0.007); } patch(g, [[-1, w - h], [1, w - h], [1, w + h], [-1, w + h]], "#4a4d55"); g.beginPath(); g.ellipse(0, w, big ? 0.115 : 0.078, big ? 0.068 : 0.05, 0, 0, 7); g.fillStyle = "#d4def4"; g.fill(); stroke(g); g.beginPath(); g.ellipse(big ? -0.26 : -0.14, big ? 1.7 : 1.5, big ? 0.105 : 0.068, big ? 0.062 : 0.042, 0, 0, 7); g.fillStyle = "#fbfbf8"; g.fill(); stroke(g, 0.009); };
    back = g => { wash(g, C); pen(g, [[0, 2], [0, 0.6]], 0.008); patch(g, [[-1, w - h], [1, w - h], [1, w + h], [-1, w + h]], "#4a4d55"); };
  }
  g.add(solid(body, painted([-0.75, 0.6, 0.75, 2.3], front, back, 640), 0.042));
  if (swat && big) { // black fur-edged collar, chest pouches
    g.add(cloths([[0, 1.77, -0.355], [0.11, 1.93, -0.35], [0.2, 2.05, -0.3], [0.255, 2.11, -0.2], [0.275, 2.13, -0.12], [0.285, 2.14, -0.04], [0.27, 2.15, 0.1], [0.18, 2.15, 0.23], [0, 2.15, 0.29]], [[0.012, 1.73, -0.375], [0.21, 1.86, -0.4], [0.37, 1.99, -0.36], [0.54, 2.07, -0.27], [0.43, 2.12, -0.2], [0.55, 2.21, -0.12], [0.42, 2.25, 0.06], [0.26, 2.3, 0.3], [0, 2.32, 0.4]], 0.035, "#1c1c24"));
    g.add(solid(twin(slab([0.262, 1.54, -0.355], [0.147, 0.285, 0.08], 0.055, [0.04, -0.2, 0.02])), COAL, 0.034));
  } else if (swat) { // padded red life-vest collar, belt pouches
    g.add(solid(twin(melt(0.08, slab([0.185, 1.7, -0.205], [0.115, 0.21, 0.06], 0.05, [-0.12, -0.12, 0.06]), slab([0.185, 1.89, -0.03], [0.105, 0.055, 0.19], 0.05, [0, 0, -0.2]), slab([0.18, 1.74, 0.17], [0.115, 0.17, 0.05], 0.045, [0.1, 0, 0]))), "#f01430", 0.03), solid(twin(slab([0.182, 1.12, -0.235], [0.118, 0.205, 0.075], 0.05, [0, -0.22, 0])), COAL, 0.03));
  } else { const k = big ? 1 : 0.56, q = (x: number, h: number, z: number): V3 => [x * k, big ? h : 1.8 + (h - 2.1) * 0.62, z * (big ? 1 : 0.62)]; g.add(cloths([q(0.03, big ? 1.66 : 1.73, -0.35), q(0.17, 1.92, -0.35), q(0.25, 2.08, -0.25), q(0.29, 2.13, -0.05), q(0.2, 2.13, 0.22), q(0, 2.13, 0.29)], [q(0.1, big ? 1.68 : 1.74, -0.38), q(0.33, 1.84, -0.4), q(0.41, 2.02, -0.3), q(0.39, 2.13, -0.04), q(0.27, 2.18, 0.28), q(0, 2.18, 0.37)], 0.026, C)); }
  if (tam) { g.add(solid(melt(0.05, rod([-0.2, 2.1, -0.24], [0.2, 2.1, -0.24], 0.1, 0.1), twin(rod([0.2, 2.1, -0.24], [0.33, 2.1, 0.04], 0.1, 0.1)), twin(rod([0.33, 2.1, 0.04], [0, 2.1, 0.3], 0.1, 0.1)), slab([0.2, 1.82, -0.4], [0.085, 0.27, 0.03], 0.025, [0.08, 0, 0.06])), "#f0b52f", 0.024)); }
  return g;
}

// ---------------------------------------------------------------- arms and hands
const v = (p: V3) => new THREE.Vector3(...p), arr = (p: THREE.Vector3): V3 => [p.x, p.y, p.z];
/** An arm from the shoulder at the origin, through the elbow, to the wrist. `s` is the side; `palm` is the way the palm faces. */
function sculptArm(who: HeroId, form: Form, s: number, E: V3, Wr: V3, palm: V3, gun: boolean, tam: boolean) {
  const big = who === "tbone", swat = form === "swat", g = new THREE.Group(), F = fur(who), C = swat ? BLUE : tam ? "#96702c" : TEAL, r = big ? 1.12 : 0.86, e = v(E), w = v(Wr), d = w.clone().sub(e).normalize(), u = e.clone().normalize(), inn = v(palm).addScaledVector(d, -v(palm).dot(d)).normalize(), side = d.clone().cross(inn).multiplyScalar(-1); if (side.dot(new THREE.Vector3(0, 0.35, -1)) < 0) side.negate();
  const at = (a: number, b: number, c: number) => arr(w.clone().addScaledVector(d, a * r).addScaledVector(inn, b * r).addScaledVector(side, c * r)), on = (t: number) => arr(e.clone().lerp(w, t)), bone: V3[] = [[0, 0, 0], E, Wr], limb = (S: Solid, m: string | THREE.Material, cell = 0.034) => { const q = skin(S, cell); along(q, bone, [s, 0, 0]); return inked(q, typeof m === "string" ? T(m) : m); }, L1 = e.length(), L = L1 + w.distanceTo(e);
  const flared = (S: Solid, h: number, n = u, o = new THREE.Vector3()) => trim(S, (x, y, z) => (x - o.x) * n.x + (y - o.y) * n.y + (z - o.z) * n.z - h);
  if (big) {
    const stripe = (g: Pen) => { wash(g, swat ? F : "#f7f6f2"); if (swat) { g.scale(s, 1); const a = L1 / L; for (const [y, o] of [[a + 0.1, 0.02], [a + 0.2, 0.08], [a + 0.3, 0.0]] as P2[]) { flow(g, [[o - 0.42, y], [o - 0.1, y - 0.045], [o + 0.36, y - 0.02], [o + 0.05, y + 0.035]], true); g.fillStyle = "#7a4522"; g.fill(); stroke(g, 0.012); } } };
    g.add(limb(melt(0.09, rod([0, 0, 0], E, 0.16, 0.155), rod(E, Wr, 0.168, swat ? 0.115 : 0.14), egg(on(0.35), [0.17, 0.17, 0.17])), wrapped(stripe)));
    g.add(limb(flared(melt(0.08, egg([-s * 0.03, 0, 0], [0.235, 0.225, 0.225]), rod([0, 0, 0], arr(u.clone().multiplyScalar(0.4)), 0.2, 0.222)), 0.3), swat ? wrapped(g => { wash(g, BLUE); g.scale(s, 1); patch(g, [[-0.3, 0.03], [0.34, 0.06], [0.0, 0.33]], RED, 0.012); }) : C));
  } else g.add(limb(flared(melt(0.07, egg([-s * 0.02, 0, 0], [0.142, 0.14, 0.14]), rod([0, 0, 0], E, 0.128, 0.118), rod(E, on(1.05), 0.12, swat ? 0.142 : 0.13)), -0.045, d, w), wrapped(g => { wash(g, C); if (swat) { g.scale(s, 1); patch(g, [[-0.25, 0.14], [0.38, 0.17], [0.05, 0.31]], RED, 0.012); } })));
  // hand: palm, three curled fingers and a thumb; fingerless gloves in flight gear
  const wrist = rod(on(big ? 0.62 : 0.72), at(0.05, 0, 0), (big ? 0.128 : 0.088) + (swat ? 0.022 : 0), (swat ? 0.118 : 0.098) * r), palmS = melt(0.05, rod(at(0.05, 0, -0.03), at(0.13, 0, 0.0), 0.1 * r, 0.1 * r), rod(at(0.15, 0, -0.075), at(0.15, 0, 0.075), 0.078 * r, 0.082 * r));
  const fingers = melt(0.012, ...[-0.092, 0, 0.092].flatMap((c, i) => [rod(at(0.19, 0.008, c * 0.95), at(0.265 - (i === 0 ? 0.02 : 0), 0.035, c), 0.05 * r, 0.05 * r), rod(at(0.265 - (i === 0 ? 0.02 : 0), 0.035, c), at(0.25, 0.115, c), 0.05 * r, 0.043 * r)]), rod(at(0.12, 0.07, 0.13), at(0.15, 0.085, 0.145), 0.043 * r, 0.045 * r), rod(at(0.15, 0.085, 0.145), at(0.21, 0.12, 0.11), 0.045 * r, 0.036 * r));
  if (swat) g.add(solid(melt(0.035, trim(wrist, (x, y, z) => -((x - on(0.68)[0]) * d.x + (y - on(0.68)[1]) * d.y + (z - on(0.68)[2]) * d.z)), palmS, rod(at(0.03, 0.02, 0.07), at(0.135, 0.075, 0.137), 0.054 * r, 0.054 * r), ...[-0.092, 0, 0.092].map(c => rod(at(0.15, 0, c * 0.95), at(0.205, 0.008, c), 0.057 * r, 0.057 * r))), "#1d1d25", 0.022), solid(fingers, F, 0.019)); else g.add(solid(melt(0.02, wrist, palmS, fingers), F, 0.02));
  if (gun) { // the Glovatrix: three barrels on a steel plate, strapped over the glove
    const turn = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side.clone(), inn.clone().negate(), side.clone().cross(inn.clone().negate()))), tr: V3 = [turn.x, turn.y, turn.z]; g.add(solid(slab(at(0.03, -0.125, 0), [0.155 * r, 0.03 * r, 0.13 * r], 0.014, tr), "#8b95a4", 0.015));
    for (const c of [-0.105, 0, 0.105]) { const a = at(-0.03, -0.2, c), b = at(0.36, -0.2, c), o = v(b); g.add(solid(flared(melt(0.01, rod(a, b, 0.052 * r, 0.052 * r), rod(at(0.31, -0.2, c), at(0.36, -0.2, c), 0.06 * r, 0.06 * r)), 0, d, o), "#2b6fe0", 0.012)); const bore = new THREE.Mesh(new THREE.CircleGeometry(0.037 * r, 20), T("#07070b")); bore.position.copy(v(at(0.362, -0.2, c))); bore.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d); g.add(bore, cloth([at(0.08, -0.257, c - 0.035), at(0.08, -0.264, c), at(0.08, -0.257, c + 0.035)], [at(0.2, -0.26, c), at(0.2, -0.262, c), at(0.2, -0.26, c)], 0.008, RED)); }
    for (const a of [-0.13, -0.075, -0.02]) { const q = new THREE.TorusGeometry((big ? 0.125 : 0.112) * r, 0.022 * r, 10, 28), o = inked(q, T("#c8101e")); o.position.copy(v(at(a, 0, 0))); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d); g.add(o); }
  }
  return g;
}
export function heroArm(who: HeroId, form: Form, s: number, E: V3, Wr: V3, palm: V3, gun = false, tam = false) { return once(`arm ${who} ${form} ${s} ${E} ${Wr} ${palm} ${gun} ${tam}`, () => sculptArm(who, form, s, E, Wr, palm, gun, tam)); }

// ---------------------------------------------------------------- legs, paws and boots
/** A leg from the hip at the origin, through the knee, to the ankle. The foot is level and turned out by `toe`. */
function sculptLeg(who: HeroId, form: Form, s: number, K: V3, A: V3, tam: boolean, toe: number, stand: boolean) {
  const big = who === "tbone", swat = form === "swat", g = new THREE.Group(), F = fur(who), C = swat ? BLUE : tam ? "#5d4a34" : TEAL, r = big ? 1 : 0.76, a = v(A), k = v(K), d = a.clone().sub(k).normalize(), [hx, hy] = BUILD[who].hip;
  const cuff = trim(melt(0.08, rod([0, -0.02, 0.01], K, 0.235 * r, 0.198 * r), rod(K, arr(a.clone().addScaledVector(d, 0.08)), 0.195 * r, 0.232 * r), egg(K, [0.2 * r, 0.2 * r, 0.21 * r])), (x, y, z) => (x - a.x) * d.x + (y - a.y) * d.y + (z - a.z) * d.z), q = skin(cuff, 0.036); along(q, [[0, 0, 0], K, A], [s, 0, 0]);
  const hipBand = (g: Pen) => { g.save(); g.scale(s, 1); g.translate(-hx, -hy); patch(g, big ? [[0.55, 1.12], [0.55, 0.96], [0.13, 0.74], [0.09, 0.82], [0.3, 1.02]] : [[0.4, 1.0], [0.4, 0.86], [0.12, 0.66], [0.07, 0.74], [0.2, 0.97]], RED); g.restore(); }, box: [number, number, number, number] = [-0.4, -0.8, 0.4, 0.3];
  const m = !stand ? wrapped(g => { wash(g, C); if (swat) { flow(g, [[-1, 0.16], [-0.5, 0.2], [0, 0.1], [0.5, 0.2], [1, 0.16], [1, 0.34], [0.5, 0.38], [0, 0.28], [-0.5, 0.38], [-1, 0.34]], true); g.fillStyle = RED; g.fill(); stroke(g, 0.014); } }) : swat ? painted(box, g => { wash(g, C); hipBand(g); pen(g, [[-0.09 + s * 0.1, -0.44], [0 + s * 0.1, -0.46], [0.06 + s * 0.1, -0.43]], 0.007); }, g => { wash(g, C); hipBand(g); })
    : painted(box, g => { wash(g, C); g.save(); g.scale(s, 1); pen(g, big ? [[0.03, 0.02], [0.02, -0.26], [0.2, -0.3], [0.27, -0.28]] : [[0.04, 0.02], [0.0, -0.2], [0.13, -0.25], [0.2, -0.24]], 0.009); pen(g, big ? [[0.03, -0.01], [0.27, 0.05]] : [[0.04, 0.0], [0.2, 0.04]], 0.009); g.restore(); }, g => wash(g, C)); g.add(inked(q, m));
  const f = new THREE.Group(), z = big ? 1.12 : 0.92, L = (x: number) => x * z; f.position.copy(a); f.rotation.y = -s * toe; const flat = (_: number, y: number) => -(y + L(0.2)); f.add(once(`foot ${who} ${swat}`, () => {
    if (!swat) return group(solid(trim(melt(0.09, egg([0, L(-0.05), 0.02], [L(0.17), L(0.12), L(0.18)]), egg([0, L(-0.12), L(-0.2)], [L(0.185), L(0.115), L(0.26)]), egg([0, L(-0.13), L(0.08)], [L(0.15), L(0.1), L(0.15)])), flat), "#45464c", 0.024), solid(trim(trim(melt(0.09, egg([0, L(-0.15), L(-0.2)], [L(0.2), L(0.11), L(0.275)]), egg([0, L(-0.15), L(0.08)], [L(0.165), L(0.1), L(0.165)])), flat), (_, y) => y + L(0.168)), "#26262c", 0.02));
    const toes = [-1, 0, 1].map(i => rod([L(i * 0.075), L(-0.11), L(-0.2)], [L(i * 0.13), L(-0.145), L(-0.38) + Math.abs(i) * 0.03], L(0.075), L(0.066))); return group(solid(trim(melt(0.022, melt(0.1, egg([0, L(-0.02), 0.02], [L(0.17), L(0.14), L(0.17)]), egg([0, L(-0.11), L(-0.12)], [L(0.18), L(0.11), L(0.21)]), egg([0, L(-0.12), L(0.08)], [L(0.14), L(0.1), L(0.13)])), ...toes), flat), F, 0.026), solid(melt(0, ...[-1, 0, 1].map(i => rod([L(i * 0.137), L(-0.145), L(-0.425) + Math.abs(i) * 0.03], [L(i * 0.152), L(-0.188), L(-0.51) + Math.abs(i) * 0.03], L(0.024), 0.003))), "#ffffff", 0.0105)); })); g.add(f); return g;
}
export function heroLeg(who: HeroId, form: Form, s: number, K: V3, A: V3, toe: number, stand = false, tam = false) { return once(`leg ${who} ${form} ${s} ${K} ${A} ${toe} ${stand} ${tam}`, () => sculptLeg(who, form, s, K, A, tam, toe, stand)); }

const heroTail = (who: HeroId) => once(`tail ${who}`, () => { const big = who === "tbone", r = big ? 0.085 : 0.07, P: V3[] = [[0, 0, 0], [-0.04, -0.16, 0.2], [-0.16, -0.24, 0.38], [-0.34, -0.18, 0.46], [-0.46, -0.02, 0.44], [-0.5, 0.12, 0.38]], R = [0.8, 0.95, 1.15, 1.35, 1.2, 0.08]; return group(solid(melt(0.05, ...P.slice(1).map((p, i) => rod(P[i]!, p, r * R[i]!, r * R[i + 1]!)), rod(P[4]!, [-0.6, 0.02, 0.4], r, 0.005)), fur(who), 0.03)); });

/** One of the heroes, standing at the origin, facing -z. */
export function makeHero(who: HeroId, form: Form = "swat", { armed = false, tam = false }: Kitted = {}): Hero {
  const big = who === "tbone", B = BUILD[who], root = new THREE.Group(), torso = new THREE.Group(), head = new THREE.Group(); torso.add(once(`body ${who} ${form} ${tam}`, () => sculptBody(who, form, tam))); head.add(heroHead(who, form, tam)); head.position.set(0, B.neck, big ? -0.07 : -0.05); torso.add(head); root.add(torso);
  const at = (s: number, a: THREE.Object3D) => { const p = new THREE.Group(); p.position.set(s * B.shoulder[0], B.shoulder[1], 0.01); p.add(a); torso.add(p); return p; };
  let arms: THREE.Group[]; if (armed) { // launcher forward, steadied by the other hand
    if (big) { at(1, heroArm(who, form, 1, [0.16, -0.34, -0.1], [-0.13, -0.42, -0.42], [0.1, -1, 0], true)); at(-1, heroArm(who, form, -1, [-0.16, -0.36, -0.08], [0.34, -0.53, -0.42], [0.2, 0.9, -0.3])); } else { at(1, heroArm(who, form, 1, [0.13, -0.29, -0.12], [-0.06, -0.12, -0.4], [-0.2, -0.75, 0.5], true)); at(-1, heroArm(who, form, -1, [-0.14, -0.3, -0.1], [0.17, -0.24, -0.36], [0.6, 0.6, -0.3])); } arms = [new THREE.Group(), new THREE.Group()];
  } else arms = [-1, 1].map(s => at(s, big ? heroArm(who, form, s, [s * 0.13, -0.35, 0.05], [s * 0.1, -0.64, -0.1], [-s, 0, 0.25], false, tam) : heroArm(who, form, s, [s * 0.15, -0.31, 0.06], [s * 0.13, -0.6, -0.09], [-s, 0, 0.3])));
  const legs = [-1, 1].map(s => { const l = new THREE.Group(); l.position.set(s * B.hip[0], B.hip[1], 0); l.add(big ? heroLeg(who, form, s, [s * 0.12, -0.34, -0.04], [s * 0.17, -0.69, 0], 0.5, true, tam) : heroLeg(who, form, s, [s * 0.14, -0.31, -0.05], [s * 0.18, -0.65, 0], 0.5, true)); root.add(l); return l; });
  const tail = new THREE.Group(); tail.add(heroTail(who)); tail.position.set(0, big ? 0.98 : 0.92, big ? 0.24 : 0.17); root.add(tail); return { root, torso, head, arms, legs, tail };
}
/** Seated crew for a cockpit: head and shoulders at half size, with the neck at the origin. */
export function makeCrew(who: HeroId) { const h = makeHero(who), g = new THREE.Group(); h.torso.removeFromParent(); h.torso.position.y = -BUILD[who].neck; g.add(h.torso); for (const a of h.arms) a.rotation.x = 0.85; g.scale.setScalar(0.5); g.traverse(o => { o.castShadow = false; }); return g; }
/** Someone sitting astride or at the controls, with hands and feet put exactly where they are wanted. */
export function makeRider(who: HeroId, o: { seat: V3; lean: number; knee: V3; foot: V3; hand: V3; s: number }) {
  const big = who === "tbone", B = BUILD[who], g = new THREE.Group(), h = makeHero(who), S = o.s, trimmed = (p: THREE.Vector3): V3 => [p.x, p.y, p.z].map(n => Math.round(n * 1000) / 1000) as V3; for (const l of [...h.legs, ...h.arms]) l.removeFromParent();
  h.root.scale.setScalar(S); h.root.position.set(o.seat[0], o.seat[1] - (B.hip[1] - 0.2) * S, o.seat[2]); h.root.rotation.x = -o.lean; h.head.rotation.x = o.lean * 0.95; h.tail.scale.setScalar(0.75); h.tail.rotation.set(-0.5, big ? 0.6 : 0, 0); h.root.updateMatrix(); g.add(h.root);
  for (const s of [1, -1]) {
    const hip = new THREE.Vector3(s * B.hip[0], B.hip[1], 0).applyMatrix4(h.root.matrix), sh = new THREE.Vector3(s * B.shoulder[0], B.shoulder[1], 0).applyMatrix4(h.root.matrix), hand = v([s * o.hand[0], o.hand[1], o.hand[2]]), away = hand.clone().sub(sh).divideScalar(S), L = Math.max(away.length() * 1.04, big ? 0.68 : 0.64), D = away.length(), out = new THREE.Vector3(s * 0.75, -1, 0.35).addScaledVector(away, -new THREE.Vector3(s * 0.75, -1, 0.35).dot(away) / (D * D)).normalize(), elbow = away.clone().multiplyScalar(0.5).addScaledVector(out, Math.sqrt(Math.max(0, L * L - D * D)) / 2);
    const arm = heroArm(who, "swat", s, trimmed(elbow), trimmed(away), [-s * 0.3, -1, 0]); arm.position.copy(sh); arm.scale.setScalar(S); const leg = heroLeg(who, "swat", s, trimmed(v([s * o.knee[0], o.knee[1], o.knee[2]]).sub(hip).divideScalar(S)), trimmed(v([s * o.foot[0], o.foot[1] + 0.12 * S, o.foot[2] + 0.05]).sub(hip).divideScalar(S)), 0.12); leg.position.copy(hip); leg.scale.setScalar(S); g.add(arm, leg);
  } return g;
}
