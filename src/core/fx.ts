import * as THREE from "three";
import { V, rand } from "./engine";

class Particles {
  pos: Float32Array; col: Float32Array; size: Float32Array;
  vel: Float32Array; life: Float32Array; max: Float32Array; s0: Float32Array; s1: Float32Array; base: Float32Array; drag: Float32Array;
  geo = new THREE.BufferGeometry(); mat: THREE.ShaderMaterial; i = 0;
  constructor(scene: THREE.Scene, public n: number, smoke: boolean) {
    const f = (k: number) => new Float32Array(n * k);
    this.pos = f(3); this.col = f(4); this.size = f(1); this.vel = f(3); this.life = f(1); this.max = f(1); this.s0 = f(1); this.s1 = f(1); this.base = f(4); this.drag = f(1);
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aC", new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aS", new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: smoke ? THREE.NormalBlending : THREE.AdditiveBlending,
      uniforms: { uK: { value: 600 } },
      vertexShader: `attribute vec4 aC; attribute float aS; uniform float uK; varying vec4 vC; varying float vR;
        void main(){ vC=aC; vR=fract(position.x*.37+position.z*.71); vec4 m=viewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*m; gl_PointSize=aS<=0.?0.:clamp(aS*uK/max(-m.z,.1),1.,500.); }`,
      fragmentShader: smoke
        ? `varying vec4 vC; varying float vR; void main(){ vec2 p=gl_PointCoord-.5; float d=length(p); float a=atan(p.y,p.x);
            float e=.38+.06*sin(a*3.+vR*20.)+.04*sin(a*7.-vR*9.); float k=smoothstep(e,.05,d);
            gl_FragColor=vec4(vC.rgb*(.75+.6*(.5-gl_PointCoord.y)),vC.a*k); }`
        : `varying vec4 vC; varying float vR; void main(){ float d=length(gl_PointCoord-.5)*2.; float k=max(0.,1.-d); gl_FragColor=vec4(vC.rgb*(k*k+pow(k,6.)*1.5)*vC.a,1.); }`,
    });
    const p = new THREE.Points(this.geo, this.mat); p.frustumCulled = false; p.renderOrder = smoke ? 4 : 5; scene.add(p);
  }
  emit(p: THREE.Vector3, vx: number, vy: number, vz: number, life: number, s0: number, s1: number, r: number, g: number, b: number, a = 1, drag = 1) {
    const i = this.i = (this.i + 1) % this.n;
    this.pos.set([p.x, p.y, p.z], i * 3); this.vel.set([vx, vy, vz], i * 3); this.base.set([r, g, b, a], i * 4);
    this.life[i] = this.max[i] = life; this.s0[i] = s0; this.s1[i] = s1; this.drag[i] = drag;
  }
  update(dt: number) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i]! <= 0) { this.size[i] = 0; continue; }
      this.life[i]! -= dt;
      const t = Math.max(0, this.life[i]! / this.max[i]!), k = Math.exp(-this.drag[i]! * dt), j = i * 3, c = i * 4;
      for (let a = 0; a < 3; a++) { this.vel[j + a]! *= k; this.pos[j + a]! += this.vel[j + a]! * dt; this.col[c + a] = this.base[c + a]!; }
      this.col[c + 3] = this.base[c + 3]! * Math.min(1, t * 1.6);
      this.size[i] = this.life[i]! <= 0 ? 0 : this.s1[i]! + (this.s0[i]! - this.s1[i]!) * t;
    }
    for (const a of ["position", "aC", "aS"]) this.geo.attributes[a]!.needsUpdate = true;
  }
}

