# PROJECT STATUS — Get INVOLVED! ม.5 (ENT-TWP)

- **Entity ID:** `ENT-TWP` (บริษัท สำนักพิมพ์ ไทยวัฒนาพานิช จำกัด — TWP nex)
- **Architecture Profile:** Profile A (Zero-Build HTML5 + Vanilla ES6 Modules + Tailwind CDN + Google Apps Script)
- **Current Version:** `v2.3.1` (`2026-12-20`, Asia/Bangkok)
- **Lifecycle Stage:** `Production` (Clean Public Repo + PDPA 2-Factor Auth)
- **Live Frontend:** https://doit-on.github.io/Exercise_Get-M5/
- **GitHub Repo:** https://github.com/Doit-on/Exercise_Get-M5.git
- **Live GAS Web App:** `https://script.google.com/macros/s/AKfycbzEQrpPWnOQadlAw29jcL1TJtZibzn7PWDXgkYEg_By6wLQVEsRf1qUCSj1O0j2nhUV/exec`

---

## 2-Minute Rollback Checkpoint (`[ROLLBACK-PLAYBOOK]`)
- **Prior Stable Git Commit:** Clean History Reset (`v2.3.1` orphan commit — old commits with M.1 PII roster files permanently purged)
- **Prior Stable GAS Deployment:** `v2.3.0` (`HEALTHY`, 7 sheets ready on `/exec`)
- **Rollback Steps:**
  1. Frontend: `git revert HEAD` (or `git checkout 42b6646 -- index.html Code.gs`) and `git push origin main`.
  2. Backend (GAS): Apps Script Editor > `Deploy` > `Manage deployments` > `Edit` > select prior Version > `Deploy`.

---

## Sheet Schema Lock (`TWP_GetInvolved_M5_Database`)
1. `Students_DB`: `Student ID | ชื่อ-นามสกุล | โรงเรียน | ระดับชั้น | ห้อง | อีเมล (Email) | รหัสผ่าน (Password) | สถานะ (Status) | วันที่ลงทะเบียน`
2. `Name_base`: `Student ID | ชื่อ-นามสกุล | โรงเรียน | ระดับชั้น | อีเมลอ้างอิง`
3. `Login_Logs`: `Timestamp | อีเมล | ชื่อ-นามสกุล | โรงเรียน | สถานะการล็อกอิน | User Agent / Device | Request ID`
4. `Scores_Log`: `Timestamp | Student ID | อีเมล | ชื่อ-นามสกุล | โรงเรียน | ห้อง | Unit | คะแนนที่ได้ (Score) | คะแนนเต็ม (Total) | ร้อยละ (%) | สถานะผ่าน | รายละเอียดคำตอบ (JSON) | Request ID`
5. `Certificates`: `Certificate ID | Student ID | ชื่อ-นามสกุล | โรงเรียน | ระดับชั้น | อีเมล | วันที่อนุมัติ | สถานะการปลดล็อก | คะแนนเฉลี่ยสะสม | Serial Hash`
6. `Teacher_Config`: `Key | Value | คำอธิบาย`
7. `Questions_Feedback`: `Timestamp | Question ID | Student ID | ชื่อ-นามสกุล | อีเมล | ห้อง | บทเรียน (Unit) | ส่วน (Part) | หมวดหมู่ (Topic) | ข้อความข้อสงสัย (Message) | สถานะการตอบ | is_deleted | deleted_at | deleted_by`

---

## [DONE]
- **v2.3.1 (2026-12-20)** — PDPA 2-Factor Student Verification & Clean Git History Purge:
  - Moved `lookupStudent` from public GET URL query to POST body (`Code.gs`, `app.js`) requiring both `email` + `studentId` match before returning student profile or cloud scores (`ERR_STUDENT_ID_MISMATCH` + per-email 10-try / 5-min brute-force lock).
  - Enforced account ownership guard in `handleLoginLog_` so an existing student's name/school cannot be overwritten with a mismatched `studentId`.
  - Purged old Git history commits containing legacy M.1 roster files and source PDFs via orphan branch force-push so the public GitHub repository holds only clean `v2.3.1` files.
- **v2.3.0 (2026-12-20)** — Master Standard v2.2.3 Full Refactor & TWP nex Rebrand:
  - Replaced `assets/twp-logo.png` with cropped transparent **TWP nex** (`800×260px`) logo and fixed aspect-ratio rendering on E-Certificate Canvas.
  - Removed sensitive M.1 student roster files (`assets/students_roster_53.xlsx`, `assets/students_roster_template.csv`) and untracked source PDFs via `.gitignore` (PDPA Guard).
  - Upgraded `Code.gs` (`google-apps-script.js`, `google-apps-script.txt`): removed all destructive `.clear()` calls (additive-only `setupMasterDatabase`), added `pingHealth`, server-side `TEACHER_PIN` auth with `CacheService` brute-force lockout + `resetAuthLockout()`, `requestId` idempotency, fast `LockService`, Batch I/O, Soft-Delete for questions, and Cloud `getTeacherDashboard` / `issueCertificate`.
  - Modularized monolith `index.html` (2,631 lines -> ~490 lines) into `assets/css/app.css` + `assets/js/{config,api,exercise,certificate,teacher,app}.js` with `?v=2.3.0` cache-busting.
  - Fixed CORS-safe GAS `fetch()` (`Content-Type: text/plain;charset=utf-8` without `no-cors`), 25s timeout, Offline Queue auto-sync, XSS escaping (`escapeHtml`), header `#header-student-name` (`sm:block`), mobile `0%` badge `relative` anchor, real certificate issue date/serial/grade, 60% passing criterion, Dark Mode, PDPA Notice/Modal/Consent, `Esc` modal close, `404.html` M.5 copy, and `verify_standards.js`.

---

## [KNOWN ISSUES]
- **GAS v2.3.1 Redeploy Required:** Live GAS is currently `v2.3.0` (`HEALTHY`). Paste `Code.gs` (`v2.3.1`) and deploy a **New Version** to activate server-side `POST lookupStudent` 2-Factor enforcement (`Email + Student ID`).

---

## [NEXT STEP]
1. Paste `Code.gs` (`v2.3.1`) into Google Apps Script for `TWP_GetInvolved_M5_Database` and deploy **New Version**.
2. Confirm Google Sheet sharing is set to **Restricted** and `TEACHER_PIN` in Script Properties uses a strong non-default PIN.
3. Clone this `v2.3.1` repository as the Golden Template for **Get INVOLVED! ม.6**.
