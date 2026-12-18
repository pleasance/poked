(function () {
'use strict';
const T = window.THREE;
const $ = id => document.getElementById(id);
if (!T) { $('fail').style.display = 'grid'; return; }

/* ============================ helpers ============================ */
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2, ARENA = 40;
const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const colorMul = (hex, k) => new T.Color(hex).multiplyScalar(k);
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const ease = k => 1 - (1 - k) * (1 - k);
const hex = c => '#' + new T.Color(c).getHexString();

/* ============================ renderer ============================ */
const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
document.body.insertBefore(renderer.domElement, document.body.firstChild);
const canvas = renderer.domElement;
const scene = new T.Scene();
scene.fog = new T.FogExp2(0x2a0a40, 0.011);
const camera = new T.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 500);
let composer = null, bloom = null;
try {
  if (T.EffectComposer && T.UnrealBloomPass && T.RenderPass) {
    composer = new T.EffectComposer(renderer);
    composer.addPass(new T.RenderPass(scene, camera));
    bloom = new T.UnrealBloomPass(new T.Vector2(innerWidth, innerHeight), 0.8, 0.65, 0.92);
    composer.addPass(bloom);
  }
} catch (e) { composer = null; }
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  if (composer) composer.setSize(innerWidth, innerHeight);
});

/* ============================ materials / geometry ============================ */
const toonGrad = (() => {
  const t = new T.DataTexture(new Uint8Array([70, 150, 255]), 3, 1, T.LuminanceFormat);
  t.minFilter = t.magFilter = T.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
})();
const toon = (c, em, ei) => new T.MeshToonMaterial({ color: c, gradientMap: toonGrad, emissive: em || 0x000000, emissiveIntensity: ei == null ? 1 : ei });
const glow = (c, k) => new T.MeshBasicMaterial({ color: colorMul(c, k || 1.6), transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
const solidGlow = (c, k) => new T.MeshBasicMaterial({ color: colorMul(c, k || 1.6) });
const OUT = new T.MeshBasicMaterial({ color: 0x07050f, side: T.BackSide });
const G = {
  sph: new T.SphereGeometry(1, 18, 14), box: new T.BoxGeometry(1, 1, 1),
  ring: new T.RingGeometry(0.88, 1, 56).rotateX(-Math.PI / 2),
  ringT: new T.RingGeometry(0.55, 1, 56).rotateX(-Math.PI / 2),
  disc: new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2),
  arc: new T.RingGeometry(0.5, 1, 30, 1, Math.PI * 1.5 - 1.1, 2.2).rotateX(-Math.PI / 2),
  cylO: new T.CylinderGeometry(1, 1, 1, 14, 1, true),
  ico: new T.IcosahedronGeometry(1, 0),
};
const arcTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 62, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.3, 'rgba(255,255,255,.12)');
  gr.addColorStop(.86, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  return new T.CanvasTexture(c);
})();
function mk(geo, mat, parent, x, y, z, ol) {
  const m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.castShadow = true;
  if (parent) parent.add(m);
  if (ol !== 0) { const o = new T.Mesh(geo, OUT); o.scale.setScalar(ol || 1.07); m.add(o); }
  return m;
}

