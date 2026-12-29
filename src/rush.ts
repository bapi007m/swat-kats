import * as THREE from "three";
import { clamp, damp, rand } from "./core/engine"; import type { Sound } from "./core/audio";

/** The speed of sound, in metres per second. */
export const MACH1 = 343;
const HP = Math.PI / 2, NOISE = `float h3(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

/** What very high speed looks and sounds like: vapour cone, shock cone, streaming air, re-entry fire and the roar of it all. */
export class Rush {
  private vapour: THREE.Mesh; private shock: THREE.Mesh; private fire: THREE.Mesh; private streaks: THREE.InstancedMesh; private S: { a: number; r: number; z: number }[] = []; private o = new THREE.Object3D(); private puff = 0; private t = 0; private q = new THREE.Quaternion();
  private snd?: { lo: BiquadFilterNode; g: GainNode; sub: GainNode };
  constructor(scene: THREE.Scene, jet: THREE.Object3D, private audio: Sound, private space = false) {
    const shell = (pts: [number, number][], blend: THREE.Blending, frag: string) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), 56).rotateX(HP), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: blend, uniforms: { a: { value: 0 }, t: { value: 0 } }, vertexShader: "varying vec3 p,n,v; void main(){ p=position; vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }", fragmentShader: `varying vec3 p,n,v; uniform float a,t; ${NOISE} void main(){ float f=abs(dot(normalize(n),v)); ${frag} }` })); m.visible = false; m.frustumCulled = false; m.renderOrder = 3; jet.add(m); return m; };
    this.vapour = shell([[1.6, -5], [4.2, -3], [8.5, 0.5], [12.5, 5], [14.5, 9]], THREE.NormalBlending, "float k=smoothstep(-5.,-1.,p.z)*smoothstep(9.,3.,p.z),w=.45+.75*n3(vec3(atan(p.y,p.x)*3.,p.z*.5-t*16.,t*3.)); gl_FragColor=vec4(vec3(1.),a*k*w*(.35+.4*(1.-f)));");
    this.shock = shell([[0.1, -16], [6, -5], [13, 8], [26, 32]], THREE.AdditiveBlending, "float k=smoothstep(32.,-6.,p.z),r=.5+.5*sin(p.z*1.5-t*70.); gl_FragColor=vec4(vec3(.45,.75,1.)*a*k*(.05+.22*pow(1.-f,4.))*(.6+.4*r),1.);");
    this.fire = shell([[0.05, -17.4], [2.2, -16.4], [4.6, -13], [7.6, -6], [10, 3], [12, 14], [13, 26]], THREE.AdditiveBlending, "float k=smoothstep(26.,-15.,p.z),w=n3(vec3(atan(p.y,p.x)*4.,p.z*.35-t*18.,t*2.)); vec3 c=mix(vec3(1.6,.25,.04),vec3(2.6,1.7,.9),k*k*k); gl_FragColor=vec4(c*a*k*k*(.25+w*1.1)*(.35+.75*(1.-f)),1.);");
    this.streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: space ? 0x9fc4ff : 0xe6f4ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), 170); this.streaks.frustumCulled = false; this.streaks.visible = false; scene.add(this.streaks); for (let i = 0; i < 170; i++) this.S.push({ a: rand(6.283), r: rand(9, 46), z: rand(-150, 60) });
  }
  /** Move the effects to another jet. */
  /** The moment she goes through: a burst of vapour and the double crack. */
  boom() { this.puff = 1; const { ac, sfx, noise } = this.audio; if (!ac || this.audio.muted) return; for (const [at, v] of [[0, 1], [0.13, 0.8]] as const) { const t = ac.currentTime + at, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), o = ac.createOscillator(), h = ac.createGain(); n.buffer = noise; f.type = "lowpass"; f.frequency.setValueAtTime(5200, t); f.frequency.exponentialRampToValueAtTime(60, t + 1.1); g.gain.setValueAtTime(1.5 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.3); n.connect(f).connect(g).connect(sfx); n.start(t); n.stop(t + 1.4); o.frequency.setValueAtTime(85, t); o.frequency.exponentialRampToValueAtTime(20, t + 0.8); h.gain.setValueAtTime(1.3 * v, t); h.gain.exponentialRampToValueAtTime(0.001, t + 0.9); o.connect(h).connect(sfx); o.start(t); o.stop(t + 1); } }
  /** Wind and rumble. It dies away by itself when nobody calls this, so pausing goes quiet. */
  private roar(level: number, bright: number) {
    const { ac, sfx, noise } = this.audio; if (!ac) return; if (!this.snd) { if (level < 0.01) return; const n = ac.createBufferSource(), lo = ac.createBiquadFilter(), g = ac.createGain(), o = ac.createOscillator(), sub = ac.createGain(); n.buffer = noise; n.loop = true; lo.type = "lowpass"; g.gain.value = sub.gain.value = 0; o.type = "triangle"; o.frequency.value = 34; n.connect(lo).connect(g).connect(sfx); o.connect(sub).connect(sfx); n.start(); o.start(); this.snd = { lo, g, sub }; }
    const t = ac.currentTime; for (const [p, v] of [[this.snd.g.gain, level * 0.5], [this.snd.sub.gain, level * 0.6]] as const) { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, 0.09); p.setTargetAtTime(0, t + 0.2, 0.08); } this.snd.lo.frequency.setTargetAtTime(160 + bright * 1500, t, 0.1);
  }
  update(dt: number, pos: THREE.Vector3, dir: THREE.Vector3, speed: number, s: { mach?: number; fire?: number; air?: number; roar?: number; bright?: number }) {
    this.t += dt; this.puff = damp(this.puff, 0, 1.6, dt); const M = s.mach ?? 0, set = (m: THREE.Mesh, a: number) => { const u = (m.material as THREE.ShaderMaterial).uniforms; u.a!.value = a; u.t!.value = this.t % 60; m.visible = a > 0.01; };
    set(this.vapour, clamp(1 - Math.abs(M - 0.97) / 0.13, 0, 1) * 0.7 + this.puff); this.vapour.scale.setScalar(1 + this.puff * 0.35); set(this.shock, clamp((M - 1) * 3, 0, 1)); set(this.fire, s.fire ?? 0);
    const air = s.air ?? 0, m = this.streaks.material as THREE.MeshBasicMaterial; this.streaks.visible = air > 0.02; if (air > 0.02) { m.opacity = air * 0.26; this.q.setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir); const L = 5 + speed * (this.space ? 0.02 : 0.05), w = this.space ? 0.1 : 0.05; this.S.forEach((p, i) => { p.z += Math.min(speed, 1400) * dt; if (p.z > 60) { p.z -= 210; p.a = rand(6.283); p.r = rand(9, 46); } this.o.position.set(Math.cos(p.a) * p.r, Math.sin(p.a) * p.r, p.z).applyQuaternion(this.q).add(pos); this.o.quaternion.copy(this.q); this.o.scale.set(w, w, Math.min(L, 90)); this.o.updateMatrix(); this.streaks.setMatrixAt(i, this.o.matrix); }); this.streaks.instanceMatrix.needsUpdate = true; }
    this.roar(s.roar ?? 0, s.bright ?? 0.4);
  }
}
