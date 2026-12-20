/**
 * =========================================================================
 * Google Apps Script — Get INVOLVED! M.5 Online Exercise & E-Certificate
 * Entity: ENT-TWP | Database: TWP_GetInvolved_M5_Database
 * Standard: Antigravity Master Standard v2.2.3 (Zero-Destruction, CORS-Safe,
 *           Fast LockService, Idempotent Writes, Server-Side Passcode Auth,
 *           Batch Sheet I/O, Soft-Delete, PDPA Guard)
 * =========================================================================
 */

const APP_VERSION = "v2.3.1";
const RELEASE_DATE = "2026-12-20";
const ENTITY_ID = "ENT-TWP";
const TIMEZONE = "Asia/Bangkok";
const PASSING_PERCENTAGE = 60;

const SHEET_STUDENTS = "Students_DB";
const SHEET_NAME_BASE = "Name_base";
const SHEET_LOGIN_LOGS = "Login_Logs";
const SHEET_SCORES = "Scores_Log";
const SHEET_CERTS = "Certificates";
const SHEET_CONFIG = "Teacher_Config";
const SHEET_QUESTIONS = "Questions_Feedback";

const REQUIRED_SCHEMAS = [
  {
    name: SHEET_STUDENTS,
    color: "#1D1D1F",
    textCols: ["A:A", "F:F"],
    headers: ["Student ID", "ชื่อ-นามสกุล", "โรงเรียน", "ระดับชั้น", "ห้อง", "อีเมล (Email)", "รหัสผ่าน (Password)", "สถานะ (Status)", "วันที่ลงทะเบียน"]
  },
  {
    name: SHEET_NAME_BASE,
    color: "#3A3A3C",
    textCols: ["A:A"],
    headers: ["Student ID", "ชื่อ-นามสกุล", "โรงเรียน", "ระดับชั้น", "อีเมลอ้างอิง"]
  },
  {
    name: SHEET_LOGIN_LOGS,
    color: "#48484A",
    textCols: [],
    headers: ["Timestamp", "อีเมล", "ชื่อ-นามสกุล", "โรงเรียน", "สถานะการล็อกอิน", "User Agent / Device", "Request ID"]
  },
  {
    name: SHEET_SCORES,
    color: "#0071E3",
    textCols: ["B:B"],
    headers: ["Timestamp", "Student ID", "อีเมล", "ชื่อ-นามสกุล", "โรงเรียน", "ห้อง", "Unit", "คะแนนที่ได้ (Score)", "คะแนนเต็ม (Total)", "ร้อยละ (%)", "สถานะผ่าน", "รายละเอียดคำตอบ (JSON)", "Request ID"]
  },
  {
    name: SHEET_CERTS,
    color: "#D97706",
    textCols: ["A:B"],
    headers: ["Certificate ID", "Student ID", "ชื่อ-นามสกุล", "โรงเรียน", "ระดับชั้น", "อีเมล", "วันที่อนุมัติ", "สถานะการปลดล็อก", "คะแนนเฉลี่ยสะสม", "Serial Hash"]
  },
  {
    name: SHEET_CONFIG,
    color: "#6B7280",
    textCols: [],
    headers: ["Key", "Value", "คำอธิบาย"]
  },
  {
    name: SHEET_QUESTIONS,
    color: "#7C3AED",
    textCols: ["B:C"],
    headers: ["Timestamp", "Question ID", "Student ID", "ชื่อ-นามสกุล", "อีเมล", "ห้อง", "บทเรียน (Unit)", "ส่วน (Part)", "หมวดหมู่ (Topic)", "ข้อความข้อสงสัย (Message)", "สถานะการตอบ", "is_deleted", "deleted_at", "deleted_by"]
  }
];

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("🎓 ระบบ TWP nex ม.5")
    .addItem("⚡ ติดตั้ง/ซ่อมแซมโครงสร้างชีต (ปลอดภัย ไม่ลบข้อมูลเดิม)", "setupMasterDatabase")
    .addItem("🔓 ปลดล็อกรหัสผ่านคุณครู (Reset Auth Lockout)", "resetAuthLockout")
    .addToUi();
}

/**
 * Idempotent Additive-Only Database Setup (NEVER clears existing data)
 */
