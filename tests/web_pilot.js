'use strict';
const $ = id => document.getElementById(id);
const canvas = $('game'), ctx = canvas.getContext('2d');
const THAI = 'คุณปู่ ที่นี่ ฟื้น ญาติ ฎีกา ฐาน น้ำ ผู้เฝ้า คืนที่ 5';
const KEY = 'tln_pilot';
const TESTS = [
  ['WP1', 'เปิดผ่านลิงก์ GitHub Pages ที่ขึ้นต้นด้วย https'],
  ['WP2', 'กรอบแดงอยู่กลางจอ ไม่ยืดเบี้ยว ไม่ถูกตัด'],
  ['WP3', 'มุมสีเหลืองทั้ง 4 ไม่ถูกรอยบากหรือขอบจอบัง (กดเต็มจอบนมือถือก่อน)'],
  ['WP4', 'ภาษาไทย สระ และวรรณยุกต์ แสดงถูกต้อง: ' + THAI],
  ['WP5', 'PC: WASD/ลูกศร + Shift ได้ / มือถือ: ลากจอยมุมซ้ายล่างได้'],
  ['WP6', 'กดเสียงซ้ายและขวา แล้วได้ยินถูกข้าง (ใส่หูฟัง)'],
  ['WP7', 'กดโหลดหน้าใหม่ แล้วเลขครั้งที่เปิดเพิ่มขึ้น'],
  ['WP8', 'เต็มจอได้ และถือแนวตั้งบนมือถือจะเห็นหน้าให้หมุนจอ'],
  ['WP9', 'สลับแท็บหรือแอปแล้วกลับมา เกมหยุดระหว่างออกไปและเล่นต่อได้'],
  ['WP10', 'ตัวเลข FPS ลื่นและนิ่งพอ']
];

// WP7
let save = { save_version: 1, opens: 0, results: {} }, storage = 'ใช้ได้';
try {
  const old = JSON.parse(localStorage.getItem(KEY));
  if (old && old.save_version === 1) save = old;
} catch (e) { storage = 'อ่านไม่ได้: ' + e.name; }
save.opens++;
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); }
  catch (e) { storage = 'บันทึกไม่ได้: ' + e.name; }
}
persist();

// WP2: height 360, width follows the screen between 16:9 and 20:9
const logicalWidth = (w, h) => Math.round(Math.min(800, Math.max(640, 360 * w / h)));
console.assert(logicalWidth(1920, 1080) === 640 && logicalWidth(2400, 1080) === 800 && logicalWidth(800, 800) === 640, 'logicalWidth');
function resize() { canvas.width = logicalWidth(innerWidth, innerHeight); }
addEventListener('resize', resize);
document.addEventListener('fullscreenchange', resize);
resize();

// WP5
const keys = new Set(), player = { x: 320, y: 220 };
let stick = null, usedKeys = false, usedTouch = false;
addEventListener('keydown', e => {
  if (e.code.startsWith('Arrow')) e.preventDefault();
  if (/^(Key[WASD]|Arrow|Shift)/.test(e.code)) { keys.add(e.code); usedKeys = true; }
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); stick = null; });
const point = e => {
  const r = canvas.getBoundingClientRect(), s = Math.min(r.width / canvas.width, r.height / 360);
  return { x: (e.clientX - r.left - (r.width - canvas.width * s) / 2) / s, y: (e.clientY - r.top - (r.height - 360 * s) / 2) / s };
};
canvas.addEventListener('pointerdown', e => {
  const p = point(e);
  if (stick || p.x > canvas.width / 2 || p.y < 180) return;
  stick = { id: e.pointerId, x: p.x, y: p.y, dx: 0, dy: 0 };
  canvas.setPointerCapture(e.pointerId);
  usedTouch = true;
});
canvas.addEventListener('pointermove', e => {
  if (!stick || e.pointerId !== stick.id) return;
  const p = point(e), dx = (p.x - stick.x) / 40, dy = (p.y - stick.y) / 40, n = Math.max(1, Math.hypot(dx, dy));
  stick.dx = dx / n; stick.dy = dy / n;
});
const endStick = e => { if (stick && e.pointerId === stick.id) stick = null; };
canvas.addEventListener('pointerup', endStick);
canvas.addEventListener('pointercancel', endStick);

// WP6
let audio;
function beep(pan) {
  audio = audio || new AudioContext();
  audio.resume();
  const osc = audio.createOscillator(), gain = audio.createGain(), p = audio.createStereoPanner();
  p.pan.value = pan; gain.gain.value = 0.15;
  osc.connect(gain).connect(p).connect(audio.destination);
  osc.start(); osc.stop(audio.currentTime + 0.5);
}
$('left').onclick = () => beep(-1);
$('right').onclick = () => beep(1);

// WP8
$('full').onclick = async () => {
  document.body.classList.add('lock');
  try { await $('stage').requestFullscreen(); await screen.orientation.lock('landscape'); }
  catch (e) { console.warn('fullscreen/orientation:', e.name); }
};
if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('lock');
$('reload').onclick = () => location.reload();

