/* ===== Game: bunny, fox, physics, input, HUD ===== */
const STAR_TOTAL = 4;

/* ---------- particles ---------- */
const PARTS = [];
for (let i = 0; i < 170; i++) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.spark, transparent: true, depthWrite: false })); s.visible = false; scene.add(s);
  PARTS.push({ s, life: 0, max: 1, v: new THREE.Vector3(), g: 0, size: 0.3, grow: 0 });
}
let partIdx = 0;
function emit(kind, p, n = 6, spread = 1, up = 2) {
  for (let i = 0; i < n; i++) {
    const q = PARTS[partIdx++ % PARTS.length], m = q.s.material;
    q.s.visible = true; q.s.position.set(p.x + rand(-0.2, 0.2), p.y, p.z + rand(-0.2, 0.2));
    q.v.set(rand(-1, 1) * spread, up * rand(0.5, 1.2), rand(-1, 1) * spread);
    if (kind === 'heart') { m.map = TEX.heart; m.blending = THREE.NormalBlending; m.color.setHex(0xffffff); q.g = -1.5; q.max = rand(0.9, 1.5); q.size = rand(0.35, 0.6); q.grow = 0; }
    else if (kind === 'spark') { m.map = TEX.spark; m.blending = THREE.AdditiveBlending; m.color.setHex([0xfff0a0, 0xffc2e6, 0xc2e6ff, 0xffffff][i % 4]); q.g = 0.5; q.max = rand(0.6, 1.2); q.size = rand(0.3, 0.6); q.grow = -0.2; }
    else if (kind === 'dirt') { m.map = TEX.dust; m.blending = THREE.NormalBlending; m.color.setHex([0x9a6a4a, 0x7a5238, 0xb88a64][i % 3]); q.g = 9; q.max = rand(0.4, 0.8); q.size = rand(0.18, 0.34); q.grow = 0; }
    else if (kind === 'dust') { m.map = TEX.dust; m.blending = THREE.NormalBlending; m.color.setHex(0xfff0f6); q.g = 0.5; q.max = rand(0.3, 0.5); q.size = rand(0.2, 0.34); q.grow = 0.8; q.v.multiplyScalar(0.4); }
    else if (kind === 'splash') { m.map = TEX.dust; m.blending = THREE.NormalBlending; m.color.setHex(0xbfe8ff); q.g = 12; q.max = rand(0.5, 0.9); q.size = rand(0.25, 0.45); q.grow = 0; }
    q.life = q.max; m.opacity = 1; q.s.scale.set(q.size, q.size, 1);
  }
}
function updateParticles(dt) {
  for (const q of PARTS) {
    if (q.life <= 0) continue; q.life -= dt;
    if (q.life <= 0) { q.s.visible = false; continue; }
    q.v.y -= q.g * dt; q.s.position.addScaledVector(q.v, dt);
    const k = q.life / q.max; q.s.material.opacity = Math.min(1, k * 1.8);
    q.size = Math.max(0.05, q.size + q.grow * dt); q.s.scale.set(q.size, q.size, 1);
  }
}

/* ---------- bunny model ---------- */
const bunny = new THREE.Group(); scene.add(bunny);
const tilt = new THREE.Group(), rig = new THREE.Group(); bunny.add(tilt); tilt.add(rig);
const FUR = M(0xfff4ee, { emissive: 0x6a5058 }), PINK = M(0xffb6cf), DARK = new THREE.MeshBasicMaterial({ color: 0x3a2438 });
rig.add(S(G.sph, FUR, 0.42, 0.38, 0.52, 0, 0.42, -0.02));                   // body
const head = new THREE.Group(); head.position.set(0, 0.78, 0.36); rig.add(head);
head.add(S(G.sph, FUR, 0.33, 0.3, 0.31, 0, 0, 0));
head.add(S(G.sph, FUR, 0.13, 0.1, 0.1, -0.17, -0.1, 0.2), S(G.sph, FUR, 0.13, 0.1, 0.1, 0.17, -0.1, 0.2));
const eyeL = S(G.sph, DARK, 0.065, 0.085, 0.05, -0.15, 0.04, 0.27), eyeR = S(G.sph, DARK, 0.065, 0.085, 0.05, 0.15, 0.04, 0.27);
head.add(eyeL, eyeR);
head.add(S(G.sph, new THREE.MeshBasicMaterial({ color: 0xffffff }), 0.022, 0.022, 0.02, -0.135, 0.075, 0.31), S(G.sph, new THREE.MeshBasicMaterial({ color: 0xffffff }), 0.022, 0.022, 0.02, 0.165, 0.075, 0.31));
head.add(S(G.sph, PINK, 0.045, 0.035, 0.035, 0, -0.04, 0.31));
const blush = new THREE.MeshBasicMaterial({ color: 0xff9ec0, transparent: true, opacity: 0.55 });
head.add(S(G.sph, blush, 0.07, 0.04, 0.02, -0.23, -0.04, 0.22), S(G.sph, blush, 0.07, 0.04, 0.02, 0.23, -0.04, 0.22));
const ears = [];
[-1, 1].forEach(sd => {
  const p = new THREE.Group(); p.position.set(sd * 0.14, 0.2, -0.02);
  p.add(S(G.sph, FUR, 0.1, 0.36, 0.06, 0, 0.32, 0), S(G.sph, PINK, 0.055, 0.26, 0.03, 0, 0.32, 0.03));
  head.add(p); ears.push(p);
});
const tail = S(G.sph, M(0xffffff), 0.17, 0.17, 0.17, 0, 0.44, -0.58); rig.add(tail);
const paws = [S(G.sph, FUR, 0.09, 0.07, 0.13, -0.15, 0.07, 0.42), S(G.sph, FUR, 0.09, 0.07, 0.13, 0.15, 0.07, 0.42)];
const feet = [S(G.sph, FUR, 0.12, 0.08, 0.26, -0.22, 0.08, -0.2), S(G.sph, FUR, 0.12, 0.08, 0.26, 0.22, 0.08, -0.2)];
rig.add(...paws, ...feet);
const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.55, 20), new THREE.MeshBasicMaterial({ color: 0x5a3a6a, transparent: true, opacity: 0.28, depthWrite: false }));
shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
const zoomTrail = sprite(TEX.glow, 2.2, { color: 0xffb0e0, blending: THREE.AdditiveBlending, opacity: 0 }); scene.add(zoomTrail);

