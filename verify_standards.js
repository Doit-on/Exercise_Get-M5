/**
 * =========================================================================
 * Automated QA Standards Verifier — Master Standard v2.2.3
 * Run: node verify_standards.js   (Must pass with 0 FAIL)
 * =========================================================================
 */

const fs = require("fs");
const vm = require("vm");

let passCount = 0;
let failCount = 0;

function check(name, condition, detail) {
  if (condition) {
    passCount++;
    console.log(`[PASS] ${name}`);
  } else {
    failCount++;
    console.error(`[FAIL] ${name}${detail ? " — " + detail : ""}`);
  }
}

const versionJson = JSON.parse(fs.readFileSync("version.json", "utf8"));
const ver = versionJson.appVersion;
const verNum = ver.replace(/^v/, "");
const updated = versionJson.updatedAt;

const html = fs.readFileSync("index.html", "utf8");
const css = fs.readFileSync("assets/css/app.css", "utf8");
const gs = fs.readFileSync("Code.gs", "utf8");
const configJs = fs.readFileSync("assets/js/config.js", "utf8");
const apiJs = fs.readFileSync("assets/js/api.js", "utf8");
const exerciseJs = fs.readFileSync("assets/js/exercise.js", "utf8");
const certJs = fs.readFileSync("assets/js/certificate.js", "utf8");
const teacherJs = fs.readFileSync("assets/js/teacher.js", "utf8");
const appJs = fs.readFileSync("assets/js/app.js", "utf8");
const dataJs = fs.readFileSync("m5_units_data.js", "utf8");
const statusMd = fs.readFileSync("PROJECT_STATUS.md", "utf8");
const readmeMd = fs.readFileSync("README.md", "utf8");
const page404 = fs.readFileSync("404.html", "utf8");

const jsFiles = [
  ["assets/js/config.js", configJs],
  ["assets/js/api.js", apiJs],
  ["assets/js/exercise.js", exerciseJs],
  ["assets/js/certificate.js", certJs],
  ["assets/js/teacher.js", teacherJs],
  ["assets/js/app.js", appJs],
  ["m5_units_data.js", dataJs],
  ["Code.gs", gs]
];

// 1. Syntax & Module Size Budgets
jsFiles.forEach(([file, code]) => {
  let ok = true;
  let errMsg = "";
  try { new Function(code); } catch (e) { ok = false; errMsg = e.message; }
  check(`Syntax valid: ${file}`, ok, errMsg);
  const lines = code.split(/\r?\n/).length;
  check(`Module line ceiling <= 900: ${file} (${lines} lines)`, lines <= 900);
});
const htmlLines = html.split(/\r?\n/).length;
check(`index.html modular size <= 900 lines (${htmlLines} lines)`, htmlLines <= 900);

// 2. Curriculum Data Integrity (100% Pure English Prompts/Choices, 67 Qs)
const dataCtx = {};
vm.runInNewContext(dataJs + "\nthis.M5_UNITS_DATA = M5_UNITS_DATA;", dataCtx);
const thaiRe = /[\u0E00-\u0E7F]/;
let totalQ = 0;
let dataErrs = [];
Object.entries(dataCtx.M5_UNITS_DATA).forEach(([uKey, unit]) => {
  unit.sections.forEach((sec) => {
    sec.questions.forEach((q) => {
      totalQ++;
      if (thaiRe.test(q.prompt)) dataErrs.push(`Thai in prompt ${q.id}`);
      if (!q.explanation) dataErrs.push(`Missing explanation ${q.id}`);
      if (sec.type === "multiple_choice") {
        if (!q.choices.some((c) => c.trim() === q.answer.trim())) dataErrs.push(`Answer mismatch ${q.id}`);
        q.choices.forEach((c) => { if (thaiRe.test(c)) dataErrs.push(`Thai in choice ${q.id}`); });
      }
    });
  });
});
check(`Curriculum data pure English & valid (${totalQ} questions)`, totalQ === 67 && dataErrs.length === 0, dataErrs.join("; "));