export class Ribbon {
  pts: THREE.Vector3[] = []; geo = new THREE.BufferGeometry(); mesh: THREE.Mesh;
  private p: Float32Array; private c: Float32Array; dead = false;
  constructor(private scene: THREE.Scene, public n: number, public w: number, public color: THREE.Color) {
    this.p = new Float32Array(n * 6); this.c = new Float32Array(n * 6);
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.p, 3)); this.geo.setAttribute("color", new THREE.BufferAttribute(this.c, 3));
    const ix: number[] = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    this.geo.setIndex(ix);
    this.mesh = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.mesh.frustumCulled = false; scene.add(this.mesh);
  }
  push(v: THREE.Vector3) { this.pts.unshift(v.clone()); if (this.pts.length > this.n) this.pts.pop(); }
  update(cam: THREE.Vector3, k = 1) {
    const d = V(), s = V(), L = this.pts.length;
    for (let i = 0; i < this.n; i++) {
      const a = this.pts[Math.min(i, L - 1)] ?? cam, b = this.pts[Math.min(i + 1, L - 1)] ?? a, z = this.pts[Math.max(0, Math.min(i, L - 1) - 1)] ?? a;
      d.subVectors(z, b); s.subVectors(cam, a).cross(d).normalize();
      const t = 1 - i / this.n, w = this.w * (0.35 + t * 0.65), f = t * t * k * (i < L ? 1 : 0);
      this.p.set([a.x + s.x * w, a.y + s.y * w, a.z + s.z * w, a.x - s.x * w, a.y - s.y * w, a.z - s.z * w], i * 6);
      this.c.set([this.color.r * f, this.color.g * f, this.color.b * f, this.color.r * f, this.color.g * f, this.color.b * f], i * 6);
    }
    this.geo.attributes.position!.needsUpdate = this.geo.attributes.color!.needsUpdate = true;
  }
  remove() { this.scene.remove(this.mesh); this.geo.dispose(); (this.mesh.material as THREE.Material).dispose(); this.dead = true; }
}

export interface Bolt { p: THREE.Vector3; o: THREE.Vector3; v: THREE.Vector3; life: number; dmg: number; mine: boolean; w: number; l: number; c: THREE.Color }
export class Bolts {
  list: Bolt[] = []; mesh: THREE.InstancedMesh; private d = new THREE.Object3D();
  constructor(scene: THREE.Scene, private cap = 500) {
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshBasicMaterial({ fog: false }), cap);
    this.mesh.setColorAt(0, new THREE.Color()); this.mesh.count = 0; this.mesh.frustumCulled = false; scene.add(this.mesh);
  }
  fire(p: THREE.Vector3, v: THREE.Vector3, dmg: number, mine: boolean, c: THREE.Color, w: number, l: number, life = 2) {
    if (this.list.length < this.cap) this.list.push({ p: p.clone(), o: p.clone(), v: v.clone(), dmg, mine, c, w, l, life });
  }
  /** `test` returns true when the bolt hit something and should vanish. */
  update(dt: number, test: (b: Bolt) => boolean) {
    this.list = this.list.filter(b => { b.o.copy(b.p); b.p.addScaledVector(b.v, dt); b.life -= dt; return b.life > 0 && !test(b); });
    this.list.forEach((b, i) => {
      this.d.position.copy(b.p); this.d.lookAt(b.p.x + b.v.x, b.p.y + b.v.y, b.p.z + b.v.z); this.d.scale.set(b.w, b.w, b.l); this.d.updateMatrix();
      this.mesh.setMatrixAt(i, this.d.matrix); this.mesh.setColorAt(i, b.c);
    });
    this.mesh.count = this.list.length; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true;
  }
}
/** Closest distance from point c to the segment a-b. */
export function segDist(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = dx * dx + dy * dy + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.y - a.y) * dy + (c.z - a.z) * dz) / L));
  return Math.hypot(a.x + dx * t - c.x, a.y + dy * t - c.y, a.z + dz * t - c.z);
}

