// =========================================================================
// 🌐 KONFIGURASI DINAMIS LINK GAS + GUARD SIKLUS TUTUP BUKU TGL 26
// =========================================================================
const DEFAULT_GAS_URL = "https://script.google.com/macros/s/AKfycbzgfgJTg5maF0gLBcmFhLwqQS9dAzqXmFthEcp_GW3WtrOKuOfqP_INVLxlm0-68Yv8fA/exec";
const FIREBASE_CONFIG_URL = "https://gudang-nuhsantara-auth-default-rtdb.asia-southeast1.firebasedatabase.app/gudang_nuhsantara/config/gas_url.json";

const GAS_STORAGE_KEYS = {
  URL: "GUDANG_GAS_URL",
  CYCLE_PERIOD: "GUDANG_GAS_CYCLE_PERIOD",
  PREV_URL: "GUDANG_GAS_PREV_URL",
  LOCKED_FOR_CYCLE: "GUDANG_GAS_LOCKED_FOR_CYCLE"
};

const GAS_DATE_UNLOCKED_KEY = "GUDANG_GAS_UNLOCKED_DATE_KEY";

function getTodayDateKey(dateObj = new Date()) {
  return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, "0")}-${String(dateObj.getDate()).padStart(2, "0")}`;
}

function isMonthlyCutoffDay26(dateObj = new Date()) {
  return dateObj.getDate() === 26;
}

function needsDay26GasLock(dateObj = new Date()) {
  if (!isMonthlyCutoffDay26(dateObj)) return false;
  return localStorage.getItem(GAS_DATE_UNLOCKED_KEY) !== getTodayDateKey(dateObj);
}

function setGasCancelButtonLocked(locked) {
  const cancelBtn = document.getElementById("btn-cancel-gas-modal");
  if (!cancelBtn) return;
  cancelBtn.disabled = locked;
  cancelBtn.style.opacity = locked ? "0.35" : "1";
  cancelBtn.style.cursor = locked ? "not-allowed" : "pointer";
  cancelBtn.title = locked ? "Wajib simpan link GAS baru di tanggal 26" : "";
}

function enforceDay26GasModalOnEntry() {
  if (!needsDay26GasLock()) {
    setGasCancelButtonLocked(false);
    return false;
  }

  const todayKey = getTodayDateKey();
  localStorage.setItem(GAS_STORAGE_KEYS.LOCKED_FOR_CYCLE, "false");
  const msg = `[ROOT@NOVAN // CYCLE_LOCK_${todayKey}] Tanggal 26 terdeteksi. Masukin link GAS bulan baru dulu ya sebelum proses data, biar resi nggak nyasar ke buku lama.`;

  bukaModalGas(msg);
  setGasCancelButtonLocked(true);
  return true;
}
window.enforceDay26GasModalOnEntry = enforceDay26GasModalOnEntry;

function getGasCyclePeriod(dateObj = new Date()) {
  const year = dateObj.getFullYear();
  const month = dateObj.getMonth();
  const day = dateObj.getDate();

  const target = (day >= 26)
    ? new Date(year, month + 1, 1)
    : new Date(year, month, 1);

  return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, "0")}`;
}

function isValidGasUrl(url) {
  return typeof url === "string" && /^https:\/\/script\.google\.com\/macros\/s\/[^/\s]+\/exec(?:\?.*)?$/.test(url.trim());
}

function getGasUrl() {
  const saved = localStorage.getItem(GAS_STORAGE_KEYS.URL);
  return (saved && saved.trim() !== "") ? saved.trim() : DEFAULT_GAS_URL;
}

function ensureGasCycleBaseline() {
  const currentPeriod = getGasCyclePeriod();
  const currentUrl = getGasUrl();
  const savedPeriod = localStorage.getItem(GAS_STORAGE_KEYS.CYCLE_PERIOD);
  const savedPrevUrl = localStorage.getItem(GAS_STORAGE_KEYS.PREV_URL);

  if (!savedPeriod) {
    localStorage.setItem(GAS_STORAGE_KEYS.CYCLE_PERIOD, currentPeriod);
    localStorage.setItem(GAS_STORAGE_KEYS.PREV_URL, currentUrl);
    localStorage.setItem(GAS_STORAGE_KEYS.LOCKED_FOR_CYCLE, needsDay26GasLock() ? "false" : "true");
    return;
  }

  if (savedPeriod !== currentPeriod) {
    const prevCandidate = (savedPrevUrl && savedPrevUrl.trim() !== "") ? savedPrevUrl.trim() : currentUrl;
    localStorage.setItem(GAS_STORAGE_KEYS.PREV_URL, prevCandidate);
    localStorage.setItem(GAS_STORAGE_KEYS.CYCLE_PERIOD, currentPeriod);
    localStorage.setItem(GAS_STORAGE_KEYS.LOCKED_FOR_CYCLE, "false");
  }
}

function checkGasCycleGuard() {
  ensureGasCycleBaseline();

  const period = getGasCyclePeriod();
  const activeUrl = getGasUrl();
  const prevUrl = (localStorage.getItem(GAS_STORAGE_KEYS.PREV_URL) || "").trim();
  const lockedForCycle = localStorage.getItem(GAS_STORAGE_KEYS.LOCKED_FOR_CYCLE) === "true";

  const isSameAsPrev = Boolean(prevUrl && activeUrl === prevUrl);
  const needsRotation = !isValidGasUrl(activeUrl) || needsDay26GasLock() || (!lockedForCycle && isSameAsPrev);

  return {
    allowed: !needsRotation,
    period,
    activeUrl,
    prevUrl,
    reason: !isValidGasUrl(activeUrl)
      ? "EMPTY_OR_INVALID_URL"
      : (needsDay26GasLock() || isSameAsPrev ? "STALE_PREVIOUS_CYCLE_URL" : "OK")
  };
}

function scrollLogToBottom(logDiv) {
  if (!logDiv) return;
  requestAnimationFrame(() => {
    logDiv.scrollTop = logDiv.scrollHeight;
  });
}

function triggerGasCycleBlock(guardStatus, contextLabel = "EXECUTE") {
  const msg = `[ROOT@NOVAN // CYCLE_LOCK] Siklus tutup buku tgl 26 (${guardStatus.period}) terdeteksi. Endpoint GAS bulan lalu masih nyangkut — masukin link GAS bulan baru dulu ya, biar resi nggak nyasar ke buku lama.`;

  const logDiv = document.getElementById("log");
  const logTextSpan = document.getElementById("logText");
  if (logDiv) logDiv.style.display = "block";
  if (logTextSpan) {
    logTextSpan.innerHTML += formatTermuxLogLine(
      `<span style="color:#f43f5e;font-weight:700;">[CYCLE_LOCK // ${escapeHtml(contextLabel)}]</span> ${escapeHtml(msg)}`,
      "~/gas-guard"
    );
  }
  scrollLogToBottom(logDiv);

  showCustomToastNotification(
    `CYCLE_LOCK ${guardStatus.period}: Ganti link GAS bulan baru dulu ya!`,
    "#f43f5e"
  );

  bukaModalGas(msg);
  if (needsDay26GasLock()) setGasCancelButtonLocked(true);
}

Object.defineProperty(window, "WEB_APP_URL", {
  get: function() { return getGasUrl(); },
  configurable: true
});

async function syncGasUrlFromCloud() {
  ensureGasCycleBaseline();
  try {
    const res = await fetch(`${FIREBASE_CONFIG_URL}?t=${Date.now()}`);
    const cloudUrl = await res.json();
    if (cloudUrl && typeof cloudUrl === "string" && isValidGasUrl(cloudUrl.trim())) {
      const normalized = cloudUrl.trim();
      const localUrl = localStorage.getItem(GAS_STORAGE_KEYS.URL);
      const lockedForCycle = localStorage.getItem(GAS_STORAGE_KEYS.LOCKED_FOR_CYCLE) === "true";

      if (!localUrl) {
        localStorage.setItem(GAS_STORAGE_KEYS.URL, normalized);
        localStorage.setItem(GAS_STORAGE_KEYS.PREV_URL, normalized);
        localStorage.setItem(GAS_STORAGE_KEYS.LOCKED_FOR_CYCLE, needsDay26GasLock() ? "false" : "true");
      } else if (localUrl !== normalized && lockedForCycle && !needsDay26GasLock()) {
        localStorage.setItem(GAS_STORAGE_KEYS.PREV_URL, localUrl);
        localStorage.setItem(GAS_STORAGE_KEYS.URL, normalized);
      }
    }
  } catch (e) {
    console.warn("Gagal sinkronisasi link GAS dari cloud, menggunakan cache lokal.", e);
  }
  if (typeof renderGasCycleMetaUI === "function") renderGasCycleMetaUI();
}
document.addEventListener("DOMContentLoaded", syncGasUrlFromCloud);

let currentDownloadUrl = "";
const SCRIPT_URL_REKAPAN = "https://script.google.com/macros/s/AKfycbzLud58sY-o4azbshEww7-JSXCLoZ2sbmALaS2z6aRhmT-Q_vvXCzlDn4NqzBCedZpS/exec";

// ==========================================
// 🎨 SCRIPT PENGATUR TEMA DARK / LIGHT / STITCH / GLASS
// ==========================================
const THEME_ORDER = ["dark", "light", "stitch", "glass"];

function setTheme(theme) {
  const validTheme = THEME_ORDER.includes(theme) ? theme : "dark";
  document.documentElement.setAttribute("data-theme", validTheme);
  localStorage.setItem("gudang_theme", validTheme);
  updateThemeButtonUI(validTheme);
}

function cycleTheme() {
  const currentTheme = document.documentElement.getAttribute("data-theme") || "dark";
  const currentIndex = THEME_ORDER.indexOf(currentTheme);
  setTheme(THEME_ORDER[(currentIndex + 1) % THEME_ORDER.length]);
}

function toggleDarkLightMode() { cycleTheme(); }

function updateThemeButtonUI(theme) {
  const thumbEl = document.getElementById("themeSwitchThumb");
  const labelEl = document.getElementById("themeNameLabel");
  if (theme === "light") {
    if (labelEl) labelEl.textContent = "Light";
    if (thumbEl) { thumbEl.style.transform = "translateX(22px)"; thumbEl.style.background = "#f59e0b"; thumbEl.innerHTML = '<i class="fa-solid fa-sun" style="font-size: 11px; color: #070b14;"></i>'; }
  } else if (theme === "stitch") {
    if (labelEl) labelEl.textContent = "Stitch";
    if (thumbEl) { thumbEl.style.transform = "translateX(44px)"; thumbEl.style.background = "#fb7185"; thumbEl.innerHTML = '<i class="fa-solid fa-paw" style="font-size: 11px; color: #ffffff;"></i>'; }
  } else if (theme === "glass") {
    if (labelEl) labelEl.textContent = "Glass";
    if (thumbEl) { thumbEl.style.transform = "translateX(66px)"; thumbEl.style.background = "linear-gradient(135deg, #38bdf8, #a855f7)"; thumbEl.innerHTML = '<i class="fa-solid fa-gem" style="font-size: 10.5px; color: #ffffff;"></i>'; }
  } else {
    if (labelEl) labelEl.textContent = "Dark";
    if (thumbEl) { thumbEl.style.transform = "translateX(0px)"; thumbEl.style.background = "#38bdf8"; thumbEl.innerHTML = '<i class="fa-solid fa-moon" style="font-size: 11px; color: #070b14;"></i>'; }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  setTheme(localStorage.getItem("gudang_theme") || "dark");
});

