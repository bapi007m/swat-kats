import * as THREE from "three";
import { V, clamp, rand, disposeScene, type Engine, type Input } from "./core/engine";
import type { Sound } from "./core/audio"; import { NAMES, type Hud } from "./core/hud"; import { World, type Mood, type Terrain } from "./core/world";
import { FX, Bolts, Ribbon, segDist, type Bolt } from "./core/fx";
import { Nova, type Prey } from "./nova"; import { CAST, type Cast } from "./cast"; import type { Score } from "./score";
import { makeChime, makeChoir, makeDrummer, makeGnat, makeMoth, makePaperCrane } from "./craft";

Object.assign(NAMES, CAST); // the radio looks speakers up here
export interface Ctx { engine: Engine; input: Input; audio: Sound; hud: Hud; score: Score; diff: number; god: boolean; /** Change between the city and space without losing either. */ travel: (to: "space" | "city" | "entry" | "tower") => void; /** The Watch Tower has been given to us. */ tower: boolean }
export const BASE = { gun: 6.5, ammo: 8, reload: 2.2, missile: 48, pulse: 90, reach: 380, hull: 100, shield: 60, wait: 4, regen: 11, crash: 1 };
export const COL = { cy: new THREE.Color(1.2, 5, 6.5), red: new THREE.Color(7, 1.4, 1), amb: new THREE.Color(7, 3, 0.7), vio: new THREE.Color(3.4, 1.2, 7), wax: new THREE.Color(7, 3.6, 1.1) };
export const UP = V(0, 1, 0); const S = V(), M4 = new THREE.Matrix4();
export const face = (o: THREE.Object3D, d: THREE.Vector3, up = UP) => o.quaternion.setFromRotationMatrix(M4.lookAt(V(), d, up));

// ---------------------------------------------------------------- Wrecker's missiles
export type Mis = "seeker" | "hammer" | "hail" | "hush";
export interface MisSpec { id: Mis; name: string; key: string; max: number; reload: number; color: string; tint: THREE.Color; use: string }
export const MISSILES: MisSpec[] = [
  { id: "seeker", name: "SEEKER", key: "1", max: 8, reload: 1.9, color: "#5ce6f5", tint: new THREE.Color(1, 3, 3.6), use: "Fast fliers: homes in on every locked target" },
  { id: "hammer", name: "HAMMER", key: "2", max: 4, reload: 4.5, color: "#ffb648", tint: new THREE.Color(4, 2, 0.5), use: "Armour: one heavy punch through plating" },
  { id: "hail", name: "HAIL", key: "3", max: 3, reload: 6.5, color: "#8dff9a", tint: new THREE.Color(1.2, 4, 1.4), use: "Swarms: bursts into a cloud of bomblets" },
  { id: "hush", name: "HUSH", key: "4", max: 3, reload: 7, color: "#c79bff", tint: new THREE.Color(2.4, 1.2, 4.6), use: "Shields: a silent wave that strips them" },
];
export type Sort = "chime" | "drummer" | "choir" | "gnat" | "moth" | "crane" | "part";
export interface Foe { sort: Sort; name: string; obj: THREE.Object3D; pos: THREE.Vector3; vel: THREE.Vector3; dir: THREE.Vector3; hp: number; max: number; r: number; pts: number; armour: boolean; shield: boolean; stun: number; lock: number; /** Strength left in the shield, and when full. */ guard?: number; guardMax?: number; t: number; fire: number; brk: number; to: THREE.Vector3; dead: boolean; hidden?: boolean; /** 1: only labelled when close (satellites). 2: only when locked on (asteroids). */ quiet?: 1 | 2; trail?: Ribbon; wings?: THREE.Object3D[]; bub?: THREE.Mesh; think: (f: Foe, dt: number) => void; onDie?: () => void }
interface Missile { /** With nothing locked, the line she was aimed along. */ line?: { o: THREE.Vector3; d: THREE.Vector3 }; k: Mis; p: THREE.Vector3; d: THREE.Vector3; sp: number; turn: number; to: Foe | null; life: number; mine: boolean; tr: Ribbon; dead: boolean; add: number }
export interface Marker { p: THREE.Vector3; name: string; color: string; on: boolean }
export type Beat = (() => boolean) | number;

const SPEC: Record<Exclude<Sort, "part">, { name: string; hp: number; r: number; pts: number; sp: number; turn: number; armour?: boolean; shield?: boolean; dmg: number; range: number }> = {
  chime: { name: "CHIME", hp: 34, r: 7, pts: 200, sp: 84, turn: 1.5, dmg: 5, range: 480 }, drummer: { name: "DRUMMER", hp: 230, r: 11, pts: 700, sp: 44, turn: 0.8, armour: true, dmg: 11, range: 620 },
  choir: { name: "CHOIR", hp: 90, r: 8, pts: 550, sp: 62, turn: 1.1, shield: true, dmg: 7, range: 560 }, gnat: { name: "GNAT", hp: 14, r: 5, pts: 70, sp: 88, turn: 2.2, dmg: 3, range: 320 },
  moth: { name: "MOTH RIDER", hp: 42, r: 6.5, pts: 220, sp: 58, turn: 1.7, dmg: 5, range: 330 }, crane: { name: "PAPER CRANE", hp: 16, r: 5.5, pts: 90, sp: 80, turn: 2, dmg: 4, range: 340 },
};

