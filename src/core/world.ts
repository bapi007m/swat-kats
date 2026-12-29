import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { V, rand, clamp } from "./engine";

export interface Mood {
  top: number; hor: number; bot: number; sun: number; sunDir: [number, number, number];
  sunPower: number; hemi: number; stars: number; cloud: number; cloudCol: number; fog: number; night: number; aurora?: number;
}
export const MOODS: Record<string, Mood> = {
  dusk: { top: 0x23285f, hor: 0xf08a55, bot: 0x4a2c4a, sun: 0xffa054, sunDir: [-0.55, 0.2, -0.8], sunPower: 4.2, hemi: 0.5, stars: 0.25, cloud: 0.75, cloudCol: 0xff9a7a, fog: 0.00052, night: 0.75 },
  night: { top: 0x050a20, hor: 0x1f3868, bot: 0x0a1020, sun: 0x9db8ff, sunDir: [0.5, 0.5, -0.7], sunPower: 1.5, hemi: 0.35, stars: 1, cloud: 0.45, cloudCol: 0x2c4676, fog: 0.00062, night: 1.25 },
  storm: { top: 0x10191f, hor: 0x4d6670, bot: 0x121c22, sun: 0xbfd8e0, sunDir: [0.3, 0.45, -0.8], sunPower: 1.7, hemi: 0.75, stars: 0, cloud: 1, cloudCol: 0x4e636c, fog: 0.0008, night: 1 },
  polar: { top: 0x071033, hor: 0x2f6f86, bot: 0x07202c, sun: 0xcfe4ff, sunDir: [-0.45, 0.42, -0.75], sunPower: 2.1, hemi: 0.7, stars: 1, cloud: 0.2, cloudCol: 0x3a6c86, fog: 0.0005, night: 1, aurora: 1 },
  desert: { top: 0x2c6fae, hor: 0xf2c58e, bot: 0x8a5a3c, sun: 0xffe2b0, sunDir: [0.55, 0.52, -0.5], sunPower: 4.4, hemi: 0.55, stars: 0, cloud: 0.35, cloudCol: 0xffe9d2, fog: 0.00045, night: 0 },
  ember: { top: 0x1a1236, hor: 0x9a4a42, bot: 0x1c1018, sun: 0xffa070, sunDir: [0.4, 0.28, -0.85], sunPower: 3.2, hemi: 0.95, stars: 0.6, cloud: 0.9, cloudCol: 0x9a4a4c, fog: 0.00062, night: 1.3 },
};

const SKY = `
uniform vec3 uTop,uHor,uBot,uSunCol,uSunDir,uCloudCol; uniform float uStars,uCloud,uTime,uFlash,uAur;
float vn(vec2 p);
vec3 aurora(vec3 d){
  vec2 p=d.xz/(d.y+.3); float w=vn(p*1.1+uTime*.05)*2.2+p.y*.8+p.x*.35;
  float a=pow(1.-abs(sin(w*1.7)),5.)+.6*pow(1.-abs(sin(w*1.1+2.)),7.);
  float rays=.55+.6*vn(vec2(p.x*9.+w*3.,uTime*.35));
  return mix(vec3(.08,1.,.5),vec3(.55,.18,.95),smoothstep(.12,.6,d.y))*a*rays*smoothstep(.02,.2,d.y)*smoothstep(1.,.45,d.y);
}
vec3 skyBase(vec3 d){
  float h=max(d.y,0.);
  vec3 c=mix(uHor,uTop,pow(clamp(h*1.35,0.,1.),.55));
  c=mix(c,uBot,smoothstep(0.,-.3,d.y));
  float s=max(dot(d,uSunDir),0.);
  c+=uSunCol*(smoothstep(.99935,.9996,s)*14.+pow(s,350.)*1.6+pow(s,40.)*.35+pow(s,6.)*.18);
  if(uAur>0.) c+=aurora(d)*uAur*.9;
  return c+uFlash*vec3(.5,.6,.8)*(.35+h);
}
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
`;
export type SkyU = Record<string, { value: any }>;

