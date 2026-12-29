import type { JetKind } from "./airliners"; import { SPEC } from "./airliners";

/** Where everything is at Megakat International. Runways run east to west; piers of gates lie between them. */
export const RN = -1000, RS = 1260, R0 = -4000, R1 = -1910, RW = 30, ENTRY = -1950, OUT_X = -3190, IN_X = -3280;
export interface Pier { z: number; wide: boolean; home: boolean }
export const PIERS: Pier[] = [{ z: -640, wide: false, home: true }, { z: -407, wide: false, home: true }, { z: -64, wide: true, home: false }, { z: 319, wide: true, home: false }, { z: 662, wide: false, home: true }, { z: 895, wide: false, home: true }];
export const PX0 = -3110, PX1 = -2005, HALF_PIER = 13;
/** Taxi lanes between neighbouring piers: planes leave on one and arrive on the other. */
export const LANES = PIERS.slice(0, -1).map((p, i) => { const q = PIERS[i + 1]!; const room = p.wide || q.wide ? 45 : 30; return { out: p.z + (p.wide ? 104 : 64) + room, in: q.z - (q.wide ? 104 : 64) - room }; });
export interface Stand { x: number; z: number; yaw: number; kind: JetKind; line: number; full: boolean; pier: number; side: number; flight: number }

const rng = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
function makeStands() {
  const R = rng(777), out: Stand[] = []; PIERS.forEach((p, pi) => { for (const side of [-1, 1]) { let x = PX1 - (p.wide ? 62 : 44); while (x > PX0 + (p.wide ? 34 : 18)) {
    const big = p.wide && (pi === 3 ? R() < 0.68 : R() < 0.3), kind: JetKind = p.wide ? big ? "a380" : "wide" : R() < 0.26 ? "regional" : "single", S = SPEC[kind], w = p.wide ? (big ? 88 : 72) : 42; out.push({ x: x - w / 2 + 21, z: p.z + side * ((p.wide ? 30 : 26) + S.L / 2), yaw: side > 0 ? 0 : Math.PI, kind, line: p.home ? Math.floor(R() * 6) : R() < 0.22 ? 0 : 6 + Math.floor(R() * 8), full: R() < 0.88, pier: pi, side, flight: -1 }); x -= w;
  } } }); return out;
}