/* ---------- fox model ---------- */
const fox = new THREE.Group(); scene.add(fox);
const foxRig = new THREE.Group(); fox.add(foxRig);
{
  const O = M(0xffae66), W = M(0xfff4e6), D = M(0x4a3040);
  foxRig.add(S(G.sph, O, 0.5, 0.45, 0.9, 0, 0.7, 0));
  const fh = new THREE.Group(); fh.position.set(0, 0.95, 0.85); foxRig.add(fh); foxRig.userData.head = fh;
  fh.add(S(G.sph, O, 0.4, 0.36, 0.38, 0, 0, 0), S(G.sph, W, 0.2, 0.17, 0.3, 0, -0.1, 0.3), S(G.sph, DARK, 0.05, 0.04, 0.04, 0, -0.04, 0.58));
  [-1, 1].forEach(sd => { fh.add(S(G.sph, DARK, 0.05, 0.07, 0.04, sd * 0.17, 0.08, 0.3)); const e = S(G.cone, O, 0.14, 0.4, 0.1, sd * 0.24, 0.4, -0.05); e.rotation.z = -sd * 0.2; fh.add(e); });
  const tl = new THREE.Group(); tl.position.set(0, 0.8, -0.85); tl.add(S(G.sph, O, 0.25, 0.25, 0.65, 0, 0, -0.45), S(G.sph, W, 0.22, 0.22, 0.22, 0, 0, -1.0)); tl.rotation.x = -0.4; foxRig.add(tl); foxRig.userData.tail = tl;
  foxRig.userData.legs = [[-0.28, 0.5], [0.28, 0.5], [-0.28, -0.5], [0.28, -0.5]].map(([x, z]) => { const l = S(G.cyl, W, 0.09, 0.45, 0.09, x, 0.22, z); foxRig.add(l); return l; });
}
const foxShadow = new THREE.Mesh(new THREE.CircleGeometry(0.9, 20), new THREE.MeshBasicMaterial({ color: 0x5a3a6a, transparent: true, opacity: 0.25, depthWrite: false })); foxShadow.rotation.x = -Math.PI / 2; scene.add(foxShadow);
const zzz = sprite(TEX.zzz, 1.6); zzz.visible = false; scene.add(zzz);
const bang = sprite(TEX.bang, 1.3); bang.visible = false; scene.add(bang);

/* ---------- state ---------- */
const B = {
  pos: new THREE.Vector3(SPAWN.x, groundH(SPAWN.x, SPAWN.z), SPAWN.z), vx: 0, vy: 0, vz: 0, yaw: Math.PI,
  grounded: true, support: null, landT: 0, charging: false, charge: 0, squash: 0,
  state: 'normal', stateT: 0, afterHide: false, binkyT: 0, binkyCd: 0, zoom: false, hunger: 80, joyT: 0, pips: 0, stars: 0,
  sink: 0, munch: 0, blinkT: 2, fade: 0, tunnelTo: null, lastSafe: new THREE.Vector3(SPAWN.x, groundH(SPAWN.x, SPAWN.z) + 0.05, SPAWN.z), safeT: 0, spin: 0
};
const BR = 0.42, BH = 0.95;
const HOLES = [];
let padTimer = 0, nightT = 0, nightTarget = 0, started = false, simTime = 0, lowHungerWarned = false, hintShown = {};
const cam = { yaw: 0.0, pitch: 0.38, dist: 7.6, target: new THREE.Vector3(), fov: 60 };
const F = { pos: new THREE.Vector3(-16, 0, 8), yaw: 0, state: 'rest', t: 6, tx: 0, tz: 0, cool: 14, chase: 0, phase: 0 };
F.pos.y = groundH(F.pos.x, F.pos.z);

/* ---------- ui helpers ---------- */
let toastT = 0;
function toast(msg, dur = 3.2) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); toastT = dur; }
function setHint(h) { const e = $('hint'); if (e.textContent !== h) e.textContent = h; e.style.opacity = h ? 1 : 0; }

/* ---------- input ---------- */
const keys = {}, stick = { x: 0, y: 0, id: null, ox: 0, oy: 0 };
let jumpHeld = false;
function inputDir() {
  let ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), iz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  ix += stick.x; iz += stick.y; const m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; }
  const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw);
  return { x: -s * iz + c * ix, z: -c * iz - s * ix, m: Math.min(1, m) };
}
function act(name) {
  if (!started) return;
  if (name === 'jumpDown') { if (B.state === 'hidden') { unhide(); return; } if (B.state === 'normal' && B.grounded) { B.charging = true; B.charge = 0; } }
  else if (name === 'jumpUp') releaseJump();
  else if (name === 'dig') doDig();
  else if (name === 'hide') doHide();
  else if (name === 'zoom') doZoom();
  else if (name === 'binky') doBinky();
}
addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return; keys[e.code] = true;
  if (e.code === 'Space') act('jumpDown'); else if (e.code === 'KeyF') act('dig'); else if (e.code === 'KeyH') act('hide'); else if (e.code === 'KeyZ') act('zoom'); else if (e.code === 'KeyB') act('binky'); else if (e.code === 'KeyM') toggleMute();
});
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Space') act('jumpUp'); });
function bindBtn(id, down, up) {
  const el = $(id); const d = e => { e.preventDefault(); e.stopPropagation(); el.classList.add('down'); down(); }, u = e => { e.preventDefault(); el.classList.remove('down'); if (up) up(); };
  el.addEventListener('pointerdown', d); el.addEventListener('pointerup', u); el.addEventListener('pointercancel', u); el.addEventListener('pointerleave', u);
}
bindBtn('bJump', () => act('jumpDown'), () => act('jumpUp'));
bindBtn('bDig', () => act('dig')); bindBtn('bHide', () => act('hide')); bindBtn('bZoom', () => act('zoom')); bindBtn('bBinky', () => act('binky'));
function toggleMute() { setMuted(!muted); $('muteBtn').textContent = muted ? '♪̸' : '♪'; $('muteBtn').classList.toggle('off', muted); }
$('muteBtn').addEventListener('click', e => { e.stopPropagation(); toggleMute(); });
$('vol').addEventListener('input', e => { setVolume(+e.target.value); if (muted && +e.target.value > 0) toggleMute(); });
$('vol').addEventListener('change', e => e.target.blur()); setVolume(0.6);

