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
function isMonthlyCutoffDay26(dateObj = new Date()) { return dateObj.getDate() === 26; }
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
  if (!needsDay26GasLock()) { setGasCancelButtonLocked(false); return false; }
  const todayKey = getTodayDateKey();
  localStorage.setItem(GAS_STORAGE_KEYS.LOCKED_FOR_CYCLE, "false");
  const msg = getThemeLockMessage(todayKey);
  bukaModalGas(msg);
  setGasCancelButtonLocked(true);
  return true;
}
window.enforceDay26GasModalOnEntry = enforceDay26GasModalOnEntry;

function getGasCyclePeriod(dateObj = new Date()) {
  const year = dateObj.getFullYear(), month = dateObj.getMonth(), day = dateObj.getDate();
  const target = (day >= 26) ? new Date(year, month + 1, 1) : new Date(year, month, 1);
  return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, "0")}`;
}
function isValidGasUrl(url) { return typeof url === "string" && /^https:\/\/script\.google\.com\/macros\/s\/[^/\s]+\/exec(?:\?.*)?$/.test(url.trim()); }
function getGasUrl() {
  const saved = localStorage.getItem(GAS_STORAGE_KEYS.URL);
  return (saved && saved.trim() !== "") ? saved.trim() : DEFAULT_GAS_URL;
}
function ensureGasCycleBaseline() {
  const currentPeriod = getGasCyclePeriod(), currentUrl = getGasUrl();
  const savedPeriod = localStorage.getItem(GAS_STORAGE_KEYS.CYCLE_PERIOD);
  const savedPrevUrl = localStorage.getItem(GAS_STORAGE_KEYS.PREV_URL);
  if (!savedPeriod) {
    localStorage.setItem(GAS_STORAGE_KEYS.CYCLE_PERIOD, currentPeriod);
    localStorage.setItem(GAS_STORAGE_KEYS.PREV_URL, currentUrl);
    localStorage.setItem(GAS_STORAGE_KEYS.LOCKED_FOR_CYCLE, needsDay26GasLock() ? "false" : "true");
    return;
  }
  if (savedPeriod !== currentPeriod) {
    localStorage.setItem(GAS_STORAGE_KEYS.PREV_URL, (savedPrevUrl && savedPrevUrl.trim() !== "") ? savedPrevUrl.trim() : currentUrl);
    localStorage.setItem(GAS_STORAGE_KEYS.CYCLE_PERIOD, currentPeriod);
    localStorage.setItem(GAS_STORAGE_KEYS.LOCKED_FOR_CYCLE, "false");
  }
}
function checkGasCycleGuard() {
  ensureGasCycleBaseline();
  const period = getGasCyclePeriod(), activeUrl = getGasUrl();
  const prevUrl = (localStorage.getItem(GAS_STORAGE_KEYS.PREV_URL) || "").trim();
  const lockedForCycle = localStorage.getItem(GAS_STORAGE_KEYS.LOCKED_FOR_CYCLE) === "true";
  const isSameAsPrev = Boolean(prevUrl && activeUrl === prevUrl);
  const needsRotation = !isValidGasUrl(activeUrl) || needsDay26GasLock() || (!lockedForCycle && isSameAsPrev);
  return { allowed: !needsRotation, period, activeUrl, prevUrl };
}
function scrollLogToBottom(logDiv) {
  if (!logDiv) return;
  requestAnimationFrame(() => { logDiv.scrollTop = logDiv.scrollHeight; });
}
function getThemeLockMessage(tag = "CYCLE_LOCK") {
  const t = document.documentElement.getAttribute("data-theme") || "dark";
  if (t === "stitch") return `🌺 [${tag}] Tanggal 26 terdeteksi! Ganti link GAS bulan baru dulu ya biar resi Ohana nggak nyasar ke buku lama.`;
  if (t === "glass") return `💎 [${tag}] Siklus tutup buku tanggal 26 aktif. Perbarui URL Web App GAS sebelum memproses data.`;
  return `[ROOT@NOVAN // ${tag}] Siklus tutup buku tgl 26 terdeteksi. Masukin link GAS bulan baru dulu ya, biar resi nggak nyasar ke buku lama.`;
}
function triggerGasCycleBlock(guardStatus, contextLabel = "EXECUTE") {
  const msg = getThemeLockMessage(`CYCLE_LOCK_${guardStatus.period}`);
  const logDiv = document.getElementById("log"), logTextSpan = document.getElementById("logText");
  if (logDiv) logDiv.style.display = "block";
  if (logTextSpan) {
    logTextSpan.dataset.isStandby = "0";
    logTextSpan.innerHTML += formatTermuxLogLine(`<span style="color:#f43f5e;font-weight:700;">[${escapeHtml(contextLabel)}]</span> ${escapeHtml(msg)}`, "~/gas-guard");
  }
  scrollLogToBottom(logDiv);
  showCustomToastNotification(`CYCLE_LOCK ${guardStatus.period}: Ganti link GAS bulan baru dulu ya!`, "#f43f5e");
  bukaModalGas(msg);
  if (needsDay26GasLock()) setGasCancelButtonLocked(true);
}
Object.defineProperty(window, "WEB_APP_URL", { get: function() { return getGasUrl(); }, configurable: true });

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
  } catch (e) {}
  renderGasCycleMetaUI();
}
document.addEventListener("DOMContentLoaded", syncGasUrlFromCloud);

let currentDownloadUrl = "";
const SCRIPT_URL_REKAPAN = "https://script.google.com/macros/s/AKfycbzLud58sY-o4azbshEww7-JSXCLoZ2sbmALaS2z6aRhmT-Q_vvXCzlDn4NqzBCedZpS/exec";

// ==========================================
// 🎨 TEMA DARK / LIGHT / STITCH / GLASS + FULL COPY & LOG SYNC
// ==========================================
const THEME_ORDER = ["dark", "light", "stitch", "glass"];
const DEFAULT_ROOT_COPY = {};

