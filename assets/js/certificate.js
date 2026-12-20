/**
 * =========================================================================
 * Get INVOLVED! M.5 — Progressive E-Certificate High-DPI Canvas Engine
 * Rules: Unicode Grapheme Cluster, Aspect-Ratio-Safe TWP nex Logo,
 *        document.fonts.ready, Real Issue Date, Per-Student Serial & Grade
 * =========================================================================
 */

const CertificateEngine = (function () {
  const logoImg = new Image();
  logoImg.src = `assets/twp-logo.png?v=${APP_VERSION.replace(/^v/, "")}`;

  function getProgressiveRevealedName(fullName, passedUnitsCount, totalUnits) {
    const student = AppController.getCurrentStudent();
    if (!fullName || !fullName.trim() || !student.isLoggedIn) {
      return { revealed: "", masked: "● ● ● ● ● ● ● ●", full: "", pct: 0, passedCount: 0, isComplete: false };
    }

    const cleanName = fullName.trim();
    const clusters = cleanName.match(/\P{M}\p{M}*/gu) || Array.from(cleanName);
    const total = clusters.length;
    const ratio = Math.min(Math.max(passedUnitsCount / totalUnits, 0), 1);
    const pct = Math.round(ratio * 100);

    if (ratio >= 1) {
      return { revealed: cleanName, masked: "", full: cleanName, pct: 100, passedCount: passedUnitsCount, isComplete: true };
    }
    if (ratio === 0) {
      return { revealed: "", masked: "● ".repeat(Math.min(total, 8)).trim(), full: cleanName, pct: 0, passedCount: 0, isComplete: false };
    }

    const revealCount = Math.max(1, Math.ceil(total * ratio));
    const revealedPart = clusters.slice(0, revealCount).join("");
    const remaining = Math.max(0, total - revealCount);
    const maskPart = "● ".repeat(Math.min(remaining, 8)).trim();
    return { revealed: revealedPart, masked: maskPart, full: cleanName, pct: pct, passedCount: passedUnitsCount, isComplete: false };
  }

  function getGradeLabel(avgPct, isComplete) {
    if (!isComplete) return "สถานะ: อยู่ระหว่างสะสมคะแนน (เกณฑ์ผ่าน ≥ 60% ครบ 4 บทเรียน)";
    if (avgPct >= 80) return `ผลการประเมิน: ระดับดีเยี่ยม (Grade A • คะแนนเฉลี่ย ${avgPct}%)`;
    if (avgPct >= 70) return `ผลการประเมิน: ระดับดีมาก (Grade B • คะแนนเฉลี่ย ${avgPct}%)`;
    return `ผลการประเมิน: ผ่านเกณฑ์มาตรฐาน (Grade C • คะแนนเฉลี่ย ${avgPct}%)`;
  }

  function drawLogoFitted(ctx, canvasW) {
    if (!logoImg.complete || logoImg.naturalWidth === 0) return;
    const maxH = 54;
    const maxW = 200;
    const ratio = logoImg.naturalWidth / logoImg.naturalHeight;
    let drawH = maxH;
    let drawW = Math.round(drawH * ratio);
    if (drawW > maxW) {
      drawW = maxW;
      drawH = Math.round(drawW / ratio);
    }
    ctx.drawImage(logoImg, (canvasW - drawW) / 2, 66, drawW, drawH);
  }

  async function drawCanvas() {
    const canvas = document.getElementById("certificateCanvas");
    if (!canvas) return;
    if (document.fonts && document.fonts.ready) {
      try { await document.fonts.ready; } catch (err) { console.warn("Font ready note:", err); }
    }

    const ctx = canvas.getContext("2d");
    const w = (canvas.width = 1200);
    const h = (canvas.height = 850);

    const student = AppController.getCurrentStudent();
    const isLogged = Boolean(student && student.isLoggedIn && student.email);
    const passedCount = isLogged ? ExerciseEngine.getPassedUnitsCount() : 0;
    const avgPct = isLogged ? ExerciseEngine.getOverallAveragePct() : 0;
    const revealInfo = getProgressiveRevealedName(isLogged ? student.name : "", passedCount, APP_CONFIG.unitsMeta.length);

    // 1. Background Gradient
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, "#FFFFFF");
    bgGrad.addColorStop(0.55, "#FDFDFD");
    bgGrad.addColorStop(1, "#F5F5F7");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Classic Apple + Gold Noble Double Frame
    ctx.lineWidth = 10;
    ctx.strokeStyle = "#1D1D1F";
    ctx.strokeRect(26, 26, w - 52, h - 52);

    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#D4A017";
    ctx.strokeRect(40, 40, w - 80, h - 80);

    ctx.lineWidth = 1;
    ctx.strokeStyle = "#0071E3";
    ctx.strokeRect(48, 48, w - 96, h - 96);

    [[52, 52], [w - 52, 52], [52, h - 52], [w - 52, h - 52]].forEach(([cx, cy]) => {
      ctx.fillStyle = "#D4A017";
      ctx.beginPath();
      ctx.arc(cx, cy, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#D1D1D6";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 11, 0, Math.PI * 2);
      ctx.stroke();
    });

    // 3. Official TWP nex Logo (Preserving Native Aspect Ratio)
    if (logoImg.complete && logoImg.naturalWidth > 0) {
      drawLogoFitted(ctx, w);
    } else {
      logoImg.onload = () => drawCanvas();
    }

    // 4. Organization & Award Headings (Single-family Sarabun for zero floating vowels)
    ctx.textAlign = "center";
    ctx.fillStyle = "#1D1D1F";
    ctx.font = "700 24px Sarabun, sans-serif";
    ctx.fillText("บริษัท สำนักพิมพ์ ไทยวัฒนาพานิช จำกัด (TWP nex)", w / 2, 162);

    ctx.fillStyle = "#6E6E73";
    ctx.font = "600 13px Sarabun, sans-serif";
    ctx.fillText("THAI WATANA PANICH PUBLISHING CO., LTD.  •  EXCELLENCE IN DIGITAL EDUCATION", w / 2, 188);

    ctx.fillStyle = "#0071E3";
    ctx.font = "700 34px Sarabun, sans-serif";
    ctx.fillText("เกียรติบัตรนี้มอบให้เพื่อแสดงว่า", w / 2, 248);

    ctx.fillStyle = "#6E6E73";
    ctx.font = "600 14px Sarabun, sans-serif";
    ctx.fillText("CERTIFICATE OF ACADEMIC ACHIEVEMENT", w / 2, 276);

    // Decorative Divider
    ctx.strokeStyle = "#E5E5EA";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(350, 294);
    ctx.lineTo(570, 294);
    ctx.moveTo(630, 294);
    ctx.lineTo(w - 350, 294);
    ctx.stroke();

    ctx.fillStyle = "#D4A017";
    ctx.beginPath();
    ctx.moveTo(600, 286);
    ctx.lineTo(608, 294);
    ctx.lineTo(600, 302);
    ctx.lineTo(592, 294);
    ctx.closePath();
    ctx.fill();

    // 5. Progressive Student Name Reveal (Grapheme-Cluster Protected)
    if (!isLogged) {
      ctx.fillStyle = "#9CA3AF";
      ctx.font = "600 32px Sarabun, sans-serif";
      ctx.fillText("● ● ● ● ● ● ● ●", w / 2, 372);
      ctx.fillStyle = "#DC2626";
      ctx.font = "600 16px Sarabun, sans-serif";
      ctx.fillText("🔒 กรุณาเข้าสู่ระบบเพื่อสะสมความก้าวหน้าและปลดล็อกชื่อบนเกียรติบัตร (0%)", w / 2, 412);
    } else if (revealInfo.isComplete) {
      ctx.fillStyle = "#1D1D1F";
      ctx.font = "700 46px Sarabun, sans-serif";
      ctx.fillText(revealInfo.full, w / 2, 372);
    } else {
      ctx.font = "700 42px Sarabun, sans-serif";
      const revText = revealInfo.revealed;
      const maskText = revealInfo.masked ? " " + revealInfo.masked : "";
      const revW = ctx.measureText(revText).width;
      ctx.font = "600 30px Sarabun, sans-serif";
      const maskW = ctx.measureText(maskText).width;
      const startX = (w - (revW + maskW)) / 2;

      ctx.textAlign = "left";
      ctx.fillStyle = "#1D1D1F";
      ctx.font = "700 42px Sarabun, sans-serif";
      ctx.fillText(revText, startX, 372);

      ctx.fillStyle = "#0071E3";
      ctx.font = "600 30px Sarabun, sans-serif";
      ctx.fillText(maskText, startX + revW, 370);
      ctx.textAlign = "center";

      ctx.fillStyle = "#B45309";
      ctx.font = "600 16px Sarabun, sans-serif";
      ctx.fillText(`🔒 ปลดล็อกแล้ว ${revealInfo.pct}% (ผ่านเกณฑ์ ${revealInfo.passedCount}/4 บท) • ผ่านครบ 4 บทเรียนเพื่อรับเกียรติบัตรสมบูรณ์`, w / 2, 412);
    }

    // 6. School & Course Description
    ctx.fillStyle = "#52525B";
    ctx.font = "500 20px Sarabun, sans-serif";
    const schoolLine = isLogged
      ? `${student.school} • ${student.room || "ม.5"}`
      : "ระดับชั้นมัธยมศึกษาปีที่ 5 (ยังไม่ได้เข้าสู่ระบบ)";
    ctx.fillText(schoolLine, w / 2, isLogged && revealInfo.isComplete ? 426 : 448);

    ctx.fillStyle = "#2C2C2E";
    ctx.font = "400 19px Sarabun, sans-serif";
    ctx.fillText("ได้ผ่านการทดสอบและประเมินทักษะภาษาอังกฤษออนไลน์ตามหลักสูตรสากล", w / 2, 498);

    ctx.font = "700 23px Sarabun, sans-serif";
    ctx.fillText("Get INVOLVED! ม.5 ภาคเรียนที่ 2 (Units 5 - 8)", w / 2, 534);

    ctx.font = "600 19px Sarabun, sans-serif";
    ctx.fillStyle = revealInfo.isComplete ? "#0071E3" : "#6E6E73";
    ctx.fillText(getGradeLabel(avgPct, revealInfo.isComplete), w / 2, 572);

    // 7. Footer Signature, Official Seal & Real Issue Date/Serial
    ctx.strokeStyle = "#E5E5EA";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(100, 678);
    ctx.lineTo(w - 100, 678);
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#1D1D1F";
    ctx.font = "700 17px Sarabun, sans-serif";
    ctx.fillText("ฝ่ายพัฒนานวัตกรรมการเรียนรู้ดิจิทัล", 100, 716);
    ctx.fillStyle = "#6E6E73";
    ctx.font = "400 15px Sarabun, sans-serif";
    ctx.fillText("บริษัท สำนักพิมพ์ ไทยวัฒนาพานิช จำกัด (TWP nex)", 100, 742);

    // Center Official Seal
    ctx.textAlign = "center";
    ctx.beginPath();
    ctx.arc(w / 2, 722, 32, 0, Math.PI * 2);
    ctx.strokeStyle = isLogged && revealInfo.isComplete ? "#D4A017" : "#D1D5DB";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = isLogged && revealInfo.isComplete ? "#B45309" : "#6B7280";
    ctx.font = "700 12px Sarabun, sans-serif";
    if (isLogged && revealInfo.isComplete) {
      ctx.fillText("VERIFIED", w / 2, 719);
      ctx.fillText("OFFICIAL", w / 2, 735);
    } else {
      ctx.fillText(isLogged ? "IN PROGRESS" : "LOCKED", w / 2, 727);
    }

    // Right Real Issue Date & Per-Student Serial
    const serial = isLogged && revealInfo.isComplete ? generateCertSerial(student.email) : "PENDING COMPLETION";
    ctx.textAlign = "right";
    ctx.fillStyle = "#1D1D1F";
    ctx.font = "700 16px Sarabun, sans-serif";
    ctx.fillText(`วันที่ออกเกียรติบัตร: ${formatThaiDate(new Date())}`, w - 100, 716);
    ctx.fillStyle = "#6E6E73";
    ctx.font = '500 13px "Source Code Pro", monospace';
    ctx.fillText(`Serial: ${serial}`, w - 100, 742);
  }

  function updateStatusGrid() {
    const grid = document.getElementById("cert-requirements-grid");
    if (!grid) return;
    grid.innerHTML = "";

    const status = ExerciseEngine.getStudentUnitStatus();
    APP_CONFIG.unitsMeta.forEach((u) => {
      const item = status[u.id];
      const card = document.createElement("div");
      const cls = item.passed
        ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-800"
        : item.done
          ? "bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800"
          : "app-soft";
      card.className = `p-4 rounded-2xl border text-center space-y-1 ${cls}`;
      card.innerHTML = `
        <div class="text-xs font-bold uppercase tracking-wider ${item.passed ? "text-emerald-700 dark:text-emerald-300" : "text-secondary-adaptive"}">
          ${escapeHtml(u.label)}
        </div>
        <div class="text-sm font-bold ${item.passed ? "text-emerald-800 dark:text-emerald-200" : item.done ? "text-amber-700 dark:text-amber-300" : "text-primary-adaptive"}">
          ${item.passed ? `✓ ผ่าน (${item.pct}%)` : item.done ? `ยังไม่ผ่าน (${item.pct}%)` : "ยังไม่สำเร็จ"}
        </div>
        <div class="text-xs font-mono-kpi text-tertiary-adaptive">
          ${item.done ? `คะแนน ${item.score}/${item.total}` : "เกณฑ์ผ่าน ≥ 60%"}
        </div>
      `;
      grid.appendChild(card);
    });
  }

  async function syncCertificateToCloud() {
    const student = AppController.getCurrentStudent();
    if (!student || !student.isLoggedIn || !student.email) return;
    if (ExerciseEngine.getPassedUnitsCount() < APP_CONFIG.unitsMeta.length) return;

    const avgPct = ExerciseEngine.getOverallAveragePct();
    const serial = generateCertSerial(student.email);
    await ApiClient.post("issueCertificate", {
      studentId: student.id,
      name: student.name,
      email: student.email,
      school: student.school,
      avgPct: avgPct,
      serial: serial
    }, { queueOnFail: true });
  }

  function downloadPNG() {
    const student = AppController.getCurrentStudent();
    if (!student || !student.isLoggedIn || !student.email) {
      showToast("กรุณาเข้าสู่ระบบก่อนดาวน์โหลดเกียรติบัตรครับ", "warning");
      AppController.toggleAuthModal();
      return;
    }

    const passedCount = ExerciseEngine.getPassedUnitsCount();
    if (passedCount < APP_CONFIG.unitsMeta.length) {
      const ok = confirm(`คุณผ่านเกณฑ์แล้ว ${passedCount}/4 บท (ปลดล็อก ${Math.round((passedCount / 4) * 100)}%)\nต้องการดาวน์โหลดภาพเกียรติบัตรในสถานะปัจจุบันหรือไม่?`);
      if (!ok) return;
    }

    const canvas = document.getElementById("certificateCanvas");
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `Certificate_M5_${student.name.replace(/\s+/g, "_")}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  return {
    drawCanvas,
    updateStatusGrid,
    syncCertificateToCloud,
    downloadPNG
  };
})();

window.CertificateEngine = CertificateEngine;