/* camera drag (mouse + touch) and touch joystick */
let drag = null;
canvas.addEventListener('mousedown', e => { drag = { x: e.clientX, y: e.clientY }; });
addEventListener('mouseup', () => drag = null);
addEventListener('mousemove', e => { if (!drag) return; cam.yaw -= (e.clientX - drag.x) * 0.006; cam.pitch = clamp(cam.pitch + (e.clientY - drag.y) * 0.005, 0.06, 1.25); drag.x = e.clientX; drag.y = e.clientY; });
canvas.addEventListener('wheel', e => { cam.dist = clamp(cam.dist + e.deltaY * 0.005, 4, 14); }, { passive: true });
const camTouch = {};
function onTouchStart(e) {
  for (const t of e.changedTouches) {
    if (t.target.closest && t.target.closest('.btn,#audioBox,#title')) continue;
    if (t.clientX < innerWidth * 0.48 && stick.id === null) {
      stick.id = t.identifier; stick.ox = t.clientX; stick.oy = t.clientY;
      const st = $('stick'); st.style.left = t.clientX + 'px'; st.style.top = t.clientY + 'px'; st.classList.add('on'); $('knob').style.transform = 'translate(-50%,-50%)';
    } else camTouch[t.identifier] = { x: t.clientX, y: t.clientY };
  }
}
function onTouchMove(e) {
  for (const t of e.changedTouches) {
    if (t.identifier === stick.id) {
      let dx = t.clientX - stick.ox, dy = t.clientY - stick.oy; const m = Math.hypot(dx, dy), R = 52; if (m > R) { dx *= R / m; dy *= R / m; }
      stick.x = dx / R; stick.y = -dy / R; $('knob').style.transform = `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`;
    } else if (camTouch[t.identifier]) {
      const c = camTouch[t.identifier]; cam.yaw -= (t.clientX - c.x) * 0.007; cam.pitch = clamp(cam.pitch + (t.clientY - c.y) * 0.006, 0.06, 1.25); c.x = t.clientX; c.y = t.clientY;
    }
  }
  if (started) e.preventDefault();
}
function onTouchEnd(e) {
  for (const t of e.changedTouches) {
    if (t.identifier === stick.id) { stick.id = null; stick.x = stick.y = 0; $('stick').classList.remove('on'); }
    delete camTouch[t.identifier];
  }
}
document.addEventListener('touchstart', onTouchStart, { passive: true });
document.addEventListener('touchmove', onTouchMove, { passive: false });
document.addEventListener('touchend', onTouchEnd); document.addEventListener('touchcancel', onTouchEnd);
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

/* ---------- actions ---------- */
function releaseJump() {
  if (!B.charging) return; B.charging = false;
  if (!B.grounded || B.state !== 'normal') return;
  const inp = inputDir(), hungry = B.hunger <= 0;
  B.vy = lerp(8.6, 12.6, clamp(B.charge, 0, 1)) * (hungry ? 0.85 : 1);
  const sp = (B.zoom ? 11 : 7.4) * inp.m * (hungry ? 0.7 : 1); B.vx = inp.x * sp; B.vz = inp.z * sp;
  B.grounded = false; B.support = null; B.charge = 0; SFX.jump(); emit('dust', B.pos, 4, 1.2, 0.8);
}
function doBinky() {
  if (B.state !== 'normal') return;
  if (B.joyT <= 0) { toast('Eat 3 carrots to get joyful! 🥕🥕🥕', 2.4); return; }
  if (!B.grounded || B.binkyCd > 0) return;
  const inp = inputDir(); B.vy = 14.6; B.vx = inp.x * 4.6; B.vz = inp.z * 4.6; B.grounded = false; B.support = null; B.binkyT = 0.85; B.binkyCd = 1.0; B.charging = false;
  SFX.binky(); emit('heart', { x: B.pos.x, y: B.pos.y + 0.8, z: B.pos.z }, 8, 2, 3); emit('spark', { x: B.pos.x, y: B.pos.y + 0.5, z: B.pos.z }, 8, 2, 3);
}
function doZoom() {
  if (B.state !== 'normal') return;
  if (B.joyT <= 0) { toast('Eat 3 carrots to get joyful! 🥕🥕🥕', 2.4); return; }
  B.zoom = !B.zoom; if (B.zoom) { SFX.zoom(); toast('ZOOMIES!! 💨', 1.4); }
}
function doDig() {
  if (B.state !== 'normal' || !B.grounded) return;
  if (B.support) { toast("Too hard to dig up here!", 1.8); return; }
  if (groundH(B.pos.x, B.pos.z) < WATER_Y + 0.12) { toast("Too soggy to dig!", 1.8); return; }
  B.state = 'digging'; B.stateT = 0; B.digDur = 1.2; B.afterHide = false; B.vx = B.vz = 0; B.charging = false; B.zoom = false;
}
function doHide() {
  if (B.state === 'hidden') { unhide(); return; }
  if (B.state !== 'normal' || !B.grounded) return;
  if (B.support) { toast("Nowhere to burrow up here!", 1.8); return; }
  let best = null, bd = 2.1; for (const h of HOLES) { const d = Math.hypot(h.x - B.pos.x, h.z - B.pos.z); if (d < bd) { bd = d; best = h; } }
  if (best) enterHide(best);
  else { if (groundH(B.pos.x, B.pos.z) < WATER_Y + 0.12) return; B.state = 'digging'; B.stateT = 0; B.digDur = 0.7; B.afterHide = true; B.vx = B.vz = 0; B.zoom = false; }
}
function makeHole(x, z) {
  const y = groundH(x, z), g = new THREE.Group(); g.position.set(x, y + 0.1, z);
  g.add(S(G.cyl, new THREE.MeshBasicMaterial({ color: 0x3a2418 }), 0.7, 0.04, 0.7, 0, 0, 0));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.2, 6, 16), M(0x9a6a4a)); ring.rotation.x = Math.PI / 2; ring.scale.z = 1.3; g.add(ring);
  for (let i = 0; i < 5; i++) { const a = i * 1.26; g.add(S(G.sphLo, M(0xb88a64), 0.18, 0.12, 0.18, Math.cos(a) * 1.05, 0.05, Math.sin(a) * 1.05)); }
  scene.add(g); const h = { x, z, g }; HOLES.push(h);
  if (HOLES.length > 5) { const o = HOLES.shift(); scene.remove(o.g); }
  return h;
}
function finishDig() {
  for (const t of TUNNELS) if (Math.hypot(t.x - B.pos.x, t.z - B.pos.z) < 2.6) { B.state = 'tunnel'; B.stateT = 0; B.tunnelTo = TUNNELS[t.to]; toast('Tunnel time! 🕳️', 2); return; }
  const h = makeHole(B.pos.x, B.pos.z); emit('dirt', { x: B.pos.x, y: B.pos.y + 0.3, z: B.pos.z }, 10, 2, 4); SFX.pop();
  let found = false;
  for (const b of BURIED) if (!b.found && Math.hypot(b.x - B.pos.x, b.z - B.pos.z) < 2.4) { b.found = true; b.s.visible = false; found = true; break; }
  if (!found && Math.random() < 0.1) found = true;
  if (found) { const c = makeCarrot(B.pos.x + Math.sin(B.yaw) * 1.4, B.pos.z + Math.cos(B.yaw) * 1.4, undefined, true); c.g.position.y += 0.6; toast('You dug up a carrot! 🥕', 2.2); emit('spark', { x: c.x, y: c.gy + 1, z: c.z }, 10, 2, 3); }
  if (B.afterHide) { enterHide(h); } else B.state = 'normal';
}
function enterHide(h) {
  B.pos.x = h.x; B.pos.z = h.z; B.pos.y = groundH(h.x, h.z); B.vx = B.vz = B.vy = 0; B.state = 'hidden'; B.stateT = 0; B.zoom = false; B.afterHide = false;
  document.body.classList.add('hiding'); SFX.low(); toast('Shhh… hiding 🤫  (H or move to pop out)', 2.6);
}
function unhide() { if (B.state !== 'hidden') return; B.state = 'normal'; B.vy = 6; B.grounded = false; document.body.classList.remove('hiding'); emit('dirt', { x: B.pos.x, y: B.pos.y + 0.3, z: B.pos.z }, 8, 2, 4); SFX.pop(); }

