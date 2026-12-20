/**
 * =========================================================================
 * Get INVOLVED! M.5 — CORS-Safe GAS API Gateway & Offline Sync Queue
 * Rules: [GAS-CORS], [GAS-ACCESS-ANYONE], [GAS-LATENCY], [OFFLINE-QUEUE-SYNC]
 * =========================================================================
 */

const ApiClient = (function () {
  function getGasUrl() {
    return localStorage.getItem(APP_CONFIG.storageKeys.gasUrl) || APP_CONFIG.defaultGasUrl;
  }

  function setGasUrl(url) {
    const clean = String(url || "").trim() || APP_CONFIG.defaultGasUrl;
    localStorage.setItem(APP_CONFIG.storageKeys.gasUrl, clean);
    return clean;
  }

  function getTeacherToken() {
    return sessionStorage.getItem(APP_CONFIG.storageKeys.teacherToken) || "";
  }

  function setTeacherToken(token) {
    if (token) {
      sessionStorage.setItem(APP_CONFIG.storageKeys.teacherToken, token);
    } else {
      sessionStorage.removeItem(APP_CONFIG.storageKeys.teacherToken);
    }
  }

  async function fetchWithTimeout(url, options) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), APP_CONFIG.requestTimeoutMs);
    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      const text = await response.text();

      // Detect Google Accounts HTML redirect ([GAS-ACCESS-ANYONE])
      if (text.trim().startsWith("<") && /accounts\.google\.com|ServiceLogin/i.test(text)) {
        return {
          ok: false,
          code: "ERR_GAS_ACCESS_DENIED",
          message: "Google Apps Script ยังไม่ได้ตั้งสิทธิ์ 'Anyone' (ถูก Redirect ไปหน้า Login)",
          data: null
        };
      }

      const json = safeJsonParse(text, null);
      if (!json) {
        return {
          ok: false,
          code: "ERR_INVALID_JSON",
          message: "เซิร์ฟเวอร์ตอบกลับข้อมูลผิดรูปแบบ (HTTP " + response.status + ")",
          data: null
        };
      }

      // Normalize legacy GAS v2.0 responses alongside v2.3.0 uniform envelope
      const normalizedOk = typeof json.ok === "boolean" ? json.ok : json.status === "success";
      return {
        ok: normalizedOk,
        code: json.code || (normalizedOk ? "OK" : "ERR_API"),
        message: json.message || "",
        data: json.data !== undefined ? json.data : json,
        meta: json.meta || { appVersion: json.version || "" }
      };
    } catch (err) {
      const isTimeout = err && err.name === "AbortError";
      return {
        ok: false,
        code: isTimeout ? "ERR_TIMEOUT" : "ERR_NETWORK",
        message: isTimeout ? "การเชื่อมต่อหมดเวลา (เกิน 25 วินาที)" : "ไม่สามารถเชื่อมต่อเครือข่ายได้ (Offline/Network)",
        data: null
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async function get(action, params) {
    const url = new URL(getGasUrl());
    url.searchParams.set("action", action);
    if (params) {
      Object.keys(params).forEach((k) => url.searchParams.set(k, params[k]));
    }
    return fetchWithTimeout(url.toString(), { method: "GET" });
  }

  async function post(action, payload, opts) {
    const options = opts || {};
    const requestId = options.requestId || makeRequestId(action.toUpperCase().slice(0, 6));
    const body = {
      action: action,
      entityId: APP_CONFIG.entityId,
      token: options.useTeacherToken ? getTeacherToken() : "",
      requestId: requestId,
      payload: payload || {}
    };

    const res = await fetchWithTimeout(getGasUrl(), {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(body)
    });

    // Save failed student writes to Offline Queue for auto-retry ([OFFLINE-QUEUE-SYNC])
    if (!res.ok && options.queueOnFail && (res.code === "ERR_NETWORK" || res.code === "ERR_TIMEOUT")) {
      enqueueOfflineItem({ action: action, payload: payload, requestId: requestId, queuedAt: new Date().toISOString() });
    }
    return res;
  }

  function getOfflineQueue() {
    return safeJsonParse(localStorage.getItem(APP_CONFIG.storageKeys.offlineQueue), []);
  }

  function saveOfflineQueue(list) {
    localStorage.setItem(APP_CONFIG.storageKeys.offlineQueue, JSON.stringify(list));
    updateOfflineBadgeUI();
  }

  function enqueueOfflineItem(item) {
    const list = getOfflineQueue();
    if (!list.some((x) => x.requestId === item.requestId)) {
      list.push(item);
      saveOfflineQueue(list);
    }
  }

  function updateOfflineBadgeUI() {
    const count = getOfflineQueue().length;
    const badge = document.getElementById("offline-queue-badge");
    const countEl = document.getElementById("offline-queue-count");
    if (!badge || !countEl) return;
    countEl.textContent = String(count);
    badge.classList.toggle("hidden", count === 0);
  }

  async function flushOfflineQueue() {
    if (!navigator.onLine) return { synced: 0, remaining: getOfflineQueue().length };
    const queue = getOfflineQueue();
    if (queue.length === 0) return { synced: 0, remaining: 0 };

    const remaining = [];
    let synced = 0;
    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      const res = await post(item.action, item.payload, { requestId: item.requestId, queueOnFail: false });
      if (res.ok) {
        synced++;
      } else {
        remaining.push(item);
      }
    }
    saveOfflineQueue(remaining);
    if (synced > 0) {
      showToast(`ซิงค์ข้อมูลที่ค้างส่งขึ้นคลาวด์สำเร็จ ${synced} รายการ`, "success");
    }
    return { synced: synced, remaining: remaining.length };
  }

  async function runStartupHealthCheck() {
    const pill = document.getElementById("health-status-pill");
    const cloudEl = document.getElementById("metric-cloud-status");

    let res = await get("pingHealth");
    // Backward compatibility with GAS v2.0 before teacher deploys v2.3.0
    let isLegacyGas = false;
    if (!res.ok && res.message === "Unknown action") {
      res = await get("ping");
      isLegacyGas = res.ok;
    }

    if (res.ok) {
      const remoteVer = (res.meta && res.meta.appVersion) || "";
      if (remoteVer && compareSemver(remoteVer, APP_CONFIG.appVersion) > 0) {
        const banner = document.getElementById("version-refresh-banner");
        const verText = document.getElementById("remote-version-label");
        if (verText) verText.textContent = remoteVer;
        if (banner) banner.classList.remove("hidden");
      }

      const needsSetup = res.data && res.data.sheetReady === false;
      if (pill) {
        pill.className = needsSetup
          ? "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200"
          : "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200";
        pill.innerHTML = needsSetup
          ? `<span class="w-2 h-2 rounded-full bg-amber-500"></span><span>Cloud Online (รอติดตั้งชีต)</span>`
          : `<span class="w-2 h-2 rounded-full bg-emerald-500"></span><span>🟢 พร้อมทำงาน${isLegacyGas ? " (GAS v2.0)" : ""}</span>`;
      }
      if (cloudEl) {
        cloudEl.innerHTML = needsSetup
          ? `<span class="w-2 h-2 rounded-full bg-amber-500"></span><span class="text-amber-600">รอ Setup ชีตใน GAS</span>`
          : `<span class="w-2 h-2 rounded-full bg-emerald-500"></span><span class="text-emerald-600">Online (${escapeHtml(remoteVer || "GAS")})</span>`;
      }
    } else {
      if (pill) {
        pill.className = "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-200";
        pill.innerHTML = `<span class="w-2 h-2 rounded-full bg-rose-500"></span><span>ออฟไลน์ (${escapeHtml(res.code)})</span>`;
      }
      if (cloudEl) {
        cloudEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-rose-500"></span><span class="text-rose-600">Offline (${escapeHtml(res.code)})</span>`;
      }
    }

    updateOfflineBadgeUI();
    return res;
  }

  window.addEventListener("online", () => {
    flushOfflineQueue();
    runStartupHealthCheck();
  });

  return {
    getGasUrl,
    setGasUrl,
    getTeacherToken,
    setTeacherToken,
    get,
    post,
    getOfflineQueue,
    updateOfflineBadgeUI,
    flushOfflineQueue,
    runStartupHealthCheck
  };
})();

window.ApiClient = ApiClient;