function setupMasterDatabase() {
  const ss = getSpreadsheet_();
  const created = [];
  REQUIRED_SCHEMAS.forEach(function (schema) {
    const didCreate = ensureSheetExists_(ss, schema);
    if (didCreate) created.push(schema.name);
  });

  const configSheet = ss.getSheetByName(SHEET_CONFIG);
  if (configSheet && configSheet.getLastRow() <= 1) {
    const defaults = [
      ["PASSING_PERCENTAGE", String(PASSING_PERCENTAGE), "เกณฑ์คะแนนขั้นต่ำในการผ่านรายหน่วย (%)"],
      ["ALLOW_RETAKE", "TRUE", "อนุญาตให้นักเรียนทำซ้ำเพื่อพัฒนาคะแนนได้"],
      ["CURRICULUM_GRADE", "มัธยมศึกษาปีที่ 5", "ระดับชั้นเป้าหมายของระบบนี้"],
      ["APP_VERSION", APP_VERSION, "เวอร์ชันระบบล่าสุด"]
    ];
    configSheet.getRange(2, 1, defaults.length, 3).setValues(defaults);
  }
  SpreadsheetApp.flush();
  return { ok: true, created: created, message: "ตรวจสอบและสร้างชีตที่ขาดเรียบร้อยแล้ว (ข้อมูลเดิมปลอดภัย 100%)" };
}

/**
 * Admin Helper: Run once in Apps Script Editor to set Teacher PIN in ScriptProperties
 */
function setTeacherPin(newPin) {
  const clean = String(newPin || "").trim();
  if (clean.length < 4) throw new Error("PIN must be at least 4 characters");
  PropertiesService.getScriptProperties().setProperty("TEACHER_PIN", clean);
  return { ok: true, message: "Teacher PIN saved securely in ScriptProperties" };
}

/**
 * Admin Helper: Reset brute-force lockout for Teacher Auth
 */
function resetAuthLockout() {
  const cache = CacheService.getScriptCache();
  cache.remove("teacher_auth_fail_count");
  cache.remove("teacher_auth_locked_until");
  return { ok: true, message: "Teacher auth lockout reset successfully" };
}

function getSpreadsheet_() {
  const propId = PropertiesService.getScriptProperties().getProperty("MASTER_SHEET_ID");
  return propId ? SpreadsheetApp.openById(propId) : SpreadsheetApp.getActiveSpreadsheet();
}

function ensureSheetExists_(ss, schema) {
  let sheet = ss.getSheetByName(schema.name);
  let created = false;
  if (!sheet) {
    sheet = ss.insertSheet(schema.name);
    created = true;
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, schema.headers.length).setValues([schema.headers]);
    const header = sheet.getRange(1, 1, 1, schema.headers.length);
    header.setBackground(schema.color).setFontColor("#FFFFFF").setFontWeight("bold").setFontSize(10).setHorizontalAlignment("center");
    sheet.setFrozenRows(1);
    schema.textCols.forEach(function (colRange) {
      sheet.getRange(colRange).setNumberFormat("@");
    });
  } else if (sheet.getLastColumn() < schema.headers.length) {
    // Additive right-side column migration only
    const existingCols = sheet.getLastColumn();
    const extraHeaders = schema.headers.slice(existingCols);
    if (extraHeaders.length > 0) {
      const range = sheet.getRange(1, existingCols + 1, 1, extraHeaders.length);
      range.setValues([extraHeaders]).setBackground(schema.color).setFontColor("#FFFFFF").setFontWeight("bold");
    }
  }
  return created;
}

function getSchemaByName_(name) {
  for (let i = 0; i < REQUIRED_SCHEMAS.length; i++) {
    if (REQUIRED_SCHEMAS[i].name === name) return REQUIRED_SCHEMAS[i];
  }
  return null;
}

function formatNow_() {
  return Utilities.formatDate(new Date(), TIMEZONE, "yyyy-MM-dd HH:mm:ss");
}

function formatIsoDate_() {
  return Utilities.formatDate(new Date(), TIMEZONE, "yyyy-MM-dd");
}

function asText_(val) {
  const s = String(val === undefined || val === null ? "" : val).trim();
  return s ? "'" + s : "";
}

function createJsonResponse_(ok, code, message, data) {
  const payload = {
    ok: Boolean(ok),
    status: ok ? "success" : "error",
    code: code || (ok ? "OK" : "ERR_UNKNOWN"),
    message: message || "",
    data: data !== undefined ? data : null,
    meta: {
      appVersion: APP_VERSION,
      releaseDate: RELEASE_DATE,
      entityId: ENTITY_ID,
      timestamp: formatNow_()
    }
  };
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}

