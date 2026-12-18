/* Tiny WebAudio engine: dreamy music-box loop + soft sfx. No assets. */
let vol = 0.55, AC = null, master = null, wet = null, noiseBuf = null, muted = false, musicTimer = null, barIdx = 0, nextBarAt = 0;

const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = AC.createGain(); master.gain.value = muted ? 0 : vol; master.connect(AC.destination);
  // dreamy echo
  const dly = AC.createDelay(1.5); dly.delayTime.value = 0.42;
  const fb = AC.createGain(); fb.gain.value = 0.42;
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2000;
  dly.connect(lp); lp.connect(fb); fb.connect(dly); lp.connect(master);
  wet = AC.createGain(); wet.gain.value = 0.6; wet.connect(dly);
  // noise buffer
  noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  startMusic();
}

function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : vol; }
function setVolume(v) { vol = v * 0.9; if (master && !muted) master.gain.value = vol; }

function tone(f, dur = 0.3, type = 'sine', g = 0.1, slide = 0, delay = 0, send = 0.5, attack = 0.01) {
  if (!AC) return;
  const t = AC.currentTime + delay;
  const o = AC.createOscillator(), v = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f + slide), t + dur);
  v.gain.setValueAtTime(0.0001, t);
  v.gain.linearRampToValueAtTime(g, t + attack);
  v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(v); v.connect(master);
  if (send > 0) { const s = AC.createGain(); s.gain.value = send; v.connect(s); s.connect(wet); }
  o.start(t); o.stop(t + dur + 0.05);
}

function noise(dur = 0.15, g = 0.1, freq = 1200, q = 0.8, delay = 0, type = 'bandpass') {
  if (!AC) return;
  const t = AC.currentTime + delay;
  const s = AC.createBufferSource(); s.buffer = noiseBuf;
  const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const v = AC.createGain();
  v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(v); v.connect(master);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}

const CHORDS = [[48, 52, 55, 59], [45, 48, 52, 55], [41, 45, 48, 52], [43, 47, 50, 55]];
const SCALE = [0, 2, 4, 7, 9];
let lastNote = 72;

function startMusic() {
  nextBarAt = 0;
  const tick = () => {
    if (!AC) return;
    const now = AC.currentTime;
    if (now >= nextBarAt - 0.2) {
      const ch = CHORDS[barIdx % 4]; barIdx++;
      ch.forEach((m, i) => {
        const t = Math.max(now, nextBarAt) - now;
        tone(mtof(m), 7, 'sine', 0.028, 0, t + i * 0.05, 0.4, 1.6);
        tone(mtof(m) * 1.003, 7, 'triangle', 0.012, 0, t + i * 0.05, 0.3, 2.0);
      });
      nextBarAt = Math.max(now, nextBarAt) + 6;
    }
    // music-box notes
    if (Math.random() < 0.68) {
      const ch = CHORDS[(barIdx - 1 + 4) % 4];
      let m;
      if (Math.random() < 0.6) m = ch[Math.floor(Math.random() * 4)] + 12 * (1 + Math.floor(Math.random() * 2));
      else m = 60 + SCALE[Math.floor(Math.random() * 5)] + 12 * Math.floor(Math.random() * 2);
      if (Math.abs(m - lastNote) > 12) m = lastNote + (m > lastNote ? -12 : 12) * 0 + (Math.random() < .5 ? 2 : -2);
      lastNote = m;
      tone(mtof(m), 2.2, 'sine', 0.055, 0, 0, 0.7, 0.005);
      tone(mtof(m) * 2, 1.0, 'triangle', 0.012, 0, 0, 0.7, 0.005);
    }
  };
  tick();
  musicTimer = setInterval(tick, 780);
}

const SFX = {
  hop(p = 1) { tone(340 * p, 0.09, 'sine', 0.06, 220, 0, 0.1); },
  jump() { tone(300, 0.2, 'sine', 0.08, 500, 0, 0.3); },
  land() { tone(120, 0.1, 'sine', 0.05, -50, 0, 0); },
  eat() { noise(0.07, 0.2, 2400, 1.2); noise(0.07, 0.18, 1800, 1.2, 0.09); noise(0.07, 0.16, 2200, 1.2, 0.18); tone(700, 0.15, 'triangle', 0.05, 400, 0.22, 0.5); },
  dig() { noise(0.12, 0.14, 500, 0.6); },
  star() { [72, 76, 79, 84, 88].forEach((m, i) => tone(mtof(m), 1.4, 'sine', 0.08, 0, i * 0.1, 0.8)); },
  binky() { [72, 79, 84, 91].forEach((m, i) => tone(mtof(m), 0.5, 'triangle', 0.06, 0, i * 0.06, 0.6)); },
  zoom() { tone(220, 0.5, 'sawtooth', 0.025, 660, 0, 0.3); tone(440, 0.4, 'triangle', 0.05, 440, 0.1, 0.5); },
  splash() { noise(0.4, 0.2, 900, 0.5); tone(200, 0.25, 'sine', 0.05, -100, 0, 0.2); },
  alert() { tone(180, 0.18, 'square', 0.03, 120, 0, 0.1); },
  bloom() { [67, 72, 76].forEach((m, i) => tone(mtof(m), 0.9, 'sine', 0.07, 0, i * 0.09, 0.8)); },
  pop() { tone(260, 0.12, 'sine', 0.07, 300, 0, 0.2); },
  low() { tone(260, 0.4, 'sine', 0.05, -80, 0, 0.5); tone(200, 0.5, 'sine', 0.05, -60, 0.2, 0.5); },
  sad() { tone(330, 0.3, 'triangle', 0.05, -100, 0, 0.4); tone(250, 0.5, 'triangle', 0.05, -80, 0.25, 0.4); }
};