// ==========================================
// 🖱️ DRAG & DROP MASKOT STITCH
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
  const mascot = document.getElementById("stitchMascotFloat");
  if (!mascot || mascot.dataset.dragBound === "1") return;
  mascot.dataset.dragBound = "1";

  const STORAGE_POS_KEY = "gudang_stitch_pos";
  let isPointerDown = false, hasMoved = false, startX = 0, startY = 0, originLeft = 0, originTop = 0;

  function clampPosition(left, top) {
    const rect = mascot.getBoundingClientRect();
    const width = rect.width || 86, height = rect.height || 86, margin = 8;
    return {
      left: Math.min(Math.max(margin, left), Math.max(margin, window.innerWidth - width - margin)),
      top: Math.min(Math.max(margin, top), Math.max(margin, window.innerHeight - height - margin))
    };
  }

  try {
    const raw = localStorage.getItem(STORAGE_POS_KEY);
    if (raw) {
      const pos = JSON.parse(raw);
      if (typeof pos.left === "number" && typeof pos.top === "number") {
        const clamped = clampPosition(pos.left, pos.top);
        mascot.style.left = `${clamped.left}px`;
        mascot.style.top = `${clamped.top}px`;
        mascot.style.right = "auto";
        mascot.style.bottom = "auto";
      }
    }
  } catch (e) {}

  mascot.addEventListener("pointerdown", (e) => {
    if (document.documentElement.getAttribute("data-theme") !== "stitch") return;
    if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return;
    isPointerDown = true; hasMoved = false; startX = e.clientX; startY = e.clientY;
    const rect = mascot.getBoundingClientRect();
    originLeft = rect.left; originTop = rect.top;
    mascot.style.left = `${originLeft}px`; mascot.style.top = `${originTop}px`; mascot.style.right = "auto"; mascot.style.bottom = "auto";
    mascot.classList.add("is-dragging");
    try { mascot.setPointerCapture(e.pointerId); } catch (err) {}
  });

  mascot.addEventListener("pointermove", (e) => {
    if (!isPointerDown) return;
    const dx = e.clientX - startX, dy = e.clientY - startY;
    if (Math.hypot(dx, dy) > 6) hasMoved = true;
    if (hasMoved) {
      const clamped = clampPosition(originLeft + dx, originTop + dy);
      mascot.style.left = `${clamped.left}px`; mascot.style.top = `${clamped.top}px`;
    }
  });

  function finishDrag(e) {
    if (!isPointerDown) return;
    isPointerDown = false; mascot.classList.remove("is-dragging");
    try { if (e && e.pointerId !== undefined && mascot.hasPointerCapture(e.pointerId)) mascot.releasePointerCapture(e.pointerId); } catch (err) {}
    if (hasMoved) {
      const rect = mascot.getBoundingClientRect();
      const clamped = clampPosition(rect.left, rect.top);
      mascot.style.left = `${clamped.left}px`; mascot.style.top = `${clamped.top}px`;
      localStorage.setItem(STORAGE_POS_KEY, JSON.stringify(clamped));
    } else if (typeof showNxToast === "function") {
      showNxToast("Ohana means family! 💙 Experiment 626 siap bantu gudang!", "🐾");
    }
  }

  mascot.addEventListener("pointerup", finishDrag);
  mascot.addEventListener("pointercancel", finishDrag);
  window.addEventListener("resize", () => {
    if (!mascot.style.left || !mascot.style.top) return;
    const currentLeft = parseFloat(mascot.style.left), currentTop = parseFloat(mascot.style.top);
    if (!Number.isNaN(currentLeft) && !Number.isNaN(currentTop)) {
      const clamped = clampPosition(currentLeft, currentTop);
      mascot.style.left = `${clamped.left}px`; mascot.style.top = `${clamped.top}px`;
    }
  });
});

// ==========================================
// 🛡️ DATABASE & VERIFIKASI OPERATOR SHIFT
// ==========================================
const operatorsProfile = {
  "DWI": { id: "GDN-003", name: "DWI", photo: "" },
  "ERIKA": { id: "GDN-004", name: "ERIKA", photo: "" }
};

function setOperatorProfile(namaOperator) {
  const elName = document.getElementById("operatorName");
  const elId = document.getElementById("operatorId");
  const elAvatarBox = document.getElementById("operatorAvatarBox");
  const settingBtn = document.getElementById("settingBtn");

  if (!namaOperator) {
    if (elName) elName.innerText = "---";
    if (elId) elId.innerText = "ID: ---";
    if (elAvatarBox) { elAvatarBox.innerHTML = '<i class="fa-solid fa-lock"></i>'; elAvatarBox.style.background = "rgba(239, 68, 68, 0.2)"; elAvatarBox.style.color = "#ef4444"; }
    if (settingBtn) { settingBtn.disabled = true; settingBtn.style.opacity = "0.5"; settingBtn.style.cursor = "not-allowed"; }
    return;
  }

  if (settingBtn) { settingBtn.disabled = false; settingBtn.style.opacity = "1"; settingBtn.style.cursor = "pointer"; }
  const cleanName = namaOperator.toUpperCase();
  const profile = operatorsProfile[cleanName] || { id: "GDN-999", name: namaOperator, photo: "" };
  if (elName) elName.innerText = profile.name;
  if (elId) elId.innerText = `ID: ${profile.id}`;
  if (elAvatarBox) {
    elAvatarBox.style.color = "";
    if (profile.photo && profile.photo.trim() !== "") {
      elAvatarBox.innerHTML = `<img src="${profile.photo}" alt="${profile.name}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 3px;">`;
      elAvatarBox.style.background = "transparent";
    } else {
      elAvatarBox.innerHTML = profile.name.slice(0, 2).toUpperCase();
      elAvatarBox.style.background = "rgba(56, 189, 248, 0.3)";
    }
  }
}

function syncOperatorLoginModalState() {
  const modal = document.getElementById("loginModal");
  const stage = document.documentElement.getAttribute("data-stage");
  if (stage && stage !== "main") {
    if (modal) modal.style.display = "none";
    return;
  }

  const savedSession = localStorage.getItem("gudang_active_operator");
  if (savedSession) {
    try {
      let operatorName = "", loginTime = 0;
      if (savedSession.startsWith("{")) {
        const session = JSON.parse(savedSession);
        operatorName = session.name ? session.name.toUpperCase() : "";
        loginTime = session.loginTime || 0;
      } else {
        operatorName = savedSession.toUpperCase();
        loginTime = Date.now();
      }
      if ((Date.now() - loginTime) < 7 * 24 * 60 * 60 * 1000 && operatorsProfile[operatorName]) {
        setOperatorProfile(operatorName);
        if (modal) modal.style.display = "none";
        return;
      }
      localStorage.removeItem("gudang_active_operator");
    } catch (e) {
      localStorage.removeItem("gudang_active_operator");
    }
  }
  if (modal) {
    modal.style.opacity = "1";
    modal.style.display = "flex";
  }
  setOperatorProfile();
}
window.syncOperatorLoginModalState = syncOperatorLoginModalState;

function verifyOperatorLogin() {
  const inputEl = document.getElementById("inputOperatorKey");
  if (!inputEl) return;
  const inputVal = inputEl.value.trim().toUpperCase();
  const errorMsg = document.getElementById("loginErrorMsg");
  const alertBox = document.getElementById("loginAlertBox");
  const modal = document.getElementById("loginModal");
  const activeShiftOperator = (typeof window.getActiveOperator === "function" ? window.getActiveOperator() : "DWI") || "DWI";
  const activeProfile = operatorsProfile[activeShiftOperator];

  if ((inputVal === activeShiftOperator) || (activeProfile && inputVal === activeProfile.id)) {
    localStorage.setItem("gudang_active_operator", JSON.stringify({ name: activeShiftOperator, loginTime: Date.now() }));
    if (errorMsg) errorMsg.style.display = "none";
    if (alertBox) { alertBox.innerHTML = `<i class="fa-solid fa-circle-check"></i> <span id="alertSuccessText">Verifikasi Berhasil! Selamat Bertugas, ${activeShiftOperator}!</span>`; alertBox.style.top = "0px"; }
    setOperatorProfile(activeShiftOperator);
    setTimeout(() => {
      if (modal) {
        modal.style.opacity = "0";
        setTimeout(() => {
          modal.style.display = "none";
          const welcomeAudio = new Audio(`https://raw.githubusercontent.com/Nov-dev02/Gudang-Web-App/main/audio/${activeShiftOperator}.mp3?v=99`);
          welcomeAudio.volume = 0.9;
          welcomeAudio.play().catch(err => console.log("Audio play blocked/error:", err));
        }, 300);
      }
    }, 1000);
  } else if (errorMsg) {
    errorMsg.innerHTML = `<i class="fa-solid fa-circle-xmark" style="margin-right: 4px;"></i> Access Denied! Harap masukkan operator yang valid`;
    errorMsg.style.display = "block";
  }
}

function updateRowCounter() {
  const textarea = document.getElementById("shopeeData");
  const rowCounter = document.getElementById("rowCounter");
  if (!textarea || !rowCounter) return;
  const lines = textarea.value.split("\n").filter(line => line.trim() !== "");
  if (lines.length === 0) { rowCounter.innerHTML = `<i class="fa-solid fa-chart-bar" style="margin-right: 5px; color: #38bdf8;"></i> 0 baris data`; return; }

  let shopeeCount = 0, tiktokCount = 0;
  lines.forEach(rawLine => {
    const line = rawLine.trim(), upperLine = line.toUpperCase();
    if (/^\d{6}[A-Z0-9]{8}$/i.test(line)) shopeeCount++;
    else if (upperLine.startsWith("JY") || upperLine.startsWith("TG") || upperLine.startsWith("GTL") || upperLine.includes("TIKTOK")) tiktokCount++;
  });

  rowCounter.innerHTML = (shopeeCount > 0 || tiktokCount > 0)
    ? `<i class="fa-solid fa-chart-bar" style="margin-right: 5px; color: #38bdf8;"></i> ${lines.length.toLocaleString()} baris <span style="font-size: 11.5px; opacity: 0.85; margin-left: 4px; font-weight: normal;">(Shopee: ${shopeeCount} | TikTok: ${tiktokCount})</span>`
    : `<i class="fa-solid fa-chart-bar" style="margin-right: 5px; color: #38bdf8;"></i> ${lines.length.toLocaleString()} baris data`;
}

function initAppListeners() {
  const textarea = document.getElementById("shopeeData");
  if (textarea) {
    textarea.addEventListener("input", updateRowCounter);
    textarea.addEventListener("keyup", updateRowCounter);
    textarea.addEventListener("paste", () => setTimeout(updateRowCounter, 100));
  }
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initAppListeners);
else initAppListeners();

function renderDotsLoaderHtml(labelText, color = "#34d399") {
  return `<span class="loading-fade-text">${labelText}</span><span class="bouncing-dots" style="color:${color};"><span></span><span></span><span></span></span>`;
}