/**
 * HTTP GET Handler (Public Read-Only: pingHealth, ping — NO PII via GET URL)
 */
function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || "pingHealth";

    if (action === "pingHealth" || action === "ping") {
      return handlePingHealth_();
    }

    if (action === "lookupStudent") {
      return createJsonResponse_(false, "ERR_POST_REQUIRED", "เพื่อความปลอดภัย PDPA กรุณาตรวจสอบข้อมูลผู้เรียนผ่าน POST พร้อมอีเมลและรหัสนักเรียน", null);
    }

    return createJsonResponse_(false, "ERR_UNKNOWN_ACTION", "Unsupported GET action: " + action, null);
  } catch (err) {
    return createJsonResponse_(false, "ERR_SERVER", String(err), null);
  }
}

/**
 * HTTP POST Handler (CORS-Safe text/plain;charset=utf-8 JSON Gateway)
 */
function doPost(e) {
  try {
    let body = {};
    if (e && e.postData && e.postData.contents) {
      body = JSON.parse(e.postData.contents);
    } else if (e && e.parameter) {
      body = e.parameter;
    }

    const action = String(body.action || "").trim();
    const token = String(body.token || "").trim();
    const requestId = String(body.requestId || "").trim();
    const payload = body.payload || body;

    // Non-write / Auth actions (no ScriptLock needed)
    if (action === "verifyPasscode") return handleVerifyPasscode_(payload);
    if (action === "logout") return handleTeacherLogout_(token);
    if (action === "getTeacherDashboard") return handleGetTeacherDashboard_(token);
    if (action === "lookupStudent") return handleLookupStudent_(payload);

    // Prepare required sheet BEFORE acquiring LockService (<1s hold rule)
    const ss = getSpreadsheet_();
    const targetSheetMap = {
      loginLog: SHEET_LOGIN_LOGS,
      submitScore: SHEET_SCORES,
      submitQuestion: SHEET_QUESTIONS,
      issueCertificate: SHEET_CERTS,
      updateQuestionStatus: SHEET_QUESTIONS,
      softDeleteQuestion: SHEET_QUESTIONS,
      importRoster: SHEET_STUDENTS
    };

    const targetName = targetSheetMap[action];
    if (!targetName) {
      return createJsonResponse_(false, "ERR_UNKNOWN_ACTION", "Unsupported POST action: " + action, null);
    }

    // Teacher-protected mutations require valid server session token
    if (action === "updateQuestionStatus" || action === "softDeleteQuestion" || action === "importRoster") {
      if (!isValidTeacherToken_(token)) {
        return createJsonResponse_(false, "ERR_UNAUTHORIZED", "เซสชันคุณครูหมดอายุหรือไม่ถูกต้อง กรุณายืนยันตัวตนใหม่", null);
      }
    }

    // Idempotency check via CacheService (prevent duplicate rows)
    if (requestId) {
      const cache = CacheService.getScriptCache();
      if (cache.get("req_" + requestId)) {
        return createJsonResponse_(true, "OK_DUPLICATE_IGNORED", "คำขอนี้ถูกบันทึกไปแล้ว", { deduplicated: true });
      }
    }

    // Ensure sheet exists safely outside lock
    const schema = getSchemaByName_(targetName);
    if (schema) ensureSheetExists_(ss, schema);
    if (action === "loginLog") ensureSheetExists_(ss, getSchemaByName_(SHEET_STUDENTS));

    const lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) {
      return createJsonResponse_(false, "ERR_LOCK_BUSY", "ระบบมีผู้ใช้งานพร้อมกันจำนวนมาก กรุณาลองใหม่อีกครั้ง", null);
    }

    try {
      let result;
      if (action === "loginLog") result = handleLoginLog_(ss, payload, requestId);
      else if (action === "submitScore") result = handleSubmitScore_(ss, payload, requestId);
      else if (action === "submitQuestion") result = handleSubmitQuestion_(ss, payload, requestId);
      else if (action === "issueCertificate") result = handleIssueCertificate_(ss, payload);
      else if (action === "updateQuestionStatus") result = handleUpdateQuestionStatus_(ss, payload);
      else if (action === "softDeleteQuestion") result = handleSoftDeleteQuestion_(ss, payload);
      else if (action === "importRoster") result = handleImportRoster_(ss, payload);

      if (requestId && result && result.ok) {
        CacheService.getScriptCache().put("req_" + requestId, "1", 300);
      }
      return createJsonResponse_(result.ok, result.code, result.message, result.data);
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return createJsonResponse_(false, "ERR_POST_FAILED", String(err), null);
  }
}

