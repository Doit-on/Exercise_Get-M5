# Get INVOLVED! ม.5 — Academic English Mastery (TWP nex)

ระบบแบบฝึกหัดภาษาอังกฤษออนไลน์และเกียรติบัตรอิเล็กทรอนิกส์ (E-Certificate) สำหรับระดับชั้นมัธยมศึกษาปีที่ 5 ภาคเรียนที่ 2  
พัฒนาตามมาตรฐาน **Antigravity WebApp Master Standard v2.2.3** (Profile A: Zero-Build Modular WebApp + Google Apps Script)

- **Version:** `v2.3.1` (`2026-12-20`)
- **Entity ID:** `ENT-TWP` (บริษัท สำนักพิมพ์ ไทยวัฒนาพานิช จำกัด — TWP nex)
- **Live WebApp:** https://doit-on.github.io/Exercise_Get-M5/
- **GAS Backend:** `TWP_GetInvolved_M5_Database`

---

## จุดเด่นของระบบ (v2.3.1)
1. **Modular Architecture (Zero-Build):** แยกโครงสร้างชัดเจนระหว่าง HTML, CSS (`assets/css/app.css`), Data (`m5_units_data.js`), และ JS Modules (`config.js`, `api.js`, `exercise.js`, `certificate.js`, `teacher.js`, `app.js`) พร้อม Cache-Busting (`?v=2.3.1`)
2. **100% Pure English Exercises (67 ข้อ / 16 พาร์ต):** โจทย์และตัวเลือกภาษาอังกฤษล้วน พร้อมบทวิเคราะห์ติวเตอร์ภาษาไทยเชิงวิชาการและ Early Exit Guard
3. **Progressive E-Certificate (High-DPI Canvas + TWP nex Logo):** ป้องกันสระลอยด้วย Unicode Grapheme Cluster (`/\P{M}\p{M}*/gu`), รอ `document.fonts.ready`, ปลดล็อกตามเกณฑ์ผ่าน ≥ 60% ครบ 4 บทเรียน พร้อมวันที่จริง, Serial ประจำตัว, และระดับคะแนนจริง
4. **CORS-Safe Cloud Sync & Offline Queue:** ส่งข้อมูลผ่าน `text/plain;charset=utf-8` พร้อม `requestId` กันแถวซ้ำ, Timeout 25 วินาที, และคิวออฟไลน์ที่ซิงค์อัตโนมัติเมื่อกลับมาเชื่อมต่อเน็ต
5. **Security & PDPA Compliance (2-Factor Guard):** ยืนยันตัวตนนักเรียนด้วย **อีเมล + รหัสนักเรียน** ผ่าน POST Body (ไม่ส่ง PII ใน URL + กันแอบอ้างบัญชี + Brute-Force Lockout), ตรวจสอบรหัสผ่านคุณครูฝั่ง GAS Server (`ScriptProperties`), XSS Escaping, CSP Meta Tag, PDPA Notice + Modal + Consent Checkbox, และ Zero-Destruction GAS
6. **Accessible Responsive UI:** รองรับ Light/Dark Mode, ฟอนต์ `Sarabun` + `Source Code Pro`, Touch Target ≥ 44px, ปุ่ม `Esc` ปิด Modal, และแถบเมนูมือถือพร้อม Safe Area Inset

---

## โครงสร้างไฟล์หลัก
```text
สรุปคลิป แบบฝึกหัด M.5/
├── index.html                   # หน้าหลักของระบบ (Modular Shell)
├── m5_units_data.js             # คลังข้อสอบ Units 5–8 (67 ข้อ)
├── Code.gs                      # Google Apps Script v2.3.1 (Zero-Destruction + 2FA Auth)
├── version.json                 # Metadata เวอร์ชันและวันที่ปล่อย (SSOT)
├── PROJECT_STATUS.md            # สถานะโปรเจกต์, Schema Lock และ Rollback Playbook
├── verify_standards.js          # สคริปต์ตรวจมาตรฐานอัตโนมัติ (0 FAIL Gate)
├── 404.html                     # หน้าเปลี่ยนเส้นทาง GitHub Pages
└── assets/
    ├── twp-logo.png             # โลโก้ TWP nex (800x260 Transparent PNG)
    ├── xlsx.full.min.js         # SheetJS สำหรับนำเข้า Excel/CSV
    ├── css/app.css              # สไตล์ระบบ, Dark Mode และ A4 Print
    └── js/
        ├── config.js            # SSOT Config & Utility Helpers
        ├── api.js               # CORS-Safe GAS Client & Offline Queue
        ├── exercise.js          # Engine แบบฝึกหัด & Pop-up สรุปคะแนน
        ├── certificate.js       # High-DPI E-Certificate Canvas Engine
        ├── teacher.js           # Teacher Portal & Cloud Sync Dashboard
        └── app.js               # App Bootstrap, Auth, Help Desk & PDPA
```

---

## ขั้นตอนตั้งค่า Google Apps Script (v2.3.1)
1. คัดลอกโค้ดจาก `Code.gs` ไปวางใน Apps Script ของชีต `TWP_GetInvolved_M5_Database`
2. ไปที่ **Project Settings > Script Properties** แล้วเพิ่ม `TEACHER_PIN` (ตั้งรหัสผ่านคุณครูที่ต้องการ — ห้ามเขียนไว้ในโค้ดหน้าบ้าน)
3. รันฟังก์ชัน `setupMasterDatabase()` 1 ครั้งใน Apps Script Editor (ปลอดภัย 100% สร้างเฉพาะชีตที่ขาด ไม่ลบข้อมูลเดิม)
4. กด **Deploy > Manage deployments > Edit > Version: New version > Deploy** (`Execute as: Me`, `Who has access: Anyone`)

---

## การตรวจสอบคุณภาพก่อน Deploy
```powershell
node verify_standards.js
```
ต้องผ่าน **`0 FAIL`** ก่อน Push ขึ้น `main` ทุกครั้ง