// ---------------------------------------------------------------- routes
type P2 = [number, number];
/** Straight lines joined by arcs, as points about 2 m apart. */
export function route(pts: P2[], r: number) {
  const X: number[] = [], Z: number[] = [], K: number[] = []; const line = (a: P2, b: P2) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(d / 2)); for (let i = X.length ? 1 : 0; i <= n; i++) { X.push(a[0] + (b[0] - a[0]) * i / n); Z.push(a[1] + (b[1] - a[1]) * i / n); K.push(0); } }; let at = pts[0]!;
  for (let i = 1; i < pts.length - 1; i++) {
    const c = pts[i]!, b = pts[i + 1]!, a = pts[i - 1]!, u: P2 = [a[0] - c[0], a[1] - c[1]], v: P2 = [b[0] - c[0], b[1] - c[1]], lu = Math.hypot(...u), lv = Math.hypot(...v); u[0] /= lu; u[1] /= lu; v[0] /= lv; v[1] /= lv; const ang = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]))), q = Math.min(r / Math.tan(ang / 2), lu * 0.48, lv * 0.48), R = q * Math.tan(ang / 2);
    const s: P2 = [c[0] + u[0] * q, c[1] + u[1] * q], e: P2 = [c[0] + v[0] * q, c[1] + v[1] * q]; line(at, s); const h = Math.hypot(u[0] + v[0], u[1] + v[1]), D = Math.hypot(q, R), o: P2 = [c[0] + (u[0] + v[0]) / h * D, c[1] + (u[1] + v[1]) / h * D], a0 = Math.atan2(s[1] - o[1], s[0] - o[0]); let da = Math.atan2(e[1] - o[1], e[0] - o[0]) - a0; da = Math.atan2(Math.sin(da), Math.cos(da)); const n = Math.max(2, Math.ceil(Math.abs(da) * R / 2)); for (let k = 1; k <= n; k++) { X.push(o[0] + Math.cos(a0 + da * k / n) * R); Z.push(o[1] + Math.sin(a0 + da * k / n) * R); K.push(R); } at = e;
  } line(at, pts[pts.length - 1]!); const S = [0]; for (let i = 1; i < X.length; i++) S.push(S[i - 1]! + Math.hypot(X[i]! - X[i - 1]!, Z[i]! - Z[i - 1]!)); return { X, Z, K, S, len: S[S.length - 1]! };
}
/** One day's work for one plane, sampled four times a second: x, y, z, yaw, pitch, wheels. */
export const HZ = 4; class Track { d: number[] = []; get t() { return this.d.length / 6 / HZ; } put(x: number, y: number, z: number, yaw: number, pitch = 0, gear = 1) { this.d.push(x, y, z, yaw, pitch, gear); } last() { return this.d.slice(-6) as [number, number, number, number, number, number]; } hold(s: number) { const l = this.last(); for (let i = 0; i < s * HZ; i++) this.put(...l); }
  roll(pts: P2[], r: number, top: number, v0: number, v1: number, L: number, back = false) {
    const p = route(pts, r), n = p.S.length, V = p.K.map(k => k ? Math.min(top, Math.sqrt(1.15 * k)) : top), a = back ? 0.5 : 0.85; V[0] = v0; V[n - 1] = v1; for (let i = 1; i < n; i++) V[i] = Math.min(V[i]!, Math.sqrt(V[i - 1]! ** 2 + 2 * a * (p.S[i]! - p.S[i - 1]!))); for (let i = n - 2; i >= 0; i--) V[i] = Math.min(V[i]!, Math.sqrt(V[i + 1]! ** 2 + 2 * a * (p.S[i + 1]! - p.S[i]!)));
    const at = (s: number): P2 => { if (s <= 0) { const f = s / 2; return [p.X[0]! + (p.X[1]! - p.X[0]!) * f, p.Z[0]! + (p.Z[1]! - p.Z[0]!) * f]; } if (s >= p.len) { const f = (s - p.len) / (p.S[n - 1]! - p.S[n - 2]!); return [p.X[n - 1]! + (p.X[n - 1]! - p.X[n - 2]!) * f, p.Z[n - 1]! + (p.Z[n - 1]! - p.Z[n - 2]!) * f]; } let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (p.S[m]! <= s) lo = m; else hi = m; } const f = (s - p.S[lo]!) / (p.S[hi]! - p.S[lo]!); return [p.X[lo]! + (p.X[hi]! - p.X[lo]!) * f, p.Z[lo]! + (p.Z[hi]! - p.Z[lo]!) * f]; };
    let s = 0, i = 0; while (s < p.len - 0.05) { while (i < n - 2 && p.S[i + 1]! <= s) i++; const f = (s - p.S[i]!) / (p.S[i + 1]! - p.S[i]!), v = Math.max(0.25, Math.sqrt(V[i]! ** 2 + (V[i + 1]! ** 2 - V[i]! ** 2) * f)); s = Math.min(p.len, s + v / HZ); const q = at(s), A = at(s - L * 0.2), B = at(s + L * 0.2), g = back ? -1 : 1; this.put(q[0], 0, q[1], Math.atan2(-(B[0] - A[0]) * g, -(B[1] - A[1]) * g)); }
  }
}
export interface Flight { stand: Stand; start: number; pushEnd: number; data: Float32Array; n: number; air: [number, number] }
export const DAY = 900; const SLOT = 37.5, WEST = Math.PI / 2;