function handlePingHealth_() {
  const ss = getSpreadsheet_();
  const existingNames = ss.getSheets().map(function (s) { return s.getName(); });
  const missingTabs = REQUIRED_SCHEMAS.map(function (s) { return s.name; }).filter(function (n) {
    return existingNames.indexOf(n) === -1;
  });
  const healthy = missingTabs.length === 0;
  return createJsonResponse_(true, healthy ? "HEALTHY" : "NEEDS_SETUP", healthy ? "ระบบพร้อมทำงาน (TWP nex M.5)" : "พบชีตที่ยังไม่ถูกติดตั้ง", {
    status: healthy ? "healthy" : "needs_setup",
    sheetReady: healthy,
    missingTabs: missingTabs,
    grade: "M.5",
    passingPercentage: PASSING_PERCENTAGE
  });
}

function getExpectedTeacherPin_() {
  const propPin = PropertiesService.getScriptProperties().getProperty("TEACHER_PIN");
  if (propPin && String(propPin).trim()) return String(propPin).trim();

  // Fallback: read from Teacher_Config sheet (never hardcoded in JS)
  const ss = getSpreadsheet_();
  const cfg = ss.getSheetByName(SHEET_CONFIG);
  if (cfg && cfg.getLastRow() > 1) {
    const rows = cfg.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]).trim() === "TEACHER_PIN" && String(rows[i][1]).trim()) {
        return String(rows[i][1]).trim();
      }
    }
  }
  return null;
}

function handleVerifyPasscode_(payload) {
  const cache = CacheService.getScriptCache();
  const lockedUntil = Number(cache.get("teacher_auth_locked_until") || 0);
  const now = Date.now();
  if (lockedUntil > now) {
    const remainSec = Math.ceil((lockedUntil - now) / 1000);
    return createJsonResponse_(false, "ERR_AUTH_LOCKED", "ใส่รหัสผิดเกินกำหนด ระบบล็อกชั่วคราวอีก " + remainSec + " วินาที", { remainSec: remainSec });
  }

  const inputPin = String((payload && payload.pin) || "").trim();
  const expectedPin = getExpectedTeacherPin_();
  if (!expectedPin) {
    return createJsonResponse_(false, "ERR_PIN_NOT_CONFIGURED", "ยังไม่ได้ตั้งค่า TEACHER_PIN ใน ScriptProperties ของ Google Apps Script", null);
  }

  if (inputPin && inputPin === expectedPin) {
    cache.remove("teacher_auth_fail_count");
    cache.remove("teacher_auth_locked_until");
    const token = Utilities.getUuid();
    cache.put("teacher_token_" + token, "ACTIVE", 14400);
    return createJsonResponse_(true, "AUTH_OK", "ยืนยันตัวตนคุณครูสำเร็จ", { token: token, expiresInSec: 14400 });
  }

  const fails = Number(cache.get("teacher_auth_fail_count") || 0) + 1;
  cache.put("teacher_auth_fail_count", String(fails), 300);
  if (fails >= 5) {
    cache.put("teacher_auth_locked_until", String(now + 300000), 300);
    return createJsonResponse_(false, "ERR_AUTH_LOCKED", "ใส่รหัสผ่านผิดครบ 5 ครั้ง ระบบล็อกชั่วคราว 5 นาที", { remainSec: 300 });
  }
  return createJsonResponse_(false, "ERR_INVALID_PIN", "รหัสผ่านไม่ถูกต้อง (เหลือโอกาสอีก " + (5 - fails) + " ครั้ง)", { attemptsLeft: 5 - fails });
}

function isValidTeacherToken_(token) {
  if (!token) return false;
  return CacheService.getScriptCache().get("teacher_token_" + token) === "ACTIVE";
}

function handleTeacherLogout_(token) {
  if (token) CacheService.getScriptCache().remove("teacher_token_" + token);
  return createJsonResponse_(true, "LOGOUT_OK", "ออกจากระบบคุณครูแล้ว", null);
}

