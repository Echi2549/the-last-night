'use strict';
const KEY = 'tln-volume', volume = { master: 80, music: 60, sfx: 80 };
try { Object.assign(volume, JSON.parse(localStorage.getItem(KEY))); } catch {}
let audio, bus, ambient, meter;

function sound() { // เรียกจากการกด/แตะเท่านั้น ตามกฎเล่นเสียงอัตโนมัติของเบราว์เซอร์
  if (audio) return audio.resume();
  audio = new AudioContext();
  const gain = to => { const g = audio.createGain(); g.connect(to); return g; };
  meter = audio.createAnalyser(); meter.connect(audio.destination);
  const master = gain(meter);
  bus = { master, music: gain(master), sfx: gain(master) };
  ambient = { music: gain(bus.music), sfx: gain(bus.sfx) };
  applyVolume();
  for (const f of [55, 82.6]) { // เสียงหึ่งต่ำ (เพลงชั่วคราว)
    const o = audio.createOscillator(), g = gain(ambient.music);
    o.type = 'triangle'; o.frequency.value = f; g.gain.value = .12; o.connect(g); o.start();
  }
  const noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  noise.getChannelData(0).forEach((_, i, d) => d[i] = Math.random() * 2 - 1);
  const rain = audio.createBufferSource(), low = audio.createBiquadFilter(), g = gain(ambient.sfx);
  rain.buffer = noise; rain.loop = true; low.frequency.value = 1400; g.gain.value = .07;
  rain.connect(low).connect(g); rain.start();
  setAmbient();
}
function setAmbient() { // เสียงบรรยากาศดังเฉพาะในเมนู
  if (ambient) for (const g of Object.values(ambient)) g.gain.value = appState === 'GAMEPLAY' ? 0 : 1;
}
function applyVolume() {
  if (bus) for (const k in bus) bus[k].gain.value = volume[k] / 100;
}
function beep(freq, delay, length) {
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + delay;
  o.frequency.value = freq; g.gain.value = .15;
  o.connect(g).connect(bus.sfx); o.start(t); o.stop(t + length);
}
function chime() { beep(440, 0, .22); beep(660, .25, .22); }

function show(state) {
  appState = state;
  document.getElementById('menu').hidden = state === 'GAMEPLAY';
  document.getElementById('play').hidden = state !== 'GAMEPLAY';
  for (const s of document.querySelectorAll('#menu section')) s.hidden = s.id !== state;
  if (state === 'GAMEPLAY') { restart(); document.activeElement.blur(); }
  setAmbient();
}
for (const b of document.querySelectorAll('[data-go]'))
  b.addEventListener('click', () => { sound(); beep(220, 0, .08); show(b.dataset.go); });
for (const k in volume) {
  const slider = document.getElementById(k);
  slider.value = volume[k];
  slider.addEventListener('input', () => {
    volume[k] = Number(slider.value); sound(); applyVolume();
    try { localStorage.setItem(KEY, JSON.stringify(volume)); } catch {}
  });
  slider.addEventListener('change', () => { if (k !== 'music') beep(330, 0, .15); });
}
addEventListener('keydown', e => { if (e.code === 'Escape' && (appState === 'SETTINGS' || appState === 'CREDITS')) show('MAIN_MENU'); });
addEventListener('click', sound);
document.getElementById('retry').addEventListener('click', restart);
document.getElementById('home').addEventListener('click', () => { restart(); show('MAIN_MENU'); });
