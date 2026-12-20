/**
 * =========================================================================
 * Get INVOLVED! M.5 — Main Application Shell, Auth, Help Desk & Theme
 * =========================================================================
 */

const AppController = (function () {
  const GUEST_STUDENT = Object.freeze({
    id: "GUEST",
    name: "นักเรียนทั่วไป (ยังไม่ได้เข้าสู่ระบบ)",
    school: "โรงเรียนในเครือ ทวพ.",
    room: "ม.5",
    email: "",
    isLoggedIn: false
  });

  let currentStudent = safeJsonParse(localStorage.getItem(APP_CONFIG.storageKeys.activeStudent), null) || { ...GUEST_STUDENT };
  let selectedQuestionTopic = "grammar";
  let pendingExerciseUnitId = null;
  let lookupTimer = null;

  function getCurrentStudent() {
    return currentStudent;
  }

  function initTheme() {
    const saved = localStorage.getItem(APP_CONFIG.storageKeys.theme);
    const isDark = saved === "dark";
    document.documentElement.classList.toggle("dark", isDark);
    updateThemeIcon(isDark);
  }

  function toggleTheme() {
    const isDark = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", isDark);
    localStorage.setItem(APP_CONFIG.storageKeys.theme, isDark ? "dark" : "light");
    updateThemeIcon(isDark);
  }

  function updateThemeIcon(isDark) {
    const icon = document.getElementById("theme-toggle-icon");
    if (icon) icon.textContent = isDark ? "light_mode" : "dark_mode";
  }

  function showView(viewName) {
    if (viewName === "teacher" && !TeacherPortal.isAuthenticated()) {
      TeacherPortal.requestAccess();
      return;
    }

    ["curriculum", "exercise", "certificate", "teacher"].forEach((v) => {
      const el = document.getElementById("view-" + v);
      const navBtn = document.getElementById("nav-btn-" + v);
      const mobileBtn = document.getElementById("mobile-nav-" + v);
      const isActive = v === viewName;

      if (el) el.classList.toggle("hidden", !isActive);

      if (navBtn) {
        navBtn.className = isActive
          ? "tactile-btn px-4 py-2 text-sm font-bold rounded-full bg-white dark:bg-zinc-800 text-primary-adaptive shadow-sm inline-flex items-center gap-1.5"
          : "tactile-btn px-4 py-2 text-sm font-medium rounded-full text-secondary-adaptive hover:text-primary-adaptive inline-flex items-center gap-1.5";
      }

      // Preserve `relative` on #mobile-nav-certificate so the 0% badge stays anchored!
      if (mobileBtn) {
        mobileBtn.className = `relative flex-1 min-h-[48px] flex flex-col items-center justify-center py-1 rounded-xl transition ${
          isActive ? "text-blue-600 dark:text-sky-400 font-bold" : "text-secondary-adaptive font-medium"
        }`;
      }
    });

    if (viewName === "certificate") {
      CertificateEngine.updateStatusGrid();
      CertificateEngine.drawCanvas();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function updateStudentHeaderUI() {
    const isLogged = Boolean(currentStudent && currentStudent.isLoggedIn && currentStudent.email);
    const avatar = document.getElementById("student-avatar-indicator");
    const nameEl = document.getElementById("header-student-name");
    const metaEl = document.getElementById("header-student-meta");
    const dropTitle = document.getElementById("dropdown-user-title");
    const dropEmail = document.getElementById("dropdown-user-email");
    const loginLabel = document.getElementById("btn-login-label");

    if (isLogged) {
      if (avatar) {
        avatar.textContent = currentStudent.name.charAt(0);
        avatar.className = "w-7 h-7 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs font-bold shrink-0";
      }
      if (nameEl) nameEl.textContent = currentStudent.name;
      if (metaEl) metaEl.textContent = `${currentStudent.room} • ${currentStudent.id}`;
      if (dropTitle) dropTitle.textContent = currentStudent.name;
      if (dropEmail) dropEmail.textContent = currentStudent.email;
      if (loginLabel) loginLabel.textContent = "สลับบัญชี / แก้ไขชื่อเกียรติบัตร";
    } else {
      if (avatar) {
        avatar.textContent = "?";
        avatar.className = "w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold shrink-0";
      }
      if (nameEl) nameEl.textContent = "เข้าสู่ระบบนักเรียน";
      if (metaEl) metaEl.textContent = "คลิกเพื่อบันทึกคะแนน";
      if (dropTitle) dropTitle.textContent = "ผู้เรียนทั่วไป (Guest)";
      if (dropEmail) dropEmail.textContent = "ยังไม่ได้ผูกบัญชี";
      if (loginLabel) loginLabel.textContent = "เข้าสู่ระบบนักเรียน ม.5";
    }

    const passedCount = isLogged ? ExerciseEngine.getPassedUnitsCount() : 0;
    const pct = Math.round((passedCount / APP_CONFIG.unitsMeta.length) * 100);

    const navPct = document.getElementById("nav-cert-pct");
    const mobilePct = document.getElementById("mobile-nav-cert-pct");
    const bar = document.getElementById("curriculum-progress-bar");
    const barText = document.getElementById("curriculum-progress-text");

    if (navPct) navPct.textContent = `${pct}%`;
    if (mobilePct) mobilePct.textContent = `${pct}%`;
    if (bar) bar.style.width = `${pct}%`;
    if (barText) barText.textContent = `ผ่านเกณฑ์แล้ว ${passedCount} จาก ${APP_CONFIG.unitsMeta.length} บทเรียน (${pct}%)`;
  }

  function toggleStudentDropdown(e) {
    if (e) e.stopPropagation();
    const menu = document.getElementById("student-dropdown-menu");
    if (menu) menu.classList.toggle("hidden");
  }

  function closeStudentDropdown() {
    const menu = document.getElementById("student-dropdown-menu");
    if (menu) menu.classList.add("hidden");
  }

  function toggleAuthModal() {
    closeStudentDropdown();
    const modal = document.getElementById("authModal");
    if (!modal) return;
    const opening = modal.classList.contains("hidden");
    modal.classList.toggle("hidden");
    if (opening) {
      const errBox = document.getElementById("auth-inline-error");
      if (errBox) errBox.classList.add("hidden");
      if (currentStudent && currentStudent.isLoggedIn) {
        document.getElementById("modal-input-email").value = currentStudent.email || "";
        document.getElementById("modal-input-name").value = currentStudent.name || "";
        document.getElementById("modal-input-school").value = currentStudent.school || "";
        document.getElementById("modal-input-room").value = currentStudent.room || "";
        document.getElementById("modal-input-id").value = currentStudent.id || "";
      }
      setTimeout(() => document.getElementById("modal-input-email").focus(), 100);
    }
  }

  function promptLoginBeforeExercise(unitId) {
    pendingExerciseUnitId = unitId;
    toggleAuthModal();
    showToast("กรุณาเข้าสู่ระบบด้วยอีเมลและชื่อ-นามสกุลจริง เพื่อสะสมคะแนนและออกเกียรติบัตรครับ", "info");
  }

  function continueAsGuest() {
    const modal = document.getElementById("authModal");
    if (modal) modal.classList.add("hidden");
    const target = pendingExerciseUnitId || "unit5";
    pendingExerciseUnitId = null;
    ExerciseEngine.openUnitWorkspace(target);
    showToast("กำลังทดลองทำในโหมดผู้เรียนทั่วไป (คะแนนจะไม่ถูกบันทึกขึ้นเกียรติบัตร)", "warning");
  }

  function onStudentCredentialsInput() {
    const email = String((document.getElementById("modal-input-email") || {}).value || "").trim().toLowerCase();
    const studentId = String((document.getElementById("modal-input-id") || {}).value || "").trim();
    const badge = document.getElementById("modal-email-match-badge");
    const helper = document.getElementById("modal-email-helper");

    clearTimeout(lookupTimer);
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      if (badge) badge.textContent = "";
      if (helper) helper.textContent = "พิมพ์อีเมลและรหัสนักเรียน ระบบจะยืนยันตัวตน (PDPA 2-Factor) และดึงประวัติคะแนนให้อัตโนมัติ";
      return;
    }

    if (badge) {
      badge.textContent = "กำลังตรวจสอบสิทธิ์ใน Cloud...";
      badge.className = "text-xs text-blue-600 font-semibold";
    }

    lookupTimer = setTimeout(async () => {
      const res = await ApiClient.post("lookupStudent", { email: email, studentId: studentId });
      if (res.ok && res.data && res.data.verified && res.data.student) {
        const s = res.data.student;
        if (badge) {
          badge.textContent = "✓ ยืนยันตัวตนสำเร็จ (Email + ID)";
          badge.className = "text-xs text-emerald-600 font-bold";
        }
        if (helper) helper.textContent = `เชื่อมโยงบัญชี ${s.name} (${s.room}) และซิงค์คะแนนเดิมข้ามเครื่องแล้ว`;
        if (!document.getElementById("modal-input-name").value.trim()) document.getElementById("modal-input-name").value = s.name;
        if (!document.getElementById("modal-input-school").value.trim()) document.getElementById("modal-input-school").value = s.school;
        if (!document.getElementById("modal-input-room").value.trim()) document.getElementById("modal-input-room").value = s.room;
        if (res.data.progress) ExerciseEngine.mergeCloudProgress(email, res.data.progress);
      } else if (res.data && res.data.found && res.data.requiresStudentId && !studentId) {
        if (badge) {
          badge.textContent = "🔒 พบอีเมล — กรอกรหัสนักเรียนเพื่อยืนยัน";
          badge.className = "text-xs text-amber-600 font-bold";
        }
        if (helper) helper.textContent = "เพื่อความปลอดภัย PDPA กรุณากรอกรหัสนักเรียนที่ตรงกับบัญชีนี้เพื่อดึงคะแนนเดิม";
      } else if (res.code === "ERR_STUDENT_ID_MISMATCH") {
        if (badge) {
          badge.textContent = "✕ รหัสนักเรียนไม่ตรงกับอีเมลนี้";
          badge.className = "text-xs text-rose-600 font-bold";
        }
        if (helper) helper.textContent = "รหัสนักเรียนไม่ตรงกับที่ลงทะเบียนไว้ (ป้องกันการแอบอ้างบัญชี)";
      } else if (res.code === "ERR_LOOKUP_LOCKED") {
        if (badge) {
          badge.textContent = "🔒 ถูกล็อกชั่วคราว 5 นาที";
          badge.className = "text-xs text-rose-600 font-bold";
        }
        if (helper) helper.textContent = res.message || "ลองผิดหลายครั้งเกินกำหนด กรุณารอ 5 นาที";
      } else {
        if (badge) {
          badge.textContent = "✨ ลงทะเบียนครั้งแรก";
          badge.className = "text-xs text-blue-600 font-semibold";
        }
        if (helper) helper.textContent = "กรอกรหัสนักเรียนและชื่อ-นามสกุลจริงภาษาไทยเพื่อสร้างบัญชีและออกเกียรติบัตร";
      }
    }, 450);
  }

  function showAuthError(msg) {
    const errBox = document.getElementById("auth-inline-error");
    if (!errBox) return;
    errBox.textContent = msg;
    errBox.classList.remove("hidden");
  }

  async function saveStudentAuth() {
    const email = String(document.getElementById("modal-input-email").value || "").trim().toLowerCase();
    const id = String(document.getElementById("modal-input-id").value || "").trim();
    const name = String(document.getElementById("modal-input-name").value || "").trim();
    const room = String(document.getElementById("modal-input-room").value || "").trim() || "ม.5";
    const school = String(document.getElementById("modal-input-school").value || "").trim() || "โรงเรียนในเครือ ทวพ.";
    const consent = document.getElementById("modal-pdpa-consent");
    const errBox = document.getElementById("auth-inline-error");
    if (errBox) errBox.classList.add("hidden");

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showAuthError("กรุณาระบุอีเมลนักเรียนที่ถูกต้อง (เช่น student@school.ac.th)");
      return;
    }
    if (!id || id.length < 3) {
      showAuthError("กรุณาระบุรหัสนักเรียน (อย่างน้อย 3 ตัวอักษร) เพื่อใช้ยืนยันตัวตนคู่กับอีเมล (PDPA 2-Factor)");
      return;
    }
    if (!name || name.length < 4) {
      showAuthError("กรุณากรอกชื่อ-นามสกุลเต็มภาษาไทยจริง เพื่อพิมพ์ลงบนเกียรติบัตรอย่างเป็นทางการ");
      return;
    }
    if (consent && !consent.checked) {
      showAuthError("กรุณาติ๊กยินยอมตามนโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA) ก่อนเข้าสู่ระบบ");
      return;
    }

    const btn = document.getElementById("btn-save-student-auth");
    if (btn) btn.disabled = true;

    try {
      // PDPA 2-Factor Verification via POST (Email + Student ID)
      const lookup = await ApiClient.post("lookupStudent", { email: email, studentId: id });
      if (lookup.code === "ERR_STUDENT_ID_MISMATCH" || lookup.code === "ERR_LOOKUP_LOCKED") {
        showAuthError(lookup.message || "รหัสนักเรียนไม่ตรงกับบัญชีอีเมลนี้");
        return;
      }
      if (lookup.ok && lookup.data && lookup.data.verified && lookup.data.progress) {
        ExerciseEngine.mergeCloudProgress(email, lookup.data.progress);
      }

      const loginRes = await ApiClient.post("loginLog", {
        studentId: id,
        email: email,
        name: name,
        school: school,
        room: room,
        status: "Verified 2FA for E-Cert",
        device: /Mobile|Android|iPhone/i.test(navigator.userAgent) ? "Mobile" : "Desktop"
      }, { queueOnFail: true });

      if (!loginRes.ok && loginRes.code === "ERR_STUDENT_ID_MISMATCH") {
        showAuthError(loginRes.message || "รหัสนักเรียนไม่ตรงกับที่ลงทะเบียนไว้");
        return;
      }

      currentStudent = {
        id: id,
        name: name,
        school: school,
        room: room,
        email: email,
        isLoggedIn: true
      };

      localStorage.setItem(APP_CONFIG.storageKeys.activeStudent, JSON.stringify(currentStudent));

      document.getElementById("authModal").classList.add("hidden");
      updateStudentHeaderUI();
      ExerciseEngine.renderCurriculumGrid();
      ExerciseEngine.loadUserAnswersForCurrentUnit();
      ExerciseEngine.setupSectionNavigation();
      ExerciseEngine.renderCurrentSection();
      CertificateEngine.updateStatusGrid();
      CertificateEngine.drawCanvas();
      showToast(`ยินดีต้อนรับ ${currentStudent.name} เข้าสู่ระบบเรียบร้อยแล้ว`, "success");

      if (pendingExerciseUnitId) {
        const target = pendingExerciseUnitId;
        pendingExerciseUnitId = null;
        ExerciseEngine.openUnitWorkspace(target);
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function performLogout() {
    closeStudentDropdown();
    if (!confirm("ต้องการออกจากระบบบัญชีนักเรียนปัจจุบันหรือไม่? (คะแนนที่บันทึกบน Cloud จะยังคงอยู่เมื่อเข้าสู่ระบบอีกครั้ง)")) return;
    currentStudent = { ...GUEST_STUDENT };
    localStorage.setItem(APP_CONFIG.storageKeys.activeStudent, JSON.stringify(currentStudent));
    ExerciseEngine.resetInMemoryState();
    updateStudentHeaderUI();
    ExerciseEngine.renderCurriculumGrid();
    ExerciseEngine.renderCurrentSection();
    CertificateEngine.updateStatusGrid();
    CertificateEngine.drawCanvas();
    showToast("ออกจากระบบเรียบร้อยแล้ว สถานะเกียรติบัตรถูกรีเซ็ตเป็น 0%", "info");
  }

  // Help Desk Question Modal
  function selectQuestionTopic(topic) {
    selectedQuestionTopic = topic;
    ["grammar", "vocab", "video", "technical"].forEach((t) => {
      const btn = document.getElementById("qtopic-" + t);
      if (!btn) return;
      btn.className = t === topic
        ? "tactile-btn p-2.5 rounded-xl border-2 border-purple-500 bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 text-left text-sm font-bold"
        : "tactile-btn p-2.5 rounded-xl app-card text-left text-sm font-medium text-primary-adaptive hover:border-purple-400";
    });
  }

  function openStudentQuestionModal() {
    ExerciseEngine.closeScoreSummaryModal();
    const modal = document.getElementById("studentQuestionModal");
    if (!modal) return;
    const isLogged = Boolean(currentStudent && currentStudent.isLoggedIn && currentStudent.email);
    document.getElementById("q-sender-name").textContent = isLogged ? currentStudent.name : "ผู้เรียนทั่วไป (ยังไม่ล็อกอิน)";
    document.getElementById("q-sender-meta").textContent = isLogged ? `${currentStudent.room} • ${currentStudent.id}` : "ม.5 (Guest)";

    const ctx = ExerciseEngine.getActiveContext();
    const unit = M5_UNITS_DATA[ctx.unitId];
    const sec = unit ? unit.sections[ctx.sectionIdx] : null;
    document.getElementById("q-unit-part").value = `${unit ? unit.name : ctx.unitId} - Part ${ctx.sectionIdx + 1}${sec ? ": " + (sec.title.split(":")[1] || "").trim() : ""}`;
    selectQuestionTopic("grammar");
    document.getElementById("q-message").value = "";
    modal.classList.remove("hidden");
    setTimeout(() => document.getElementById("q-message").focus(), 120);
  }

  function closeStudentQuestionModal() {
    const modal = document.getElementById("studentQuestionModal");
    if (modal) modal.classList.add("hidden");
  }

  async function submitStudentQuestion() {
    const msg = String(document.getElementById("q-message").value || "").trim();
    if (!msg) {
      showToast("กรุณาพิมพ์ข้อสงสัยหรือปัญหาของคุณก่อนกดส่งครับ", "warning");
      return;
    }

    const btn = document.getElementById("btn-submit-question");
    if (btn) btn.disabled = true;

    try {
      const isLogged = Boolean(currentStudent && currentStudent.isLoggedIn && currentStudent.email);
      const ctx = ExerciseEngine.getActiveContext();
      const unit = M5_UNITS_DATA[ctx.unitId];
      const sec = unit ? unit.sections[ctx.sectionIdx] : null;

      const res = await ApiClient.post("submitQuestion", {
        id: "Q-" + Date.now(),
        studentId: isLogged ? currentStudent.id : "GUEST",
        studentName: isLogged ? currentStudent.name : "นักเรียนทั่วไป",
        email: isLogged ? currentStudent.email : "guest@student.twp",
        room: isLogged ? currentStudent.room : "ม.5",
        unit: unit ? unit.name : ctx.unitId,
        part: `Part ${ctx.sectionIdx + 1}${sec ? ": " + (sec.title.split(":")[1] || "").trim() : ""}`,
        topic: selectedQuestionTopic,
        message: msg
      }, { queueOnFail: true });

      closeStudentQuestionModal();
      if (res.ok) {
        showToast("ส่งข้อสงสัยถึงคุณครูและบันทึกขึ้น Google Sheets เรียบร้อยแล้ว!", "success");
      } else {
        showToast("บันทึกข้อสงสัยในคิวออฟไลน์แล้ว ระบบจะส่งถึงคุณครูทันทีเมื่อออนไลน์", "warning");
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  // Config & PDPA Modals
  function openConfigModal() {
    document.getElementById("gas-url-input").value = ApiClient.getGasUrl();
    document.getElementById("config-modal").classList.remove("hidden");
  }

  function closeConfigModal() {
    document.getElementById("config-modal").classList.add("hidden");
  }

  function saveGASUrl() {
    const val = document.getElementById("gas-url-input").value;
    ApiClient.setGasUrl(val);
    closeConfigModal();
    showToast("บันทึก URL Google Apps Script เรียบร้อย กำลังตรวจสอบสถานะ...", "success");
    ApiClient.runStartupHealthCheck();
  }

  function openPdpaModal() {
    document.getElementById("pdpaModal").classList.remove("hidden");
  }

  function closePdpaModal() {
    document.getElementById("pdpaModal").classList.add("hidden");
  }

  function closeAllModals() {
    ["authModal", "teacherAuthModal", "config-modal", "scoreSummaryModal", "studentQuestionModal", "pdpaModal"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.add("hidden");
    });
    closeStudentDropdown();
  }

  function init() {
    initTheme();

    // Sync visible version badges from SSOT
    document.querySelectorAll("[data-app-version]").forEach((el) => {
      el.textContent = `${APP_CONFIG.appVersion} (${APP_CONFIG.appUpdated})`;
    });

    updateStudentHeaderUI();
    ExerciseEngine.renderCurriculumGrid();
    ExerciseEngine.loadUserAnswersForCurrentUnit();
    ExerciseEngine.setupSectionNavigation();
    ExerciseEngine.renderCurrentSection();
    CertificateEngine.updateStatusGrid();
    CertificateEngine.drawCanvas();

    // Startup Health Self-Check & Offline Queue Flush
    ApiClient.runStartupHealthCheck();
    ApiClient.flushOfflineQueue();

    document.addEventListener("click", () => closeStudentDropdown());
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeAllModals();
    });
  }

  window.addEventListener("DOMContentLoaded", init);

  return {
    getCurrentStudent,
    toggleTheme,
    showView,
    updateStudentHeaderUI,
    toggleStudentDropdown,
    toggleAuthModal,
    promptLoginBeforeExercise,
    continueAsGuest,
    onStudentCredentialsInput,
    onStudentEmailInput: onStudentCredentialsInput,
    saveStudentAuth,
    performLogout,
    selectQuestionTopic,
    openStudentQuestionModal,
    closeStudentQuestionModal,
    submitStudentQuestion,
    openConfigModal,
    closeConfigModal,
    saveGASUrl,
    openPdpaModal,
    closePdpaModal
  };
})();

window.AppController = AppController;