function eatCarrot(c) {
  c.active = false; c.g.visible = false; c.t = c.temp ? 0 : 50; B.munch = 0.5;
  B.hunger = Math.min(100, B.hunger + 28); lowHungerWarned = false; SFX.eat();
  emit('heart', { x: B.pos.x, y: B.pos.y + 1.2, z: B.pos.z }, 3, 1, 2); emit('spark', c.g.position, 6, 1.5, 2);
  if (B.joyT > 0) { B.joyT = Math.min(45, B.joyT + 10); toast('Yum! +10s of joy ✨', 1.6); }
  else { B.pips++; if (B.pips >= 3) { B.pips = 0; B.joyT = 30; SFX.binky(); toast('JOY! Zoomies (Z) & binkies (B) unlocked!', 4); } else toast(`Crunch! ${B.pips}/3 carrots 🥕`, 1.6); }
  if (c.temp) { scene.remove(c.g); CARROTS.splice(CARROTS.indexOf(c), 1); }
}
function collectStar(s) {
  s.got = true; s.g.visible = false; B.stars++; SFX.star();
  emit('spark', { x: s.x, y: s.y, z: s.z }, 18, 3, 4); emit('heart', { x: s.x, y: s.y, z: s.z }, 8, 2, 3);
  if (B.stars >= STAR_TOTAL) {
    nightTarget = 1; toast('All four dream stars! The sky tucks itself in 🌙', 6);
    setTimeout(() => $('finale').classList.add('show'), 2500);
  } else toast(`Dream star found: ${s.name} ⭐ ${B.stars}/${STAR_TOTAL}`, 3.5);
}
function respawn(msg, hungerCost) {
  B.pos.copy(B.lastSafe); B.vx = B.vy = B.vz = 0; B.grounded = true; B.state = 'normal'; B.zoom = false; B.charging = false; B.hunger = Math.max(0, B.hunger - hungerCost);
  document.body.classList.remove('hiding'); toast(msg, 3); cam.yaw = Math.PI * 0; emit('spark', B.pos, 8, 1.5, 3);
}

