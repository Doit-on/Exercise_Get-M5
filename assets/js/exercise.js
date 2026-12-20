/**
 * =========================================================================
 * Get INVOLVED! M.5 — Curriculum, Exercise Engine & Aggregate Score Modal
 * =========================================================================
 */

const ExerciseEngine = (function () {
  let activeUnitId = "unit5";
  let activeSectionIdx = 0;
  let userAnswers = {};
  let submittedSections = {};
  let isSubmittingPart = false;

  function getActiveContext() {
    return { unitId: activeUnitId, sectionIdx: activeSectionIdx };
  }

  function resetInMemoryState() {
    userAnswers = {};
    submittedSections = {};
  }

  function getStudentUnitStatus() {
    const units = {};
    APP_CONFIG.unitsMeta.forEach((u) => {
      units[u.id] = { done: false, passed: false, score: 0, total: u.total, pct: 0 };
    });

    const student = AppController.getCurrentStudent();
    if (!student || !student.isLoggedIn || !student.email) return units;

    const emailKey = student.email.trim().toLowerCase();
    const saved = safeJsonParse(localStorage.getItem(APP_CONFIG.storageKeys.progressPrefix + emailKey), {});
    APP_CONFIG.unitsMeta.forEach((u) => {
      if (saved[u.id]) {
        const rec = saved[u.id];
        const pct = Number(rec.pct || 0);
        units[u.id] = {
          done: Boolean(rec.done),
          passed: typeof rec.passed === "boolean" ? rec.passed : (Boolean(rec.done) && pct >= APP_CONFIG.passingPct),
          score: Number(rec.score || 0),
          total: Number(rec.total || u.total),
          pct: pct
        };
      }
    });
    return units;
  }

  function getPassedUnitsCount() {
    const status = getStudentUnitStatus();
    return APP_CONFIG.unitsMeta.filter((u) => status[u.id].passed).length;
  }

  function getOverallAveragePct() {
    const status = getStudentUnitStatus();
    let sum = 0;
    let count = 0;
    APP_CONFIG.unitsMeta.forEach((u) => {
      if (status[u.id].done) {
        sum += status[u.id].pct;
        count++;
      }
    });
    return count > 0 ? Math.round(sum / APP_CONFIG.unitsMeta.length) : 0;
  }

  function mergeCloudProgress(email, cloudProgress) {
    if (!email || !cloudProgress) return;
    const emailKey = email.trim().toLowerCase();
    const key = APP_CONFIG.storageKeys.progressPrefix + emailKey;
    const local = safeJsonParse(localStorage.getItem(key), {});

    APP_CONFIG.unitsMeta.forEach((u) => {
      const remote = cloudProgress[u.id];
      if (!remote || !remote.done) return;
      const cur = local[u.id];
      if (!cur || Number(remote.pct || 0) >= Number(cur.pct || 0)) {
        const pct = Number(remote.pct || 0);
        local[u.id] = {
          done: true,
          passed: pct >= APP_CONFIG.passingPct,
          score: Number(remote.score || 0),
          total: Number(remote.total || u.total),
          pct: pct
        };
      }
    });
    localStorage.setItem(key, JSON.stringify(local));
  }

  function renderCurriculumGrid() {
    const grid = document.getElementById("units-curriculum-grid");
    if (!grid || typeof M5_UNITS_DATA === "undefined") return;
    grid.innerHTML = "";

    const unitStatus = getStudentUnitStatus();
    APP_CONFIG.unitsMeta.forEach((item) => {
      const uData = M5_UNITS_DATA[item.id];
      if (!uData) return;
      const status = unitStatus[item.id];
      const totalQ = uData.sections.reduce((acc, s) => acc + s.questions.length, 0);

      let badgeHtml = `<span class="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-zinc-800 text-secondary-adaptive">รอทำแบบฝึกหัด</span>`;
      if (status.passed) {
        badgeHtml = `<span class="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 inline-flex items-center gap-1"><span class="material-symbols-outlined text-sm">check_circle</span> ผ่านแล้ว (${status.score}/${totalQ} • ${status.pct}%)</span>`;
      } else if (status.done) {
        badgeHtml = `<span class="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 inline-flex items-center gap-1"><span class="material-symbols-outlined text-sm">refresh</span> ต่ำกว่าเกณฑ์ (${status.pct}% — ทำซ้ำได้)</span>`;
      }

      const card = document.createElement("article");
      card.className = "app-card p-6 rounded-3xl shadow-sm flex flex-col justify-between transition hover:-translate-y-0.5";
      card.innerHTML = `
        <div class="space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div class="w-11 h-11 rounded-2xl ${item.colorClass} flex items-center justify-center">
              <span class="material-symbols-outlined text-2xl">${item.icon}</span>
            </div>
            ${badgeHtml}
          </div>
          <div>
            <span class="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400">${escapeHtml(item.tag)}</span>
            <h3 class="text-lg font-bold text-primary-adaptive mt-0.5">${escapeHtml(uData.name)}</h3>
            <p class="text-sm text-secondary-adaptive mt-1 leading-relaxed">${escapeHtml(uData.thaiName)}</p>
          </div>
          <p class="text-sm text-tertiary-adaptive line-clamp-2 leading-relaxed">${escapeHtml(uData.description)}</p>
        </div>
        <div class="pt-4 mt-4 border-t border-black/5 dark:border-white/10 flex items-center justify-between gap-2">
          <span class="text-sm text-tertiary-adaptive font-mono-kpi">${uData.sections.length} ส่วน (${totalQ} ข้อ)</span>
          <button type="button" onclick="ExerciseEngine.startUnit('${item.id}')" class="tactile-btn px-4 py-2 rounded-xl app-soft hover:border-blue-500 text-sm font-semibold text-primary-adaptive inline-flex items-center gap-1.5">
            <span>เข้าสู่บทเรียน</span>
            <span class="material-symbols-outlined text-base">arrow_forward</span>
          </button>
        </div>
      `;
      grid.appendChild(card);
    });
  }

  function startUnit(unitId) {
    const student = AppController.getCurrentStudent();
    if (!student || !student.isLoggedIn) {
      AppController.promptLoginBeforeExercise(unitId);
      return;
    }
    openUnitWorkspace(unitId);
  }

  function openUnitWorkspace(unitId) {
    activeUnitId = unitId || "unit5";
    activeSectionIdx = 0;
    const select = document.getElementById("select-unit");
    if (select) select.value = activeUnitId;
    loadUserAnswersForCurrentUnit();
    setupSectionNavigation();
    renderCurrentSection();
    AppController.showView("exercise");
  }

  function changeActiveUnit(unitId) {
    activeUnitId = unitId;
    activeSectionIdx = 0;
    loadUserAnswersForCurrentUnit();
    setupSectionNavigation();
    renderCurrentSection();
  }

  function setupSectionNavigation() {
    const unit = M5_UNITS_DATA[activeUnitId];
    const container = document.getElementById("section-nav-pills");
    if (!unit || !container) return;
    container.innerHTML = "";

    unit.sections.forEach((sec, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.id = `sec-btn-${idx}`;
      btn.onclick = () => switchSection(idx);
      const isCurrent = idx === activeSectionIdx;
      const label = sec.title.includes(":") ? sec.title.split(":")[1].trim() : `Part ${idx + 1}`;
      btn.className = isCurrent
        ? "tactile-btn flex-1 md:flex-none whitespace-nowrap px-4 py-2 rounded-xl text-sm font-bold bg-white dark:bg-zinc-800 text-primary-adaptive shadow-sm"
        : "tactile-btn flex-1 md:flex-none whitespace-nowrap px-4 py-2 rounded-xl text-sm font-medium text-secondary-adaptive hover:text-primary-adaptive";
      btn.textContent = `Part ${idx + 1}: ${label}`;
      container.appendChild(btn);
    });

    const badge = document.getElementById("exercise-unit-badge");
    const title = document.getElementById("exercise-unit-title");
    const desc = document.getElementById("exercise-unit-desc");
    if (badge) badge.textContent = `Unit ${activeUnitId.replace("unit", "")}`;
    if (title) title.textContent = unit.name;
    if (desc) desc.textContent = unit.thaiName;
  }

  function switchSection(secIdx) {
    const unit = M5_UNITS_DATA[activeUnitId];
    if (!unit || secIdx < 0 || secIdx >= unit.sections.length) return;
    activeSectionIdx = secIdx;
    setupSectionNavigation();
    renderCurrentSection();
  }

  function navigateSection(delta) {
    const unit = M5_UNITS_DATA[activeUnitId];
    if (!unit) return;
    const nextIdx = activeSectionIdx + delta;
    if (nextIdx >= 0 && nextIdx < unit.sections.length) {
      switchSection(nextIdx);
      window.scrollTo({ top: 100, behavior: "smooth" });
    }
  }

  function renderCurrentSection() {
    const unit = M5_UNITS_DATA[activeUnitId];
    if (!unit) return;
    const section = unit.sections[activeSectionIdx];
    const container = document.getElementById("exercise-content-container");
    if (!container) return;
    container.innerHTML = "";

    const secKey = `${activeUnitId}_${activeSectionIdx}`;
    const isSubmitted = Boolean(submittedSections[secKey]);

    const wrapper = document.createElement("div");
    wrapper.className = "app-card p-5 sm:p-8 rounded-3xl shadow-sm space-y-6";

    const header = document.createElement("div");
    header.className = "border-b border-black/5 dark:border-white/10 pb-4 flex flex-wrap items-center justify-between gap-2";
    header.innerHTML = `
      <div>
        <span class="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400">${escapeHtml(section.title)}</span>
        <p class="text-sm text-secondary-adaptive mt-1">${escapeHtml(section.description)}</p>
      </div>
      <div class="flex items-center gap-2">
        <span class="text-xs font-semibold px-3 py-1 rounded-full ${isSubmitted ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" : "bg-slate-100 dark:bg-zinc-800 text-secondary-adaptive"}">
          ${isSubmitted ? "ตรวจคำตอบแล้ว" : "กำลังทำ"}
        </span>
        <span class="text-xs font-semibold font-mono-kpi px-3 py-1 rounded-full bg-slate-100 dark:bg-zinc-800 text-secondary-adaptive">
          ${section.questions.length} ข้อ
        </span>
      </div>
    `;
    wrapper.appendChild(header);

    if (section.wordBank && section.wordBank.length > 0) {
      const wbBox = document.createElement("div");
      wbBox.className = "p-4 rounded-2xl app-soft space-y-2.5";
      wbBox.innerHTML = `
        <div class="text-xs font-bold uppercase tracking-wider text-secondary-adaptive flex items-center gap-1.5">
          <span class="material-symbols-outlined text-base">match_word</span>
          <span>Word Bank (แตะคำศัพท์เพื่อเติมลงช่องว่างถัดไป):</span>
        </div>
        <div class="flex flex-wrap gap-2" id="word-bank-chips"></div>
      `;
      const chipsContainer = wbBox.querySelector("#word-bank-chips");
      section.wordBank.forEach((word) => {
        const pill = document.createElement("button");
        pill.type = "button";
        pill.className = "tactile-btn px-3.5 py-2 rounded-xl app-card text-sm font-semibold text-primary-adaptive hover:border-blue-500";
        pill.textContent = word;
        pill.onclick = () => {
          const inputs = wrapper.querySelectorAll('input[type="text"]');
          for (let i = 0; i < inputs.length; i++) {
            if (!inputs[i].value || inputs[i].value.trim() === "") {
              inputs[i].value = word;
              const qId = inputs[i].getAttribute("data-qid");
              if (qId) userAnswers[qId] = word;
              inputs[i].focus();
              break;
            }
          }
        };
        chipsContainer.appendChild(pill);
      });
      wrapper.appendChild(wbBox);
    }

    if (section.type === "multiple_choice") {
      renderMCSection(wrapper, section, isSubmitted);
    } else if (section.type === "fill_in") {
      renderFillInSection(wrapper, section, isSubmitted);
    }

    container.appendChild(wrapper);

    const prevBtn = document.getElementById("btn-prev-section");
    const nextBtn = document.getElementById("btn-next-section");
    if (prevBtn) prevBtn.disabled = activeSectionIdx === 0;
    if (nextBtn) nextBtn.disabled = activeSectionIdx >= unit.sections.length - 1;

    const btnCheck = document.getElementById("btn-check-part");
    if (btnCheck) {
      btnCheck.innerHTML = isSubmitted
        ? `<span class="material-symbols-outlined text-lg">refresh</span><span>ตรวจคำตอบอีกครั้ง</span>`
        : `<span class="material-symbols-outlined text-lg">check_circle</span><span>ตรวจคำตอบ &amp; ดูเฉลยละเอียด</span>`;
    }
  }

  function renderMCSection(wrapper, section, isSubmitted) {
    const list = document.createElement("div");
    list.className = "space-y-5";

    section.questions.forEach((q) => {
      const item = document.createElement("div");
      item.className = "p-5 rounded-2xl app-soft space-y-4";

      const hasAnswered = Boolean(userAnswers[q.id]);
      item.innerHTML = `
        <div class="text-base font-semibold text-primary-adaptive leading-relaxed">${escapeHtml(q.prompt)}</div>
        <div class="space-y-2.5" id="mc-options-${escapeHtml(q.id)}"></div>
        <div class="${isSubmitted && hasAnswered ? "" : "hidden"} p-4 rounded-xl bg-blue-50 dark:bg-sky-950/50 border border-blue-200/80 dark:border-sky-800 text-sm text-primary-adaptive leading-relaxed">
          <strong class="text-blue-700 dark:text-sky-300">คำอธิบายจากติวเตอร์:</strong> ${escapeHtml(q.explanation)}
        </div>
        <div class="${isSubmitted && !hasAnswered ? "" : "hidden"} p-3.5 rounded-xl bg-slate-100 dark:bg-zinc-800 text-tertiary-adaptive text-sm italic">
          [ข้อนี้ไม่ได้ทำ — ไม่เปิดเฉลยคำตอบตามกฎการสอบ]
        </div>
      `;

      const optContainer = item.querySelector(`#mc-options-${CSS.escape(q.id)}`);
      q.choices.forEach((ch) => {
        const optCard = document.createElement("button");
        optCard.type = "button";
        const isSelected = userAnswers[q.id] === ch;

        let cardStyle = "option-card w-full text-left p-3.5 rounded-xl app-card flex items-center justify-between gap-3 text-sm sm:text-base";
        let badgeHtml = `<span class="badge hidden text-xs font-bold shrink-0"></span>`;

        if (isSelected) cardStyle += " selected";
        if (isSubmitted && isSelected) {
          const isCorrect = ch.trim() === q.answer.trim();
          cardStyle += isCorrect
            ? " !bg-emerald-50 dark:!bg-emerald-950/60 !border-emerald-500"
            : " !bg-rose-50 dark:!bg-rose-950/60 !border-rose-400";
          badgeHtml = `<span class="badge text-xs font-bold shrink-0 ${isCorrect ? "text-emerald-700 dark:text-emerald-300" : "text-rose-600 dark:text-rose-300"}">${isCorrect ? "✓ ถูกต้อง" : "✕ ยังไม่ถูก"}</span>`;
        }

        optCard.className = cardStyle;
        optCard.innerHTML = `<span class="font-medium text-primary-adaptive">${escapeHtml(ch)}</span>${badgeHtml}`;
        optCard.onclick = () => {
          userAnswers[q.id] = ch;
          optContainer.querySelectorAll(".option-card").forEach((c) => {
            c.classList.remove("selected", "!bg-emerald-50", "!border-emerald-500", "!bg-rose-50", "!border-rose-400");
            const b = c.querySelector(".badge");
            if (b) b.classList.add("hidden");
          });
          optCard.classList.add("selected");
        };
        optContainer.appendChild(optCard);
      });
      list.appendChild(item);
    });
    wrapper.appendChild(list);
  }

  function renderFillInSection(wrapper, section, isSubmitted) {
    const list = document.createElement("div");
    list.className = "space-y-5";

    section.questions.forEach((q) => {
      const item = document.createElement("div");
      item.className = "p-5 rounded-2xl app-soft space-y-3";
      const savedVal = userAnswers[q.id] || "";

      let statusBadge = "";
      let inputClass = "min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-zinc-700 text-sm sm:text-base font-semibold text-blue-700 dark:text-sky-300 bg-white dark:bg-zinc-900 outline-none focus:ring-2 focus:ring-blue-500 min-w-[240px] flex-1 max-w-md";

      if (isSubmitted) {
        if (savedVal.trim() !== "") {
          const isCorrect = q.acceptableAnswers.some((a) => a.trim().toLowerCase() === savedVal.trim().toLowerCase());
          statusBadge = isCorrect
            ? `<span class="text-emerald-700 dark:text-emerald-300 font-bold text-sm">✓ คำตอบถูกต้อง</span>`
            : `<span class="text-rose-600 dark:text-rose-300 font-bold text-sm">✕ คำตอบยังไม่ถูกต้อง</span>`;
          inputClass += isCorrect ? " !border-emerald-500 !bg-emerald-50/50 dark:!bg-emerald-950/40" : " !border-rose-400 !bg-rose-50/50 dark:!bg-rose-950/40";
        } else {
          statusBadge = `<span class="text-tertiary-adaptive italic text-sm">[ข้อนี้ไม่ได้ทำ — ไม่เปิดเฉลย]</span>`;
        }
      }

      item.innerHTML = `
        <div class="text-base font-medium text-primary-adaptive leading-relaxed">${escapeHtml(q.prompt)}</div>
        <div class="flex flex-wrap items-center gap-3 pt-1">
          <input type="text" data-qid="${escapeHtml(q.id)}" value="${escapeHtml(savedVal)}" placeholder="พิมพ์คำตอบภาษาอังกฤษ..." class="${inputClass}">
          ${statusBadge}
        </div>
        <div class="${isSubmitted && savedVal.trim() !== "" ? "" : "hidden"} p-4 rounded-xl bg-blue-50 dark:bg-sky-950/50 border border-blue-200/80 dark:border-sky-800 text-sm text-primary-adaptive leading-relaxed">
          ${escapeHtml(q.explanation)}
        </div>
      `;

      const inputEl = item.querySelector("input");
      if (inputEl) {
        inputEl.oninput = (e) => { userAnswers[q.id] = e.target.value; };
      }
      list.appendChild(item);
    });
    wrapper.appendChild(list);
  }

  async function submitCurrentPart() {
    if (isSubmittingPart) return;
    const unit = M5_UNITS_DATA[activeUnitId];
    const section = unit.sections[activeSectionIdx];
    const questions = section.questions;
    const attempted = questions.filter((q) => userAnswers[q.id] && String(userAnswers[q.id]).trim() !== "");

    if (attempted.length === 0) {
      showToast("กรุณาทำข้อสอบอย่างน้อย 1 ข้อก่อนตรวจคำตอบครับ", "warning");
      return;
    }

    if (attempted.length < questions.length) {
      const ok = confirm(`คุณทำไปแล้ว ${attempted.length} จาก ${questions.length} ข้อ\nต้องการตรวจคำตอบตอนนี้เลยหรือไม่?\n• ข้อที่ไม่ได้ทำจะไม่เปิดเฉลยตามกฎการสอบ`);
      if (!ok) return;
    }

    isSubmittingPart = true;
    const btn = document.getElementById("btn-check-part");
    if (btn) btn.disabled = true;

    try {
      let partScore = 0;
      attempted.forEach((q) => {
        const userVal = String(userAnswers[q.id]).trim().toLowerCase();
        if (section.type === "multiple_choice") {
          if (String(userAnswers[q.id]).trim() === q.answer.trim()) partScore++;
        } else if (section.type === "fill_in") {
          if (q.acceptableAnswers.some((a) => a.trim().toLowerCase() === userVal)) partScore++;
        }
      });

      submittedSections[`${activeUnitId}_${activeSectionIdx}`] = true;
      saveProgressToLocalStorage();
      await checkAndFinalizeUnit();
      renderCurrentSection();
      showScoreSummaryModal(partScore, attempted.length, questions.length);
    } finally {
      isSubmittingPart = false;
      if (btn) btn.disabled = false;
    }
  }

  async function checkAndFinalizeUnit() {
    const unit = M5_UNITS_DATA[activeUnitId];
    let allDone = true;
    let totalScore = 0;
    let totalQuestions = 0;

    unit.sections.forEach((sec, sIdx) => {
      if (!submittedSections[`${activeUnitId}_${sIdx}`]) allDone = false;
      totalQuestions += sec.questions.length;
      sec.questions.forEach((q) => {
        if (!userAnswers[q.id]) return;
        const userVal = String(userAnswers[q.id]).trim().toLowerCase();
        if (sec.type === "multiple_choice") {
          if (String(userAnswers[q.id]).trim() === q.answer.trim()) totalScore++;
        } else if (sec.type === "fill_in") {
          if (q.acceptableAnswers.some((a) => a.trim().toLowerCase() === userVal)) totalScore++;
        }
      });
    });

    const student = AppController.getCurrentStudent();
    if (!allDone || !student.isLoggedIn || !student.email) return;

    const emailKey = student.email.trim().toLowerCase();
    const key = APP_CONFIG.storageKeys.progressPrefix + emailKey;
    const progress = safeJsonParse(localStorage.getItem(key), {});
    const pct = totalQuestions > 0 ? Math.round((totalScore / totalQuestions) * 100) : 0;
    const passed = pct >= APP_CONFIG.passingPct;

    progress[activeUnitId] = { done: true, passed: passed, score: totalScore, total: totalQuestions, pct: pct };
    localStorage.setItem(key, JSON.stringify(progress));

    AppController.updateStudentHeaderUI();
    renderCurriculumGrid();
    CertificateEngine.updateStatusGrid();
    CertificateEngine.drawCanvas();

    const res = await ApiClient.post("submitScore", {
      studentId: student.id,
      name: student.name,
      email: student.email,
      school: student.school,
      room: student.room,
      unit: activeUnitId,
      score: totalScore,
      total: totalQuestions,
      pct: pct
    }, { queueOnFail: true });

    if (res.ok) {
      showToast(`บันทึกคะแนน ${unit.name.split(":")[0]} (${totalScore}/${totalQuestions}) ขึ้น Google Sheets สำเร็จ`, "success");
    } else if (res.code === "ERR_NETWORK" || res.code === "ERR_TIMEOUT") {
      showToast("บันทึกคะแนนในเครื่องแล้ว และจัดคิวซิงค์ขึ้น Cloud อัตโนมัติเมื่อมีเน็ต", "warning");
    }

    // Auto-issue certificate record when all 4 units passed (>= 60%)
    if (getPassedUnitsCount() === APP_CONFIG.unitsMeta.length) {
      CertificateEngine.syncCertificateToCloud();
    }
  }

  function saveProgressToLocalStorage() {
    const student = AppController.getCurrentStudent();
    if (!student || !student.isLoggedIn || !student.email) return;
    const emailKey = student.email.trim().toLowerCase();
    localStorage.setItem(`${APP_CONFIG.storageKeys.answersPrefix}${emailKey}_${activeUnitId}`, JSON.stringify({
      answers: userAnswers,
      submitted: submittedSections
    }));
  }

  function loadUserAnswersForCurrentUnit() {
    userAnswers = {};
    submittedSections = {};
    const student = AppController.getCurrentStudent();
    if (!student || !student.isLoggedIn || !student.email) return;
    const emailKey = student.email.trim().toLowerCase();
    const saved = safeJsonParse(localStorage.getItem(`${APP_CONFIG.storageKeys.answersPrefix}${emailKey}_${activeUnitId}`), {});
    if (saved.answers) userAnswers = saved.answers;
    if (saved.submitted) submittedSections = saved.submitted;
  }

  function showScoreSummaryModal(score, attempted, total) {
    const unit = M5_UNITS_DATA[activeUnitId];
    const section = unit.sections[activeSectionIdx];
    const modal = document.getElementById("scoreSummaryModal");
    if (!modal) return;

    const incorrect = attempted - score;
    const skipped = total - attempted;
    const pct = total > 0 ? Math.round((score / total) * 100) : 0;
    const student = AppController.getCurrentStudent();

    document.getElementById("score-modal-title").textContent = `สรุปผลคะแนน Part ${activeSectionIdx + 1}`;
    document.getElementById("score-modal-subtitle").textContent = `${unit.name} • ${section.title}`;
    document.getElementById("score-modal-score-num").textContent = `${score} / ${total}`;
    document.getElementById("score-modal-score-pct").textContent = `คิดเป็นร้อยละ ${pct}% (ทำไป ${attempted}/${total} ข้อ)`;
    document.getElementById("score-modal-progress-bar").style.width = `${pct}%`;

    const guestWarn = document.getElementById("score-modal-guest-warning");
    if (guestWarn) guestWarn.classList.toggle("hidden", Boolean(student && student.isLoggedIn));

    const pill = document.getElementById("score-modal-grade-pill");
    const iconBadge = document.getElementById("score-modal-icon-badge");
    if (pct >= 80) {
      pill.textContent = "🌟 ระดับยอดเยี่ยม (Exemplary Mastery)";
      pill.className = "inline-block px-3.5 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30";
      iconBadge.textContent = "🎉";
    } else if (pct >= APP_CONFIG.passingPct) {
      pill.textContent = "👍 ผ่านเกณฑ์มาตรฐาน (Passed ≥ 60%)";
      pill.className = "inline-block px-3.5 py-1 rounded-full text-xs font-bold bg-sky-500/20 text-sky-300 border border-sky-500/30";
      iconBadge.textContent = "👏";
    } else {
      pill.textContent = "📖 ต่ำกว่าเกณฑ์ 60% (ทำซ้ำเพื่อผ่านเกียรติบัตรได้)";
      pill.className = "inline-block px-3.5 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30";
      iconBadge.textContent = "💪";
    }

    document.getElementById("score-stat-correct").textContent = `${score} ข้อ`;
    document.getElementById("score-stat-incorrect").textContent = `${incorrect} ข้อ`;
    document.getElementById("score-stat-skipped").textContent = `${skipped} ข้อ`;

    const roadmap = document.getElementById("score-unit-parts-roadmap");
    roadmap.innerHTML = "";
    let completedParts = 0;
    unit.sections.forEach((_, idx) => {
      const done = Boolean(submittedSections[`${activeUnitId}_${idx}`]);
      if (done) completedParts++;
      const badge = document.createElement("div");
      badge.className = `p-2 rounded-xl text-center text-xs font-bold border ${done ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 text-emerald-700 dark:text-emerald-300" : "app-soft text-tertiary-adaptive"}`;
      badge.innerHTML = `<div>${done ? "✓ เสร็จแล้ว" : "⚪ รอทำ"}</div><div>Part ${idx + 1}</div>`;
      roadmap.appendChild(badge);
    });
    document.getElementById("score-unit-done-text").textContent = `${completedParts} / ${unit.sections.length} ส่วน`;

    const nextLabel = document.getElementById("score-btn-next-label");
    if (nextLabel) {
      nextLabel.textContent = activeSectionIdx + 1 < unit.sections.length ? `ทำ Part ${activeSectionIdx + 2} ถัดไป` : "ดูเกียรติบัตรออนไลน์";
    }

    modal.classList.remove("hidden");
  }

  function closeScoreSummaryModal() {
    const modal = document.getElementById("scoreSummaryModal");
    if (modal) modal.classList.add("hidden");
  }

  function onScoreModalNextAction() {
    const unit = M5_UNITS_DATA[activeUnitId];
    closeScoreSummaryModal();
    if (activeSectionIdx + 1 < unit.sections.length) {
      switchSection(activeSectionIdx + 1);
      window.scrollTo({ top: 100, behavior: "smooth" });
    } else {
      AppController.showView("certificate");
    }
  }

  function scrollToExplanations() {
    const el = document.getElementById("exercise-content-container");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return {
    getActiveContext,
    resetInMemoryState,
    getStudentUnitStatus,
    getPassedUnitsCount,
    getOverallAveragePct,
    mergeCloudProgress,
    renderCurriculumGrid,
    startUnit,
    openUnitWorkspace,
    changeActiveUnit,
    setupSectionNavigation,
    switchSection,
    navigateSection,
    renderCurrentSection,
    submitCurrentPart,
    loadUserAnswersForCurrentUnit,
    closeScoreSummaryModal,
    onScoreModalNextAction,
    scrollToExplanations
  };
})();

window.ExerciseEngine = ExerciseEngine;