const THEME_COPY = {
  root: {
    portalTitle: "[ ROOT@NOVAN ]",
    portalBadge: "ROOT 1.6",
    portalPrompt: "ROOT@NOVAN>>>",
    portalPlaceholderLocked: "Menunggu inisialisasi shell...",
    portalPlaceholderReady: "Ketik nama operator...",
    portalBtn: '<span class="tui-root-prompt">[ROOT@NOVAN]-[~]</span> <span style="color: #38bdf8;">&gt;&gt;&gt;</span> sudo ./enter_portal.sh <span style="color: #7dd3fc;">--exec</span>',
    bootTitle: "[ ROOT@NOVAN // GUDANG_NM_PIPELINE_ENGINE ]",
    bootBadge: "ROOT // ENGINE",
    bootBtn: '<span style="color: #10b981;">[</span><span style="color: #38bdf8;">ROOT</span><span style="color: #fbbf24;">@</span><span style="color: #4ade80;">NOVAN</span><span style="color: #10b981;">]</span> <span style="color: #38bdf8;">&gt;&gt;&gt;</span> ./run_pipeline.sh <span style="color: #7dd3fc;">--init</span> <span class="tui-cursor"></span>',
    bootStandbyText: "Menunggu inisialisasi manual...",
    threadStandby: "THREAD: STANDBY",
    telemetryStandby: "STANDBY",
    activeBadge: "Sistem Aktif",
    textareaPlaceholder: "Paste data unduhan Shopee & Tiktok Shop di sini tanpa batas baris...",
    executeLabel: '<i class="fa-solid fa-bolt-lightning"></i> EXECUTE',
    analyticsHeader: "[ ROOT@NOVAN // LIVE_ANALYTICS ]",
    footerBar: "[ ROOT@NOVAN // FOOTER_TTY ]",
    logPath: "~/proses-data",
    logStandby: "Menunggu masukan data transaksi gudang...",
    popupMsg:
`[KONEKSI TERBENTUK :: ROOT@NOVAN]
Salam, Tim Nuhsantara. Ruang kerja Anda kini telah dibuka dan diamankan.
Seluruh alur data SPX & TTS telah disiapkan untuk pemrosesan berkelompok (batch processing).
Masukkan laporan harian Anda ke dalam konsol, periksa kembali setiap barisnya, lalu jalankan perintah EXECUTE.
Mari selesaikan antrean hari ini tanpa ada kesalahan sedikit pun.`
  },
  stitch: {
    portalTitle: "🌺 Ohana Portal • Experiment 626",
    portalBadge: "OHANA 626",
    portalPrompt: "🐾 Ohana:",
    portalPlaceholderLocked: "Menyiapkan portal Ohana...",
    portalPlaceholderReady: "Ketik nama operator Ohana...",
    portalBtn: "🌺 Masuk ke Portal Ohana",
    bootTitle: "🐾 Gudang Ohana • Pipeline Ceria",
    bootBadge: "OHANA SYNC",
    bootBtn: "🐾 Mulai Sinkronisasi Ohana",
    bootStandbyText: "Stitch siap bantu susun resi hari ini!",
    threadStandby: "OHANA: STANDBY",
    telemetryStandby: "CERIA",
    activeBadge: "Ohana Aktif",
    textareaPlaceholder: "Tempel data Shopee & TikTok di sini ya, Stitch bantu rapihin...",
    executeLabel: '<i class="fa-solid fa-paw"></i> GAS PROSES',
    analyticsHeader: "🌺 Live Analytics • Ohana Board",
    footerBar: "💙 Ohana Means Family • Gudang Nuhsantara",
    logPath: "~/ohana-gudang",
    logStandby: "Menunggu resi masuk, Stitch siap bantu!",
    popupMsg:
`[OHANA TERHUBUNG :: EXPERIMENT 626]
Aloha, Tim Nuhsantara! Portal Ohana siap bantu beresin antrean paket hari ini.
Tempel laporan SPX & TTS ke kotak input, cek ulang barisnya, lalu klik GAS PROSES.
Ohana means family — nggak ada resi yang tertinggal!`
  },
  glass: {
    portalTitle: "Gudang Nuhsantara • Glass Workspace",
    portalBadge: "WORKSPACE",
    portalPrompt: "Operator:",
    portalPlaceholderLocked: "Menyiapkan sesi workspace...",
    portalPlaceholderReady: "Masukkan nama operator...",
    portalBtn: "Masuk ke Workspace",
    bootTitle: "Gudang Nuhsantara • Sinkronisasi Sistem",
    bootBadge: "CLOUD SYNC",
    bootBtn: "Mulai Sinkronisasi Workspace",
    bootStandbyText: "Siap memulai sinkronisasi batch.",
    threadStandby: "STATUS: SIAP",
    telemetryStandby: "SIAP",
    activeBadge: "Workspace Aktif",
    textareaPlaceholder: "Tempel laporan Shopee & TikTok Shop di sini...",
    executeLabel: '<i class="fa-solid fa-play"></i> Proses Data',
    analyticsHeader: "Live Analytics Workspace",
    footerBar: "Gudang Nuhsantara • Cloud Portal",
    logPath: "~/workspace",
    logStandby: "Menunggu data transaksi Shopee & TikTok Shop untuk diproses.",
    popupMsg:
`[WORKSPACE TERHUBUNG]
Ruang kerja Gudang Nuhsantara siap digunakan.
Tempel data transaksi SPX & TTS, periksa kelengkapan baris, lalu jalankan Proses Data.`
  }
};

const THEME_LOG_LINES = {
  root: {
    portal: [
      { tag: "[BOOT]", cls: "kali-sys-tag-boot", text: "init tty1 on /dev/pts/0" },
      { tag: "[PROJ]", cls: "kali-sys-tag-net", text: "loading Gudang Nuhsantara // modul proses-data (SPX & TTS)" },
      { tag: "[AUTH]", cls: "kali-sys-tag-auth", text: "pam_unix(sudo:auth): waiting for operator_id" },
      { tag: "[READY]", cls: "kali-sys-tag-ok", text: "await sudo escalation to unlock shell" }
    ],
    bootCmd: "uname -srm && id -un",
    bootOut: "Linux 6.8.0-engine x86_64 • user=ROOT@NOVAN"
  },
  stitch: {
    portal: [
      { tag: "[OHANA]", cls: "kali-sys-tag-boot", text: "Menyiapkan portal ceria Experiment 626..." },
      { tag: "[MODUL]", cls: "kali-sys-tag-net", text: "Memuat jalur resi Shopee & TikTok" },
      { tag: "[OPERATOR]", cls: "kali-sys-tag-auth", text: "Siapa nama Ohana yang jaga hari ini?" },
      { tag: "[SIAP]", cls: "kali-sys-tag-ok", text: "Yuk masuk dan beresin paket!" }
    ],
    bootCmd: "ohana --check-queue",
    bootOut: "Ohana workspace siap • jalur SPX & TTS aktif"
  },
  glass: {
    portal: [
      { tag: "[SESI]", cls: "kali-sys-tag-boot", text: "Menyiapkan workspace kaca Gudang Nuhsantara..." },
      { tag: "[MODUL]", cls: "kali-sys-tag-net", text: "Memuat antarmuka Proses Data (Shopee & TikTok Shop)" },
      { tag: "[OPERATOR]", cls: "kali-sys-tag-auth", text: "Menunggu input nama petugas aktif" },
      { tag: "[SIAP]", cls: "kali-sys-tag-ok", text: "Silakan masuk ke workspace" }
    ],
    bootCmd: "workspace --status",
    bootOut: "Sesi cloud siap • antrean sinkronisasi aktif"
  }
};

function getThemeCopySet(theme) {
  if (theme === "stitch") return THEME_COPY.stitch;
  if (theme === "glass") return THEME_COPY.glass;
  return THEME_COPY.root;
}

function captureDefaultRootCopy() {
  if (Object.keys(DEFAULT_ROOT_COPY).length > 0) return;
  const shellBadge = document.getElementById("portal-shell-badge");
  const hintEl = document.getElementById("portal-status-hint");
  DEFAULT_ROOT_COPY.portalShellBadge = shellBadge ? shellBadge.textContent : "SHELL: INITIALIZING";
  DEFAULT_ROOT_COPY.portalHint = hintEl ? hintEl.textContent : "TTY1 :: LOCKED_UNTIL_EOF";
}

