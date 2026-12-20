/**
 * =========================================================================
 * Get INVOLVED! M.5 — Single Source of Truth (SSOT) Configuration & Helpers
 * Entity: ENT-TWP | Master Standard v2.2.3
 * =========================================================================
 */

const APP_VERSION = "v2.3.1";
const APP_UPDATED = "2026-12-20";

const APP_CONFIG = Object.freeze({
  appVersion: APP_VERSION,
  appUpdated: APP_UPDATED,
  entityId: "ENT-TWP",
  gradeLabel: "ม.5",
  passingPct: 60,
  requestTimeoutMs: 25000,
  defaultGasUrl: "https://script.google.com/macros/s/AKfycbzEQrpPWnOQadlAw29jcL1TJtZibzn7PWDXgkYEg_By6wLQVEsRf1qUCSj1O0j2nhUV/exec",
  storageKeys: Object.freeze({
    gasUrl: "twp_m5_gas_url",
    activeStudent: "twp_m5_active_student",
    studentsCache: "twp_m5_students_cache",
    questionsCache: "twp_m5_questions_cache",
    offlineQueue: "twp_m5_offline_queue",
    teacherToken: "twp_m5_teacher_token",
    theme: "twp_m5_theme",
    progressPrefix: "twp_m5_progress_",
    answersPrefix: "twp_m5_answers_"
  }),
  unitsMeta: Object.freeze([
    { id: "unit5", label: "Unit 5: Environment", tag: "Environment", icon: "eco", total: 18, colorClass: "text-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-300" },
    { id: "unit6", label: "Unit 6: Crimes", tag: "Crimes & Law", icon: "gavel", total: 16, colorClass: "text-rose-700 bg-rose-50 dark:bg-rose-950/60 dark:text-rose-300" },
    { id: "unit7", label: "Unit 7: Time Flies!", tag: "Time Management", icon: "hourglass_top", total: 15, colorClass: "text-amber-700 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-300" },
    { id: "unit8", label: "Unit 8: Sports", tag: "Sports & Health", icon: "emoji_events", total: 18, colorClass: "text-sky-700 bg-sky-50 dark:bg-sky-950/60 dark:text-sky-300" }
  ])
});

function escapeHtml(value) {
  return String(value === undefined || value === null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeJsonParse(raw, fallback) {
  try {
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed === null || parsed === undefined ? fallback : parsed;
  } catch (err) {
    console.warn("JSON parse fallback used:", err.message);
    return fallback;
  }
}

/**
 * Numeric Semver Comparison ([SEMVER-COMPARE]): returns 1 if a > b, -1 if a < b, 0 if equal
 */
function compareSemver(remoteVer, localVer) {
  const parse = (v) => String(v || "0.0.0").replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
  const a = parse(remoteVer);
  const b = parse(localVer);
  for (let i = 0; i < 3; i++) {
    if ((a[i] || 0) > (b[i] || 0)) return 1;
    if ((a[i] || 0) < (b[i] || 0)) return -1;
  }
  return 0;
}

function makeRequestId(prefix) {
  const rnd = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix || "REQ"}-${Date.now()}-${rnd}`;
}

function formatThaiDate(dateObj) {
  const d = dateObj instanceof Date ? dateObj : new Date();
  const months = [
    "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
    "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"
  ];
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear() + 543}`;
}

function generateCertSerial(email) {
  const clean = String(email || "guest").trim().toLowerCase();
  let hash = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).toUpperCase().padStart(8, "0");
  const yr = new Date().getFullYear();
  return `TWP-M5-${yr}-${hex.slice(0, 6)}`;
}

function showToast(message, type) {
  const container = document.getElementById("toast-container");
  if (!container) return;
  const styles = {
    success: "bg-emerald-600 text-white border-emerald-500",
    error: "bg-rose-600 text-white border-rose-500",
    warning: "bg-amber-500 text-slate-950 border-amber-400",
    info: "bg-slate-900 text-white border-slate-700"
  };
  const toast = document.createElement("div");
  toast.setAttribute("role", "status");
  toast.className = `px-4 py-3 rounded-2xl border shadow-lg text-sm font-medium flex items-start justify-between gap-3 ${styles[type || "info"]}`;
  toast.innerHTML = `<span class="leading-snug">${escapeHtml(message)}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transition = "opacity 0.25s ease";
    setTimeout(() => toast.remove(), 260);
  }, 4200);
}

window.APP_VERSION = APP_VERSION;
window.APP_UPDATED = APP_UPDATED;
window.APP_CONFIG = APP_CONFIG;
window.escapeHtml = escapeHtml;
window.safeJsonParse = safeJsonParse;
window.compareSemver = compareSemver;
window.makeRequestId = makeRequestId;
window.formatThaiDate = formatThaiDate;
window.generateCertSerial = generateCertSerial;
window.showToast = showToast;
