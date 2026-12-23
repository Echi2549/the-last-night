// เวลาที่ต้องเอาตัวรอด (วินาที) 60 เป็นค่าสำหรับทดสอบเท่านั้น แก้ได้ที่นี่ที่เดียว
const SURVIVAL_DURATION = 120;
// The Listener (หน่วย: วินาที / พิกเซลของแผนที่) ตารางการปรากฏตัวเป็นค่าชั่วคราว
const GHOST = { firstAt: 15, search: 10, gap: 20, sight: 420, hearing: 220, searchSpeed: 90, chaseSpeed: 170 };