function handleLookupStudent_(payload) {
  const email = String((payload && payload.email) || "").trim().toLowerCase();
  const inputStudentId = String((payload && payload.studentId) || "").trim();
  if (!email || email.indexOf("@") === -1) {
    return createJsonResponse_(false, "ERR_INVALID_EMAIL", "กรุณาระบุอีเมลที่ถูกต้อง", null);
  }

  // Per-email brute-force guard (max 10 failed ID attempts per 5 mins)
  const cache = CacheService.getScriptCache();
  const lockKey = "stu_lookup_lock_" + Utilities.base64EncodeWebSafe(email).slice(0, 32);
  const failKey = "stu_lookup_fail_" + Utilities.base64EncodeWebSafe(email).slice(0, 32);
  const lockedUntil = Number(cache.get(lockKey) || 0);
  if (lockedUntil > Date.now()) {
    return createJsonResponse_(false, "ERR_LOOKUP_LOCKED", "ลองรหัสนักเรียนผิดหลายครั้งเกินกำหนด กรุณารอ 5 นาทีแล้วลองใหม่", null);
  }

  const ss = getSpreadsheet_();
  let profile = null;
  const studentSheet = ss.getSheetByName(SHEET_STUDENTS);
  if (studentSheet && studentSheet.getLastRow() > 1) {
    const sRows = studentSheet.getDataRange().getValues();
    for (let i = 1; i < sRows.length; i++) {
      if (String(sRows[i][5] || "").trim().toLowerCase() === email) {
        profile = {
          id: String(sRows[i][0] || "").trim(),
          name: String(sRows[i][1] || "").trim(),
          school: String(sRows[i][2] || "").trim(),
          grade: String(sRows[i][3] || "ม.5").trim(),
          room: String(sRows[i][4] || "").trim(),
          email: email
        };
        break;
      }
    }
  }

  // New email (first-time registration)
  if (!profile) {
    return createJsonResponse_(true, "NEW_STUDENT", "ยังไม่พบอีเมลนี้ในระบบ (สามารถลงทะเบียนเข้าสู่ระบบครั้งแรกได้)", {
      found: false,
      verified: false,
      requiresStudentId: false,
      student: null,
      progress: null
    });
  }

  // Existing student: enforce 2-Factor match (Email + Student ID) before releasing PII/Scores
  if (!inputStudentId) {
    return createJsonResponse_(true, "REQUIRES_STUDENT_ID", "พบอีเมลในระบบแล้ว กรุณาระบุรหัสนักเรียนเพื่อยืนยันตัวตน", {
      found: true,
      verified: false,
      requiresStudentId: true,
      student: null,
      progress: null
    });
  }

  if (profile.id.toLowerCase() !== inputStudentId.toLowerCase()) {
    const fails = Number(cache.get(failKey) || 0) + 1;
    cache.put(failKey, String(fails), 300);
    if (fails >= 10) {
      cache.put(lockKey, String(Date.now() + 300000), 300);
    }
    return createJsonResponse_(false, "ERR_STUDENT_ID_MISMATCH", "รหัสนักเรียนไม่ตรงกับอีเมลที่ลงทะเบียนไว้ กรุณาตรวจสอบอีกครั้ง", {
      found: true,
      verified: false,
      requiresStudentId: true
    });
  }

  cache.remove(failKey);
  cache.remove(lockKey);

  const progress = {
    unit5: { done: false, passed: false, score: 0, total: 18, pct: 0 },
    unit6: { done: false, passed: false, score: 0, total: 16, pct: 0 },
    unit7: { done: false, passed: false, score: 0, total: 15, pct: 0 },
    unit8: { done: false, passed: false, score: 0, total: 18, pct: 0 }
  };

  const scoreSheet = ss.getSheetByName(SHEET_SCORES);
  if (scoreSheet && scoreSheet.getLastRow() > 1) {
    const rows = scoreSheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][2] || "").trim().toLowerCase() === email) {
        const u = String(rows[i][6] || "").trim();
        const sc = Number(rows[i][7] || 0);
        const tot = Number(rows[i][8] || 0);
        const pct = Number(rows[i][9] || 0);
        if (progress[u] && pct >= progress[u].pct) {
          progress[u] = { done: true, passed: pct >= PASSING_PERCENTAGE, score: sc, total: tot, pct: pct };
        }
      }
    }
  }

  return createJsonResponse_(true, "VERIFIED", "ยืนยันตัวตนสำเร็จ ดึงข้อมูลและประวัติคะแนนแล้ว", {
    found: true,
    verified: true,
    requiresStudentId: false,
    student: profile,
    progress: progress
  });
}

