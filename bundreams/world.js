/* ===== World: renderer, terrain, props, puzzles ===== */
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rand = (a, b) => a + Math.random() * (b - a);
let _seed = 20261218; const srnd = () => { _seed = (_seed * 16807) % 2147483647; return (_seed - 1) / 2147483646; };
const sr = (a, b) => a + srnd() * (b - a);

const WORLD = 72, WATER_Y = -0.25, GRAV = 26;
const SPAWN = { x: 0, z: 7 };
const POND = { x: 28, z: -20, r: 11 };
const MUSH = { x: -28, z: -22 };
const GARDEN = { x: -26, z: 26, h: 7 };
const TOWER = { x: 34, z: 28 };
const DOOR = { x: -10, z: -46 };

function flatMask(x, z) {
  let m = 0;
  for (const [cx, cz, r0, r1] of [[SPAWN.x, SPAWN.z, 9, 16], [MUSH.x, MUSH.z, 9, 16], [GARDEN.x, GARDEN.z + 3, 12, 20], [TOWER.x, TOWER.z, 14, 22]])
    m = Math.max(m, 1 - smooth(r0, r1, Math.hypot(x - cx, z - cz)));
  return m;
}
function groundH(x, z) {
  let h = 0.9 * Math.sin(x * 0.06 + 1) * Math.cos(z * 0.05) + 0.5 * Math.sin(x * 0.13 + z * 0.09) * Math.cos(z * 0.11) + 0.22 * Math.sin(x * 0.31) * Math.sin(z * 0.27);
  h *= 1 - flatMask(x, z);
  const dp = Math.hypot(x - POND.x, z - POND.z);
  h = lerp(h, 0, 1 - smooth(POND.r + 4, POND.r + 9, dp));
  h -= 1.7 * (1 - smooth(POND.r - 3, POND.r, dp));
  h += 16 * smooth(WORLD - 6, WORLD + 25, Math.max(Math.abs(x), Math.abs(z)));
  return h;
}
function freeSpot(x, z, pad = 0) {
  if (Math.hypot(x - SPAWN.x, z - SPAWN.z) < 9 + pad) return false;
  if (Math.hypot(x - POND.x, z - POND.z) < POND.r + 6 + pad) return false;
  if (Math.hypot(x - MUSH.x, z - MUSH.z) < 11 + pad) return false;
  if (Math.abs(x - GARDEN.x) < GARDEN.h + 4 + pad && Math.abs(z - GARDEN.z) < GARDEN.h + 9 + pad) return false;
  if (Math.hypot(x - TOWER.x, z - TOWER.z) < 18 + pad) return false;
  if (Math.hypot(x - DOOR.x, z - DOOR.z) < 6 + pad) return false;
  return true;
}

/* ---------- renderer / scene ---------- */
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(innerWidth, innerHeight);
const scene = new THREE.Scene();
const DAY = { top: new THREE.Color(0xb9a3f0), mid: new THREE.Color(0xf7b8d8), bot: new THREE.Color(0xfde6d6), fog: new THREE.Color(0xf6d3e6), hemiS: new THREE.Color(0xfff0f8), hemiG: new THREE.Color(0xc9b4f0), sun: new THREE.Color(0xffe2c4) };
const NIGHT = { top: new THREE.Color(0x1b1648), mid: new THREE.Color(0x5a3a8c), bot: new THREE.Color(0xb47ac2), fog: new THREE.Color(0x9a6cb4), hemiS: new THREE.Color(0xc4b4ff), hemiG: new THREE.Color(0x6a4aa0), sun: new THREE.Color(0xb8a8ff) };
scene.fog = new THREE.Fog(DAY.fog.clone(), 18, 118);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 900);
const hemi = new THREE.HemisphereLight(0xfff0f8, 0xc9b4f0, 0.62); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe2c4, 0.5); sun.position.set(-30, 50, 20); scene.add(sun);