/** Everything the jet, bike, hovercraft and Turbomole chapters have in common. */
export abstract class Stage {
  world: World; scene: THREE.Scene; fx: FX; bolts: Bolts; terrain?: Terrain; done: "" | "win" | "lose" = ""; score = 0; kills = 0; time = 0; shots = 0; hits = 0;
  pos = V(); fwd = V(0, 0, -1); speed = 0; yaw = 0; hp = 100; maxHp = 100; sh = 60; maxSh = 60; radius = 3.6; dodge = 0; protected inv = 0; protected regen = 0; protected endT = 0;
  /** Where the guns point. The jet simply points itself; the bike and hovercraft aim separately. */
  sight: THREE.Vector3 = this.fwd;
  /** Mouse steering is off until the pointer has been brought to the middle, so a parked mouse never turns the jet. */
  stick = false; release() { this.stick = false; }
  /** Steering from the keyboard, or from the mouse once it has taken the stick. */
  protected helm(live: boolean, mouse: boolean): [number, number] {
    const I = this.c.input; if (!live) return [0, 0]; const ix = (I.down("KeyD", "ArrowRight") ? 1 : 0) - (I.down("KeyA", "ArrowLeft") ? 1 : 0), iy = (I.down("KeyW", "ArrowUp") ? 1 : 0) - (I.down("KeyS", "ArrowDown") ? 1 : 0), idle = performance.now() - I.mouseAt;
    if (ix || iy || idle > 4000 || !mouse) this.stick = false; else if (!this.stick && idle < 200 && Math.abs(I.mx) < 0.14 && Math.abs(I.my) < 0.18) this.stick = true; if (!this.stick) return [ix, iy]; const dz = (v: number) => Math.sign(v) * clamp((Math.abs(v) - 0.09) / 0.7, 0, 1); return [dz(I.mx), dz(I.my)];
  }
  /** Buttons on the screen: what they say and the key they stand for. */
  buttons: [string, string][] = [];
  /** Our own speed when it is high enough to matter, so that shots leave ahead of us. */
  protected carry = V();
  objective = ""; timer = ""; bossName = ""; bossHp: () => number = () => 0; foes: Foe[] = []; missiles: Missile[] = []; markers: Marker[] = []; protected hooks: ((dt: number) => void)[] = []; protected limit = 2900;
  sel: Mis = "seeker"; ammo: Record<Mis, number> = { seeker: 8, hammer: 4, hail: 3, hush: 3 }; arms: Mis[] = ["seeker", "hammer", "hail", "hush"]; private rel: Record<Mis, number> = { seeker: 0, hammer: 0, hail: 0, hush: 0 }; private side = 1; private gunT = 0; combo = 0; private comboT = 0; warn = 1e9; pulse = 0;
  private script?: Generator<Beat>; private wait: Beat = 0; checkpoint = 0;
  constructor(protected c: Ctx, mood: Mood, span = 280, unit = 1, floor = -5) { this.world = new World(c.engine.renderer, mood, span); this.scene = this.world.scene; this.fx = new FX(this.scene, unit, floor); this.bolts = new Bolts(this.scene); c.engine.speed = 0; }
  protected run(s: Generator<Beat>) { this.script = s; this.wait = 0; }
  say(w: Cast, t: string) { this.c.hud.radio(w as "pim", t); }
  get health() { return clamp(this.hp / this.maxHp, 0, 1); } get accuracy() { return this.shots ? Math.min(1, this.hits / this.shots) : 0; }
  alive(s?: Sort) { return this.foes.filter(f => !f.dead && (!s || f.sort === s)); }
  mark(p: THREE.Vector3, name: string, color = "#ffb648") { const m = { p: p.clone(), name, color, on: true }; this.markers.push(m); return m; }
  protected tickScript(dt: number) {
    if (this.endT > 0) { if ((this.endT -= dt) <= 0) this.done = "lose"; return; } if (!this.script || this.hp <= 0) return;
    if (typeof this.wait === "number") { this.wait -= dt; if (this.wait <= 0) this.wait = this.script.next().value ?? 1e9; } else if (this.wait()) this.wait = this.script.next().value ?? 1e9;
  }
  fail(w: Cast, t: string) { if (this.endT > 0 || this.done) return; this.endT = 3.4; this.objective = "Chapter failed"; this.say(w, t); this.c.audio.play("lose"); }

