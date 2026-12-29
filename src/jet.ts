import * as THREE from "three";
import { Kit, box, cone, cyl, glow, loft, makeHero, plate, sph, std, tor } from "./core/models";
import { clamp, damp } from "./core/engine";

type P2 = [number, number]; type P3 = [number, number, number];
const HP = Math.PI / 2;

/** Satin armour paint with panel seams and light wear, worked out from the model's own coordinates. */
export function armour(color: number, metalness = 0.15, roughness = 0.55) {
  const m = new THREE.MeshPhysicalMaterial({ color, metalness, roughness, clearcoat: 0.12, clearcoatRoughness: 0.55, specularIntensity: 0.55, envMapIntensity: 0.55 });
  m.customProgramCacheKey = () => "jet-armour";
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 jP,jN;").replace("#include <begin_vertex>", "#include <begin_vertex>\njP=position; jN=normal;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 jP,jN; float jS; float jh(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      { vec2 q=vec2(abs(jN.y)>.6?abs(jP.x):jP.y+7.3,jP.z); float row=floor(q.y/1.5); vec2 c=vec2((q.x+jh(vec2(row,3.))*2.)/1.7,q.y/1.5),f=fract(c),e=min(f,1.-f)*vec2(1.7,1.5),aa=fwidth(q)+1e-4;
        float far=1.-smoothstep(.03,.14,max(aa.x,aa.y)); vec2 ln=1.-smoothstep(vec2(.012),vec2(.012)+aa*1.3,e); jS=max(ln.x*step(.45,jh(vec2(row,floor(c.x+.5)))),ln.y)*far;
        diffuseColor.rgb*=.9+.2*jh(floor(c)); diffuseColor.rgb*=1.-jS*.6; }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+jS*.3,.05,1.);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.1; // keeps the shape readable when backlit");
  };
  return m;
}
/** Exhaust plume with shock diamonds. */
export const plume = (core: boolean) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { p: { value: 0.4 }, t: { value: 0 } },
  vertexShader: "varying float z; varying vec3 n,v; void main(){ z=position.z; vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }",
  fragmentShader: `varying float z; varying vec3 n,v; uniform float p,t; void main(){ float f=abs(dot(normalize(n),v)),a=pow(1.-z,${core ? "1.3" : "2."}); a*=.74+.26*sin(z*${core ? "24." : "14."}-t*9.); vec3 c=mix(vec3(.03,.22,1.),vec3(.3,.9,1.6),pow(1.-z,3.)); gl_FragColor=vec4(c*a*(.25+.75*f)*(.4+p*.7)*${core ? "1.1" : ".55"},1.); }` });