function syncGlassAndMeterBars(percent) {
  const blockBar = document.getElementById("boot-block-bar");
  if (blockBar) {
    const rawPct = typeof percent === "number"
      ? percent
      : parseFloat(document.getElementById("boot-progress-fill")?.dataset?.percent || "0");
    const clamped = Math.max(0, Math.min(100, Number.isFinite(rawPct) ? rawPct : 0));
    blockBar.style.setProperty("--boot-pct", `${clamped}%`);
  }
  document.querySelectorAll(".tui-meter-row").forEach((row) => {
    const bar = row.querySelector(".tui-meter-bar");
    const val = row.querySelector(".tui-meter-val");
    if (bar && val) {
      const n = parseInt(val.textContent, 10);
      if (!Number.isNaN(n)) bar.style.setProperty("--meter-pct", `${Math.max(0, Math.min(100, n))}%`);
    }
  });
}
window.syncGlassAndMeterBars = syncGlassAndMeterBars;

function applyThemeCopy(theme) {
  captureDefaultRootCopy();
  const copy = getThemeCopySet(theme);
  const setHtml = (sel, html) => { const el = document.querySelector(sel); if (el) el.innerHTML = html; };
  const setText = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };

  setHtml("#tap-to-enter-gate .tui-title", copy.portalTitle);
  setHtml("#tap-to-enter-gate .tui-badge", copy.portalBadge);
  setHtml("#portalInputWrap .tui-root-prompt", copy.portalPrompt);

  const portalInput = document.getElementById("portalOperatorNameInput");
  if (portalInput) portalInput.placeholder = portalInput.disabled ? copy.portalPlaceholderLocked : copy.portalPlaceholderReady;

  const portalBtn = document.getElementById("btnPortalEnterSudo");
  if (portalBtn) portalBtn.innerHTML = copy.portalBtn;

  setHtml("#boot-screen .tui-title", copy.bootTitle);
  setHtml("#kali-cli-mode-badge", copy.bootBadge);

  const initBtn = document.getElementById("init-btn");
  if (initBtn && !initBtn.disabled) initBtn.innerHTML = copy.bootBtn;

  const bootText = document.getElementById("boot-text");
  if (bootText && !window.__bootRunning) bootText.textContent = copy.bootStandbyText;

  const threadLabel = document.getElementById("kali-cli-status-label");
  if (threadLabel && !window.__bootRunning) threadLabel.textContent = copy.threadStandby;

  const telemMode = document.getElementById("kali-telemetry-mode");
  if (telemMode && !window.__bootRunning) telemMode.textContent = copy.telemetryStandby;

  const activeSpan = document.querySelector(".anim-2 span:last-child");
  if (activeSpan) activeSpan.textContent = copy.activeBadge;

  const textarea = document.getElementById("shopeeData");
  if (textarea) textarea.placeholder = copy.textareaPlaceholder;

  const submitBtn = document.getElementById("submitBtn");
  const btnText = document.getElementById("btnText");
  if (btnText && (!submitBtn || !submitBtn.disabled)) btnText.innerHTML = copy.executeLabel;

  setHtml(".analytics-header span", copy.analyticsHeader);
  setHtml(".hacker-footer-bar span", copy.footerBar);

  if (theme === "stitch") {
    setText("portal-shell-badge", "OHANA: MEMUAT");
    setText("portal-status-hint", "OHANA :: MENUNGGU OPERATOR");
  } else if (theme === "glass") {
    setText("portal-shell-badge", "SESSION: READY");
    setText("portal-status-hint", "WORKSPACE :: MENUNGGU OPERATOR");
  } else {
    setText("portal-shell-badge", DEFAULT_ROOT_COPY.portalShellBadge);
    setText("portal-status-hint", DEFAULT_ROOT_COPY.portalHint);
  }
}

function syncThemeTextsEverywhere(theme = document.documentElement.getAttribute("data-theme") || "dark") {
  applyThemeCopy(theme);
  syncGlassAndMeterBars();

  const pack = THEME_LOG_LINES[theme] || THEME_LOG_LINES.root;
  const copy = getThemeCopySet(theme);

  const portalBox = document.getElementById("kaliSysWriterLines");
  if (portalBox && portalBox.dataset.renderedOnce === "1") {
    portalBox.innerHTML = pack.portal
      .map((item) => `<div class="kali-sys-line"><span class="${item.cls}">${escapeHtml(item.tag)}</span> <span style="color:#e2e8f0;">${escapeHtml(item.text)}</span></div>`)
      .join("");
  }

  const cliConsole = document.getElementById("kali-cli-console");
  if (cliConsole && !window.__bootRunning) {
    const firstCmd = cliConsole.querySelector(".termux-prompt-cmd span:last-child");
    const firstOut = cliConsole.querySelector(".tui-line[style*='padding-left']");
    if (firstCmd) firstCmd.textContent = pack.bootCmd;
    if (firstOut) firstOut.textContent = pack.bootOut;
  }

  const logText = document.getElementById("logText");
  if (logText && logText.dataset.isStandby !== "0") {
    logText.dataset.isStandby = "1";
    logText.innerHTML = formatTermuxLogLine(escapeHtml(copy.logStandby), copy.logPath);
  }
}

function setTheme(theme) {
  const validTheme = THEME_ORDER.includes(theme) ? theme : "dark";
  document.documentElement.setAttribute("data-theme", validTheme);
  localStorage.setItem("gudang_theme", validTheme);
  updateThemeButtonUI(validTheme);
  syncThemeTextsEverywhere(validTheme);
}
function cycleTheme() {
  const currentTheme = document.documentElement.getAttribute("data-theme") || "dark";
  setTheme(THEME_ORDER[(THEME_ORDER.indexOf(currentTheme) + 1) % THEME_ORDER.length]);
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
    if (thumbEl) { thumbEl.style.transform = "translateX(66px)"; thumbEl.style.background = "linear-gradient(135deg, #7dd3fc, #c084fc)"; thumbEl.innerHTML = '<i class="fa-solid fa-gem" style="font-size: 10px; color: #0f172a;"></i>'; }
  } else {
    if (labelEl) labelEl.textContent = "Dark";
    if (thumbEl) { thumbEl.style.transform = "translateX(0px)"; thumbEl.style.background = "#38bdf8"; thumbEl.innerHTML = '<i class="fa-solid fa-moon" style="font-size: 11px; color: #070b14;"></i>'; }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const portalBox = document.getElementById("kaliSysWriterLines");
  if (portalBox) portalBox.dataset.renderedOnce = "1";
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
        const c = clampPosition(pos.left, pos.top);
        mascot.style.left = `${c.left}px`; mascot.style.top = `${c.top}px`; mascot.style.right = "auto"; mascot.style.bottom = "auto";
      }
    }
  } catch (e) {}

  mascot.addEventListener("pointerdown", (e) => {
    if (document.documentElement.getAttribute("data-theme") !== "stitch") return;
    isPointerDown = true; hasMoved = false; startX = e.clientX; startY = e.clientY;
    const rect = mascot.getBoundingClientRect();
    originLeft = rect.left; originTop = rect.top;
    mascot.classList.add("is-dragging");
    try { mascot.setPointerCapture(e.pointerId); } catch (err) {}
  });
  mascot.addEventListener("pointermove", (e) => {
    if (!isPointerDown) return;
    if (Math.hypot(e.clientX - startX, e.clientY - startY) > 6) hasMoved = true;
    if (hasMoved) {
      const c = clampPosition(originLeft + (e.clientX - startX), originTop + (e.clientY - startY));
      mascot.style.left = `${c.left}px`; mascot.style.top = `${c.top}px`; mascot.style.right = "auto"; mascot.style.bottom = "auto";
    }
  });
  function finishDrag(e) {
    if (!isPointerDown) return;
    isPointerDown = false; mascot.classList.remove("is-dragging");
    try { if (e && e.pointerId !== undefined) mascot.releasePointerCapture(e.pointerId); } catch (err) {}
    if (hasMoved) {
      const rect = mascot.getBoundingClientRect();
      const c = clampPosition(rect.left, rect.top);
      localStorage.setItem(STORAGE_POS_KEY, JSON.stringify(c));
    }
  }
  mascot.addEventListener("pointerup", finishDrag);
  mascot.addEventListener("pointercancel", finishDrag);
});