/* sky dome + moon + ringed planet */
const skyGroup = new THREE.Group(); scene.add(skyGroup);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: DAY.top.clone() }, mid: { value: DAY.mid.clone() }, bot: { value: DAY.bot.clone() }, night: { value: 0 }, time: { value: 0 } },
  vertexShader: 'varying vec3 vP; void main(){ vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform vec3 top,mid,bot; uniform float night,time; varying vec3 vP;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  void main(){ float y=vP.y;
    vec3 c=mix(bot,mix(mid,top,smoothstep(0.08,0.85,y)),smoothstep(-0.02,0.22,y));
    vec2 uv=vec2(atan(vP.z,vP.x)*55.0,y*110.0); vec2 g=floor(uv); float r=h(g);
    float tw=0.6+0.4*sin(time*2.0+r*40.0);
    float s=step(0.988,r)*smoothstep(0.12,0.4,y)*tw;
    c+=vec3(1.0,0.95,1.0)*s*(0.2+0.8*night);
    gl_FragColor=vec4(c,1.0);}`
});
skyGroup.add(new THREE.Mesh(new THREE.SphereGeometry(520, 32, 16), skyMat));

function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); return t; }
const TEX = {
  glow: canvasTex(128, 128, (g, w) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }),
  moon: canvasTex(256, 256, (g) => { const r = g.createRadialGradient(128, 128, 20, 128, 128, 128); r.addColorStop(0, 'rgba(255,250,240,1)'); r.addColorStop(0.46, 'rgba(255,244,232,1)'); r.addColorStop(0.5, 'rgba(255,230,240,.5)'); r.addColorStop(1, 'rgba(255,220,240,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgba(240,215,225,.35)'; [[100, 100, 22], [150, 140, 15], [120, 160, 10], [160, 95, 9]].forEach(([x, y, rr]) => { g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill(); }); }),
  heart: canvasTex(64, 64, (g) => { g.fillStyle = '#ff7fae'; g.beginPath(); g.moveTo(32, 54); g.bezierCurveTo(4, 34, 8, 8, 32, 20); g.bezierCurveTo(56, 8, 60, 34, 32, 54); g.fill(); g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.arc(20, 22, 5, 0, 7); g.fill(); }),
  spark: canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.2, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); g.fillStyle = '#fff'; g.fillRect(30, 4, 4, 56); g.fillRect(4, 30, 56, 4); }),
  dust: canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 30); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }),
  zzz: canvasTex(128, 64, (g) => { g.font = 'bold 44px sans-serif'; g.fillStyle = '#fff'; g.strokeStyle = '#a78bd6'; g.lineWidth = 6; g.strokeText('z z Z', 8, 48); g.fillText('z z Z', 8, 48); }),
  bang: canvasTex(64, 64, (g) => { g.font = 'bold 56px sans-serif'; g.fillStyle = '#ff5c8a'; g.strokeStyle = '#fff'; g.lineWidth = 7; g.strokeText('!', 24, 54); g.fillText('!', 24, 54); }),
  dig: canvasTex(256, 64, (g) => { g.font = 'bold 34px sans-serif'; g.fillStyle = '#fff'; g.strokeStyle = '#9a6a3a'; g.lineWidth = 6; g.textAlign = 'center'; g.strokeText('dig here ♡', 128, 44); g.fillText('dig here ♡', 128, 44); }),
  blanket: canvasTex(128, 128, (g) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#ffd1e3' : '#fff7fb'; g.fillRect(i * 16, j * 16, 16, 16); } })
};
function sprite(tex, scale, opts = {}) {
  const m = new THREE.Sprite(new THREE.SpriteMaterial(Object.assign({ map: tex, transparent: true, depthWrite: false }, opts)));
  m.scale.set(scale, scale, 1); return m;
}
{
  const moon = sprite(TEX.moon, 150, { fog: false }); moon.position.set(-170, 190, -330); skyGroup.add(moon);
  const halo = sprite(TEX.glow, 420, { fog: false, color: 0xffd0ec, blending: THREE.AdditiveBlending, opacity: 0.55 }); halo.position.copy(moon.position); skyGroup.add(halo);
  const pl = new THREE.Mesh(new THREE.SphereGeometry(30, 24, 16), new THREE.MeshBasicMaterial({ color: 0xcfe8ff, fog: false }));
  pl.position.set(300, 70, -300); skyGroup.add(pl);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(52, 3.2, 6, 60), new THREE.MeshBasicMaterial({ color: 0xffcbe6, fog: false }));
  ring.position.copy(pl.position); ring.rotation.set(1.25, 0.2, 0.25); ring.scale.z = 0.25; skyGroup.add(ring);
}

/* ---------- materials & helpers ---------- */
const matCache = {};
function M(color, o = {}) { const k = color + JSON.stringify(o); return matCache[k] || (matCache[k] = new THREE.MeshLambertMaterial(Object.assign({ color }, o))); }
const G = { sph: new THREE.SphereGeometry(1, 16, 12), sphLo: new THREE.SphereGeometry(1, 10, 8), cyl: new THREE.CylinderGeometry(1, 1, 1, 18), box: new THREE.BoxGeometry(1, 1, 1), cone: new THREE.ConeGeometry(1, 1, 10), tor: new THREE.TorusGeometry(1, 0.25, 8, 24) };
function S(geo, mat, sx, sy, sz, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); return m; }

/* ---------- colliders ---------- */
const colliders = [];
function addCyl(x, z, r, top, bottom, o = {}) { const c = Object.assign({ type: 'cyl', x, z, r, top, bottom, off: false, dx: 0, dz: 0 }, o); colliders.push(c); return c; }
function addBox(x, z, hw, hd, top, bottom, o = {}) { const c = Object.assign({ type: 'box', x, z, hw, hd, top, bottom, off: false, dx: 0, dz: 0 }, o); colliders.push(c); return c; }
function overlaps(c, x, z, r) { return c.type === 'box' ? (Math.abs(x - c.x) < c.hw + r && Math.abs(z - c.z) < c.hd + r) : (Math.hypot(x - c.x, z - c.z) < c.r + r); }

/* ---------- terrain ---------- */
{
  const TS = 300, SEG = 200;
  const g = new THREE.PlaneGeometry(TS, TS, SEG, SEG); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, cols = new Float32Array(p.count * 3);
  const cA = new THREE.Color(0x93d8a6), cB = new THREE.Color(0xc4eaa8), cC = new THREE.Color(0xf6cfe8), cD = new THREE.Color(0xd2c0f2), cE = new THREE.Color(0xe8c8a4), cW = new THREE.Color(0x3f86d8), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), h = groundH(x, z); p.setY(i, h);
    const n = Math.sin(x * 0.11) * Math.cos(z * 0.13) + Math.sin(x * 0.23 + z * 0.17) * 0.5;
    t.copy(cA).lerp(cB, clamp(n * 0.5 + 0.5, 0, 1));
    t.lerp(cC, smooth(0.5, 0.9, Math.sin(x * 0.07 + 2) * Math.sin(z * 0.08 - 1)) * 0.75);
    t.lerp(cE, (1 - smooth(3, 6.5, Math.hypot(x - SPAWN.x, z - SPAWN.z))) * 0.3);
    t.lerp(cD, smooth(2, 10, h));
    t.lerp(cW, smooth(-0.1, -0.7, h) * 1.0);
    cols[i * 3] = t.r; cols[i * 3 + 1] = t.g; cols[i * 3 + 2] = t.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })));
}
/* water */
const waterMat = new THREE.MeshPhongMaterial({ color: 0x3fb8ff, transparent: true, opacity: 0.9, emissive: 0x1a6fa8, specular: 0xffffff, shininess: 90 });
const water = new THREE.Mesh(new THREE.CircleGeometry(POND.r + 3, 48), waterMat);
water.rotation.x = -Math.PI / 2; water.position.set(POND.x, WATER_Y, POND.z); scene.add(water);
const foam = new THREE.Mesh(new THREE.RingGeometry(POND.r - 1.2, POND.r - 0.4, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
foam.rotation.x = -Math.PI / 2; foam.position.set(POND.x, WATER_Y + 0.03, POND.z); scene.add(foam);
const shimmer = sprite(TEX.glow, 22, { color: 0x9fe8ff, blending: THREE.AdditiveBlending, opacity: 0.35 }); shimmer.position.set(POND.x, 1.2, POND.z); scene.add(shimmer);

/* ---------- decoration: trees, grass, flowers, mushrooms ---------- */
const BLOSSOM = [0xffc2dd, 0xffd6e8, 0xf6b4d4, 0xd9c2ff, 0xbdf0d4, 0xffe0f0];
function makeTree(x, z, s = 1) {
  const y = groundH(x, z), g = new THREE.Group(); g.position.set(x, y, z);
  g.add(S(G.cyl, M(0xb98f84), 0.3 * s, 3.4 * s, 0.3 * s, 0, 1.6 * s, 0));
  const c = BLOSSOM[Math.floor(srnd() * BLOSSOM.length)], c2 = BLOSSOM[Math.floor(srnd() * BLOSSOM.length)];
  g.add(S(G.sph, M(c), 2.0 * s, 1.7 * s, 2.0 * s, 0, 3.9 * s, 0));
  g.add(S(G.sph, M(c2), 1.4 * s, 1.2 * s, 1.4 * s, 1.1 * s, 3.2 * s, 0.4 * s));
  g.add(S(G.sph, M(c), 1.3 * s, 1.1 * s, 1.3 * s, -1.0 * s, 3.3 * s, -0.5 * s));
  g.rotation.y = srnd() * 6; scene.add(g);
  addCyl(x, z, 0.55 * s, 40, -9, { solid: true });
}
for (let i = 0, n = 0; i < 400 && n < 46; i++) { const x = sr(-66, 66), z = sr(-66, 66); if (!freeSpot(x, z, 2)) continue; makeTree(x, z, sr(0.9, 1.5)); n++; }
for (let i = 0, n = 0; i < 600 && n < 70; i++) { const a = srnd() * 4, side = Math.floor(a); const o = sr(60, 71), u = sr(-72, 72); let x, z; if (side === 0) { x = u; z = -o; } else if (side === 1) { x = u; z = o; } else if (side === 2) { x = -o; z = u; } else { x = o; z = u; } if (!freeSpot(x, z, 1)) continue; makeTree(x, z, sr(1.3, 2.1)); n++; }

{ /* grass tufts */
  const N = 2600, im = new THREE.InstancedMesh(new THREE.ConeGeometry(0.12, 0.5, 4), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x2a4a34 }), N);
  const d = new THREE.Object3D(), col = new THREE.Color(); let k = 0;
  for (let i = 0; i < 6000 && k < N; i++) {
    const x = sr(-75, 75), z = sr(-75, 75), y = groundH(x, z); if (y < -0.05) continue;
    d.position.set(x, y + 0.28, z); d.rotation.set(sr(-0.2, 0.2), srnd() * 6, sr(-0.2, 0.2)); const s = sr(0.7, 1.5); d.scale.set(s, s * sr(0.8, 1.4), s); d.updateMatrix(); im.setMatrixAt(k, d.matrix);
    col.setHSL(sr(0.27, 0.4), 0.55, sr(0.78, 0.88)); im.setColorAt(k, col); k++;
  }
  im.count = k; scene.add(im);
}
{ /* flowers */
  const N = 800, stem = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 4), M(0x8fd4a0), N);
  const head = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.17, 0), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x331122 }), N);
  const d = new THREE.Object3D(), col = new THREE.Color(); let k = 0;
  const pal = [0xffffff, 0xffd1e8, 0xffb3d6, 0xfff3a8, 0xd9c2ff, 0xc2e6ff];
  for (let i = 0; i < 4000 && k < N; i++) {
    let x = sr(-72, 72), z = sr(-72, 72);
    if (k < 160) { x = sr(GARDEN.x - 6, GARDEN.x + 6); z = sr(GARDEN.z - 6, GARDEN.z + 6); }
    const y = groundH(x, z); if (y < -0.05) continue;
    d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); d.position.set(x, y + 0.25, z); d.updateMatrix(); stem.setMatrixAt(k, d.matrix);
    d.position.set(x, y + 0.52, z); d.updateMatrix(); head.setMatrixAt(k, d.matrix);
    col.set(pal[Math.floor(srnd() * pal.length)]); head.setColorAt(k, col); k++;
  }
  stem.count = head.count = k; scene.add(stem, head);
}
function makeMushroom(x, z, s, capCol) {
  const y = groundH(x, z), g = new THREE.Group(); g.position.set(x, y, z);
  g.add(S(G.cyl, M(0xfff0e6), 0.18 * s, 0.7 * s, 0.18 * s, 0, 0.35 * s, 0));
  const cap = S(G.sph, M(capCol), 0.6 * s, 0.4 * s, 0.6 * s, 0, 0.7 * s, 0); g.add(cap);
  for (let i = 0; i < 5; i++) { const a = i * 1.3; g.add(S(G.sphLo, M(0xffffff), 0.09 * s, 0.05 * s, 0.09 * s, Math.cos(a) * 0.3 * s, (0.88 + (i % 2) * 0.04) * s, Math.sin(a) * 0.3 * s)); }
  scene.add(g);
}
for (let i = 0, n = 0; i < 300 && n < 34; i++) { const x = sr(-68, 68), z = sr(-68, 68); if (!freeSpot(x, z, 0) || groundH(x, z) < 0) continue; makeMushroom(x, z, sr(0.8, 1.9), [0xff9ec4, 0xc9a8ff, 0xffd08a, 0xa8e6d0][Math.floor(srnd() * 4)]); n++; }

/* ---------- puzzle A: mushroom staircase ---------- */
const mushTops = [];
{
  const caps = [0xff9ec4, 0xc9a8ff, 0xffd08a, 0xa8e6d0, 0xff8fb8];
  for (let i = 0; i < 5; i++) {
    const a = i * 1.15 + 0.4, R = 5.0, top = 0.8 * (i + 1), rad = i === 4 ? 2.5 : 1.95;
    const x = MUSH.x + Math.cos(a) * R, z = MUSH.z + Math.sin(a) * R, g = new THREE.Group(); g.position.set(x, 0, z);
    g.add(S(G.cyl, M(0xfff0e6), 0.55, top - 0.3, 0.55, 0, (top - 0.3) / 2, 0));
    g.add(S(G.sph, M(caps[i]), rad, 0.5, rad, 0, top - 0.5, 0)); // dome top sits at top
    for (let k = 0; k < 6; k++) { const b = k * 1.05 + i; g.add(S(G.sphLo, M(0xffffff), 0.26, 0.1, 0.26, Math.cos(b) * rad * 0.6, top - 0.1, Math.sin(b) * rad * 0.6)); }
    scene.add(g);
    addCyl(x, z, 0.5, top, -9, { solid: true });
    addCyl(x, z, rad * 0.92, top, top - 0.6, { safe: true });
    mushTops.push({ x, z, top });
  }
}

/* ---------- puzzle B: pond, lily pads, island, button flower ---------- */
const PADS = [], PAD_POS = [[POND.x - 10.2, POND.z], [POND.x - 7.4, POND.z + 1.0], [POND.x - 5.2, POND.z - 0.2]];
const island = new THREE.Group(); island.position.set(POND.x, 0, POND.z);
island.add(S(G.cyl, M(0xc9b0a0), 3.3, 2.4, 3.3, 0, -0.7, 0), S(G.cyl, M(0xc2f0c8), 3.2, 0.3, 3.2, 0, 0.35, 0));
island.add(S(G.sph, M(0xffd6e8), 1.1, 0.9, 1.1, 1.6, 1.4, 1.0), S(G.cyl, M(0xb98f84), 0.14, 1.2, 0.14, 1.6, 0.7, 1.0));
scene.add(island);
addCyl(POND.x, POND.z, 3.25, 0.5, -9, { safe: true });
PAD_POS.forEach(([x, z]) => {
  const m = new THREE.Group(); m.position.set(x, 0.1, z);
  m.add(S(G.cyl, M(0x9fe6a8), 1.5, 0.12, 1.5, 0, -0.06, 0));
  m.add(S(G.sph, M(0xffb3d6), 0.28, 0.18, 0.28, 0.3, 0.08, 0.2));
  m.scale.setScalar(0.001); scene.add(m);
  PADS.push({ m, c: addCyl(x, z, 1.5, 0.1, -3, { off: true }), s: 0 });
});
const BTN = { x: POND.x - 15.5, z: POND.z + 2.5 };
const btnFlower = new THREE.Group(); btnFlower.position.set(BTN.x, groundH(BTN.x, BTN.z), BTN.z);
for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; btnFlower.add(S(G.sph, M(0xff8fc0), 0.5, 0.14, 0.28, Math.cos(a) * 0.85, 0.15, Math.sin(a) * 0.85)); btnFlower.children[i].rotation.y = -a; }
const btnCore = S(G.sph, new THREE.MeshLambertMaterial({ color: 0xfff3a8, emissive: 0xffc860 }), 0.55, 0.22, 0.55, 0, 0.25, 0); btnFlower.add(btnCore);
const btnGlow = sprite(TEX.glow, 4, { color: 0xffe08a, blending: THREE.AdditiveBlending, opacity: 0.7 }); btnGlow.position.y = 0.6; btnFlower.add(btnGlow);
scene.add(btnFlower);

/* ---------- puzzle C: hedge garden with tunnel ---------- */
const TUNNELS = [
  { x: GARDEN.x, z: GARDEN.z + GARDEN.h + 3.6, to: 1 },
  { x: GARDEN.x, z: GARDEN.z + GARDEN.h - 3.6, to: 0 }
];
{
  const h = GARDEN.h, T = 0.7, top = 4.8, hedge = M(0x8fd9a8);
  [[0, -h, h + T, T], [0, h, h + T, T], [-h, 0, T, h - T], [h, 0, T, h - T]].forEach(([ox, oz, hw, hd]) => {
    const x = GARDEN.x + ox, z = GARDEN.z + oz, y0 = groundH(x, z);
    const m = S(G.box, hedge, hw * 2, top + 1, hd * 2, x, y0 + (top - 1) / 2, z); scene.add(m);
    const topM = S(G.box, M(0xa6e8bb), hw * 2 + 0.2, 0.5, hd * 2 + 0.2, x, y0 + top, z); scene.add(topM);
    addBox(x, z, hw, hd, top, -9, { solid: true });
    const n = Math.floor((hw + hd) * 1.6);
    for (let i = 0; i < n; i++) { const px = x + sr(-hw, hw), pz = z + (srnd() < 0.5 ? -hd : hd) * 1.02, py = y0 + sr(0.6, top - 0.4); scene.add(S(G.sphLo, M([0xff9ec4, 0xffffff, 0xffd1e8][i % 3]), 0.2, 0.2, 0.2, px, py, pz)); }
  });
  TUNNELS.forEach(t => {
    const y = groundH(t.x, t.z), g = new THREE.Group(); g.position.set(t.x, y + 0.04, t.z);
    g.add(S(G.cyl, M(0x8a6a50), 1.2, 0.06, 1.2, 0, 0, 0), S(G.cyl, M(0x4b3428), 0.85, 0.07, 0.85, 0, 0.02, 0));
    const sp = sprite(TEX.dig, 3, {}); sp.scale.set(3.2, 0.8, 1); sp.position.y = 1.7; g.add(sp);
    scene.add(g);
  });
}

/* ---------- puzzle D: floating tiles + movers to a cloud ledge ---------- */
const MOVERS = [];
function tile(x, z, hw, hd, top, col, o = {}) {
  const g = new THREE.Group(); g.position.set(x, top, z);
  g.add(S(G.box, M(col), hw * 2, 0.7, hd * 2, 0, -0.35, 0), S(G.box, M(0xffffff), hw * 2 + 0.15, 0.12, hd * 2 + 0.15, 0, 0.0, 0));
  g.add(S(G.cone, M(0xe9d6ff), hw * 0.9, 1.2, hw * 0.9, 0, -1.3, 0)); g.children[2].rotation.x = Math.PI;
  scene.add(g);
  const c = addBox(x, z, hw, hd, top, top - 0.7, o); return { g, c };
}
const TOWER_STAR_TOP = 7.3;
{
  tile(27, 28, 2.2, 2.2, 1.0, 0xffd1e8, { safe: true });
  [[32.2, 28.5, 3.2, 8, 0, 2.0, 0xc9e8ff, 2.0], [41.2, 27, 3.5, 9, 1.5, 4.0, 0xffe3a8, 2.0]].forEach(([x, z, amp, per, ph, top, col, hw]) => {
    const t = tile(x, z, hw, hw, top, col); MOVERS.push({ g: t.g, c: t.c, bx: x, bz: z, amp, per, ph, top });
  });
  tile(36, 28, 2.2, 2.2, 3.0, 0xd9c8ff, { safe: true });
  // cloud ledge
  const cl = new THREE.Group(); cl.position.set(46, TOWER_STAR_TOP, 27);
  [[0, -0.5, 0, 2.5], [1.6, -0.6, 0.8, 1.5], [-1.7, -0.6, -0.5, 1.6], [0.4, -0.6, -1.6, 1.4], [-0.3, -0.5, 1.7, 1.5]].forEach(([x, y, z, r]) => cl.add(S(G.sph, M(0xffffff, { emissive: 0x442244 }), r, r * 0.45, r, x, y, z)));
  scene.add(cl); addCyl(46, 27, 2.6, TOWER_STAR_TOP, TOWER_STAR_TOP - 0.7, { safe: true });
}

/* ---------- props: lamps, benches, blanket, door, wheel, islands, bubbles ---------- */
[[6, -6], [-12, 11], [14, 17], [-22, -4], [2, -30], [42, 2], [-44, 8], [10, 44], [-46, -36], [48, -42], [-8, 36], [58, 18]].forEach(([x, z]) => {
  const y = groundH(x, z), g = new THREE.Group(); g.position.set(x, y, z);
  g.add(S(G.cyl, M(0xf5ecff), 0.09, 3.2, 0.09, 0, 1.6, 0), S(G.cyl, M(0xf5ecff), 0.25, 0.3, 0.25, 0, 0.15, 0));
  g.add(S(G.sph, new THREE.MeshBasicMaterial({ color: 0xfff0b0 }), 0.34, 0.34, 0.34, 0, 3.3, 0));
  const gl = sprite(TEX.glow, 5, { color: 0xffe0a0, blending: THREE.AdditiveBlending, opacity: 0.8 }); gl.position.y = 3.3; g.add(gl);
  scene.add(g); addCyl(x, z, 0.25, 4, -9, { solid: true });
});
[[5, 10, 0.3], [-6, 12, -0.4], [12, 4, 1.3]].forEach(([x, z, r]) => {
  const g = new THREE.Group(); g.position.set(x, groundH(x, z), z); g.rotation.y = r;
  g.add(S(G.box, M(0xffe3ee), 2.2, 0.14, 0.7, 0, 0.55, 0), S(G.box, M(0xffe3ee), 2.2, 0.8, 0.12, 0, 0.95, -0.32));
  [-0.9, 0.9].forEach(o => g.add(S(G.box, M(0xd9c2ff), 0.12, 0.55, 0.5, o, 0.27, 0)));
  scene.add(g);
});
{ const b = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), new THREE.MeshLambertMaterial({ map: TEX.blanket })); b.rotation.x = -Math.PI / 2; b.rotation.z = 0.3; b.position.set(-3.5, groundH(-3.5, 4.5) + 0.05, 4.5); scene.add(b); }
/* door to nowhere */
const doorGlow = sprite(TEX.glow, 7, { color: 0xffd6f0, blending: THREE.AdditiveBlending, opacity: 0.55 });
{
  const g = new THREE.Group(); const y = groundH(DOOR.x, DOOR.z); g.position.set(DOOR.x, y, DOOR.z);
  g.add(S(G.box, M(0xfff0e8), 0.35, 5, 0.5, -1.4, 2.5, 0), S(G.box, M(0xfff0e8), 0.35, 5, 0.5, 1.4, 2.5, 0), S(G.box, M(0xfff0e8), 3.15, 0.4, 0.5, 0, 5, 0));
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.45, 4.8), new THREE.MeshBasicMaterial({ color: 0xffe6f6, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })); pane.position.set(0, 2.4, 0); g.add(pane);
  doorGlow.position.set(0, 2.6, 0.2); g.add(doorGlow); g.userData.pane = pane; scene.add(g); window.__doorPane = pane;
  addBox(DOOR.x - 1.4, DOOR.z, 0.35, 0.5, 5, -9, { solid: true }); addBox(DOOR.x + 1.4, DOOR.z, 0.35, 0.5, 5, -9, { solid: true });
}
/* ferris wheel + floating islands (far backdrop) */
const wheel = new THREE.Group(); wheel.position.set(112, 26, -46); wheel.rotation.y = -1.2;
{
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(22, 0.6, 6, 40), M(0xffe3ee)), new THREE.Mesh(new THREE.TorusGeometry(12, 0.4, 6, 30), M(0xe9d6ff)));
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; wheel.add(S(G.box, M(0xf5ecff), 0.3, 22, 0.3, 0, 0, 0)); wheel.children[wheel.children.length - 1].rotation.z = a; const c = S(G.box, M([0xff9ec4, 0xc9a8ff, 0xffd08a, 0xa8e6d0][i % 4]), 2.4, 2, 2, Math.cos(a) * 22, Math.sin(a) * 22, 0); c.userData.gondola = true; wheel.add(c); }
  scene.add(wheel);
  const leg = S(G.box, M(0xf5ecff), 1, 30, 1, 112, 10, -46); leg.rotation.z = 0.25; scene.add(leg);
}
const floaters = [];
[[-90, 32, 50, 9], [80, 40, 70, 11], [-100, 26, -70, 8], [20, 46, -110, 12], [-40, 38, 105, 10]].forEach(([x, y, z, r], i) => {
  const g = new THREE.Group(); g.position.set(x, y, z);
  const cone = S(G.cone, M(0xd9c8ff), r, r * 1.1, r, 0, -r * 0.55, 0); cone.rotation.x = Math.PI; g.add(cone, S(G.cyl, M(0xbdf0d4), r, 0.8, r, 0, 0.1, 0));
  g.add(S(G.cyl, M(0xb98f84), 0.4, 3, 0.4, 0, 1.9, 0), S(G.sph, M(0xffc2dd), 2.6, 2, 2.6, 0, 4.2, 0));
  scene.add(g); floaters.push({ g, y, ph: i * 1.7 });
});
const bubbles = [];
{ const bg = new THREE.SphereGeometry(1, 14, 10), bm = new THREE.MeshPhongMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, specular: 0xffffff, shininess: 120, emissive: 0x442255, depthWrite: false });
  for (let i = 0; i < 38; i++) { const m = new THREE.Mesh(bg, bm); const s = sr(0.4, 1.6); m.scale.setScalar(s); m.position.set(sr(-70, 70), sr(2.5, 14), sr(-70, 70)); scene.add(m); bubbles.push({ m, y: m.position.y, ph: srnd() * 6, sp: sr(0.2, 0.6) }); } }
/* fireflies / pollen */
const FLY_N = 240, flyPos = new Float32Array(FLY_N * 3), flyPh = [];
for (let i = 0; i < FLY_N; i++) { flyPos[i * 3] = sr(-70, 70); flyPos[i * 3 + 1] = sr(0.5, 7); flyPos[i * 3 + 2] = sr(-70, 70); flyPh.push(srnd() * 6); }
const flyGeo = new THREE.BufferGeometry(); flyGeo.setAttribute('position', new THREE.BufferAttribute(flyPos, 3));
const flyMat = new THREE.PointsMaterial({ map: TEX.spark, size: 0.55, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xfff0b8, opacity: 0.8 });
const flies = new THREE.Points(flyGeo, flyMat); flies.frustumCulled = false; scene.add(flies);

/* ---------- stars (goals) ---------- */
const STARS = [];
{
  const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? 0.32 : 0.72, x = Math.cos(a) * r, y = Math.sin(a) * r; i ? sh.lineTo(x, y) : sh.moveTo(x, y); } sh.closePath();
  const sg = new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2 }); sg.center();
  const sm = new THREE.MeshLambertMaterial({ color: 0xffe066, emissive: 0xffb830 });
  [[MUSH.x + Math.cos(4 * 1.15 + 0.4) * 5.0, 4.0 + 1.0, MUSH.z + Math.sin(4 * 1.15 + 0.4) * 5.0, 'Mushroom Hill'],
   [POND.x, 0.5 + 1.0, POND.z, 'Pond Island'],
   [GARDEN.x, groundH(GARDEN.x, GARDEN.z) + 1.0, GARDEN.z, 'Secret Garden'],
   [46, TOWER_STAR_TOP + 1.0, 27, 'Cloud Ledge']].forEach(([x, y, z, name]) => {
    const g = new THREE.Group(); g.position.set(x, y, z);
    const m = new THREE.Mesh(sg, sm); g.add(m);
    const h = sprite(TEX.glow, 4.2, { color: 0xffe08a, blending: THREE.AdditiveBlending, opacity: 0.85 }); g.add(h);
    scene.add(g); STARS.push({ g, m, x, y, z, got: false, name, base: y });
  });
}

/* ---------- carrots ---------- */
const CARROTS = [];
const carrotGeo = new THREE.ConeGeometry(0.17, 0.62, 8), leafGeo = new THREE.ConeGeometry(0.06, 0.32, 5);
function makeCarrot(x, z, y, temp = false) {
  const g = new THREE.Group(); const gy = (y !== undefined ? y : groundH(x, z));
  const body = new THREE.Mesh(carrotGeo, M(0xff9a3c, { emissive: 0x552200 })); body.rotation.z = Math.PI; body.position.y = 0.0; g.add(body);
  [-0.07, 0, 0.07].forEach((o, i) => { const l = new THREE.Mesh(leafGeo, M(0x7ee08a)); l.position.set(o, 0.42, 0); l.rotation.z = -o * 4; l.rotation.x = i * 0.2; g.add(l); });
  const gl = sprite(TEX.glow, 1.7, { color: 0xffc080, blending: THREE.AdditiveBlending, opacity: 0.55 }); g.add(gl);
  g.rotation.z = 0.3; g.position.set(x, gy + 0.85, z); scene.add(g);
  const c = { g, x, z, gy, active: true, t: 0, temp, ph: Math.random() * 6 }; CARROTS.push(c); return c;
}
[[-3.5, 4.8], [-2.4, 3.9], [-4.4, 3.8], [5, 14], [-8, 17]].forEach(([x, z]) => makeCarrot(x, z));
[[GARDEN.x - 3, GARDEN.z - 3], [GARDEN.x + 3, GARDEN.z + 2], [GARDEN.x + 2, GARDEN.z - 4]].forEach(([x, z]) => makeCarrot(x, z));
[[22, 31], [21, 26], [24, 24]].forEach(([x, z]) => makeCarrot(x, z));
makeCarrot(mushTops[1].x, mushTops[1].z, mushTops[1].top); makeCarrot(mushTops[3].x, mushTops[3].z, mushTops[3].top);
makeCarrot(POND.x - 14, POND.z - 7); makeCarrot(POND.x + 13, POND.z + 4);
for (let i = 0, n = 0; i < 600 && n < 16; i++) { const x = sr(-64, 64), z = sr(-64, 64); if (!freeSpot(x, z, 1) || groundH(x, z) < 0) continue; makeCarrot(x, z); n++; }
/* buried treasure sparkles */
const BURIED = [];
for (let i = 0, n = 0; i < 600 && n < 9; i++) {
  const x = sr(-62, 62), z = sr(-62, 62); if (!freeSpot(x, z, 1) || groundH(x, z) < 0) continue;
  const s = sprite(TEX.spark, 1.2, { color: 0xffe8a0, blending: THREE.AdditiveBlending, opacity: 0.8 }); s.position.set(x, groundH(x, z) + 0.35, z); scene.add(s);
  BURIED.push({ x, z, s, found: false, ph: srnd() * 6 }); n++;
}