// WP9
let hides = 0, last = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hides++; keys.clear(); stick = null; }
  last = 0;
});

// report
TESTS.forEach(([id, text]) => {
  const li = document.createElement('li');
  li.append(id + ' ' + text, document.createElement('small'));
  ['ผ่าน', 'ไม่ผ่าน'].forEach(v => {
    const b = document.createElement('button');
    b.textContent = b.dataset.v = v;
    b.classList.toggle('on', save.results[id] === v);
    b.onclick = () => {
      save.results[id] = v; persist();
      li.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    };
    li.append(b);
  });
  $('tests').append(li);
});
const frames = [];
const fps = () => frames.length ? Math.round(1000 * frames.length / frames.reduce((a, b) => a + b)) : 0;
const worst = () => frames.length ? Math.max(...frames).toFixed(1) : '0';
function inset() {
  const s = getComputedStyle($('probe'));
  return [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].join(' ');
}
function evidence() {
  return {
    WP1: location.protocol + '//' + location.host,
    WP2: 'canvas ' + canvas.width + 'x360, window ' + innerWidth + 'x' + innerHeight,
    WP3: 'safe area (บน ขวา ล่าง ซ้าย) ' + inset(),
    WP5: 'คีย์บอร์ด: ' + (usedKeys ? 'ใช้แล้ว' : 'ยัง') + ' / จอย: ' + (usedTouch ? 'ใช้แล้ว' : 'ยัง'),
    WP7: 'เปิดครั้งที่ ' + save.opens + ', save_version ' + save.save_version + ', ' + storage,
    WP8: 'เต็มจอ: ' + (document.fullscreenElement ? 'ใช่' : 'ไม่') + ', ' + (screen.orientation ? screen.orientation.type : 'ไม่ทราบ'),
    WP9: 'ออกจากหน้า ' + hides + ' ครั้ง',
    WP10: fps() + ' FPS, เฟรมช้าสุด ' + worst() + ' ms'
  };
}
function report() {
  const ev = evidence();
  return ['Web Pilot ' + new Date().toLocaleString('th-TH'), navigator.userAgent]
    .concat(TESTS.map(([id]) => id + ': ' + (save.results[id] || 'ยังไม่ทดสอบ') + (ev[id] ? ' | ' + ev[id] : ''))).join('\n');
}
$('copy').onclick = async () => {
  $('report').value = report();
  try { await navigator.clipboard.writeText($('report').value); $('copy').textContent = 'คัดลอกแล้ว'; }
  catch (e) { $('report').select(); $('copy').textContent = 'กดค้างในช่องด้านล่างเพื่อคัดลอก'; }
};
setInterval(() => {
  const ev = evidence();
  document.querySelectorAll('#tests small').forEach((el, i) => el.textContent = ev[TESTS[i][0]] || '');
}, 500);

function loop(now) {
  const ms = last ? now - last : 0;
  last = now;
  const paused = getComputedStyle($('rotate')).display !== 'none';
  if (ms && !paused) {
    frames.push(ms);
    if (frames.length > 120) frames.shift();
    const down = (a, b) => keys.has(a) || keys.has(b) ? 1 : 0;
    let dx = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft'), dy = down('KeyS', 'ArrowDown') - down('KeyW', 'ArrowUp');
    const n = Math.hypot(dx, dy) || 1;
    dx /= n; dy /= n;
    if (stick) { dx = stick.dx; dy = stick.dy; }
    const speed = (down('ShiftLeft', 'ShiftRight') ? 180 : 100) * Math.min(ms, 50) / 1000;
    player.x = Math.min(canvas.width - 16, Math.max(0, player.x + dx * speed));
    player.y = Math.min(344, Math.max(0, player.y + dy * speed));
  }
  const w = canvas.width;
  ctx.fillStyle = '#10151f'; ctx.fillRect(0, 0, w, 360);
  ctx.strokeStyle = '#c33'; ctx.strokeRect((w - 640) / 2 + .5, .5, 639, 359);
  ctx.fillStyle = '#e8b45a';
  [[0, 0], [w - 16, 0], [0, 344], [w - 16, 344]].forEach(([x, y]) => ctx.fillRect(x, y, 16, 16));
  ctx.fillStyle = '#ded8c8'; ctx.font = '16px "Noto Sans Thai","Leelawadee UI",sans-serif';
  ctx.fillText(THAI, 24, 48);
  ctx.fillText(fps() + ' FPS', 24, 74);
  ctx.fillText('TEMP ผู้เล่น', player.x - 24, player.y - 6);
  ctx.fillRect(player.x, player.y, 16, 16);
  if (stick) {
    ctx.strokeStyle = '#ded8c8';
    ctx.beginPath(); ctx.arc(stick.x, stick.y, 40, 0, 7); ctx.stroke();
    ctx.fillRect(stick.x + stick.dx * 40 - 8, stick.y + stick.dy * 40 - 8, 16, 16);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