// ==========================================
// 🛡️ OPERATOR SHIFT, LOG, PROSES DATA & MODAL
// ==========================================
const operatorsProfile = { "DWI": { id: "GDN-003", name: "DWI", photo: "" }, "ERIKA": { id: "GDN-004", name: "ERIKA", photo: "" } };

function setOperatorProfile(namaOperator) {
  const elName = document.getElementById("operatorName"), elId = document.getElementById("operatorId"), elAvatarBox = document.getElementById("operatorAvatarBox"), settingBtn = document.getElementById("settingBtn");
  if (!namaOperator) {
    if (elName) elName.innerText = "---";
    if (elId) elId.innerText = "ID: ---";
    if (elAvatarBox) { elAvatarBox.innerHTML = '<i class="fa-solid fa-lock"></i>'; elAvatarBox.style.background = "rgba(239, 68, 68, 0.2)"; elAvatarBox.style.color = "#ef4444"; }
    if (settingBtn) { settingBtn.disabled = true; settingBtn.style.opacity = "0.5"; }
    return;
  }
  if (settingBtn) { settingBtn.disabled = false; settingBtn.style.opacity = "1"; }
  const cleanName = namaOperator.toUpperCase(), profile = operatorsProfile[cleanName] || { id: "GDN-999", name: namaOperator, photo: "" };
  if (elName) elName.innerText = profile.name;
  if (elId) elId.innerText = `ID: ${profile.id}`;
  if (elAvatarBox) { elAvatarBox.style.color = ""; elAvatarBox.innerHTML = profile.name.slice(0, 2).toUpperCase(); elAvatarBox.style.background = "rgba(56, 189, 248, 0.3)"; }
}

function verifyOperatorLogin() {
  const inputEl = document.getElementById("inputOperatorKey");
  if (!inputEl) return;
  const inputVal = inputEl.value.trim().toUpperCase(), errorMsg = document.getElementById("loginErrorMsg"), alertBox = document.getElementById("loginAlertBox"), modal = document.getElementById("loginModal");
  const activeShiftOperator = (typeof window.getActiveOperator === "function" ? window.getActiveOperator() : "DWI") || "DWI";
  const activeProfile = operatorsProfile[activeShiftOperator];
  if ((inputVal === activeShiftOperator) || (activeProfile && inputVal === activeProfile.id)) {
    localStorage.setItem("gudang_active_operator", JSON.stringify({ name: activeShiftOperator, loginTime: Date.now() }));
    if (errorMsg) errorMsg.style.display = "none";
    if (alertBox) { alertBox.innerHTML = `<i class="fa-solid fa-circle-check"></i> <span>Verifikasi Berhasil! Selamat Bertugas, ${activeShiftOperator}!</span>`; alertBox.style.top = "0px"; }
    setOperatorProfile(activeShiftOperator);
    setTimeout(() => { if (modal) { modal.style.opacity = "0"; setTimeout(() => { modal.style.display = "none"; }, 300); } }, 1000);
  } else if (errorMsg) { errorMsg.textContent = "Access Denied! Harap masukkan operator yang valid"; errorMsg.style.display = "block"; }
}

function updateRowCounter() {
  const textarea = document.getElementById("shopeeData"), rowCounter = document.getElementById("rowCounter");
  if (!textarea || !rowCounter) return;
  const lines = textarea.value.split("\n").filter(l => l.trim() !== "");
  if (lines.length === 0) { rowCounter.innerHTML = '<i class="fa-solid fa-chart-bar" style="margin-right: 5px; color: #38bdf8;"></i> 0 baris data'; return; }
  let spx = 0, tts = 0;
  lines.forEach(raw => {
    const line = raw.trim(), up = line.toUpperCase();
    if (/^\d{6}[A-Z0-9]{8}$/i.test(line)) spx++;
    else if (up.startsWith("JY") || up.startsWith("TG") || up.startsWith("GTL") || up.includes("TIKTOK")) tts++;
  });
  rowCounter.innerHTML = (spx || tts)
    ? `<i class="fa-solid fa-chart-bar" style="margin-right: 5px; color: #38bdf8;"></i> ${lines.length.toLocaleString()} baris <span style="font-size:11.5px;opacity:0.85;">(Shopee: ${spx} | TikTok: ${tts})</span>`
    : `<i class="fa-solid fa-chart-bar" style="margin-right: 5px; color: #38bdf8;"></i> ${lines.length.toLocaleString()} baris data`;
}

document.addEventListener("DOMContentLoaded", () => {
  const textarea = document.getElementById("shopeeData");
  if (textarea) ["input", "keyup", "paste"].forEach(ev => textarea.addEventListener(ev, () => setTimeout(updateRowCounter, 40)));
});