function formatTermuxLogLine(messageHtml, pathLabel = "~/proses-data") {
  const timeStr = new Date().toLocaleTimeString("id-ID", { hour12: false });
  return `
    <div class="termux-log-block">
      <div class="termux-log-header">
        <span class="termux-log-ps1">[<span class="tx-user">ROOT</span><span class="tx-at">@</span><span class="tx-host">NOVAN</span>]-[<span class="tx-path">${pathLabel}</span>]</span>
        <span class="termux-log-time">[${timeStr}]</span>
      </div>
      <div class="termux-log-body" style="color: #4ade80;">
        <span class="termux-log-chev">&gt;&gt;&gt;</span>
        <span style="color: #4ade80; text-shadow: 0 0 8px rgba(74, 222, 128, 0.25);">${messageHtml}</span>
      </div>
    </div>
  `;
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderDualSuccessTerminal(res, messageLines) {
  const summaryHtml = (messageLines || [])
    .filter(line => line.trim() !== "")
    .map(line => `<li>${escapeHtml(line)}</li>`)
    .join("");

  const stats = res.skuStats || {};
  const fastList = Array.isArray(stats.fastMoving) ? stats.fastMoving : [];
  const slowList = Array.isArray(stats.slowMoving) ? stats.slowMoving : [];

  const fastHtml = fastList.length
    ? fastList.map(item => `<li><span class="termux-sku-tag-fast">${escapeHtml(item.sku)}</span> — ${Number(item.count || 0)}x <span style="color:#94a3b8;">(${escapeHtml(item.pic || "-")})</span></li>`).join("")
    : '<li style="color:#64748b;">Belum ada data SKU</li>';

  const slowHtml = slowList.length
    ? slowList.map(item => `<li><span class="termux-sku-tag-slow">${escapeHtml(item.sku)}</span> — ${Number(item.count || 0)}x <span style="color:#94a3b8;">(${escapeHtml(item.pic || "-")})</span></li>`).join("")
    : '<li style="color:#64748b;">Belum ada data SKU</li>';

  const timeStr = new Date().toLocaleTimeString("id-ID", { hour12: false });

  return `
    <div class="termux-dual-grid">
      <div class="termux-panel">
        <div class="termux-panel-head">
          <span>[TX_SUMMARY]</span>
          <span style="color:#4ade80;">${timeStr}</span>
        </div>
        <ul class="termux-panel-list">
          ${summaryHtml || "<li>Proses selesai.</li>"}
        </ul>
      </div>
      <div class="termux-panel">
        <div class="termux-panel-head">
          <span>[SKU_VELOCITY // FREQ]</span>
          <span style="color:#fbbf24;">${Number(stats.totalUniqueSku || 0)} SKU</span>
        </div>
        <div style="font-size:11.5px;font-weight:700;color:#4ade80;margin-bottom:2px;">▲ FAST MOVING</div>
        <ul class="termux-panel-list" style="margin-bottom:7px;">${fastHtml}</ul>
        <div style="font-size:11.5px;font-weight:700;color:#fbbf24;margin-bottom:2px;">▼ SLOW MOVING</div>
        <ul class="termux-panel-list">${slowHtml}</ul>
      </div>
    </div>
  `;
}

function countChannelsInRaw(rawText) {
  let spx = 0, tts = 0;
  String(rawText || "").split("\n").forEach(rawLine => {
    const line = rawLine.trim();
    if (!line) return;
    const upper = line.toUpperCase();
    if (/^\d{6}[A-Z0-9]{8}$/i.test(line)) spx++;
    else if (upper.startsWith("JY") || upper.startsWith("TG") || upper.startsWith("GTL") || upper.includes("TIKTOK")) tts++;
  });
  return { spx, tts };
}

async function processData() {
  const guardStatus = checkGasCycleGuard();
  if (!guardStatus.allowed) {
    triggerGasCycleBlock(guardStatus, "EXECUTE");
    return;
  }

  const textarea = document.getElementById("shopeeData");
  const rowCounter = document.getElementById("rowCounter");
  if (!textarea) return;
  const shopeeData = textarea.value.trim();

  const btn = document.getElementById("submitBtn");
  const btnSpinner = document.getElementById("btnSpinner");
  const btnText = document.getElementById("btnText");
  const logDiv = document.getElementById("log");
  const logTextSpan = document.getElementById("logText");

  if (!shopeeData) {
    if (typeof showNxCustomAlert === "function") showNxCustomAlert("Silakan paste data Shopee & TikTok terlebih dahulu ya!", false);
    else showCustomAlert("Silakan paste data Shopee & TikTok terlebih dahulu ya!", "");
    return;
  }

  const channelCounts = countChannelsInRaw(shopeeData);

  if (btn) btn.disabled = true;
  if (btnSpinner) btnSpinner.style.setProperty("display", "none", "important");
  if (btnText) {
    btnText.style.setProperty("display", "inline-flex", "important");
    btnText.innerHTML = renderDotsLoaderHtml("Memproses", "#34d399");
  }

  if (logDiv) logDiv.style.display = "block";
  if (logTextSpan) logTextSpan.innerHTML = formatTermuxLogLine('<i class="fa-solid fa-network-wired" style="color: #4ade80; margin-right: 6px;"></i>Menghubungkan ke Cloud Database Google Drive...');
  scrollLogToBottom(logDiv);

  await new Promise(resolve => setTimeout(resolve, 600));
  if (logTextSpan) logTextSpan.innerHTML += formatTermuxLogLine('<i class="fa-solid fa-magnifying-glass" style="color: #38bdf8; margin-right: 6px;"></i>Memvalidasi format data Shopee & TikTok Shop...');
  scrollLogToBottom(logDiv);

  try {
    await new Promise(resolve => setTimeout(resolve, 700));
    if (logTextSpan) logTextSpan.innerHTML += formatTermuxLogLine('<i class="fa-solid fa-bolt" style="color: #fbbf24; margin-right: 6px;"></i>Mengirim payload ke database... (Mohon tunggu sebentar)');
    scrollLogToBottom(logDiv);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 120000);

    const response = await fetch(WEB_APP_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ shopeeData: shopeeData, cyclePeriod: guardStatus.period }),
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (!response.ok) throw new Error(`Server merespons dengan status error HTTP: ${response.status}`);
    const result = await response.text();
    const res = JSON.parse(result);

    if (res.success === true && res.status === "success") {
      if (typeof hideHackerPopupAfter === "function") hideHackerPopupAfter(2500);

      await new Promise(resolve => setTimeout(resolve, 400));
      if (logTextSpan) logTextSpan.innerHTML += formatTermuxLogLine('<i class="fa-solid fa-circle-check" style="color: #4ade80; margin-right: 6px;"></i>Menerima respon sukses dari server pusat.');
      scrollLogToBottom(logDiv);

      const now = new Date();
      const formattedSyncTime = `${now.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })} - ${now.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })} WIB`;
      localStorage.setItem("gudang_last_sync", formattedSyncTime);
      updateLastSyncDisplay(formattedSyncTime);

      const messageLines = res.message ? res.message.split("\n") : [];
      scrollLogToBottom(logDiv);

      textarea.value = "";
      if (rowCounter) rowCounter.innerHTML = `<i class="fa-solid fa-chart-bar" style="margin-right: 5px; color: #38bdf8;"></i> 0 baris data`;

      const processedTotal = typeof res.processedCount === "number"
        ? res.processedCount
        : messageLines.length;

      playSuccessSound();
      addCumulativeTotal(processedTotal);

      recordAnalyticsData(processedTotal, res.skuStats, channelCounts);

      currentDownloadUrl = res.downloadUrl || res.fileUrl || res.spreadsheetUrl || "";
      window.globalServerResponse = res;

      setTimeout(() => {
        const modalKonfirmasi = document.getElementById("modalKonfirmasi");
        if (modalKonfirmasi) modalKonfirmasi.style.display = "flex";
        else showCustomAlert(res.message || "Transaksi selesai.", currentDownloadUrl);
      }, 1200);
    } else {
      if (logTextSpan) logTextSpan.innerHTML += formatTermuxLogLine('<i class="fa-solid fa-triangle-exclamation" style="color: #ef4444; margin-right: 6px;"></i>Error: ' + res.message);
      scrollLogToBottom(logDiv);
      setTimeout(() => showCustomAlert("Terjadi Kesalahan: " + res.message, ""), 800);
    }
  } catch (error) {
    const errorMessage = error.name === "AbortError"
      ? "Batas waktu tunggu habis (> 2 menit). Proses server terlalu lama atau koneksi terputus."
      : error.message;
    if (logTextSpan) logTextSpan.innerHTML += formatTermuxLogLine('<i class="fa-solid fa-circle-xmark" style="color: #ef4444; margin-right: 6px;"></i>System Error: ' + errorMessage);
    scrollLogToBottom(logDiv);
    setTimeout(() => showCustomAlert("Terjadi Kesalahan: " + errorMessage, ""), 800);
  }

  if (btn) btn.disabled = false;
  if (btnSpinner) btnSpinner.style.setProperty("display", "none", "important");
  if (btnText) {
    btnText.style.setProperty("display", "inline-flex", "important");
    btnText.innerHTML = '<i class="fa-solid fa-bolt-lightning"></i> EXECUTE';
  }
}

function showCustomAlert(message, downloadUrl) {
  currentDownloadUrl = downloadUrl || "";
  const msgEl = document.getElementById("customAlertMessage");
  if (msgEl) {
    const resObj = window.globalServerResponse;
    if (resObj && resObj.success === true && resObj.status === "success" && (downloadUrl || resObj.skuStats)) {
      const lines = (message || resObj.message || "").split("\n");
      msgEl.innerHTML = renderDualSuccessTerminal(resObj, lines);
    } else {
      msgEl.innerText = message || "";
    }
  }
  const downloadBtn = document.getElementById("downloadBtn");
  const progressBar = document.getElementById("downloadProgressBar");
  const downloadBtnText = document.getElementById("downloadBtnText");

  if (progressBar) progressBar.style.width = "0%";
  if (downloadBtnText) downloadBtnText.innerHTML = '<i class="fa-solid fa-download" style="margin-right: 6px;"></i> Download Laporan Excel';
  if (downloadBtn) {
    downloadBtn.disabled = false;
    downloadBtn.style.display = (downloadUrl && downloadUrl.trim() !== "") ? "flex" : "none";
  }

  const modal = document.getElementById("customAlertModal");
  if (modal) modal.style.display = "flex";
}

async function downloadExcelWithProgress(serverResponse) {
  if (serverResponse) window.globalServerResponse = serverResponse;
  const targetUrl = currentDownloadUrl || (window.globalServerResponse && window.globalServerResponse.downloadUrl) || "";
  if (!targetUrl) {
    if (typeof showNxCustomAlert === "function") showNxCustomAlert("URL download belum tersedia dari server.", false);
    closeCustomAlert();
    return;
  }

  const downloadBtn = document.getElementById("downloadBtn");
  const closeModalBtn = document.getElementById("closeModalBtn");
  const progressBar = document.getElementById("downloadProgressBar");
  const downloadBtnText = document.getElementById("downloadBtnText");

  if (downloadBtn) downloadBtn.disabled = true;
  if (closeModalBtn) { closeModalBtn.style.opacity = "0.5"; closeModalBtn.style.pointerEvents = "none"; }

  let progress = 10;
  if (progressBar) progressBar.style.width = progress + "%";
  if (downloadBtnText) downloadBtnText.innerHTML = renderDotsLoaderHtml(`Menyiapkan (${progress}%)`, "#ffffff");

  try {
    progress = 40;
    if (progressBar) progressBar.style.width = progress + "%";
    if (downloadBtnText) downloadBtnText.innerHTML = renderDotsLoaderHtml(`Mengambil (${progress}%)`, "#ffffff");

    const response = await fetch(targetUrl);
    const blobData = await response.blob();

    progress = 80;
    if (progressBar) progressBar.style.width = progress + "%";
    if (downloadBtnText) downloadBtnText.innerHTML = renderDotsLoaderHtml(`Merakit (${progress}%)`, "#ffffff");

    const months = ["JANUARI", "FEBRUARI", "MARET", "APRIL", "MEI", "JUNI", "JULI", "AGUSTUS", "SEPTEMBER", "OKTOBER", "NOVEMBER", "DESEMBER"];
    const now = new Date();
    const dynamicFileName = `TRANSAKSI GUDANG ${("0" + now.getDate()).slice(-2)} ${months[now.getMonth()]} ${now.getFullYear()}.xlsx`;

    const blobUrl = window.URL.createObjectURL(blobData);
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = dynamicFileName;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();

    progress = 100;
    if (progressBar) progressBar.style.width = progress + "%";
    if (downloadBtnText) downloadBtnText.innerHTML = `<i class="fa-solid fa-circle-check" style="margin-right: 6px; color: #22c55e;"></i> Berhasil Diunduh!`;

    setTimeout(() => {
      document.body.removeChild(a);
      window.URL.revokeObjectURL(blobUrl);
      if (closeModalBtn) { closeModalBtn.style.opacity = "1"; closeModalBtn.style.pointerEvents = "auto"; }
      closeCustomAlert();
    }, 600);
  } catch (err) {
    console.error("Gagal mendownload file:", err);
    if (typeof showNxCustomAlert === "function") showNxCustomAlert("Terjadi kesalahan saat mengunduh file Excel.", false);
    if (downloadBtn) downloadBtn.disabled = false;
    if (closeModalBtn) { closeModalBtn.style.opacity = "1"; closeModalBtn.style.pointerEvents = "auto"; }
  }
}