function handleLoginLog_(ss, data, requestId) {
  const email = String(data.email || "").trim().toLowerCase();
  const name = String(data.name || "").trim();
  const studentId = String(data.studentId || "").trim();
  if (!email || !name || !studentId) {
    return { ok: false, code: "ERR_VALIDATION", message: "ต้องระบุอีเมล รหัสนักเรียน และชื่อ-นามสกุลให้ครบถ้วน" };
  }

  const school = String(data.school || "โรงเรียนในเครือ ทวพ.").trim();
  const room = String(data.room || "ม.5").trim();

  // Upsert student in Students_DB with 2-Factor Ownership Protection
  const sSheet = ss.getSheetByName(SHEET_STUDENTS);
  if (sSheet) {
    const rows = sSheet.getLastRow() > 1 ? sSheet.getDataRange().getValues() : [];
    let foundRow = -1;
    let existingId = "";
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][5] || "").trim().toLowerCase() === email) {
        foundRow = i + 1;
        existingId = String(rows[i][0] || "").trim();
        break;
      }
    }
    if (foundRow === -1) {
      sSheet.appendRow([asText_(studentId), name, school, "ม.5", room, asText_(email), "-", "Active", formatIsoDate_()]);
    } else {
      if (existingId && existingId.toLowerCase() !== studentId.toLowerCase()) {
        return { ok: false, code: "ERR_STUDENT_ID_MISMATCH", message: "รหัสนักเรียนไม่ตรงกับบัญชีอีเมลนี้ (ป้องกันการแอบอ้างบัญชี)" };
      }
      sSheet.getRange(foundRow, 2, 1, 4).setValues([[name, school, "ม.5", room]]);
    }
  }

  const logSheet = ss.getSheetByName(SHEET_LOGIN_LOGS);
  logSheet.appendRow([formatNow_(), asText_(email), name, school, String(data.status || "Success"), String(data.device || "Browser"), requestId]);
  return { ok: true, code: "LOGIN_LOGGED", message: "บันทึกการเข้าสู่ระบบเรียบร้อย", data: { studentId: studentId, email: email } };
}

function handleSubmitScore_(ss, data, requestId) {
  const email = String(data.email || "").trim().toLowerCase();
  const unit = String(data.unit || "").trim();
  const score = Number(data.score);
  const total = Number(data.total);
  if (!email || !unit || isNaN(score) || isNaN(total) || score < 0 || total <= 0 || score > total) {
    return { ok: false, code: "ERR_VALIDATION", message: "ข้อมูลคะแนนไม่ถูกต้อง" };
  }

  const pct = Math.round((score / total) * 100);
  const passedText = pct >= PASSING_PERCENTAGE ? "ผ่าน" : "ต้องพัฒนา";
  const scoreSheet = ss.getSheetByName(SHEET_SCORES);
  scoreSheet.appendRow([
    formatNow_(),
    asText_(data.studentId || "GUEST"),
    asText_(email),
    String(data.name || "").trim(),
    String(data.school || "-").trim(),
    String(data.room || "-").trim(),
    unit,
    score,
    total,
    pct,
    passedText,
    data.rawAnswers ? JSON.stringify(data.rawAnswers) : "",
    requestId
  ]);
  return { ok: true, code: "SCORE_SAVED", message: "บันทึกคะแนนสำเร็จ", data: { unit: unit, score: score, total: total, pct: pct, passed: pct >= PASSING_PERCENTAGE } };
}

function handleSubmitQuestion_(ss, data, requestId) {
  const msg = String(data.message || "").trim();
  if (!msg || msg.length > 2000) {
    return { ok: false, code: "ERR_VALIDATION", message: "กรุณาระบุข้อความข้อสงสัย (ไม่เกิน 2,000 ตัวอักษร)" };
  }

  const qId = String(data.id || "Q-" + Date.now()).trim();
  const qSheet = ss.getSheetByName(SHEET_QUESTIONS);
  qSheet.appendRow([
    formatNow_(),
    asText_(qId),
    asText_(data.studentId || "GUEST"),
    String(data.studentName || "นักเรียนทั่วไป").trim(),
    asText_(String(data.email || "").trim().toLowerCase()),
    String(data.room || "-").trim(),
    String(data.unit || "-").trim(),
    String(data.part || "-").trim(),
    String(data.topic || "grammar").trim(),
    msg,
    "รอคุณครูตอบ",
    "FALSE",
    "",
    ""
  ]);
  return { ok: true, code: "QUESTION_SAVED", message: "ส่งข้อสงสัยถึงคุณครูเรียบร้อยแล้ว", data: { id: qId, requestId: requestId } };
}

