import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { box, cyl, loft } from "./core/models";

/** Full-size passenger jets, in metres, nose at -z and wheels on y = 0. Paint, windows and airline names are drawn by one shader. */
export type JetKind = "regional" | "single" | "wide" | "a380";
interface Spec { L: number; w: number; h: number; cy: number; span: number; root: number; mid: number; tip: number; sweep: number; wingAt: number; engines: { x: number; r: number; l: number }[]; fin: number; stab: number; winglet: number; decks: number[]; cockpit: [number, number]; title: number }
export const SPEC: Record<JetKind, Spec> = {
  regional: { L: 32, w: 1.5, h: 1.65, cy: 3.2, span: 28.7, root: 5.6, mid: 3.4, tip: 1.3, sweep: 0.46, wingAt: 0.34, engines: [{ x: 4.6, r: 0.92, l: 3.6 }], fin: 5.6, stab: 11.8, winglet: 1.6, decks: [0.22], cockpit: [0.2, 0.58], title: 1.15 },
  single: { L: 37.6, w: 1.98, h: 2.07, cy: 3.75, span: 35.8, root: 7, mid: 4.1, tip: 1.55, sweep: 0.47, wingAt: 0.33, engines: [{ x: 5.75, r: 1.2, l: 4.4 }], fin: 6.6, stab: 12.5, winglet: 2.3, decks: [0.2], cockpit: [0.2, 0.56], title: 1.5 },
  wide: { L: 64, w: 2.9, h: 2.95, cy: 5.5, span: 61, root: 11.6, mid: 7.4, tip: 2.4, sweep: 0.56, wingAt: 0.33, engines: [{ x: 9.7, r: 1.75, l: 6.4 }], fin: 10, stab: 20, winglet: 2.6, decks: [0.16], cockpit: [0.2, 0.52], title: 2.4 },
  a380: { L: 72.7, w: 3.57, h: 4.25, cy: 7.1, span: 79.8, root: 17.6, mid: 10.4, tip: 3.8, sweep: 0.62, wingAt: 0.27, engines: [{ x: 14.8, r: 1.75, l: 6.2 }, { x: 25.6, r: 1.75, l: 6.2 }], fin: 14.4, stab: 30, winglet: 1.3, decks: [-0.06, 0.52], cockpit: [0.03, 0.27], title: 2.3 },
};
/** Airlines. The first six fly at home, the next eight across the oceans, the last two carry freight. All are invented. */
export const LINES: { name: string; c: number; font: string }[] = [
  { name: "MEGAKAT", c: 0x0c4a8a, font: "800 92px" }, { name: "northwind", c: 0x0f8f86, font: "700 100px" }, { name: "Kestrel", c: 0xd9551e, font: "italic 800 104px" }, { name: "zephyr", c: 0x6a3fa8, font: "600 104px" }, { name: "SOLARA", c: 0xe0a018, font: "800 92px" }, { name: "Harbour Air", c: 0xb3202c, font: "700 92px" },
  { name: "PACIFICA", c: 0x08627e, font: "600 92px" }, { name: "AURELIA", c: 0x9a7424, font: "500 96px" }, { name: "Trans Oceanic", c: 0x14284f, font: "700 84px" }, { name: "Jade Orient", c: 0x1d7a4a, font: "600 88px" }, { name: "NORDLYS", c: 0x233c8f, font: "800 92px" }, { name: "Sahara Royal", c: 0x7d1230, font: "italic 600 88px" }, { name: "LUMEN", c: 0xc2203a, font: "300 104px" }, { name: "Southern Star", c: 0x25418f, font: "700 84px" },
  { name: "MEGAKAT CARGO", c: 0x0c4a8a, font: "800 70px" }, { name: "BOXWING", c: 0xc78a12, font: "900 92px" },
];