function closeCustomAlert() {
  const modal = document.getElementById("customAlertModal");
  if (modal) modal.style.display = "none";
}

const fadeTexts = [
  "📦 SISTEM MANAJEMEN GUDANG ONLINE",
  "📑 Scan Resi atau No Transaksi dengan Cepat & Akurat",
  "⚡ Fitur Auto-Expand Baris & Konversi TikTok Aktif",
  "⚡ Pemrosesan & Sinkronisasi Transaksi Super Cepat",
  "🔥 Operasional Gudang Siap Berjalan Maksimal!",
  "💻 Database Cloud Teroptimasi & Aman",
];

let fadeIndex = 0, rotatorInterval = null;
function initTextFadeRotator() {
  const textEl = document.getElementById("rotating-text");
  if (!textEl) return;
  if (rotatorInterval) clearInterval(rotatorInterval);
  textEl.innerText = fadeTexts[fadeIndex];
  rotatorInterval = setInterval(() => {
    textEl.style.opacity = 0;
    setTimeout(() => {
      fadeIndex = (fadeIndex + 1) % fadeTexts.length;
      textEl.innerText = fadeTexts[fadeIndex];
      textEl.style.opacity = 1;
    }, 800);
  }, 5000);
}

function updateLastSyncDisplay(timeString) {
  const lastSyncEl = document.getElementById("last-sync-text");
  if (!lastSyncEl) return;
  if (timeString) { lastSyncEl.innerText = timeString; lastSyncEl.style.color = "#38bdf8"; }
  else { lastSyncEl.innerText = "Belum ada"; lastSyncEl.style.color = "#e2e8f0"; }
}

document.addEventListener("DOMContentLoaded", () => {
  const savedLastSync = localStorage.getItem("gudang_last_sync");
  if (savedLastSync) updateLastSyncDisplay(savedLastSync);
});

function openDeveloperModal() {
  const modal = document.getElementById("developerModal");
  if (modal) modal.style.setProperty("display", "flex", "important");
}

function closeDeveloperModal() {
  const modal = document.getElementById("developerModal");
  if (modal) modal.style.setProperty("display", "none", "important");
}

function playSuccessSound() {
  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(523.25, audioCtx.currentTime);
    oscillator.frequency.setValueAtTime(783.99, audioCtx.currentTime + 0.1);
    gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.3);
    oscillator.connect(gainNode); gainNode.connect(audioCtx.destination);
    oscillator.start(); oscillator.stop(audioCtx.currentTime + 0.3);
  } catch (e) {}
}

function getCumulativeTotal() { return parseInt(localStorage.getItem("gudang_total_alltime") || "0", 10); }
function addCumulativeTotal(amount) { localStorage.setItem("gudang_total_alltime", getCumulativeTotal() + amount); renderCumulativeCounter(); }
function renderCumulativeCounter() {
  const badge = document.getElementById("dailyCounterBadge");
  if (badge) badge.innerHTML = `<i class="fa-solid fa-box-archive" style="margin-right: 5px; color: #38bdf8;"></i> Total: ${getCumulativeTotal().toLocaleString()} paket`;
}

document.addEventListener("DOMContentLoaded", () => {
  renderCumulativeCounter();
  syncOperatorLoginModalState();
});

function pilihYaPending() {
  const modalKonfirmasi = document.getElementById("modalKonfirmasi");
  const modalInputPending = document.getElementById("modalInputPending");
  if (modalKonfirmasi) modalKonfirmasi.style.display = "none";
  if (modalInputPending) modalInputPending.style.display = "flex";
  const inputEl = document.getElementById("inputNoTrx");
  if (inputEl) inputEl.focus();
}

function selesaiDanDownload() {
  const modalInput = document.getElementById("modalInputPending");
  if (modalInput) modalInput.style.display = "none";
  const msg = (window.globalServerResponse && window.globalServerResponse.message) || "Transaksi selesai dan laporan berhasil diproses!";
  const url = currentDownloadUrl || (window.globalServerResponse && (window.globalServerResponse.downloadUrl || window.globalServerResponse.fileUrl || window.globalServerResponse.spreadsheetUrl)) || "";
  showCustomAlert(msg, url);
}

async function kirimAksiPendingCancel(actionType) {
  const guardStatus = checkGasCycleGuard();
  if (!guardStatus.allowed) {
    triggerGasCycleBlock(guardStatus, `ACTION_${actionType.toUpperCase()}`);
    return;
  }

  const inputEl = document.getElementById("inputNoTrx");
  const noTransaksi = inputEl ? inputEl.value.trim() : "";
  if (!noTransaksi) {
    if (typeof showNxCustomAlert === "function") showNxCustomAlert("Harap masukkan atau scan Nomor Transaksi terlebih dahulu!", false);
    return;
  }

  const btnId = actionType === "pending" ? "btnSetPending" : "btnSetCancel";
  const btn = document.getElementById(btnId);
  const actionLabel = actionType === "pending" ? "Pending" : "Cancel";
  const accentColor = actionType === "pending" ? "#fbbf24" : "#f87171";

  const toast = document.getElementById("glassToast");
  const spinnerContainer = document.getElementById("toastIconContainer");
  const toastTitle = document.getElementById("toastTitle");
  const toastDesc = document.getElementById("toastDesc");

  if (btn) { btn.disabled = true; btn.innerHTML = renderDotsLoaderHtml("Memproses", "#ffffff"); }
  if (spinnerContainer) {
    spinnerContainer.innerHTML = `<div class="bouncing-dots" style="color:${accentColor};"><span></span><span></span><span></span></div>`;
    spinnerContainer.className = "toast-icon-wrapper";
  }
  if (toastTitle) { toastTitle.textContent = `Memproses data (${actionLabel})...`; toastTitle.classList.add("loading-fade-text"); }
  if (toastDesc) toastDesc.textContent = `Sabar ya gais, lagi proses ${actionLabel.toLowerCase()} data gudang...`;
  if (toast) toast.classList.add("show");

  try {
    const response = await fetch(WEB_APP_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: actionType, noTransaksi: noTransaksi, cyclePeriod: guardStatus.period })
    });
    const res = JSON.parse(await response.text());

    if (res.success === true && res.status === "success") {
      window.globalServerResponse = res;
      const foundUrl = res.downloadUrl || res.fileUrl || res.spreadsheetUrl;
      if (foundUrl) currentDownloadUrl = foundUrl;

      const listLog = document.getElementById("listLogPending");
      if (listLog) {
        if (listLog.children.length === 1 && listLog.children[0].style.color === "rgb(100, 116, 139)") listLog.innerHTML = "";
        const badgeColor = actionType === "pending" ? "#f59e0b" : "#ef4444";
        listLog.innerHTML += `<li><b style="color:${badgeColor}">[${actionType.toUpperCase()}]</b> TRX: ${noTransaksi}</li>`;
      }

      recordAnalyticsData(0, null, actionType === "pending" ? { pending: 1 } : { cancel: 1 });

      if (inputEl) { inputEl.value = ""; inputEl.focus(); }
      if (spinnerContainer) { spinnerContainer.innerHTML = '<span class="checkmark">✓</span>'; spinnerContainer.className = "toast-icon-wrapper success"; }
      if (toastTitle) { toastTitle.textContent = "Berhasil diproses!"; toastTitle.classList.remove("loading-fade-text"); }
      if (toastDesc) toastDesc.textContent = res.message || `Status gudang berhasil di-${actionLabel.toLowerCase()}.`;
      if (btn) { btn.disabled = false; btn.innerHTML = `Set ${actionLabel}`; }

      setTimeout(() => {
        if (toast) toast.classList.remove("show");
        showCustomAlert(res.message || `Transaksi ${noTransaksi} berhasil diproses.`, foundUrl);
      }, 1500);
    } else {
      throw new Error(res.message || "Gagal memproses data.");
    }
  } catch (error) {
    if (typeof showNxCustomAlert === "function") showNxCustomAlert("Terjadi kesalahan: " + error.message, false);
    if (btn) { btn.disabled = false; btn.innerHTML = `Set ${actionLabel}`; }
    if (toastTitle) toastTitle.classList.remove("loading-fade-text");
    if (toast) toast.classList.remove("show");
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const inputTrx = document.getElementById("inputNoTrx");
  if (inputTrx) inputTrx.addEventListener("keydown", (e) => { if (e.key === "Enter") e.preventDefault(); });
  const inputLogin = document.getElementById("inputOperatorKey");
  if (inputLogin) inputLogin.addEventListener("keypress", (e) => { if (e.key === "Enter") { e.preventDefault(); verifyOperatorLogin(); } });
});

document.addEventListener("DOMContentLoaded", () => {
  const origSubmitKaliRootPortal = window.submitKaliRootPortal;
  if (typeof origSubmitKaliRootPortal === "function") {
    window.submitKaliRootPortal = function() {
      const inputEl = document.getElementById("portalOperatorNameInput");
      const rawName = (inputEl && inputEl.value ? inputEl.value : "").trim();
      if (rawName) {
        const welcomeAudio = new Audio(`https://raw.githubusercontent.com/Nov-dev02/Gudang-Web-App/main/audio/Welcome.mp3?v=${Date.now()}`);
        welcomeAudio.volume = 0.9;
        welcomeAudio.play().catch(err => console.log("Audio welcome error:", err));
      }
      return origSubmitKaliRootPortal.apply(this, arguments);
    };
  }
});

async function ambilDanPasteRekapan(btn) {
  const originalText = '<i class="fa-solid fa-rotate"></i> Sync';
  if (btn) { btn.disabled = true; btn.innerHTML = renderDotsLoaderHtml("Sync", "#22c55e"); }
  try {
    const response = await fetch(SCRIPT_URL_REKAPAN);
    const res = await response.json();
    if (res.error) { if (typeof showNxCustomAlert === "function") showNxCustomAlert("Error: " + res.error, false); return; }
    if (!res.transactions || res.transactions.length === 0) { if (typeof showNxCustomAlert === "function") showNxCustomAlert("Tidak ada No Transaksi yang ditemukan di Kolom H sheet 'ALL'!", false); return; }
    const textarea = document.getElementById("shopeeData") || document.querySelector("textarea");
    if (textarea) { textarea.value = res.transactions.join("\n"); textarea.dispatchEvent(new Event("input")); }
    else if (typeof showNxCustomAlert === "function") showNxCustomAlert("Kotak teks (textarea) tidak ditemukan!", false);
  } catch (err) {
    if (typeof showNxCustomAlert === "function") showNxCustomAlert("Gagal mengambil data rekapan: " + err, false);
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = originalText; }
  }
}

