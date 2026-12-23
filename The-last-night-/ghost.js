'use strict';
// The Listener: เห็น (มีแนวสายตา) หรือได้ยินผู้เล่นขยับใกล้ ๆ แล้วไล่
const gImg = load('assets/ghost/listener.png'); load('assets/ghost/jumpscare.png'); // โหลดรอไว้
// จุดยึดแต่ละเฟรม [กึ่งกลาง, เท้า] แถว = ลง, ขึ้น, ซ้าย, ขวา
const G_FRAMES = [
  [[199,305],[469,298],[763,302],[1054,305]], [[196,616],[471,623],[755,623],[1054,626]],
  [[184,935],[457,936],[746,937],[1045,942]], [[180,1256],[461,1256],[751,1256],[1045,1258]]
];
const HIDES = [
  { room: 'bedroom', zone: [150,450,462,545], name: 'ใต้เตียง' },
  { room: 'bedroom', zone: [760,425,850,690], name: 'ตู้เสื้อผ้า' },
  { room: 'storage_room', zone: [760,320,850,500], name: 'ใต้ผ้าคลุม' }
];
const ghost = {};
let hidden = null, caught = false, scareTimer, lightBefore = true;
const scare = document.getElementById('scare'), over = document.getElementById('over');

const nearHide = () => HIDES.find(h => h.room === room && inside(player.x, player.y, h.zone));
function setHidden(spot) {
  if (spot) { lightBefore = flashlightOn; setFlashlight(false); player.moving = false; }
  else setFlashlight(lightBefore);
  hidden = spot; invalidateScene();
}
function ghostReset() {
  Object.assign(ghost, { state: 'away', wait: GHOST.firstAt, t: 0, lost: 0, follow: 0, grace: 0, room: '', path: [], repath: 0, goal: null, walked: 0, dir: 0, x: 0, y: 0 });
  hidden = null; caught = false; clearTimeout(scareTimer);
  scare.hidden = over.hidden = true;
}
function ghostAppear() { // เข้ามาทางประตูที่ไกลผู้เล่นที่สุด
  const dist = p => Math.hypot(p[0] - player.x, p[1] - player.y);
  const spots = Object.values(ROOMS).flatMap(r => r.doors).filter(d => d[1] === room).map(d => [d[2], d[3]]);
  const [x, y] = spots.sort((a, b) => dist(b) - dist(a))[0];
  if (dist([x, y]) < 200) { ghost.wait = 1; return; }
  if (ghost.state === 'away') { ghost.state = 'search'; ghost.t = GHOST.search; }
  Object.assign(ghost, { x, y, room, path: [], goal: null, follow: 0, grace: 1.2 });
}
function clearLine(ax, ay, bx, by) {
  const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 15);
  for (let i = 1; i < n; i++) {
    const x = ax + (bx - ax) * i / n, y = ay + (by - ay) * i / n;
    if (ROOMS[room].solid.some(s => inside(x, y, s))) return false;
  }
  return true;
}
function findPath(tx, ty) { // BFS บนตาราง 30px หลบสิ่งกีดขวาง
  const start = [ghost.x, ghost.y, null], queue = [start], seen = new Set(['0,0']);
  let best = start;
  const d = n => Math.hypot(n[0] - tx, n[1] - ty);
  for (let i = 0; i < queue.length && d(best) > 30; i++) {
    for (const [dx, dy] of [[30,0],[-30,0],[0,30],[0,-30]]) {
      const x = queue[i][0] + dx, y = queue[i][1] + dy, k = `${x - ghost.x | 0},${y - ghost.y | 0}`;
      if (seen.has(k) || blocked(x, y)) continue;
      seen.add(k);
      const node = [x, y, queue[i]]; queue.push(node);
      if (d(node) < d(best)) best = node;
    }
  }
  const path = [];
  for (let n = best; n[2]; n = n[2]) path.unshift(n);
  return path;
}
function catchPlayer() {
  caught = true; player.moving = false; keys.clear(); release();
  scare.hidden = false;
  scareTimer = setTimeout(() => { scare.hidden = true; over.hidden = false; }, 2500);
}
function ghostUpdate(dt, real) {
  if (ghost.state === 'away') { if ((ghost.wait -= real) <= 0) ghostAppear(); return; }
  const leave = () => { ghost.state = 'away'; ghost.wait = GHOST.gap; ghost.room = ''; };
  if (ghost.room !== room) { // ผู้เล่นเปลี่ยนห้อง: ตามมาหลัง 3 วินาที
    ghost.state = 'search';
    if ((ghost.t -= real) <= 0) leave();
    else if ((ghost.follow += real) >= 3) ghostAppear();
    return;
  }
  ghost.grace -= real;
  const d = Math.hypot(player.x - ghost.x, player.y - ghost.y);
  const sensed = !hidden && ghost.grace <= 0 &&
    ((d < GHOST.sight && clearLine(ghost.x, ghost.y, player.x, player.y)) || (player.moving && d < GHOST.hearing));
  if (sensed) { ghost.state = 'chase'; ghost.lost = 0; }
  else if (ghost.state === 'chase' && (hidden || (ghost.lost += real) > 1.5)) {
    ghost.state = 'search'; ghost.t = GHOST.search; ghost.goal = null; ghost.path = [];
  }
  if (ghost.state === 'search' && (ghost.t -= real) <= 0) return leave();
  if (ghost.state === 'chase') ghost.goal = [player.x, player.y];
  else if (!ghost.goal || Math.hypot(ghost.goal[0] - ghost.x, ghost.goal[1] - ghost.y) < 40) {
    const [l, t, r, b] = ROOMS[room].walk[0];
    for (let i = 0; i < 20; i++) {
      ghost.goal = [l + Math.random() * (r - l), t + Math.random() * (b - t)];
      if (!blocked(...ghost.goal)) break;
    }
    ghost.path = [];
  }
  if ((ghost.repath -= real) <= 0 || !ghost.path.length) { ghost.path = findPath(...ghost.goal); ghost.repath = .4; }
  const next = ghost.path[0] || (ghost.state === 'chase' ? ghost.goal : null);
  if (next) {
    const dx = next[0] - ghost.x, dy = next[1] - ghost.y, n = Math.hypot(dx, dy);
    const step = Math.min(n, (ghost.state === 'chase' ? GHOST.chaseSpeed : GHOST.searchSpeed) * dt);
    if (n > 0 && !blocked(ghost.x + dx / n * step, ghost.y + dy / n * step)) {
      ghost.x += dx / n * step; ghost.y += dy / n * step; ghost.walked += step;
      ghost.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 2 : 3) : (dy < 0 ? 1 : 0);
    }
    if (n <= step + 1) ghost.path.shift();
  } else ghost.goal = null;
  if (!hidden && ghost.grace <= 0 && d < 55) catchPlayer();
}
const ghostHere = () => ghost.state !== 'away' && ghost.room === room;
const ghostFrame = () => Math.floor(ghost.walked / 30) % 4;
function drawGhost() {
  const [cx, fy] = G_FRAMES[ghost.dir][ghostFrame()], k = 170 / 290;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(gImg, cx - 105, fy - 304, 210, 310, ghost.x - 105 * k, ghost.y - 304 * k, 210 * k, 310 * k);
}
ghostReset();