function renderDotsLoaderHtml(labelText, color = "#34d399") {
  return `<span class="loading-fade-text">${labelText}</span><span class="bouncing-dots" style="color:${color};"><span></span><span></span><span></span></span>`;
}
function escapeHtml(str) {
  return String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function formatTermuxLogLine(messageHtml, pathLabel) {
  const timeStr = new Date().toLocaleTimeString("id-ID", { hour12: false });
  const t = document.documentElement.getAttribute("data-theme") || "dark";
  const ps1 = t === "stitch" ? "OHANA@626" : (t === "glass" ? "WORKSPACE" : "ROOT@NOVAN");
  const resolvedPath = pathLabel || (t === "stitch" ? "~/ohana-gudang" : (t === "glass" ? "~/workspace" : "~/proses-data"));
  return `
    <div class="termux-log-block">
      <div class="termux-log-header">
        <span class="termux-log-ps1">[${ps1}]-[${resolvedPath}]</span>
        <span class="termux-log-time">[${timeStr}]</span>
      </div>
      <div class="termux-log-body">
        <span class="termux-log-chev">&gt;&gt;&gt;</span>
        <span>${messageHtml}</span>
      </div>
    </div>
  `;
}

function countChannelsInRaw(rawText) {
  let spx = 0, tts = 0;
  String(rawText || "").split("\n").forEach(raw => {
    const line = raw.trim(), up = line.toUpperCase();
    if (!line) return;
    if (/^\d{6}[A-Z0-9]{8}$/i.test(line)) spx++;
    else if (up.startsWith("JY") || up.startsWith("TG") || up.startsWith("GTL") || up.includes("TIKTOK")) tts++;
  });
  return { spx, tts };
}

async function processData() {
  const guardStatus = checkGasCycleGuard();
  if (!guardStatus.allowed) { triggerGasCycleBlock(guardStatus, "EXECUTE"); return; }
  const textarea = document.getElementById("shopeeData"), rowCounter = document.getElementById("rowCounter");
  if (!textarea) return;
  const shopeeData = textarea.value.trim();
  const btn = document.getElementById("submitBtn"), btnText = document.getElementById("btnText"), logDiv = document.getElementById("log"), logTextSpan = document.getElementById("logText");
  if (!shopeeData) { showCustomAlert("Silakan paste data Shopee & TikTok terlebih dahulu ya!", ""); return; }

  const channelCounts = countChannelsInRaw(shopeeData);
  const copy = getThemeCopySet(document.documentElement.getAttribute("data-theme") || "dark");
  if (btn) btn.disabled = true;
  if (btnText) btnText.innerHTML = renderDotsLoaderHtml("Memproses", "#34d399");
  if (logDiv) logDiv.style.display = "block";
  if (logTextSpan) {
    logTextSpan.dataset.isStandby = "0";
    logTextSpan.innerHTML = formatTermuxLogLine("Menghubungkan ke Cloud Database Google Drive...", copy.logPath);
  }
  scrollLogToBottom(logDiv);

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 120000);
    const response = await fetch(WEB_APP_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ shopeeData, cyclePeriod: guardStatus.period }),
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    const res = JSON.parse(await response.text());
    if (res.status === "success") {
      if (logTextSpan) logTextSpan.innerHTML += formatTermuxLogLine("Respon sukses diterima dari server pusat.", copy.logPath);
      scrollLogToBottom(logDiv);
      const now = new Date();
      const formattedSyncTime = `${now.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })} - ${now.toLocaleTimeString("id-ID", { hour12: false })} WIB`;
      localStorage.setItem("gudang_last_sync", formattedSyncTime);
      updateLastSyncDisplay(formattedSyncTime);
      const messageLines = res.message ? res.message.split("\n").filter(Boolean) : [];
      const processedCount = Number(res.processedCount ?? res.total ?? messageLines.length);
      textarea.value = "";
      if (rowCounter) rowCounter.innerHTML = '<i class="fa-solid fa-chart-bar" style="margin-right: 5px; color: #38bdf8;"></i> 0 baris data';
      playSuccessSound();
      addCumulativeTotal(processedCount);
      recordAnalyticsData(processedCount, res.skuStats, channelCounts);
      currentDownloadUrl = res.downloadUrl || res.fileUrl || res.spreadsheetUrl || "";
      window.globalServerResponse = res;
      setTimeout(() => {
        const modalKonfirmasi = document.getElementById("modalKonfirmasi");
        if (modalKonfirmasi) modalKonfirmasi.style.display = "flex";
        else showCustomAlert(res.message || "Transaksi selesai.", currentDownloadUrl);
      }, 900);
    } else throw new Error(res.message || "Gagal memproses.");
  } catch (error) {
    if (logTextSpan) logTextSpan.innerHTML += formatTermuxLogLine("Error: " + escapeHtml(error.message), copy.logPath);
    scrollLogToBottom(logDiv);
    showCustomAlert("Terjadi Kesalahan: " + error.message, "");
  }
  if (btn) btn.disabled = false;
  if (btnText) btnText.innerHTML = copy.executeLabel;
}

function showCustomAlert(message, downloadUrl) {
  currentDownloadUrl = downloadUrl || "";
  const msgEl = document.getElementById("customAlertMessage");
  if (msgEl) msgEl.innerText = message || "";
  const downloadBtn = document.getElementById("downloadBtn");
  if (downloadBtn) { downloadBtn.disabled = false; downloadBtn.style.display = (downloadUrl && downloadUrl.trim() !== "") ? "flex" : "none"; }
  const modal = document.getElementById("customAlertModal");
  if (modal) modal.style.display = "flex";
}
function closeCustomAlert() { const modal = document.getElementById("customAlertModal"); if (modal) modal.style.display = "none"; }

async function downloadExcelWithProgress() {
  const targetUrl = currentDownloadUrl || (window.globalServerResponse && window.globalServerResponse.downloadUrl) || "";
  if (!targetUrl) { closeCustomAlert(); return; }
  const downloadBtn = document.getElementById("downloadBtn");
  const bar = document.getElementById("downloadProgressBar");
  if (downloadBtn) downloadBtn.disabled = true;
  if (bar) bar.style.width = "45%";
  try {
    const res = await fetch(targetUrl);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (bar) bar.style.width = "85%";
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `TRANSAKSI GUDANG ${getTodayDateKey()}.xlsx`;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    if (bar) bar.style.width = "100%";
    closeCustomAlert();
  } catch (err) {
    showCustomToastNotification("Gagal mengunduh file: " + err.message, "#ef4444");
  } finally {
    if (downloadBtn) downloadBtn.disabled = false;
    setTimeout(() => { if (bar) bar.style.width = "0%"; }, 400);
  }
}

const fadeTexts = [
  "📦 SISTEM MANAJEMEN GUDANG ONLINE",
  "📑 Scan Resi atau No Transaksi dengan Cepat & Akurat",
  "⚡ Fitur Auto-Expand Baris & Konversi TikTok Aktif",
  "💻 Database Cloud Teroptimasi & Aman"
];
let fadeIndex = 0, rotatorInterval = null;
function initTextFadeRotator() {
  const textEl = document.getElementById("rotating-text");
  if (!textEl) return;
  if (rotatorInterval) clearInterval(rotatorInterval);
  textEl.textContent = fadeTexts[fadeIndex];
  rotatorInterval = setInterval(() => {
    textEl.style.opacity = 0;
    setTimeout(() => { fadeIndex = (fadeIndex + 1) % fadeTexts.length; textEl.textContent = fadeTexts[fadeIndex]; textEl.style.opacity = 1; }, 500);
  }, 4500);
}