// ---------------------------------------------------------------- shaping helpers
export const flat = (g: THREE.BufferGeometry) => { const q = g.index ? g.toNonIndexed() : g; q.computeVertexNormals(); return q; };
export const at = (g: THREE.BufferGeometry, p: P3, r: P3 = [0, 0, 0], s: P3 = [1, 1, 1]) => (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
/** True mirror image across x = 0, with the winding put right. */
export function flip(g: THREE.BufferGeometry) {
  const q = g.index ? g.toNonIndexed() : g.clone(); for (const n of ["position", "normal"]) { const a = q.attributes[n]!; for (let i = 0; i < a.count; i += 3) { const v = [0, 2, 1].map(k => [-a.getX(i + k), a.getY(i + k), a.getZ(i + k)]); v.forEach((c, k) => a.setXYZ(i + k, c[0]!, c[1]!, c[2]!)); } } return q;
}
/** Faceted hull. Stations are [z, halfWidth, top, chine, bottom]; paint(segment, strip) colours each facet band. */
export function hull(k: Kit, S: [number, number, number, number, number][], paint: (seg: number, strip: number) => THREE.Material) {
  const ring = ([z, w, t, c, b]: [number, number, number, number, number]) => ([[0, t], [w * 0.36, t], [w * 0.74, t * 0.66 + c * 0.34], [w, c], [w * 0.8, c * 0.35 + b * 0.65], [w * 0.4, b], [0, b]] as P2[]).map(([x, y]) => new THREE.Vector3(x, y, z));
  for (let i = 0; i < S.length - 1; i++) { const a = ring(S[i]!), b = ring(S[i + 1]!); for (let j = 0; j < a.length - 1; j++) { const P = [a[j]!, b[j]!, b[j + 1]!, a[j]!, b[j + 1]!, a[j + 1]!], g = new THREE.BufferGeometry().setFromPoints(P); g.computeVertexNormals(); k.add(paint(i, j), g).add(paint(i, j), flip(g)); } }
}
export const lathe = (p: P2[], n = 40) => new THREE.LatheGeometry(p.map(([r, z]) => new THREE.Vector2(r, z)), n).rotateX(HP);
/** A white marking on a see-through sheet, always reading the right way round. */
export function decal(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = Math.round(w * 160); c.height = Math.round(h * 160); const g = c.getContext("2d")!; g.scale(160, 160); g.fillStyle = "#f4f5f7"; draw(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.05, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.12, color: 0xb9bcc2, envMapIntensity: 0.3 })); return m;
}
/** The crew's crest: a horned dragon, drawn here from scratch, with the character for "dragon". */
export function crest(g: CanvasRenderingContext2D) {
  g.save(); g.scale(0.0118, 0.0118); g.translate(4, 0); g.beginPath(); g.moveTo(8, 72); g.quadraticCurveTo(22, 56, 44, 50); g.lineTo(58, 34); g.quadraticCurveTo(74, 14, 112, 4); g.quadraticCurveTo(92, 20, 88, 34); g.quadraticCurveTo(112, 20, 144, 22); g.quadraticCurveTo(118, 34, 108, 48); g.quadraticCurveTo(132, 44, 158, 56); g.quadraticCurveTo(134, 60, 124, 70); g.quadraticCurveTo(146, 76, 162, 98); g.quadraticCurveTo(142, 92, 130, 94); g.quadraticCurveTo(146, 114, 146, 140); g.quadraticCurveTo(136, 124, 126, 120);
  g.quadraticCurveTo(128, 162, 84, 180); g.quadraticCurveTo(54, 190, 26, 174); g.quadraticCurveTo(62, 176, 80, 156); g.quadraticCurveTo(102, 132, 82, 108); g.quadraticCurveTo(72, 98, 56, 100); g.lineTo(44, 114); g.lineTo(26, 116); g.lineTo(38, 98); g.lineTo(52, 88); g.lineTo(30, 86); g.lineTo(22, 94); g.lineTo(18, 82); g.closePath(); g.fill();
  g.globalCompositeOperation = "destination-out"; g.beginPath(); g.moveTo(50, 66); g.lineTo(72, 56); g.lineTo(66, 68); g.closePath(); g.fill(); g.restore();
  g.font = "700 0.95px 'Hiragino Mincho ProN','Yu Mincho','Noto Serif CJK JP','MS Mincho',serif"; g.textBaseline = "middle"; g.fillText("竜", 1.95, 1.6);
}