export function makeSky(m: Mood): { mesh: THREE.Mesh; u: SkyU } {
  const u: SkyU = {
    uTop: { value: new THREE.Color(m.top) }, uHor: { value: new THREE.Color(m.hor) }, uBot: { value: new THREE.Color(m.bot) },
    uSunCol: { value: new THREE.Color(m.sun) }, uSunDir: { value: V(...m.sunDir).normalize() },
    uCloudCol: { value: new THREE.Color(m.cloudCol) },
    uStars: { value: m.stars }, uCloud: { value: m.cloud }, uTime: { value: 0 }, uFlash: { value: 0 }, uAur: { value: m.aurora ?? 0 },
  };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: u, toneMapped: false,
    vertexShader: `varying vec3 vD; void main(){ vD=position; gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww; }`,
    fragmentShader: `varying vec3 vD; ${SKY}
      void main(){
        vec3 d=normalize(vD); vec3 c=skyBase(d);
        if(d.y>0.){
          vec2 sp=d.xz/(d.y+.35)*90.; vec2 id=floor(sp); float r=h21(id);
          vec2 o=fract(sp)-.5-(vec2(h21(id+7.),h21(id+3.))-.5)*.6;
          c+=uStars*step(.93,r)*smoothstep(.12,0.,length(o))*(.6+.4*sin(uTime*2.+r*90.))*smoothstep(.05,.4,d.y)*1.6;
          vec2 p=d.xz/(d.y+.12)*1.1+uTime*.006;
          float n=fbm(p+fbm(p*1.7)*.7); float lit=fbm(p+uSunDir.xz*.16+fbm(p*1.7)*.7);
          float den=smoothstep(.62-uCloud*.32,.95-uCloud*.18,n)*smoothstep(.0,.16,d.y);
          float s=max(dot(d,uSunDir),0.);
          vec3 cc=uCloudCol*(.45+clamp((n-lit)*3.5+.5,0.,1.)*.95)+uSunCol*pow(s,9.)*.7*(1.-den*.6)+uFlash*vec3(.7,.8,1.)*n;
          c=mix(c,cc,den*.88);
        }
        gl_FragColor=vec4(min(c,vec3(20.)),1.);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return { mesh, u };
}

export class World {
  scene = new THREE.Scene();
  sky: ReturnType<typeof makeSky>;
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  uTime = { value: 0 };
  flash = 0;
  private tick: ((dt: number, cam: THREE.Camera) => void)[] = [];
  constructor(renderer: THREE.WebGLRenderer, public mood: Mood, shadowSpan = 260) {
    this.sky = makeSky(mood);
    this.scene.add(this.sky.mesh);
    const env = new THREE.Scene(); env.add(makeSky(mood).mesh);
    const pm = new THREE.PMREMGenerator(renderer);
    this.scene.environment = pm.fromScene(env, 0.02).texture;
    this.scene.environmentIntensity = 0.75;
    pm.dispose();
    this.scene.fog = new THREE.FogExp2(new THREE.Color(mood.hor).lerp(new THREE.Color(mood.top), 0.25), mood.fog);
    this.sun = new THREE.DirectionalLight(mood.sun, mood.sunPower);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    const c = this.sun.shadow.camera;
    c.left = c.bottom = -shadowSpan; c.right = c.top = shadowSpan; c.near = 1; c.far = shadowSpan * 6;
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = shadowSpan / 300;
    this.hemi = new THREE.HemisphereLight(mood.top, mood.bot, mood.hemi * 3);
    this.scene.add(this.sun, this.sun.target, this.hemi);
    this.span = shadowSpan;
  }
  private span: number;
  onTick(f: (dt: number, cam: THREE.Camera) => void) { this.tick.push(f); }
  update(dt: number, cam: THREE.Camera, focus: THREE.Vector3) {
    this.uTime.value += dt; this.sky.u.uTime!.value += dt;
    this.flash = Math.max(0, this.flash - dt * 3.5);
    const fl = this.flash * (0.6 + 0.4 * Math.sin(this.uTime.value * 60));
    this.sky.u.uFlash!.value = fl;
    this.hemi.intensity = this.mood.hemi * 3 + fl * 4;
    const s = this.span / 40; // snap so shadows do not shimmer
    this.sun.target.position.set(Math.round(focus.x / s) * s, Math.round(focus.y / s) * s, Math.round(focus.z / s) * s);
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.sky.u.uSunDir!.value, this.span * 3);
    for (const f of this.tick) f(dt, cam);
  }

  addWater(y = -4) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...this.sky.u, uFog: { value: this.mood.fog }, uFogCol: { value: (this.scene.fog as THREE.FogExp2).color } },
      vertexShader: `varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `varying vec3 vP; uniform float uFog; uniform vec3 uFogCol; ${SKY}
        vec2 g(vec2 p){ float e=.12; float a=fbm(p); return vec2(fbm(p+vec2(e,0.))-a,fbm(p+vec2(0.,e))-a)/e; }
        void main(){
          vec3 v=cameraPosition-vP; float dist=length(v); v/=dist;
          vec2 p=vP.xz; float k=1./(1.+dist*.0012);
          vec2 n=(g(p*.018+uTime*.12)*1.0+g(p*.06-uTime*.2)*.7)*k;
          vec3 N=normalize(vec3(-n.x*.45,1.,-n.y*.45));
          vec3 R=reflect(-v,N); R.y=abs(R.y);
          float f=.03+.97*pow(1.-max(dot(N,v),0.),5.);
          vec3 deep=mix(uBot,uTop,.4)*.28;
          vec3 c=mix(deep,min(skyBase(R),vec3(5.)),clamp(f,0.,1.));
          float crest=smoothstep(.62,.85,fbm(p*.018+uTime*.12))*smoothstep(.45,.7,fbm(p*.13+uTime*.3))*k;
          c+=crest*.35*(uHor+.12);
          float fg=1.-exp(-pow(dist*uFog,2.));
          gl_FragColor=vec4(mix(c,uFogCol,fg),1.);
        }`,
    });
    const w = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000).rotateX(-Math.PI / 2), mat);
    w.position.y = y; this.scene.add(w);
    this.onTick((_, cam) => { w.position.x = cam.position.x; w.position.z = cam.position.z; });
  }

  addPuffs(n: number, radius: number, y0: number, y1: number, color: number, opacity = 0.5) {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d")!;
    for (let i = 0; i < 46; i++) {
      const a = rand(6.28), r = rand(34), x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r * 0.62, s = rand(10, 28);
      const q = g.createRadialGradient(x, y, 0, x, y, s);
      q.addColorStop(0, "rgba(255,255,255,.16)"); q.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = q; g.fillRect(0, 0, 128, 128);
    }
    const mat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color, opacity, depthWrite: false, transparent: true });
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(mat), a = rand(6.28), r = radius * Math.sqrt(rand(0.05, 1));
      s.position.set(Math.cos(a) * r, rand(y0, y1), Math.sin(a) * r);
      const k = rand(180, 480); s.scale.set(k, k * 0.6, 1); this.scene.add(s);
    }
  }

  addRain(n = 4000, box = 90) {
    const g = new THREE.BufferGeometry(), p = new Float32Array(n * 6), e = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const x = rand(box), y = rand(box), z = rand(box);
      p.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1;
    }
    g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aE", new THREE.BufferAttribute(e, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: this.uTime, uB: { value: box } },
      vertexShader: `attribute float aE; uniform float uTime,uB; varying float vA;
        void main(){ vec3 vel=vec3(9.,-75.,4.); vec3 c=cameraPosition; vec3 q=position+vel*uTime;
          q=mod(q-c,uB)-uB*.5+c; q-=vel*aE*.022; vA=1.-aE;
          gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`,
      fragmentShader: `varying float vA; void main(){ gl_FragColor=vec4(vec3(.5,.62,.75)*(.12+.3*vA),1.); }`,
    });
    const l = new THREE.LineSegments(g, m); l.frustumCulled = false; this.scene.add(l);
  }

  /** Random lightning with a jagged bolt. Returns nothing; calls onStrike so audio can follow. */
  addLightning(onStrike: () => void, every = 6) {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 9, 14), side: THREE.DoubleSide, fog: false });
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); mesh.visible = false; mesh.frustumCulled = false; this.scene.add(mesh);
    let t = 3, on = 0;
    this.onTick((dt, cam) => {
      t -= dt; on -= dt; if (on < 0) mesh.visible = false;
      if (t > 0) return;
      t = rand(every * 0.5, every * 1.5); on = 0.22; this.flash = 1;
      const a = rand(6.28), d = rand(900, 1700), P: number[] = [];
      let x = cam.position.x + Math.cos(a) * d, z = cam.position.z + Math.sin(a) * d, y = 750;
      const sx = -Math.sin(a), sz = Math.cos(a);
      while (y > 0) {
        const nx = x + sx * rand(-42, 42), nz = z + sz * rand(-42, 42), ny = y - rand(25, 60), w = 2.4;
        P.push(x - sx * w, y, z - sz * w, x + sx * w, y, z + sz * w, nx, ny, nz, nx - sx * w, ny, nz - sz * w, x - sx * w, y, z - sz * w, nx, ny, nz);
        x = nx; y = ny; z = nz;
      }
      mesh.geometry.dispose(); mesh.geometry = new THREE.BufferGeometry();
      mesh.geometry.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
      mesh.visible = true; onStrike();
    });
  }
}

