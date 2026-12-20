/**
 * =========================================================================
 * Get INVOLVED! M.5 — Teacher Portal (Server-Side Auth, Cloud Sync,
 *                     3 UI States: Loading/Empty/Error, XSS-Safe, BOM CSV)
 * =========================================================================
 */

const TeacherPortal = (function () {
  let rosterData = [];
  let questionsData = [];
  let isLoading = false;

  function isAuthenticated() {
    return Boolean(ApiClient.getTeacherToken());
  }

  function requestAccess() {
    if (isAuthenticated()) {
      AppController.showView("teacher");
      loadCloudDashboard();
      return;
    }
    const modal = document.getElementById("teacherAuthModal");
    const input = document.getElementById("teacher-pin-input");
    const errBox = document.getElementById("teacher-pin-error");
    if (errBox) {
      errBox.textContent = "";
      errBox.classList.add("hidden");
    }
    if (input) input.value = "";
    if (modal) {
      modal.classList.remove("hidden");
      setTimeout(() => input && input.focus(), 100);
    }
  }

  function closeAuthModal() {
    const modal = document.getElementById("teacherAuthModal");
    if (modal) modal.classList.add("hidden");
  }

  async function verifyPin() {
    const input = document.getElementById("teacher-pin-input");
    const errBox = document.getElementById("teacher-pin-error");
    const btn = document.getElementById("btn-verify-teacher-pin");
    const pin = String((input && input.value) || "").trim();

    if (!pin) {
      showPinError("กรุณากรอกรหัสผ่าน PIN คุณครู");
      return;
    }

    if (btn) btn.disabled = true;
    if (errBox) errBox.classList.add("hidden");

    try {
      const res = await ApiClient.post("verifyPasscode", { pin: pin });
      if (res.ok && res.data && res.data.token) {
        ApiClient.setTeacherToken(res.data.token);
        closeAuthModal();
        showToast("ยืนยันตัวตนคุณครูสำเร็จ", "success");
        AppController.showView("teacher");
        loadCloudDashboard();
      } else {
        const msg = res.code === "ERR_UNKNOWN_ACTION"
          ? "กรุณา Deploy Code.gs v2.3.0 เวอร์ชันใหม่ใน Google Apps Script และตั้งค่า Script Property 'TEACHER_PIN' ก่อนใช้งาน"
          : (res.message || `รหัสผ่านไม่ถูกต้อง (${res.code})`);
        showPinError(msg);
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function showPinError(msg) {
    const errBox = document.getElementById("teacher-pin-error");
    if (!errBox) return;
    errBox.textContent = msg;
    errBox.classList.remove("hidden");
  }

  async function lockDashboard() {
    const token = ApiClient.getTeacherToken();
    if (token) {
      await ApiClient.post("logout", {}, { useTeacherToken: true });
    }
    ApiClient.setTeacherToken("");
    rosterData = [];
    questionsData = [];
    AppController.showView("curriculum");
    showToast("ออกจากระบบคุณครูเรียบร้อยแล้ว", "info");
  }

  async function loadCloudDashboard() {
    if (!isAuthenticated() || isLoading) return;
    isLoading = true;
    renderRosterLoading();
    renderQuestionsLoading();

    try {
      const res = await ApiClient.post("getTeacherDashboard", {}, { useTeacherToken: true });
      if (res.ok && res.data) {
        rosterData = Array.isArray(res.data.students) ? res.data.students : [];
        questionsData = Array.isArray(res.data.questions) ? res.data.questions : [];
        renderRosterTable();
        renderQuestionsTable();
        const ts = document.getElementById("teacher-last-sync");
        if (ts) ts.textContent = `อัปเดตล่าสุด: ${new Date().toLocaleTimeString("th-TH")}`;
      } else if (res.code === "ERR_UNAUTHORIZED") {
        ApiClient.setTeacherToken("");
        showToast("เซสชันคุณครูหมดอายุ กรุณายืนยันตัวตนอีกครั้ง", "warning");
        AppController.showView("curriculum");
      } else {
        renderRosterError(res.message || `ดึงข้อมูลไม่สำเร็จ (${res.code})`);
        renderQuestionsError(res.message || `ดึงข้อมูลไม่สำเร็จ (${res.code})`);
      }
    } finally {
      isLoading = false;
    }
  }

  function renderRosterLoading() {
    const tbody = document.getElementById("student-roster-tbody");
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="9" class="text-center py-8 text-sm text-secondary-adaptive">กำลังโหลดข้อมูลนักเรียนและคะแนนจาก Google Sheets...</td></tr>`;
    }
  }

  function renderRosterError(msg) {
    const tbody = document.getElementById("student-roster-tbody");
    if (tbody) {
      tbody.innerHTML = `
        <tr>
          <td colspan="9" class="text-center py-8 space-y-3">
            <div class="text-sm text-rose-600 font-semibold">${escapeHtml(msg)}</div>
            <button type="button" onclick="TeacherPortal.loadCloudDashboard()" class="tactile-btn px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold">ลองดึงข้อมูลใหม่</button>
          </td>
        </tr>`;
    }
  }

  function renderRosterTable() {
    const tbody = document.getElementById("student-roster-tbody");
    if (!tbody) return;
    tbody.innerHTML = "";

    let certifiedCount = 0;
    let totalPctSum = 0;

    if (rosterData.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="9" class="text-center py-10 text-sm text-tertiary-adaptive">
            ยังไม่มีรายชื่อนักเรียนในฐานข้อมูล Google Sheets — นำเข้าไฟล์ Excel/CSV หรือรอให้นักเรียนลงทะเบียนครั้งแรก
          </td>
        </tr>`;
    } else {
      rosterData.forEach((s) => {
        const prog = s.progress || {};
        let passedCount = 0;
        let sumPct = 0;
        APP_CONFIG.unitsMeta.forEach((u) => {
          const rec = prog[u.id];
          if (rec && rec.done) {
            sumPct += Number(rec.pct || 0);
            if (rec.passed) passedCount++;
          }
        });
        const avgPct = Math.round(sumPct / APP_CONFIG.unitsMeta.length);
        if (passedCount === APP_CONFIG.unitsMeta.length) certifiedCount++;
        totalPctSum += avgPct;

        const cellScore = (uId) => {
          const rec = prog[uId];
          if (!rec || !rec.done) return `<span class="text-tertiary-adaptive">-</span>`;
          const cls = rec.passed ? "text-emerald-700 dark:text-emerald-300 font-bold" : "text-amber-600 dark:text-amber-300 font-bold";
          return `<span class="${cls} font-mono-kpi">${rec.score}/${rec.total}</span>`;
        };

        const tr = document.createElement("tr");
        tr.className = "hover:bg-black/[0.02] dark:hover:bg-white/[0.03]";
        tr.innerHTML = `
          <td class="px-4 py-3 font-mono-kpi font-semibold text-blue-600 dark:text-sky-400">${escapeHtml(s.id)}</td>
          <td class="px-4 py-3">
            <div class="font-semibold text-primary-adaptive">${escapeHtml(s.name)}</div>
            <div class="text-xs text-tertiary-adaptive">${escapeHtml(s.email)}</div>
          </td>
          <td class="px-4 py-3 text-secondary-adaptive">${escapeHtml(s.room)}</td>
          <td class="px-4 py-3">${cellScore("unit5")}</td>
          <td class="px-4 py-3">${cellScore("unit6")}</td>
          <td class="px-4 py-3">${cellScore("unit7")}</td>
          <td class="px-4 py-3">${cellScore("unit8")}</td>
          <td class="px-4 py-3 font-mono-kpi font-semibold">${avgPct}%</td>
          <td class="px-4 py-3 text-center">
            ${passedCount === 4
              ? `<span class="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold text-xs">อนุมัติ 100%</span>`
              : `<span class="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-zinc-800 text-secondary-adaptive font-medium text-xs">${passedCount}/4 บท</span>`}
          </td>
        `;
        tbody.appendChild(tr);
      });
    }

    const elTotal = document.getElementById("metric-total-students");
    const elCert = document.getElementById("metric-certified-students");
    const elAvg = document.getElementById("metric-avg-score");
    if (elTotal) elTotal.textContent = rosterData.length.toLocaleString("en-US");
    if (elCert) elCert.textContent = certifiedCount.toLocaleString("en-US");
    if (elAvg) elAvg.textContent = rosterData.length > 0 ? `${Math.round(totalPctSum / rosterData.length)}%` : "0%";
  }

  function filterRosterTable() {
    const q = String((document.getElementById("roster-search-input") || {}).value || "").trim().toLowerCase();
    document.querySelectorAll("#student-roster-tbody tr").forEach((r) => {
      r.style.display = r.textContent.toLowerCase().includes(q) ? "" : "none";
    });
  }

  function renderQuestionsLoading() {
    const tbody = document.getElementById("student-questions-tbody");
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="8" class="text-center py-8 text-sm text-secondary-adaptive">กำลังโหลดกล่องข้อสงสัยจาก Google Sheets...</td></tr>`;
    }
  }

  function renderQuestionsError(msg) {
    const tbody = document.getElementById("student-questions-tbody");
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="8" class="text-center py-6 text-sm text-rose-600">${escapeHtml(msg)}</td></tr>`;
    }
  }

  function renderQuestionsTable() {
    const tbody = document.getElementById("student-questions-tbody");
    const badge = document.getElementById("badge-question-count");
    if (!tbody) return;
    if (badge) badge.textContent = `${questionsData.length.toLocaleString("en-US")} ข้อความ`;

    tbody.innerHTML = "";
    if (questionsData.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" class="text-center py-8 text-sm text-tertiary-adaptive">ยังไม่มีข้อสงสัยหรือคำถามจากนักเรียน</td></tr>`;
      return;
    }

    const topicLabels = { grammar: "✍️ ไวยากรณ์", vocab: "📖 คำศัพท์", video: "🎬 วิดีโอ", technical: "⚙️ ปัญหาเทคนิค" };
    questionsData.forEach((q) => {
      const isAnswered = q.status === "ตอบแล้ว";
      const tr = document.createElement("tr");
      tr.className = isAnswered ? "opacity-75" : "hover:bg-purple-50/40 dark:hover:bg-purple-950/20";
      tr.innerHTML = `
        <td class="px-4 py-3 whitespace-nowrap text-xs font-mono-kpi text-tertiary-adaptive">${escapeHtml(q.timestamp)}</td>
        <td class="px-4 py-3">
          <div class="font-semibold text-primary-adaptive">${escapeHtml(q.studentName)}</div>
          <div class="text-xs font-mono-kpi text-tertiary-adaptive">${escapeHtml(q.studentId)} • ${escapeHtml(q.email)}</div>
        </td>
        <td class="px-4 py-3 whitespace-nowrap">${escapeHtml(q.room)}</td>
        <td class="px-4 py-3">
          <div class="font-medium text-blue-600 dark:text-sky-400 text-xs">${escapeHtml(q.unit)}</div>
          <div class="text-xs text-tertiary-adaptive truncate max-w-[140px]">${escapeHtml(q.part)}</div>
        </td>
        <td class="px-4 py-3 whitespace-nowrap">
          <span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-zinc-800">${escapeHtml(topicLabels[q.topic] || q.topic)}</span>
        </td>
        <td class="px-4 py-3 max-w-xs text-primary-adaptive text-sm leading-relaxed break-words">${escapeHtml(q.message)}</td>
        <td class="px-4 py-3 whitespace-nowrap">
          <span class="px-2.5 py-1 rounded-full text-xs font-bold ${isAnswered ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}">${escapeHtml(q.status)}</span>
        </td>
        <td class="px-4 py-3 whitespace-nowrap text-center">
          <div class="inline-flex items-center gap-1.5">
            <button type="button" onclick="TeacherPortal.toggleQuestionStatus('${escapeHtml(q.id)}', '${isAnswered ? "รอคุณครูตอบ" : "ตอบแล้ว"}')" class="tactile-btn px-3 py-1.5 rounded-xl text-xs font-semibold ${isAnswered ? "bg-slate-100 text-slate-700" : "bg-emerald-600 text-white"}">
              ${isAnswered ? "รอตอบ" : "✓ ตอบแล้ว"}
            </button>
            <button type="button" onclick="TeacherPortal.softDeleteQuestion('${escapeHtml(q.id)}')" aria-label="ซ่อนข้อความนี้" class="tactile-btn px-2.5 py-1.5 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40">
              <span class="material-symbols-outlined text-lg">delete</span>
            </button>
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }

  async function toggleQuestionStatus(id, nextStatus) {
    const res = await ApiClient.post("updateQuestionStatus", { id: id, status: nextStatus }, { useTeacherToken: true });
    if (res.ok) {
      showToast("อัปเดตสถานะข้อความเรียบร้อยแล้ว", "success");
      loadCloudDashboard();
    } else {
      showToast(res.message || "อัปเดตสถานะไม่สำเร็จ", "error");
    }
  }

  async function softDeleteQuestion(id) {
    if (!confirm("ต้องการซ่อนข้อความข้อสงสัยนี้จากกล่องข้อความหรือไม่? (เก็บประวัติแบบ Soft-Delete ใน Google Sheets)")) return;
    const res = await ApiClient.post("softDeleteQuestion", { id: id }, { useTeacherToken: true });
    if (res.ok) {
      showToast("ซ่อนข้อความเรียบร้อยแล้ว (Soft-Delete)", "success");
      loadCloudDashboard();
    } else {
      showToast(res.message || "ดำเนินการไม่สำเร็จ", "error");
    }
  }

  function importStudentRoster(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async function (evt) {
      try {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: "array" });
        const rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]]);
        if (!rows || rows.length === 0) {
          showToast("ไม่พบข้อมูลในไฟล์ Excel/CSV", "warning");
          return;
        }
        const students = rows.map((r, idx) => ({
          id: String(r["รหัสนักเรียน"] || r["StudentID"] || r["Student ID"] || `STD-M5-${String(idx + 1).padStart(3, "0")}`).trim(),
          name: String(r["ชื่อ-นามสกุล"] || r["ชื่อ - นามสกุล"] || r["Name"] || "").trim(),
          room: String(r["ห้อง"] || r["Classroom"] || r["Room"] || "ม.5/1").trim(),
          email: String(r["อีเมล"] || r["อีเมล (Email)"] || r["Email"] || r["Email (อีเมล)"] || "").trim().toLowerCase(),
          school: String(r["โรงเรียน"] || r["ชื่อสถานศึกษา (โรงเรียน)"] || r["School"] || "โรงเรียนเครือข่าย ทวพ.").trim()
        })).filter((s) => s.name && s.email);

        const res = await ApiClient.post("importRoster", { students: students }, { useTeacherToken: true });
        if (res.ok) {
          showToast(res.message || "นำเข้ารายชื่อนักเรียนขึ้น Google Sheets สำเร็จ", "success");
          loadCloudDashboard();
        } else {
          showToast(res.message || "นำเข้ารายชื่อไม่สำเร็จ", "error");
        }
      } catch (err) {
        showToast("อ่านไฟล์ไม่สำเร็จ: " + err.message, "error");
      } finally {
        event.target.value = "";
      }
    };
    reader.readAsArrayBuffer(file);
  }

  function csvCell(v) {
    return `"${String(v === undefined || v === null ? "" : v).replace(/"/g, '""')}"`;
  }

  function downloadRosterTemplate() {
    const csv = "Student ID,ชื่อ-นามสกุล,โรงเรียน,ห้อง,อีเมล\nSTD-M5-001,นายตัวอย่าง นักเรียนดี,โรงเรียนตัวอย่าง,ม.5/1,student.m5@school.ac.th\n";
    downloadBomCsv(csv, "template_students_m5.csv");
  }

  function exportScoresToCSV() {
    if (rosterData.length === 0) {
      showToast("ยังไม่มีข้อมูลคะแนนสำหรับส่งออก", "warning");
      return;
    }
    let csv = "Student ID,ชื่อ-นามสกุล,ห้อง,อีเมล,Unit 5,Unit 6,Unit 7,Unit 8,คะแนนเฉลี่ย (%),สถานะเกียรติบัตร\n";
    rosterData.forEach((s) => {
      const p = s.progress || {};
      const fmt = (u) => (p[u] && p[u].done ? `${p[u].score}/${p[u].total}` : "-");
      let passed = 0;
      let sum = 0;
      APP_CONFIG.unitsMeta.forEach((u) => {
        if (p[u.id] && p[u.id].done) {
          sum += Number(p[u.id].pct || 0);
          if (p[u.id].passed) passed++;
        }
      });
      const avg = Math.round(sum / 4);
      const cert = passed === 4 ? "Approved (100%)" : `${passed}/4 Units`;
      csv += [s.id, s.name, s.room, s.email, fmt("unit5"), fmt("unit6"), fmt("unit7"), fmt("unit8"), `${avg}%`, cert].map(csvCell).join(",") + "\n";
    });
    downloadBomCsv(csv, `TWP_GetInvolved_M5_Scores_${new Date().toISOString().slice(0, 10)}.csv`);
  }

  function downloadBomCsv(content, filename) {
    const blob = new Blob(["\uFEFF" + content], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return {
    isAuthenticated,
    requestAccess,
    closeAuthModal,
    verifyPin,
    lockDashboard,
    loadCloudDashboard,
    filterRosterTable,
    toggleQuestionStatus,
    softDeleteQuestion,
    importStudentRoster,
    downloadRosterTemplate,
    exportScoresToCSV
  };
})();

window.TeacherPortal = TeacherPortal;
