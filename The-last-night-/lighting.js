'use strict';
// ความมืด แสงโคมไฟ และไฟฉาย (ปรับความรู้สึกของแสงได้จากตัวเลขในไฟล์นี้)
const LIGHTING = {
  darkness: 0.91,           // 0 = สว่างเท่าภาพเดิม, 1 = ดำสนิท
  flashlightStartsOn: true, // เริ่มเกมแบบเปิดไฟฉาย
  beamLength: 650,          // ระยะส่องของไฟฉาย (หน่วยเดียวกับแผนที่)
  beamHalfAngle: 22,        // ครึ่งหนึ่งของความกว้างลำแสง (องศา)
  haloRadius: 95,           // แสงจางรอบตัวตอนเปิดไฟฉาย
  haloStrength: .5,
  lampStrength: 0.5,        // ความแรงของแสงโคม
};
// โคมที่ติดอยู่ในภาพห้อง: [x, y, รัศมีแสง] ห้องครัวและห้องน้ำไม่มีโคม
const LAMPS = {
  bedroom: [[143, 470, 180]],
  hallway: [[214, 328, 115], [880, 328, 115], [205, 785, 115], [884, 785, 115]],
  living_room: [[205, 198, 190]],
  storage_room: [[904, 185, 180]],
};

const newLayer = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// แสงวงกลมขอบนุ่ม สร้างครั้งเดียวแล้วใช้ซ้ำ
function makeGlow(rgb) {
  const c = newLayer(256, 256), g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [stop, a] of [[0, 1], [.25, .85], [.5, .5], [.75, .17], [1, 0]]) grad.addColorStop(stop, `rgba(${rgb},${a})`);
  g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
  return c;
}
// ลำแสงไฟฉายชี้ไปทางขวา จางลงทั้งด้านข้างและปลายลำ สร้างครั้งเดียวแล้วหมุนตามทิศ
function makeBeam(halfAngle) {
  const half = halfAngle * Math.PI / 180, w = 256, h = Math.ceil(w * Math.sin(half)) * 2 + 2;
  const c = newLayer(w, h), g = c.getContext('2d'), px = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = x + .5, dy = y + .5 - h / 2;
    const side = 1 - smooth(half * .35, half, Math.abs(Math.atan2(dy, dx)));
    const far = 1 - smooth(.55, 1, Math.hypot(dx, dy) / w);
    px.data[(y * w + x) * 4 + 3] = Math.round(255 * side * far);
  }
  g.putImageData(px, 0, 0);
  return c;
}
const glow = makeGlow('0,0,0'), warm = makeGlow('255,150,55'), beam = makeBeam(LIGHTING.beamHalfAngle);
const BEAM_ANGLE = [Math.PI / 2, -Math.PI / 2, Math.PI, 0]; // ลง, ขึ้น, ซ้าย, ขวา (ตรงกับ player.dir)
// ---------- การวาดแบบประหยัดแรงเครื่อง ----------
// 1) ต่อหนึ่งห้อง เตรียมครั้งเดียว: ภาพห้อง (artCache), ความมืด+โคม (lampMask) และภาพห้องที่มืดแล้ว (baseCache)
// 2) ตอนเล่น วาดใหม่เฉพาะสี่เหลี่ยมรอบตัวละครกับลำแสง
// 3) ถ้าไม่มีอะไรเปลี่ยน (ยืนนิ่ง) ไม่วาดซ้ำ
// ชั้นความมืดใช้ความละเอียดครึ่งเดียวของแผนที่ เพื่อให้เบาเครื่อง
const LS = .5, dark = newLayer(547, 547), dctx = dark.getContext('2d');
const lampMask = newLayer(547, 547), artCache = newLayer(1, 1), baseCache = newLayer(1, 1);
let roomKey = '', frameKey = '', lastRect = null;
// เรียกเมื่อภาพบนจออาจหายหรือต้องสร้างใหม่ (เปลี่ยนขนาดจอ, กลับเข้าแท็บ)
function invalidateScene() { roomKey = ''; }
document.addEventListener('visibilitychange', invalidateScene);
document.getElementById('game').addEventListener('contextrestored', invalidateScene);