// 3. Version & Date Sync ([VERSION-BUMP-SYNC])
check(`Version sync in config.js (${ver} / ${updated})`, configJs.includes(`"${ver}"`) && configJs.includes(`"${updated}"`));
check(`Version sync in Code.gs (${ver} / ${updated})`, gs.includes(`"${ver}"`) && gs.includes(`"${updated}"`));
check(`Version sync in index.html badge & ?v=${verNum}`, html.includes(`${ver} (${updated})`) && html.includes(`?v=${verNum}`));
check(`Version logged in PROJECT_STATUS.md`, statusMd.includes(`${ver} (${updated})`));

// 4. Security, PDPA & Zero-Destruction Checks
const allClientJs = [configJs, apiJs, exerciseJs, certJs, teacherJs, appJs].join("\n");
check("CSP Meta Tag present in index.html", /Content-Security-Policy/i.test(html));
check("No hardcoded PIN/Passcode/Backdoor in client JS or README", !/teacherPin\s*=|twpm5admin2026/.test(allClientJs) && !/PIN\):\s*`?1234/.test(readmeMd));
check("No unguarded destructive GAS calls (.clear/.deleteRow/.deleteSheet)", !/\.(clear|clearContent|deleteRow|deleteRows|deleteSheet|setTrashed)\s*\(/.test(gs));
check("GAS implements pingHealth + verifyPasscode + resetAuthLockout", /pingHealth/.test(gs) && /verifyPasscode/.test(gs) && /resetAuthLockout/.test(gs));
check("PDPA 2-Factor lookupStudent via POST + Student ID guard", /ERR_POST_REQUIRED/.test(gs) && /ERR_STUDENT_ID_MISMATCH/.test(gs) && /ApiClient\.post\("lookupStudent"/.test(appJs));
check("GAS fetch uses CORS-safe text/plain;charset=utf-8 (no mode:no-cors)", !/no-cors/.test(apiJs) && /text\/plain;charset=utf-8/.test(apiJs));
check("API Client implements AbortController timeout & Offline Queue", /AbortController/.test(apiJs) && /offlineQueue/.test(apiJs));
check("No unrequested DEFAULT_STUDENTS mock data in client JS", !/DEFAULT_STUDENTS/.test(allClientJs));
check("PDPA Privacy Notice, Consent Checkbox & Anti-Sensitive PII banner present", html.includes("pdpaModal") && html.includes("modal-pdpa-consent") && html.includes("ไม่มีนโยบายขอเลขประจำตัวประชาชน"));
check("No sensitive M.1 roster files in assets/", !fs.existsSync("assets/students_roster_53.xlsx") && !fs.existsSync("assets/students_roster_template.csv"));
check("No empty catch blocks", !/catch\s*\([^)]*\)\s*\{\s*\}/.test(allClientJs + "\n" + gs));

// 5. UI / A11Y / Cross-File Contract Checks
check("Viewport has viewport-fit=cover and NO user-scalable=no", /viewport-fit=cover/.test(html) && !/user-scalable=no/.test(html));
check("No non-whitelisted CDN (phosphor-icons) or dead via.placeholder.com", !/phosphor-icons|via\.placeholder\.com/.test(html));
check("Header student name uses valid Tailwind sm:block (no xs:block)", !/xs:block/.test(html) && /hidden sm:block/.test(html));
check("Mobile nav buttons preserve relative class in app.js", /relative flex-1/.test(appJs));
check("Certificate uses real date/serial and valid Source Code Pro font", !/25 ตุลาคม 2569|09142|mono 12px/.test(certJs) && /document\.fonts\.ready/.test(certJs));
check("404.html references M.5 (not M.4)", page404.includes("ม.5") && !page404.includes("ม.4"));
check("Esc key closes modals", /Escape/.test(appJs));
check("CSS enforces >= 44px touch targets & Sarabun font", css.includes("min-height: 44px") && css.includes("'Sarabun'"));

// Verify every static getElementById in client JS exists in index.html
const htmlIds = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
const jsGetIds = [...allClientJs.matchAll(/getElementById\(["']([^"']+)["']\)/g)].map((m) => m[1]);
const missingIds = [...new Set(jsGetIds)].filter((id) => !htmlIds.has(id));
check("All getElementById targets exist in index.html", missingIds.length === 0, "Missing: " + missingIds.join(", "));

console.log(`\n=== SUMMARY: ${passCount} PASS, ${failCount} FAIL ===`);
if (failCount > 0) process.exit(1);