  // ---- foes
  addFoe(sort: Sort, name: string, obj: THREE.Object3D, pos: THREE.Vector3, hp: number, r: number, pts: number, think: Foe["think"], o: Partial<Foe> = {}) {
    const f: Foe = { sort, name, obj, pos: pos.clone(), vel: V(), dir: V(0, 0, 1), hp, max: hp, r, pts, armour: false, shield: false, stun: 0, lock: 0, t: rand(20), fire: rand(1.5, 4), brk: 0, to: V(), dead: false, think, ...o }; obj.position.copy(pos); this.scene.add(obj); this.foes.push(f); if (f.shield) this.bubble(f); return f;
  }
  protected bubble(f: Foe) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: this.world.uTime }, vertexShader: "varying vec3 n,v,p; void main(){ p=position; vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }", fragmentShader: "varying vec3 n,v,p; uniform float t; void main(){ float f=pow(1.-abs(dot(normalize(n),v)),2.5),s=smoothstep(.8,1.,sin(p.y*22.+t*4.)); gl_FragColor=vec4(vec3(.8,.35,1.6)*(f+s*.14),1.); }" })); m.scale.setScalar(f.r * 1.15); f.obj.add(m); f.bub = m; f.shield = true; f.guard = f.guardMax = BASE.gun * (f.r > 12 ? 24 : 13); }
  /** How wide a target is: a shield is as big as it looks. */
  protected girth(f: Foe) { return f.shield && f.bub ? Math.max(f.r, f.bub.scale.x * f.obj.scale.x) : f.r; }
  strip(f: Foe) { if (!f.shield) return; f.shield = false; f.bub?.removeFromParent(); this.fx.ring(f.pos, f.r * 3, COL.vio, 0.7); this.c.hud.pop("SHIELD DOWN", ""); }
  spawn(sort: Exclude<Sort, "part">, n: number, at?: THREE.Vector3, spread = 60) {
    const q = SPEC[sort], out: Foe[] = [], a0 = this.yaw + Math.PI + rand(-0.5, 0.5), base = at ?? V(this.pos.x + Math.sin(a0) * 720, clamp(this.pos.y + 50, 170, 440), this.pos.z + Math.cos(a0) * 720);
    for (let i = 0; i < n; i++) { let wings: THREE.Object3D[] | undefined, obj: THREE.Object3D; const as = this.skin[sort]; if (as) obj = as.make(); else if (sort === "moth") { const m = makeMoth(); obj = m.obj; wings = m.wings; obj.scale.setScalar(1.3); } else if (sort === "crane") { const m = makePaperCrane(); obj = m.obj; wings = m.wings; obj.scale.setScalar(1.5); } else obj = { chime: makeChime, drummer: makeDrummer, choir: makeChoir, gnat: makeGnat }[sort]();
      const p = base.clone().add(V(rand(-spread, spread), rand(-spread, spread) * 0.4, rand(-spread, spread))), f = this.addFoe(sort, as?.name ?? q.name, obj, p, q.hp, q.r, q.pts, this.fly, { armour: !!q.armour, shield: !!q.shield, wings }); f.dir.subVectors(this.pos, p).normalize(); f.trail = new Ribbon(this.scene, 16, sort === "drummer" ? 0.9 : 0.4, sort === "moth" ? new THREE.Color(1.4, 0.9, 0.2) : sort === "crane" ? new THREE.Color(0.7, 0.5, 1.2) : new THREE.Color(0.9, 0.4, 1.6)); out.push(f); } return out;
  }
  /** Other shapes and names for the usual enemies. */
  protected skin: Partial<Record<Sort, { name: string; make: () => THREE.Object3D }>> = {};
  protected ceiling = 520; protected foeSpeed = 1; /** How hard and how often ordinary enemies hit. */ protected bite = 1; protected floorGap = 30;
  protected fly = (f: Foe, dt: number) => {
    const q = SPEC[f.sort as "chime"], to = this.pos.clone().sub(f.pos), d = to.length() || 1; to.divideScalar(d); f.t += dt; let want: THREE.Vector3; if (f.brk > 0) { f.brk -= dt; want = f.to.clone(); } else { want = to.clone().addScaledVector(this.fwd, clamp(d / 900, 0, 0.5)); if (d < q.range * 0.24 || f.t % 13 < dt) { f.brk = rand(1.6, 3.2); f.to.set(rand(-1, 1), rand(-0.1, 0.5), rand(-1, 1)).normalize(); } }
    const g = Math.max(this.terrain?.height(f.pos.x + f.dir.x * 80, f.pos.z + f.dir.z * 80, 12) ?? 0, this.terrain?.height(f.pos.x, f.pos.z, 12) ?? 0) + this.floorGap; if (f.pos.y < g) want.y += 1.5 + (g - f.pos.y) * 0.03; if (f.pos.y > this.ceiling) want.y -= 1.2;
    for (const o of this.foes) if (o !== f && !o.dead) { S.subVectors(f.pos, o.pos); const l = S.length(); if (l < 24 && l > 0) want.addScaledVector(S, 0.6 / l); }
    const old = f.dir.clone(); f.dir.lerp(want.normalize(), 1 - Math.exp(-dt * q.turn)).normalize(); f.vel.copy(f.dir).multiplyScalar(q.sp * this.foeSpeed); f.pos.addScaledVector(f.vel, dt); const lat = clamp(V().crossVectors(old, f.dir).y / Math.max(dt, 0.001), -1.2, 1.2);
    f.obj.position.copy(f.pos); face(f.obj, f.dir, V(0, 1, 0).addScaledVector(V().crossVectors(f.dir, UP), -lat)); f.wings?.forEach((w, i) => { w.rotation.z = Math.sin(f.t * (f.sort === "moth" ? 16 : 11)) * 0.65 * (i ? 1 : -1); }); if (f.sort === "gnat") f.obj.rotateZ(f.t * 4); if (f.sort === "choir") f.obj.children[0]!.rotation.z = f.t * 2; f.trail?.push(f.pos); f.fire -= dt;
    if (f.fire < 0 && d < q.range && f.dir.dot(to) > 0.86 && this.hp > 0) { f.fire = (this.foeSpeed === 1 ? rand(1.2, 2.5) : rand(2, 4)) / this.c.diff / this.bite; if (f.sort === "drummer") { if (Math.random() < 0.45) this.launch("seeker", f.pos, f.dir.clone(), null, false); else for (let i = 0; i < 8; i++) { const a = i * 0.785, r = V().crossVectors(to, UP).normalize(), u = V().crossVectors(r, to); this.shoot(f.pos, to.clone().addScaledVector(r, Math.cos(a) * 0.07).addScaledVector(u, Math.sin(a) * 0.07), 200, q.dmg * 0.6 * this.bite, 2.4, COL.vio); } } else { const n = f.sort === "choir" ? 3 : 2; for (let i = 0; i < n; i++) this.shoot(f.pos.clone().addScaledVector(f.dir, 5 + i * 7), to.clone().addScaledVector(this.fwd, this.speed / 290 * (this.foeSpeed === 1 ? rand(0.88, 1.06) : 0.85)), 290 * (this.bite > 1 ? 1.25 : 1), q.dmg * this.bite, 1.3, f.sort === "moth" ? COL.amb : COL.vio); } }
  };
  shoot(p: THREE.Vector3, d: THREE.Vector3, sp: number, dmg: number, w = 1.2, c = COL.red, life = 4) { this.bolts.fire(p, d.clone().normalize().multiplyScalar(sp), dmg, false, c, w, w > 2 ? w : 6, life); this.c.audio.play("enemy", 1 - p.distanceTo(this.pos) / 700); }
  damage(f: Foe, n: number, at: THREE.Vector3, k?: Mis) {
    if (f.dead) return; if (k === "hush") { this.strip(f); f.stun = 4; } if (f.shield) { f.guard = (f.guard ?? 0) - n; this.fx.sparks(at, 4, COL.vio, 24); this.c.hud.hitT = 0.12; if (f.guard <= 0) this.strip(f); return; } /* any fire wears a shield down; HUSH ends it at once */ if (f.armour && k !== "hammer") { n *= k ? 0.4 : 0.22; this.fx.sparks(at, 2, COL.amb, 22, 0.7); } if (k === "hammer") n *= f.armour ? 1.6 : 0.7;
    f.hp -= n; this.c.hud.hitT = 0.12; this.fx.sparks(at, 4, COL.amb, 30); this.c.audio.play("hit"); if (f.hp <= 0) this.kill(f);
  }
  kill(f: Foe, paid = true) {
    if (f.dead) return; f.dead = true; this.scene.remove(f.obj); f.trail?.remove(); const big = f.pts > 1500 ? 4 : f.r > 9 ? 1.9 : f.r > 6 ? 1.1 : 0.7; this.fx.explode(f.pos, big, f.sort === "crane" ? new THREE.Color(0.5, 0.35, 1) : f.sort === "part" || f.sort === "moth" ? undefined : new THREE.Color(0.8, 0.4, 1)); this.c.audio.play(big > 3 ? "bigboom" : "boom", 1.1 - f.pos.distanceTo(this.pos) / 900); this.c.engine.shake = Math.max(this.c.engine.shake, clamp(big * 0.35 - f.pos.distanceTo(this.pos) / 900, 0, 1));
    if (paid) { this.combo = this.comboT > 0 ? this.combo + 1 : 1; this.comboT = 5; const p = Math.round(f.pts * (1 + (Math.min(this.combo, 8) - 1) * 0.25)); this.score += p; this.kills++; this.pulse = Math.min(100, this.pulse + 9); this.c.hud.pop(`+${p}  ${f.name}`, ""); } f.onDie?.();
  }
  hurt(n: number, crash = false) {
    if (this.inv > 0 || this.done || this.hp <= 0 || (this.dodge > 0 && !crash)) return; if (crash) this.inv = 0.8; if (this.c.god) return; n *= this.c.diff; const a = Math.min(this.sh, n); this.sh -= a; this.hp -= n - a; this.regen = 4; const E = this.c.engine; E.hurt = Math.min(1, E.hurt + 0.2 + n * 0.02); E.shake = Math.max(E.shake, 0.3 + n * 0.015); this.c.audio.play("hurt", 0.7);
    if (this.hp <= 0) { this.hp = 0; this.fx.explode(this.pos, 2.4); this.c.audio.play("bigboom"); this.endT = 2.4; this.onDown(); }
  }
  protected onDown() {}

  // ---- weapons
  /** The jet's one-shot missile mode. Only the Turbokat carries it. */
  protected nova?: Nova;
  protected arm() {
    const E = this.c.engine; this.nova = new Nova({ scene: this.scene, fx: this.fx, input: this.c.input, audio: this.c.audio, hud: this.c.hud, pos: () => this.pos, aim: () => this.sight, carry: () => this.carry, eye: () => E.camera.position, solid: p => this.blocked(p), quake: (f, s) => { E.flash = Math.max(E.flash, f); E.shake = Math.max(E.shake, s); },
      prey: range => { const L = this.alive().filter(f => !f.hidden && f.pos.distanceTo(this.pos) < range).map((f): Prey => ({ key: f, name: f.name, r: this.girth(f), p: f.pos, vel: f.vel, rank: f.quiet === 2 ? -0.5 : f.quiet ? -0.05 : 0, gone: () => f.dead, destroy: () => this.annihilate(f) })); return L.some(q => (q.rank ?? 0) > -0.5) ? L : [...L, ...this.landmarks(range)]; },
      burst: p => { this.quake(p, "nova"); for (const f of this.alive()) if (f.pos.distanceTo(p) < 55 + f.r) this.damage(f, 110, f.pos, "hammer"); } });
  }
  /** Scenery worth a Nova Lance, offered when no enemy is about. */
  protected landmarks(_range: number): Prey[] { return []; }
  /** Gone in one hit, whatever armour, shield or strength is left. */
  private annihilate(f: Foe) { if (f.dead) return; f.shield = false; f.bub?.removeFromParent(); f.hp = 0; this.c.hud.hitT = 0.3; this.kill(f); }
  launch(k: Mis, p: THREE.Vector3, d: THREE.Vector3, to: Foe | null, mine: boolean) { const m = MISSILES.find(x => x.id === k)!; this.missiles.push({ k, p: p.clone(), d: d.clone().normalize(), add: mine ? this.carry.length() : 0, sp: mine ? 170 + this.carry.length() : 90, turn: !mine ? 1.25 : k === "seeker" ? 4.4 : k === "hammer" ? 2.6 : k === "hush" ? 7 : 3, to, life: mine ? 4.5 : 7, mine, dead: false, tr: new Ribbon(this.scene, 26, k === "hammer" && mine ? 1.3 : 0.8, mine ? m.tint : new THREE.Color(4, 1, 0.6)) }); this.c.audio.play("missile", mine ? 0.8 : 0.5); }
  /** Best missile for whatever is in front, or null if the cannon will do. */
  advice(): Mis | null { const v = this.alive().filter(f => !f.hidden && f.pos.distanceTo(this.pos) < 900 && S.subVectors(f.pos, this.pos).normalize().dot(this.sight) > 0.75).sort((a, b) => a.pos.distanceTo(this.pos) - b.pos.distanceTo(this.pos)); if (!v.length) return null; const f = v[0]!; const pick: Mis = f.shield ? "hush" : f.armour ? "hammer" : v.filter(o => o.pos.distanceTo(f.pos) < 80 && o.r < 6).length >= 3 ? "hail" : "seeker"; return this.arms.includes(pick) ? pick : null; }
  protected weapons(dt: number, muzzle: (s: number) => THREE.Vector3, live: boolean, wide = 0.985) {
    const I = this.c.input, vis = this.alive().filter(f => !f.hidden), score = (f: Foe) => S.subVectors(f.pos, this.pos).normalize().dot(this.sight); this.gunT -= dt;
    for (const m of MISSILES) if (this.ammo[m.id] < m.max && (this.rel[m.id] += dt) > m.reload) { this.rel[m.id] = 0; this.ammo[m.id]++; } const lance = this.nova?.update(dt, live) ?? false; if (!live) return false; let fired = false;
    this.arms.forEach((a, i) => { if (I.hit("Digit" + (MISSILES.findIndex(m => m.id === a) + 1))) { this.sel = a; this.c.audio.play("ui"); } void i; }); if (lance) { for (const f of vis) f.lock = 0; } else if (I.hit("Tab")) { this.sel = this.arms[(this.arms.indexOf(this.sel) + 1) % this.arms.length]!; this.c.audio.play("ui"); } if (I.hit("KeyV")) { const a = this.advice(); if (a) { this.sel = a; this.c.audio.play("ui"); } }
    if (this.gunT < 0 && (I.down("Space") || I.btn[0])) { this.gunT = 0.08; this.side *= -1; this.shots++; fired = true; const mz = muzzle(this.side); let aim = this.sight.clone(), best = wide; for (const f of vis) { const d = f.pos.distanceTo(mz); if (d > 720) continue; const q = score(f); if (q > best) { best = q; aim = f.pos.clone().addScaledVector(f.vel, d / 760).addScaledVector(this.carry, -d / 760).sub(mz).normalize(); } } this.bolts.fire(mz, aim.multiplyScalar(760).add(this.carry), BASE.gun, true, COL.cy, 0.7, 12, 1.1); this.c.audio.play("gun", 0.8); }
    if (lance) return fired; const locks: Foe[] = [], suits = (f: Foe) => this.sel === "hush" ? f.shield : this.sel === "hammer" ? f.armour && !f.shield : false, rank = (f: Foe) => score(f) + (suits(f) ? 1 : 0) + f.lock * 0.03; for (const f of [...vis].sort((a, b) => rank(b) - rank(a))) { // HUSH looks for shields and HAMMER for armour; a lock is not dropped for a passer-by
      const on = score(f) > (wide < 0.95 ? 0.7 : 0.88) && f.pos.distanceTo(this.pos) < 900 && locks.length < (this.sel === "seeker" ? 4 : 1); if (on) { const was = f.lock; f.lock = Math.min(1, f.lock + dt * 2); locks.push(f); if (was < 1 && f.lock >= 1) this.c.audio.play("lock"); } else f.lock = 0; }
    if (I.hit("KeyF", "M2") && this.ammo[this.sel] > 0) { const t = locks.filter(f => f.lock >= 1), l: (Foe | null)[] = t.length ? t : [locks[0] ?? null]; for (const f of l) if (this.ammo[this.sel] > 0) { this.ammo[this.sel]--; this.rel[this.sel] = 0; this.side *= -1; const r = V().crossVectors(this.sight, UP).normalize(); this.launch(this.sel, muzzle(this.side).addScaledVector(r, this.side * 2), this.sight.clone().addScaledVector(r, this.side * 0.2), f, true); if (!f) this.missiles.at(-1)!.line = { o: this.pos.clone(), d: this.sight.clone() }; } } return fired;
  }
  /** The shock pulse: strips shields, hurts everything near and clears the air of enemy fire. */
  protected tempest(r: number) { this.pulse = 0; this.quake(this.pos, "pulse"); this.c.audio.play("pulse"); this.fx.ring(this.pos, r, COL.cy, 0.9); this.c.engine.flash = 0.3; for (const f of this.alive()) if (f.pos.distanceTo(this.pos) < r + (f.quiet ? f.r : 0)) { this.strip(f); this.damage(f, 80, f.pos); } for (const b of this.bolts.list) if (!b.mine) b.life = 0; for (const m of this.missiles) if (!m.mine) m.dead = true; }
  /** One of our rounds passing from o to p: did it hit the scenery? A stage with breakable scenery says so here. */
  protected strike(_o: THREE.Vector3, _p: THREE.Vector3, _dmg: number) { return false; }
  /** One of our missiles going off. */
  protected quake(_p: THREE.Vector3, _k: Mis | "pulse" | "nova") {}
  private burst(m: Missile) { this.quake(m.p, m.k);
    const near = (r: number) => this.alive().filter(f => f.pos.distanceTo(m.p) < r + f.r); if (m.k === "hail") { for (const f of near(62)) this.damage(f, 34, f.pos, "hail"); for (let i = 0; i < 9; i++) this.fx.explode(m.p.clone().add(V(rand(-42, 42), rand(-30, 30), rand(-42, 42))), 0.5, new THREE.Color(0.4, 1, 0.45)); } else if (m.k === "hush") { this.fx.ring(m.p, 90, COL.vio, 0.8, false, this.c.engine.camera); this.fx.ring(m.p, 70, COL.vio, 1.1, true); this.c.audio.play("pulse", 0.6); for (const f of near(85)) this.damage(f, 16, f.pos, "hush"); } this.fx.explode(m.p, m.k === "hammer" ? 1.3 : 0.6); this.c.audio.play("boom", 0.7 - m.p.distanceTo(this.pos) / 1200);
  }
  protected tickCombat(dt: number) {
    this.time += dt; this.inv = Math.max(0, this.inv - dt); if ((this.regen -= dt) < 0) this.sh = Math.min(this.maxSh, this.sh + 11 * dt); if ((this.comboT -= dt) < 0) this.combo = 0;
    for (const f of this.foes) { if (f.dead) continue; if (f.stun > 0) { f.stun -= dt; if (f.sort !== "part") { f.obj.position.copy(f.pos).add(V(rand(-0.3, 0.3), rand(-0.3, 0.3), 0)); f.vel.set(0, 0, 0); if (Math.random() < dt * 14) this.fx.sparks(f.pos, 2, COL.vio, 14); continue; } } f.think(f, dt); f.trail?.update(this.c.engine.camera.position); } for (const h of this.hooks) h(dt); this.foes = this.foes.filter(f => !f.dead);
    this.bolts.update(dt, (b: Bolt) => { if (b.mine) { for (const f of this.foes) if (!f.dead && !f.hidden && segDist(b.o, b.p, f.pos) < this.girth(f)) { this.hits++; this.damage(f, b.dmg, b.p); return true; } if (this.strike(b.o, b.p, b.dmg)) return true; if (this.blocked(b.p)) { this.fx.sparks(b.o, 4, COL.amb, 26); return true; } return false; } if (this.hp > 0 && segDist(b.o, b.p, this.pos) < this.radius + b.w * 0.4) { if (this.dodge > 0) return false; this.fx.sparks(b.p, 8, b.c, 30); this.hurt(b.dmg); return true; } return this.blocked(b.p); });
    this.warn = 1e9; for (const m of this.missiles) {
      const tp = m.mine ? (m.to && !m.to.dead ? m.to.pos : m.line && !m.to ? m.line.o.clone().addScaledVector(m.line.d, Math.max(0, S.subVectors(m.p, m.line.o).dot(m.line.d)) + 60) : null) : this.pos; m.sp = Math.min(m.sp + dt * 260, m.mine ? 420 + m.add : 165); if (tp) { S.subVectors(tp, m.p).normalize(); m.d.lerp(S, 1 - Math.exp(-dt * m.turn)).normalize(); } const o = m.p.clone(); m.p.addScaledVector(m.d, m.sp * dt); m.life -= dt; m.tr.push(m.p); m.tr.update(this.c.engine.camera.position); this.fx.glow.emit(m.p, 0, 0, 0, 0.12, 5, 1, 3, 2, 1.2); if (Math.random() < 0.6) this.fx.smoke.emit(m.p, rand(-3, 3), rand(-3, 3), rand(-3, 3), 0.9, 1.8, 6, 0.4, 0.4, 0.44, 0.26); let boom = m.life < 0 || this.blocked(m.p) || (m.mine && this.strike(o, m.p, 0));
      if (m.mine) { for (const f of this.foes) if (!f.dead && !f.hidden && !(m.k === "hush" && m.to && !m.to.dead && f !== m.to && !f.shield) && segDist(o, m.p, f.pos) < this.girth(f) + (m.k === "hush" ? 24 : m.k === "hail" ? 14 : 3)) { this.hits++; if (m.k === "seeker") this.damage(f, 48, m.p, "seeker"); if (m.k === "hammer") this.damage(f, 100, m.p, "hammer"); boom = true; break; } } else { const d = segDist(o, m.p, this.pos); if (m.turn > 0) this.warn = Math.min(this.warn, d); if (d < 6 && this.hp > 0 && this.dodge <= 0) { this.hurt(18); boom = true; } }
      if (boom && !m.dead) { m.dead = true; m.mine ? this.burst(m) : this.fx.explode(m.p, 0.6); } if (m.dead) m.tr.remove();
    } this.missiles = this.missiles.filter(m => !m.dead); if (this.warn < 420 && this.hp > 0 && Math.floor(this.time * 6) !== Math.floor((this.time - dt) * 6)) this.c.audio.play("warn");
  }
  protected blocked(p: THREE.Vector3) { return p.y < -4 || (!!this.terrain && p.y < 760 && this.terrain.height(p.x, p.z, 0) > p.y); }
  protected finishFrame(dt: number, focus: THREE.Vector3) { const E = this.c.engine; E.camera.updateMatrixWorld(); this.fx.update(dt, innerHeight * E.scale / (2 * Math.tan(E.camera.fov * Math.PI / 360))); this.world.update(dt, E.camera, focus); }

  // ---- HUD
  protected project(p: THREE.Vector3, w: number, h: number) { const v = p.clone().project(this.c.engine.camera); return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, ok: v.z < 1 && Math.abs(v.x) < 0.97 && Math.abs(v.y) < 0.93, nx: v.z >= 1 ? -v.x : v.x, ny: v.z >= 1 ? -v.y : v.y }; }
  protected metres(d: number) { return `${Math.round(d)} m`; }
  /** Where something is on the radar, and which way up the radar is. */
  protected plan(p: THREE.Vector3) { return { x: p.x - this.pos.x, z: p.z - this.pos.z }; } protected planYaw() { return this.yaw; }
  protected hudCommon(g: CanvasRenderingContext2D, w: number, h: number, rows: [string, number, string][]) {
    const H = this.c.hud; for (const m of this.markers) if (m.on) { const q = this.project(m.p.clone().setY(m.p.y + 8), w, h), d = m.p.distanceTo(this.pos); if (q.ok) { g.fillStyle = m.color; g.beginPath(); g.moveTo(q.x, q.y + 9); g.lineTo(q.x - 9, q.y - 5); g.lineTo(q.x + 9, q.y - 5); g.fill(); H.text(g, `${m.name} · ${this.metres(d)}`, q.x, q.y - 18, 15, m.color, "center"); } else H.arrow(g, w, h, q.nx, q.ny, m.color); }
    for (const f of this.foes) { const d = f.pos.distanceTo(this.pos); if (f.hidden || (f.quiet && d > 850) || (f.quiet === 2 && !f.lock)) continue; const q = this.project(f.pos, w, h), c = f.quiet ? "#ffc98a" : f.shield ? "#c79bff" : f.armour ? "#ffb648" : "#ff6a7a"; if (q.ok) H.bracket(g, q.x, q.y, clamp(f.r * h / d * 0.95, 13, 120), c, f.shield ? clamp((f.guard ?? 1) / (f.guardMax ?? 1), 0, 1) : f.hp / f.max, f.lock, f.shield ? (this.arms.includes("hush") ? this.sel === "hush" ? "SHIELDED: FIRE HUSH (F)" : "SHIELDED: PRESS 4" : "SHIELDED") : f.stun > 0 ? "STUNNED" : d < 280 || f.r > 6 ? f.name + (f.armour ? " · ARMOUR" : "") : "", d); else if (!f.quiet) H.arrow(g, w, h, q.nx, q.ny, c); }
    H.radar(g, 92, h - 100, 68, this.planYaw(), [...this.markers.filter(m => m.on).map(m => ({ ...this.plan(m.p), c: m.color })), ...this.foes.filter(f => !f.hidden && (!f.quiet || f.pos.distanceTo(this.pos) < 850)).map(f => ({ ...this.plan(f.pos), c: f.quiet ? "#c9a27a" : "#ff6a7a" }))], 900); H.vitals(g, w, h, rows); H.top(g, w, this.objective, this.score, this.combo); if (this.timer) H.text(g, this.timer, 36, 70, 18, "#ffcf9f"); if (this.bossName) H.boss(g, w, this.bossName, this.bossHp()); if (this.warn < 420 && this.time % 0.34 < 0.2) H.alert(g, w, h, "MISSILE INCOMING");
  }
  protected drawMissiles(g: CanvasRenderingContext2D, w: number, h: number) {
    const H = this.c.hud, adv = this.advice(), L = MISSILES.filter(m => this.arms.includes(m.id)); L.forEach((m, i) => { const y = h - 44 - (L.length - 1 - i) * 36, on = this.sel === m.id && !this.nova?.on; g.fillStyle = on ? "rgba(11,111,120,.82)" : "rgba(6,14,22,.6)"; g.fillRect(w - 236, y - 15, 212, 31); if (adv === m.id) { g.strokeStyle = m.color; g.lineWidth = 2; g.strokeRect(w - 236, y - 15, 212, 31); } H.text(g, m.key, w - 224, y, 15, "#b9c9cc"); H.text(g, m.name, w - 204, y, 17, on ? "#fff" : "#cfd8d8"); for (let k = 0; k < m.max; k++) { g.fillStyle = k < this.ammo[m.id] ? m.color : "rgba(255,255,255,.13)"; g.fillRect(w - 34 - (m.max - 1 - k) * 11, y - 7, 6, 14); } }); this.nova?.draw(g, w, h, h - 44 - L.length * 36, (p, a, b) => this.project(p, a, b), d => this.metres(d)); if (adv && adv !== this.sel && !this.nova?.on) H.text(g, `Wrecker: try ${MISSILES.find(m => m.id === adv)!.name} (V)`, w - 24, h - 44 - (L.length + (this.nova ? 1 : 0)) * 36, 16, "#ffcf9f", "right");
  }
  abstract update(dt: number): void; abstract draw(g: CanvasRenderingContext2D, w: number, h: number): void;
  cheat() { const f = this.foes.find(f => !f.dead); if (f) { f.shield = false; this.kill(f); } }
  dispose() { this.c.audio.engine(0); this.c.engine.speed = 0; disposeScene(this.scene); }
}