const spot = (target, sprite, x, y, r, a) => { target.globalAlpha = a; target.drawImage(sprite, x - r, y - r, r * 2, r * 2); };

function toWorld(c, view) {
  const k = c.canvas.width / (view[2] - view[0]);
  c.setTransform(k, 0, 0, k, -view[0] * k, -view[1] * k);
}
// ความมืดของห้องพร้อมแสงโคม คำนวณครั้งเดียวต่อห้อง
function buildLampMask(lamps) {
  const g = lampMask.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.clearRect(0, 0, lampMask.width, lampMask.height);
  g.fillStyle = `rgba(3,5,12,${LIGHTING.darkness})`;
  g.fillRect(0, 0, lampMask.width, lampMask.height);
  g.globalCompositeOperation = 'destination-out'; // "เจาะ" ความมืดตรงที่มีแสง
  g.setTransform(LS, 0, 0, LS, 0, 0);
  for (const [x, y, r] of lamps) spot(g, glow, x, y, r, LIGHTING.lampStrength);
}
// วางชั้นความมืดทับภาพ แล้วแต้มสีส้มอุ่นรอบโคม
function applyDark(ctx, mask, lamps) {
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(mask, 0, 0, mask.width / LS, mask.height / LS);
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y, r] of lamps) spot(ctx, warm, x, y, r * .7, .09);
  ctx.restore();
}
function buildRoom(ctx, view, roomImg, lamps) {
  const { width: w, height: h } = ctx.canvas;
  for (const c of [artCache, baseCache]) if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const a = artCache.getContext('2d'), b = baseCache.getContext('2d');
  toWorld(a, view);
  a.imageSmoothingEnabled = true; // ภาพห้องเป็นภาพวาด
  a.drawImage(roomImg, 0, 0, 1093, 1093);
  buildLampMask(lamps);
  b.setTransform(1, 0, 0, 1, 0, 0);
  b.drawImage(artCache, 0, 0);
  toWorld(b, view);
  applyDark(b, lampMask, lamps);
}
// สี่เหลี่ยม (พิกัดแผนที่) ที่ตัวละคร แสงรอบตัว และลำแสง แตะถึง
function lightBounds(player) {
  const px = player.x, py = player.y - 70, r = Math.max(LIGHTING.haloRadius, 100);
  let l = px - r, t = Math.min(py - r, player.y - 165), rt = px + r, btm = Math.max(py + r, player.y + 12);
  if (flashlightOn) {
    const len = LIGHTING.beamLength, half = beam.height * len / beam.width / 2;
    const [x0, y0, x1, y1] = [
      [-half, 0, half, len], [-half, -len, half, 0], [-len, -half, 0, half], [0, -half, len, half]
    ][player.dir]; // ลง, ขึ้น, ซ้าย, ขวา
    l = Math.min(l, px + x0); t = Math.min(t, py + y0); rt = Math.max(rt, px + x1); btm = Math.max(btm, py + y1);
  }
  return [l - 8, t - 8, rt + 8, btm + 8];
}
// แสงที่เคลื่อนที่ (รอบตัว + ไฟฉาย) เจาะลงบนความมืดของห้อง เฉพาะในกรอบ
function buildFrameMask(player, [l, t, r, b]) {
  const x = Math.max(0, Math.floor(l * LS) - 2), y = Math.max(0, Math.floor(t * LS) - 2);
  const w = Math.ceil(r * LS) + 2 - x, h = Math.ceil(b * LS) + 2 - y;
  const px = player.x, py = player.y - 70; // ระดับอกของตัวละคร
  dctx.save();
  dctx.setTransform(1, 0, 0, 1, 0, 0);
  dctx.beginPath(); dctx.rect(x, y, w, h); dctx.clip();
  dctx.clearRect(x, y, w, h);
  dctx.drawImage(lampMask, 0, 0);
  dctx.globalCompositeOperation = 'destination-out';
  dctx.setTransform(LS, 0, 0, LS, 0, 0);
  // แสงจาง ๆ รอบตัว ให้ยังหาตัวละครเจอแม้ปิดไฟฉาย
  spot(dctx, glow, px, py, flashlightOn ? LIGHTING.haloRadius : 100, flashlightOn ? LIGHTING.haloStrength : .25);
  if (flashlightOn) {
    const k = LIGHTING.beamLength / beam.width;
    dctx.translate(px, py);
    dctx.rotate(BEAM_ANGLE[player.dir]);
    dctx.globalAlpha = .96;
    dctx.drawImage(beam, 0, -beam.height * k / 2, beam.width * k, beam.height * k);
  }
  dctx.restore();
}
function renderScene(ctx, view, room, roomImg, player, frame, drawPlayer, extra) {
  const lamps = LAMPS[room] || [], cv = ctx.canvas;
  const newRoomKey = `${room} ${cv.width} ${cv.height}`;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (newRoomKey !== roomKey) {
    buildRoom(ctx, view, roomImg, lamps);
    ctx.drawImage(baseCache, 0, 0);
    roomKey = newRoomKey; frameKey = ''; lastRect = null;
  }
  const key = `${player.x} ${player.y} ${player.dir} ${frame} ${flashlightOn} ${extra.key}`;
  if (key === frameKey) return; // ไม่มีอะไรเปลี่ยน
  frameKey = key;

  // ลบแสงของเฟรมก่อน โดยคัดลอกภาพห้องที่มืดแล้วกลับมาเฉพาะจุดนั้น
  if (lastRect) ctx.drawImage(baseCache, ...lastRect, ...lastRect);
  const a = lightBounds(player), e = extra.bounds || a;
  const bounds = [Math.min(a[0], e[0]), Math.min(a[1], e[1]), Math.max(a[2], e[2]), Math.max(a[3], e[3])], k = cv.width / (view[2] - view[0]);
  const x = Math.max(0, Math.floor((bounds[0] - view[0]) * k)), y = Math.max(0, Math.floor((bounds[1] - view[1]) * k));
  const w = Math.min(cv.width, Math.ceil((bounds[2] - view[0]) * k)) - x;
  const h = Math.min(cv.height, Math.ceil((bounds[3] - view[1]) * k)) - y;
  lastRect = w > 0 && h > 0 ? [x, y, w, h] : null;
  if (!lastRect) return;

  buildFrameMask(player, bounds);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.drawImage(artCache, ...lastRect, ...lastRect);
  toWorld(ctx, view);
  drawPlayer(frame);
  applyDark(ctx, dark, lamps);
  ctx.restore();
}

// ปุ่มเปิดปิดไฟฉาย: ปุ่ม F บนคอม หรือปุ่ม "ไฟฉาย" บนจอ
const lightButton = document.getElementById('light');
let flashlightOn;
function setFlashlight(on) {
  flashlightOn = on;
  lightButton.textContent = on ? 'ไฟฉาย: เปิด' : 'ไฟฉาย: ปิด';
  lightButton.setAttribute('aria-pressed', on);
}
setFlashlight(LIGHTING.flashlightStartsOn);
addEventListener('keydown', e => {
  if (appState === 'GAMEPLAY' && e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) setFlashlight(!flashlightOn);
});
// ใช้ pointerdown เพื่อให้กดได้ขณะนิ้วอีกข้างกดปุ่มทิศทางค้างอยู่
lightButton.addEventListener('pointerdown', e => { e.preventDefault(); setFlashlight(!flashlightOn); });
lightButton.addEventListener('click', e => { if (e.detail === 0) setFlashlight(!flashlightOn); }); // กดด้วยคีย์บอร์ด
lightButton.addEventListener('contextmenu', e => e.preventDefault());