/* ============================ world ============================ */
let skyMesh;
(function buildWorld() {
  // sky
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, '#05010f'); gr.addColorStop(.3, '#130442'); gr.addColorStop(.44, '#5a0f7a');
  gr.addColorStop(.5, '#ff2a8a'); gr.addColorStop(.55, '#ff9a3c'); gr.addColorStop(.6, '#2a0a40'); gr.addColorStop(1, '#2a0a40');
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 280; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * .8})`; g.fillRect(Math.random() * 1024, Math.random() * 190, 1.6, 1.6); }
  const sg = g.createLinearGradient(0, 150, 0, 256); sg.addColorStop(0, '#ffe36a'); sg.addColorStop(1, '#ff2f9a');
  g.fillStyle = sg; g.beginPath(); g.arc(700, 200, 62, 0, TAU); g.fill();
  g.fillStyle = '#7a1b80'; for (let i = 0; i < 6; i++) g.fillRect(630, 205 + i * 9, 140, 1.5 + i * 1.4);
  skyMesh = new T.Mesh(new T.SphereGeometry(300, 32, 16), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), side: T.BackSide, fog: false, depthWrite: false }));
  scene.add(skyMesh);

  // ground
  const gc = document.createElement('canvas'); gc.width = gc.height = 256; const gg = gc.getContext('2d');
  gg.fillStyle = '#07050f'; gg.fillRect(0, 0, 256, 256);
  gg.strokeStyle = '#19c8ff'; gg.lineWidth = 3; gg.strokeRect(0, 0, 256, 256);
  gg.strokeStyle = 'rgba(255,47,168,.4)'; gg.lineWidth = 1; gg.beginPath(); gg.moveTo(128, 0); gg.lineTo(128, 256); gg.moveTo(0, 128); gg.lineTo(256, 128); gg.stroke();
  const gt = new T.CanvasTexture(gc); gt.wrapS = gt.wrapT = T.RepeatWrapping; gt.repeat.set(24, 24); gt.anisotropy = 8;
  const ground = new T.Mesh(new T.CircleGeometry(120, 64), new T.MeshStandardMaterial({ color: 0x2a2a44, map: gt, emissive: 0xffffff, emissiveMap: gt, emissiveIntensity: .6, roughness: .28, metalness: .75 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const r1 = new T.Mesh(new T.RingGeometry(ARENA - .3, ARENA + .3, 96).rotateX(-Math.PI / 2), solidGlow(0xff2fa8, 1.8)); r1.position.y = .05; scene.add(r1);
  const r2 = new T.Mesh(new T.RingGeometry(13.6, 14, 64).rotateX(-Math.PI / 2), solidGlow(0x19f0ff, 1.4)); r2.position.y = .04; scene.add(r2);
  const hexM = new T.Mesh(new T.RingGeometry(5.8, 6, 6).rotateX(-Math.PI / 2), solidGlow(0xff2fa8, 1.2)); hexM.position.y = .04; scene.add(hexM);
  // barrier wall
  const wc = document.createElement('canvas'); wc.width = 4; wc.height = 128; const wg = wc.getContext('2d');
  const wgr = wg.createLinearGradient(0, 0, 0, 128); wgr.addColorStop(0, 'rgba(255,47,168,0)'); wgr.addColorStop(1, 'rgba(255,47,168,.9)');
  wg.fillStyle = wgr; wg.fillRect(0, 0, 4, 128);
  const wall = new T.Mesh(new T.CylinderGeometry(ARENA + .3, ARENA + .3, 12, 96, 1, true), new T.MeshBasicMaterial({ map: new T.CanvasTexture(wc), transparent: true, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false, opacity: .35, fog: false }));
  wall.position.y = 6; scene.add(wall);

  // buildings
  const base = (() => {
    const c = document.createElement('canvas'); c.width = 32; c.height = 64; const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, 32, 64);
    const cols = ['#19f0ff', '#ff2fa8', '#ffd21f', '#b46bff', '#ffffff'];
    for (let y = 2; y < 64; y += 6) for (let x = 2; x < 32; x += 6) if (Math.random() < .45) { g.fillStyle = cols[(Math.random() * cols.length) | 0]; g.fillRect(x, y, 3, 4); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.NearestFilter; return t;
  })();
  const names = ['NEON RAMEN', '電脳街', 'CYBER DOG', 'LOTUS BAR', 'アニメ', 'HYPER MART', 'ヌードル', 'DATA HAVEN', '夜の街', 'GLITCH CLUB'];
  const neon = [0x19f0ff, 0xff2fa8, 0xffd21f, 0xb46bff];
  for (let i = 0; i < 96; i++) {
    const a = i / 96 * TAU + rnd(-.03, .03), r = rnd(52, 100);
    const w = rnd(8, 18), d = rnd(8, 18), h = rnd(16, 78);
    const tex = base.clone(); tex.needsUpdate = true; tex.repeat.set(Math.ceil(w / 3), Math.ceil(h / 4));
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color: 0x0b0b1a, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .95, roughness: .6 }));
    m.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r); m.rotation.y = -a; scene.add(m);
    const nc = neon[i % 4];
    const strip = new T.Mesh(G.box, solidGlow(nc, 1.8)); strip.scale.set(.5, h, .5);
    strip.position.set(Math.cos(a) * (r - w / 2 - .1), h / 2, Math.sin(a) * (r - w / 2 - .1)); scene.add(strip);
    if (i % 6 === 0) {
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96; const sg2 = cv.getContext('2d');
      sg2.fillStyle = 'rgba(0,0,0,.65)'; sg2.fillRect(0, 0, 256, 96);
      sg2.font = '900 46px Orbitron, sans-serif'; sg2.textAlign = 'center'; sg2.textBaseline = 'middle';
      sg2.fillStyle = hex(nc); sg2.shadowColor = hex(nc); sg2.shadowBlur = 14; sg2.fillText(names[(i / 6 | 0) % names.length], 128, 50);
      sg2.strokeStyle = hex(nc); sg2.lineWidth = 4; sg2.strokeRect(4, 4, 248, 88);
      const sign = new T.Mesh(new T.PlaneGeometry(w * .8, w * .3), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), color: 0xffffff, transparent: true, fog: false }));
      sign.material.color.multiplyScalar(1.3);
      sign.position.set(Math.cos(a) * (r - w / 2 - .4), rnd(8, Math.min(h - 3, 30)), Math.sin(a) * (r - w / 2 - .4));
      sign.lookAt(0, sign.position.y, 0); scene.add(sign);
    }
  }
  scene.add(new T.HemisphereLight(0x8a6bff, 0x1a0a30, .6));
})();
const sunL = new T.DirectionalLight(0xbfa8ff, .6);
sunL.castShadow = true; sunL.shadow.mapSize.set(1024, 1024);
Object.assign(sunL.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 120 });
scene.add(sunL, sunL.target);
const rimL = new T.DirectionalLight(0xff2fa8, .5); rimL.position.set(25, 15, -25); scene.add(rimL);
const pLight = new T.PointLight(0x19f0ff, 1.0, 20); scene.add(pLight);

// rain
const RN = 1100, rainPos = new Float32Array(RN * 6);
for (let i = 0; i < RN; i++) { const x = rnd(-30, 30), y = rnd(0, 30), z = rnd(-30, 30); rainPos.set([x, y, z, x, y + 1.3, z], i * 6); }
const rainG = new T.BufferGeometry(); rainG.setAttribute('position', new T.BufferAttribute(rainPos, 3));
const rain = new T.LineSegments(rainG, new T.LineBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: .3 }));
rain.frustumCulled = false; scene.add(rain);

/* ============================ particles ============================ */
const MAXP = 3200;
const pPos = new Float32Array(MAXP * 3), pCol = new Float32Array(MAXP * 3), pSz = new Float32Array(MAXP);
const pVel = new Float32Array(MAXP * 3), pBase = new Float32Array(MAXP * 3);
const pLife = new Float32Array(MAXP), pMax = new Float32Array(MAXP).fill(1), pS0 = new Float32Array(MAXP), pGr = new Float32Array(MAXP);
const pGeo = new T.BufferGeometry();
pGeo.setAttribute('position', new T.BufferAttribute(pPos, 3));
pGeo.setAttribute('color', new T.BufferAttribute(pCol, 3));
pGeo.setAttribute('size', new T.BufferAttribute(pSz, 1));
const pPts = new T.Points(pGeo, new T.ShaderMaterial({
  transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  vertexShader: 'attribute float size;attribute vec3 color;varying vec3 vC;void main(){vC=color;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=size*(340./-mv.z);gl_Position=projectionMatrix*mv;}',
  fragmentShader: 'varying vec3 vC;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.0,d);gl_FragColor=vec4(vC*a,a);}'
}));
pPts.frustumCulled = false; scene.add(pPts);
let pIdx = 0;
function P(x, y, z, vx, vy, vz, life, size, col, g) {
  const i = pIdx; pIdx = (pIdx + 1) % MAXP; const k = i * 3;
  pPos[k] = x; pPos[k + 1] = y; pPos[k + 2] = z; pVel[k] = vx; pVel[k + 1] = vy; pVel[k + 2] = vz;
  pBase[k] = col.r; pBase[k + 1] = col.g; pBase[k + 2] = col.b;
  pLife[i] = pMax[i] = life; pS0[i] = size; pGr[i] = g || 0;
}
function updParticles(dt) {
  const drag = Math.max(0, 1 - 1.6 * dt);
  for (let i = 0; i < MAXP; i++) {
    if (pLife[i] <= 0) continue;
    pLife[i] -= dt;
    if (pLife[i] <= 0) { pSz[i] = 0; continue; }
    const k3 = i * 3, k = pLife[i] / pMax[i];
    pVel[k3 + 1] -= pGr[i] * dt;
    pVel[k3] *= drag; pVel[k3 + 1] *= drag; pVel[k3 + 2] *= drag;
    pPos[k3] += pVel[k3] * dt; pPos[k3 + 1] += pVel[k3 + 1] * dt; pPos[k3 + 2] += pVel[k3 + 2] * dt;
    if (pPos[k3 + 1] < .05 && pGr[i] > 0) { pPos[k3 + 1] = .05; pVel[k3 + 1] *= -.4; }
    pSz[i] = pS0[i] * (.25 + .75 * k);
    pCol[k3] = pBase[k3] * k; pCol[k3 + 1] = pBase[k3 + 1] * k; pCol[k3 + 2] = pBase[k3 + 2] * k;
  }
  pGeo.attributes.position.needsUpdate = pGeo.attributes.color.needsUpdate = pGeo.attributes.size.needsUpdate = true;
}
function burst(p, n, col, sp, life, size, g) {
  const c = colorMul(col, 1.7);
  for (let i = 0; i < n; i++) {
    const a = rnd(0, TAU), e = rnd(-.2, 1), s = rnd(.3, 1) * sp, h = Math.sqrt(1 - e * e);
    P(p.x, p.y, p.z, Math.cos(a) * s * h, e * s, Math.sin(a) * s * h, life * rnd(.6, 1), size * rnd(.6, 1.3), c, g == null ? 10 : g);
  }
}
function sparkDir(p, dir, n, col, sp, life, size) {
  const c = colorMul(col, 1.8);
  for (let i = 0; i < n; i++) {
    const s = rnd(.4, 1) * sp;
    P(p.x, p.y, p.z, dir.x * s + rnd(-1, 1) * sp * .35, dir.y * s + rnd(-.2, 1) * sp * .35, dir.z * s + rnd(-1, 1) * sp * .35, life * rnd(.6, 1), size * rnd(.6, 1.2), c, 12);
  }
}

/* ============================ fx objects ============================ */
const fxs = [];
function addFx(obj, life, upd) { scene.add(obj); fxs.push({ obj, life, age: 0, upd }); return obj; }
function disposeObj(o) { o.traverse(n => { if (n.material && n.material.dispose) n.material.dispose(); if (n.userData.ownGeo && n.geometry) n.geometry.dispose(); }); }
function updFx(dt) {
  for (let i = fxs.length - 1; i >= 0; i--) {
    const f = fxs[i]; f.age += dt; const k = f.age / f.life;
    if (k >= 1) { scene.remove(f.obj); disposeObj(f.obj); fxs.splice(i, 1); } else f.upd(k, f.obj);
  }
}
function ringFx(p, col, r1, life, thick, r0) {
  const m = new T.Mesh(thick ? G.ringT : G.ring, glow(col, 1.8)); m.position.set(p.x, (p.y || 0) + .1, p.z);
  r0 = r0 == null ? .5 : r0; m.scale.set(r0, 1, r0);
  addFx(m, life, (k, o) => { const s = lerp(r0, r1, ease(k)); o.scale.set(s, 1, s); o.material.opacity = 1 - k; });
}
function flashSphere(p, col, r, life) {
  const m = new T.Mesh(G.sph, glow(col, 2)); m.position.copy(p);
  addFx(m, life, (k, o) => { const s = r * (.3 + ease(k) * .9); o.scale.setScalar(s); o.material.opacity = (1 - k) * .85; });
}
function pillarFx(p, col, w, h, life) {
  const m = new T.Mesh(G.cylO, glow(col, 2)); m.position.set(p.x, h / 2, p.z);
  addFx(m, life, (k, o) => { const s = w * (1 - k * .8); o.scale.set(s, h, s); o.material.opacity = 1 - k * k; });
}
function slashFx(pos, yaw, tilt, col, size, life, sw) {
  const piv = new T.Group(); piv.position.copy(pos); piv.rotation.y = yaw;
  const tg = new T.Group(); tg.rotation.z = tilt; piv.add(tg);
  const sg = new T.Group(); tg.add(sg);
  const mat = glow(col, 2); mat.alphaMap = arcTex;
  const m = new T.Mesh(G.arc, mat); sg.add(m);
  const mat2 = glow(0xffffff, 1.6); mat2.alphaMap = arcTex; const m2 = new T.Mesh(G.arc, mat2); m2.scale.setScalar(.92); sg.add(m2);
  const s0 = size * 3.2;
  addFx(piv, life, (k, o) => {
    sg.rotation.y = lerp(-sw, sw, ease(k)) * .6; const s = s0 * (.7 + .5 * ease(k)); m.scale.setScalar(s); m2.scale.setScalar(s * .92);
    mat.opacity = mat2.opacity = 1 - k * k;
  });
}
function beamFx(a, b, col, w, life) {
  const d = b.clone().sub(a), len = d.length(); d.normalize();
  const m = new T.Mesh(G.cylO, glow(col, 2)); m.position.copy(a).addScaledVector(d, len / 2);
  m.quaternion.setFromUnitVectors(v3(0, 1, 0), d);
  const core = new T.Mesh(G.cylO, glow(0xffffff, 2.5)); core.scale.set(.45, 1, .45); m.add(core);
  addFx(m, life, (k, o) => { const s = w * (1 - k); o.scale.set(s, len, s); o.material.opacity = 1 - k; core.material.opacity = 1 - k; });
}
function boltFx(a, b, col, life, jag) {
  const grp = new T.Group();
  for (let l = 0; l < 2; l++) {
    const pts = [], n = 9, d = b.clone().sub(a);
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = a.clone().addScaledVector(d, t);
      if (i > 0 && i < n) { const j = jag || .5; p.x += rnd(-j, j); p.y += rnd(-j, j); p.z += rnd(-j, j); }
      pts.push(p);
    }
    const ln = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: colorMul(l ? 0xffffff : col, 2), transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
    ln.userData.ownGeo = 1; grp.add(ln);
  }
  addFx(grp, life || .14, (k, o) => o.children.forEach(c => c.material.opacity = 1 - k));
}
function ghostFx(pos, yaw, col) {
  const g = new T.Group(); g.position.copy(pos); g.rotation.y = yaw;
  const mat = glow(col, 1.4); mat.opacity = .6;
  const b = new T.Mesh(G.sph, mat); b.scale.set(.32, .8, .22); b.position.y = 1; g.add(b);
  const h = new T.Mesh(G.sph, mat); h.scale.setScalar(.28); h.position.y = 1.85; g.add(h);
  addFx(g, .35, (k, o) => { mat.opacity = .55 * (1 - k); });
}
const timers = [];
function sched(t, fn) { timers.push({ t, fn }); }

/* ============================ audio ============================ */
let AC = null, master = null, muted = false;
const sfxT = {};
function audioInit() {
  if (AC) return;
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = .5; master.connect(AC.destination); startMusic(); } catch (e) { AC = null; }
}
function tone(f0, f1, dur, type, vol, delay) {
  if (!AC || muted) return; const t = AC.currentTime + (delay || 0);
  const o = AC.createOscillator(), g = AC.createGain(); o.type = type || 'sine';
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .02);
}
function noise(dur, vol, f, delay) {
  if (!AC || muted) return; const t = AC.currentTime + (delay || 0);
  const n = (AC.sampleRate * dur) | 0, buf = AC.createBuffer(1, n, AC.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = AC.createBufferSource(); s.buffer = buf; const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = .8;
  const g = AC.createGain(); g.gain.value = vol; s.connect(bp); bp.connect(g); g.connect(master); s.start(t);
}
const SFXD = {
  slash: () => { noise(.12, .2, 3500); tone(900, 200, .1, 'sawtooth', .05); },
  shot: () => tone(1500, 300, .07, 'square', .05),
  hit: () => { tone(200, 50, .1, 'square', .1); noise(.05, .1, 1500); },
  boom: () => { noise(.5, .3, 400); tone(120, 30, .5, 'sawtooth', .18); },
  swap: () => { tone(500, 1000, .1, 'triangle', .14); tone(800, 1600, .1, 'triangle', .1, .07); },
  ult: () => { tone(150, 1400, .6, 'sawtooth', .14); noise(.6, .15, 5000); },
  zap: () => tone(2200, 400, .09, 'sawtooth', .04),
  dash: () => noise(.15, .16, 6000),
  hurt: () => tone(300, 60, .2, 'sawtooth', .16),
  lvl: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, f, .12, 'square', .07, i * .07)),
};
addEventListener('pointerdown', audioInit, { once: true }); addEventListener('keydown', audioInit, { once: true });
const sfx = {};
Object.keys(SFXD).forEach(k => sfx[k] = () => { const n = performance.now(); if (sfxT[k] && n - sfxT[k] < 45) return; sfxT[k] = n; SFXD[k](); });
function musicIntensity() {
  if (state.mode !== 'play') return 0;
  const alive = enemies.some(e => !e.dead);
  if (p.act && p.act.name === 'ult') return 3;
  if (alive && (state.wave % 5 === 0 || p.buff > 0)) return 3;
  return alive || wv.queue.length ? 2 : 1;
}
function startMusic() {
  const mf = m => 440 * Math.pow(2, (m - 69) / 12), pick = a => a[(Math.random() * a.length) | 0];
  const mbus = AC.createGain(); mbus.gain.value = .6;
  const comp = AC.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4;
  mbus.connect(comp); comp.connect(master);
  const padBus = AC.createGain(); padBus.connect(mbus);
  const dly = AC.createDelay(1), fb = AC.createGain(), dlp = AC.createBiquadFilter(), dIn = AC.createGain();
  fb.gain.value = .36; dlp.type = 'lowpass'; dlp.frequency.value = 2400;
  dIn.connect(dly); dly.connect(dlp); dlp.connect(fb); fb.connect(dly); dlp.connect(mbus);
  const nb = AC.createBuffer(1, AC.sampleRate, AC.sampleRate), nd = nb.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const env = (g, t, a, d, v) => { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
  function nz(t, dur, v, type, f, dest) {
    const s = AC.createBufferSource(); s.buffer = nb; s.loop = true; const fl = AC.createBiquadFilter(); fl.type = type; fl.frequency.value = f;
    const g = AC.createGain(); env(g, t, .002, dur, v); s.connect(fl); fl.connect(g); g.connect(dest || mbus); s.start(t, Math.random() * .5); s.stop(t + dur + .05);
  }
  function kick(t, v) {
    const o = AC.createOscillator(), g = AC.createGain(); o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(42, t + .13);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .32); o.connect(g); g.connect(mbus); o.start(t); o.stop(t + .35);
    padBus.gain.cancelScheduledValues(t); padBus.gain.setValueAtTime(.3, t); padBus.gain.linearRampToValueAtTime(1, t + .24);
  }
  function snare(t, v) {
    nz(t, .17, v, 'bandpass', 1900); const o = AC.createOscillator(), g = AC.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(120, t + .08);
    g.gain.setValueAtTime(v * .7, t); g.gain.exponentialRampToValueAtTime(.001, t + .1); o.connect(g); g.connect(mbus); o.start(t); o.stop(t + .12);
  }
  const hat = (t, v, open) => nz(t, open ? .22 : .035, v, 'highpass', 7500);
  const crash = (t, v) => nz(t, 1.3, v, 'highpass', 4200);
  function voice(t, f, len, v, type, cut, send, det) {
    const g = AC.createGain(), lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(cut, t); lp.frequency.exponentialRampToValueAtTime(Math.max(200, cut * .35), t + len);
    env(g, t, .004, len, v); lp.connect(g); g.connect(mbus);
    if (send) { const s = AC.createGain(); s.gain.value = send; g.connect(s); s.connect(dIn); }
    [-det, det].forEach(d => { const o = AC.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = d; o.connect(lp); o.start(t); o.stop(t + len + .05); });
  }
  function bassNote(t, m, len, v, br) {
    const f = mf(m), g = AC.createGain(), lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(250 + br * 450, t); lp.frequency.exponentialRampToValueAtTime(140, t + len);
    env(g, t, .006, len, v); lp.connect(g); g.connect(mbus);
    ['sawtooth', 'square'].forEach((ty, i) => { const o = AC.createOscillator(); o.type = ty; o.frequency.value = i ? f / 2 : f; const og = AC.createGain(); og.gain.value = i ? .6 : 1; o.connect(og); og.connect(lp); o.start(t); o.stop(t + len + .05); });
  }
  function padChord(t, notes, dur, v) {
    notes.forEach(m => [-8, 8].forEach(d => {
      const o = AC.createOscillator(), lp = AC.createBiquadFilter(), g = AC.createGain(); o.type = 'sawtooth'; o.frequency.value = mf(m); o.detune.value = d; lp.type = 'lowpass'; lp.frequency.value = 1100;
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .6); g.gain.setValueAtTime(v, t + dur - .3); g.gain.linearRampToValueAtTime(.0001, t + dur + .3);
      o.connect(lp); lp.connect(g); g.connect(padBus); o.start(t); o.stop(t + dur + .4);
    }));
  }
  const QUAL = { m: [0, 3, 7, 10], M: [0, 4, 7, 11], D: [0, 4, 7, 10] }, SC = [0, 3, 5, 7, 10];
  const PROGS = [
    [[0, 'm'], [8, 'M'], [3, 'M'], [10, 'D']], [[0, 'm'], [10, 'D'], [8, 'M'], [7, 'D']], [[0, 'm'], [5, 'm'], [8, 'M'], [10, 'D']],
    [[0, 'm'], [3, 'M'], [10, 'D'], [8, 'M']], [[5, 'm'], [0, 'm'], [8, 'M'], [10, 'D']], [[0, 'm'], [8, 'M'], [5, 'm'], [7, 'D']], [[8, 'M'], [10, 'D'], [0, 'm'], [0, 'm']],
  ];
  const KEYS = [0, 0, 3, 5, 7, -2, -4, 2];
  const RHY = [[0, 3, 6, 8, 11, 14], [0, 2, 4, 8, 10, 12], [0, 4, 6, 8, 12, 14], [0, 3, 4, 8, 11, 12, 14], [0, 6, 8, 10, 14], [0, 2, 3, 6, 8, 10, 11, 14]];
  const ARP = [[0, 1, 2, 3], [0, 2, 1, 3], [0, 1, 2, 3, 4, 3, 2, 1], [0, 4, 1, 5, 2, 6, 3, 7], [0, 2, 4, 2], [3, 2, 1, 0, 1, 2, 3, 4], [0, 0, 4, 2, 0, 5, 4, 2]];
  const BASS = [[[2, 0], [6, 0], [10, 0], [14, 0]], [[0, 0], [2, 1], [4, 0], [6, 1], [8, 0], [10, 1], [12, 0], [14, 1]], [[0, 0], [3, 0], [6, 0], [8, 0], [11, 0], [14, 1]], [[0, 0], [1, 0], [3, 0], [4, 0], [6, 0], [8, 0], [9, 0], [11, 0], [12, 0], [14, 0]]];
  const DRIVE = Array.from({ length: 16 }, (_, i) => [i, i % 4 === 2 ? 1 : 0]), SIMPLE = [[0, 0], [8, 0]];
  const KICKS = [[0, 4, 8, 12], [0, 4, 8, 11, 12], [0, 3, 8, 10], [0, 6, 8, 14], [0, 4, 8, 12, 15], [0, 4, 7, 8, 12]];
  const SNARES = [[4, 12], [4, 12, 15], [4, 10, 12], [4, 12, 7]];
  const clampD = d => Math.max(3, Math.min(12, d));
  function motif(rhy) { let d = 6 + ((Math.random() * 4) | 0); return rhy.map((st, k) => { d = clampD(d + pick([-2, -1, -1, 0, 1, 1, 2])); return { st, d, len: (k + 1 < rhy.length ? rhy[k + 1] : 16) - st }; }); }
  let lastP = -1, lastKey = -99;
  function newPhrase() {
    let pi; do { pi = (Math.random() * PROGS.length) | 0; } while (pi === lastP); lastP = pi;
    let key; do { key = pick(KEYS); } while (key === lastKey); lastKey = key;
    const A = motif(pick(RHY)), B = A.map((x, k) => k >= A.length - 2 ? { st: x.st, len: x.len, d: clampD(x.d + pick([-2, -1, 1, 2])) } : x), C = motif(pick(RHY));
    C[C.length - 1].d = pick([5, 7, 10]);
    return { prog: PROGS[pi], key, bass: pick(BASS), arp: pick(ARP), arpType: pick(['sawtooth', 'square', 'triangle']), kick: pick(KICKS), snare: pick(SNARES), leadType: pick(['sawtooth', 'square']), lead: [A, B, A, C] };
  }
  let n = 0, next = AC.currentTime + .15, bpm = 104, ph = null, inten = 0;
  const stepLen = () => 60 / bpm / 4;
  function tick(t) {
    const i = n & 15, bar = n >> 4, bp = bar & 7, st = stepLen(), fillBar = (bp & 3) === 3;
    if (i === 0) {
      const want = musicIntensity();
      if (bp === 0) ph = newPhrase();
      if (want !== inten) { if (want > inten) crash(t, .12); inten = want; }
      bpm = [104, 112, 122, 134][inten]; dly.delayTime.setValueAtTime(60 / bpm * .75, t);
      if (bp === 0 && inten >= 1) crash(t, .09);
    }
    const chord = ph.prog[bp >> 1], pc = (((ph.key + chord[0]) % 12) + 12) % 12, iv = QUAL[chord[1]];
    if (i === 0 && bp % 2 === 0) padChord(t, iv.map(x => 48 + pc + x), st * 32, inten === 0 ? .05 : .035);
    // drums
    if (inten >= 1) {
      const kp = inten === 1 ? [0, 8] : (fillBar && i >= 12 ? [] : ph.kick);
      if (kp.indexOf(i) >= 0) kick(t, inten === 1 ? .32 : .5);
      if (inten === 1) { if (i === 12) snare(t, .1); }
      else {
        if (ph.snare.indexOf(i) >= 0 && !(fillBar && i >= 12)) snare(t, i === 4 || i === 12 ? .22 : .1);
        if (fillBar && i >= 10 && i !== 11) snare(t, .1 + (i - 10) * .035);
        if (inten === 3 && i === 14 && (bp & 1)) kick(t, .4);
      }
      if (!(fillBar && i >= 12 && inten >= 2)) {
        if (inten === 1) { if (i % 4 === 2) hat(t, .035); }
        else if (inten === 2) { if (i % 4 === 2) hat(t, .05, (bp & 1) && i === 14); else if (i & 1) hat(t, .02); }
        else { if (i % 4 === 2) hat(t, .06, i === 14); else hat(t, .028); }
      }
      // bass
      const pat = inten === 1 ? SIMPLE : inten === 3 ? DRIVE : ph.bass, hit = pat.find(x => x[0] === i);
      if (hit) bassNote(t, 33 + pc + 12 * hit[1], inten === 1 ? st * 7 : st * 1.7, .2, inten);
    }
    // arp
    const stride = inten === 0 ? 4 : inten === 1 ? 2 : 1;
    if (i % stride === 0) {
      const k = (i / stride + (bar & 1) * (16 / stride)) | 0, idx = ph.arp[k % ph.arp.length], note = 60 + pc + iv[idx % 4] + (idx >= 4 ? 12 : 0);
      voice(t, mf(note), st * stride * 1.5, i % 4 === 0 ? .05 : .035, ph.arpType, 700 + bp * 260 + inten * 500, .35, 6);
    }
    // lead melody
    if (inten >= 2 && (inten === 3 || bp >= 4)) {
      const nt = ph.lead[bp & 3].find(x => x.st === i);
      if (nt) voice(t, mf(57 + ph.key + SC[nt.d % 5] + 12 * Math.floor(nt.d / 5)), st * nt.len * .95, .07, ph.leadType, 3800, .55, 9);
    }
    n++; next += stepLen();
  }
  setInterval(() => {
    if (!AC) return;
    if (next < AC.currentTime - .1) next = AC.currentTime + .05;
    while (next < AC.currentTime + .25) { if (!muted) { try { tick(next); } catch (e) { console.error("music", e); n++; next += stepLen(); } } else { n++; next += stepLen(); } }
  }, 40);
}

/* ============================ characters ============================ */
const CH = [
  { id: 'kaze', name: 'KAZE', title: 'BLADE DANCER', kanji: '風', col: 0x19f0ff, hair: 0xc4fbff, style: 'twin', skin: 0xffe3d4, suit: 0x15172a, jacket: 0xd3dcee, legTop: 0xffe3d4, legBot: 0x15172a, boot: 0x1f2233, sleeve: 0xd3dcee, glove: 0x15172a, lower: 'shorts', eye: ['#9ffcff', '#0a7bd6', '#0b3d7a'], eyeStyle: 'sharp', eyeTilt: .14, browTilt: .14, hair2: 0x19f0ff, eN: 'PHANTOM DASH', rN: 'HYAKKEI FLURRY', hp: 110, speed: 9.4, blurb: 'Lightning katana combos, blink-dash strikes and a teleporting flurry ultimate.' },
  { id: 'nova', name: 'NOVA', title: 'GUNNER HACKER', kanji: '星', col: 0xff2fa8, hair: 0xff63c3, style: 'long', skin: 0xffe0d0, suit: 0x1a1230, jacket: 0x3a1a5a, legTop: 0x2a1648, legBot: 0x1a1230, boot: 0x2a1648, sleeve: 0x1a1230, glove: 0x1a1230, lower: 'skirt', eye: ['#ffc0f4', '#a21fd8', '#4a0f7a'], eyeStyle: 'soft', eyeTilt: -.05, browTilt: -.12, browY: .01, col2: 0x19f0ff, hair2: 0x19f0ff, eN: 'RAIL PIERCE', rN: 'ORBITAL BARRAGE', hp: 95, speed: 8.4, blurb: 'Twin pistols with auto-aim, a piercing railgun and an orbital missile storm.' },
  { id: 'volt', name: 'VOLT', title: 'STORM BRAWLER', kanji: '雷', col: 0xffd21f, hair: 0xffa61f, style: 'spiky', skin: 0xd49a72, suit: 0x2a2a38, jacket: 0xff7a1f, legTop: 0xd49a72, legBot: 0x2a2a38, boot: 0xff7a1f, sleeve: 0xff7a1f, glove: 0xff7a1f, lower: 'shorts', bare: true, crop: true, eye: ['#fff59a', '#ff7a00', '#6a2a00'], eyeStyle: 'fierce', eyeTilt: .2, browTilt: .26, hair2: 0xffe36a, eN: 'QUAKE SLAM', rN: 'OVERCHARGE', hp: 150, speed: 7.8, blurb: 'Heavy gauntlet combos, ground-shattering slam and a lightning overdrive.' },
];

function eyeTex(c, style) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
  const E = (x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); };
  const fierce = style === 'fierce', soft = style === 'soft';
  const ry = fierce ? 44 : soft ? 58 : 54, irx = fierce ? 38 : soft ? 40 : 34, iry = fierce ? 40 : soft ? 52 : 48;
  g.fillStyle = '#fff'; E(64, 68, 46, ry);
  const gr = g.createLinearGradient(0, 14, 0, 122); gr.addColorStop(0, c[0]); gr.addColorStop(.5, c[1]); gr.addColorStop(1, c[0]);
  g.fillStyle = gr; E(64, 70, irx, iry);
  g.strokeStyle = c[2] || '#1a1428'; g.lineWidth = 4; g.beginPath(); g.ellipse(64, 70, irx, iry, 0, 0, TAU); g.stroke();
  g.fillStyle = 'rgba(10,6,30,.45)'; g.save(); g.beginPath(); g.ellipse(64, 70, irx, iry, 0, 0, TAU); g.clip(); g.fillRect(0, 0, 128, 52); g.restore();
  g.fillStyle = '#100c1c';
  if (fierce) E(64, 72, 8, 34); else E(64, 74, soft ? 21 : 15, soft ? 30 : 26);
  g.fillStyle = '#fff';
  if (soft) { const sx = 64, sy = 84; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = i % 2 ? 4 : 14; g.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r); } g.closePath(); g.fill(); }
  E(46, 46, fierce ? 9 : 12, fierce ? 11 : 15); E(80, 98, 6, 6);
  g.strokeStyle = '#120e1c'; g.lineWidth = 12; g.beginPath(); g.ellipse(64, 66, 46, ry, 0, Math.PI * 1.02, Math.PI * 1.98); g.stroke();
  g.lineWidth = 9; g.beginPath(); g.moveTo(104, 48); g.lineTo(126, fierce ? 40 : 28); g.stroke();
  g.strokeStyle = 'rgba(20,14,30,.7)'; g.lineWidth = 3; g.beginPath(); g.ellipse(64, 66, 44, ry - 2, 0, Math.PI * .15, Math.PI * .85); g.stroke();
  return new T.CanvasTexture(cv);
}
function tailChain(parent, x, y, z, segs, len, rad, mat, side, tip) {
  const root = new T.Group(); root.position.set(x, y, z); root.rotation.z = side || 0; parent.add(root);
  const list = []; let cur = root, r = rad;
  for (let i = 0; i < segs; i++) {
    const piv = new T.Group(); piv.position.y = i ? -len : 0; cur.add(piv);
    r = rad * (1 - i / segs * .6);
    mk(new T.CylinderGeometry(r, r * .72, len, 8), mat, piv, 0, -len / 2, 0, 1.08);
    list.push(piv); cur = piv;
  }
  if (tip) { const c = mk(new T.ConeGeometry(r * .72, len * .8, 6), tip, cur, 0, -len - len * .35, 0, 0); c.rotation.z = Math.PI; }
  return list;
}
function clothChain(parent, x, y, z, segs, len, w, th, mat, rz) {
  const root = new T.Group(); root.position.set(x, y, z); root.rotation.z = rz || 0; parent.add(root);
  const list = []; let cur = root;
  for (let i = 0; i < segs; i++) {
    const piv = new T.Group(); piv.position.y = i ? -len : 0; cur.add(piv);
    mk(new T.BoxGeometry(w * (1 - i * .07), len * 1.05, th), mat, piv, 0, -len / 2, 0, mat.transparent ? 0 : 1.1);
    list.push(piv); cur = piv;
  }
  return list;
}
function buildHeroine(cfg) {
  const root = new T.Group(), body = new T.Group(); root.add(body);
  const P = {}, tails = [], floaters = [];
  const mSkin = toon(cfg.skin), mSuit = toon(cfg.suit), mJack = toon(cfg.jacket), mHair = toon(cfg.hair, cfg.hair, .04), mHair2 = toon(cfg.hair2 || cfg.hair, cfg.hair2 || cfg.hair, .25);
  const mBoot = toon(cfg.boot), mTop = toon(cfg.legTop), mBot = toon(cfg.legBot), mSleeve = toon(cfg.sleeve), mGlove = toon(cfg.glove);
  const acc = solidGlow(cfg.col, 1.7), acc2 = solidGlow(cfg.col2 || cfg.col, 1.7);
  const dark = toon(0x14141f), white = toon(0xd3dcee), metal = toon(0x555a72), shade = toon(new T.Color(cfg.skin).multiplyScalar(.8).getHex());
  const holo = (c, o) => { const m = glow(c, 1.4); m.opacity = o; return m; };
  const S = (parent, mat, x, y, z, sx, sy, sz, ol) => { const m = mk(G.sph, mat, parent, x, y, z, ol); m.scale.set(sx, sy, sz == null ? sx : sz); return m; };
  const BX = (parent, mat, x, y, z, w, h, d, ol) => { const m = mk(G.box, mat, parent, x, y, z, ol == null ? 0 : ol); m.scale.set(w, h, d); return m; };
  const TR = (parent, mat, x, y, z, r, t, rx) => { const m = new T.Mesh(new T.TorusGeometry(r, t, 6, 20), mat); m.position.set(x, y, z); m.rotation.x = rx == null ? Math.PI / 2 : rx; parent.add(m); return m; };
  const CY = (parent, mat, x, y, z, rt, rb, h, ol, seg) => mk(new T.CylinderGeometry(rt, rb, h, seg || 12), mat, parent, x, y, z, ol);
  const CN = (parent, mat, x, y, z, r, h, rx, rz, ol) => { const c = mk(new T.ConeGeometry(r, h, 5), mat, parent, x, y, z, ol == null ? 1.08 : ol); c.rotation.set(rx || 0, 0, rz || 0); return c; };
  const lock = (parent, x, y, z, len, w, rx, rz, mat) => { const c = CN(parent, mat || mHair, x, y, z, w, len, rx || 0, Math.PI + (rz || 0)); c.scale.z = .6; return c; };
  const id = cfg.id;

  /* ---- legs ---- */
  const legs = [1, -1].map(s => {
    const g = new T.Group(); g.position.set(s * .1, .95, 0); body.add(g);
    CY(g, mTop, 0, -.23, 0, .1, .072, .46, 1.07);
    S(g, mTop, 0, -.46, 0, .074, .074, .074, 1.07);
    const sh = new T.Group(); sh.position.y = -.46; g.add(sh);
    CY(sh, mBot, 0, -.23, 0, .068, .046, .46, 1.08, 10);
    S(sh, mBot, 0, -.46, 0, .05, .05, .05, 1.07);
    return { g, sh, s };
  });
  P.legL = legs[0].g; P.shinL = legs[0].sh; P.legR = legs[1].g; P.shinR = legs[1].sh;

  /* ---- torso ---- */
  const torso = new T.Group(); torso.position.y = .95; body.add(torso); P.torso = torso;
  const prof = [[0, -.07], [.125, -.07], [.115, .02], [.128, .1], [.158, .2], [.188, .3], [.2, .385], [.185, .465], [.125, .53], [.065, .56], [0, .575]].map(a => new T.Vector2(a[0], a[1]));
  const chest = mk(new T.LatheGeometry(prof, 18), cfg.bare ? mSkin : mSuit, torso, 0, 0, 0, 1.06); chest.scale.set(.96, 1, .7);
  CY(torso, mSkin, 0, .6, 0, .052, .058, .12, 0, 10);
  TR(torso, acc, 0, .56, 0, .066, .013);

  /* ---- arms ---- */
  const arms = [1, -1].map(s => {
    const piv = new T.Group(); piv.position.set(s * .285, .5, 0); torso.add(piv);
    S(piv, mSleeve, 0, 0, 0, .074, .074, .074, 1.08);
    CY(piv, mSleeve, 0, -.16, 0, .062, .05, .3, 1.08, 10);
    const fore = new T.Group(); fore.position.y = -.31; piv.add(fore);
    S(fore, mGlove, 0, 0, 0, .052, .052, .052, 1.08);
    CY(fore, mGlove, 0, -.14, 0, .05, .04, .28, 1.08, 10);
    S(fore, mSkin, 0, -.31, 0, .064, .07, .056, 1.08);
    const hand = new T.Group(); hand.position.y = -.3; fore.add(hand);
    return { piv, fore, hand, s };
  });
  P.armL = arms[0].piv; P.foreL = arms[0].fore; P.handL = arms[0].hand; P.armR = arms[1].piv; P.foreR = arms[1].fore; P.handR = arms[1].hand;

  /* ---- head (shared) ---- */
  const head = new T.Group(); head.position.y = .83; torso.add(head); P.head = head;
  S(head, mSkin, 0, 0, 0, .31, .3, .29, 1.06);
  S(head, mSkin, 0, -.13, .06, .2, .17, .2, 0);
  const eT = eyeTex(cfg.eye, cfg.eyeStyle);
  const mBrow = toon(new T.Color(cfg.hair).multiplyScalar(.5).getHex());
  [1, -1].forEach(s => {
    const e = new T.Mesh(new T.PlaneGeometry(.235, .27), new T.MeshBasicMaterial({ map: eT, transparent: true, alphaTest: .08, side: T.DoubleSide }));
    e.position.set(s * .118, -.03, .272); e.rotation.set(0, s * .38, s * (cfg.eyeTilt || 0)); e.scale.x = s; head.add(e);
    const br = BX(head, mBrow, s * .122, .13 + (cfg.browY || 0), .245, .105, .02, .016); br.rotation.set(0, s * .38, s * (cfg.browTilt || 0));
    const bl = new T.Mesh(new T.CircleGeometry(.04, 12), new T.MeshBasicMaterial({ color: 0xff6a8a, transparent: true, opacity: .32, depthWrite: false }));
    bl.position.set(s * .16, -.1, .238); bl.rotation.y = s * .6; head.add(bl);
  });
  S(head, shade, 0, -.07, .289, .014, .012, .014, 0);
  const mouth = new T.Mesh(new T.PlaneGeometry(.05, .012), new T.MeshBasicMaterial({ color: 0x5a2230 })); mouth.position.set(0, -.14, .266); mouth.rotation.x = -.2; head.add(mouth);
  S(head, mHair, 0, .045, -.075, .345, .335, .33, 1.05);

  /* ================= KAZE: blade dancer ================= */
  if (id === 'kaze') {
    legs.forEach(({ g, sh, s }) => {
      CY(g, dark, 0, -.31, 0, .098, .08, .3, 1.05);
      TR(g, acc, 0, -.16, 0, .097, .012);
      S(sh, white, 0, .01, .04, .085, .075, .085, 1.07);
      BX(sh, white, 0, -.2, .066, .1, .3, .045, 1.1); BX(sh, acc, 0, -.2, .092, .02, .26, .01);
      TR(sh, acc, 0, -.43, 0, .055, .01);
      BX(sh, dark, 0, -.47, .06, .125, .1, .28, 1.07); BX(sh, white, 0, -.45, .17, .11, .06, .09, 1.08); BX(sh, acc, 0, -.525, .06, .13, .022, .3);
    });
    CY(body, dark, 0, .93, 0, .155, .195, .22, 1.06, 16);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; BX(body, white, Math.sin(a) * .19, .85, Math.cos(a) * .19, .05, .015, .02).rotation.y = a; }
    // obi + bow
    const ob = TR(torso, dark, 0, .03, 0, .125, .04); ob.scale.set(.96, 1, .72 * 1);
    const ob2 = TR(torso, acc, 0, .03, 0, .13, .01); ob2.scale.set(.96, 1, .72);
    BX(torso, white, 0, .03, -.115, .1, .08, .04, 1.1); BX(torso, acc, 0, .03, -.14, .04, .04, .02);
    tails.push(clothChain(torso, -.04, .0, -.13, 3, .18, .06, .015, white, .35)); tails.push(clothChain(torso, .04, .0, -.13, 3, .18, .06, .015, white, -.35));
    // haori vest + collar
    [1, -1].forEach(s => { const p = BX(torso, white, s * .1, .31, .125, .15, .4, .03, 1.1); p.rotation.set(0, s * .32, s * -.05); BX(torso, acc, s * .165, .31, .13, .012, .38, .01).rotation.y = s * .32; });
    CY(torso, white, 0, .62, 0, .075, .095, .11, 1.08); TR(torso, acc, 0, .675, 0, .078, .01);
    // back coat tails w/ trim
    [1, -1].forEach(s => { tails.push(clothChain(torso, s * .09, .08, -.13, 3, .17, .15, .018, white, s * .08)); const t = BX(torso, acc, s * .09, -.1, -.14, .14, .014, .02); });
    // reactor ring on back
    const bp = CY(torso, dark, 0, .36, -.15, .15, .15, .03, 1.06, 20); bp.rotation.x = Math.PI / 2;
    const r1 = TR(torso, acc, 0, .36, -.172, .12, .014, 0), r2 = TR(torso, acc2, 0, .36, -.176, .07, .01, 0);
    floaters.push({ o: r1, kind: 'spin', sp: 2.2 }, { o: r2, kind: 'spin', sp: -3.4 });
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, b = BX(r1, acc, Math.cos(a) * .12, Math.sin(a) * .12, 0, .035, .035, .02); b.rotation.z = a; }
    // asym pauldron + sleeve
    S(arms[0].piv, white, .02, .04, 0, .115, .075, .125, 1.08); TR(arms[0].piv, acc, .02, .03, 0, .1, .01, 0).scale.set(1, 1, 1);
    TR(arms[1].piv, acc, 0, -.2, 0, .056, .012); TR(arms[0].fore, acc, 0, -.22, 0, .055, .012);
    // hip sheath
    const sy = new T.Group(); sy.position.set(.2, .98, -.12); sy.rotation.set(-.38, .1, 0); body.add(sy);
    BX(sy, dark, 0, 0, -.28, .04, .04, .78, 1.1); BX(sy, acc, .021, 0, -.28, .006, .022, .74); BX(sy, white, 0, 0, .1, .05, .05, .06, 1.1); BX(sy, acc, 0, 0, -.66, .045, .045, .05);
    // kitsune mask on side of head
    const mk2 = new T.Group(); mk2.position.set(-.2, .3, .15); mk2.rotation.set(.1, .6, .35); head.add(mk2);
    S(mk2, white, 0, 0, 0, .125, .14, .035, 1.08); CN(mk2, white, -.07, .15, 0, .045, .13, 0, .15); CN(mk2, white, .07, .15, 0, .045, .13, 0, -.15);
    BX(mk2, acc, -.04, .02, .035, .05, .014, .01).rotation.z = -.35; BX(mk2, acc, .04, .02, .035, .05, .014, .01).rotation.z = .35; BX(mk2, acc2, 0, -.05, .035, .02, .05, .01);
    // hair
    for (let i = -2; i <= 2; i++) lock(head, i * .1 + .035, .26 - Math.abs(i) * .02, .2, .3 + (i === -2 ? .1 : 0), .1, -.4, i * .12 + .14);
    lock(head, .3, -.12, .08, .62, .085, -.05, 0); CN(head, acc, .3, -.46, .08, .05, .14, 0, Math.PI, 0);
    lock(head, -.29, -.05, .06, .34, .08, -.1, 0);
    const ah = CN(head, mHair, .02, .46, .08, .025, .28, 0, -.5, 1.1);
    [1, -1].forEach(s => {
      tails.push(tailChain(head, s * .27, .2, -.1, 4, .26, .09, mHair, s * .5, acc));
      CN(head, white, s * .33, .26, -.08, .06, .13, 0, s * 1.2, 1.08); CN(head, white, s * .22, .27, -.08, .06, .13, 0, s * -1.2 + 0, 1.08); S(head, acc, s * .27, .24, -.08, .035, .035, .035, 0);
    });
    // weapon
    const sw = new T.Group(); sw.rotation.x = -.9; P.handR.add(sw);
    CY(sw, dark, 0, -.08, 0, .026, .026, .27, 1.12, 8);
    for (let i = 0; i < 4; i++) TR(sw, i % 2 ? white : acc, 0, -.0 - .055 * i, 0, .03, .007);
    CY(sw, white, 0, -.23, 0, .09, .09, .014, 1.1, 8); TR(sw, acc, 0, -.23, 0, .09, .008);
    const bl = new T.Mesh(G.box, new T.MeshBasicMaterial({ color: colorMul(0xe8ffff, 1.6) })); bl.scale.set(.034, 1.05, .012); bl.position.y = -.78; sw.add(bl);
    const be = new T.Mesh(G.box, glow(0x19f0ff, 2)); be.scale.set(.06, 1.05, .03); be.position.y = -.78; sw.add(be);
    const tp = new T.Mesh(new T.ConeGeometry(.02, .12, 4), new T.MeshBasicMaterial({ color: colorMul(0xe8ffff, 1.6) })); tp.rotation.z = Math.PI; tp.position.y = -1.36; sw.add(tp);
    P.blade = sw;

  /* ================= NOVA: gunner hacker ================= */
  } else if (id === 'nova') {
    legs.forEach(({ g, sh, s }) => {
      for (let i = 0; i < 3; i++) { const y = -.1 - i * .055, r = .1 - .028 * (-y / .46) + .006; TR(g, acc, 0, y, 0, r, .008); }
      BX(g, acc, 0, -.06, .098, .012, .14, .008); BX(g, acc, 0, -.06, -.098, .012, .14, .008);
      CY(sh, toon(0x24123c), 0, -.17, 0, .085, .066, .36, 1.07, 12); TR(sh, acc, 0, -.0, 0, .088, .011);
      for (let i = 0; i < 3; i++) BX(sh, acc2, 0, -.1 - i * .09, .075 - i * .004, .03, .02, .012);
      BX(sh, toon(0x24123c), 0, -.47, .06, .125, .1, .28, 1.07); S(sh, toon(0x24123c), 0, -.45, .2, .06, .05, .05, 1.08);
      BX(sh, dark, 0, -.53, .06, .14, .06, .31, 1.07); BX(sh, acc, 0, -.555, .06, .145, .012, .32);
      BX(sh, dark, 0, -.5, -.1, .05, .1, .05, 1.1); BX(sh, acc2, 0, -.55, -.1, .055, .012, .055);
    });
    // skirt: layers + frills + hem + holo trains
    CY(body, toon(0x2b1650), 0, .93, 0, .155, .27, .22, 1.05, 20);
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, c = CN(body, i % 2 ? toon(0xff63c3) : toon(0x3a1a5a), Math.sin(a) * .27, .82, Math.cos(a) * .27, .07, .2, 0, Math.PI); c.rotation.set(Math.cos(a) * .35, 0, Math.PI - Math.sin(a) * .35); c.scale.z = .35; }
    TR(body, acc, 0, .83, 0, .28, .009);
    tails.push(clothChain(body, -.09, .88, -.22, 4, .19, .13, .008, holo(0xff2fa8, .5)), clothChain(body, .09, .88, -.22, 4, .19, .13, .008, holo(0x19f0ff, .5)));
    // corset + lacing
    const cor = mk(new T.LatheGeometry(prof.map(v => new T.Vector2(v.x * 1.04, v.y)).filter(v => v.y < .42), 18), toon(0x2b1650), torso, 0, 0, 0, 1.05); cor.scale.set(.96, 1, .72);
    for (let i = 0; i < 7; i++) { const y = .03 + i * .055; BX(torso, acc, 0, y, -.138 - i * .0022, .016, .016, .01); BX(torso, acc, 0, y, -.14 - i * .0022, .07, .008, .008); }
    for (let i = 0; i < 5; i++) BX(torso, acc, 0, .08 + i * .07, .122 + i * .006, .014, .014, .01);
    const rb = new T.Group(); rb.position.set(0, .46, .14); torso.add(rb); const rt = toon(0xff63c3);
    CN(rb, rt, -.06, 0, 0, .05, .12, 0, -Math.PI / 2 + Math.PI); CN(rb, rt, .06, 0, 0, .05, .12, 0, Math.PI / 2 + Math.PI); S(rb, rt, 0, 0, 0, .035, .035, .035, 1.1); S(rb, acc2, 0, -.07, .0, .022, .022, .022, 0);
    // puffy sleeves, cyber left arm
    [1, -1].forEach((s, i) => { const a = arms[i]; CY(a.piv, mSleeve, 0, -.12, 0, .085, .075, .2, 1.07, 14); TR(a.piv, acc, 0, -.225, 0, .076, .011); S(a.piv, toon(0x3a1a5a), 0, -.04, 0, .1, .08, .1, 1.07); });
    const L = arms[0].fore; for (let i = 0; i < 3; i++) TR(L, acc2, 0, -.06 - i * .07, 0, .058 - i * .004, .009);
    BX(L, metal, .06, -.15, 0, .03, .2, .06, 1.1); BX(L, acc2, .082, -.15, 0, .008, .16, .02);
    const hp = new T.Mesh(new T.PlaneGeometry(.2, .13), holo(0x19f0ff, .35)); hp.position.set(.14, -.18, .08); hp.rotation.y = -.5; L.add(hp); floaters.push({ o: hp, kind: 'bobx', y0: -.18, amp: .012, ph: 0 });
    TR(L, acc2, 0, -.32, 0, .06, .01);
    TR(arms[1].fore, acc, 0, -.27, 0, .052, .012);
    // choker pendant
    S(torso, acc, 0, .5, .09, .022, .022, .022, 0);
    // holo wings
    [1, -1].forEach(s => { [[.8, .5], [.68, 1.05], [.52, 1.6]].forEach(([len, ang], i) => {
      const piv = new T.Group(); piv.position.set(s * .1, .44, -.19); piv.rotation.set(.15, s * .35, -s * ang); torso.add(piv);
      const c = new T.Mesh(new T.ConeGeometry(.09, len, 3), holo(i % 2 ? 0x19f0ff : 0xff2fa8, .55)); c.position.y = len / 2; c.scale.z = .08; piv.add(c);
      const c2 = new T.Mesh(new T.ConeGeometry(.045, len * .9, 3), holo(0xffffff, .7)); c2.position.y = len * .45; c2.scale.z = .06; piv.add(c2);
      floaters.push({ o: piv, kind: 'wing', base: s * .35, ph: i * .7 + (s > 0 ? 0 : 1.2), s });
    }); });
    // cat-ear headphones + visor
    const hb = new T.Mesh(new T.TorusGeometry(.33, .02, 6, 20, Math.PI), toon(0x1a1230)); hb.rotation.z = 0; hb.position.set(0, .05, 0); hb.rotation.y = Math.PI / 2; hb.rotation.x = 0; head.add(hb);
    [1, -1].forEach(s => {
      const cup = CY(head, toon(0x1a1230), s * .335, -.01, 0, .09, .09, .07, 1.08, 14); cup.rotation.z = Math.PI / 2; const ring = TR(head, acc, s * .375, -.01, 0, .055, .01, 0); ring.rotation.y = Math.PI / 2;
      const ear = CN(head, toon(0x1a1230), s * .26, .3, .02, .1, .2, 0, -s * .3 + 0, 1.08); ear.scale.z = .5; const ei = CN(head, acc, s * .262, .295, .045, .055, .13, 0, -s * .3, 0); ei.scale.z = .3;
      S(head, acc2, s * .3, .13, .12, .024, .024, .024, 0);
    });
    const vz = new T.Mesh(new T.PlaneGeometry(.17, .15), holo(0xff2fa8, .35)); vz.position.set(.12, -.03, .33); vz.rotation.y = .2; head.add(vz);
    const vr = new T.Mesh(new T.RingGeometry(.05, .058, 16), glow(0x19f0ff, 1.8)); vr.position.set(.12, -.03, .332); vr.rotation.y = .2; head.add(vr); floaters.push({ o: vr, kind: 'spin', sp: 1.5 });
    BX(head, acc, 0, .2, .275, .5, .028, .03).rotation.set(0, 0, 0);
    // hair: hime bangs, long back hair, long twin tails
    for (let i = -3; i <= 3; i++) lock(head, i * .085, .245, .215, .24, .065, -.25, 0);
    [1, -1].forEach(s => { lock(head, s * .3, -.1, .1, .6, .08, -.08, 0); CN(head, acc2, s * .3, -.43, .1, .045, .1, 0, Math.PI, 0); lock(head, s * .27, .0, .16, .4, .07, -.15, s * .1); });
    tails.push(clothChain(head, 0, -.04, -.27, 4, .3, .24, .07, mHair));
    [1, -1].forEach(s => tails.push(tailChain(head, s * .31, .15, -.14, 5, .33, .085, mHair, s * .3, acc2)));
    // pistols
    [P.handL, P.handR].forEach(h => {
      const g = new T.Group(); h.add(g);
      BX(g, toon(0x2a2a40), 0, -.12, .0, .07, .28, .1, 1.1); BX(g, acc, .037, -.12, 0, .008, .2, .06); BX(g, dark, 0, -.34, 0, .045, .17, .06, 1.1);
      BX(g, toon(0x2a2a40), 0, -.02, .02, .05, .1, .07, 1.1).rotation.x = .3; TR(g, acc, 0, -.4, 0, .045, .007); BX(g, acc, 0, -.43, 0, .03, .02, .03);
    });

  /* ================= VOLT: storm brawler ================= */
  } else {
    legs.forEach(({ g, sh, s }) => {
      BX(g, mJack, s * .085, -.12, 0, .07, .11, .1, 1.1); BX(g, dark, s * .085, -.075, 0, .075, .02, .105); TR(g, mJack, 0, -.2, 0, .09, .014);
      BX(sh, mJack, 0, .015, .06, .13, .13, .09, 1.08); BX(sh, dark, 0, .015, .105, .1, .03, .01);
      for (let i = 0; i < 4; i++) TR(sh, white, 0, -.12 - i * .065, 0, .068 - .022 * ((.12 + i * .065) / .46) + .007, .008);
      BX(sh, mBoot, 0, -.47, .06, .15, .14, .3, 1.07); CY(sh, dark, 0, -.4, 0, .075, .085, .1, 1.07); BX(sh, metal, 0, -.46, .2, .13, .09, .09, 1.1);
      BX(sh, acc, 0, -.535, .06, .155, .025, .32); BX(sh, dark, 0, -.5, .03, .157, .02, .02);
    });
    CY(body, dark, 0, .91, 0, .165, .195, .26, 1.06, 16);
    // belt with battery cells
    TR(body, dark, 0, 1.0, 0, .17, .025).scale.set(1, 1, 1);
    for (let i = 0; i < 6; i++) { const a = -1.2 + i * .48, c = CY(body, acc, Math.sin(a) * .175, 1.0, Math.cos(a) * .175, .018, .018, .06, 0, 8); c.rotation.set(0, 0, 0); }
    tails.push(clothChain(body, -.06, 1.0, -.18, 3, .15, .09, .02, toon(0xd9601a)), clothChain(body, .07, 1.0, -.18, 3, .13, .09, .02, toon(0xd9601a)));
    // abs
    for (let i = 0; i < 3; i++) { BX(torso, toon(0xb9835e), -.025, .0 + i * .035, .1, .02, .02, .01); BX(torso, toon(0xb9835e), .025, .0 + i * .035, .1, .02, .02, .01); }
    // sports top + cropped jacket
    const top = CY(torso, dark, 0, .4, 0, .2, .155, .2, 1.06, 16); top.scale.z = .72;
    [1, -1].forEach(s => { const p = BX(torso, mJack, s * .14, .4, .1, .1, .22, .05, 1.1); p.rotation.set(0, s * .25, s * .06); BX(torso, acc, s * .1, .4, .13, .012, .2, .01); });
    const bk = BX(torso, mJack, 0, .4, -.125, .4, .24, .05, 1.08); BX(torso, acc, 0, .32, -.152, .38, .02, .01);
    const bolt = BX(torso, acc, 0, .42, -.155, .04, .12, .01); bolt.rotation.z = .4; const bolt2 = BX(torso, acc, -.02, .35, -.155, .04, .08, .01); bolt2.rotation.z = -.4;
    CY(torso, mJack, 0, .6, -.02, .1, .125, .09, 1.07, 14); TR(torso, dark, 0, .64, -.02, .105, .012);
    // pauldron (right) + sleeves
    const pd = S(arms[1].piv, dark, -.03, .05, 0, .15, .09, .15, 1.07); TR(arms[1].piv, acc, -.03, .04, 0, .12, .012, 0);
    for (let i = 0; i < 3; i++) CN(arms[1].piv, mJack, -.1 - i * .0, .12 - i * .02, (i - 1) * .07, .035, .13, 0, 1.0 + 0, 1.1).rotation.set((i - 1) * .5, 0, 1.0);
    [0, 1].forEach(i => { TR(arms[i].piv, dark, 0, -.1, 0, .068, .014); TR(arms[i].piv, acc, 0, -.1 + .024, 0, .066, .008); });
    // generator backpack with tesla coils
    BX(torso, metal, 0, .3, -.2, .24, .3, .12, 1.08); BX(torso, dark, 0, .3, -.265, .18, .22, .02); for (let i = 0; i < 4; i++) BX(torso, acc, 0, .2 + i * .045, -.278, .14, .012, .01);
    [1, -1].forEach(s => { CY(torso, metal, s * .08, .52, -.2, .012, .035, .2, 1.1, 8); const orb = S(torso, acc, s * .08, .64, -.2, .04, .04, .04, 0); floaters.push({ o: orb, kind: 'pulse', s0: .04, ph: s }); TR(torso, acc, s * .08, .55, -.2, .04, .006); });
    // goggles, scar, plaster, fang
    const gm = toon(0x2a2a38); const band = new T.Mesh(new T.TorusGeometry(.325, .02, 6, 26), gm); band.rotation.x = Math.PI / 2; band.position.set(0, .22, 0); band.scale.set(1, 1, .92); head.add(band);
    [1, -1].forEach(s => { const g = CY(head, gm, s * .12, .27, .15, .085, .085, .08, 1.1, 14); g.rotation.x = Math.PI / 2 - .15; const ln = new T.Mesh(new T.CircleGeometry(.06, 14), acc); ln.position.set(s * .12, .275, .192); ln.rotation.x = -.15; head.add(ln);
      TR(head, dark, s * .318, -.08, .0, .028, .007, 0).rotation.y = Math.PI / 2; });
    BX(head, white, .17, -.1, .23, .08, .022, .012).rotation.set(0, .6, .6); BX(head, white, .17, -.1, .232, .08, .022, .012).rotation.set(0, .6, -.6);
    BX(head, toon(0xa04040), -.07, .0, .285, .012, .09, .01).rotation.z = .5;
    CN(head, white, .035, -.155, .262, .012, .035, 0, Math.PI, 0);
    // spiky hair, long front spikes, ponytail
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, c = CN(head, mHair, Math.cos(a) * .18, .27 + (i % 2) * .04, Math.sin(a) * .18 - .04, .095, .34 + (i % 3) * .06, Math.sin(a) * .8, -Math.cos(a) * .8); }
    for (let i = -2; i <= 2; i++) lock(head, i * .11, .26, .2, .28 + (i % 2 ? .08 : 0), .08, -.3, i * .2);
    [1, -1].forEach(s => { lock(head, s * .3, -.02, .06, .3, .075, -.05, s * .1); CN(head, mHair2, s * .3, -.18, .06, .04, .1, 0, Math.PI, 0); });
    tails.push(tailChain(head, 0, .12, -.3, 4, .2, .085, mHair, 0, acc));
    // gauntlets
    [P.foreL, P.foreR].forEach(f => {
      const g = CY(f, toon(0xff7a1f), 0, -.17, 0, .12, .14, .28, 1.07, 12);
      for (let i = 0; i < 3; i++) TR(f, acc, 0, -.08 - i * .09, 0, .125 + i * .007, .016);
      for (let i = 0; i < 3; i++) BX(f, dark, .13, -.1 - i * .06, 0, .03, .03, .07, 1.1);
      CY(f, metal, .1, .0, 0, .02, .02, .16, 1.1, 8);
      const fist = S(f, toon(0xff7a1f), 0, -.36, 0, .15, .14, .15, 1.07); for (let i = -1; i <= 1; i++) CN(f, metal, i * .07, -.34, .13, .025, .08, Math.PI / 2, 0, 1.1);
      S(f, acc, 0, -.36, .12, .05, .05, .05, 0);
    });
  }
  root.scale.setScalar(.88);
  root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { root, P, tails, floaters };
}
CH.forEach(c => { c.model = buildHeroine(c); c.model.root.visible = false; scene.add(c.model.root); c.maxHp = c.hp; c.energy = 0; c.cdE = 0; c.cdR = 0; c.rt = { phase: 0, t: Math.random() * 9, pose: 'idle', poseT: 0, poseDur: .3, poseIdx: 0 }; });

/* ============================ state ============================ */
const state = { mode: 'title', paused: false, score: 0, wave: 0, level: 1, xp: 0, combo: 0, comboT: 0, hs: 0, freeze: 0, slow: 0, shake: 0, fov: 0, dmgMul: 1, kills: 0 };
const p = { pos: v3(), push: v3(), vy: 0, yaw: 0, cur: 0, swapCd: 0, inv: 0, dashInv: 0, dashCd: 0, act: null, comboIdx: 0, comboT: 0, bufT: 0, shootCd: 0, shootT: 0, hand: 0, jumps: 2, ground: true, buff: 0, buffTick: 0, pe: 0, hurtFlash: 0, spd: 0, mv: v3() };
let camYaw = 0, camPitch = .38, camPos = v3(0, 6, -8), camLook = v3(), camShakeV = v3();
const enemies = [], eBolts = [], bullets = [], shards = [];
const wv = { queue: [], spawnCd: 0, inter: 0 };

/* ============================ input ============================ */
const keys = {}, queue = []; let mouseL = false, lockedOnce = false;
addEventListener('keydown', e => {
  if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return; keys[e.code] = true; queue.push(e.code);
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouseL = false; });
canvas.addEventListener('mousedown', e => {
  if (e.button === 0) mouseL = true; if (e.button === 2) queue.push('Dash');
  if (state.mode === 'play' && !state.paused && document.pointerLockElement !== canvas) tryLock();
});
addEventListener('mouseup', e => { if (e.button === 0) mouseL = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => {
  if (document.pointerLockElement === canvas) { camYaw -= e.movementX * .0028; camPitch = clamp(camPitch + e.movementY * .0022, -.25, 1.15); }
});
function tryLock() { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { }); } catch (e) { } }
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === canvas) { lockedOnce = true; }
  else if (lockedOnce && state.mode === 'play') { state.paused = true; $('pause').classList.add('on'); mouseL = false; }
});
$('pause').addEventListener('click', () => { state.paused = false; $('pause').classList.remove('on'); tryLock(); });
$('goBtn').addEventListener('click', startGame);
$('retry').addEventListener('click', () => { $('over').classList.remove('on'); startGame(); });

function camFwd() { return v3(Math.sin(camYaw), 0, Math.cos(camYaw)); }
function inputDir() {
  let f = 0, r = 0; if (keys.KeyW) f++; if (keys.KeyS) f--; if (keys.KeyD) r++; if (keys.KeyA) r--;
  const s = Math.sin(camYaw), c = Math.cos(camYaw), d = v3(s * f - c * r, 0, c * f + s * r);
  const l = d.length(); if (l > 0) d.multiplyScalar(1 / l); return { d, moving: l > 0 };
}

/* ============================ HUD ============================ */
const dmgBox = $('dmg'), barBox = $('bars');
(function buildHud() {
  const party = $('party'), roster = $('roster');
  CH.forEach((c, i) => {
    const k = hex(c.col);
    party.insertAdjacentHTML('beforeend', `<div class="card" id="c${i}" style="--k:${k}"><div class="por">${c.kanji}</div><div class="inf"><div class="nm"><span>${c.name}</span><b>[${i + 1}]</b></div><div class="bar"><i id="h${i}"></i></div><div class="bar en"><i id="n${i}" style="width:0"></i></div></div></div>`);
    roster.insertAdjacentHTML('beforeend', `<div style="--k:${k}"><b>${c.kanji} ${c.name}</b><p>${c.title}<br>${c.blurb}</p></div>`);
  });
})();
function dmgNum(pos, txt, cls) {
  if (dmgBox.childElementCount > 36) return;
  const v = pos.clone().project(camera); if (v.z > 1) return;
  const d = document.createElement('div'); d.className = 'dn ' + (cls || ''); d.textContent = txt;
  d.style.left = ((v.x * .5 + .5) * innerWidth + rnd(-14, 14)) + 'px'; d.style.top = ((-v.y * .5 + .5) * innerHeight) + 'px';
  dmgBox.appendChild(d); setTimeout(() => d.remove(), 800);
}
function pulseEl(el, cls, ms) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
function banner(a, b) { $('bn1').textContent = a; $('bn2').textContent = b || ''; pulseEl($('banner'), 'on'); }
function msg(t) { $('msg').textContent = t; pulseEl($('msg'), 'on'); }
function flashScr(a) { const f = $('flash'); f.style.transition = 'none'; f.style.opacity = a; void f.offsetWidth; f.style.transition = 'opacity .35s'; f.style.opacity = 0; }
function cutin(c, name) {
  const el = $('cutin'); el.style.setProperty('--cc', hex(c.col));
  $('ci1').textContent = c.name + ' ' + c.name; $('ci2').textContent = c.name; $('ci3').textContent = name;
  pulseEl(el, 'on'); pulseEl($('speed'), 'on'); flashScr(.6);
}
let lastCombo = 0;
function updHud() {
  CH.forEach((c, i) => {
    $('c' + i).className = 'card' + (i === p.cur ? ' on' : '') + (c.hp <= 0 ? ' dead' : '');
    $('h' + i).style.width = clamp(c.hp / c.maxHp * 100, 0, 100) + '%';
    $('n' + i).style.width = c.energy + '%';
  });
  const c = CH[p.cur], k = hex(c.col);
  const sE = $('sE'), sR = $('sR'), sD = $('sD');
  sE.style.setProperty('--k', k); sR.style.setProperty('--k', k);
  $('eL').textContent = c.eN; $('rL').textContent = c.rN;
  sE.querySelector('.cd').style.setProperty('--cd', clamp(c.cdE / c.eCd, 0, 1));
  sD.querySelector('.cd').style.setProperty('--cd', clamp(p.dashCd / .55, 0, 1));
  sR.style.setProperty('--en', c.energy / 100);
  sR.querySelector('.cd').style.setProperty('--cd', 0);
  sR.classList.toggle('rdy', c.energy >= 100);
  $('sA').style.setProperty('--k', k);
  $('wv').textContent = 'WAVE ' + state.wave;
  const left = enemies.filter(e => !e.dead).length + wv.queue.length;
  $('left').textContent = 'HOSTILES ' + left;
  $('score').textContent = 'SCORE ' + String(state.score).padStart(7, '0');
  const need = xpNeed();
  $('lvT').textContent = 'LV ' + state.level; $('xpB').style.width = (state.xp / need * 100) + '%';
  const cb = $('combo'); cb.classList.toggle('on', state.combo > 1);
  if (state.combo !== lastCombo) { $('cn').textContent = state.combo; if (state.combo > lastCombo) pulseEl($('cn'), 'pop'); lastCombo = state.combo; }
}
const xpNeed = () => 50 + state.level * 45;
function addXp(n) {
  state.xp += n;
  while (state.xp >= xpNeed()) {
    state.xp -= xpNeed(); state.level++; state.dmgMul = 1 + .09 * (state.level - 1);
    CH.forEach(c => { c.maxHp += 12; if (c.hp > 0) c.hp = Math.min(c.maxHp, c.hp + c.maxHp * .3); });
    banner('LEVEL UP', 'LV ' + state.level + '  //  DMG +9%  HP +12'); sfx.lvl(); ringFx(p.pos, 0xffd21f, 6, .8, true); burst(p.pos.clone().setY(1), 40, 0xffd21f, 8, 1, .5, 2);
  }
}

/* ============================ enemies ============================ */
const EDEF = {
  grunt: { hp: 58, dmg: 9, spd: 5.6, r: .6, cy: 1, xp: 8, score: 100 },
  drone: { hp: 36, dmg: 7, spd: 7, r: .65, cy: 0, xp: 12, score: 150 },
  brute: { hp: 260, dmg: 22, spd: 3.3, r: 1.1, cy: 1.6, xp: 40, score: 500 },
  boss: { hp: 1000, dmg: 28, spd: 3.8, r: 1.8, cy: 2.5, xp: 220, score: 3000 },
};
function buildEnemy(type, mats) {
  const g = new T.Group(), R = {};
  const M = (c, e) => { const m = toon(c, e || 0x000000, 1); m.userData.em = e || 0x000000; mats.push(m); return m; };
  if (type === 'drone') {
    const b = mk(G.ico, M(0x2a2a3a, 0x20040a), g, 0, 0, 0); b.scale.setScalar(.6);
    const rg = new T.Mesh(new T.TorusGeometry(.85, .06, 6, 24), solidGlow(0xff2a55, 1.6)); rg.rotation.x = Math.PI / 2; g.add(rg); R.ring = rg;
    const ey = new T.Mesh(G.sph, solidGlow(0xff2a55, 2)); ey.scale.setScalar(.22); ey.position.z = .5; g.add(ey); R.eye = ey;
    [1, -1].forEach(s => { mk(G.box, M(0x15151f), g, s * .75, 0, 0).scale.set(.3, .1, .3); });
    return { g, R };
  }
  const big = type === 'brute' || type === 'boss', s = type === 'boss' ? 2.3 : type === 'brute' ? 1.6 : 1;
  const col = type === 'boss' ? 0xff2fa8 : type === 'brute' ? 0xff9a1f : 0xff2a55;
  const body = new T.Group(); g.add(body); R.body = body;
  const legs = [1, -1].map(x => { const l = new T.Group(); l.position.set(x * .16, .8, 0); body.add(l); mk(G.box, M(0x1c1c2a), l, 0, -.4, 0).scale.set(.2, .8, .22); return l; });
  R.legL = legs[0]; R.legR = legs[1];
  mk(G.box, M(0x26263a, big ? 0x1a0408 : 0), body, 0, 1.15, 0).scale.set(.62, .7, .38);
  const core = new T.Mesh(G.box, solidGlow(col, 1.8)); core.scale.set(.18, .3, .05); core.position.set(0, 1.18, .2); body.add(core);
  const hd = mk(G.box, M(0x2a2a3a), body, 0, 1.72, 0); hd.scale.set(.34, .32, .34);
  const vs = new T.Mesh(G.box, solidGlow(col, 2.2)); vs.scale.set(.3, .07, .05); vs.position.set(0, 1.74, .18); body.add(vs); R.vis = vs;
  [1, -1].forEach(x => {
    const a = new T.Group(); a.position.set(x * .42, 1.4, 0); body.add(a); mk(G.box, M(0x26263a), a, 0, -.3, 0).scale.set(.16, .65, .16);
    mk(G.box, M(col === 0xff2a55 ? 0x3a1018 : 0x3a2a10, 0x100000), body, x * .44, 1.5, 0).scale.set(.3, .22, .4);
    if (x === -1) { R.armR = a; const bl = new T.Mesh(G.box, solidGlow(col, 2)); bl.scale.set(.06, .08, .9); bl.position.set(0, -.62, .45); a.add(bl); R.blade = bl; } else R.armL = a;
  });
  if (type === 'boss') for (let i = 0; i < 5; i++) { const c = mk(new T.ConeGeometry(.08, .5, 5), M(0x1c1c2a), body, (i - 2) * .12, 2.15, -.05); c.rotation.z = (i - 2) * -.25; }
  g.scale.setScalar(s);
  return { g, R };
}
function spawnEnemy(type, x, z) {
  const d = EDEF[type], hpm = 1 + .14 * (state.wave - 1), mats = [];
  const { g, R } = buildEnemy(type, mats);
  const e = { type, g, R, mats, pos: v3(x, type === 'drone' ? 3.2 : 0, z), kv: v3(), vy: 0, hp: d.hp * hpm, maxHp: d.hp * hpm, dmg: d.dmg * (1 + .06 * (state.wave - 1)), spd: d.spd * (1 + .015 * state.wave), r: d.r, cy: d.cy, state: 'chase', t: 0, cd: rnd(.5, 1.5), stun: 0, flash: 0, spawnT: .7, dead: false, showBar: 0, boss: type === 'boss', big: type === 'brute' || type === 'boss', strafe: Math.random() < .5 ? 1 : -1, sTimer: rnd(1, 3), baseScale: g.scale.x, volT: 4 };
  g.position.copy(e.pos); g.scale.setScalar(.01); scene.add(g);
  const bar = document.createElement('div'); bar.className = 'eb' + (e.boss ? ' boss' : ''); bar.innerHTML = '<i></i>'; barBox.appendChild(bar); e.bar = bar;
  pillarFx(e.pos, type === 'boss' ? 0xff2fa8 : 0xff2a55, 1.3, 40, .7); ringFx(e.pos, 0xff2a55, 3, .6);
  enemies.push(e); return e;
}
function spawnRing() { const a = rnd(0, TAU), r = ARENA - 4; return [Math.cos(a) * r, Math.sin(a) * r]; }
function startWave(n) {
  state.wave = n; const q = [];
  for (let i = 0; i < 3 + n + Math.max(0, n - 4); i++) q.push('grunt');
  for (let i = 0; i < (n >= 2 ? Math.floor(n / 2) + 1 : 0); i++) q.push('drone');
  for (let i = 0; i < (n >= 3 ? Math.floor((n - 1) / 3) : 0); i++) q.push('brute');
  q.sort(() => Math.random() - .5); if (n % 5 === 0) q.unshift('boss');
  wv.queue = q; wv.spawnCd = 1;
  banner('WAVE ' + n, n % 5 === 0 ? 'OVERSEER DETECTED' : 'ELIMINATE ALL HOSTILES');
}
function killEnemy(e) {
  if (e.dead) return; e.dead = true; scene.remove(e.g); disposeObj(e.g); e.bar.remove();
  const c = e.pos.clone(); c.y += e.cy;
  burst(c, e.big ? 90 : 40, e.type === 'drone' ? 0xff9a3c : 0xff2a55, e.big ? 16 : 11, .9, .6, 8);
  flashSphere(c, 0xffffff, e.big ? 3.5 : 1.8, .3); ringFx(e.pos, 0xff2a55, e.big ? 8 : 4, .5);
  state.kills++; state.score += Math.round(EDEF[e.type].score * (1 + state.combo * .02)); addXp(EDEF[e.type].xp);
  state.hs = Math.max(state.hs, e.big ? .14 : .06); state.shake = Math.max(state.shake, e.big ? .7 : .25); sfx.boom();
  if (Math.random() < (e.big ? 1 : .28)) { const m = new T.Mesh(new T.OctahedronGeometry(.28), solidGlow(0x2dff9a, 1.8)); m.position.copy(e.pos).setY(.8); scene.add(m); shards.push({ m, pos: m.position, vy: 7, t: 0 }); }
  if (e.boss) { flashScr(.8); banner('OVERSEER DOWN', 'SYSTEM BREACHED'); }
}
function enemyBolt(from, to, dmg, spd) {
  const d = to.clone().sub(from).normalize(), m = new T.Mesh(G.sph, solidGlow(0xff6a2a, 2.2)); m.scale.setScalar(.3); m.position.copy(from); scene.add(m);
  eBolts.push({ m, pos: m.position, vel: d.multiplyScalar(spd || 15), life: 4, dmg });
}
function updEnemy(e, dt) {
  if (e.dead) return;
  if (e.spawnT > 0) { e.spawnT -= dt; const k = 1 - Math.max(0, e.spawnT) / .7; e.g.scale.setScalar(e.baseScale * Math.max(.01, ease(k))); return; }
  e.flash -= dt; e.stun -= dt; e.showBar -= dt;
  const toP = player3().sub(e.pos); toP.y = 0; const dist = toP.length(); if (dist > .001) toP.multiplyScalar(1 / dist);
  // physics
  e.pos.x += e.kv.x * dt; e.pos.z += e.kv.z * dt; e.kv.multiplyScalar(Math.max(0, 1 - 8 * dt));
  if (e.type !== 'drone') { if (e.vy !== 0 || e.pos.y > 0) { e.vy -= 30 * dt; e.pos.y += e.vy * dt; if (e.pos.y <= 0) { e.pos.y = 0; if (e.vy < -8) { ringFx(e.pos, 0xffffff, 2, .3); burst(e.pos.clone().setY(.2), 10, 0xffffff, 5, .4, .3, 6); } e.vy = 0; } } }
  const airborne = e.type !== 'drone' && e.pos.y > .1;
  const R = e.R; let faceY = Math.atan2(toP.x, toP.z);
  if (e.stun > 0 || airborne) { /* stunned */ if (e.state === 'wind') { e.state = 'chase'; } }
  else if (e.type === 'drone') {
    e.t -= dt; e.cd -= dt; e.sTimer -= dt; if (e.sTimer < 0) { e.strafe *= -1; e.sTimer = rnd(1.5, 3.5); }
    const side = v3(-toP.z, 0, toP.x).multiplyScalar(e.strafe);
    let rad = dist > 13 ? 1 : dist < 8 ? -1 : 0;
    e.pos.addScaledVector(toP, rad * e.spd * dt).addScaledVector(side, e.spd * .6 * dt);
    e.pos.y = 3.2 + Math.sin(performance.now() / 400 + e.pos.x) * .4;
    if (e.state === 'chase' && e.cd <= 0 && dist < 22) { e.state = 'wind'; e.t = .5; }
    if (e.state === 'wind') { R.eye.scale.setScalar(.22 + (.5 - e.t) * .5); if (e.t <= 0) { enemyBolt(e.pos.clone(), player3().add(v3(0, 1, 0)), e.dmg, 17); e.state = 'chase'; e.cd = rnd(1.8, 3); R.eye.scale.setScalar(.22); sfx.zap(); } }
    R.ring.rotation.z += dt * 6;
  } else {
    e.cd -= dt; const reach = e.big ? 4.2 : 2.5;
    if (e.state === 'chase') {
      if (dist > (e.big ? 2.4 : 1.6)) { e.pos.x += toP.x * e.spd * dt; e.pos.z += toP.z * e.spd * dt; }
      const ph = performance.now() / (e.big ? 260 : 130); R.legL.rotation.x = Math.sin(ph) * .6; R.legR.rotation.x = -Math.sin(ph) * .6; R.armR.rotation.x = -.2; R.armL.rotation.x = Math.sin(ph) * .3;
      if (dist < reach && e.cd <= 0) { e.state = 'wind'; e.t = e.big ? .95 : .55; e.tele = null; if (e.big) { const m = new T.Mesh(G.disc, glow(0xff2a55, 1.4)); m.position.set(e.pos.x, .12, e.pos.z); m.scale.set(e.boss ? 8 : 5.5, 1, e.boss ? 8 : 5.5); scene.add(m); e.tele = m; } }
    } else if (e.state === 'wind') {
      e.t -= dt; const k = 1 - e.t / (e.big ? .95 : .55); R.armR.rotation.x = -2.6 * k; if (e.tele) e.tele.material.opacity = .25 + .35 * Math.sin(k * 30);
      faceY = Math.atan2(toP.x, toP.z);
      if (e.t <= 0) {
        if (e.big) {
          const rr = e.boss ? 8 : 5.5; ringFx(e.pos, 0xff2a55, rr, .45, true); burst(e.pos.clone().setY(.3), 30, 0xff6a2a, 10, .6, .5, 6); state.shake = Math.max(state.shake, .6); sfx.boom();
          if (dist < rr && p.pos.y < 1.2) hurtPlayer(e.dmg);
          if (e.boss) for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; enemyBolt(e.pos.clone().setY(1), e.pos.clone().add(v3(Math.cos(a), 1, Math.sin(a))), 9, 13); }
        } else {
          const f = v3(Math.sin(e.g.rotation.y), 0, Math.cos(e.g.rotation.y)); slashFx(e.pos.clone().setY(1.2).addScaledVector(f, .6), e.g.rotation.y, rnd(-.6, .6), 0xff2a55, .7, .2, 1);
          if (dist < 3.1) hurtPlayer(e.dmg);
        }
        if (e.tele) { scene.remove(e.tele); e.tele.material.dispose(); e.tele = null; }
        e.state = 'recover'; e.t = e.big ? .9 : .6; e.cd = e.big ? 2 : rnd(1, 1.8);
      }
    } else if (e.state === 'recover') { e.t -= dt; R.armR.rotation.x = lerp(R.armR.rotation.x, 0, 10 * dt); if (e.t <= 0) e.state = 'chase'; }
  }
  if (e.stun > 0 && e.tele) { scene.remove(e.tele); e.tele.material.dispose(); e.tele = null; }
  // separation
  for (const o of enemies) { if (o === e || o.dead) continue; const dx = e.pos.x - o.pos.x, dz = e.pos.z - o.pos.z, d2 = dx * dx + dz * dz, mr = e.r + o.r; if (d2 < mr * mr && d2 > .0001) { const d = Math.sqrt(d2), push = (mr - d) * .5; e.pos.x += dx / d * push; e.pos.z += dz / d * push; } }
  const rr = Math.hypot(e.pos.x, e.pos.z); if (rr > ARENA - 1) { e.pos.x *= (ARENA - 1) / rr; e.pos.z *= (ARENA - 1) / rr; }
  e.g.position.copy(e.pos);
  e.g.rotation.y += angDiff(e.g.rotation.y, faceY) * Math.min(1, 12 * dt);
  const fl = e.flash > 0, tele = e.state === 'wind';
  e.mats.forEach(m => { if (fl) { m.emissive.setHex(0xffffff); m.emissiveIntensity = 1; } else if (tele) { m.emissive.setHex(0xff1030); m.emissiveIntensity = .5 + .5 * Math.sin(performance.now() / 40); } else { m.emissive.setHex(m.userData.em); m.emissiveIntensity = 1; } });
  if (e.showBar > 0 || e.boss) {
    const v = e.pos.clone(); v.y += e.cy * 1.3 + (e.type === 'drone' ? 1 : .9) * (e.boss ? 2.2 : e.big ? 1.5 : 1); v.project(camera);
    if (v.z < 1) { e.bar.style.display = 'block'; e.bar.style.left = ((v.x * .5 + .5) * innerWidth) + 'px'; e.bar.style.top = ((-v.y * .5 + .5) * innerHeight) + 'px'; e.bar.firstChild.style.width = Math.max(0, e.hp / e.maxHp * 100) + '%'; } else e.bar.style.display = 'none';
  } else e.bar.style.display = 'none';
}
const player3 = () => p.pos.clone();

/* ============================ combat core ============================ */
function hurtEnemy(e, dmg, o) {
  if (e.dead || e.spawnT > 0) return; o = o || {};
  const crit = Math.random() < .18;
  const d = Math.round(dmg * state.dmgMul * (crit ? 1.7 : 1) * (p.buff > 0 ? 1.3 : 1));
  e.hp -= d; e.flash = .09; e.showBar = 3;
  if (o.dir) { const k = (o.kb || 0) * (e.big ? .3 : 1); e.kv.x += o.dir.x * k; e.kv.z += o.dir.z * k; }
  if (o.launch && e.type !== 'drone') { e.vy = o.launch * (e.big ? .35 : 1); e.stun = Math.max(e.stun, .9); }
  if (o.stun) e.stun = Math.max(e.stun, o.stun * (e.boss ? .35 : 1)); else if (!o.light && !e.big) e.stun = Math.max(e.stun, .2);
  const c = e.pos.clone(); c.y += e.cy;
  dmgNum(c.clone().setY(c.y + .8), d, crit ? 'crit' : '');
  const col = o.col || CH[p.cur].col; sparkDir(c, o.dir || v3(0, 1, 0), o.light ? 5 : 14, col, o.light ? 8 : 12, .4, .35);
  if (!o.light) { flashSphere(c, 0xffffff, .9, .12); state.hs = Math.max(state.hs, o.hs || .045); state.shake = Math.max(state.shake, o.shake || .12); sfx.hit(); }
  state.combo++; state.comboT = 3;
  const ch = CH[p.cur]; ch.energy = Math.min(100, ch.energy + (o.light ? 1.1 : o.en || 2.6));
  if (e.hp <= 0) killEnemy(e);
}
function hurtPlayer(d) {
  if (state.mode !== 'play' || p.inv > 0) return;
  if (p.dashInv > 0) { if (p.pe <= 0) { p.pe = 1.2; state.slow = .8; msg('PERFECT EVADE'); CH[p.cur].energy = Math.min(100, CH[p.cur].energy + 25); sfx.swap(); flashScr(.25); } return; }
  const ch = CH[p.cur]; ch.hp -= d; p.inv = .45; state.shake = Math.max(state.shake, .5); sfx.hurt();
  $('red').style.transition = 'none'; $('red').style.opacity = 1; void $('red').offsetWidth; $('red').style.transition = 'opacity .5s'; $('red').style.opacity = 0;
  dmgNum(p.pos.clone().setY(2.2), Math.round(d), 'me'); state.combo = 0;
  burst(p.pos.clone().setY(1.2), 14, 0xff2a55, 7, .5, .4, 6);
  if (ch.hp <= 0) {
    ch.hp = 0; ch.energy = 0; p.act = null;
    const alive = CH.findIndex(c => c.hp > 0);
    if (alive < 0) gameOver(); else { swapTo(alive, true); msg(ch.name + ' DOWN - ' + CH[alive].name + ' TAGS IN'); }
  }
}
function nearestEnemy(range, cone) {
  let best = null, bd = range * range; const f = camFwd();
  for (const e of enemies) {
    if (e.dead || e.spawnT > 0) continue;
    const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, d2 = dx * dx + dz * dz; if (d2 > bd) continue;
    if (cone != null) { const d = Math.sqrt(d2) || 1; if ((dx * f.x + dz * f.z) / d < cone) continue; }
    bd = d2; best = e;
  }
  return best;
}
function enemiesIn(center, radius) { return enemies.filter(e => !e.dead && e.spawnT <= 0 && Math.hypot(e.pos.x - center.x, e.pos.z - center.z) < radius + e.r); }
function dirTo(a, b) { const d = v3(b.x - a.x, 0, b.z - a.z); const l = d.length(); if (l < .001) return v3(Math.sin(p.yaw), 0, Math.cos(p.yaw)); return d.multiplyScalar(1 / l); }
function faceForAttack(range) {
  const t = nearestEnemy(range || 9); const inp = inputDir();
  let d; if (t) d = dirTo(p.pos, t.pos); else if (inp.moving) d = inp.d; else d = camFwd();
  p.yaw = Math.atan2(d.x, d.z); return { d, t };
}
function setPose(ch, name, dur, idx) { ch.rt.pose = name; ch.rt.poseT = dur; ch.rt.poseDur = dur; ch.rt.poseIdx = idx || 0; }
function chestPos(off) { const f = v3(Math.sin(p.yaw), 0, Math.cos(p.yaw)); return v3(p.pos.x + f.x * (off || 0), p.pos.y + 1.2, p.pos.z + f.z * (off || 0)); }

/* ---------- melee ---------- */
const COMBO = {
  kaze: [
    { dur: .26, hit: .08, dmg: 12, range: 3.6, arc: .1, lunge: 15, tilt: -.5, sw: 1, kb: 14 },
    { dur: .26, hit: .08, dmg: 12, range: 3.6, arc: .1, lunge: 15, tilt: .6, sw: -1, kb: 14 },
    { dur: .3, hit: .09, dmg: 15, range: 3.8, arc: .1, lunge: 18, tilt: 1.35, sw: 1, kb: 16 },
    { dur: .48, hit: .17, dmg: 32, range: 4.8, arc: -.3, lunge: 22, tilt: .1, sw: -1, kb: 26, launch: 9, big: true },
  ],
  volt: [
    { dur: .32, hit: .1, dmg: 22, range: 3.1, arc: -.1, lunge: 12, kb: 22 },
    { dur: .32, hit: .1, dmg: 22, range: 3.1, arc: -.1, lunge: 12, kb: 22 },
    { dur: .6, hit: .26, dmg: 42, range: 3.6, arc: -.3, lunge: 14, kb: 40, launch: 8, quake: true },
  ],
};
function meleeAttack(ch) {
  const list = COMBO[ch.id]; if (p.comboT <= 0) p.comboIdx = 0;
  const idx = p.comboIdx % list.length, sp = list[idx], rate = (ch.id === 'volt' && p.buff > 0) ? 1.45 : 1;
  const { d } = faceForAttack(9);
  p.push.copy(d).multiplyScalar(sp.lunge * (nearestEnemy(9) ? 1 : .6));
  const dur = sp.dur / rate; let did = false;
  setPose(ch, ch.id === 'kaze' ? 'swing' : 'punch', dur, idx);
  p.act = { name: 'atk', t: 0, dur, lock: false, upd(dt, a) {
    if (!did && a.t >= sp.hit / rate) {
      did = true; sfx.slash();
      const f = v3(Math.sin(p.yaw), 0, Math.cos(p.yaw)), cen = chestPos(.9); let hit = 0;
      if (ch.id === 'kaze') { slashFx(cen, p.yaw, sp.tilt, sp.big ? 0xffffff : 0x19f0ff, sp.big ? 1.6 : 1.1, .22, sp.sw); if (sp.big) { slashFx(cen, p.yaw, -sp.tilt + .9, 0x19f0ff, 1.3, .28, -1); slashFx(cen, p.yaw, 1.45, 0x19f0ff, 1.3, .28, 1); } }
      else { flashSphere(cen.clone().addScaledVector(f, .8), 0xffd21f, 1.1, .14); }
      for (const e of enemies) {
        if (e.dead || e.spawnT > 0) continue;
        const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, dd = Math.hypot(dx, dz); if (dd > sp.range + e.r) continue;
        if (dd > 1.2 && (dx * f.x + dz * f.z) / dd < sp.arc) continue;
        hurtEnemy(e, sp.dmg, { dir: dirTo(p.pos, e.pos), kb: sp.kb, launch: sp.launch, hs: sp.big || sp.quake ? .1 : .05, shake: sp.big || sp.quake ? .4 : .14 }); hit++;
      }
      if (sp.quake) { const q = p.pos.clone().addScaledVector(f, 1.8); ringFx(q, 0xffd21f, 6, .45, true); ringFx(q, 0xffffff, 3.5, .3); burst(q.clone().setY(.3), 40, 0xffd21f, 11, .7, .5, 8); state.shake = Math.max(state.shake, .5); sfx.boom(); for (const e of enemiesIn(q, 5)) hurtEnemy(e, 14, { dir: dirTo(q, e.pos), kb: 22, light: false }); }
      if (!hit && ch.id === 'kaze') state.shake = Math.max(state.shake, .04);
    }
  }, end() { p.comboIdx = idx + 1; p.comboT = .55; } };
}

/* ---------- Nova gun ---------- */
function aimDir3() {
  const f = camFwd(); const t = nearestEnemy(30, .88);
  const o = chestPos(.5);
  if (t) { const c = t.pos.clone(); c.y += t.cy; const d = c.sub(o).normalize(); return { d, t }; }
  return { d: f, t: null };
}
function novaFire(ch) {
  const { d } = aimDir3(); p.yaw = Math.atan2(d.x, d.z);
  const side = v3(-Math.cos(p.yaw), 0, Math.sin(p.yaw)).multiplyScalar(p.hand ? .32 : -.32); p.hand ^= 1;
  const o = chestPos(.7).add(side);
  const dd = d.clone(); dd.x += rnd(-.015, .015); dd.y += rnd(-.01, .01); dd.normalize();
  const m = new T.Mesh(G.box, solidGlow(0xff4fb8, 2.4)); m.scale.set(.07, .07, .9); m.position.copy(o); m.lookAt(o.clone().add(dd)); scene.add(m);
  bullets.push({ m, pos: m.position, vel: dd.clone().multiplyScalar(62), life: .75, dir: dd });
  burst(o, 4, 0xff4fb8, 4, .15, .3, 0); flashSphere(o, 0xffffff, .22, .06); sfx.shot();
  setPose(ch, 'shoot', .22, p.hand); p.shootCd = p.buff > 0 ? .07 : .105; p.shootT = .3; state.shake = Math.max(state.shake, .03);
}
function updBullets(dt) {
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i]; b.life -= dt; b.pos.addScaledVector(b.vel, dt);
    P(b.pos.x, b.pos.y, b.pos.z, 0, 0, 0, .18, .5, colorMul(0xff4fb8, 1.4), 0);
    let dead = b.life <= 0 || b.pos.y < 0;
    if (!dead) for (const e of enemies) {
      if (e.dead || e.spawnT > 0) continue;
      const dx = e.pos.x - b.pos.x, dy = e.pos.y + e.cy - b.pos.y, dz = e.pos.z - b.pos.z;
      if (dx * dx + dy * dy + dz * dz < (e.r + .45) ** 2) { hurtEnemy(e, 8, { dir: b.dir, kb: 5, light: true, col: 0xff4fb8 }); dead = true; break; }
    }
    if (dead) { burst(b.pos, 3, 0xff4fb8, 5, .2, .25, 0); scene.remove(b.m); bullets.splice(i, 1); }
  }
}

/* ---------- skills ---------- */
CH[0].eCd = 3.5; CH[1].eCd = 5; CH[2].eCd = 6;
function startAct(a) { p.act = a; }
function skillE(ch) {
  if (ch.cdE > 0 || (p.act && p.act.name === 'ult')) return; ch.cdE = ch.eCd; p.bufT = 0;
  if (ch.id === 'kaze') {
    const tgt = nearestEnemy(18); const inp = inputDir();
    let dir = tgt ? dirTo(p.pos, tgt.pos) : (inp.moving ? inp.d : camFwd()); let dist = tgt ? Math.min(Math.hypot(tgt.pos.x - p.pos.x, tgt.pos.z - p.pos.z) + 2.5, 16) : 10;
    p.yaw = Math.atan2(dir.x, dir.z); p.dashInv = .3; const hit = new Set(); let moved = 0, gh = 0; setPose(ch, 'dash', .3); sfx.dash();
    flashSphere(chestPos(0), 0x19f0ff, 1.8, .2);
    startAct({ name: 'skill', t: 0, dur: .2, lock: true, upd(dt, a) {
      const step = dist / .2 * dt; p.pos.addScaledVector(dir, step); moved += step; p.vy = 0; gh -= dt;
      if (gh <= 0) { ghostFx(p.pos, p.yaw, 0x19f0ff); gh = .035; }
      burst(chestPos(0), 3, 0x19f0ff, 3, .3, .5, 0);
      for (const e of enemies) if (!e.dead && e.spawnT <= 0 && !hit.has(e) && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < e.r + 2.2) { hit.add(e); hurtEnemy(e, 34, { dir, kb: 20, hs: .08, shake: .3, stun: .5, en: 6 }); slashFx(e.pos.clone().setY(1.2 + e.cy * .3), Math.atan2(dir.x, dir.z) + rnd(-.5, .5), rnd(-1.3, 1.3), 0xffffff, 1.2, .2, rnd(-1, 1)); }
    }, end() {
      const b = p.pos.clone().setY(1.2); slashFx(b, p.yaw, .9, 0x19f0ff, 1.4, .25, 1); slashFx(b, p.yaw, -.9, 0xffffff, 1.4, .25, -1); ringFx(p.pos, 0x19f0ff, 4, .35); p.vy = 0;
    } });
  } else if (ch.id === 'nova') {
    const { d } = aimDir3(); p.yaw = Math.atan2(d.x, d.z); setPose(ch, 'shoot', .7, 0);
    startAct({ name: 'skill', t: 0, dur: .6, lock: true, fired: false, upd(dt, a) {
      const o = chestPos(.9);
      if (a.t < .3) { const r = 1.6 * (1 - a.t / .3); for (let i = 0; i < 3; i++) { const an = rnd(0, TAU); P(o.x + Math.cos(an) * r, o.y + Math.sin(an) * r, o.z, 0, 0, 0, .1, .6, colorMul(0xff2fa8, 2), 0); } p.yaw = Math.atan2(camFwd().x, camFwd().z); }
      else if (!a.fired) {
        a.fired = true; const dd = aimDir3().d; p.yaw = Math.atan2(dd.x, dd.z); const s = chestPos(.9), end = s.clone().addScaledVector(dd, 42);
        beamFx(s, end, 0xff2fa8, 1.5, .35); flashSphere(s, 0xffffff, 2, .2); ringFx(p.pos, 0xff2fa8, 5, .4); state.shake = Math.max(state.shake, .6); state.hs = .07; sfx.boom(); flashScr(.25);
        p.push.copy(dd).setY(0).multiplyScalar(-14);
        for (const e of enemies) {
          if (e.dead || e.spawnT > 0) continue; const c = e.pos.clone(); c.y += e.cy; const rel = c.clone().sub(s), t = rel.dot(dd); if (t < 0 || t > 42) continue;
          if (rel.clone().addScaledVector(dd, -t).length() < e.r + 1.1) { hurtEnemy(e, 62, { dir: dd, kb: 26, hs: .09, shake: .3, stun: .8, en: 8 }); flashSphere(c, 0xff2fa8, 2, .25); }
        }
      }
    } });
  } else {
    setPose(ch, 'cast', .35); p.vy = 13; p.ground = false; sfx.dash();
    startAct({ name: 'skill', t: 0, dur: 1.2, lock: true, phase: 0, upd(dt, a) {
      if (a.phase === 0) { burst(p.pos.clone().setY(.5), 2, 0xffd21f, 4, .3, .5, 0); if (a.t > .28 || p.vy < 0) { a.phase = 1; p.vy = -48; setPose(ch, 'slamdown', 1); } }
      else if (a.phase === 1) { p.vy = Math.min(p.vy, -48); P(p.pos.x, p.pos.y + 1, p.pos.z, 0, 0, 0, .25, 1.2, colorMul(0xffd21f, 2), 0); if (p.pos.y <= .02) {
        a.phase = 2; a.t = a.dur - .25; const c = p.pos.clone(); ringFx(c, 0xffd21f, 9, .55, true); ringFx(c, 0xffffff, 6, .35); ringFx(c, 0xff7a1f, 11, .7); burst(c.clone().setY(.3), 80, 0xffd21f, 16, .9, .7, 10); flashSphere(c.clone().setY(1), 0xffd21f, 5, .3);
        state.shake = 1.1; state.hs = .12; flashScr(.45); sfx.boom();
        for (let i = 0; i < 10; i++) { const an = i / 10 * TAU; boltFx(c.clone().setY(.2), c.clone().add(v3(Math.cos(an) * 8, .3, Math.sin(an) * 8)), 0xffd21f, .25, .6); }
        for (const e of enemiesIn(c, 8.5)) hurtEnemy(e, 52, { dir: dirTo(c, e.pos), kb: 36, launch: 10, stun: 1.3, hs: .1, shake: .5, en: 6 });
      } }
    }, end() { p.vy = 0; } });
  }
}
function skillR(ch) {
  if (ch.energy < 100 || p.act && p.act.name === 'ult') return;
  ch.energy = 0; state.freeze = .42; cutin(ch, ch.rN); sfx.ult(); p.inv = 3; p.bufT = 0;
  if (ch.id === 'kaze') {
    setPose(ch, 'swing', 1.6, 0); let nxt = 0, n = 0;
    startAct({ name: 'ult', t: 0, dur: 1.75, lock: true, upd(dt, a) {
      state.fov = 8; nxt -= dt;
      if (nxt <= 0 && a.t < 1.4) {
        nxt = .105; const live = enemies.filter(e => !e.dead && e.spawnT <= 0 && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 24);
        let cen;
        if (live.length) { const e = live[(Math.random() * live.length) | 0]; const an = rnd(0, TAU); ghostFx(p.pos, p.yaw, 0x19f0ff); p.pos.set(e.pos.x + Math.cos(an) * 2, 0, e.pos.z + Math.sin(an) * 2); p.yaw = Math.atan2(e.pos.x - p.pos.x, e.pos.z - p.pos.z); cen = e;
          hurtEnemy(e, 24, { dir: dirTo(p.pos, e.pos), kb: 10, stun: .5, hs: .02, shake: .18, light: false, en: 0 }); }
        else { const an = rnd(0, TAU); p.pos.set(Math.cos(an) * rnd(2, 10), 0, Math.sin(an) * rnd(2, 10)); }
        const c = p.pos.clone().setY(1.3); slashFx(c, rnd(0, TAU), rnd(-1.5, 1.5), n % 2 ? 0xffffff : 0x19f0ff, rnd(1.1, 1.8), .2, rnd(-1.4, 1.4)); sfx.slash(); n++;
        if (cen) slashFx(cen.pos.clone().setY(1.3), rnd(0, TAU), rnd(-1.5, 1.5), 0xffffff, 1.5, .2, 1);
      }
      if (!a.fin && a.t >= 1.4) { a.fin = true; const c = p.pos.clone(); flashScr(.7); state.shake = 1; state.hs = .15; ringFx(c, 0x19f0ff, 14, .6, true); ringFx(c, 0xffffff, 9, .4); flashSphere(c.clone().setY(1.2), 0xffffff, 6, .35); for (let i = 0; i < 5; i++) slashFx(c.clone().setY(1.4), i * 1.26, i * .6 - 1.2, i % 2 ? 0x19f0ff : 0xffffff, 3.4, .4, 1.4); burst(c.clone().setY(1), 100, 0x19f0ff, 18, 1, .7, 6); sfx.boom();
        for (const e of enemiesIn(c, 12)) hurtEnemy(e, 85, { dir: dirTo(c, e.pos), kb: 34, launch: 10, stun: 1.2, hs: .12, shake: .5, en: 0 }); }
    }, end() { p.inv = Math.max(p.inv, .5); } });
  } else if (ch.id === 'nova') {
    setPose(ch, 'cast', 2.4); const { d } = aimDir3(); const ne = nearestEnemy(30); let cen = p.pos.clone().addScaledVector(d, 12);
    if (ne) { let best = ne, bn = -1; for (const e of enemies) { if (e.dead) continue; const n = enemiesIn(e.pos, 6).length; if (n > bn) { bn = n; best = e; } } cen = best.pos.clone().setY(0); }
    const R = 8; for (let i = 0; i < 2; i++) { const c = new T.Mesh(G.ring, glow(0xff2fa8, 1.6)); c.position.copy(cen).setY(.15); c.scale.set(R * (1 - i * .35), 1, R * (1 - i * .35)); addFx(c, 2.2, (k, o) => { o.material.opacity = .5 + .4 * Math.sin(k * 40); o.rotation.y = k * 3 * (i ? -1 : 1); }); }
    for (let i = 0; i < 20; i++) {
      const t = .45 + i * .095, a = rnd(0, TAU), r = Math.sqrt(Math.random()) * R, tp = v3(cen.x + Math.cos(a) * r, 0, cen.z + Math.sin(a) * r);
      sched(t, () => {
        pillarFx(tp, 0xff2fa8, 1.1, 60, .22); ringFx(tp, 0xff2fa8, 4.2, .4, true); ringFx(tp, 0xffffff, 2.2, .25); flashSphere(tp.clone().setY(.8), 0xffffff, 2.4, .2); burst(tp.clone().setY(.4), 22, 0xff4fb8, 11, .6, .5, 9); sfx.boom(); state.shake = Math.max(state.shake, .4);
        for (const e of enemiesIn(tp, 4)) hurtEnemy(e, 38, { dir: dirTo(tp, e.pos), kb: 20, stun: .6, hs: .03, shake: .2, en: 0 });
      });
    }
    startAct({ name: 'ult', t: 0, dur: 2.5, lock: true, upd(dt, a) { const o = p.pos.clone().setY(2.6); P(o.x + rnd(-.4, .4), o.y, o.z + rnd(-.4, .4), 0, 4, 0, .5, .7, colorMul(0xff2fa8, 2), 0); if (Math.random() < .6) { const e1 = p.pos.clone().add(v3(rnd(-3, 3), 0, rnd(-3, 3))); pillarFx(e1, 0xff2fa8, .12, 3, .15); } }, end() { p.inv = .5; } });
  } else {
    setPose(ch, 'cast', 1, 0);
    startAct({ name: 'ult', t: 0, dur: 1, lock: true, upd(dt, a) { burst(p.pos.clone().setY(1.3), 3, 0xffd21f, 6, .4, .5, 0); if (Math.random() < .5) boltFx(p.pos.clone().setY(.1), p.pos.clone().add(v3(rnd(-3, 3), rnd(1, 4), rnd(-3, 3))), 0xffd21f, .12, .4); state.fov = 10;
      if (!a.fin && a.t > .6) { a.fin = true; p.buff = 9; flashScr(.5); ringFx(p.pos, 0xffd21f, 12, .6, true); ringFx(p.pos, 0xffffff, 7, .4); state.shake = .8; sfx.boom(); for (const e of enemiesIn(p.pos, 10)) hurtEnemy(e, 30, { dir: dirTo(p.pos, e.pos), kb: 30, stun: .6, en: 0 }); } }, end() { p.inv = .4; } });
  }
}
function updBuff(dt) {
  if (p.buff <= 0) return; p.buff -= dt; p.buffTick -= dt;
  if (CH[p.cur].id === 'volt') {
    if (Math.random() < .7) P(p.pos.x + rnd(-.5, .5), p.pos.y + rnd(.2, 2), p.pos.z + rnd(-.5, .5), rnd(-1, 1), rnd(1, 3), rnd(-1, 1), .4, .5, colorMul(0xffd21f, 2), 0);
    if (p.buffTick <= 0) {
      p.buffTick = .2; const near = enemies.filter(e => !e.dead && e.spawnT <= 0 && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 12).sort((a, b) => a.pos.distanceToSquared(p.pos) - b.pos.distanceToSquared(p.pos)).slice(0, 3);
      near.forEach(e => { boltFx(chestPos(0).add(v3(0, .3, 0)), e.pos.clone().setY(e.pos.y + e.cy), 0xffd21f, .14, .6); hurtEnemy(e, 14, { light: true, stun: .15, dir: dirTo(p.pos, e.pos), kb: 4, col: 0xffd21f }); sfx.zap(); });
    }
  }
}

/* ---------- dash / swap ---------- */
function doDash() {
  if (p.dashCd > 0 || (p.act && (p.act.name === 'ult' || p.act.name === 'skill' && p.act.lock && CH[p.cur].id !== 'volt'))) return;
  const inp = inputDir(), d = inp.moving ? inp.d : v3(Math.sin(p.yaw), 0, Math.cos(p.yaw));
  p.act = null; p.dashCd = .55; p.dashInv = .28; p.yaw = Math.atan2(d.x, d.z); p.push.copy(d).multiplyScalar(36); p.comboIdx = 0; p.comboT = 0;
  setPose(CH[p.cur], 'dash', .28); sfx.dash(); ghostFx(p.pos, p.yaw, CH[p.cur].col); ringFx(p.pos, CH[p.cur].col, 2.5, .3);
  burst(p.pos.clone().setY(.2), 12, CH[p.cur].col, 6, .35, .4, 4);
  p.dashT = .2;
}
function swapTo(i, forced) {
  if (i === p.cur || CH[i].hp <= 0) return; if (!forced && p.swapCd > 0) return; if (!forced && p.act && p.act.name === 'ult') return;
  CH[p.cur].model.root.visible = false; p.cur = i; const c = CH[i]; c.model.root.visible = true;
  p.act = null; p.swapCd = .8; p.inv = Math.max(p.inv, .5); p.comboIdx = 0; p.comboT = 0; p.buff = c.id === 'volt' ? p.buff : p.buff;
  pLight.color.setHex(c.col); sfx.swap();
  const pos = p.pos.clone().setY(1); ringFx(p.pos, c.col, 6, .5, true); ringFx(p.pos, 0xffffff, 3, .3); pillarFx(p.pos, c.col, 1.6, 30, .45); burst(pos, 50, c.col, 12, .7, .6, 4); flashSphere(pos, 0xffffff, 2.2, .2);
  setPose(c, 'cast', .35);
  for (const e of enemiesIn(p.pos, 6)) hurtEnemy(e, 10, { dir: dirTo(p.pos, e.pos), kb: 26, stun: .5, hs: .04, col: c.col, en: 0 });
  banner0(c);
}
function banner0(c) { msg(c.name + ' // ' + c.title); }
function cycle() { for (let k = 1; k <= 3; k++) { const i = (p.cur + k) % 3; if (CH[i].hp > 0) { swapTo(i); return; } } }

/* ============================ player update ============================ */
function updPlayer(dt) {
  const ch = CH[p.cur], inp = inputDir();
  if (keys.ArrowLeft) camYaw += 2.4 * dt; if (keys.ArrowRight) camYaw -= 2.4 * dt;
  if (keys.ArrowUp) camPitch = clamp(camPitch - 1.5 * dt, -.25, 1.15); if (keys.ArrowDown) camPitch = clamp(camPitch + 1.5 * dt, -.25, 1.15);
  // queued key presses
  for (const k of queue.splice(0)) {
    if (k === 'KeyM') { muted = !muted; $('mute').textContent = '[M] SOUND ' + (muted ? 'OFF' : 'ON'); }
    if (state.mode !== 'play') { if (k === 'Digit1') swapTo(0, true); if (k === 'Digit2') swapTo(1, true); if (k === 'Digit3') swapTo(2, true); continue; }
    if (k === 'Digit1') swapTo(0); else if (k === 'Digit2') swapTo(1); else if (k === 'Digit3') swapTo(2); else if (k === 'KeyQ' || k === 'Tab') cycle();
    else if (k === 'KeyE') skillE(ch); else if (k === 'KeyR') skillR(ch);
    else if (k === 'ShiftLeft' || k === 'ShiftRight' || k === 'Dash') doDash();
    else if (k === 'Space' && p.jumps > 0 && !(p.act && p.act.lock)) { p.vy = p.ground ? 11.5 : 10; p.jumps--; p.ground = false; burst(p.pos.clone().setY(.1), 8, ch.col, 4, .3, .35, 3); }
  }
  if (mouseL && ch.id !== 'nova') p.bufT = .22; else if (mouseL) p.bufT = .1;
  // timers
  p.swapCd -= dt; p.inv -= dt; p.dashInv -= dt; p.dashCd -= dt; p.comboT -= dt; p.bufT -= dt; p.shootCd -= dt; p.shootT -= dt; p.pe -= dt; p.dashT = (p.dashT || 0) - dt;
  CH.forEach((c, i) => { c.cdE = Math.max(0, c.cdE - dt * (i === p.cur ? 1 : .5)); if (i !== p.cur && c.hp > 0) { c.hp = Math.min(c.maxHp, c.hp + c.maxHp * .015 * dt); c.energy = Math.min(100, c.energy + 1.5 * dt); } });
  // act
  if (p.act) { p.act.t += dt; if (p.act.upd) p.act.upd(dt, p.act); if (p.act && p.act.t >= p.act.dur) { const a = p.act; p.act = null; if (a.end) a.end(a); } }
  // actions
  if (!p.act && state.mode === 'play') {
    if (ch.id === 'nova') { if (mouseL && p.shootCd <= 0) novaFire(ch); }
    else if (p.bufT > 0) { p.bufT = 0; meleeAttack(ch); }
  }
  // movement
  const locked = p.act && p.act.lock;
  let spd = ch.speed * (ch.id === 'nova' && p.shootT > 0 ? .7 : 1) * (p.buff > 0 && ch.id === 'volt' ? 1.2 : 1) * (p.act && p.act.name === 'atk' ? .45 : 1);
  const target = (!locked && inp.moving) ? inp.d.clone().multiplyScalar(spd) : v3();
  const acc = 1 - Math.exp(-(p.ground ? 16 : 7) * dt); p.mv.lerp(target, acc);
  if (!locked) { p.pos.x += p.mv.x * dt; p.pos.z += p.mv.z * dt; }
  p.pos.addScaledVector(p.push, dt); p.push.multiplyScalar(Math.max(0, 1 - 9 * dt));
  // vertical
  if (!(p.act && p.act.name === 'skill' && ch.id === 'kaze')) { p.vy -= 34 * dt; p.pos.y += p.vy * dt; }
  if (p.pos.y <= 0) { if (!p.ground && p.vy < -6) { burst(p.pos.clone().setY(.1), 6, ch.col, 3, .25, .3, 2); } p.pos.y = 0; p.vy = 0; p.ground = true; p.jumps = 2; } else p.ground = false;
  const rr = Math.hypot(p.pos.x, p.pos.z); if (rr > ARENA - 1.2) { p.pos.x *= (ARENA - 1.2) / rr; p.pos.z *= (ARENA - 1.2) / rr; }
  // enemy push
  for (const e of enemies) { if (e.dead || e.spawnT > 0) continue; const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z, d2 = dx * dx + dz * dz, mr = e.r + .5; if (p.pos.y < 1.5 && d2 < mr * mr && d2 > .0001) { const d = Math.sqrt(d2), pu = (mr - d) * .6; p.pos.x += dx / d * pu; p.pos.z += dz / d * pu; } }
  // facing
  const ms = Math.hypot(p.mv.x, p.mv.z); p.spd = ms;
  if (ch.id === 'nova' && (p.shootT > 0 || (p.act && p.act.name === 'skill'))) { if (!(p.act && p.act.fired)) { const f = camFwd(); p.yaw += angDiff(p.yaw, Math.atan2(f.x, f.z)) * Math.min(1, 25 * dt); } }
  else if (!locked && !p.act && ms > .5) p.yaw += angDiff(p.yaw, Math.atan2(p.mv.x, p.mv.z)) * Math.min(1, 16 * dt);
  // buff
  updBuff(dt);
  // combo timeout
  state.comboT -= dt; if (state.comboT <= 0) state.combo = 0;
  // model
  CH.forEach((c, i) => { if (c.model.root.visible || i === p.cur) {
    const r = c.model.root; r.position.copy(p.pos); r.rotation.y = p.yaw; animateChar(c, dt, i === p.cur ? ms : 0);
  } });
  const col = CH[p.cur].col; pLight.position.set(p.pos.x, 3, p.pos.z); pLight.intensity = .7 + (p.buff > 0 ? 1.5 : 0);
  if (p.inv > 0 && p.act && p.act.name === 'ult') { /* flicker */ }
  CH[p.cur].model.root.visible = !(p.inv > 0 && p.inv < 3 && !(p.act && p.act.name === 'ult') && Math.floor(performance.now() / 50) % 2 && p.inv < .45 && p.dashInv <= 0);
}
function animateChar(c, dt, spd) {
  const m = c.model, P = m.P, rt = c.rt; rt.t += dt;
  const k = clamp(spd / 8, 0, 1.2), air = !p.ground && c === CH[p.cur];
  rt.phase += dt * (spd * 1.05 + 1); const s = Math.sin(rt.phase);
  P.legL.rotation.x = s * .9 * k; P.legR.rotation.x = -s * .9 * k;
  P.shinL.rotation.x = Math.max(0, -s) * 1 * k; P.shinR.rotation.x = Math.max(0, s) * 1 * k;
  P.armL.rotation.set(-s * .8 * k + .08, 0, .14); P.armR.rotation.set(s * .8 * k + .08, 0, -.14);
  P.foreL.rotation.x = -.35; P.foreR.rotation.x = -.35;
  P.torso.rotation.set(.12 * k, 0, 0); P.head.rotation.set(0, 0, 0);
  m.root.children[0].position.y = Math.abs(Math.cos(rt.phase)) * .05 * k + Math.sin(rt.t * 2) * .008;
  if (air) { P.legL.rotation.x = .6; P.legR.rotation.x = -.3; P.shinL.rotation.x = .9; P.shinR.rotation.x = .2; P.armL.rotation.z = .6; P.armR.rotation.z = -.6; }
  if (rt.poseT > 0) {
    rt.poseT -= dt; const pr = clamp(1 - rt.poseT / rt.poseDur, 0, 1), i = rt.poseIdx, sg = i % 2 ? -1 : 1;
    switch (rt.pose) {
      case 'swing': { const e = ease(pr); P.armR.rotation.set(lerp(-2.7, .3, e), 0, -.14); P.foreR.rotation.x = lerp(-.2, -.1, pr); P.armL.rotation.set(-.4, 0, .5); P.torso.rotation.y = lerp(.7, -.7, e) * sg; P.torso.rotation.z = Math.sin(pr * Math.PI) * .2 * sg; P.torso.rotation.x = .25; break; }
      case 'punch': { const e = pr < .4 ? pr / .4 : 1 - (pr - .4) / .6 * .4; const a = sg > 0 ? P.armR : P.armL, f = sg > 0 ? P.foreR : P.foreL, o = sg > 0 ? P.armL : P.armR, of = sg > 0 ? P.foreL : P.foreR; a.rotation.set(lerp(-.4, -1.6, e), 0, 0); f.rotation.x = lerp(-1.6, -.05, e); o.rotation.set(-.8, 0, 0); of.rotation.x = -1.3; P.torso.rotation.y = lerp(-.5, .5, e) * sg; P.torso.rotation.x = .3; break; }
      case 'shoot': { const rec = Math.exp(-pr * 6) * .25, hl = i ? 1 : 0; P.armL.rotation.set(-1.5 - (hl ? rec : 0), 0, .08); P.armR.rotation.set(-1.5 - (hl ? 0 : rec), 0, -.08); P.foreL.rotation.x = -.05; P.foreR.rotation.x = -.05; P.torso.rotation.set(-.08, 0, 0); break; }
      case 'cast': { P.armL.rotation.set(-2.8, 0, .5); P.armR.rotation.set(-2.8, 0, -.5); P.foreL.rotation.x = -.2; P.foreR.rotation.x = -.2; P.head.rotation.x = -.3; P.torso.rotation.x = -.15; break; }
      case 'dash': { P.torso.rotation.x = .7; P.armL.rotation.set(1.1, 0, .2); P.armR.rotation.set(1.1, 0, -.2); P.legL.rotation.x = .9; P.legR.rotation.x = -.9; break; }
      case 'slamdown': { P.armL.rotation.set(-.2, 0, .2); P.armR.rotation.set(-.2, 0, -.2); P.torso.rotation.x = .8; P.legL.rotation.x = .5; P.legR.rotation.x = .5; break; }
    }
  } else if (c.id === 'nova' && c === CH[p.cur] && p.shootT > 0) { P.armL.rotation.x = P.armR.rotation.x = -1.5; P.foreL.rotation.x = P.foreR.rotation.x = -.05; }
  (m.floaters || []).forEach(f => { if (f.kind === 'spin') f.o.rotation.z += dt * f.sp; else if (f.kind === 'pulse') f.o.scale.setScalar(f.s0 * (1 + .35 * Math.sin(rt.t * 9 + f.ph))); else if (f.kind === 'wing') f.o.rotation.y = f.base + Math.sin(rt.t * 2.4 + f.ph) * .14 + k * .3 * f.s; else if (f.kind === 'bobx') f.o.position.y = f.y0 + Math.sin(rt.t * 2) * f.amp; });
  m.tails.forEach((list, ti) => list.forEach((piv, i) => {
    piv.rotation.x = .18 + k * .75 + Math.sin(rt.t * 3 + i * .8 + ti) * .09; piv.rotation.z = Math.sin(rt.t * 2.3 + i + ti * 2) * .1 * (1 - k * .5);
  }));
}

/* ============================ misc update ============================ */
function updProjectiles(dt) {
  for (let i = eBolts.length - 1; i >= 0; i--) {
    const b = eBolts[i]; b.life -= dt; b.pos.addScaledVector(b.vel, dt); P(b.pos.x, b.pos.y, b.pos.z, rnd(-.5, .5), rnd(-.5, .5), rnd(-.5, .5), .3, .8, colorMul(0xff6a2a, 1.6), 0);
    const dx = b.pos.x - p.pos.x, dy = b.pos.y - (p.pos.y + 1), dz = b.pos.z - p.pos.z; let rm = b.life <= 0 || b.pos.y < 0;
    if (!rm && dx * dx + dy * dy + dz * dz < .85) { hurtPlayer(b.dmg); rm = true; burst(b.pos, 8, 0xff6a2a, 6, .3, .4, 4); }
    if (rm) { scene.remove(b.m); b.m.material.dispose(); eBolts.splice(i, 1); }
  }
  for (let i = shards.length - 1; i >= 0; i--) {
    const s = shards[i]; s.t += dt; s.m.rotation.y += dt * 4; s.m.rotation.x += dt * 2;
    s.vy -= 20 * dt; s.pos.y = Math.max(.7, s.pos.y + s.vy * dt); if (s.pos.y <= .7) s.vy = 0;
    const dx = p.pos.x - s.pos.x, dz = p.pos.z - s.pos.z, d = Math.hypot(dx, dz);
    if (s.t > .4 && d < 7) { s.pos.x += dx / d * 16 * dt; s.pos.z += dz / d * 16 * dt; }
    if (d < 1.2 && s.t > .3) { const c = CH[p.cur]; c.hp = Math.min(c.maxHp, c.hp + 9); c.energy = Math.min(100, c.energy + 6); burst(s.pos, 8, 0x2dff9a, 5, .4, .4, 0); dmgNum(s.pos.clone().setY(1.6), '+9', ''); scene.remove(s.m); s.m.material.dispose(); shards.splice(i, 1); }
  }
}
function updWaves(dt) {
  const alive = enemies.filter(e => !e.dead).length;
  if (wv.queue.length) {
    wv.spawnCd -= dt;
    if (wv.spawnCd <= 0 && alive < 11 + Math.min(6, state.wave)) { const t = wv.queue.shift(); const [x, z] = spawnRing(); spawnEnemy(t, x, z); wv.spawnCd = rnd(.35, .8); }
  } else if (alive === 0) {
    if (wv.inter <= 0) { wv.inter = 3.6; CH.forEach(c => { if (c.hp > 0) c.hp = Math.min(c.maxHp, c.hp + c.maxHp * .2); }); CH.forEach(c => c.energy = Math.min(100, c.energy + 20)); msg('SECTOR CLEARED'); }
    wv.inter -= dt; if (wv.inter <= 0) { wv.inter = 0; startWave(state.wave + 1); }
  }
}
function updRain(dt) {
  const a = rainG.attributes.position.array;
  for (let i = 0; i < RN; i++) { const k = i * 6; a[k + 1] -= 55 * dt; a[k + 4] = a[k + 1] + 1.3; if (a[k + 1] < 0) { const y = rnd(22, 30); a[k + 1] = y; a[k + 4] = y + 1.3; } }
  rainG.attributes.position.needsUpdate = true; rain.position.set(Math.round(camera.position.x), 0, Math.round(camera.position.z));
}
let fovCur = 60;
function updCamera(dt, real) {
  let dist = 7.4, tY = 1.55;
  if (state.mode !== 'play') { camYaw = Math.PI + Math.sin(performance.now() / 2200) * 1.0; dist = 3.4; camPitch = .1; tY = 1.12; }
  const cy = camYaw, cp = camPitch, right = v3(-Math.cos(cy), 0, Math.sin(cy));
  const target = v3(p.pos.x, p.pos.y * .6 + tY, p.pos.z).addScaledVector(right, state.mode === 'play' ? .9 : 0);
  const des = target.clone().add(v3(-Math.sin(cy) * Math.cos(cp), Math.sin(cp), -Math.cos(cy) * Math.cos(cp)).multiplyScalar(dist));
  des.y = Math.max(des.y, .5);
  camPos.lerp(des, 1 - Math.exp(-20 * real)); camLook.lerp(target, 1 - Math.exp(-25 * real));
  state.shake = Math.max(0, state.shake - real * 2.2);
  const sh = state.shake * state.shake;
  camera.position.copy(camPos).add(v3(rnd(-1, 1) * sh, rnd(-1, 1) * sh, rnd(-1, 1) * sh));
  camera.lookAt(camLook);
  const tf = 60 + state.fov + (p.dashT > 0 ? 8 : 0); fovCur = lerp(fovCur, tf, 1 - Math.exp(-10 * real)); state.fov = 0;
  if (Math.abs(camera.fov - fovCur) > .05) { camera.fov = fovCur; camera.updateProjectionMatrix(); }
  skyMesh.position.copy(camera.position);
  sunL.position.set(p.pos.x - 20, 40, p.pos.z + 20); sunL.target.position.copy(p.pos);
}

/* ============================ game flow ============================ */
function resetWorld() {
  enemies.forEach(e => { scene.remove(e.g); if (e.tele) scene.remove(e.tele); e.bar.remove(); }); enemies.length = 0;
  eBolts.forEach(b => scene.remove(b.m)); eBolts.length = 0; bullets.forEach(b => scene.remove(b.m)); bullets.length = 0; shards.forEach(s => scene.remove(s.m)); shards.length = 0;
  timers.length = 0; wv.queue = []; wv.inter = 0;
  Object.assign(state, { score: 0, wave: 0, level: 1, xp: 0, combo: 0, comboT: 0, dmgMul: 1, kills: 0, hs: 0, freeze: 0, slow: 0, shake: 0 });
  CH.forEach(c => { c.maxHp = c.hp0 || (c.hp0 = c.hp); c.hp = c.maxHp; c.energy = 0; c.cdE = 0; });
  p.pos.set(0, 0, 0); p.push.set(0, 0, 0); p.mv.set(0, 0, 0); p.act = null; p.buff = 0; p.inv = 0; p.vy = 0; p.comboIdx = 0;
}
function startGame() {
  audioInit(); resetWorld();
  $('start').classList.remove('on'); $('over').classList.remove('on'); state.mode = 'play'; state.paused = false;
  camYaw = 0; camPitch = .38; tryLock(); swapTo(p.cur, true); CH.forEach((c, i) => c.model.root.visible = i === p.cur);
  fadeIn(); startWave(1);
}
function fadeIn() { flashScr(.8); }
function gameOver() {
  state.mode = 'over'; p.act = null; try { document.exitPointerLock(); } catch (e) { }
  $('ovS').textContent = 'WAVE ' + state.wave + '  //  SCORE ' + state.score + '  //  KILLS ' + state.kills + '  //  LV ' + state.level;
  setTimeout(() => $('over').classList.add('on'), 900); state.slow = 1.2;
}

/* ============================ main loop ============================ */
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let real = Math.min(.05, (now - last) / 1000); last = now;
  if (state.paused) { render(); return; }
  let dt = real;
  if (state.freeze > 0) { state.freeze -= real; dt = 0; }
  else if (state.hs > 0) { state.hs -= real; dt = real * .05; }
  else if (state.slow > 0) { state.slow -= real; dt = real * .3; }
  if (state.mode === 'title') {
    CH[p.cur].model.root.visible = true; updPlayerTitle(real); updCamera(dt, real); updParticles(real); updFx(real); updRain(real); updHud(); render(); return;
  }
  const alive = state.mode === 'play';
  if (alive || state.mode === 'over') {
    updPlayer(dt);
    for (const e of enemies) updEnemy(e, dt);
    for (let i = enemies.length - 1; i >= 0; i--) if (enemies[i].dead) enemies.splice(i, 1);
    updBullets(dt); updProjectiles(dt);
    for (let i = timers.length - 1; i >= 0; i--) { timers[i].t -= dt; if (timers[i].t <= 0) { const f = timers[i].fn; timers.splice(i, 1); f(); } }
    if (alive) updWaves(dt);
  }
  updParticles(dt); updFx(dt); updRain(real); updCamera(dt, real); updHud(); render();
}
function updPlayerTitle(dt) {
  for (const k of queue.splice(0)) { if (k === 'Digit1') swapTo(0, true); if (k === 'Digit2') swapTo(1, true); if (k === 'Digit3') swapTo(2, true); if (k === 'KeyM') { muted = !muted; $('mute').textContent = '[M] SOUND ' + (muted ? 'OFF' : 'ON'); } }
  const c = CH[p.cur]; c.model.root.position.copy(p.pos); c.model.root.rotation.y = Math.sin(performance.now() / 3000) * .25; animateChar(c, dt, 0);
  p.pos.set(0, 0, 0); pLight.position.set(0, 3, 2);
}
function render() { if (composer) composer.render(); else renderer.render(scene, camera); }
CH[0].model.root.visible = true; pLight.color.setHex(CH[0].col);
camPos.set(0, 4, -9); camLook.set(0, 1.5, 0);
requestAnimationFrame(frame);
window.__game = { audio: () => ({ AC, master }), state, p, CH, enemies, startGame, swapTo, skillE, skillR };
})();