/* ---------- bunny update ---------- */
function stepBunny(dt) {
  const inp = inputDir(), hungry = B.hunger <= 0;
  B.binkyCd = Math.max(0, B.binkyCd - dt); B.binkyT = Math.max(0, B.binkyT - dt); B.munch = Math.max(0, B.munch - dt);
  B.squash *= Math.pow(0.001, dt);

  if (B.state === 'digging') {
    B.stateT += dt; B.vx = B.vz = 0;
    if (Math.floor(B.stateT * 8) !== Math.floor((B.stateT - dt) * 8)) { emit('dirt', { x: B.pos.x + Math.sin(B.yaw) * 0.5, y: B.pos.y + 0.2, z: B.pos.z + Math.cos(B.yaw) * 0.5 }, 3, 1.4, 3); SFX.dig(); }
    if (B.stateT >= B.digDur) finishDig();
    return;
  }
  if (B.state === 'hidden') {
    B.stateT += dt; B.sink = Math.min(1, B.sink + dt * 4);
    if (B.stateT > 0.7 && inp.m > 0.5) unhide();
    return;
  }
  if (B.state === 'tunnel') {
    B.stateT += dt;
    if (B.stateT < 0.6) B.fade = Math.min(1, B.stateT / 0.5);
    else if (B.tunnelTo) {
      B.pos.set(B.tunnelTo.x, groundH(B.tunnelTo.x, B.tunnelTo.z), B.tunnelTo.z); B.tunnelTo = null; B.sink = 0;
      emit('dirt', { x: B.pos.x, y: B.pos.y + 0.3, z: B.pos.z }, 14, 2.5, 5); SFX.pop(); B.vy = 6.5; B.grounded = false; B.landT = 0;
    }
    if (B.stateT >= 0.6) { B.fade = Math.max(0, 1 - (B.stateT - 0.6) / 0.5); if (B.stateT >= 1.1) { B.state = 'normal'; B.fade = 0; } }
    if (B.stateT >= 0.6 && B.state === 'tunnel') { /* airborne pop while fading in */ }
    else if (B.state === 'normal') return;
    if (B.stateT < 0.6) return;
  }

  /* --- ground / air control --- */
  const spdBase = (B.zoom ? 12.5 : 6.2) * (hungry ? 0.6 : 1);
  if (B.grounded) {
    B.landT -= dt;
    if (B.charging) { B.charge = Math.min(1, B.charge + dt / 0.55); B.vx *= 0.8; B.vz *= 0.8; }
    else if (inp.m > 0.15 && B.landT <= 0) {
      B.vx = inp.x * spdBase * inp.m; B.vz = inp.z * spdBase * inp.m; B.vy = (B.zoom ? 5.4 : 4.9) * (hungry ? 0.85 : 1);
      B.grounded = false; B.support = null; SFX.hop(1 + (B.zoom ? 0.3 : 0) + Math.random() * 0.15);
    } else if (inp.m <= 0.15) { const k = Math.pow(0.0005, dt); B.vx *= k; B.vz *= k; }
  } else {
    const ts = (B.binkyT > 0 ? 4.6 : (B.zoom ? 11 : 6.6)) * (hungry ? 0.6 : 1);
    if (inp.m > 0.1) { const k = Math.min(1, dt * 3.2); B.vx += (inp.x * ts * inp.m - B.vx) * k; B.vz += (inp.z * ts * inp.m - B.vz) * k; }
  }

  /* --- physics --- */
  if (B.support && B.support.dx !== undefined) { B.pos.x += B.support.dx; B.pos.z += B.support.dz; }
  const prevY = B.pos.y;
  B.pos.x += B.vx * dt; B.pos.z += B.vz * dt;
  B.pos.x = clamp(B.pos.x, -WORLD, WORLD); B.pos.z = clamp(B.pos.z, -WORLD, WORLD);
  for (const c of colliders) {
    if (c.off || prevY >= c.top - 0.35 || prevY + BH <= c.bottom) continue;
    if (c.type === 'box') {
      const dx = B.pos.x - c.x, dz = B.pos.z - c.z, px = c.hw + BR - Math.abs(dx), pz = c.hd + BR - Math.abs(dz);
      if (px > 0 && pz > 0) { if (px < pz) B.pos.x += Math.sign(dx || 1) * px; else B.pos.z += Math.sign(dz || 1) * pz; }
    } else {
      const dx = B.pos.x - c.x, dz = B.pos.z - c.z, d = Math.hypot(dx, dz), m = c.r + BR;
      if (d < m) { const k = d > 1e-4 ? (m - d) / d : 0; if (d > 1e-4) { B.pos.x += dx * k; B.pos.z += dz * k; } else B.pos.x += m; }
    }
  }
  let gy = groundH(B.pos.x, B.pos.z), sup = null;
  for (const c of colliders) { if (c.off || c.top > prevY + 0.35 || c.top <= gy) continue; if (overlaps(c, B.pos.x, B.pos.z, 0.2)) { gy = c.top; sup = c; } }
  const wasGrounded = B.grounded;
  B.vy -= GRAV * dt; B.pos.y += B.vy * dt;
  if (B.vy > 0) for (const c of colliders) { if (c.off || c.bottom < prevY + BH - 0.05 || c.bottom - 9 > B.pos.y || c.top - c.bottom > 5) continue; if (B.pos.y + BH > c.bottom && c.bottom > prevY + BH - 0.1 && overlaps(c, B.pos.x, B.pos.z, BR * 0.6)) { B.pos.y = c.bottom - BH; B.vy = 0; } }
  const snap = wasGrounded && B.vy <= 0 && B.pos.y - gy < 0.3 && B.pos.y - gy > -1;
  if ((B.pos.y <= gy || snap) && B.vy <= 0) {
    if (!wasGrounded || B.pos.y < gy - 0.01) {
      const impact = Math.min(1, Math.abs(B.vy) / 14); if (!wasGrounded) { B.squash = 0.4 + impact * 0.8; B.landT = B.zoom ? 0.03 : 0.07; if (impact > 0.3) { SFX.land(); emit('dust', B.pos, 3, 1.2, 0.8); } }
    }
    B.pos.y = gy; B.vy = 0; B.grounded = true; B.support = sup;
  } else { B.grounded = false; B.support = null; }

  /* safe spot + water */
  B.safeT -= dt;
  if (B.grounded && B.safeT <= 0 && ((!B.support && groundH(B.pos.x, B.pos.z) > WATER_Y + 0.15) || (B.support && B.support.safe))) { B.lastSafe.set(B.pos.x, B.pos.y + 0.05, B.pos.z); B.safeT = 0.5; }
  if (B.grounded && !B.support && groundH(B.pos.x, B.pos.z) < WATER_Y - 0.12) { emit('splash', { x: B.pos.x, y: WATER_Y, z: B.pos.z }, 16, 2.5, 6); SFX.splash(); respawn('Splash! Bunnies aren’t swimmers 💦', 3); return; }

  /* yaw */
  const sp = Math.hypot(B.vx, B.vz);
  if (sp > 0.6 && B.binkyT <= 0) { const ty = Math.atan2(B.vx, B.vz); let d = ty - B.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); B.yaw += d * Math.min(1, dt * 14); }
  if (B.zoom && B.grounded === false && Math.random() < dt * 2.2 && B.binkyT <= 0) B.binkyT = 0.0;
  if (B.zoom && sp > 6 && Math.random() < dt * 14) emit('spark', { x: B.pos.x, y: B.pos.y + 0.3, z: B.pos.z }, 1, 0.3, 0.5);
}