async function refreshAplikasi() {
  const btnRefresh = document.getElementById("btn-refresh");
  const iconRefresh = document.getElementById("icon-refresh");
  const textRefresh = document.getElementById("text-refresh");
  if (textRefresh) textRefresh.innerHTML = renderDotsLoaderHtml("Memuat", "#38bdf8");
  if (iconRefresh) iconRefresh.classList.add("glitch-spin");
  if (btnRefresh) btnRefresh.style.pointerEvents = "none";
  try {
    if (typeof loadDataGudang === "function") {
      await loadDataGudang();
      if (textRefresh) textRefresh.innerText = "Berhasil!";
      setTimeout(() => { if (textRefresh) textRefresh.innerText = "Refresh"; }, 1500);
    } else {
      await new Promise(resolve => setTimeout(resolve, 1200));
      window.location.reload();
    }
  } catch (error) {
    console.error("Gagal memuat data:", error);
    if (textRefresh) textRefresh.innerText = "Gagal!";
    setTimeout(() => { if (textRefresh) textRefresh.innerText = "Refresh"; }, 2000);
  } finally {
    if (iconRefresh) iconRefresh.classList.remove("glitch-spin");
    if (btnRefresh) btnRefresh.style.pointerEvents = "auto";
  }
}

function toggleFullscreen() {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(err => console.log(err));
  else if (document.exitFullscreen) document.exitFullscreen();
}

function tutupAplikasi() {
  if (typeof showNxCustomAlert === "function") showNxCustomAlert("Tutup halaman lewat navigasi tab browser kamu ya, Bro!", false);
}

function renderGasCycleMetaUI(customAlertMsg = "") {
  const status = checkGasCycleGuard();
  const periodEl = document.getElementById("gas-cycle-period-badge");
  const prevEl = document.getElementById("gas-cycle-prev-url");
  const alertEl = document.getElementById("gas-cycle-lock-alert");

  if (periodEl) {
    periodEl.textContent = `PERIODE: ${status.period} ${status.allowed ? "[UNLOCKED]" : "[LOCKED]"}`;
    periodEl.style.color = status.allowed ? "#4ade80" : "#f43f5e";
    periodEl.style.borderColor = status.allowed ? "rgba(74,222,128,0.45)" : "rgba(244,63,94,0.6)";
  }
  if (prevEl) {
    prevEl.textContent = status.prevUrl || "-";
  }
  if (alertEl) {
    const text = customAlertMsg || (!status.allowed
      ? `[ROOT@NOVAN // CYCLE_LOCK] Siklus tutup buku tgl 26 terdeteksi. Endpoint GAS bulan lalu masih nyangkut — masukin link GAS bulan baru dulu ya, biar resi nggak nyasar ke buku lama.`
      : "");
    alertEl.textContent = text;
    alertEl.style.display = text ? "block" : "none";
  }
}

function bukaModalGas(customAlertMsg = "") {
  ensureGasCycleBaseline();
  const modal = document.getElementById("modal-gas-config");
  const input = document.getElementById("input-gas-url");
  if (modal && input) {
    input.value = getGasUrl();
    renderGasCycleMetaUI(customAlertMsg);
    setGasCancelButtonLocked(needsDay26GasLock());
    modal.style.display = "flex";
    setTimeout(() => input.focus(), 50);
  }
}

function tutupModalGas() {
  if (needsDay26GasLock()) {
    showCustomToastNotification("Tanggal 26 wajib simpan link GAS baru dulu ya!", "#f43f5e");
    return;
  }
  const modal = document.getElementById("modal-gas-config");
  if (modal) modal.style.display = "none";
}

async function simpanGasUrl() {
  const input = document.getElementById("input-gas-url");
  if (!input || input.value.trim() === "") {
    showCustomToastNotification("Harap masukkan URL GAS yang valid!", "#f43f5e");
    return;
  }

  const newUrl = input.value.trim();
  if (!isValidGasUrl(newUrl)) {
    showCustomToastNotification("Format URL GAS tidak valid! Harus berawalan https://script.google.com/macros/s/.../exec", "#f43f5e");
    return;
  }

  const currentPeriod = getGasCyclePeriod();
  const oldUrl = getGasUrl();
  const prevUrl = (localStorage.getItem(GAS_STORAGE_KEYS.PREV_URL) || "").trim();
  const lockedForCycle = localStorage.getItem(GAS_STORAGE_KEYS.LOCKED_FOR_CYCLE) === "true";

  if ((!lockedForCycle || needsDay26GasLock()) && (newUrl === oldUrl || (prevUrl && newUrl === prevUrl))) {
    const lockMsg = `[ROOT@NOVAN // CYCLE_LOCK] Link GAS masih sama dengan siklus sebelumnya (${currentPeriod}). Tempelin link GAS bulan baru dulu ya!`;
    renderGasCycleMetaUI(lockMsg);
    showCustomToastNotification("Link GAS belum diganti dari siklus bulan lalu!", "#f43f5e");
    return;
  }

  localStorage.setItem(GAS_STORAGE_KEYS.PREV_URL, oldUrl);
  localStorage.setItem(GAS_STORAGE_KEYS.URL, newUrl);
  localStorage.setItem(GAS_STORAGE_KEYS.CYCLE_PERIOD, currentPeriod);
  localStorage.setItem(GAS_STORAGE_KEYS.LOCKED_FOR_CYCLE, "true");
  localStorage.setItem(GAS_DATE_UNLOCKED_KEY, getTodayDateKey());
  localStorage.setItem("GUDANG_REFRESH_BYPASS", "true");

  setGasCancelButtonLocked(false);
  const modal = document.getElementById("modal-gas-config");
  if (modal) modal.style.display = "none";

  showCustomToastNotification(
    `[OK] Uplink GAS periode ${currentPeriod} terkunci. Jalur aman, silakan gas proses.`,
    "#22c55e"
  );

  try {
    await fetch(FIREBASE_CONFIG_URL, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newUrl)
    });
  } catch (e) {
    console.error("Gagal push URL ke Firebase:", e);
  }
  setTimeout(() => window.location.reload(), 1300);
}

function showCustomToastNotification(message, borderColor) {
  let container = document.getElementById("global-toast-wrapper");
  if (!container) {
    container = document.createElement("div");
    container.id = "global-toast-wrapper";
    container.style.cssText = `position: fixed; top: 25px; left: 0; width: 100%; display: flex; justify-content: center; align-items: center; z-index: 2147483647; pointer-events: none;`;
    document.body.appendChild(container);
  }
  container.innerHTML = "";
  const notif = document.createElement("div");
  notif.style.cssText = `background: rgba(15, 23, 42, 0.98); border: 2px solid ${borderColor}; color: #f8fafc; padding: 12px 24px; border-radius: 12px; box-shadow: 0 10px 30px rgba(0,0,0,0.8); font-family: monospace; font-size: 14px; display: flex; align-items: center; gap: 12px; backdrop-filter: blur(8px); max-width: 92vw; animation: fadeInDown 0.3s ease; pointer-events: auto;`;
  notif.innerHTML = `<div class="bouncing-dots" style="color:${borderColor};"><span></span><span></span><span></span></div><span><i class="fa-solid fa-circle-info" style="margin-right: 6px; color: ${borderColor};"></i>${escapeHtml(message)}</span>`;
  container.appendChild(notif);
  setTimeout(() => { if (notif) notif.remove(); }, 3400);
}

document.addEventListener("DOMContentLoaded", () => {
  if (localStorage.getItem("GUDANG_REFRESH_BYPASS") === "true") {
    localStorage.removeItem("GUDANG_REFRESH_BYPASS");
    if (typeof window.setAppStage === "function") window.setAppStage("main");
    const gate = document.getElementById("tap-to-enter-gate");
    const boot = document.getElementById("boot-screen");
    if (gate) gate.style.display = "none";
    if (boot) boot.style.display = "none";
    const mainContainer = document.querySelector(".container");
    if (mainContainer) mainContainer.classList.add("run-animation");
    syncOperatorLoginModalState();
    if (typeof initTextFadeRotator === "function") initTextFadeRotator();
    if (typeof showHackerPopup === "function") showHackerPopup();
    setTimeout(() => {
      if (typeof showNxToast === "function") {
        showNxToast(`[OK] Uplink GAS periode ${getGasCyclePeriod()} terkunci. Jalur aman, silakan gas proses.`, "✅");
      }
      if (typeof enforceDay26GasModalOnEntry === "function") enforceDay26GasModalOnEntry();
    }, 350);
  }
});

function clearGasInput() {
  const input = document.getElementById("input-gas-url");
  if (input) { input.value = ""; input.focus(); }
}

// ==========================================
// 💻 POPUP TERMINAL ALA HACKER (TYPEWRITER SMOOTH)
// ==========================================
const HACKER_POPUP_MSG =
`[KONEKSI TERBENTUK :: ROOT@NOVAN]
Salam, Tim Nuhsantara. Ruang kerja Anda kini telah dibuka dan diamankan.
Seluruh alur data SPX & TTS telah disiapkan untuk pemrosesan berkelompok (batch processing).
Masukkan laporan harian Anda ke dalam konsol, periksa kembali setiap barisnya, lalu jalankan perintah EXECUTE.
Mari selesaikan antrean hari ini tanpa ada kesalahan sedikit pun.`;

let hackerPopupTimer = null;

function showHackerPopup(customText) {
  const popup = document.getElementById("nx-hacker-popup");
  const textEl = document.getElementById("nx-hacker-popup-text");
  if (!popup || !textEl) return;

  if (hackerPopupTimer) { clearTimeout(hackerPopupTimer); hackerPopupTimer = null; }
  popup.style.display = "block";
  requestAnimationFrame(() => {
    popup.style.opacity = "1";
    popup.style.transform = "translate(-50%, 0) scale(1)";
  });
  textEl.textContent = "";

  const msg = customText || HACKER_POPUP_MSG;
  let idx = 0;

  function getDelay(ch, nextCh) {
    if (ch === "\n") return nextCh === "\n" ? 420 : 280;
    if (ch === "." || ch === "!" || ch === "?") return 220;
    if (ch === "," || ch === ";" || ch === ":") return 110;
    if (ch === "—") return 140;
    const jitter = ((idx * 17) % 19) - 9;
    return Math.max(34, 52 + jitter);
  }

  function typeChar() {
    if (idx < msg.length) {
      const ch = msg.charAt(idx);
      const nextCh = msg.charAt(idx + 1);
      textEl.textContent += ch;
      idx++;
      hackerPopupTimer = setTimeout(typeChar, getDelay(ch, nextCh));
    }
  }
  hackerPopupTimer = setTimeout(typeChar, 260);
}

function hideHackerPopupAfter(delayMs = 2500) {
  const popup = document.getElementById("nx-hacker-popup");
  if (!popup || popup.style.display === "none") return;

  setTimeout(() => {
    popup.style.opacity = "0";
    popup.style.transform = "translate(-50%, -12px) scale(0.96)";
    setTimeout(() => { popup.style.display = "none"; }, 450);
  }, delayMs);
}

// ==========================================
// 📊 LIVE ANALYTICS DASHBOARD (POINT 1 - SYNCED WITH HTML & CHART.JS)
// ==========================================
const ANALYTICS_STORAGE_KEY = "gudang_analytics_v1";
let warehouseChartInstance = null;

function getAnalyticsStore() {
  try {
    const raw = localStorage.getItem(ANALYTICS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        daily: parsed.daily && typeof parsed.daily === "object" ? parsed.daily : {},
        skus: parsed.skus && typeof parsed.skus === "object" ? parsed.skus : {}
      };
    }
  } catch (e) {}
  return { daily: {}, skus: {} };
}

function saveAnalyticsStore(store) {
  try { localStorage.setItem(ANALYTICS_STORAGE_KEY, JSON.stringify(store)); } catch (e) {}
}

