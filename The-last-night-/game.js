'use strict';
let appState = 'MAIN_MENU'; // MAIN_MENU | SETTINGS | CREDITS | GAMEPLAY
const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
const pad = document.getElementById('pad');
const SPEED = 280, STEP = 40; // STEP: ระยะเดินต่อ 1 เฟรมภาพ

// จุดยึดของแต่ละเฟรมในรูป: [กึ่งกลางหัว, ระดับเท้า] แถว = ลง, ขึ้น, ซ้าย, ขวา
const FRAMES = [
  [[155,277],[468,277],[782,277],[1096,277]],
  [[154,595],[468,593],[781,593],[1095,593]],
  [[157,895],[471,895],[784,899],[1098,898]],
  [[156,1207],[470,1208],[783,1208],[1097,1208]]
];
const IDLE = [0, 0, 0, 1];
const SW = 180, SH = 270, FOOT = 266, SCALE = 150 / 260;
const DEBUG = location.search.includes('debug');

const player = { x: 550, y: 620, dir: 0, walked: 0, moving: false }; // x,y = จุดกลางเท้า
let room = 'bedroom', left = SURVIVAL_DURATION, doorOpen = false, won = false;
const load = src => { const i = new Image(); i.failed = false; i.onerror = () => i.failed = true; i.src = src; return i; };
const img = load('assets/player/player.png');
const art = Object.fromEntries(Object.keys(ROOMS).map(k => [k, load(`assets/environment/${k}.png`)]));
let loaded = false; // โหลดครบแล้วไม่ต้องตรวจซ้ำทุกเฟรม
const ready = () => loaded || (loaded = [img, ...Object.values(art)].every(i => i.complete && i.naturalWidth));

const inside = (x, y, [l, t, r, b]) => x >= l && x <= r && y >= t && y <= b;
function blocked(x, y) {
  const areas = room === 'hallway' && doorOpen ? [...ROOMS[room].walk, EXIT.walk] : ROOMS[room].walk;
  const corners = [[x - 22, y - 18], [x + 22, y - 18], [x - 22, y], [x + 22, y]];
  return !corners.every(c => areas.some(a => inside(...c, a))) ||
    ROOMS[room].solid.some(([l, t, r, b]) => x + 22 > l && x - 22 < r && y > t && y - 18 < b);
}

function restart() { // เริ่มรอบใหม่โดยไม่รีโหลดหน้า
  Object.assign(player, { x: 550, y: 620, dir: 0, walked: 0, moving: false });
  room = 'bedroom'; left = SURVIVAL_DURATION; doorOpen = won = false; ghostReset();
  keys.clear(); release(); setFlashlight(LIGHTING.flashlightStartsOn); invalidateScene();
}
const nearExit = () => room === 'hallway' && inside(player.x, player.y, EXIT.zone);
function interact() {
  if (won) restart();
  else if (caught) return;
  else if (hidden) setHidden(null);
  else if (nearHide()) setHidden(nearHide());
  else if (nearExit() && left <= 0) doorOpen = true;
}
addEventListener('keydown', e => { if (appState === 'GAMEPLAY' && e.code === 'KeyE' && !e.repeat) interact(); });
const useButton = document.getElementById('use'); // pointerdown: กดได้แม้อีกนิ้วค้าง D-pad
useButton.addEventListener('pointerdown', e => { e.preventDefault(); interact(); });
useButton.addEventListener('click', e => { if (e.detail === 0) interact(); });

const keys = new Set();
let touch = { x: 0, y: 0 }, padId = null;
addEventListener('keydown', e => {
  if (appState === 'GAMEPLAY' && /^(Key[WASD]|Arrow)/.test(e.code)) { e.preventDefault(); keys.add(e.code); }
});
addEventListener('keyup', e => keys.delete(e.code));
function release() { touch = { x: 0, y: 0 }; padId = null; }
addEventListener('blur', () => { keys.clear(); release(); });
function steer(e) {
  const r = pad.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1;
  touch = { x: Math.abs(x) > .33 ? Math.sign(x) : 0, y: Math.abs(y) > .33 ? Math.sign(y) : 0 };
}
pad.addEventListener('pointerdown', e => { padId = e.pointerId; pad.setPointerCapture(padId); steer(e); });
pad.addEventListener('pointermove', e => { if (e.pointerId === padId) steer(e); });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'])
  pad.addEventListener(t, e => { if (e.pointerId === padId) release(); });
pad.addEventListener('contextmenu', e => e.preventDefault());