function updateLastSyncDisplay(timeString) {
  const el = document.getElementById("last-sync-text");
  if (el) { el.textContent = timeString || "Belum ada"; el.style.color = timeString ? "#38bdf8" : "#e2e8f0"; }
}
function playSuccessSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.frequency.setValueAtTime(523.25, ctx.currentTime); osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.1);
    g.gain.setValueAtTime(0.1, ctx.currentTime); osc.connect(g); g.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + 0.25);
    osc.onended = () => ctx.close().catch(() => {});
  } catch (e) {}
}
function getCumulativeTotal() { return parseInt(localStorage.getItem("gudang_total_alltime") || "0", 10); }
function addCumulativeTotal(n) { localStorage.setItem("gudang_total_alltime", getCumulativeTotal() + Number(n || 0)); renderCumulativeCounter(); }
function renderCumulativeCounter() {
  const badge = document.getElementById("dailyCounterBadge");
  if (badge) badge.innerHTML = `<i class="fa-solid fa-box-archive" style="margin-right: 5px; color: #38bdf8;"></i> Total: ${getCumulativeTotal().toLocaleString()} paket`;
}

document.addEventListener("DOMContentLoaded", () => {
  renderCumulativeCounter();
  const savedLastSync = localStorage.getItem("gudang_last_sync");
  if (savedLastSync) updateLastSyncDisplay(savedLastSync);
  const savedSession = localStorage.getItem("gudang_active_operator"), modal = document.getElementById("loginModal");
  if (savedSession) {
    try {
      const s = JSON.parse(savedSession);
      if (s && operatorsProfile[s.name]) { setOperatorProfile(s.name); if (modal) modal.style.display = "none"; return; }
    } catch (e) {}
  }
  if (modal) modal.style.display = "flex";
  setOperatorProfile();
});

function pilihYaPending() {
  const k = document.getElementById("modalKonfirmasi"), i = document.getElementById("modalInputPending");
  if (k) k.style.display = "none"; if (i) i.style.display = "flex";
}
function selesaiDanDownload() {
  const i = document.getElementById("modalInputPending"); if (i) i.style.display = "none";
  showCustomAlert((window.globalServerResponse && window.globalServerResponse.message) || "Selesai.", currentDownloadUrl);
}
async function kirimAksiPendingCancel(actionType) {
  const guardStatus = checkGasCycleGuard();
  if (!guardStatus.allowed) { triggerGasCycleBlock(guardStatus, `ACTION_${actionType.toUpperCase()}`); return; }
  const inputEl = document.getElementById("inputNoTrx"), noTransaksi = inputEl ? inputEl.value.trim() : "";
  if (!noTransaksi) return;
  const btnP = document.getElementById("btnSetPending"), btnC = document.getElementById("btnSetCancel");
  if (btnP) btnP.disabled = true;
  if (btnC) btnC.disabled = true;
  try {
    const response = await fetch(WEB_APP_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: actionType, noTransaksi, cyclePeriod: guardStatus.period }) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const res = JSON.parse(await response.text());
    if (res.status === "success") {
      const listLog = document.getElementById("listLogPending");
      if (listLog) listLog.innerHTML += `<li><b>[${actionType.toUpperCase()}]</b> ${escapeHtml(noTransaksi)}</li>`;
      if (inputEl) inputEl.value = "";
    } else throw new Error(res.message || "Gagal memperbarui status.");
  } catch (err) {
    showCustomToastNotification("Gagal kirim aksi: " + err.message, "#ef4444");
  } finally {
    if (btnP) btnP.disabled = false;
    if (btnC) btnC.disabled = false;
  }
}

function openDeveloperModal() { const m = document.getElementById("developerModal"); if (m) m.style.setProperty("display", "flex", "important"); }
function closeDeveloperModal() { const m = document.getElementById("developerModal"); if (m) m.style.setProperty("display", "none", "important"); }

async function ambilDanPasteRekapan(btn) {
  if (btn) btn.disabled = true;
  try {
    const res = await (await fetch(SCRIPT_URL_REKAPAN)).json();
    const ta = document.getElementById("shopeeData");
    if (ta && Array.isArray(res.transactions)) { ta.value = res.transactions.join("\n"); updateRowCounter(); }
  } finally { if (btn) btn.disabled = false; }
}
async function refreshAplikasi() { window.location.reload(); }

function renderGasCycleMetaUI(customAlertMsg = "") {
  const status = checkGasCycleGuard();
  const periodEl = document.getElementById("gas-cycle-period-badge"), prevEl = document.getElementById("gas-cycle-prev-url"), alertEl = document.getElementById("gas-cycle-lock-alert");
  if (periodEl) periodEl.textContent = `PERIODE: ${status.period} ${status.allowed ? "[UNLOCKED]" : "[LOCKED]"}`;
  if (prevEl) prevEl.textContent = status.prevUrl || "-";
  if (alertEl) { const txt = customAlertMsg || (!status.allowed ? getThemeLockMessage("CYCLE_LOCK") : ""); alertEl.textContent = txt; alertEl.style.display = txt ? "block" : "none"; }
}
function bukaModalGas(customAlertMsg = "") {
  ensureGasCycleBaseline();
  const modal = document.getElementById("modal-gas-config"), input = document.getElementById("input-gas-url");
  if (modal && input) { input.value = getGasUrl(); renderGasCycleMetaUI(customAlertMsg); setGasCancelButtonLocked(needsDay26GasLock()); modal.style.display = "flex"; }
}
function tutupModalGas() { if (needsDay26GasLock()) return; const m = document.getElementById("modal-gas-config"); if (m) m.style.display = "none"; }
async function simpanGasUrl() {
  const input = document.getElementById("input-gas-url"); if (!input) return;
  const newUrl = input.value.trim(); if (!isValidGasUrl(newUrl)) return;
  const oldUrl = getGasUrl(), period = getGasCyclePeriod();
  localStorage.setItem(GAS_STORAGE_KEYS.PREV_URL, oldUrl);
  localStorage.setItem(GAS_STORAGE_KEYS.URL, newUrl);
  localStorage.setItem(GAS_STORAGE_KEYS.CYCLE_PERIOD, period);
  localStorage.setItem(GAS_STORAGE_KEYS.LOCKED_FOR_CYCLE, "true");
  localStorage.setItem(GAS_DATE_UNLOCKED_KEY, getTodayDateKey());
  localStorage.setItem("GUDANG_REFRESH_BYPASS", "true");
  try { await fetch(FIREBASE_CONFIG_URL, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(newUrl) }); } catch (e) {}
  window.location.reload();
}
function clearGasInput() { const i = document.getElementById("input-gas-url"); if (i) { i.value = ""; i.focus(); } }

function showCustomToastNotification(message, borderColor = "#38bdf8") {
  let container = document.getElementById("global-toast-wrapper");
  if (!container) { container = document.createElement("div"); container.id = "global-toast-wrapper"; container.style.cssText = "position:fixed;top:25px;left:0;width:100%;display:flex;justify-content:center;z-index:2147483647;pointer-events:none;"; document.body.appendChild(container); }
  container.innerHTML = `<div style="background:rgba(15,23,42,0.96);border:2px solid ${borderColor};color:#f8fafc;padding:12px 22px;border-radius:12px;font-family:monospace;font-size:13.5px;">${escapeHtml(message)}</div>`;
  setTimeout(() => { if (container) container.innerHTML = ""; }, 3200);
}