function recordAnalyticsData(batchCount, skuStats, meta = {}) {
  const store = getAnalyticsStore();
  const todayKey = getTodayDateKey();
  const added = Number(batchCount || 0);

  if (!store.daily[todayKey] || typeof store.daily[todayKey] === "number") {
    const prevTotal = typeof store.daily[todayKey] === "number" ? store.daily[todayKey] : 0;
    store.daily[todayKey] = { total: prevTotal, spx: 0, tts: 0, pending: 0, cancel: 0 };
  }

  store.daily[todayKey].total += added;
  store.daily[todayKey].spx += Number(meta.spx || 0);
  store.daily[todayKey].tts += Number(meta.tts || 0);
  store.daily[todayKey].pending += Number(meta.pending || 0);
  store.daily[todayKey].cancel += Number(meta.cancel || 0);

  if (skuStats && Array.isArray(skuStats.fastMoving)) {
    skuStats.fastMoving.forEach(item => {
      if (!item || !item.sku) return;
      const key = String(item.sku).trim();
      const prev = store.skus[key] || { count: 0, pic: item.pic || "-", bucket: "fast" };
      store.skus[key] = {
        count: prev.count + Number(item.count || 0),
        pic: item.pic || prev.pic || "-",
        bucket: "fast"
      };
    });
  }

  if (skuStats && Array.isArray(skuStats.slowMoving)) {
    skuStats.slowMoving.forEach(item => {
      if (!item || !item.sku) return;
      const key = String(item.sku).trim();
      const prev = store.skus[key] || { count: 0, pic: item.pic || "-", bucket: "slow" };
      store.skus[key] = {
        count: prev.count + Number(item.count || 0),
        pic: item.pic || prev.pic || "-",
        bucket: "slow"
      };
    });
  }

  saveAnalyticsStore(store);
  renderAnalyticsDashboard();
}

function toggleAnalyticsPanel() {
  const body = document.getElementById("analytics-body");
  const icon = document.getElementById("analytics-toggle-icon");
  const label = document.getElementById("analytics-toggle-label");
  if (!body) return;

  const isHidden = body.style.display === "none";
  body.style.display = isHidden ? "flex" : "none";

  if (label) {
    label.innerHTML = isHidden
      ? '<i id="analytics-toggle-icon" class="fa-solid fa-chevron-up"></i> SEMBUNYIKAN'
      : '<i id="analytics-toggle-icon" class="fa-solid fa-chevron-down"></i> TAMPILKAN';
  } else if (icon) {
    icon.className = isHidden ? "fa-solid fa-chevron-up" : "fa-solid fa-chevron-down";
  }
}

function renderAnalyticsDashboard() {
  const kpiTodayEl = document.getElementById("kpi-today-total");
  const kpiSplitEl = document.getElementById("kpi-channel-split");
  const kpiIssueEl = document.getElementById("kpi-issue-count");
  const canvasEl = document.getElementById("warehouseTrendChart");
  const fastListEl = document.getElementById("lb-fast-list");
  const slowListEl = document.getElementById("lb-slow-list");
  if (!kpiTodayEl && !canvasEl && !fastListEl) return;

  const store = getAnalyticsStore();
  const todayKey = getTodayDateKey();
  const todayData = typeof store.daily[todayKey] === "object"
    ? store.daily[todayKey]
    : { total: Number(store.daily[todayKey] || 0), spx: 0, tts: 0, pending: 0, cancel: 0 };

  if (kpiTodayEl) kpiTodayEl.textContent = Number(todayData.total || 0).toLocaleString();
  if (kpiSplitEl) kpiSplitEl.textContent = `${todayData.spx || 0} / ${todayData.tts || 0}`;
  if (kpiIssueEl) kpiIssueEl.textContent = `${todayData.pending || 0} / ${todayData.cancel || 0}`;

  if (canvasEl && typeof Chart !== "undefined") {
    const labels = [];
    const spxSeries = [];
    const ttsSeries = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = getTodayDateKey(d);
      const entry = store.daily[key];
      labels.push(d.toLocaleDateString("id-ID", { weekday: "short" }));
      if (entry && typeof entry === "object") {
        spxSeries.push(Number(entry.spx || 0));
        ttsSeries.push(Number(entry.tts || 0));
      } else {
        spxSeries.push(Number(entry || 0));
        ttsSeries.push(0);
      }
    }

    if (warehouseChartInstance) warehouseChartInstance.destroy();
    warehouseChartInstance = new Chart(canvasEl, {
      type: "bar",
      data: {
        labels,
        datasets: [
          { label: "SPX", data: spxSeries, backgroundColor: "#38bdf8", borderRadius: 4 },
          { label: "TTS", data: ttsSeries, backgroundColor: "#4ade80", borderRadius: 4 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: "#cbd5e1", font: { family: "monospace", size: 11 } } } },
        scales: {
          x: { ticks: { color: "#94a3b8" }, grid: { color: "rgba(148,163,184,0.1)" } },
          y: { beginAtZero: true, ticks: { color: "#94a3b8", precision: 0 }, grid: { color: "rgba(148,163,184,0.1)" } }
        }
      }
    });
  }

  const sortedSkus = Object.entries(store.skus).sort((a, b) => (b[1].count || 0) - (a[1].count || 0));

  if (fastListEl) {
    const fast = sortedSkus.filter(([, v]) => v.bucket !== "slow").slice(0, 5);
    fastListEl.innerHTML = fast.length
      ? fast.map(([sku, info], idx) => `<li><span style="color:#94a3b8;">#${idx + 1}</span> <span class="termux-sku-tag-fast">${escapeHtml(sku)}</span> — <b>${Number(info.count || 0)}x</b> <span style="color:#64748b;">(${escapeHtml(info.pic || "-")})</span></li>`).join("")
      : '<li style="color:#64748b;">Belum ada data eksekusi</li>';
  }

  if (slowListEl) {
    const slow = [...sortedSkus].reverse().filter(([, v]) => v.bucket === "slow" || sortedSkus.length > 5).slice(0, 5);
    slowListEl.innerHTML = slow.length
      ? slow.map(([sku, info], idx) => `<li><span style="color:#94a3b8;">#${idx + 1}</span> <span class="termux-sku-tag-slow">${escapeHtml(sku)}</span> — <b>${Number(info.count || 0)}x</b> <span style="color:#64748b;">(${escapeHtml(info.pic || "-")})</span></li>`).join("")
      : '<li style="color:#64748b;">Belum ada data eksekusi</li>';
  }
}

window.loadAnalyticsDashboard = renderAnalyticsDashboard;
document.addEventListener("DOMContentLoaded", renderAnalyticsDashboard);

// ==========================================
// 🐾 AMBIENT MOOD SWITCHER (OFF | MATRIX | EMBUN | STITCH PAWS)
// ==========================================
const NX_AMBIENT_KEY = "gudang_ambient_mode";
const NX_MATRIX_LEGACY_KEY = "gudang_matrix_enabled";
const OHANA_QUOTES = [
  "Ohana means family! 💙 Experiment 626 siap bantu gudang!",
  "Resi aman, gak ada yang nyasar ke buku lama. 🐾",
  "Mode turbo aktif — scan dulu, baru ngopi! ☕",
  "Satu shift beres, pulang tepat waktu! 🌴"
];
let nxOhanaIdx = 0;

let nxAmbientCanvas = null;
let nxAmbientCtx = null;
let nxAmbientRaf = null;
let nxAmbientMode = "matrix";
let nxLastFrameAt = 0;

let nxMatrixDrops = [];
let nxMatrixSpeeds = [];

let nxDewDrops = [];
let nxDewStreaks = [];

let nxPawPrints = [];
let nxPawWalker = null;
let nxPawSpawnAccum = 0;

const MATRIX_THEME_PALETTE = {
  dark: {
    tail: "rgba(21, 128, 61, 0.52)",
    body: "rgba(34, 197, 94, 0.90)",
    head: "rgba(220, 252, 231, 1)",
    opacity: "0.38",
    blend: "screen",
    mask: "radial-gradient(ellipse 74% 46% at 50% 56%, rgba(0,0,0,0.34) 0%, rgba(0,0,0,0.76) 62%, rgba(0,0,0,1) 100%)"
  },
  light: {
    tail: "rgba(20, 83, 45, 0.42)",
    body: "rgba(21, 128, 61, 0.80)",
    head: "rgba(22, 163, 74, 0.98)",
    opacity: "0.26",
    blend: "multiply",
    mask: "radial-gradient(ellipse 74% 46% at 50% 56%, rgba(0,0,0,0.32) 0%, rgba(0,0,0,0.74) 62%, rgba(0,0,0,1) 100%)"
  },
  stitch: {
    tail: "rgba(6, 95, 70, 0.48)",
    body: "rgba(52, 211, 153, 0.88)",
    head: "rgba(209, 250, 229, 0.98)",
    opacity: "0.32",
    blend: "screen",
    mask: "radial-gradient(ellipse 74% 46% at 50% 56%, rgba(0,0,0,0.34) 0%, rgba(0,0,0,0.76) 62%, rgba(0,0,0,1) 100%)"
  },
  glass: {
    tail: "rgba(56, 189, 248, 0.45)",
    body: "rgba(168, 85, 247, 0.82)",
    head: "rgba(240, 249, 255, 0.98)",
    opacity: "0.32",
    blend: "screen",
    mask: "radial-gradient(ellipse 74% 46% at 50% 56%, rgba(0,0,0,0.34) 0%, rgba(0,0,0,0.76) 62%, rgba(0,0,0,1) 100%)"
  }
};

const DEW_THEME_PALETTE = {
  dark: {
    rimLight: "rgba(224, 242, 254, 0.58)",
    rimShadow: "rgba(2, 6, 23, 0.52)",
    caustic: "rgba(186, 230, 253, 0.34)",
    glassFill: "rgba(15, 23, 42, 0.16)",
    specular: "rgba(255, 255, 255, 0.85)",
    trail: "rgba(203, 213, 225, 0.18)",
    opacity: "0.78",
    blend: "normal",
    mask: "radial-gradient(ellipse 80% 54% at 50% 55%, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.85) 68%, rgba(0,0,0,1) 100%)"
  },
  light: {
    rimLight: "rgba(255, 255, 255, 0.85)",
    rimShadow: "rgba(15, 23, 42, 0.24)",
    caustic: "rgba(2, 132, 199, 0.24)",
    glassFill: "rgba(224, 242, 254, 0.18)",
    specular: "rgba(255, 255, 255, 0.95)",
    trail: "rgba(100, 116, 139, 0.15)",
    opacity: "0.72",
    blend: "normal",
    mask: "radial-gradient(ellipse 80% 54% at 50% 55%, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0.82) 68%, rgba(0,0,0,1) 100%)"
  },
  stitch: {
    rimLight: "rgba(224, 242, 254, 0.62)",
    rimShadow: "rgba(12, 74, 110, 0.45)",
    caustic: "rgba(244, 114, 182, 0.26)",
    glassFill: "rgba(14, 116, 144, 0.14)",
    specular: "rgba(255, 255, 255, 0.88)",
    trail: "rgba(186, 230, 253, 0.20)",
    opacity: "0.76",
    blend: "normal",
    mask: "radial-gradient(ellipse 80% 54% at 50% 55%, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.85) 68%, rgba(0,0,0,1) 100%)"
  },
  glass: {
    rimLight: "rgba(240, 249, 255, 0.66)",
    rimShadow: "rgba(15, 23, 42, 0.48)",
    caustic: "rgba(192, 132, 252, 0.28)",
    glassFill: "rgba(30, 41, 59, 0.16)",
    specular: "rgba(255, 255, 255, 0.90)",
    trail: "rgba(226, 232, 240, 0.20)",
    opacity: "0.78",
    blend: "normal",
    mask: "radial-gradient(ellipse 80% 54% at 50% 55%, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.85) 68%, rgba(0,0,0,1) 100%)"
  }
};