type C3 = [number, number, number];
const lin = (h: number): C3 => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, WHITE = lin(0xcfd3d6), GREY = lin(0xa9b0b6), DARK = lin(0x1c2126), STEEL = lin(0xc9ced2), RUBBER = lin(0x121315);
/** kind 0: plain, 1: fuselage paint, 2: airline colour, 3: bare metal. */
function part(g: THREE.BufferGeometry, c: C3, kind = 0, at: C3 = [0, 0, 0], rot: C3 = [0, 0, 0]) {
  const q = g.index ? g.toNonIndexed() : g.clone(), n = q.attributes.position!.count, col = new Float32Array(n * 3), k = new Float32Array(n).fill(kind); for (const a of Object.keys(q.attributes)) if (a !== "position" && a !== "normal") q.deleteAttribute(a);
  for (let i = 0; i < n; i++) col.set(c, i * 3); q.setAttribute("color", new THREE.BufferAttribute(col, 3)); q.setAttribute("aK", new THREE.BufferAttribute(k, 1)); return q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(1, 1, 1)));
}
const FOIL = [[0, 0], [0.04, 0.55], [0.18, 0.95], [0.42, 1], [0.75, 0.5], [1, 0.04], [0.75, -0.3], [0.42, -0.62], [0.16, -0.6], [0.04, -0.4]] as const;
/** A wing through sections [x, y, leading edge z, chord, half thickness]. */
function foil(S: C5[], left = false, up = false) {
  const P: number[] = [], I: number[] = [], n = FOIL.length, s = left ? -1 : 1; for (const [x, y, z, c, t] of S) for (const [u, v] of FOIL) up ? P.push(v * t, x, z + u * c) : P.push(s * x, y + v * t, z + u * c);
  const tri = (a: number, b: number, c: number) => (left || up) ? I.push(a, c, b) : I.push(a, b, c); for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; tri(a, a + n, b); tri(b, a + n, b + n); } const e = (S.length - 1) * n; for (let j = 1; j < n - 1; j++) tri(e, e + j + 1, e + j);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
type C5 = [number, number, number, number, number];
const lathe = (p: [number, number][], seg: number) => new THREE.LatheGeometry(p.map(([r, z]) => new THREE.Vector2(Math.max(r, 0.001), z)), seg).rotateX(Math.PI / 2);

const made = new Map<string, THREE.BufferGeometry>();
export function jetGeometry(kind: JetKind, fine: boolean) {
  const id = kind + fine, had = made.get(id); if (had) return had; const S = SPEC[kind], { L, w, h, cy } = S, H = L / 2, G: THREE.BufferGeometry[] = [], seg = fine ? 28 : 10;
  const st = fine ? [0, 0.05, 0.16, 0.35, 0.6, 0.95, 1.4, 1.95, 2.5, 3] : [0, 0.4, 1.4, 3], tl = fine ? [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.88, 0.97, 1] : [0, 0.5, 1], rows: [number, number, number, number, number][] = [];
  for (const q of st) { const t = q / 3, r = Math.sqrt(Math.max(0, 1 - (1 - t) ** 2)); rows.push([-H + q * h, Math.max(0.01, w * r), Math.max(0.01, h * r), cy - 0.3 * h * (1 - t) ** 2, 2]); }
  for (const t of tl) { const r = t === 1 ? 0.03 : 1 - 0.86 * t ** 1.55; rows.push([H - 7 * h * (1 - t), w * r, h * r, cy + 0.66 * h * t ** 1.55, 2]); } G.push(part(loft(rows, seg), WHITE, 1));
  // wings with a raked kink, engines on pylons, and flap-track fairings
  const half = S.span / 2, wy = cy - h * 0.55, wz = -H + L * S.wingAt, le = (x: number) => wz + x * Math.tan(S.sweep), di = (x: number) => wy + x * 0.085, kx = half * 0.37;
  for (const left of [false, true]) {
    const s = left ? -1 : 1, W: C5[] = [[w * 0.3, wy, le(0) - 0.4, S.root * 1.04, S.root * 0.062], [w, di(w), le(w), S.root * 0.94, S.root * 0.058], [kx, di(kx), le(kx), S.mid, S.mid * 0.055], [half * 0.97, di(half), le(half * 0.97), S.tip, S.tip * 0.05]]; if (S.winglet) W.push([half, di(half) + S.winglet * 0.35, le(half) + 0.5, S.tip * 0.75, 0.06], [half + 0.25, di(half) + S.winglet, le(half) + S.winglet * 0.75, S.tip * 0.4, 0.05]);
    G.push(part(foil(W.slice(0, 4), left), GREY)); if (S.winglet) G.push(part(foil(W.slice(3), left), WHITE, 2));
    G.push(part(foil([[0.1, cy + h * 0.42, H - L * 0.155, S.root * 0.52, 0.32], [S.stab / 2, cy + h * 0.42 + S.stab * 0.04, H - L * 0.155 + S.stab / 2 * 0.72, S.root * 0.2, 0.1]], left), GREY));
    for (const { x, r, l } of S.engines) { const z = le(x) - l * 0.62, y = di(x) - r * 1.12, n = fine ? 26 : 9; G.push(part(lathe([[r * 0.88, 0.25], [r * 0.93, 0.02], [r, 0], [r * 1.03, l * 0.12]], n), STEEL, 3, [s * x, y, z]), part(lathe([[r * 1.03, l * 0.12], [r * 1.06, l * 0.35], [r * 0.98, l * 0.66], [r * 0.8, l * 0.8], [r * 0.74, l * 0.8]], n), WHITE, 2, [s * x, y, z]), part(lathe([[0.02, l * 0.17], [r * 0.9, l * 0.2]], n).scale(-1, 1, 1), DARK, 0, [s * x, y, z]), part(lathe([[r * 0.55, l * 0.72], [r * 0.5, l * 0.95], [0.03, l * 1.18]], n), STEEL, 3, [s * x, y, z])); G.push(part(box(r * 0.28, r * 0.9, l * 0.8), GREY, 0, [s * x, y + r * 1.15, z + l * 0.62])); if (fine) { G.push(part(lathe([[0.01, l * 0.08], [r * 0.2, l * 0.14], [r * 0.26, l * 0.19]], 14), STEEL, 3, [s * x, y, z])); } }
    if (fine) for (const u of [0.3, 0.5, 0.7]) { const x = half * u, c = x < kx ? S.root + (S.mid - S.root) * x / kx : S.mid + (S.tip - S.mid) * (x - kx) / (half - kx); G.push(part(loft([[-c * 0.28, 0.03, 0.03, 0], [-c * 0.05, c * 0.03, c * 0.05, -c * 0.03], [c * 0.2, 0.03, 0.03, 0.02]], 8), GREY, 0, [s * x, di(x) - c * 0.03, le(x) + c * 0.85])); }
  }
  const fz = H - L * 0.215, fy = cy + h * 0.75; G.push(part(foil([[fy, 0, fz, S.fin * 0.98, 0.42], [fy + S.fin * 0.2, 0, fz + S.fin * 0.2, S.fin * 0.8, 0.38], [fy + S.fin, 0, fz + S.fin * 0.83, S.fin * 0.36, 0.16]], false, true), WHITE, 2));
  G.push(part(loft([[-L * 0.17, 0.1, 0.1, 0], [-L * 0.1, w * 0.86, h * 0.36, 0], [L * 0.08, w * 0.86, h * 0.36, 0], [L * 0.17, 0.1, 0.1, 0]], fine ? 16 : 8), GREY, 0, [0, cy - h * 0.82, wz + S.root * 0.55 + L * 0.02])); // belly fairing
  const g = mergeGeometries(G)!; made.set(id, g); return g;
}
export function gearGeometry(kind: JetKind) {
  const had = made.get(kind + "gear"); if (had) return had; const S = SPEC[kind], big = S.L > 50, r = big ? 0.68 : 0.55, G: THREE.BufferGeometry[] = [], leg = (x: number, z: number, n: number) => { G.push(part(cyl(big ? 0.2 : 0.13, big ? 0.2 : 0.13, S.cy - S.h * 0.5, 8), STEEL, 3, [x, (S.cy - S.h * 0.5) / 2, z])); for (let i = 0; i < n; i++) for (const e of [-1, 1]) G.push(part(cyl(r, r, 0.42, 14), RUBBER, 0, [x + e * (big ? 0.62 : 0.42), r, z + (i - (n - 1) / 2) * r * 2.25], [0, 0, Math.PI / 2])); };
  leg(0, -S.L / 2 + S.L * 0.09, 1); const mz = -S.L / 2 + S.L * S.wingAt + S.root * 0.95, n = big ? (kind === "a380" ? 3 : 2) : 1; for (const e of [-1, 1]) { leg(e * (big ? 4.9 : 3.5), mz, n); if (kind === "a380") leg(e * 2.3, mz + 3, 2); } const g = mergeGeometries(G)!; made.set(kind + "gear", g); return g;
}