function handleIssueCertificate_(ss, data) {
  const email = String(data.email || "").trim().toLowerCase();
  const name = String(data.name || "").trim();
  const avgPct = Number(data.avgPct || 0);
  if (!email || !name || avgPct < PASSING_PERCENTAGE) {
    return { ok: false, code: "ERR_CERT_CRITERIA", message: "ยังไม่ผ่านเกณฑ์การออกเกียรติบัตร" };
  }

  const certSheet = ss.getSheetByName(SHEET_CERTS);
  const rows = certSheet.getLastRow() > 1 ? certSheet.getDataRange().getValues() : [];
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][5] || "").trim().toLowerCase() === email) {
      return { ok: true, code: "CERT_EXISTS", message: "พบทะเบียนเกียรติบัตรเดิมแล้ว", data: { serial: String(rows[i][9] || rows[i][0]) } };
    }
  }

  const serial = String(data.serial || "TWP-M5-" + Date.now().toString(36).toUpperCase()).trim();
  certSheet.appendRow([
    asText_(serial),
    asText_(data.studentId || "-"),
    name,
    String(data.school || "-").trim(),
    "ม.5",
    asText_(email),
    formatIsoDate_(),
    "Approved (100%)",
    avgPct,
    asText_(serial)
  ]);
  return { ok: true, code: "CERT_ISSUED", message: "บันทึกทะเบียนเกียรติบัตรเรียบร้อยแล้ว", data: { serial: serial } };
}

function handleGetTeacherDashboard_(token) {
  if (!isValidTeacherToken_(token)) {
    return createJsonResponse_(false, "ERR_UNAUTHORIZED", "กรุณายืนยันตัวตนคุณครูก่อนเข้าถึงข้อมูล", null);
  }

  const ss = getSpreadsheet_();
  const studentsMap = {};
  const students = [];

  const sSheet = ss.getSheetByName(SHEET_STUDENTS);
  if (sSheet && sSheet.getLastRow() > 1) {
    const sRows = sSheet.getDataRange().getValues();
    for (let i = 1; i < sRows.length; i++) {
      const email = String(sRows[i][5] || "").trim().toLowerCase();
      if (!email) continue;
      const rec = {
        id: String(sRows[i][0] || "").trim(),
        name: String(sRows[i][1] || "").trim(),
        school: String(sRows[i][2] || "").trim(),
        grade: String(sRows[i][3] || "ม.5").trim(),
        room: String(sRows[i][4] || "").trim(),
        email: email,
        progress: { unit5: null, unit6: null, unit7: null, unit8: null }
      };
      studentsMap[email] = rec;
      students.push(rec);
    }
  }

  const scoreSheet = ss.getSheetByName(SHEET_SCORES);
  if (scoreSheet && scoreSheet.getLastRow() > 1) {
    const scRows = scoreSheet.getDataRange().getValues();
    for (let i = 1; i < scRows.length; i++) {
      const email = String(scRows[i][2] || "").trim().toLowerCase();
      const unit = String(scRows[i][6] || "").trim();
      if (!email) continue;
      if (!studentsMap[email]) {
        const rec = {
          id: String(scRows[i][1] || "-").trim(),
          name: String(scRows[i][3] || "-").trim(),
          school: String(scRows[i][4] || "-").trim(),
          grade: "ม.5",
          room: String(scRows[i][5] || "-").trim(),
          email: email,
          progress: { unit5: null, unit6: null, unit7: null, unit8: null }
        };
        studentsMap[email] = rec;
        students.push(rec);
      }
      const sc = Number(scRows[i][7] || 0);
      const tot = Number(scRows[i][8] || 0);
      const pct = Number(scRows[i][9] || 0);
      const cur = studentsMap[email].progress[unit];
      if (!cur || pct >= cur.pct) {
        studentsMap[email].progress[unit] = { done: true, passed: pct >= PASSING_PERCENTAGE, score: sc, total: tot, pct: pct };
      }
    }
  }

  const questions = [];
  const qSheet = ss.getSheetByName(SHEET_QUESTIONS);
  if (qSheet && qSheet.getLastRow() > 1) {
    const qRows = qSheet.getDataRange().getValues();
    for (let i = qRows.length - 1; i >= 1; i--) {
      const isDeleted = String(qRows[i][11] || "").toUpperCase() === "TRUE";
      if (isDeleted) continue;
      questions.push({
        id: String(qRows[i][1] || "").trim(),
        timestamp: String(qRows[i][0] || ""),
        studentId: String(qRows[i][2] || "").trim(),
        studentName: String(qRows[i][3] || "").trim(),
        email: String(qRows[i][4] || "").trim(),
        room: String(qRows[i][5] || "").trim(),
        unit: String(qRows[i][6] || "").trim(),
        part: String(qRows[i][7] || "").trim(),
        topic: String(qRows[i][8] || "").trim(),
        message: String(qRows[i][9] || "").trim(),
        status: String(qRows[i][10] || "รอคุณครูตอบ").trim()
      });
    }
  }

  return createJsonResponse_(true, "OK", "ดึงข้อมูลแผงควบคุมคุณครูสำเร็จ", {
    students: students,
    questions: questions
  });
}