function depart(s: Stand) {
  const S = SPEC[s.kind], T = new Track(), wide = S.L > 50, lane = LANES[s.side > 0 ? s.pier : s.pier - 1]!, zl = lane.out; T.put(s.x, 0, s.z, s.yaw); T.hold(1); T.roll([[s.x, s.z], [s.x, zl], [s.x + (wide ? 75 : 52), zl]], wide ? 40 : 28, 2.4, 0, 0, S.L, true); const pushEnd = T.t; T.hold(9);
  T.roll([[s.x + (wide ? 75 : 52), zl], [OUT_X, zl], [OUT_X, RN + 130], [ENTRY, RN + 130], [ENTRY, RN + 92]], wide ? 48 : 40, 13, 0, 0, S.L); T.hold(7); T.roll([[ENTRY, RN + 92], [ENTRY, RN], [ENTRY - 95, RN]], 45, 8, 0, 0, S.L); T.hold(3); const go = T.t, acc = wide ? 2.15 : 2.5, Vr = wide ? 77 : 72;
  let x = T.last()[0], y = 0, v = 0, p = 0, vy = 0, up = 0; while (x > -10500) { const dt = 1 / HZ; v = Math.min(v + acc * dt * (y > 0 ? 0.35 : 1), 105); x -= v * dt; if (v > Vr) { p = Math.min(0.21, p + 0.05 * dt); if (p > 0.12) vy = Math.min(vy + 2.6 * dt, 14); y += vy * dt; } if (y > 0) up += dt; T.put(x, y, RN, WEST, p, 1 - Math.max(0, Math.min(1, (up - 6) / 5))); } return { T, go, pushEnd };
}
function arrive(s: Stand) {
  const S = SPEC[s.kind], T = new Track(), wide = S.L > 50, lane = LANES[s.side > 0 ? s.pier : s.pier - 1]!, TD = -2110; let x = TD + 5600, v = 71; const dt = 1 / HZ; while (x > TD) { x -= v * dt; const d = Math.max(0, x - TD), y = d > 420 ? (d - 420) * 0.066 + 14.5 : 14.5 * (d / 420) ** 1.9; T.put(x, y, RS, WEST, d > 420 ? 0.045 : 0.045 + 0.04 * (1 - d / 420), Math.max(0, Math.min(1, (4200 - d) / 500))); } const down = T.t; let p = 0.085;
  while (v > 10) { v -= 2.6 * dt; x -= v * dt; p = Math.max(0, p - 0.03 * dt); T.put(x, 0, RS, WEST, p); } const X = Math.min(x, -3090); T.roll([[x, RS], [X - 85, RS], [IN_X, RS - (X - 85 - IN_X)], [IN_X, lane.in], [s.x, lane.in], [s.x, s.z]], wide ? 42 : 30, 12, 10, 0, S.L); return { T, down };
}

let plan: { stands: Stand[]; flights: Flight[] } | null = null;
/** Every flight leaves its own gate, takes off, and comes back to that gate. Nobody is cleared to move unless the whole route is free. */
export function timetable() {
  if (plan) return plan; const stands = makeStands(), R = rng(99), flights: Flight[] = [], able = stands.filter(s => (s.side > 0 ? s.pier < PIERS.length - 1 : s.pier > 0) && s.x < PX1 - 150), used = new Set<number>(), tracks: { r: number; p: Float32Array }[] = [];
  const N = Math.round(DAY / SLOT); for (let i = 0; i < N; i++) search: for (let tries = 0; tries < 70; tries++) {
    const wantBig = i % 3 === 0, s = able[Math.floor(R() * able.length)]!; if (s.flight >= 0 || (wantBig && tries < 40 && s.kind !== (i % 6 ? "wide" : "a380"))) continue; const D = depart(s), A = arrive(s), up = i * SLOT, start = up - D.go; for (let k = 0; k < N; k++) {
      const slot = (i * 7 + k + tries) % N; if (used.has(slot)) continue; let land = slot * SLOT + 12; while (land < up + 60) land += DAY; const begin = land - A.down; if (begin < start + D.T.t + 5 || begin + A.T.t > start + DAY - 25) continue;
      const r = Math.max(SPEC[s.kind].L, SPEC[s.kind].span) / 2 + 1, p = new Float32Array(DAY * 2).fill(1e9), lay = (T: Track, t0: number) => { for (let t = 0; t < T.t; t++) { const o = Math.floor(t * HZ) * 6; if (T.d[o + 1]! > 25) continue; const q = ((Math.round(t0 + t) % DAY) + DAY) % DAY; p[q * 2] = T.d[o]!; p[q * 2 + 1] = T.d[o + 2]!; } }; lay(D.T, start); lay(A.T, begin);
      let clash = false; for (const o of tracks) { const m = (r + o.r) ** 2; for (let q = 0; q < DAY; q++) { const a = p[q * 2]!, b = o.p[q * 2]!; if (a > 1e8 || b > 1e8) continue; if ((a - b) ** 2 + (p[q * 2 + 1]! - o.p[q * 2 + 1]!) ** 2 < m) { clash = true; break; } } if (clash) break; } if (clash) continue;
      const gap = Math.round((begin - start) * HZ), data = new Float32Array((gap + A.T.d.length / 6) * 6); data.set(D.T.d); data.set(A.T.d, gap * 6); s.full = true; s.flight = flights.length; used.add(slot); tracks.push({ r, p }); flights.push({ stand: s, start: ((start % DAY) + DAY) % DAY, pushEnd: D.pushEnd, data, n: data.length / 6, air: [D.T.t, begin - start] }); break search;
    }
  } return plan = { stands, flights };
}