const PAW_STYLE = {
  opacity: "0.78",
  blend: "normal",
  mask: "radial-gradient(ellipse 86% 72% at 50% 54%, rgba(0,0,0,0.52) 0%, rgba(0,0,0,0.88) 72%, rgba(0,0,0,1) 100%)"
};

function getActiveAmbientTheme() {
  const t = document.documentElement.getAttribute("data-theme") || "dark";
  return MATRIX_THEME_PALETTE[t] ? t : "dark";
}

function isStitchThemeActive() {
  return getActiveAmbientTheme() === "stitch";
}

function getEffectiveAmbientMode() {
  if (nxAmbientMode === "off") return "off";
  if (isStitchThemeActive()) return "paws";
  return nxAmbientMode;
}

function getAmbientMode() {
  const saved = localStorage.getItem(NX_AMBIENT_KEY);
  if (saved === "off" || saved === "matrix" || saved === "dew") return saved;

  const legacy = localStorage.getItem(NX_MATRIX_LEGACY_KEY);
  if (legacy === "false") return "off";
  return "matrix";
}

function syncAmbientOverlayLayers() {
  const gate = document.getElementById("tap-to-enter-gate");
  const boot = document.getElementById("boot-screen");

  if (getActiveAmbientTheme() === "glass") {
    [gate, boot].forEach((layer) => {
      if (!layer) return;
      layer.style.background = "";
      layer.querySelectorAll(".tui-frame, .kali-sys-writer-box, .tui-box").forEach((el) => {
        el.style.background = "";
        el.style.backgroundColor = "";
      });
    });
    return;
  }

  const effective = getEffectiveAmbientMode();
  const active = effective !== "off";

  const frameBg = !active
    ? "rgba(6, 12, 22, 0.96)"
    : effective === "paws"
      ? "rgba(7, 46, 82, 0.78)"
      : effective === "dew"
        ? "rgba(7, 15, 27, 0.80)"
        : "rgba(4, 10, 7, 0.82)";

  const boxBg = !active
    ? "#03070e"
    : effective === "paws"
      ? "rgba(12, 74, 110, 0.72)"
      : effective === "dew"
        ? "rgba(4, 10, 19, 0.74)"
        : "rgba(2, 6, 4, 0.76)";

  [gate, boot].forEach((layer) => {
    if (!layer) return;
    layer.querySelectorAll(".tui-frame").forEach((el) => {
      el.style.background = frameBg;
    });
    layer.querySelectorAll(".kali-sys-writer-box, .tui-box").forEach((el) => {
      el.style.backgroundColor = boxBg;
    });
  });
}

function seedMatrixDrops(w) {
  const cols = Math.floor(w / 16);
  nxMatrixDrops = Array.from({ length: Math.max(1, cols) }, () => Math.random() * -45);
  nxMatrixSpeeds = Array.from({ length: Math.max(1, cols) }, () => 0.35 + Math.random() * 0.55);
}

function makeFreshDewDrop(w, h, forceTop = false) {
  const roll = Math.random();
  const r = roll < 0.58
    ? 1.3 + Math.random() * 2.1
    : roll < 0.91
      ? 3.4 + Math.random() * 3.0
      : 6.5 + Math.random() * 3.2;

  const isBig = r >= 6.2;
  const startSliding = forceTop ? isBig && Math.random() < 0.35 : false;

  return {
    x: Math.random() * w,
    y: forceTop ? -14 - Math.random() * 120 : Math.random() * h,
    r,
    vy: startSliding ? 0.24 + Math.random() * 0.32 : 0,
    vx: 0,
    sliding: startSliding,
    slideChance: isBig ? 0.0016 + Math.random() * 0.002 : 0.00015,
    alpha: isBig ? 0.85 : 0.55 + Math.random() * 0.25,
    wobble: Math.random() * Math.PI * 2,
    life: 620 + Math.random() * 1050,
    streak: null
  };
}

function seedDewDrops(w, h) {
  const count = Math.min(92, Math.max(48, Math.floor((w * h) / 22000)));
  nxDewDrops = Array.from({ length: count }, () => makeFreshDewDrop(w, h, false));
  nxDewStreaks = [];
}

function initPawWalker(w, h) {
  const startEdge = Math.floor(Math.random() * 4);
  let x = Math.random() * w;
  let y = Math.random() * h;
  let angle = Math.random() * Math.PI * 2;

  if (startEdge === 0) { x = 24; y = Math.random() * h; angle = (Math.random() - 0.5) * 1.1; }
  else if (startEdge === 1) { x = w - 24; y = Math.random() * h; angle = Math.PI + (Math.random() - 0.5) * 1.1; }
  else if (startEdge === 2) { x = Math.random() * w; y = 24; angle = Math.PI * 0.5 + (Math.random() - 0.5) * 1.1; }
  else { x = Math.random() * w; y = h - 24; angle = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.1; }

  nxPawWalker = {
    x,
    y,
    angle,
    side: 1,
    stepsLeft: 6 + Math.floor(Math.random() * 10),
    size: 11 + Math.random() * 5,
    tone: Math.random() > 0.45 ? "blue" : "pink"
  };
  nxPawPrints = [];
  nxPawSpawnAccum = 0;
}

function ensureAmbientCanvas() {
  if (nxAmbientCanvas) return nxAmbientCanvas;
  const c = document.createElement("canvas");
  c.id = "nx-ambient-canvas";
  c.style.cssText = [
    "position:fixed",
    "inset:0",
    "width:100vw",
    "height:100vh",
    "pointer-events:none",
    "z-index:2147483640",
    "opacity:0",
    "transition:opacity 0.45s ease"
  ].join(";");
  document.body.appendChild(c);
  nxAmbientCanvas = c;
  nxAmbientCtx = c.getContext("2d");

  const resize = () => {
    if (!nxAmbientCanvas) return;
    nxAmbientCanvas.width = window.innerWidth;
    nxAmbientCanvas.height = window.innerHeight;
    seedMatrixDrops(nxAmbientCanvas.width);
    seedDewDrops(nxAmbientCanvas.width, nxAmbientCanvas.height);
    initPawWalker(nxAmbientCanvas.width, nxAmbientCanvas.height);
  };
  resize();
  window.addEventListener("resize", resize);
  return c;
}

function applyAmbientThemeStyle() {
  if (!nxAmbientCanvas) return;
  const theme = getActiveAmbientTheme();
  const effective = getEffectiveAmbientMode();

  if (effective === "off") {
    nxAmbientCanvas.style.opacity = "0";
    nxAmbientCanvas.style.webkitMaskImage = "";
    nxAmbientCanvas.style.maskImage = "";
  } else if (effective === "paws") {
    nxAmbientCanvas.style.mixBlendMode = PAW_STYLE.blend;
    nxAmbientCanvas.style.opacity = PAW_STYLE.opacity;
    nxAmbientCanvas.style.webkitMaskImage = PAW_STYLE.mask;
    nxAmbientCanvas.style.maskImage = PAW_STYLE.mask;
  } else {
    const palette = effective === "dew" ? DEW_THEME_PALETTE[theme] : MATRIX_THEME_PALETTE[theme];
    nxAmbientCanvas.style.mixBlendMode = palette.blend;
    nxAmbientCanvas.style.opacity = palette.opacity;
    nxAmbientCanvas.style.webkitMaskImage = palette.mask;
    nxAmbientCanvas.style.maskImage = palette.mask;
  }
  syncAmbientOverlayLayers();
}