export class FX {
  glow: Particles; smoke: Particles;
  private rings: { m: THREE.Mesh; t: number; d: number; s: number }[] = [];
  private lights: { l: THREE.PointLight; t: number; p: number }[] = []; private li = 0;
  private debris: { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; s: number; t: number }[] = []; private dm: THREE.InstancedMesh; private o = new THREE.Object3D();
  constructor(private scene: THREE.Scene, public unit = 1, private floor = -5) {
    this.smoke = new Particles(scene, 1400, true); this.glow = new Particles(scene, 3000, false);
    for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffa050, 0, 260 * unit, 1.6); scene.add(l); this.lights.push({ l, t: 0, p: 0 }); }
    this.dm = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1), new THREE.MeshStandardMaterial({ color: 0x2a2c35, metalness: 0.7, roughness: 0.45 }), 160);
    this.dm.count = 0; this.dm.frustumCulled = false; scene.add(this.dm);
  }
  light(p: THREE.Vector3, power: number, color = 0xffa050) {
    const L = this.lights[this.li = (this.li + 1) % 4]!; L.l.position.copy(p); L.l.color.set(color); L.p = power; L.t = 1;
  }
  sparks(p: THREE.Vector3, n: number, c: THREE.Color, sp = 30, size = 1) {
    const u = this.unit;
    for (let i = 0; i < n; i++) this.glow.emit(p, rand(-sp, sp) * u, rand(-sp, sp) * u, rand(-sp, sp) * u, rand(0.2, 0.55), size * u * 1.6, 0, c.r, c.g, c.b, 1, 2.5);
  }
  ring(p: THREE.Vector3, size: number, c: THREE.Color, dur = 0.6, flat = false, cam?: THREE.Camera) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 64), new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(2), transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    m.position.copy(p); if (flat) m.rotation.x = -Math.PI / 2; else if (cam) m.quaternion.copy(cam.quaternion); else m.rotation.set(rand(3), rand(3), 0);
    this.scene.add(m); this.rings.push({ m, t: 0, d: dur, s: size });
  }
  explode(p: THREE.Vector3, s = 1, tint = new THREE.Color(1, 0.45, 0.12)) {
    const u = s * this.unit, r = () => rand(-1, 1);
    this.light(p, 9000 * u * u, tint.getHex());
    this.glow.emit(p, 0, 0, 0, 0.22, 60 * u, 20 * u, 3, 2.4, 1.8);
    for (let i = 0; i < 26; i++) this.glow.emit(p, r() * 26 * u, r() * 26 * u, r() * 26 * u, rand(0.3, 0.8), rand(12, 24) * u, 3 * u, tint.r * 2.4, tint.g * 2.4, tint.b * 2.4, 1, 2.2);
    for (let i = 0; i < 30; i++) this.glow.emit(p, r() * 95 * u, r() * 95 * u, r() * 95 * u, rand(0.4, 1.1), 2.4 * u, 0, 4, 2.2, 0.8, 1, 1.4);
    for (let i = 0; i < 16; i++) { const g = rand(0.03, 0.1); this.smoke.emit(p, r() * 16 * u, r() * 16 * u + 5 * u, r() * 16 * u, rand(1, 2.4), rand(12, 20) * u, 34 * u, g, g, g * 1.15, 0.6, 1.4); }
    this.ring(p, 26 * u, tint);
    for (let i = 0; i < 8; i++) this.debris.push({ p: p.clone(), v: V(r() * 45 * u, r() * 35 * u + 20 * u, r() * 45 * u), r: new THREE.Euler(rand(6), rand(6), 0), s: rand(0.5, 1.7) * u, t: rand(1, 2.2) });
    if (this.debris.length > 160) this.debris.splice(0, this.debris.length - 160);
  }
  update(dt: number, px: number) {
    this.glow.mat.uniforms.uK!.value = this.smoke.mat.uniforms.uK!.value = px;
    this.glow.update(dt); this.smoke.update(dt);
    for (const L of this.lights) { L.t = Math.max(0, L.t - dt * 3); L.l.intensity = L.p * L.t * L.t; }
    this.rings = this.rings.filter(r => {
      r.t += dt / r.d; const k = 1 - (1 - r.t) ** 3; r.m.scale.setScalar(Math.max(0.01, r.s * k)); (r.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - r.t);
      if (r.t < 1) return true; this.scene.remove(r.m); r.m.geometry.dispose(); (r.m.material as THREE.Material).dispose(); return false;
    });
    this.debris = this.debris.filter(d => {
      d.t -= dt; d.v.y -= 40 * this.unit * dt; d.p.addScaledVector(d.v, dt); d.r.x += dt * 7; d.r.y += dt * 5;
      if (d.p.y < this.floor) { d.p.y = this.floor; d.v.multiplyScalar(0.5); d.v.y = Math.abs(d.v.y); } return d.t > 0;
    });
    this.debris.forEach((d, i) => { this.o.position.copy(d.p); this.o.rotation.copy(d.r); this.o.scale.setScalar(d.s * Math.min(1, d.t * 2)); this.o.updateMatrix(); this.dm.setMatrixAt(i, this.o.matrix); });
    this.dm.count = this.debris.length; this.dm.instanceMatrix.needsUpdate = true;
  }
}
