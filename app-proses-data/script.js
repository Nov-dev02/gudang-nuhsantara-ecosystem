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
if (!Object.getOwnPropertyDescriptor(window, "WEB_APP_URL")) {
  Object.defineProperty(window, "WEB_APP_URL", { get: function() { return getGasUrl(); }, configurable: true });
}

async function syncGasUrlFromCloud() {
  ensureGasCycleBaseline();
  try {
    const res = await fetch(`${FIREBASE_CONFIG_URL}?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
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
window.applyThemeCopy = applyThemeCopy;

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
window.setTheme = setTheme;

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
    const rawText = await response.text();
    const res = JSON.parse(rawText);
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
    const resp = await fetch(SCRIPT_URL_REKAPAN);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const res = await resp.json();
    const ta = document.getElementById("shopeeData");
    if (ta && Array.isArray(res.transactions)) { ta.value = res.transactions.join("\n"); updateRowCounter(); }
  } catch (err) {
    showCustomToastNotification("Gagal sync rekapan: " + err.message, "#ef4444");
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
  const newUrl = input.value.trim();
  if (!isValidGasUrl(newUrl)) { showCustomToastNotification("Format URL GAS tidak valid!", "#ef4444"); return; }
  const oldUrl = getGasUrl(), period = getGasCyclePeriod();
  localStorage.setItem(GAS_STORAGE_KEYS.PREV_URL, oldUrl);
  localStorage.setItem(GAS_STORAGE_KEYS.URL, newUrl);
  localStorage.setItem(GAS_STORAGE_KEYS.CYCLE_PERIOD, period);
  localStorage.setItem(GAS_STORAGE_KEYS.LOCKED_FOR_CYCLE, "true");
  localStorage.setItem(GAS_DATE_UNLOCKED_KEY, getTodayDateKey());
  localStorage.setItem("GUDANG_REFRESH_BYPASS", "true");
  try { await fetch(FIREBASE_CONFIG_URL, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(newUrl) }); } catch (e) {}
  setGasCancelButtonLocked(false);
  const modal = document.getElementById("modal-gas-config"); if (modal) modal.style.display = "none";
  showCustomToastNotification(`Link GAS diperbarui untuk periode ${period}!`, "#22c55e");
}
function clearGasInput() { const i = document.getElementById("input-gas-url"); if (i) { i.value = ""; i.focus(); } }

function showCustomToastNotification(msg, borderColor = "#38bdf8") {
  let c = document.getElementById("toast-container");
  if (!c) { c = document.createElement("div"); c.id = "toast-container"; document.body.appendChild(c); }
  const t = document.createElement("div");
  t.style.cssText = `background:rgba(15,23,42,0.96);color:#f8fafc;border:1px solid ${borderColor};padding:12px 18px;border-radius:10px;font-family:monospace;font-size:13px;box-shadow:0 10px 25px rgba(0,0,0,0.45);pointer-events:auto;`;
  t.textContent = msg;
  c.appendChild(t);
  setTimeout(() => { t.style.opacity = "0"; setTimeout(() => t.remove(), 300); }, 3200);
}

const NX_PIN_KEY = "NX_SUPER_PIN", NX_TOKEN_STORAGE_KEY = "NX_MASTER_TOKEN", DEFAULT_NX_PIN = "2026";
let nxCountdownInterval = null, nxSecretClickCount = 0, nxSecretClickTimer = null;

function bukaModalNxAdmin() {
  const m = document.getElementById("modal-nx-admin"), p = document.getElementById("nx-pin-step"), s = document.getElementById("nx-panel-step"), i = document.getElementById("inputNxPin"), e = document.getElementById("nxPinError");
  if (!m) return;
  if (p) p.style.display = "block"; if (s) s.style.display = "none"; if (e) e.style.display = "none";
  if (i) { i.value = ""; setTimeout(() => i.focus(), 100); }
  m.style.display = "flex";
}
function tutupModalNxAdmin() { const m = document.getElementById("modal-nx-admin"); if (m) m.style.display = "none"; if (nxCountdownInterval) clearInterval(nxCountdownInterval); }
function verifikasiNxPin() {
  const i = document.getElementById("inputNxPin"), e = document.getElementById("nxPinError");
  if (!i) return;
  if (i.value.trim() === (localStorage.getItem(NX_PIN_KEY) || DEFAULT_NX_PIN)) {
    if (e) e.style.display = "none";
    document.getElementById("nx-pin-step").style.display = "none";
    document.getElementById("nx-panel-step").style.display = "block";
    renderNxPanelData();
  } else if (e) e.style.display = "block";
}
function renderNxPanelData() {
  const badge = document.getElementById("nxStatusBadge"), exp = document.getElementById("nxExpiryText"), cd = document.getElementById("nxCountdownText"), inp = document.getElementById("inputPanelNxToken");
  const raw = localStorage.getItem(NX_TOKEN_STORAGE_KEY) || (window.NX_GUARD && window.NX_GUARD.getToken ? window.NX_GUARD.getToken() : "") || "";
  if (inp) inp.value = raw;
  let expiryMs = null;
  if (raw.includes(".")) {
    try { const p = JSON.parse(atob(raw.split(".")[0].replace(/-/g, "+").replace(/_/g, "/"))); if (p && p.exp) expiryMs = Number(p.exp); } catch (e) {}
  }
  const update = () => {
    if (!expiryMs) { if (badge) { badge.textContent = "NO TOKEN"; badge.style.color = "#f59e0b"; } if (exp) exp.textContent = "Belum terpasang"; if (cd) cd.textContent = "-"; return; }
    const rem = expiryMs - Date.now();
    if (exp) exp.textContent = new Date(expiryMs).toLocaleString("id-ID");
    if (rem <= 0) { if (badge) { badge.textContent = "EXPIRED"; badge.style.color = "#ef4444"; } if (cd) cd.textContent = "00:00:00"; }
    else {
      if (badge) { badge.textContent = "AKTIF"; badge.style.color = "#22c55e"; }
      const d = Math.floor(rem / 86400000), h = Math.floor((rem % 86400000) / 3600000), m = Math.floor((rem % 3600000) / 60000), s = Math.floor((rem % 60000) / 1000);
      if (cd) cd.textContent = `${d}h ${h}j ${m}m ${s}d`;
    }
  };
  update(); if (nxCountdownInterval) clearInterval(nxCountdownInterval); nxCountdownInterval = setInterval(update, 1000);
}
function simpanTokenDariPanel() {
  const inp = document.getElementById("inputPanelNxToken"), tok = inp ? inp.value.trim() : "";
  if (!tok) return;
  localStorage.setItem(NX_TOKEN_STORAGE_KEY, tok);
  if (window.NX_GUARD && typeof window.NX_GUARD.setToken === "function") window.NX_GUARD.setToken(tok);
  renderNxPanelData();
  showCustomToastNotification("Token NX berhasil diperbarui!", "#22c55e");
}
function simulasiKunciSistem() { localStorage.removeItem(NX_TOKEN_STORAGE_KEY); tutupModalNxAdmin(); window.location.reload(); }

document.addEventListener("DOMContentLoaded", () => {
  const badge = document.querySelector(".status-badge.active");
  if (badge) {
    badge.style.cursor = "pointer";
    badge.addEventListener("click", () => {
      nxSecretClickCount++; clearTimeout(nxSecretClickTimer);
      if (nxSecretClickCount >= 5) { nxSecretClickCount = 0; bukaModalNxAdmin(); }
      else nxSecretClickTimer = setTimeout(() => { nxSecretClickCount = 0; }, 1200);
    });
  }
  const pinInput = document.getElementById("inputNxPin");
  if (pinInput) pinInput.addEventListener("keypress", (e) => { if (e.key === "Enter") verifikasiNxPin(); });
});

// =========================================================================
// 📊 ANALYTICS DASHBOARD + LEADERBOARD SKU
// =========================================================================
const ANALYTICS_STORAGE_KEY = "gn_analytics_history_v1";
const ANALYTICS_COLLAPSED_KEY = "gn_analytics_collapsed_v1";
let warehouseTrendChartInstance = null;

function getLastNDates(n = 7) {
  const out = [], now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const label = d.toLocaleDateString("id-ID", { day: "2-digit", month: "short" });
    out.push({ key, label });
  }
  return out;
}
function loadAnalyticsStore() {
  try {
    const parsed = JSON.parse(localStorage.getItem(ANALYTICS_STORAGE_KEY) || "{}");
    return { daily: parsed.daily || {}, skuFreq: parsed.skuFreq || {}, issues: parsed.issues || { pending: 0, cancel: 0 } };
  } catch (e) { return { daily: {}, skuFreq: {}, issues: { pending: 0, cancel: 0 } }; }
}
function saveAnalyticsStore(store) { try { localStorage.setItem(ANALYTICS_STORAGE_KEY, JSON.stringify(store)); } catch (e) {} }
function recordAnalyticsData(processedCount, skuStats, channelCounts) {
  const store = loadAnalyticsStore(), todayKey = getTodayDateKey();
  const prev = store.daily[todayKey] || { spx: 0, tts: 0, total: 0 };
  const spxAdd = Number(channelCounts?.spx || 0), ttsAdd = Number(channelCounts?.tts || 0);
  const totalAdd = Number(processedCount || (spxAdd + ttsAdd) || 0);
  store.daily[todayKey] = { spx: prev.spx + spxAdd, tts: prev.tts + ttsAdd, total: prev.total + totalAdd };
  if (skuStats && typeof skuStats === "object") {
    Object.entries(skuStats).forEach(([sku, qty]) => {
      const k = String(sku || "").trim();
      if (!k) return;
      store.skuFreq[k] = (Number(store.skuFreq[k]) || 0) + (Number(qty) || 1);
    });
  }
  saveAnalyticsStore(store); renderAnalyticsDashboard();
}
function recordIssueCount(type) {
  const store = loadAnalyticsStore();
  if (type === "pending") store.issues.pending = (Number(store.issues.pending) || 0) + 1;
  if (type === "cancel") store.issues.cancel = (Number(store.issues.cancel) || 0) + 1;
  saveAnalyticsStore(store); renderAnalyticsDashboard();
}
function toggleAnalyticsPanel(forceState) {
  const body = document.getElementById("analytics-body"), icon = document.getElementById("analytics-toggle-icon"), label = document.getElementById("analytics-toggle-label");
  if (!body) return;
  const isCollapsed = typeof forceState === "boolean" ? forceState : (body.style.display === "none");
  body.style.display = isCollapsed ? "flex" : "none";
  if (icon) icon.className = isCollapsed ? "fa-solid fa-chevron-up" : "fa-solid fa-chevron-down";
  if (label) label.innerHTML = `<i id="analytics-toggle-icon" class="${isCollapsed ? "fa-solid fa-chevron-up" : "fa-solid fa-chevron-down"}"></i> ${isCollapsed ? "SEMBUNYIKAN" : "TAMPILKAN"}`;
  try { localStorage.setItem(ANALYTICS_COLLAPSED_KEY, isCollapsed ? "0" : "1"); } catch (e) {}
}
function renderSkuLeaderboard(skuFreq) {
  const fastEl = document.getElementById("lb-fast-list"), slowEl = document.getElementById("lb-slow-list");
  if (!fastEl || !slowEl) return;
  const entries = Object.entries(skuFreq || {}).filter(([, c]) => Number(c) > 0);
  if (!entries.length) {
    fastEl.innerHTML = '<li style="color:#64748b;">Belum ada data eksekusi</li>';
    slowEl.innerHTML = '<li style="color:#64748b;">Belum ada data eksekusi</li>';
    return;
  }
  const sortedDesc = [...entries].sort((a, b) => b[1] - a[1]);
  const sortedAsc = [...entries].sort((a, b) => a[1] - b[1]);
  fastEl.innerHTML = sortedDesc.slice(0, 5).map(([sku, c]) => `<li><span class="termux-sku-tag-fast">${escapeHtml(sku)}</span> — ${c}x</li>`).join("");
  slowEl.innerHTML = sortedAsc.slice(0, 5).map(([sku, c]) => `<li><span class="termux-sku-tag-slow">${escapeHtml(sku)}</span> — ${c}x</li>`).join("");
}
function renderTrendChart(days, store) {
  const canvas = document.getElementById("warehouseTrendChart");
  if (!canvas || typeof Chart === "undefined") return;
  const labels = days.map(d => d.label);
  const spxData = days.map(d => Number(store.daily[d.key]?.spx || 0));
  const ttsData = days.map(d => Number(store.daily[d.key]?.tts || 0));
  if (warehouseTrendChartInstance) {
    warehouseTrendChartInstance.data.labels = labels;
    warehouseTrendChartInstance.data.datasets[0].data = spxData;
    warehouseTrendChartInstance.data.datasets[1].data = ttsData;
    warehouseTrendChartInstance.update();
    return;
  }
  warehouseTrendChartInstance = new Chart(canvas.getContext("2d"), {
    type: "line",
    data: {
      labels,
      datasets: [
        { label: "Shopee (SPX)", data: spxData, borderColor: "#38bdf8", backgroundColor: "rgba(56, 189, 248, 0.16)", tension: 0.35, fill: true, borderWidth: 2, pointRadius: 3 },
        { label: "TikTok (TTS)", data: ttsData, borderColor: "#4ade80", backgroundColor: "rgba(74, 222, 128, 0.12)", tension: 0.35, fill: true, borderWidth: 2, pointRadius: 3 }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { labels: { color: "#cbd5e1", font: { family: "JetBrains Mono, monospace", size: 11 } } } },
      scales: {
        x: { ticks: { color: "#94a3b8", font: { family: "JetBrains Mono, monospace", size: 10 } }, grid: { color: "rgba(148,163,184,0.12)" } },
        y: { beginAtZero: true, ticks: { color: "#94a3b8", precision: 0, font: { family: "JetBrains Mono, monospace", size: 10 } }, grid: { color: "rgba(148,163,184,0.12)" } }
      }
    }
  });
}
function renderAnalyticsDashboard() {
  const store = loadAnalyticsStore(), days = getLastNDates(7), today = store.daily[getTodayDateKey()] || { spx: 0, tts: 0, total: 0 };
  const totalEl = document.getElementById("kpi-today-total"), splitEl = document.getElementById("kpi-channel-split"), issueEl = document.getElementById("kpi-issue-count");
  if (totalEl) totalEl.textContent = Number(today.total || 0).toLocaleString();
  if (splitEl) splitEl.textContent = `${Number(today.spx || 0)} / ${Number(today.tts || 0)}`;
  if (issueEl) issueEl.textContent = `${Number(store.issues?.pending || 0)} / ${Number(store.issues?.cancel || 0)}`;
  renderTrendChart(days, store); renderSkuLeaderboard(store.skuFreq);
}
window.loadAnalyticsDashboard = renderAnalyticsDashboard;
document.addEventListener("DOMContentLoaded", () => {
  if (localStorage.getItem(ANALYTICS_COLLAPSED_KEY) === "1") toggleAnalyticsPanel(false);
  renderAnalyticsDashboard();
});

// =========================================================================
// 💻 POPUP HACKER + PARTICLE CANVAS
// =========================================================================
let nxPopupTimer = null, nxPopupTypeTimer = null;
function showHackerPopup() {
  const popup = document.getElementById("nx-hacker-popup"), textEl = document.getElementById("nx-hacker-popup-text");
  if (!popup || !textEl) return;
  const theme = document.documentElement.getAttribute("data-theme") || "dark";
  const message = getThemeCopySet(theme).popupMsg;
  clearTimeout(nxPopupTimer); clearTimeout(nxPopupTypeTimer);
  textEl.textContent = ""; popup.style.display = "block"; popup.style.opacity = "0";
  popup.style.transform = "translate(-50%, -14px) scale(0.96)";
  requestAnimationFrame(() => { popup.style.opacity = "1"; popup.style.transform = "translate(-50%, 0) scale(1)"; });
  let i = 0;
  function typeNext() {
    if (i < message.length) { textEl.textContent += message.charAt(i++); nxPopupTypeTimer = setTimeout(typeNext, 16); }
    else nxPopupTimer = setTimeout(hideHackerPopup, 14000);
  }
  typeNext();
}
function hideHackerPopup() {
  const popup = document.getElementById("nx-hacker-popup");
  if (!popup) return;
  clearTimeout(nxPopupTypeTimer);
  popup.style.opacity = "0"; popup.style.transform = "translate(-50%, -12px) scale(0.96)";
  setTimeout(() => { popup.style.display = "none"; }, 420);
}
window.showHackerPopup = showHackerPopup; window.hideHackerPopup = hideHackerPopup;

(function initAmbientCanvas() {
  const canvas = document.createElement("canvas");
  canvas.id = "nxAmbientCanvas";
  canvas.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;z-index:0;pointer-events:none;opacity:0.45;";
  document.addEventListener("DOMContentLoaded", () => {
    if (!document.getElementById("nxAmbientCanvas")) document.body.prepend(canvas);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let w = canvas.width = window.innerWidth, h = canvas.height = window.innerHeight;
    window.addEventListener("resize", () => { w = canvas.width = window.innerWidth; h = canvas.height = window.innerHeight; });
    const dots = Array.from({ length: 26 }, () => ({ x: Math.random() * w, y: Math.random() * h, r: 1 + Math.random() * 2, vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35 }));
    function draw() {
      const theme = document.documentElement.getAttribute("data-theme") || "dark";
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = theme === "stitch" ? "rgba(255,255,255,0.55)" : (theme === "light" ? "rgba(2,132,199,0.22)" : "rgba(56,189,248,0.35)");
      for (const d of dots) {
        d.x += d.vx; d.y += d.vy;
        if (d.x < 0) d.x = w; if (d.x > w) d.x = 0;
        if (d.y < 0) d.y = h; if (d.y > h) d.y = 0;
        ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
      }
      requestAnimationFrame(draw);
    }
    draw();
  });
})();