/* ---------- fox update ---------- */
function foxOK(x, z) {
  if (groundH(x, z) < WATER_Y + 0.1) return false;
  if (Math.abs(x - GARDEN.x) < GARDEN.h + 1.5 && Math.abs(z - GARDEN.z) < GARDEN.h + 1.5) return false;
  for (const c of colliders) if (c.solid && c.type === 'cyl' && Math.hypot(x - c.x, z - c.z) < c.r + 0.7) return false;
  return true;
}
function foxMove(tx, tz, speed, dt) {
  const dx = tx - F.pos.x, dz = tz - F.pos.z, d = Math.hypot(dx, dz); if (d < 0.05) return d;
  const nx = F.pos.x + dx / d * speed * dt, nz = F.pos.z + dz / d * speed * dt;
  if (foxOK(nx, nz)) { F.pos.x = nx; F.pos.z = nz; }
  else if (foxOK(F.pos.x + dz / d * speed * dt, F.pos.z - dx / d * speed * dt)) { F.pos.x += dz / d * speed * dt; F.pos.z -= dx / d * speed * dt; }
  else if (F.state === 'wander') F.t = 0;
  F.pos.y = groundH(F.pos.x, F.pos.z);
  let dy = Math.atan2(dx, dz) - F.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); F.yaw += dy * Math.min(1, dt * 8);
  return d;
}
function stepFox(dt) {
  F.t -= dt; F.cool -= dt; F.phase += dt * 10;
  const dB = Math.hypot(B.pos.x - F.pos.x, B.pos.z - F.pos.z), visible = B.state !== 'hidden' && B.state !== 'tunnel' && B.pos.y < 3.2;
  if (F.state === 'rest') { if (F.t <= 0) { F.state = 'wander'; F.tx = sr(-60, 60); F.tz = sr(-60, 60); F.t = 12; } }
  else if (F.state === 'wander') {
    const d = foxMove(F.tx, F.tz, 1.9, dt);
    if (d < 1.5 || F.t <= 0) { if (Math.random() < 0.5) { F.state = 'rest'; F.t = sr(4, 8); } else { F.tx = sr(-60, 60); F.tz = sr(-60, 60); F.t = 12; } }
  } else if (F.state === 'alert') { if (F.t <= 0) { F.state = 'chase'; F.chase = 9; } }
  else if (F.state === 'chase') {
    F.chase -= dt; foxMove(B.pos.x, B.pos.z, 4.7, dt);
    if (!visible || dB > 26 || F.chase <= 0) { F.state = 'rest'; F.t = 4; F.cool = 8; toast('The fox lost you… 🦊💤', 2); }
    else if (dB < 1.15 && B.pos.y < F.pos.y + 1.7) { F.state = 'rest'; F.t = 8; F.cool = 14; SFX.sad(); respawn('Boop! The fox nuzzled you back to safety 🦊', 10); }
  }
  if ((F.state === 'wander' || F.state === 'rest') && F.cool <= 0 && visible && dB < 12) { F.state = 'alert'; F.t = 0.6; SFX.alert(); toast('The fox noticed you! Zoom away or hide (H)!', 2.6); }
  /* visuals */
  fox.position.set(F.pos.x, F.pos.y, F.pos.z); fox.rotation.y = F.yaw;
  const moving = F.state === 'wander' || F.state === 'chase', legs = foxRig.userData.legs;
  legs.forEach((l, i) => { l.rotation.x = moving ? Math.sin(F.phase * (F.state === 'chase' ? 1.6 : 1) + (i % 2) * Math.PI) * 0.7 : 0; });
  foxRig.position.y = moving ? Math.abs(Math.sin(F.phase)) * 0.08 : (F.state === 'rest' ? -0.28 : 0);
  foxRig.scale.y = F.state === 'rest' ? 0.82 : 1; foxRig.userData.head.rotation.x = F.state === 'rest' ? 0.5 : 0;
  foxRig.userData.tail.rotation.y = Math.sin(simTime * 3) * 0.4;
  foxShadow.position.set(F.pos.x, F.pos.y + 0.06, F.pos.z);
  zzz.visible = F.state === 'rest'; zzz.position.set(F.pos.x, F.pos.y + 2 + Math.sin(simTime * 2) * 0.15, F.pos.z);
  bang.visible = F.state === 'alert'; bang.position.set(F.pos.x, F.pos.y + 2.2, F.pos.z);
}

