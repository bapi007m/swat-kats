import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

const Grade = {
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 }, uHurt: { value: 0 },
    uSpeed: { value: 0 }, uFlash: { value: 0 }, uHeat: { value: new THREE.Vector4() }, uAspect: { value: 1 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime,uHurt,uSpeed,uFlash; varying vec2 vUv; uniform vec4 uHeat; uniform float uAspect;
    void main(){
      vec2 hd=(vUv-uHeat.xy)*vec2(uAspect,1.); float hk=uHeat.w*exp(-dot(hd,hd)/max(uHeat.z*uHeat.z,1e-5)); // hot air behind the engines bends the view
      vec2 uv=vUv+hk*.0011*vec2(sin(vUv.y*150.+uTime*31.4159)+sin(vUv.y*83.-uTime*18.8496),sin(vUv.x*110.+uTime*25.1327));
      vec2 c=uv-.5; float r=dot(c,c); vec3 col=vec3(0.);
      if(uSpeed>.01){
        for(int i=0;i<8;i++){ float k=float(i)/8.; col+=texture2D(tDiffuse,uv-c*k*uSpeed*.16*smoothstep(.02,.4,r)).rgb; }
        col/=8.;
      } else col=texture2D(tDiffuse,uv).rgb;
      float ab=.0025*r+uHurt*.006;
      col.r=mix(col.r,texture2D(tDiffuse,uv+c*ab*2.).r,.7);
      col.b=mix(col.b,texture2D(tDiffuse,uv-c*ab*2.).b,.7);
      float l=dot(col,vec3(.3,.59,.11));
      col=mix(vec3(l),col,1.14);
      col=mix(col,col*col*(3.-2.*col),.28);
      col*=1.-r*.75;
      col=mix(col,vec3(.9,.06,.03),uHurt*smoothstep(.08,.5,r)*.75);
      col+=uFlash;
      col+=(fract(sin(dot(vUv*913.+uTime,vec2(12.98,78.23)))*43758.5)-.5)*.022;
      gl_FragColor=vec4(col,1.);
    }`,
};

export class Engine {
  renderer: THREE.WebGLRenderer;
  camera = new THREE.PerspectiveCamera(62, 1, 0.5, 9000);
  composer: EffectComposer;
  private pass: RenderPass;
  bloom: UnrealBloomPass;
  grade: ShaderPass;
  shake = 0; hurt = 0; speed = 0; flash = 0; time = 0;
  /** Heat shimmer: screen x, y, radius, strength. Set each frame by whoever wants it. */
  heat = new THREE.Vector4();
  scale = Math.min(devicePixelRatio, 1.5);
  private slow = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.renderer, rt);
    this.pass = new RenderPass(new THREE.Scene(), this.camera);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.5, 0.55, 1.0);
    this.grade = new ShaderPass(Grade);
    this.composer.addPass(this.pass);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.composer.addPass(this.grade);
    this.resize();
    window.addEventListener("resize", () => this.resize());
  }
  resize() {
    const w = Math.max(innerWidth, 1), h = Math.max(innerHeight, 1);
    this.renderer.setPixelRatio(this.scale);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.scale);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  /** Lower the internal resolution if the machine can't hold a smooth frame rate. */
  adapt(dt: number) {
    if (document.hidden || dt > 0.2) return;
    this.slow = this.slow * 0.98 + (dt > 1 / 42 ? 0.02 : 0);
    if (this.slow > 0.7 && this.scale > 0.7) { this.scale = Math.max(0.7, this.scale - 0.2); this.slow = 0; this.resize(); }
  }
  setFov(f: number) {
    if (Math.abs(this.camera.fov - f) < 0.01) return;
    this.camera.fov = f; this.camera.updateProjectionMatrix();
  }
  render(scene: THREE.Scene, dt: number) {
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 1.8);
    this.hurt = Math.max(0, this.hurt - dt * 1.6);
    this.flash = Math.max(0, this.flash - dt * 1.8);
    const s = this.shake * this.shake, t = this.time * 38;
    const q = this.camera.quaternion.clone();
    this.camera.rotateX(Math.sin(t * 1.1) * s * 0.03);
    this.camera.rotateY(Math.sin(t * 1.37 + 2) * s * 0.03);
    this.camera.rotateZ(Math.sin(t * 0.9 + 4) * s * 0.03);
    this.camera.updateMatrixWorld();
    const u = this.grade.uniforms as any;
    u.uTime.value = this.time % 10; u.uHurt.value = Math.min(1, this.hurt);
    u.uHeat.value.copy(this.heat); this.heat.w = 0; u.uAspect.value = this.camera.aspect; u.uSpeed.value = this.speed; u.uFlash.value = this.flash;
    this.pass.scene = scene;
    this.composer.render(dt);
    this.camera.quaternion.copy(q);
  }
}

export class Input {
  keys = new Set<string>(); pressed = new Set<string>();
  mx = 0; my = 0; mouseAt = -1e9; btn = [false, false, false];
  constructor(el: HTMLElement) {
    const block = ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"];
    window.addEventListener("keydown", e => {
      if (block.includes(e.code) && !(e.target instanceof HTMLButtonElement)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener("keyup", e => this.keys.delete(e.code));
    window.addEventListener("blur", () => { this.keys.clear(); this.btn = [false, false, false]; });
    window.addEventListener("mousemove", e => {
      this.mx = (e.clientX / innerWidth) * 2 - 1; this.my = 1 - (e.clientY / innerHeight) * 2;
      this.mouseAt = performance.now();
    });
    el.addEventListener("mousedown", e => { this.btn[e.button] = true; this.pressed.add("M" + e.button); });
    window.addEventListener("mouseup", e => { this.btn[e.button] = false; });
    window.addEventListener("contextmenu", e => e.preventDefault());
  }
  down(...c: string[]) { return c.some(k => this.keys.has(k)); }
  hit(...c: string[]) { return c.some(k => this.pressed.has(k)); }
  get mouseActive() { return performance.now() - this.mouseAt < 4000; }
  endFrame() { this.pressed.clear(); }
  clear() { this.keys.clear(); this.pressed.clear(); this.btn = [false, false, false]; }
}

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const damp = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - Math.exp(-k * dt));
export const rand = (a = 1, b?: number) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function disposeScene(s: THREE.Scene) {
  s.traverse((o: any) => {
    o.geometry?.dispose();
    for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) { m.map?.dispose(); m.dispose(); }
    if (o.isInstancedMesh) o.dispose();
    if (o.isLight) o.shadow?.map?.dispose();
  });
  s.environment?.dispose();
}