function drawPawShape(ctx, paw) {
  const s = paw.size;
  const isPink = paw.tone === "pink";
  const fill = isPink ? "rgba(251, 113, 133, 0.52)" : "rgba(186, 230, 253, 0.56)";
  const glow = isPink ? "rgba(244, 63, 94, 0.35)" : "rgba(56, 189, 248, 0.35)";

  ctx.save();
  ctx.translate(paw.x, paw.y);
  ctx.rotate(paw.angle + Math.PI * 0.5);
  ctx.globalAlpha = paw.alpha;
  ctx.fillStyle = fill;
  ctx.shadowColor = glow;
  ctx.shadowBlur = 7;

  ctx.beginPath();
  ctx.ellipse(0, s * 0.22, s * 0.46, s * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();

  const toes = [
    { x: -s * 0.44, y: -s * 0.16, r: s * 0.17, rot: -0.35 },
    { x: -s * 0.16, y: -s * 0.38, r: s * 0.18, rot: -0.12 },
    { x: s * 0.16, y: -s * 0.38, r: s * 0.18, rot: 0.12 },
    { x: s * 0.44, y: -s * 0.16, r: s * 0.17, rot: 0.35 }
  ];
  toes.forEach((t) => {
    ctx.beginPath();
    ctx.ellipse(t.x, t.y, t.r * 0.85, t.r * 1.15, t.rot, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.restore();
}

function drawPawsFrame(ctx, w, h, dtMs) {
  ctx.clearRect(0, 0, w, h);
  if (!nxPawWalker) initPawWalker(w, h);

  nxPawSpawnAccum += dtMs;
  const stepInterval = 340;

  while (nxPawSpawnAccum >= stepInterval) {
    nxPawSpawnAccum -= stepInterval;
    const walker = nxPawWalker;

    walker.stepsLeft -= 1;
    if (walker.stepsLeft <= 0) {
      walker.angle += (Math.random() - 0.5) * 1.65;
      walker.stepsLeft = 5 + Math.floor(Math.random() * 10);
      if (Math.random() < 0.35) walker.tone = walker.tone === "pink" ? "blue" : "pink";
    } else {
      walker.angle += (Math.random() - 0.5) * 0.22;
    }

    const stride = walker.size * 1.85;
    const lateral = walker.side * (walker.size * 0.55);
    const perpX = -Math.sin(walker.angle) * lateral;
    const perpY = Math.cos(walker.angle) * lateral;

    walker.x += Math.cos(walker.angle) * stride;
    walker.y += Math.sin(walker.angle) * stride;
    walker.side *= -1;

    const margin = 36;
    if (walker.x < margin) { walker.x = margin; walker.angle = (Math.random() - 0.5) * 1.2; }
    if (walker.x > w - margin) { walker.x = w - margin; walker.angle = Math.PI + (Math.random() - 0.5) * 1.2; }
    if (walker.y < margin) { walker.y = margin; walker.angle = Math.PI * 0.5 + (Math.random() - 0.5) * 1.2; }
    if (walker.y > h - margin) { walker.y = h - margin; walker.angle = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.2; }

    nxPawPrints.push({
      x: walker.x + perpX,
      y: walker.y + perpY,
      angle: walker.angle + (Math.random() - 0.5) * 0.14,
      size: walker.size,
      tone: walker.tone,
      alpha: 0.92
    });

    if (nxPawPrints.length > 36) nxPawPrints.shift();
  }

  for (let i = nxPawPrints.length - 1; i >= 0; i--) {
    const p = nxPawPrints[i];
    p.alpha -= dtMs * 0.00014;
    if (p.alpha <= 0.02) {
      nxPawPrints.splice(i, 1);
      continue;
    }
    drawPawShape(ctx, p);
  }
}

function drawMatrixFrame(ctx, w, h, theme) {
  const palette = MATRIX_THEME_PALETTE[theme];
  const fontSize = 14;
  const trailLen = 14;

  ctx.clearRect(0, 0, w, h);
  ctx.font = `${fontSize}px ui-monospace, Consolas, monospace`;
  const glyphs = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@#$%&*+-=<>?/";

  for (let i = 0; i < nxMatrixDrops.length; i++) {
    const headRow = nxMatrixDrops[i];
    const x = i * 16;

    for (let t = 0; t < trailLen; t++) {
      const row = Math.floor(headRow) - t;
      const y = row * fontSize;
      if (y < -fontSize || y > h + fontSize) continue;

      const ch = glyphs.charAt((i * 13 + row * 7 + Math.floor(headRow * 0.25)) % glyphs.length);
      if (t === 0) {
        ctx.fillStyle = palette.head;
      } else if (t < 5) {
        ctx.fillStyle = palette.body;
      } else {
        ctx.globalAlpha = Math.max(0.12, 1 - t / trailLen);
        ctx.fillStyle = palette.tail;
      }
      ctx.fillText(ch, x, y);
      ctx.globalAlpha = 1;
    }

    if (headRow * fontSize > h + trailLen * fontSize && Math.random() > 0.965) {
      nxMatrixDrops[i] = Math.random() * -25;
      nxMatrixSpeeds[i] = 0.35 + Math.random() * 0.55;
    } else {
      nxMatrixDrops[i] += nxMatrixSpeeds[i] || 0.5;
    }
  }
}

function drawDewFrame(ctx, w, h, theme) {
  const palette = DEW_THEME_PALETTE[theme];
  ctx.clearRect(0, 0, w, h);

  const targetCount = Math.min(92, Math.max(48, Math.floor((w * h) / 22000)));
  while (nxDewDrops.length < targetCount) {
    nxDewDrops.push(makeFreshDewDrop(w, h, true));
  }

  if (nxDewStreaks.length > 36) {
    nxDewStreaks.splice(0, nxDewStreaks.length - 36);
  }
  for (let i = nxDewStreaks.length - 1; i >= 0; i--) {
    const s = nxDewStreaks[i];
    const grad = ctx.createLinearGradient(s.x, s.yStart, s.x, s.yEnd);
    grad.addColorStop(0, "rgba(148, 163, 184, 0)");
    grad.addColorStop(0.82, palette.trail);
    grad.addColorStop(1, palette.rimLight);

    ctx.beginPath();
    ctx.strokeStyle = grad;
    ctx.lineWidth = s.width;
    ctx.lineCap = "round";
    ctx.globalAlpha = s.alpha;
    ctx.moveTo(s.x, s.yStart);
    ctx.lineTo(s.x, s.yEnd);
    ctx.stroke();

    if (!s.active) {
      s.alpha -= 0.004;
      if (s.alpha <= 0.02) nxDewStreaks.splice(i, 1);
    }
  }
  ctx.globalAlpha = 1;

  for (let i = 0; i < nxDewDrops.length; i++) {
    const d = nxDewDrops[i];
    if (!d) {
      nxDewDrops[i] = makeFreshDewDrop(w, h, true);
      continue;
    }

    d.wobble += 0.012;
    d.life -= 1;

    if (!d.sliding && d.life <= 0) {
      if (d.streak) d.streak.active = false;
      nxDewDrops[i] = makeFreshDewDrop(w, h, Math.random() < 0.5);
      continue;
    }

    if (!d.sliding && d.r >= 5.6 && Math.random() < d.slideChance) {
      d.sliding = true;
      d.vy = 0.24 + Math.random() * 0.28;
      const streak = {
        x: d.x,
        yStart: d.y,
        yEnd: d.y,
        width: Math.max(0.8, d.r * 0.2),
        alpha: 0.36,
        active: true
      };
      d.streak = streak;
      nxDewStreaks.push(streak);
    }

    if (d.sliding) {
      d.vy = Math.min(1.4, d.vy + 0.009 * (d.r / 5.5));
      d.vx = Math.sin(d.wobble) * 0.14;
      d.y += d.vy;
      d.x += d.vx;

      if (d.streak) {
        d.streak.yEnd = d.y;
        d.streak.x += (d.x - d.streak.x) * 0.1;
        if (d.y - d.streak.yStart > 220) {
          d.streak.yStart += d.vy * 0.72;
        }
      }

      for (let j = 0; j < nxDewDrops.length; j++) {
        if (i === j) continue;
        const other = nxDewDrops[j];
        if (!other) continue;
        const dist = Math.hypot(other.x - d.x, other.y - d.y);
        if (dist < d.r + other.r * 0.65 && d.r < 10.5) {
          d.r = Math.min(10.5, Math.sqrt(d.r * d.r + other.r * other.r * 0.35));
          d.vy = Math.min(1.6, d.vy + 0.08);
          if (other.streak) other.streak.active = false;
          nxDewDrops[j] = makeFreshDewDrop(w, h, true);
        }
      }

      if (d.y > h + 24) {
        if (d.streak) d.streak.active = false;
        nxDewDrops[i] = makeFreshDewDrop(w, h, true);
        continue;
      }
    }

    const stretchY = d.sliding ? Math.min(1.24, 1 + d.vy * 0.07) : 1;
    const stretchX = d.sliding ? Math.max(0.88, 1 - d.vy * 0.03) : 1;

    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.scale(stretchX, stretchY);
    ctx.globalAlpha = d.alpha;

    const domeGrad = ctx.createRadialGradient(
      -d.r * 0.35,
      -d.r * 0.35,
      d.r * 0.1,
      d.r * 0.15,
      d.r * 0.15,
      d.r * 1.05
    );
    domeGrad.addColorStop(0, "rgba(255, 255, 255, 0.03)");
    domeGrad.addColorStop(0.58, palette.glassFill);
    domeGrad.addColorStop(0.92, palette.rimShadow);
    domeGrad.addColorStop(1, "rgba(2, 6, 23, 0)");

    ctx.beginPath();
    ctx.fillStyle = domeGrad;
    ctx.arc(0, 0, d.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.strokeStyle = palette.rimLight;
    ctx.lineWidth = Math.max(0.65, d.r * 0.12);
    ctx.arc(0, 0, d.r - 0.3, Math.PI * 0.95, Math.PI * 1.85);
    ctx.stroke();

    if (d.r >= 3.2) {
      ctx.beginPath();
      ctx.strokeStyle = palette.caustic;
      ctx.lineWidth = Math.max(0.6, d.r * 0.14);
      ctx.arc(0, d.r * 0.1, d.r * 0.62, Math.PI * 0.18, Math.PI * 0.82);
      ctx.stroke();
    }

    if (d.r >= 2.5) {
      ctx.beginPath();
      ctx.fillStyle = palette.specular;
      ctx.globalAlpha = Math.min(0.92, d.alpha * 0.95);
      ctx.arc(-d.r * 0.36, -d.r * 0.38, Math.max(0.65, d.r * 0.14), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

function drawAmbientFrame(now = performance.now()) {
  const effective = getEffectiveAmbientMode();
  if (effective === "off" || !nxAmbientCtx || !nxAmbientCanvas) {
    nxAmbientRaf = null;
    return;
  }

  const dtMs = nxLastFrameAt ? Math.min(100, Math.max(16, now - nxLastFrameAt)) : 16;
  nxLastFrameAt = now;

  const theme = getActiveAmbientTheme();
  const w = nxAmbientCanvas.width;
  const h = nxAmbientCanvas.height;

  if (effective === "paws") drawPawsFrame(nxAmbientCtx, w, h, dtMs);
  else if (effective === "dew") drawDewFrame(nxAmbientCtx, w, h, theme);
  else drawMatrixFrame(nxAmbientCtx, w, h, theme);

  nxAmbientRaf = requestAnimationFrame(drawAmbientFrame);
}

function setAmbientMode(mode, notify = false) {
  const valid = mode === "off" || mode === "matrix" || mode === "dew" ? mode : "off";
  nxAmbientMode = valid;
  localStorage.setItem(NX_AMBIENT_KEY, valid);
  localStorage.setItem(NX_MATRIX_LEGACY_KEY, String(valid === "matrix"));

  ensureAmbientCanvas();
  applyAmbientThemeStyle();
  updateAmbientSwitcherUI();

  if (nxAmbientRaf) {
    cancelAnimationFrame(nxAmbientRaf);
    nxAmbientRaf = null;
  }
  nxLastFrameAt = 0;

  const effective = getEffectiveAmbientMode();
  if (effective === "off") {
    if (nxAmbientCtx && nxAmbientCanvas) {
      nxAmbientCtx.clearRect(0, 0, nxAmbientCanvas.width, nxAmbientCanvas.height);
    }
    if (notify && typeof showNxToast === "function") showNxToast("Animasi latar: OFF", "🚫");
    return;
  }

  if (effective === "paws") {
    initPawWalker(nxAmbientCanvas.width, nxAmbientCanvas.height);
    if (notify && typeof showNxToast === "function") showNxToast("Tema Stitch: Jejak kaki aktif", "🐾");
  } else if (effective === "dew") {
    seedDewDrops(nxAmbientCanvas.width, nxAmbientCanvas.height);
    if (notify && typeof showNxToast === "function") showNxToast("Mode latar: Tetesan Embun", "💧");
  } else {
    seedMatrixDrops(nxAmbientCanvas.width);
    if (notify && typeof showNxToast === "function") showNxToast("Mode latar: Hujan Matrix", "🌧️");
  }

  nxAmbientRaf = requestAnimationFrame(drawAmbientFrame);
}

function updateAmbientSwitcherUI() {
  const wrap = document.getElementById("nx-ambient-switcher");
  if (!wrap) return;
  const effective = getEffectiveAmbientMode();
  wrap.querySelectorAll("[data-ambient-mode]").forEach((btn) => {
    const mode = btn.getAttribute("data-ambient-mode");
    const active = effective === "paws" ? mode === "dew" : mode === effective;
    btn.classList.toggle("active", active);
    btn.style.opacity = active ? "1" : "0.55";
    btn.style.borderColor = active ? "rgba(56, 189, 248, 0.75)" : "rgba(148, 163, 184, 0.25)";
    btn.style.background = active ? "rgba(15, 23, 42, 0.85)" : "transparent";
  });
}

function ensureAmbientSwitcherUI() {
  const bar = document.querySelector(".enterprise-status-bar");
  if (!bar || document.getElementById("nx-ambient-switcher")) return;

  const wrap = document.createElement("div");
  wrap.id = "nx-ambient-switcher";
  wrap.setAttribute("role", "group");
  wrap.setAttribute("aria-label", "Mode animasi latar");
  wrap.style.cssText = [
    "display:inline-flex",
    "align-items:center",
    "gap:2px",
    "padding:2px",
    "border-radius:8px",
    "border:1px solid rgba(148,163,184,0.28)",
    "background:rgba(2,6,23,0.45)"
  ].join(";");

  const items = [
    { mode: "off", icon: "fa-ban", title: "Nonaktif" },
    { mode: "matrix", icon: "fa-terminal", title: "Hujan Matrix" },
    { mode: "dew", icon: "fa-droplet", title: "Tetesan Embun / Jejak Stitch" }
  ];

  items.forEach(({ mode, icon, title }) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn-action";
    btn.setAttribute("data-ambient-mode", mode);
    btn.title = title;
    btn.setAttribute("aria-label", title);
    btn.style.cssText = "padding:5px 8px;min-width:30px;justify-content:center;";
    btn.innerHTML = `<i class="fa-solid ${icon}"></i>`;
    btn.onclick = () => setAmbientMode(mode, true);
    wrap.appendChild(btn);
  });

  bar.appendChild(wrap);
  updateAmbientSwitcherUI();
}

document.addEventListener("DOMContentLoaded", () => {
  ensureAmbientSwitcherUI();
  setAmbientMode(getAmbientMode(), false);
  renderGasCycleMetaUI();

  const themeObserver = new MutationObserver(() => {
    setAmbientMode(nxAmbientMode, false);
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"]
  });

  const mascot = document.getElementById("stitchMascotFloat");
  if (mascot) {
    mascot.addEventListener("click", () => {
      if (mascot.classList.contains("is-dragging")) return;
      nxOhanaIdx = (nxOhanaIdx + 1) % OHANA_QUOTES.length;
      if (typeof showNxToast === "function") showNxToast(OHANA_QUOTES[nxOhanaIdx], "🐾");
    });
  }
});