let sheet: THREE.CanvasTexture | null = null;
function titles() { if (sheet) return sheet; const c = document.createElement("canvas"); c.width = 1024; c.height = 2048; const g = c.getContext("2d")!; g.fillStyle = "#000"; g.fillRect(0, 0, 1024, 2048); g.fillStyle = "#fff"; g.textBaseline = "middle"; LINES.forEach((l, i) => { g.font = `${l.font} "Avenir Next", "Helvetica Neue", Arial, sans-serif`; g.fillText(l.name, 14, i * 128 + 66, 720); g.font = '700 74px "Helvetica Neue", Arial, sans-serif'; g.fillText("A380", 780, i * 128 + 66, 230); }); sheet = new THREE.CanvasTexture(c); sheet.anisotropy = 8; return sheet; }

/** Paint for one type. Each instance carries iL: airline colour, and which airline it is. */
export function jetPaint(kind: JetKind, night: number) {
  const S = SPEC[kind], f = (n: number) => n.toFixed(3), m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.05 }); m.customProgramCacheKey = () => "liner" + kind;
  m.onBeforeCompile = s => {
    s.uniforms.uNames = { value: titles() }; s.uniforms.uN = { value: night };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aK; attribute vec4 iL; varying float vK; varying vec4 vL; varying vec3 vO;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvK=aK; vL=iL; vO=position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      varying float vK; varying vec4 vL; varying vec3 vO; uniform sampler2D uNames; uniform float uN; float gGlass,gLit,gMetal;
      float slot(float v,float p,float w,float a){ float q=abs(fract(v/p)-.5)*p; return smoothstep(w+a,w-a,q); } float band(float v,float a,float b,float e){ return smoothstep(a-e,a+e,v)*smoothstep(b+e,b-e,v); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      gGlass=0.; gLit=0.; gMetal=step(2.5,vK); float s0=vO.z+${f(S.L / 2)},line=floor(vL.w+.5),y0=(vO.y-${f(S.cy)})/${f(S.h)},style=mod(line,4.),cargo=step(13.5,line);
      if(vL.w>40.) diffuseColor.rgb*=.1; else if(vK>1.5&&vK<2.5){ vec3 b=mix(vL.rgb*1.7+.12,vec3(.6),.35); diffuseColor.rgb=mix(vL.rgb,b,(vO.y>${f(S.cy + S.h * 1.6)}?smoothstep(.1,.12,sin((vO.y*.9+vO.z*.62)*${f(6 / S.fin)}))*.75:0.)); }
      if(vK>.5&&vK<1.5){
        float e=max(fwidth(s0),1e-3),ey=max(fwidth(vO.y),1e-3),t=s0/${f(S.L)}; vec3 c=vec3(.6,.61,.62);
        if(style<.5) c=mix(c,vL.rgb,smoothstep(-.02,.02,(t-.74)*3.+y0*.22)); else if(style<1.5) c=mix(vL.rgb,c,smoothstep(-.42,-.4,y0-max(0.,t-.6)*2.6)); else if(style<2.5) c=mix(c,vL.rgb,max(band(y0,-.24,-.12,.012),smoothstep(-.02,.02,(t-.82)*3.+y0*.2))); else c=mix(c,vL.rgb,smoothstep(-.02,.02,(t-.66)*2.4-y0*.35));
        c=mix(c,vec3(.5,.52,.55),smoothstep(-.7,-.74,y0)*.7);
        float far=clamp(e*3.2,0.,1.); ${S.decks.map((d, i) => `{ float wy=vO.y-${f(S.cy + S.h * d)}; float on=band(t,${i ? "0.15,.72" : ".125,.8"},.002)*(1.-cargo); float w=mix(slot(s0,.56,.13,e*.6),.42,far)*smoothstep(.2+ey,.2-ey*.5,abs(wy))*on; gGlass=max(gGlass,w); }`).join(" ")}
        ${[0.1, 0.385, 0.6, 0.825].map(q => `{ vec2 d=abs(vec2(s0-${f(q * S.L)},vO.y-${f(S.cy + S.h * (S.decks[0]! - 0.04))}))-vec2(.5,1.); float o=max(d.x,d.y); c*=1.-.45*smoothstep(.05+e,.05,abs(o)); }`).join(" ")}
        float ck=band(s0,${f(S.h * 0.62)},${f(S.h * 1.5)},e)*band(y0,${f(S.cockpit[0])},${f(S.cockpit[1])},.01); gGlass=max(gGlass,ck*(1.-.6*smoothstep(.05,.03,abs(fract(s0*${f(1.9 / S.h)})-.5))));
        float side=sign(vO.x),tw=${f(S.title * 5.84)},u=(s0-${f(S.L * 0.15)})/tw,v=(vO.y-${f(S.cy + S.h * (kind === "a380" ? 0.24 : 0.52))})/${f(S.title)}+.5; if(side>0.) u=1.-u; if(u>0.&&u<1.&&v>0.&&v<1.){ float k=texture2D(uNames,vec2(u*.73,1.-(line+1.-v)/16.)).r; c=mix(c,style>.5&&style<1.5?vL.rgb*.8:vL.rgb,k); }
        ${kind === "a380" ? `{ float a=(s0-52.)/5.2,b=(vO.y-${f(S.cy + S.h * 0.24)})/1.7+.5; if(side>0.) a=1.-a; if(a>0.&&a<1.&&b>0.&&b<1.) c=mix(c,vec3(.12,.14,.2),texture2D(uNames,vec2(.755+a*.235,1.-(line+1.-b)/16.)).r); }` : ""}
        c*=1.-.1*slot(s0,3.2,.02,e)*(1.-far); diffuseColor.rgb=mix(c,vec3(.018,.024,.032),gGlass); gLit=gGlass*(1.-ck)*step(.25,fract(sin(floor(s0/.56)*12.9+line*7.)*437.)); }`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(mix(roughness,.22,gMetal),.08,gGlass);").replace("#include <metalnessmap_fragment>", "float metalnessFactor=mix(mix(metalness,.95,gMetal),.6,gGlass);")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance+=vec3(1.,.8,.52)*gLit*uN*.9;");
  }; return m;
}