let hackerPopupTimer = null;
function showHackerPopup(customText) {
  const popup = document.getElementById("nx-hacker-popup"), textEl = document.getElementById("nx-hacker-popup-text");
  if (!popup || !textEl) return;
  const copy = getThemeCopySet(document.documentElement.getAttribute("data-theme") || "dark");
  const msg = customText || copy.popupMsg;
  if (hackerPopupTimer) clearTimeout(hackerPopupTimer);
  popup.style.display = "block";
  requestAnimationFrame(() => { popup.style.opacity = "1"; popup.style.transform = "translate(-50%, 0) scale(1)"; });
  textEl.textContent = "";
  let idx = 0;
  function step() {
    if (idx < msg.length) { textEl.textContent += msg.charAt(idx++); hackerPopupTimer = setTimeout(step, 26); }
  }
  hackerPopupTimer = setTimeout(step, 180);
}

// ==========================================
// 📊 ANALYTICS
// ==========================================
const ANALYTICS_STORAGE_KEY = "gudang_analytics_v1";
let warehouseChartInstance = null;
function getAnalyticsStore() {
  try { const r = JSON.parse(localStorage.getItem(ANALYTICS_STORAGE_KEY) || "{}"); return { daily: r.daily || {}, skus: r.skus || {} }; }
  catch (e) { return { daily: {}, skus: {} }; }
}
function recordAnalyticsData(batchCount, skuStats, meta = {}) {
  const store = getAnalyticsStore(), todayKey = getTodayDateKey();
  if (!store.daily[todayKey] || typeof store.daily[todayKey] === "number") store.daily[todayKey] = { total: 0, spx: 0, tts: 0, pending: 0, cancel: 0 };
  store.daily[todayKey].total += Number(batchCount || 0);
  store.daily[todayKey].spx += Number(meta.spx || 0);
  store.daily[todayKey].tts += Number(meta.tts || 0);
  store.daily[todayKey].pending += Number(meta.pending || 0);
  store.daily[todayKey].cancel += Number(meta.cancel || 0);
  localStorage.setItem(ANALYTICS_STORAGE_KEY, JSON.stringify(store));
  renderAnalyticsDashboard();
}
function toggleAnalyticsPanel() {
  const body = document.getElementById("analytics-body");
  if (body) body.style.display = (body.style.display === "none") ? "flex" : "none";
}
function renderAnalyticsDashboard() {
  const store = getAnalyticsStore(), todayKey = getTodayDateKey();
  const d = typeof store.daily[todayKey] === "object" ? store.daily[todayKey] : { total: 0, spx: 0, tts: 0, pending: 0, cancel: 0 };
  const k1 = document.getElementById("kpi-today-total"), k2 = document.getElementById("kpi-channel-split"), k3 = document.getElementById("kpi-issue-count");
  if (k1) k1.textContent = Number(d.total || 0).toLocaleString();
  if (k2) k2.textContent = `${d.spx || 0} / ${d.tts || 0}`;
  if (k3) k3.textContent = `${d.pending || 0} / ${d.cancel || 0}`;
  const canvasEl = document.getElementById("warehouseTrendChart");
  if (canvasEl && typeof Chart !== "undefined") {
    const labels = [], spx = [], tts = [];
    for (let i = 6; i >= 0; i--) {
      const dt = new Date(); dt.setDate(dt.getDate() - i);
      const k = getTodayDateKey(dt), e = store.daily[k];
      labels.push(dt.toLocaleDateString("id-ID", { weekday: "short" }));
      spx.push(e && typeof e === "object" ? Number(e.spx || 0) : 0);
      tts.push(e && typeof e === "object" ? Number(e.tts || 0) : 0);
    }
    if (warehouseChartInstance) warehouseChartInstance.destroy();
    warehouseChartInstance = new Chart(canvasEl, {
      type: "bar",
      data: { labels, datasets: [{ label: "SPX", data: spx, backgroundColor: "#38bdf8" }, { label: "TTS", data: tts, backgroundColor: "#4ade80" }] },
      options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
    });
  }
}
window.loadAnalyticsDashboard = renderAnalyticsDashboard;
document.addEventListener("DOMContentLoaded", renderAnalyticsDashboard);

// ==========================================
// 🐾 AMBIENT PALETTE (TERMASUK GLASS)
// ==========================================
const NX_AMBIENT_KEY = "gudang_ambient_mode";
let nxAmbientCanvas = null, nxAmbientCtx = null, nxAmbientRaf = null, nxAmbientMode = "matrix", nxLastFrameAt = 0;
let nxMatrixDrops = [], nxMatrixSpeeds = [], nxDewDrops = [], nxDewStreaks = [], nxPawPrints = [], nxPawWalker = null, nxPawSpawnAccum = 0;

const MATRIX_THEME_PALETTE = {
  dark:   { tail: "rgba(21,128,61,0.52)", body: "rgba(34,197,94,0.90)", head: "rgba(220,252,231,1)", opacity: "0.38", blend: "screen", mask: "radial-gradient(ellipse 74% 46% at 50% 56%, rgba(0,0,0,0.34) 0%, rgba(0,0,0,1) 100%)" },
  light:  { tail: "rgba(20,83,45,0.42)", body: "rgba(21,128,61,0.80)", head: "rgba(22,163,74,0.98)", opacity: "0.26", blend: "multiply", mask: "radial-gradient(ellipse 74% 46% at 50% 56%, rgba(0,0,0,0.32) 0%, rgba(0,0,0,1) 100%)" },
  stitch: { tail: "rgba(6,95,70,0.48)", body: "rgba(52,211,153,0.88)", head: "rgba(209,250,229,0.98)", opacity: "0.32", blend: "screen", mask: "radial-gradient(ellipse 74% 46% at 50% 56%, rgba(0,0,0,0.34) 0%, rgba(0,0,0,1) 100%)" },
  glass:  { tail: "rgba(125,211,252,0.22)", body: "rgba(186,230,253,0.45)", head: "rgba(248,250,252,0.85)", opacity: "0.22", blend: "screen", mask: "radial-gradient(ellipse 80% 58% at 50% 52%, rgba(0,0,0,0.20) 0%, rgba(0,0,0,0.75) 100%)" }
};

const DEW_THEME_PALETTE = {
  dark:   { rim: "rgba(186,230,253,0.55)", fill: "rgba(125,211,252,0.14)", highlight: "rgba(240,249,255,0.92)", trail: "rgba(148,163,184,0.22)", opacity: "0.75", blend: "screen", mask: "radial-gradient(ellipse 78% 52% at 50% 55%, rgba(0,0,0,0.45) 0%, rgba(0,0,0,1) 100%)" },
  light:  { rim: "rgba(2,132,199,0.35)", fill: "rgba(186,230,253,0.28)", highlight: "rgba(255,255,255,0.85)", trail: "rgba(100,116,139,0.18)", opacity: "0.65", blend: "normal", mask: "radial-gradient(ellipse 78% 52% at 50% 55%, rgba(0,0,0,0.42) 0%, rgba(0,0,0,1) 100%)" },
  stitch: { rim: "rgba(125,211,252,0.52)", fill: "rgba(244,114,182,0.12)", highlight: "rgba(255,255,255,0.92)", trail: "rgba(186,230,253,0.24)", opacity: "0.72", blend: "screen", mask: "radial-gradient(ellipse 78% 52% at 50% 55%, rgba(0,0,0,0.45) 0%, rgba(0,0,0,1) 100%)" },
  glass:  { rim: "rgba(224,242,254,0.48)", fill: "rgba(125,211,252,0.10)", highlight: "rgba(255,255,255,0.88)", trail: "rgba(186,230,253,0.18)", opacity: "0.52", blend: "screen", mask: "radial-gradient(ellipse 82% 60% at 50% 52%, rgba(0,0,0,0.26) 0%, rgba(0,0,0,0.80) 100%)" }
};