/* ---------- bunny animation ---------- */
function animateBunny(dt) {
  B.sink += ((B.state === 'hidden' ? 1 : 0) - B.sink) * Math.min(1, dt * 8);
  bunny.position.set(B.pos.x, B.pos.y - B.sink * 1.05, B.pos.z);
  let sy = 1, sxz = 1, ty = 0;
  if (B.charging) { sy = 1 - 0.34 * B.charge; sxz = 1 + 0.22 * B.charge; }
  else if (!B.grounded) { const k = clamp(B.vy * 0.022, -0.22, 0.34); sy = 1 + k; sxz = 1 - k * 0.5; }
  else { sy = 1 - B.squash * 0.3; sxz = 1 + B.squash * 0.18; }
  if (B.zoom && !B.charging) { sy *= 0.85; sxz *= 1.08; }
  rig.scale.set(sxz, sy, sxz);
  let tx = 0, tz = 0, spin = 0;
  if (B.state === 'digging') { tx = 0.85 + Math.sin(B.stateT * 40) * 0.08; }
  else if (!B.grounded) tx = clamp(-B.vy * 0.03, -0.4, 0.5) + (B.zoom ? 0.2 : 0);
  else if (B.charging) tx = -0.15 * B.charge;
  if (B.binkyT > 0) { const p = 1 - B.binkyT / 0.85; spin = p * Math.PI * 2; tz = Math.sin(p * Math.PI * 2) * 0.5; tx = -0.3 * Math.sin(p * Math.PI); }
  tilt.rotation.x += (tx - tilt.rotation.x) * Math.min(1, dt * 14); tilt.rotation.z += (tz - tilt.rotation.z) * Math.min(1, dt * 14);
  rig.rotation.y = 0; bunny.rotation.y = B.yaw + spin;
  const bob = B.munch > 0 ? Math.sin(B.munch * 40) * 0.12 : 0; head.rotation.x = bob + (B.state === 'digging' ? -0.4 : 0);
  const eb = B.binkyT > 0 ? 1 : 0;
  ears.forEach((e, i) => {
    const sd = i ? 1 : -1, want = B.zoom ? -1.0 : (eb ? -0.2 : -0.1 - clamp(B.vy * 0.04, -0.5, 0.7)); e.rotation.x += (want - e.rotation.x) * Math.min(1, dt * 10);
    e.rotation.z = sd * (-0.12 - (eb ? 0.5 : 0)) + Math.sin(simTime * 2 + i) * 0.04 + (B.munch > 0 ? Math.sin(B.munch * 30 + i) * 0.1 : 0);
  });
  tail.scale.setScalar(0.17 + Math.sin(simTime * 12) * (B.grounded && Math.hypot(B.vx, B.vz) < 0.5 ? 0.01 : 0.02));
  B.blinkT -= dt; const bl = B.blinkT < 0.12 && B.blinkT > 0 ? 0.1 : 1; eyeL.scale.y = eyeR.scale.y = 0.085 * bl; if (B.blinkT < 0) B.blinkT = rand(2.5, 5);
  const feetK = B.grounded ? 0 : 0.5; feet.forEach(f => f.rotation.x = feetK);
  const gh = B.support ? B.support.top : groundH(B.pos.x, B.pos.z);
  shadow.position.set(B.pos.x, gh + 0.07, B.pos.z); const hh = Math.max(0, B.pos.y - gh); shadow.scale.setScalar(clamp(1 - hh * 0.12, 0.35, 1)); shadow.material.opacity = 0.28 * (1 - B.sink);
  zoomTrail.position.set(B.pos.x, B.pos.y + 0.5, B.pos.z); zoomTrail.material.opacity += ((B.zoom ? 0.7 : 0) - zoomTrail.material.opacity) * Math.min(1, dt * 6);
}

/* ---------- world update ---------- */
function updateWorld(dt) {
  simTime += dt; skyMat.uniforms.time.value = simTime;
  /* movers */
  for (const m of MOVERS) {
    const s = Math.sin(simTime * (Math.PI * 2 / m.per) + m.ph), nz = m.bz + s * m.amp; m.c.dz = nz - m.c.z; m.c.dx = 0; m.c.z = nz; m.g.position.z = nz;
  }
  /* pads */
  const btnNear = Math.hypot(B.pos.x - BTN.x, B.pos.z - BTN.z) < 1.7 && B.pos.y < btnFlower.position.y + 1;
  if (btnNear && padTimer < 12 && B.state === 'normal') { if (padTimer <= 0) { SFX.bloom(); toast('The lily pads bloom! Take your time 🪷', 3); emit('spark', btnFlower.position, 10, 2, 3); } padTimer = 30; }
  if (padTimer > 0) padTimer -= dt;
  PADS.forEach((p, i) => {
    const want = padTimer > 0 ? 1 : 0, blink = padTimer > 0 && padTimer < 4 ? (Math.sin(simTime * 14) > 0 ? 1 : 0.55) : 1;
    p.s += (want - p.s) * Math.min(1, dt * 4); p.m.scale.setScalar(Math.max(0.001, p.s * blink)); p.c.off = !(padTimer > 0.15);
    p.m.position.y = 0.1 + Math.sin(simTime * 2 + i) * 0.02;
  });
  btnCore.material.emissive.setHex(padTimer > 0 ? 0xff8a40 : 0xffc860); btnGlow.material.opacity = padTimer > 0 ? 1 : 0.55 + Math.sin(simTime * 3) * 0.2; btnFlower.scale.setScalar(1 + Math.sin(simTime * 3) * 0.04);
  /* carrots */
  for (const c of CARROTS) {
    if (!c.active) { c.t -= dt; if (c.t <= 0 && !c.temp) { c.active = true; c.g.visible = true; } continue; }
    c.g.position.y = c.gy + 0.85 + Math.sin(simTime * 2.2 + c.ph) * 0.12; c.g.rotation.y += dt * 1.4;
    if (B.state === 'normal' || B.state === 'digging') { const dx = B.pos.x - c.x, dz = B.pos.z - c.z, dy = (B.pos.y + 0.5) - c.g.position.y; if (dx * dx + dz * dz < 1.9 && Math.abs(dy) < 1.6) eatCarrot(c); }
  }
  /* buried sparkles */
  for (const b of BURIED) if (!b.found) { b.s.material.opacity = 0.45 + Math.sin(simTime * 3 + b.ph) * 0.35; const s = 1 + Math.sin(simTime * 3 + b.ph) * 0.2; b.s.scale.set(1.2 * s, 1.2 * s, 1); }
  /* stars */
  for (const s of STARS) if (!s.got) {
    s.g.rotation.y += dt * 1.6; s.g.position.y = s.base + Math.sin(simTime * 2 + s.x) * 0.18;
    if (Math.hypot(B.pos.x - s.x, B.pos.z - s.z) < 1.5 && Math.abs(B.pos.y + 0.5 - s.g.position.y) < 1.6 && B.state === 'normal') collectStar(s);
  }
  /* ambience */
  bubbles.forEach(b => { b.m.position.y = b.y + Math.sin(simTime * b.sp + b.ph) * 1.2; });
  floaters.forEach(f => { f.g.position.y = f.y + Math.sin(simTime * 0.4 + f.ph) * 1.5; });
  wheel.rotation.z += dt * 0.05; wheel.children.forEach(c => { if (c.userData.gondola) c.rotation.z = -wheel.rotation.z; });
  const fp = flyGeo.attributes.position;
  for (let i = 0; i < FLY_N; i++) { fp.array[i * 3 + 1] += Math.sin(simTime * 0.7 + flyPh[i]) * dt * 0.4; fp.array[i * 3] += Math.cos(simTime * 0.3 + flyPh[i]) * dt * 0.25; }
  fp.needsUpdate = true;
  water.material.opacity = 0.7 + Math.sin(simTime * 1.5) * 0.04; water.position.y = WATER_Y + Math.sin(simTime * 1.2) * 0.02;
  /* day -> night finale */
  nightT += (nightTarget - nightT) * Math.min(1, dt * 0.35);
  const u = skyMat.uniforms; u.top.value.copy(DAY.top).lerp(NIGHT.top, nightT); u.mid.value.copy(DAY.mid).lerp(NIGHT.mid, nightT); u.bot.value.copy(DAY.bot).lerp(NIGHT.bot, nightT); u.night.value = nightT;
  scene.fog.color.copy(DAY.fog).lerp(NIGHT.fog, nightT); hemi.color.copy(DAY.hemiS).lerp(NIGHT.hemiS, nightT); hemi.groundColor.copy(DAY.hemiG).lerp(NIGHT.hemiG, nightT); sun.color.copy(DAY.sun).lerp(NIGHT.sun, nightT);
  hemi.intensity = 0.62 - nightT * 0.1; sun.intensity = 0.5 - nightT * 0.2; flyMat.size = 0.55 + nightT * 0.5;
  if (window.__doorPane) window.__doorPane.material.opacity = 0.55 + nightT * 0.4 + Math.sin(simTime * 2) * 0.05;
  doorGlow.material.opacity = 0.55 + nightT * 0.45;
}