function handleUpdateQuestionStatus_(ss, data) {
  const qId = String(data.id || "").trim();
  const nextStatus = String(data.status || "ตอบแล้ว").trim();
  const qSheet = ss.getSheetByName(SHEET_QUESTIONS);
  const rows = qSheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][1] || "").trim() === qId) {
      qSheet.getRange(i + 1, 11, 1, 1).setValues([[nextStatus]]);
      return { ok: true, code: "QUESTION_UPDATED", message: "อัปเดตสถานะเรียบร้อย", data: { id: qId, status: nextStatus } };
    }
  }
  return { ok: false, code: "ERR_NOT_FOUND", message: "ไม่พบรายการคำถาม" };
}

function handleSoftDeleteQuestion_(ss, data) {
  const qId = String(data.id || "").trim();
  const qSheet = ss.getSheetByName(SHEET_QUESTIONS);
  const rows = qSheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][1] || "").trim() === qId) {
      qSheet.getRange(i + 1, 12, 1, 3).setValues([["TRUE", formatNow_(), "Teacher"]]);
      return { ok: true, code: "QUESTION_SOFT_DELETED", message: "ซ่อนข้อความเรียบร้อยแล้ว (Soft-Delete)", data: { id: qId } };
    }
  }
  return { ok: false, code: "ERR_NOT_FOUND", message: "ไม่พบรายการคำถาม" };
}

function handleImportRoster_(ss, data) {
  const incoming = Array.isArray(data.students) ? data.students : [];
  if (incoming.length === 0) return { ok: false, code: "ERR_EMPTY", message: "ไม่มีรายชื่อสำหรับนำเข้า" };

  const sSheet = ss.getSheetByName(SHEET_STUDENTS);
  const rows = sSheet.getLastRow() > 1 ? sSheet.getDataRange().getValues() : [];
  const existingEmails = {};
  for (let i = 1; i < rows.length; i++) {
    const em = String(rows[i][5] || "").trim().toLowerCase();
    if (em) existingEmails[em] = true;
  }

  const toAppend = [];
  const today = formatIsoDate_();
  incoming.forEach(function (s) {
    const em = String(s.email || "").trim().toLowerCase();
    const nm = String(s.name || "").trim();
    if (!em || !nm || existingEmails[em]) return;
    existingEmails[em] = true;
    toAppend.push([
      asText_(s.id || "STD-M5-" + String(Date.now()).slice(-4)),
      nm,
      String(s.school || "โรงเรียนเครือข่าย ทวพ.").trim(),
      "ม.5",
      String(s.room || "ม.5/1").trim(),
      asText_(em),
      "-",
      "Active",
      today
    ]);
  });

  if (toAppend.length > 0) {
    sSheet.getRange(sSheet.getLastRow() + 1, 1, toAppend.length, 9).setValues(toAppend);
  }
  return { ok: true, code: "ROSTER_IMPORTED", message: "นำเข้ารายชื่อใหม่ขึ้นฐานข้อมูล " + toAppend.length + " คน", data: { added: toAppend.length } };
}