function getActiveAmbientTheme() {
  const t = document.documentElement.getAttribute("data-theme") || "dark";
  return MATRIX_THEME_PALETTE[t] ? t : "dark";
}
function getEffectiveAmbientMode() {
  if (nxAmbientMode === "off") return "off";
  if (getActiveAmbientTheme() === "stitch") return "paws";
  return nxAmbientMode;
}
function seedMatrixDrops(w) {
  const cols = Math.floor(w / 16);
  nxMatrixDrops = Array.from({ length: Math.max(1, cols) }, () => Math.random() * -45);
  nxMatrixSpeeds = Array.from({ length: Math.max(1, cols) }, () => 0.35 + Math.random() * 0.55);
}
function seedDewDrops(w, h) {
  const count = Math.min(110, Math.max(40, Math.floor((w * h) / 21000)));
  nxDewDrops = Array.from({ length: count }, () => ({ x: Math.random() * w, y: Math.random() * h, r: 1.6 + Math.random() * 5.8, vy: 0, vx: 0, sliding: false, slideChance: 0.002, alpha: 0.55 + Math.random() * 0.35, wobble: Math.random() * 6.28 }));
  nxDewStreaks = [];
}
function initPawWalker(w, h) {
  nxPawWalker = { x: w * 0.5, y: h * 0.5, angle: Math.random() * 6.28, side: 1, stepsLeft: 8, size: 13, tone: "blue" };
  nxPawPrints = []; nxPawSpawnAccum = 0;
}
function ensureAmbientCanvas() {
  if (nxAmbientCanvas) return nxAmbientCanvas;
  const c = document.createElement("canvas");
  c.id = "nx-ambient-canvas";
  c.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483640;opacity:0;";
  document.body.appendChild(c);
  nxAmbientCanvas = c; nxAmbientCtx = c.getContext("2d");
  const resize = () => { c.width = window.innerWidth; c.height = window.innerHeight; seedMatrixDrops(c.width); seedDewDrops(c.width, c.height); initPawWalker(c.width, c.height); };
  resize(); window.addEventListener("resize", resize);
  return c;
}
function applyAmbientThemeStyle() {
  if (!nxAmbientCanvas) return;
  const theme = getActiveAmbientTheme(), eff = getEffectiveAmbientMode();
  if (eff === "off") { nxAmbientCanvas.style.opacity = "0"; return; }
  if (eff === "paws") { nxAmbientCanvas.style.mixBlendMode = "normal"; nxAmbientCanvas.style.opacity = "0.75"; return; }
  const p = eff === "dew" ? DEW_THEME_PALETTE[theme] : MATRIX_THEME_PALETTE[theme];
  nxAmbientCanvas.style.mixBlendMode = p.blend; nxAmbientCanvas.style.opacity = p.opacity;
  nxAmbientCanvas.style.webkitMaskImage = p.mask; nxAmbientCanvas.style.maskImage = p.mask;
}
function drawAmbientFrame(now = performance.now()) {
  const eff = getEffectiveAmbientMode();
  if (eff === "off" || !nxAmbientCtx || !nxAmbientCanvas) { nxAmbientRaf = null; return; }
  const dtMs = nxLastFrameAt ? Math.min(100, Math.max(16, now - nxLastFrameAt)) : 16;
  nxLastFrameAt = now;
  const theme = getActiveAmbientTheme(), w = nxAmbientCanvas.width, h = nxAmbientCanvas.height;
  nxAmbientCtx.clearRect(0, 0, w, h);
  if (eff === "matrix") {
    const p = MATRIX_THEME_PALETTE[theme];
    nxAmbientCtx.font = "14px monospace";
    for (let i = 0; i < nxMatrixDrops.length; i++) {
      const y = nxMatrixDrops[i] * 14;
      nxAmbientCtx.fillStyle = p.head;
      nxAmbientCtx.fillText("01", i * 16, y);
      nxMatrixDrops[i] = (y > h + 40) ? Math.random() * -20 : nxMatrixDrops[i] + (nxMatrixSpeeds[i] || 0.5);
    }
  } else if (eff === "dew") {
    const p = DEW_THEME_PALETTE[theme];
    nxDewDrops.forEach(d => {
      d.y += d.sliding ? d.vy : 0;
      if (d.r > 4.2 && !d.sliding && Math.random() < d.slideChance) { d.sliding = true; d.vy = 1.4; }
      if (d.y > h + 20) { d.y = -10; d.sliding = false; }
      nxAmbientCtx.beginPath(); nxAmbientCtx.fillStyle = p.fill; nxAmbientCtx.arc(d.x, d.y, d.r, 0, Math.PI * 2); nxAmbientCtx.fill();
    });
  } else {
    nxPawSpawnAccum += dtMs;
    if (nxPawSpawnAccum > 360) {
      nxPawSpawnAccum = 0;
      nxPawWalker.angle += (Math.random() - 0.5) * 0.6;
      nxPawWalker.x = (nxPawWalker.x + Math.cos(nxPawWalker.angle) * 24 + w) % w;
      nxPawWalker.y = (nxPawWalker.y + Math.sin(nxPawWalker.angle) * 24 + h) % h;
      nxPawPrints.push({ x: nxPawWalker.x, y: nxPawWalker.y, alpha: 0.85 });
      if (nxPawPrints.length > 24) nxPawPrints.shift();
    }
    nxPawPrints.forEach(p => { p.alpha *= 0.992; nxAmbientCtx.fillStyle = `rgba(186,230,253,${p.alpha})`; nxAmbientCtx.beginPath(); nxAmbientCtx.arc(p.x, p.y, 7, 0, Math.PI * 2); nxAmbientCtx.fill(); });
  }
  nxAmbientRaf = requestAnimationFrame(drawAmbientFrame);
}
function setAmbientMode(mode) {
  nxAmbientMode = (mode === "off" || mode === "matrix" || mode === "dew") ? mode : "off";
  localStorage.setItem(NX_AMBIENT_KEY, nxAmbientMode);
  ensureAmbientCanvas(); applyAmbientThemeStyle();
  if (nxAmbientRaf) cancelAnimationFrame(nxAmbientRaf);
  if (getEffectiveAmbientMode() !== "off") nxAmbientRaf = requestAnimationFrame(drawAmbientFrame);
}
document.addEventListener("DOMContentLoaded", () => {
  setAmbientMode(localStorage.getItem(NX_AMBIENT_KEY) || "matrix");
  new MutationObserver(() => setAmbientMode(nxAmbientMode)).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
});
