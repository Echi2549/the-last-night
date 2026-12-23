# THE LAST NIGHT: สถานะโปรเจกต์ (2026-12-23)
HTML5 + CSS + JavaScript + Canvas 2D / PC และ Android (เบราว์เซอร์)

## ใช้งานได้แล้ว
- ตัวละคร pixel art เดิน 4 ทิศ (WASD, ลูกศร, ปุ่มทิศทางบนจอ)
- บ้าน 6 ห้อง: โถงเป็นศูนย์กลางเชื่อมห้องนอน ห้องนั่งเล่น ห้องครัว ห้องน้ำ ห้องเก็บของ, มีการชนผนังและเฟอร์นิเจอร์
- นับถอยหลัง 60 วินาที (config.js, เป็นค่าทดสอบ) -> ประตูหน้าบ้านปลดล็อก -> กด E หรือ "ใช้" -> เดินออก = ชนะ -> "เล่นใหม่"
- ความมืด แสงโคม และไฟฉาย (lighting.js)

## ไฟล์
- index.html หน้าแรก / game.html หน้าเกมและปุ่ม (CSS อยู่ในไฟล์) / game.js ระบบเกม
- rooms.js แผนที่ / config.js เวลา / lighting.js แสงและการวาดฉาก
- assets/player/player.png, assets/environment/*.png (6 ห้อง)

## ระบบแสง
- ความมืด LIGHTING.darkness = 0.91 ทุกห้อง
- โคมที่ติดอยู่ในภาพให้แสงส้มจาง ๆ: ห้องนอน 1, โถง 4, ห้องนั่งเล่น 1, ห้องเก็บของ 1 / ห้องครัวและห้องน้ำไม่มีโคม / ตะเกียงที่ไม่ได้จุดในภาพไม่ให้แสง
- ไฟฉายแบบ A (แคบ ส่องไกล): beamHalfAngle 22 องศา, beamLength 650, ขอบนุ่ม, หันตามตัวละคร 4 ทิศ, มีแสงจางรอบตัว (haloRadius 95)
- ควบคุม: ปุ่ม F (PC) หรือปุ่ม "ไฟฉาย" บนจอ, เริ่มเกมแบบเปิด, ไม่มีแบตเตอรี่

## วิธีวาด (สำคัญสำหรับคนพัฒนาต่อ)
- เตรียมภาพห้อง + ความมืด + โคม ครั้งเดียวต่อห้อง/ขนาดจอ
- แต่ละเฟรมวาดใหม่เฉพาะกรอบรอบตัวละครและลำแสง, ถ้าไม่มีอะไรเปลี่ยนจะไม่วาด
- **ถ้าเพิ่มสิ่งที่ขยับหรือเปลี่ยนเอง (ศัตรู, ของที่เคลื่อนที่, ไฟกระพริบ) ต้องแก้ renderScene ใน lighting.js ให้รู้ว่าต้องวาดใหม่ ไม่อย่างนั้นภาพจะค้าง** (frameKey = เงื่อนไขวาดใหม่, lightBounds = กรอบที่วาด)
- ถ้าเปลี่ยนภาพห้องหรือขนาด canvas ให้เรียก invalidateScene()

## ความเร็ว (การจำลองเท่านั้น ยังไม่ได้วัดบนอุปกรณ์จริง)
วิธีวัด: Chromium headless ไม่มี GPU, CPU ช้าลง 4 เท่า, เครื่องทดสอบ 2 คอร์, 3 รอบสลับเวอร์ชัน ใช้ค่ากลาง
มือถือ = จำลอง Pixel 7 แนวนอน (canvas 945x945), คอม = 1280x720 (canvas 720x720), เดิน = กดปุ่มจริงในห้องนอน

| ค่า | ก่อนปรับ (tln-house-lighting) | หลังปรับ |
|---|---|---|
| fps ตอนเดิน มือถือ / คอม | 20 / 28 | 43 / 56 |
| fps ยืนนิ่ง มือถือ / คอม | 22 / 29 | 60 / 60 |
| เวลาวาด 1 เฟรมตอนขยับ มือถือ / คอม (ms) | 45 / 31 | 16 / 10 |
| เฟรมแรกหลังเปลี่ยนห้อง มือถือ / คอม (ms) | 122 / 117 | 153 / 108 |

## ผลทดสอบ (Chromium headless)
- ภาพจากการวาดเฉพาะส่วน เทียบกับวาดใหม่ทั้งภาพ: ผ่าน 20/20 (คอม, มือถือแนวนอน/แนวตั้ง, ต่างกันไม่เกิน 2/255)
- แสงและปุ่ม: ผ่าน 62/62 (ข้อขอบลำแสงรอบแรกไม่ผ่านเพราะจุดวัดอยู่นอกภาพห้อง วัดใหม่ในห้องแล้วผ่าน)
- ระบบเกมเดิม: ผ่าน 42/43, การชนตรงกับ tln-house-exit-fix ทุกจุดที่สุ่ม
- ยังไม่ทดสอบ: PC จริง, Redmi 15C, Edge, Firefox, เสียง

## บั๊กที่แก้แล้ว
- ประตูทางออกเดินผ่านไม่ได้บางตำแหน่ง: พื้นที่กดใช้และช่องเดินตรงกันแล้วที่ตำแหน่งเท้า y 518-600 (EXIT ใน rooms.js)
- ลิงก์ Web Pilot ใน index.html ที่ไม่มีปลายทาง: ลบแล้ว

## ปัญหาและข้อจำกัดที่ยังเหลือ
- กดเฉียงออกนอกช่องจากขอบประตูทางออก (ซ้าย+ขึ้น ขอบบน / ซ้าย+ลง ขอบล่าง) จะชนกรอบประตู (การชนผนังตามปกติ)
- ปุ่ม "ใช้" กดไม่ติดขณะอีกนิ้วกดปุ่มทิศทางค้าง
- แสงไม่มีเงา ส่องทะลุเฟอร์นิเจอร์; ตัวละครวาดทับเฟอร์นิเจอร์ (ไม่มี foreground layer)
- ประตูทางออกดูคล้ายหน้าต่าง ภาพไม่เปลี่ยนเมื่อเปิด
- จอแนวตั้งภาพเกมเล็ก; ท่าเดินลงไม่สลับเท้า; ภาพห้องเป็นภาพวาด ไม่ใช่ pixel art
- ทุกห้องเปิดตลอด (ยังไม่ใช้กฎปลดล็อกตามคืนของ Canon)
- ยังไม่มีเมนูหลัก ปุ่มหยุด ศัตรู เงื่อนไขแพ้ ระบบบันทึก

## บันทึกจากทีมเดิม (ยกมา ยังไม่ได้ตรวจสอบ)
- GitHub: https://github.com/Echi2549/the-last-night (main, public): บันทึก 2026-12-22 ระบุว่ายังไม่ได้อัปโหลดและยังไม่เปิด Pages
- โปรเจกต์ Godot เดิม: ไม่แตะ
- ก่อนเริ่ม Day 2 Web Prototype ต้องใช้ข้อความ Canon C-01 ถึง C-20 (ไม่มีใน ZIP)
- รายการทดสอบ WP1-WP10 (บังคับบน PC Chrome/Edge และ Redmi 15C Chrome): ยังไม่ทดสอบ, รายละเอียดไม่มีใน ZIP

## Main menu (2026-12-22)
Added: menu.js, menu.css, assets/menu/house.jpg (crop of menu reference 2). Modified: game.html, game.js, lighting.js (F key only in gameplay).
Screens MAIN_MENU/SETTINGS/CREDITS/GAMEPLAY; timer starts at START; restart resets in place.
Audio is synthesized placeholder (TEMP): menu drone = music, menu rain/click/unlock chime = SFX. No in-game music.
Tested in headless Chromium only; real PC/Android and listening not tested. No in-game "back to menu" button.

## The Listener (2026-12-23)
Added: ghost.js, assets/ghost/*. Modified: game.js, game.html, lighting.js, config.js (duration 120), menu.js.
AI: search 10s, chase on line of sight or nearby movement (hearing), same room only, follows through doors after 3s.
Hiding: bed + wardrobe (bedroom), covered furniture (storage). Jumpscare 2.5s -> Game Over (new), no sound.
TO CONFIRM: encounter schedule (first 15s, gap 20s) is provisional; Canon says Listener senses sound, request says sight.
