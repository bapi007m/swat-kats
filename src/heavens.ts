import * as THREE from "three";

/** Everything too big to shoot: the star dome, the sun, Earth, its Moon and the planets. Distances are squeezed so you can visit them. */
export interface Body { name: string; at: THREE.Vector3; r: number; color: string; line: string; mesh: THREE.Mesh }
export const EARTH = 4000, SUN = new THREE.Vector3(-0.853, 0.174, 0.492).normalize();
/** Unit vector for a place on Earth. */
export const place = (lon: number, lat: number) => { const a = lon * Math.PI / 180, b = lat * Math.PI / 180; return new THREE.Vector3(Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a)); };
export const MERIDIAN = place(-9, 38);

const NOISE = `
float h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); i+=200.; return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fb(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n3(p); p=p.yzx*2.03+1.7; a*=.5; } return s; }`;
const VERT = "varying vec3 vL,vW; void main(){ vL=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }";

// ---------------------------------------------------------------- the map: coastlines as rough [longitude, latitude] outlines
const LAND = [
  [-168,66,-156,71,-130,70,-110,68,-95,69,-82,68,-82,62,-94,61,-93,58,-85,55,-80,52,-79,55,-78,62,-70,61,-65,59,-60,55,-56,52,-60,50,-66,50,-64,46,-60,46,-66,44,-70,42,-74,40,-76,36,-81,31,-80,26,-82,28,-84,30,-90,29,-97,27,-97,22,-94,18,-90,21,-87,21,-88,16,-83,15,-83,10,-79,9,-82,8,-87,12,-94,16,-102,18,-106,22,-112,29,-114,31,-110,23,-115,30,-118,34,-124,40,-124,48,-130,54,-140,60,-150,60,-158,56,-164,55,-158,59,-165,62],
  [-73,78,-60,82,-30,83,-18,78,-22,70,-40,65,-44,60,-52,65,-54,70,-60,76], [-120,72,-105,77,-85,82,-65,82,-80,73,-90,70], [-88,73,-75,73,-62,66,-66,63,-75,66],
  [-79,9,-72,12,-62,10,-52,5,-50,0,-44,-3,-35,-6,-39,-14,-41,-22,-48,-26,-53,-33,-58,-35,-62,-39,-65,-43,-68,-50,-69,-54,-74,-52,-74,-44,-73,-36,-70,-20,-76,-14,-81,-5,-78,2], [-84,22,-75,20,-78,22.5],
  [-6,36,10,37,11,33,20,31,32,31,35,28,37,21,43,12,51,12,47,4,40,-4,40,-15,35,-20,32,-28,27,-34,18,-34,14,-22,12,-14,13,-6,9,0,9,4,4,6,-4,5,-9,5,-14,10,-17,15,-16,21,-10,29], [44,-25,47,-25,50,-15,44,-17],
  [-9,37,-9,43,-1,44,-4,48,2,51,8,54,9,57,11,54,20,55,24,59,30,60,22,60,24,65,20,64,17,58,13,56,6,58,5,62,14,68,25,71,40,67,45,67,55,69,70,73,80,73,100,77,112,74,130,71,150,71,170,69,180,68,180,65,170,60,163,58,157,51,155,58,142,59,136,54,141,51,133,43,128,39,129,35,126,35,125,39,118,39,122,36,121,30,115,23,108,21,109,13,105,9,101,13,103,2,99,8,97,16,92,22,87,21,80,14,77,8,73,18,70,22,62,25,56,27,50,30,52,24,59,22,53,16,44,13,39,21,35,28,35,36,27,37,24,40,22,37,19,41,13,45,18,40,16,38,10,44,3,43,0,39,-5,36],
  [-5,50,1,51,0,53,-2,56,-3,59,-6,57,-3,54,-5,52], [-10,52,-6,52,-6,55,-9,54], [-24,65,-14,65,-16,67,-22,66.5], [130,32,136,34,141,36,142,40,145,43,141,45,140,40,136,36,131,34], [80,6,82,7,80,9.5],
  [95,5,106,-6,104,-2,98,3], [105,-7,115,-8.5,112,-6.5], [109,1,117,7,118,1,115,-4,110,-3], [119,-5,121,1,125,1.5,121,-1,122,-5], [131,-1,141,-3,150,-10,143,-8,138,-8], [120,18,122,18,126,7,122,9],
  [114,-22,122,-18,130,-12,137,-12,140,-17,142,-11,146,-19,153,-26,150,-37,144,-39,138,-35,131,-32,115,-35], [145,-41,148,-41,147,-43.5], [173,-35,178,-38,174,-41,167,-46,171,-42],
  [-180,-78,-150,-76,-100,-73,-75,-72,-60,-64,-58,-68,-60,-76,-35,-78,-10,-71,50,-67,110,-66,160,-70,170,-77,180,-78,180,-90,-180,-90],
], WATER = [[28,42,31,46,38,46,41,42,35,42], [47,45,53,46,53,37,50,37,49,41], [-92,47,-85,48,-80,45,-79,43,-83,42,-87,42]];
const DRY = [[8,23,22,9], [24,24,16,9], [46,24,11,9], [55,30,12,7], [66,40,14,8], [95,41,18,7], [72,27,6,5], [133,-25,15,8], [21,-23,8,7], [-110,32,9,8], [-69,-24,3,8], [-69,-44,4,8], [46,8,5,6]]; // lon, lat, half width, half height
function map() {
  const W = 2048, H = 1024, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d")!, X = (l: number) => (l + 180) / 360 * W, Y = (l: number) => (90 - l) / 180 * H; g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
  const area = (L: number[][], col: string) => { g.fillStyle = col; for (const p of L) { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(X(p[i]!), Y(p[i + 1]!)); g.closePath(); g.fill(); } }; area(LAND, "#f00"); area(WATER, "#000");
  g.globalCompositeOperation = "lighter"; for (const [x, y, w, h] of DRY as [number, number, number, number][]) { g.save(); g.translate(X(x), Y(y)); g.scale(w * 1.5, h * 1.5); g.scale(W / 360, H / 180); const q = g.createRadialGradient(0, 0, 0.35, 0, 0, 1); q.addColorStop(0, "#0f0"); q.addColorStop(1, "#000"); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
const EARTH_F = `uniform sampler2D map; uniform vec3 sun; uniform float t; varying vec3 vL,vW; ${NOISE}
vec4 at(vec3 d){ return textureLod(map,vec2(atan(d.x,d.z)/6.2831853+.5,asin(clamp(d.y,-1.,1.))/3.14159265+.5),1.); }
void main(){
  vec3 d=normalize(vL),V=cameraPosition-vW; float dist=length(V); V/=dist; float near=1.-smoothstep(600.,5200.,dist);
  vec3 j=vec3(fb(d*13.),fb(d*13.+7.),fb(d*13.+19.))-.48; vec4 m=at(normalize(d+j*.05)); float rough=fb(d*46.),land=smoothstep(.42,.58,m.r+(rough-.48)*.55),lat=abs(d.y);
  float hill=fb(d*24.+3.),fine=mix(.5,fb(d*190.),near),dry=clamp(m.g*1.3+(hill-.5)*.5,0.,1.);
  vec3 g=mix(vec3(.035,.13,.03),vec3(.13,.2,.06),smoothstep(.12,.6,lat+(hill-.5)*.5)); g=mix(g,vec3(.58,.42,.23),dry*(1.-smoothstep(.65,.85,lat))); g=mix(g,vec3(.3,.29,.22),smoothstep(.84,.93,lat+(hill-.5)*.1)); g*=.62+hill*.55+(fine-.5)*.8; g=mix(g,vec3(.34,.29,.24),smoothstep(.62,.74,hill)*.6);
  float ice=max(smoothstep(.93,.97,lat+(rough-.5)*.09),land*smoothstep(.0,.06,.1-abs(length(d-vec3(-.17,.95,.19))-.0)-.0)); if(d.y<-.88) ice=max(ice,land); g=mix(g,vec3(.86,.9,.95)*(.85+fine*.3),ice);
  vec3 sea=mix(vec3(.004,.022,.075),vec3(.012,.1,.15),smoothstep(.12,.45,m.r+(rough-.48)*.3)); sea*=.9+fine*.25; vec3 c=mix(sea,g,max(land,ice));
  float mu=dot(d,sun),day=smoothstep(-.09,.22,mu); c*=day*(.35+1.75*max(mu,0.)); float sp=pow(max(dot(normalize(V+sun),d),0.),90.); c+=vec3(1.,.82,.55)*sp*.9*(1.-land)*(1.-ice)*day;
  vec3 q=d*3.1+vec3(t*.0014,0.,t*.0009); float w=fb(q*1.3),cl=fb(q*2.1+vec3(w*2.6,w*1.4,-w*2.2)),cf=fb(d*31.+w*5.); cl=smoothstep(.5,.74,cl+(cf-.5)*.36+(near)*(fine-.5)*.12); c*=1.-cl*.25; c=mix(c,vec3(.96,.98,1.)*(day*(.12+1.35*max(mu,0.))+.004)*mix(vec3(1.,.62,.4),vec3(1.),smoothstep(0.,.25,mu)),cl*.93);
  float town=smoothstep(.55,.72,fb(d*30.+5.))*smoothstep(.45,.8,n3(d*420.))+smoothstep(.72,.9,n3(d*210.))*.5; c+=vec3(1.5,.85,.32)*town*land*(1.-ice)*(1.-dry*.8)*(1.-smoothstep(-.14,.02,mu))*(1.-cl*.85);
  float rim=pow(1.-max(dot(d,V),0.),3.2); c+=vec3(.16,.42,1.)*(rim*1.1+.035)*smoothstep(-.22,.3,mu); c+=vec3(1.,.36,.1)*rim*.5*smoothstep(.2,.0,abs(mu)); gl_FragColor=vec4(c,1.);
}`;
const AIR_F = `uniform vec3 sun; uniform float R; varying vec3 vL,vW; void main(){ vec3 e=normalize(vW-cameraPosition); float k=max(-dot(cameraPosition,e),0.); vec3 p=cameraPosition+e*k; float b=length(p),h=clamp((b-R)/(R*.05),0.,1.),a=pow(1.-h,3.4)*smoothstep(.985,1.,b/R),mu=dot(p/b,sun); vec3 c=mix(vec3(.2,.5,1.),vec3(.5,.8,1.),pow(1.-h,8.))*smoothstep(-.25,.25,mu)+vec3(1.,.4,.12)*smoothstep(.28,.0,abs(mu+.04))*.9; gl_FragColor=vec4(c*a*1.25,1.); }`;

/** Moon, Mars, Jupiter and Saturn share one shader. */
const ROCK_F = `uniform vec3 sun; uniform float kind,t; varying vec3 vL,vW,vN; ${NOISE}
float pit(vec3 p){ vec3 i=floor(p-.5),f=p; float h=0.; for(int a=0;a<2;a++) for(int b=0;b<2;b++) for(int c=0;c<2;c++){ vec3 o=i+vec3(a,b,c),r=h33(o+300.); float R=.16+.3*r.x*r.x,l=length(f-o-.25-.5*r)/R; h+=R*(smoothstep(1.,.2,l)*-.55+exp(-pow((l-1.)*5.,2.))*.3); } return h; }
float ground(vec3 d){ return pit(d*6.)*.045+pit(d*17.+4.)*.022+pit(d*49.+9.)*.009+pit(d*131.+3.)*.0035+fb(d*30.)*.01; }
void main(){ vec3 d=normalize(vL),N=normalize(vN),c; float mu;
  if(kind<1.5){ vec3 u=normalize(cross(d,vec3(.3,.9,.2))),v=cross(d,u); float e=.0025,h=ground(d); vec3 g=((ground(d+u*e)-h)*u+(ground(d+v*e)-h)*v)/e; N=normalize(d-g*(kind<.5?1.:.7)); mu=dot(N,sun); float f=fb(d*4.); if(kind<.5) c=mix(vec3(.2,.2,.21),vec3(.52,.51,.49),smoothstep(.38,.6,f))*(.8+fb(d*30.)*.4); else { c=mix(vec3(.2,.07,.035),vec3(.62,.25,.1),smoothstep(.36,.62,f))*(.75+fb(d*22.)*.5); c=mix(c,vec3(.9),smoothstep(.93,.95,abs(d.y)+(f-.5)*.06)); } }
  else { mu=dot(N,sun); float w=fb(vec3(d.x*4.,d.y*14.,d.z*4.)+t*.01)-.5,b=d.y*(kind<2.5?17.:11.)+w*(kind<2.5?1.9:.5); if(kind<2.5){ c=mix(vec3(.74,.62,.48),vec3(.42,.24,.14),smoothstep(-.3,.7,sin(b)))+vec3(.12,.1,.08)*sin(b*2.7+w*6.); vec2 s=vec2(atan(d.x,d.z)-.6,(d.y+.36)*2.2); float r=length(s*vec2(1.,1.4)); c=mix(vec3(.7,.2,.09)*(.8+.4*sin(r*60.+w*8.)),c,smoothstep(.2,.27,r)); } else c=mix(vec3(.82,.7,.48),vec3(.6,.47,.3),.5+.5*sin(b)); }
  float day=max(mu,0.)*1.7+.012; c*=day; if(kind>.5) c+=vec3(.5,.35,.25)*pow(1.-max(dot(normalize(vN),normalize(cameraPosition-vW)),0.),4.)*max(dot(normalize(vN),sun),0.)*.6; gl_FragColor=vec4(c,1.); }`;
const DOME_F = `uniform vec3 sun; uniform float t; varying vec3 vD; ${NOISE}
vec3 stars(vec3 d,float s,float cut){ vec3 p=d*s,i=floor(p),f=fract(p)-.5; vec3 r=h33(i+400.); float on=step(cut,r.x),l=length(f-(r-.5)*.6); vec3 c=mix(vec3(1.,.72,.5),vec3(.65,.8,1.),r.y); return c*on*smoothstep(.13,0.,l)*(.5+r.z*r.z*3.); }
void main(){ vec3 d=normalize(vD),ax=normalize(vec3(.35,.8,-.48)); float b=dot(d,ax),n=fb(d*3.2+2.),m=fb(d*8.+n*2.),band=exp(-b*b*16.); vec3 c=vec3(.0015,.002,.005); c+=mix(vec3(.05,.07,.14),vec3(.2,.13,.11),n)*band*smoothstep(.32,.75,m)*.85; c*=1.-smoothstep(.02,.0,abs(b+(n-.5)*.16))*.6; float q=fb(d*2.1+11.); c+=vec3(.2,.035,.16)*smoothstep(.56,.82,q)*.55+vec3(.02,.12,.17)*smoothstep(.55,.8,fb(d*2.4+31.))*.55; c+=stars(d,70.,.93)+stars(d,150.,.95)*.7+stars(d,260.,.95-band*.1)*.45; float s=max(dot(d,sun),0.); c+=vec3(1.,.93,.8)*(smoothstep(.99955,.9998,s)*24.+pow(s,2600.)*3.+pow(s,260.)*.55+pow(s,24.)*.07); gl_FragColor=vec4(c,1.); }`;

export function makeHeavens(scene: THREE.Scene) {
  const T = { value: 0 }, sun = { value: SUN }, mesh = (r: number, seg: number, mat: THREE.Material, at: THREE.Vector3) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg / 2), mat); m.position.copy(at); scene.add(m); return m; }, bodies: Body[] = [];
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { sun, t: T }, vertexShader: "varying vec3 vD; void main(){ vD=position; gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww; }", fragmentShader: DOME_F })); dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome);
  const O = new THREE.Vector3(), earth = mesh(EARTH, 192, new THREE.ShaderMaterial({ uniforms: { map: { value: map() }, sun, t: T }, vertexShader: VERT, fragmentShader: EARTH_F }), O); bodies.push({ name: "Earth", at: O, r: EARTH, color: "#7fd0ff", line: "", mesh: earth });
  const air = mesh(EARTH * 1.05, 128, new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { sun, R: { value: EARTH } }, vertexShader: VERT, fragmentShader: AIR_F }), O); air.renderOrder = 1;
  const V2 = VERT.replace("varying vec3 vL,vW;", "varying vec3 vL,vW,vN;").replace("vL=position;", "vL=position; vN=normalize(mat3(modelMatrix)*normal);");
  for (const [name, r, x, y, z, kind, color, line] of [["The Moon", 1000, 9000, 2600, 14000, 0, "#dfe3ea", "The Moon. My gran said it was cheese. I can now report: craters."], ["Mars", 1400, -14000, -9000, -36000, 1, "#ff9a6a", "Mars. Rust all the way down. You'd feel right at home, Wrecker."], ["Jupiter", 5200, 52000, 8000, -52000, 2, "#e8c39a", "Jupiter. That red spot is a storm bigger than the whole Earth."], ["Saturn", 3800, -64000, 16000, -58000, 3, "#f0dca0", "Saturn. Look at those rings. Whoever built her had style."]] as const) { const at = new THREE.Vector3(x, y, z); bodies.push({ name, at, r, color, line, mesh: mesh(r, 96, new THREE.ShaderMaterial({ uniforms: { sun, t: T, kind: { value: kind } }, vertexShader: V2, fragmentShader: ROCK_F }), at) }); }
  const s = bodies[4]!, ring = new THREE.Mesh(new THREE.RingGeometry(s.r * 1.3, s.r * 2.35, 160, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { R: { value: s.r } }, vertexShader: VERT, fragmentShader: `uniform float R; varying vec3 vL,vW; ${NOISE} void main(){ float r=length(vL.xz)/R,a=.35+.65*n3(vec3(r*46.,1.,2.)); a*=smoothstep(1.3,1.36,r)*smoothstep(2.35,2.28,r)*(1.-smoothstep(.03,.0,abs(r-1.98))*.92); gl_FragColor=vec4(mix(vec3(.62,.5,.34),vec3(.9,.82,.66),n3(vec3(r*20.,5.,1.)))*.95,a*.85); }` })); ring.position.copy(s.at); ring.rotation.set(0.42, 0, 0.2); scene.add(ring);
  // a comet, always falling past the sun
  const comet = new THREE.Group(), tail = new THREE.Mesh(new THREE.ConeGeometry(420, 5200, 28, 1, true).translate(0, -2600, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: "varying float y; varying vec3 n,v; void main(){ y=-position.y/5200.; vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }", fragmentShader: "varying float y; varying vec3 n,v; void main(){ float f=abs(dot(normalize(n),v)); gl_FragColor=vec4(vec3(.25,.6,1.)*pow(1.-y,2.4)*f*f*.7,1.); }" })); comet.add(new THREE.Mesh(new THREE.SphereGeometry(70, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 2.2, 3) })), tail); tail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), SUN); scene.add(comet);
  return { bodies, tick(dt: number) { T.value += dt; const a = T.value * 0.006 + 0.7; comet.position.set(Math.cos(a) * 17000, 5200 + Math.sin(a * 1.4) * 2500, Math.sin(a) * 17000); for (const b of bodies.slice(3)) b.mesh.rotation.y += dt * 0.008; } };
}