/** What every jet of ours can do: burners, lift jets, fold-out space engines, guns, brakes, control surfaces and wheels. A model adds its own body, then calls the fitting methods. */
export interface Trim { skin: THREE.Material; band: THREE.Material; metal: THREE.Material; trim: THREE.Material; core: THREE.Material; blue: THREE.Material }
/** How the jet is being flown this frame. */
export interface Pose { power: number; pitch: number; roll: number; brake: boolean; gear: number }
export class Jet {
  obj = new THREE.Group(); heat = 0; protected heads: THREE.Object3D[] = []; recoil = [0, 0]; /** Right wingtip, where the vapour trail starts. */ tip = new THREE.Vector3(11.3, -1.15, 4.6);
  protected flames: { m: THREE.Mesh; k: number }[] = []; protected lifts: { m: THREE.Mesh; k: number }[] = []; protected flaps: THREE.Group[] = []; protected tails: THREE.Group[] = []; protected brakes: THREE.Group[] = []; protected legs: THREE.Group[] = []; protected guns: THREE.Group[] = []; protected pods: { g: THREE.Object3D; from: THREE.Vector3; to: THREE.Vector3; f: THREE.Mesh[] }[] = [];
  protected jetMat = new THREE.ShaderMaterial({ uniforms: { p: { value: 0 }, t: { value: 0 }, lit: { value: 0 } }, vertexShader: "varying vec2 q; void main(){ q=position.xy/.88; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: "varying vec2 q; uniform float p,t,lit; void main(){ float r=length(q),a=atan(q.y,q.x),v=.62+.38*smoothstep(-.2,.5,sin(a*16.)); vec3 c=vec3(.01,.1,.55)*mix(v,1.,smoothstep(.55,.2,r))*(1.2+p); c+=vec3(.1,.55,1.9)*exp(-r*r*7.)*(1.+p*1.4)*(.95+.05*sin(t*40.)); c+=vec3(1.4,1.7,2.)*exp(-r*r*38.)*(.7+p*1.6); c+=vec3(.05,.4,1.4)*smoothstep(.06,.0,abs(r-.72)); c*=1.-.6*smoothstep(.86,1.,r); c=mix(vec3(.012,.014,.02)*(.5+v),c,lit); gl_FragColor=vec4(c,1.); }" }); protected gunMat = std(0x6a6f78, 0.9, 0.3, { emissive: 0xff4a10, emissiveIntensity: 0 }); protected ringMat = glow(0x2a92ff, 2.4); protected power = 0; protected air = 0; protected sx = 0; protected sy = 0; protected t = 0;

  protected put = (g: THREE.Object3D, x = 0, y = 0, z = 0) => { g.position.set(x, y, z); this.obj.add(g); return g as THREE.Group; };
  /** Four space engines, two above and two below, folded away inside the hull. */
  protected foldOut(m: Trim) {
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
      const n = new Kit(), R = (p: P2[], c: THREE.Material, q = 16) => n.add(c, flat(lathe(p, q))), to = new THREE.Vector3(sx * 1.85, sy > 0 ? 2.95 : -2.05, 3.2), from = new THREE.Vector3(sx * 0.7, sy > 0 ? 1.1 : -0.3, 3), arm = new THREE.Vector3(sx * 0.9, sy > 0 ? 1.2 : -0.6, 3.2).sub(to), L = arm.length();
      R([[0.02, -2.5], [0.3, -2], [0.46, -1.3]], m.band); R([[0.46, -1.35], [0.52, -0.6], [0.52, 0.9]], m.skin); R([[0.56, 0.2], [0.56, 0.75], [0.5, 0.85]], m.band); R([[0.5, 0.9], [0.3, 1.35]], m.metal); n.add(m.trim, lathe([[0.3, 1.3], [0.42, 1.6], [0.58, 2.1], [0.66, 2.55], [0.62, 2.55], [0.36, 1.5]], 32)).add(m.core, new THREE.CircleGeometry(0.34, 24), [0, 0, 1.55]).add(m.blue, tor(0.54, 0.035, 32), [0, 0, -0.55]).add(m.blue, box(0.04, 0.1, 1.1), [sx * 0.53, 0, -0.1]).add(m.metal, box(0.16, L, 1.1), [arm.x / 2, arm.y / 2, 0], [0, 0, Math.atan2(-arm.x, arm.y)]).add(m.trim, box(0.2, L * 0.5, 0.16), [arm.x * 0.6, arm.y * 0.6, -0.5], [0, 0, Math.atan2(-arm.x, arm.y)]);
      const g = new THREE.Group(), f: THREE.Mesh[] = []; g.add(n.build()); for (const c of [false, true]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.02, c ? 0.3 : 0.58, 1, 22, 10, true).rotateX(HP).translate(0, 0, 0.5), plume(c)); p.position.z = 2.4; g.add(p); f.push(p); } g.visible = false; this.put(new THREE.Group()).add(g); this.pods.push({ g, from, to, f });
    }
  }
  /** Glowing discs and flames for the engines, at [x, y] along the tail. */
  protected burners(TAIL: readonly (readonly [number, number])[]) {
    for (const [x, y] of TAIL) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.88, 32), this.jetMat); this.put(m, x, y, 7.05); for (const core of [false, true]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.02, core ? 0.42 : 0.84, 1, 26, 10, true).rotateX(HP).translate(0, 0, 0.5), plume(core)); this.put(p, x, y, 7.3); this.flames.push({ m: p, k: core ? 0.62 : 1 }); } }
  }
  /** Jets that point straight down for hovering. */
  protected hoverJets(L: P3[]) {
    for (const [x, y, z] of L) for (const core of [false, true]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.02, core ? 0.4 : 0.8, 1, 22, 8, true).rotateX(HP).translate(0, 0, 0.5), plume(core)); p.rotation.x = HP; p.visible = false; this.put(p, x, y, z); this.lifts.push({ m: p, k: core ? 0.6 : 1 }); }
  }
  /** Cannons under the nose, and an air brake each side at [bx, by, bz]. */
  protected arms(brake: THREE.Material, bx: number, by: number, bz: number) {
    for (const s of [1, -1]) { this.put(new Kit().add(this.gunMat, cyl(0.075, 0.09, 2.6, 14), [0, 0, 0], [HP, 0, 0]).add(this.gunMat, cyl(0.13, 0.13, 0.4, 14), [0, 0, -1.2], [HP, 0, 0]).build(), s * 1.05, -0.86, -8.4); this.guns.push(this.obj.children[this.obj.children.length - 1] as THREE.Group); this.brakes.push(this.put(new Kit().add(brake, flat(plate([[-0.32, 0], [0.32, 0], [0.24, 1.4], [-0.24, 1.4]], 0.05))).build(), s * bx, by, bz)); }
  }
  /** Landing gear, nose leg first: [x, y, z, length, wheel radius, twin]. */
  protected wheels(strut: THREE.Material, sleeve: THREE.Material, tyre: THREE.Material, hub: THREE.Material, L: [number, number, number, number, number, boolean][]) {
    const leg = (x: number, y: number, z: number, len: number, r: number, twin: boolean) => { const l = new Kit().add(strut, cyl(0.1, 0.13, len, 14), [0, -len / 2, 0]).add(sleeve, cyl(0.17, 0.19, len * 0.5, 14), [0, -len * 0.22, 0]).add(strut, cyl(0.05, 0.05, len * 0.8, 10), [0, -len * 0.4, 0.28], [0.55, 0, 0]); for (const o of twin ? [-0.22, 0.22] : [0]) l.add(tyre, new THREE.TorusGeometry(r * 0.72, r * 0.28, 12, 28), [o, -len, 0], [0, HP, 0]).add(hub, cyl(r * 0.5, r * 0.5, 0.16, 20), [o, -len, 0], [0, 0, HP]); this.legs.push(this.put(l.build(), x, y, z)); };
    for (const l of L) leg(...l);
  }
  /** Downward thrust, 0 to 1. */
  lift(v: number) { for (const { m, k } of this.lifts) { const u = (m.material as THREE.ShaderMaterial).uniforms; m.visible = v > 0.03; m.scale.z = Math.max(0.01, v * 5.5 * k * (1 + Math.sin(this.t * 61 + k * 7) * 0.08)); u.p!.value = v; u.t!.value = this.t; } }
  /** Space engines: how far out they are, 0 to 1, and how hard they burn. */
  space(out: number, power: number) {
    const e = out * out * (3 - 2 * out); for (const p of this.pods) { p.g.visible = out > 0.02; p.g.position.lerpVectors(p.from, p.to, e); p.g.scale.setScalar(0.35 + 0.65 * Math.min(1, out * 1.6)); p.f.forEach((m, i) => { const u = (m.material as THREE.ShaderMaterial).uniforms; m.visible = out > 0.95 && power > 0.02; m.scale.z = Math.max(0.01, (0.8 + power * 8) * (i ? 0.62 : 1) * (1 + Math.sin(this.t * 63 + i * 5 + p.to.x) * 0.08)); u.p!.value = power * 1.2; u.t!.value = this.t; }); }
  }
  /** Are Talon and Wrecker in their seats? */
  aboard(v: boolean) { for (const h of this.heads) h.visible = v; }
  fire(side: number) { this.recoil[side > 0 ? 0 : 1] = 1; this.heat = Math.min(1, this.heat + 0.035); }
  animate(dt: number, p: Pose) {
    this.t += dt; this.power = damp(this.power, p.power, 5, dt); this.air = damp(this.air, p.brake ? 1 : 0, 7, dt); this.sx = damp(this.sx, p.roll, 12, dt); this.sy = damp(this.sy, p.pitch, 12, dt); this.heat = Math.max(0, this.heat - dt * 0.35);
    this.flaps.forEach((f, i) => { f.rotation.x = clamp(-this.sy * 0.35 + (i ? 1 : -1) * this.sx * 0.42 + this.air * 0.35, -0.6, 0.6); }); this.tails.forEach((c, i) => { c.rotation.x = -this.sy * 0.28 + (i ? 1 : -1) * this.sx * 0.12; }); this.brakes.forEach(b => { b.rotation.x = -this.air * 0.95; });
    this.guns.forEach((g, i) => { this.recoil[i] = Math.max(0, this.recoil[i]! - dt * 14); g.position.z = -8.4 + this.recoil[i]! * 0.4; }); this.gunMat.emissiveIntensity = this.heat * this.heat * 1.6;
    this.legs.forEach((l, i) => { l.visible = p.gear > 0.02; l.rotation.x = (1 - p.gear) * (i ? -1.5 : 1.5); }); const lit = clamp(this.power / 0.05, 0, 1); this.jetMat.uniforms.lit!.value = lit; this.ringMat.color.set(0x2a92ff).multiplyScalar(0.04 + 2.36 * lit); this.jetMat.uniforms.p!.value = this.power; this.jetMat.uniforms.t!.value = this.t;
    for (const { m, k } of this.flames) { const u = (m.material as THREE.ShaderMaterial).uniforms; m.visible = this.power > 0.005; m.scale.z = Math.max(0.01, (0.6 * lit + this.power * 7.4) * k * (1 + Math.sin(this.t * 57 + k * 9) * 0.07)); u.p!.value = this.power; u.t!.value = this.t; }
  }
}