function update(dt, real) {
  if (appState !== 'GAMEPLAY' || won || caught || !ready()) return;
  if (left > 0) {
    left = Math.max(0, left - real);
    if (!left) chime();
  }
  if (hidden) return ghostUpdate(dt, real);
  const down = (a, b) => keys.has(a) || keys.has(b) ? 1 : 0;
  let dx = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft') || touch.x;
  let dy = down('KeyS', 'ArrowDown') - down('KeyW', 'ArrowUp') || touch.y;
  if (dx) player.dir = dx < 0 ? 2 : 3;
  else if (dy) player.dir = dy < 0 ? 1 : 0;
  const n = Math.hypot(dx, dy) || 1, ox = player.x, oy = player.y;
  const mx = dx / n * SPEED * dt, my = dy / n * SPEED * dt;
  if (!blocked(player.x + mx, player.y)) player.x += mx;   // แยกแกน เพื่อให้ไถลตามผนังได้
  if (!blocked(player.x, player.y + my)) player.y += my;
  const moved = Math.hypot(player.x - ox, player.y - oy);
  player.moving = moved > 0;
  player.walked = player.moving ? player.walked + moved : 0;
  const door = ROOMS[room].doors.find(d => inside(player.x, player.y, d[0]));
  if (door) [, room, player.x, player.y] = door;
  if (doorOpen && room === 'hallway' && player.x < EXIT.outsideX) won = true;
  if (!won) ghostUpdate(dt, real);
}

let box = SQUARE;
function resize() {
  box = ROOMS[room].view;
  const w = box[2] - box[0], h = box[3] - box[1];
  const s = Math.min(innerWidth / w, innerHeight / h), d = devicePixelRatio || 1;
  canvas.style.width = w * s + 'px'; canvas.style.height = h * s + 'px';
  canvas.width = Math.round(w * s * d); canvas.height = Math.round(h * s * d);
  invalidateScene(); // การตั้งขนาด canvas จะล้างภาพ จึงต้องวาดใหม่
}
addEventListener('resize', resize);
resize();

const hud = document.getElementById('hud'), use = document.getElementById('use');
function drawPlayer(col) {
  ctx.imageSmoothingEnabled = false; // ตัวละครเป็น pixel art
  const [cx, fy] = FRAMES[player.dir][col];
  ctx.drawImage(img, cx - SW / 2, fy - FOOT, SW, SH,
    player.x - SW * SCALE / 2, player.y - FOOT * SCALE, SW * SCALE, SH * SCALE);
}
function draw() {
  if (box !== ROOMS[room].view) resize();
  if (!ready()) {
    const failed = [img, ...Object.values(art)].find(i => i.failed);
    hud.textContent = failed ? 'โหลดไฟล์ไม่ได้: ' + failed.src : 'กำลังโหลด...'; return;
  }
  const col = player.moving ? Math.floor(player.walked / STEP) % 4 : IDLE[player.dir];
  const g = ghostHere();
  const actors = c => { // วาดตัวที่อยู่ด้านบนก่อน
    const me = () => { if (!hidden) drawPlayer(c); };
    if (!g) return me();
    if (ghost.y < player.y) { drawGhost(); me(); } else { me(); drawGhost(); }
  };
  renderScene(ctx, box, room, art[room], player, col, actors, {
    key: `${!!hidden} ${g ? [ghost.x, ghost.y, ghost.dir, ghostFrame()] : ''}`,
    bounds: g ? [ghost.x - 80, ghost.y - 190, ghost.x + 80, ghost.y + 15] : null
  }); // ห้อง ตัวละคร ความมืด (lighting.js)
  if (DEBUG) {
    toWorld(ctx, box);
    const rect = (c, list) => { ctx.strokeStyle = c; ctx.lineWidth = 3; for (const [l, t, r, b] of list) ctx.strokeRect(l, t, r - l, b - t); };
    rect('lime', ROOMS[room].walk); rect('red', ROOMS[room].solid); rect('cyan', ROOMS[room].doors.map(d => d[0]));
  }
  const s = Math.ceil(left);
  const timer = left > 0 ? `เอาตัวรอดอีก ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : 'ประตูหน้าบ้านปลดล็อกแล้ว';
  const spot = nearHide();
  const tip = won ? 'คุณออกจากบ้านได้แล้ว'
    : hidden ? `ซ่อนอยู่ (${hidden.name}) กด E หรือ "ใช้" เพื่อออก`
    : spot ? `กด E หรือ "ใช้" เพื่อซ่อน (${spot.name})`
    : !nearExit() ? '' : left > 0 ? 'ประตูหน้าบ้านล็อกอยู่' : doorOpen ? 'ประตูเปิดแล้ว เดินออกไปทางซ้าย' : 'กด E หรือปุ่ม "ใช้" เพื่อเปิดประตู';
  const text = `${ROOMS[room].name} | ${timer}${tip ? '\n' + tip : ''}`;
  if (hud.textContent !== text) hud.textContent = text;
  use.hidden = caught || !(won || hidden || spot || (nearExit() && left <= 0 && !doorOpen));
  const label = won ? 'เล่นใหม่' : 'ใช้';
  if (use.textContent !== label) use.textContent = label;
}

let last;
document.addEventListener('visibilitychange', () => { last = undefined; keys.clear(); release(); }); // สลับแท็บ = หยุดเวลา
function loop(now) {
  const real = Math.min(now - (last ?? now), 1000) / 1000;
  update(Math.min(real, .05), real);
  last = now;
  if (appState === 'GAMEPLAY') draw(); // ไม่วาดแสงหลังเมนู
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