export interface Terrain { height(x: number, z: number, m?: number): number; collide(p: THREE.Vector3, r: number): THREE.Vector3 | null }
interface Box { x0: number; x1: number; z0: number; z1: number; h: number }
const PITCH = 84, ROAD = 24;

interface Tree { x: number; y: number; z: number; s: number; pine: boolean }
/** Low-poly trees, instanced in tiles so only the ones in view are drawn. */
function addTrees(world: World, list: Tree[]) {
  const tint = (g: THREE.BufferGeometry, lo: number, hi: number, y0: number, y1: number) => { const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position!, c: number[] = [], a = new THREE.Color(lo), b = new THREE.Color(hi), m = new THREE.Color(); for (let i = 0; i < p.count; i++) { m.copy(a).lerp(b, clamp((p.getY(i) - y0) / (y1 - y0), 0, 1)); c.push(m.r, m.g, m.b); } q.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); q.deleteAttribute("uv"); return q; };
  const trunk = (h: number) => tint(new THREE.CylinderGeometry(0.035, 0.055, h, 4, 1, true).translate(0, h / 2, 0), 0x2a1c14, 0x3a281c, 0, h);
  const cone = (rad: number, y: number, h: number) => tint(new THREE.ConeGeometry(rad, h, 7, 1, true).translate(0, y + h / 2, 0), 0x0b4a26, 0x2fa552, y, y + h);
  const blob = (rad: number, x: number, y: number, z: number) => tint(new THREE.IcosahedronGeometry(rad, 0).rotateY(x * 9).scale(1, 0.88, 1).translate(x, y, z), 0x145a20, 0x55c23c, y - rad, y + rad);
  const pine = mergeGeometries([trunk(0.25), cone(0.3, 0.14, 0.42), cone(0.23, 0.38, 0.36), cone(0.15, 0.62, 0.38)])!, leafy = mergeGeometries([trunk(0.4), blob(0.33, 0, 0.62, 0), blob(0.24, 0.22, 0.46, 0.08), blob(0.22, -0.18, 0.5, -0.14)])!;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, flatShading: true, envMapIntensity: 0.8 });
  mat.onBeforeCompile = s => { s.uniforms.uTime = world.uTime; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTime;").replace("#include <begin_vertex>", "#include <begin_vertex>\nfloat ph=uTime*1.3+instanceMatrix[3].x*.05+instanceMatrix[3].z*.07; transformed.xz+=vec2(sin(ph),cos(ph*.8))*.025*position.y*position.y;"); s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.16;"); };
  const tiles = new Map<string, Tree[]>(), T = PITCH * 6; for (const t of list) { const k = `${Math.floor(t.x / T)},${Math.floor(t.z / T)},${t.pine}`; (tiles.get(k) ?? tiles.set(k, []).get(k)!).push(t); }
  const D = new THREE.Object3D(), C = new THREE.Color(), lod: { m: THREE.InstancedMesh; n: number }[] = [];
  for (const ts of tiles.values()) {
    for (let i = ts.length - 1; i > 0; i--) { const j = Math.floor(rand(i + 1)); [ts[i], ts[j]] = [ts[j]!, ts[i]!]; } // shuffled, so a shorter count thins the tile evenly
    const p = ts[0]!.pine, m = new THREE.InstancedMesh(p ? pine : leafy, mat, ts.length);
    ts.forEach((t, i) => { D.position.set(t.x, t.y, t.z); D.rotation.y = rand(6.28); D.scale.set(t.s * rand(0.85, 1.2), t.s, t.s * rand(0.85, 1.2)); D.updateMatrix(); m.setMatrixAt(i, D.matrix); const g = rand(0.8, 1.25); C.setRGB(g * (p ? 0.85 : rand(0.75, 1.25)), g, g * rand(0.75, 1)); m.setColorAt(i, C); });
    m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); world.scene.add(m); lod.push({ m, n: ts.length });
  }
  world.onTick((_, cam) => { for (const { m, n } of lod) { const c = m.boundingSphere!.center, d = Math.hypot(c.x - cam.position.x, c.z - cam.position.z); m.count = Math.ceil(n * clamp(1.35 - d / 1300, 0.22, 1)); m.castShadow = d < 620; } });
}