/* ---------- hud ---------- */
function updateHud(dt) {
  if (started) {
    if (B.state !== 'hidden' || true) B.hunger = Math.max(0, B.hunger - dt * (B.zoom ? 1.8 : 0.85));
    if (B.joyT > 0) { B.joyT -= dt; if (B.joyT <= 0) { B.joyT = 0; if (B.zoom) B.zoom = false; toast('The joy fades… eat 3 more carrots for more! 🥕', 3); } }
    if (B.hunger < 25 && !lowHungerWarned) { lowHungerWarned = true; toast('Your tummy rumbles… find a carrot 🥕', 3); SFX.low(); }
  }
  $('hungerFill').style.width = B.hunger + '%'; $('hungerWrap').classList.toggle('low', B.hunger < 25);
  const pips = $('pips').children; for (let i = 0; i < 3; i++) pips[i].classList.toggle('on', B.joyT > 0 || i < B.pips);
  $('joyFill').style.width = (B.joyT > 0 ? B.joyT / 30 * 100 : 0) + '%'; $('joyWrap').classList.toggle('joy', B.joyT > 0);
  $('bZoom').classList.toggle('locked', B.joyT <= 0); $('bBinky').classList.toggle('locked', B.joyT <= 0); $('bZoom').classList.toggle('active', B.zoom);
  $('starCount').textContent = B.stars;
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('show'); }
  $('fade').style.opacity = B.fade;
  /* contextual hints */
  let h = '';
  if (!started) h = '';
  else if (B.state === 'hidden') h = 'Hidden! Press H, jump or move to pop out';
  else if (Math.hypot(B.pos.x - BTN.x, B.pos.z - BTN.z) < 6 && padTimer <= 0 && !STARS[1].got) h = 'Hop onto the glowing flower!';
  else if (TUNNELS.some(t => Math.hypot(t.x - B.pos.x, t.z - B.pos.z) < 3.2) && B.state === 'normal') h = 'Dig here to tunnel under the hedge! (F)';
  else if (B.support && B.support.top > 3.5 && B.support.top < 4.5 && !STARS[3].got) h = B.joyT > 0 ? 'Time for a binky! (B)' : 'That ledge is high… a joyful binky could reach it!';
  else if (B.hunger < 25) h = 'Find a carrot 🥕';
  setHint(h);
}

/* ---------- camera ---------- */
function updateCamera(dt) {
  if (!started) { cam.yaw += dt * 0.12; }
  cam.yaw += ((keys.KeyQ ? 1 : 0) - (keys.KeyE ? 1 : 0)) * dt * 1.8;
  const want = B.state === 'hidden' ? 4.6 : 7.6 + (B.zoom ? 1.8 : 0);
  cam.dist += (want - cam.dist) * Math.min(1, dt * 2);
  const ty = B.pos.y + 1.0 - B.sink * 0.7; cam.target.x += (B.pos.x - cam.target.x) * Math.min(1, dt * 7); cam.target.z += (B.pos.z - cam.target.z) * Math.min(1, dt * 7); cam.target.y += (ty - cam.target.y) * Math.min(1, dt * 5);
  const cp = Math.cos(cam.pitch), d = cam.dist;
  let cx = cam.target.x + Math.sin(cam.yaw) * cp * d, cz = cam.target.z + Math.cos(cam.yaw) * cp * d, cy = cam.target.y + Math.sin(cam.pitch) * d;
  const gmin = groundH(cx, cz) + 0.7; if (cy < gmin) cy = gmin;
  camera.position.set(cx, cy, cz); camera.lookAt(cam.target.x, cam.target.y + 0.2, cam.target.z);
  const fovWant = B.zoom ? 74 : 60; cam.fov += (fovWant - cam.fov) * Math.min(1, dt * 4); if (Math.abs(camera.fov - cam.fov) > 0.05) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
  skyGroup.position.copy(camera.position);
}

/* ---------- main loop ---------- */
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (started) { stepBunny(dt); stepFox(dt); } else { stepFox(0); }
  if (!started) { B.vx = B.vz = 0; }
  updateWorld(dt); animateBunny(dt); updateParticles(dt); updateHud(dt); updateCamera(dt);
  renderer.render(scene, camera);
}
function startGame() {
  if (started) return; started = true; initAudio(); $('title').classList.add('hide');
  setTimeout(() => toast('Tummy rumbly? Hop to the picnic blanket for carrots 🥕', 4.5), 600);
}
$('startBtn').addEventListener('click', startGame);
addEventListener('keydown', e => { if (!started && (e.code === 'Enter' || e.code === 'Space')) startGame(); });
$('again').addEventListener('click', () => $('finale').classList.remove('show'));
if (matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window) document.body.classList.add('touch');
window.__dbg = { B, F, cam, colliders, CARROTS, STARS, startGame, TUNNELS, BTN, MOVERS, get padTimer() { return padTimer; }, set padTimer(v) { padTimer = v; } };
requestAnimationFrame(frame);
