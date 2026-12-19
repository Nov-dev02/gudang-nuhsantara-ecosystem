// =========================================================================
// 1. SINKRONISASI BOOT DASHBOARD, ROTASI SHIFT & PORTAL KALI
// =========================================================================
const SHIFT_ROTATION = ["DWI", "ERIKA", "IRGI"];
const ANCHOR_MONDAY = new Date(2026, 9, 26);

const BOOT_SYNC_DB_URL = "https://gudang-nuhsantara-auth-default-rtdb.asia-southeast1.firebasedatabase.app/gudang_nuhsantara/boot_sync.json";
const BOOT_SESSION_STORAGE_KEY = "gn_proses_data_boot_state";
const bootBroadcastChannel = (typeof BroadcastChannel !== "undefined")
  ? new BroadcastChannel("gudang_nuhsantara_boot_sync")
  : null;

let isBootPaused = false;
let isBootRunning = false;
let currentBootPercent = 0;
let currentBootStepText = "Menunggu inisialisasi manual...";
let lastBootSyncPushAt = 0;
let isBootSyncPublishing = false;
let pendingBootSyncPayload = null;
let activePausePollTimer = null;
let bootEventSource = null;

const bootSteps = [
  { cmd: "ssh root@10.240.0.18 -p 2222", text: "Menghubungkan ke server pusat...", duration: 50000 },
  { cmd: "pg_isready -h cloud-db.nuhsantara.internal -q", text: "Memeriksa koneksi database Cloud...", duration: 50000 },
  { cmd: "rsync -avz --checksum /srv/master_stok/ ./local_cache/", text: "Sinkronisasi master STOK & Gudang...", duration: 50000 },
  { cmd: "sqlite3 /var/log/gudang_trx.db 'SELECT COUNT(*) FROM riwayat;'", text: "Memuat data admin & riwayat transaksi...", duration: 50000 },
  { cmd: "gpg --batch --decrypt /etc/nx/api_token.asc > /run/nx.key", text: "Mengamankan enkripsi token API...", duration: 50000 },
  { cmd: "systemctl status nx-proses-data.service --no-pager", text: "Sistem Aktif & Terverifikasi", duration: 40000 },
  { cmd: "./load_system_ui.sh --mount /app-content", text: "Memuat system...", duration: 10000 }
];

const TOTAL_BOOT_DURATION = bootSteps.reduce((acc, step) => acc + step.duration, 0);

function writeSavedBootSession(payload) {
  try {
    sessionStorage.setItem(BOOT_SESSION_STORAGE_KEY, JSON.stringify({
      percent: Math.max(0, Math.min(100, Math.round(payload.percent ?? 0))),
      stepText: String(payload.stepText || "Menunggu inisialisasi manual..."),
      paused: Boolean(payload.paused),
      active: Boolean(payload.active),
      updatedAt: Number(payload.updatedAt || Date.now())
    }));
  } catch (e) {}
}

function resetSavedBootSession() {
  try { sessionStorage.removeItem(BOOT_SESSION_STORAGE_KEY); } catch (e) {}
}

const PORTAL_SYS_LINES = [
  { tag: "[BOOT]", cls: "kali-sys-tag-boot", text: "init tty1 on /dev/pts/0" },
  { tag: "[PROJ]", cls: "kali-sys-tag-net",  text: "loading Gudang Nuhsantara // modul proses-data (SPX & TTS)" },
  { tag: "[AUTH]", cls: "kali-sys-tag-auth", text: "pam_unix(sudo:auth): waiting for operator_id" },
  { tag: "[NET ]", cls: "kali-sys-tag-net",  text: "link eth0: up 1000Mb/s full duplex" },
  { tag: "[SEC ]", cls: "kali-sys-tag-sec",  text: "guard_daemon: token signature verified" },
  { tag: "[IO  ]", cls: "kali-sys-tag-io",   text: "mount /mnt/nuhsantara_db (rw,nosuid)" },
  { tag: "[READY]", cls: "kali-sys-tag-ok",  text: "await sudo escalation to unlock shell" }
];
let isPortalBootDone = false;

function setPortalControlsLocked(locked) {
  const inputWrap = document.getElementById("portalInputWrap");
  const inputEl = document.getElementById("portalOperatorNameInput");
  const btnEl = document.getElementById("btnPortalEnterSudo");
  const shellBadge = document.getElementById("portal-shell-badge");
  const hintEl = document.getElementById("portal-status-hint");

  if (locked) {
    if (inputWrap) inputWrap.classList.add("is-locked");
    if (inputEl) { inputEl.disabled = true; inputEl.placeholder = "Menunggu inisialisasi shell..."; }
    if (btnEl) btnEl.disabled = true;
    if (shellBadge) { shellBadge.textContent = "SHELL: INITIALIZING"; shellBadge.style.color = "#fbbf24"; }
    if (hintEl) { hintEl.textContent = "TTY1 :: LOCKED_UNTIL_EOF"; hintEl.style.color = "#64748b"; }
  } else {
    if (inputWrap) inputWrap.classList.remove("is-locked");
    if (inputEl) { inputEl.disabled = false; inputEl.placeholder = "Ketik nama operator..."; inputEl.focus(); }
    if (btnEl) btnEl.disabled = false;
    if (shellBadge) { shellBadge.textContent = "AUTH: SHELL_READY"; shellBadge.style.color = "#4ade80"; }
    if (hintEl) { hintEl.textContent = "TTY1 :: INPUT_UNLOCKED"; hintEl.style.color = "#4ade80"; }
  }
}

function showPortalGateInitialState() {
  const gateEl = document.getElementById("tap-to-enter-gate");
  const bootScreenEl = document.getElementById("boot-screen");
  const inputEl = document.getElementById("portalOperatorNameInput");
  if (gateEl) { gateEl.style.transition = "opacity 0.5s ease"; gateEl.style.display = "flex"; gateEl.style.opacity = "1"; gateEl.style.pointerEvents = "auto"; }
  if (bootScreenEl) { bootScreenEl.style.display = "flex"; bootScreenEl.style.opacity = "1"; bootScreenEl.style.visibility = "visible"; }
  if (inputEl) inputEl.value = "";
}

function startPortalSystemTypewriter() {
  const container = document.getElementById("kaliSysWriterLines");
  const counterEl = document.getElementById("portal-step-counter");
  if (!container) return;

  isPortalBootDone = false;
  setPortalControlsLocked(true);
  container.innerHTML = "";

  let lineIdx = 0;
  let charIdx = 0;
  let activeRowEl = null;
  let activeTextSpan = null;
  let activeCursorSpan = null;

  function typeNextChar() {
    if (lineIdx >= PORTAL_SYS_LINES.length) {
      if (activeCursorSpan) activeCursorSpan.remove();
      isPortalBootDone = true;
      setPortalControlsLocked(false);
      return;
    }
    const currentItem = PORTAL_SYS_LINES[lineIdx];
    if (charIdx === 0) {
      if (activeCursorSpan) activeCursorSpan.remove();
      activeRowEl = document.createElement("div");
      activeRowEl.className = "kali-sys-line";
      const tagSpan = document.createElement("span");
      tagSpan.className = currentItem.cls;
      tagSpan.textContent = currentItem.tag + " ";
      activeTextSpan = document.createElement("span");
      activeCursorSpan = document.createElement("span");
      activeCursorSpan.className = "tui-cursor";
      activeCursorSpan.style.marginLeft = "3px";
      activeRowEl.appendChild(tagSpan);
      activeRowEl.appendChild(activeTextSpan);
      activeRowEl.appendChild(activeCursorSpan);
      container.appendChild(activeRowEl);
      if (counterEl) counterEl.textContent = `${lineIdx + 1} / ${PORTAL_SYS_LINES.length}`;
    }
    if (charIdx < currentItem.text.length) {
      activeTextSpan.textContent += currentItem.text.charAt(charIdx);
      charIdx++;
      setTimeout(typeNextChar, 45);
    } else {
      lineIdx++;
      charIdx = 0;
      setTimeout(typeNextChar, 380);
    }
  }
  typeNextChar();
}

function submitKaliRootPortal() {
  if (!isPortalBootDone) return;
  const inputEl = document.getElementById("portalOperatorNameInput");
  const hintEl = document.getElementById("portal-status-hint");
  const gateEl = document.getElementById("tap-to-enter-gate");
  const rawName = (inputEl?.value || "").trim().replace(/\s+/g, " ");
  if (!rawName) {
    if (hintEl) { hintEl.textContent = "ERR: OPERATOR_ID REQUIRED"; hintEl.style.color = "#f87171"; }
    if (inputEl) inputEl.focus();
    return;
  }
  if (hintEl) { hintEl.textContent = `ROOT_GRANTED // ${rawName.toUpperCase()}`; hintEl.style.color = "#4ade80"; }
  try { localStorage.setItem("gudang_staff_name", rawName); } catch (e) {}
  const opInputEl = document.getElementById("inputOperatorKey");
  if (opInputEl && !opInputEl.value.trim()) opInputEl.value = rawName;
  if (typeof window.syncProsesDataPresence === "function") {
    try { window.syncProsesDataPresence(rawName); } catch (e) {}
  }
  if (gateEl) {
    gateEl.style.pointerEvents = "none";
    gateEl.style.opacity = "0";
    setTimeout(() => { gateEl.style.display = "none"; }, 450);
  }
}

const CLI_SPINNER_FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
let cliSpinnerIndex = 0;
let cliSpinnerTimer = null;

function renderCliSpinnerSymbol(forcedSymbol, forcedColor) {
  const spinnerEl = document.getElementById("tui-cli-spinner");
  if (!spinnerEl) return;
  if (forcedSymbol) { spinnerEl.innerText = forcedSymbol; spinnerEl.style.color = forcedColor || "#4ade80"; return; }
  spinnerEl.innerText = CLI_SPINNER_FRAMES[cliSpinnerIndex % CLI_SPINNER_FRAMES.length];
  spinnerEl.style.color = "#38bdf8";
  cliSpinnerIndex = (cliSpinnerIndex + 1) % CLI_SPINNER_FRAMES.length;
}

function startCliSpinnerLoop() {
  if (cliSpinnerTimer) clearInterval(cliSpinnerTimer);
  renderCliSpinnerSymbol();
  cliSpinnerTimer = setInterval(() => { if (isBootRunning) renderCliSpinnerSymbol(); }, 95);
}

function stopCliSpinnerLoop(symbol, color) {
  if (cliSpinnerTimer) { clearInterval(cliSpinnerTimer); cliSpinnerTimer = null; }
  renderCliSpinnerSymbol(symbol || "•", color || "#64748b");
}

function syncLiveIndicatorState(held) {
  const liveInd = document.getElementById("tui-live-indicator");
  if (!liveInd) return;
  if (held && isBootRunning) liveInd.classList.add("is-held");
  else liveInd.classList.remove("is-held");
}

function getWeekDifference() {
  const now = new Date();
  const currentDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dayOfWeek = currentDate.getDay();
  const distanceToMonday = (dayOfWeek + 6) % 7;
  const currentMonday = new Date(currentDate);
  currentMonday.setDate(currentDate.getDate() - distanceToMonday);
  const diffInTime = currentMonday.getTime() - ANCHOR_MONDAY.getTime();
  return Math.floor(Math.floor(diffInTime / (1000 * 3600 * 24)) / 7);
}

function getActiveOperator() {
  const weekDiff = getWeekDifference();
  return SHIFT_ROTATION[((weekDiff % SHIFT_ROTATION.length) + SHIFT_ROTATION.length) % SHIFT_ROTATION.length];
}

function getNextOperator() {
  const weekDiff = getWeekDifference();
  return SHIFT_ROTATION[(((weekDiff + 1) % SHIFT_ROTATION.length) + SHIFT_ROTATION.length) % SHIFT_ROTATION.length];
}

function setWeeklyOperator() {
  const currentOperator = getActiveOperator();
  const nextOperator = getNextOperator();
  const nextOperatorEl = document.getElementById('nextOperatorName');
  if (nextOperatorEl) nextOperatorEl.textContent = nextOperator;
  const savedSession = localStorage.getItem('gudang_active_operator');
  if (savedSession) {
    try {
      const session = JSON.parse(savedSession);
      if (session.name !== currentOperator) localStorage.removeItem('gudang_active_operator');
      else if (typeof setOperatorProfile === 'function') setOperatorProfile(session.name);
    } catch (e) { localStorage.removeItem('gudang_active_operator'); }
  }
}

function speakSystemReady() {
  const currentOperator = typeof getActiveOperator === 'function' ? getActiveOperator() : 'IRGI';
  const welcomeAudio = new Audio(`https://raw.githubusercontent.com/Nov-dev02/Gudang-Web-App/main/audio/${currentOperator.toUpperCase()}.mp3?v=${new Date().getTime()}`);
  welcomeAudio.volume = 0.9;
  welcomeAudio.play().catch(err => console.log("Audio play blocked/error:", err));
}

let bootStepWriterTimer = null;
let currentTypedStepIdx = -1;

function stopBootStepTypewriter() {
  if (bootStepWriterTimer) { clearTimeout(bootStepWriterTimer); bootStepWriterTimer = null; }
}

function typeBootStepText(stepIdx, onComplete) {
  stopBootStepTypewriter();
  const bootTextEl = document.getElementById("boot-text");
  const stepObj = bootSteps[stepIdx];
  if (!bootTextEl || !stepObj) { if (typeof onComplete === "function") onComplete(); return; }
  currentTypedStepIdx = stepIdx;
  const fullText = stepObj.text;
  bootTextEl.dataset.baseStepText = fullText;
  bootTextEl.style.opacity = "1";
  bootTextEl.innerText = "";
  let charIdx = 0;
  function stepChar() {
    if (!isBootRunning || currentTypedStepIdx !== stepIdx) return;
    if (charIdx < fullText.length) {
      bootTextEl.innerText += fullText.charAt(charIdx);
      charIdx++;
      bootStepWriterTimer = setTimeout(stepChar, 26);
    } else {
      bootStepWriterTimer = null;
      if (typeof onComplete === "function") onComplete();
    }
  }
  stepChar();
}

function updateTelemetryStage(stepIdx) {
  const modeEl = document.getElementById("kali-telemetry-mode");
  const stageEl = document.getElementById("kali-telemetry-stage");
  if (stageEl) stageEl.innerText = `${Math.max(0, stepIdx + 1)} / ${bootSteps.length}`;
  if (modeEl) {
    if (stepIdx < 0) { modeEl.innerText = "STANDBY"; modeEl.style.color = "#4ade80"; }
    else { modeEl.innerText = "EXEC_OK"; modeEl.style.color = "#38bdf8"; }
  }
}

function appendCliLog(stepObj, stepIdx) {
  const consoleEl = document.getElementById("kali-cli-console");
  if (!consoleEl || !stepObj) return;
  const cmdLine = document.createElement("div");
  cmdLine.className = "tui-line";
  cmdLine.innerHTML = `<span class="tui-prompt">nx@pipeline</span>:<span class="tui-path">~/proses-data</span>$ ${stepObj.cmd}`;
  consoleEl.appendChild(cmdLine);
  const outLine = document.createElement("div");
  outLine.className = "tui-line";
  const isLast = stepIdx === bootSteps.length - 1;
  outLine.innerHTML = `<span class="${isLast ? "tui-ok" : "tui-run"}">${isLast ? "[ OK ]" : "[ RUN ]"}</span> ${stepObj.text}`;
  consoleEl.appendChild(outLine);
  consoleEl.scrollTop = consoleEl.scrollHeight;
}

function resetCliConsole() {
  stopBootStepTypewriter();
  currentTypedStepIdx = -1;
  const consoleEl = document.getElementById("kali-cli-console");
  if (!consoleEl) return;
  consoleEl.innerHTML = `
    <div class="tui-line"><span class="tui-prompt">nx@pipeline</span>:<span class="tui-path">~</span>$ uname -srm && id -un</div>
    <div class="tui-line" style="color: #64748b;">Linux 6.8.0-engine x86_64 • user=operator_node</div>
    <div class="tui-line"><span class="tui-prompt">nx@pipeline</span>:<span class="tui-path">~/proses-data</span>$ ./pipeline.sh --standby</div>
  `;
  updateTelemetryStage(-1);
}

function setBootProgressBar(percent) {
  const bootProgressFill = document.getElementById("boot-progress-fill");
  const clamped = Math.max(0, Math.min(100, percent));
  if (bootProgressFill) {
    bootProgressFill.dataset.percent = String(Math.round(clamped));
    if (clamped > 0) bootProgressFill.classList.add("running");
    else bootProgressFill.classList.remove("running");
  }
}

function publishBootState(stateData, force = false) {
  const now = Date.now();
  const payload = {
    percent: Math.max(0, Math.min(100, Math.round(stateData.percent ?? 0))),
    stepText: stateData.stepText || "Menunggu inisialisasi manual...",
    paused: Boolean(stateData.paused),
    active: Boolean(stateData.active),
    updatedAt: now
  };
  currentBootPercent = payload.percent;
  currentBootStepText = payload.stepText;
  writeSavedBootSession(payload);
  if (bootBroadcastChannel) { try { bootBroadcastChannel.postMessage({ type: "BOOT_STATE", payload }); } catch (e) {} }
  if (!force && now - lastBootSyncPushAt < 350) { pendingBootSyncPayload = payload; return; }
  if (isBootSyncPublishing) { pendingBootSyncPayload = payload; return; }
  lastBootSyncPushAt = now;
  pendingBootSyncPayload = null;
  isBootSyncPublishing = true;
  fetch(BOOT_SYNC_DB_URL, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  }).catch(() => {}).finally(() => {
    isBootSyncPublishing = false;
    if (pendingBootSyncPayload) {
      const nextPayload = pendingBootSyncPayload;
      pendingBootSyncPayload = null;
      publishBootState(nextPayload, true);
    }
  });
}

function applyPausedFlagFromDashboard(pausedVal) {
  const nextPaused = Boolean(pausedVal);
  if (nextPaused === isBootPaused) return;
  isBootPaused = nextPaused;
  writeSavedBootSession({ percent: currentBootPercent, stepText: currentBootStepText, paused: isBootPaused, active: !isBootPaused && currentBootPercent < 100, updatedAt: Date.now() });
  syncLiveIndicatorState(isBootPaused);
}

if (bootBroadcastChannel) {
  bootBroadcastChannel.onmessage = (event) => {
    const msg = event.data;
    if (msg && msg.type === "SET_BOOT_PAUSED" && typeof msg.paused === "boolean") applyPausedFlagFromDashboard(msg.paused);
  };
}

async function pollDashboardPauseState() {
  try {
    const res = await fetch(`${BOOT_SYNC_DB_URL}?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    if (data && typeof data.paused === "boolean") applyPausedFlagFromDashboard(data.paused);
  } catch (e) {}
}

function stopBootPauseListeners() {
  if (bootEventSource) { try { bootEventSource.close(); } catch (e) {} bootEventSource = null; }
  if (activePausePollTimer) { clearInterval(activePausePollTimer); activePausePollTimer = null; }
}

function startBootPauseStream() {
  stopBootPauseListeners();
  pollDashboardPauseState();
  if (typeof EventSource === "undefined") { activePausePollTimer = setInterval(pollDashboardPauseState, 400); return; }
  bootEventSource = new EventSource(BOOT_SYNC_DB_URL);
  const handleStreamEvent = (event) => {
    if (!event || !event.data || event.data === "null") return;
    try {
      const parsed = JSON.parse(event.data);
      if (!parsed || typeof parsed !== "object") return;
      if ("path" in parsed && "data" in parsed) {
        if (parsed.path === "/" && parsed.data && typeof parsed.data.paused === "boolean") applyPausedFlagFromDashboard(parsed.data.paused);
        else if (parsed.path === "/paused" && typeof parsed.data === "boolean") applyPausedFlagFromDashboard(parsed.data);
        return;
      }
      if (typeof parsed.paused === "boolean") applyPausedFlagFromDashboard(parsed.paused);
    } catch (e) {}
  };
  bootEventSource.addEventListener("put", handleStreamEvent);
  bootEventSource.addEventListener("patch", handleStreamEvent);
  bootEventSource.onerror = () => { if (!activePausePollTimer) activePausePollTimer = setInterval(pollDashboardPauseState, 1200); };
}

function startSystemInitialization() {
  const initBtn = document.getElementById("init-btn");
  const statusLabelEl = document.getElementById("kali-cli-status-label");
  if (initBtn) {
    initBtn.style.opacity = "0.55";
    initBtn.style.pointerEvents = "none";
    initBtn.innerHTML = `<span style="color: #38bdf8;">nx@pipeline</span>:<span style="color: #4ade80;">~</span>$ <span style="color: #fbbf24;">[EXECUTING PIPELINE ENGINE...]</span> <span class="tui-cursor"></span>`;
  }
  if (statusLabelEl) { statusLabelEl.innerText = "THREAD: ACTIVE"; statusLabelEl.style.color = "#4ade80"; }
  if ('speechSynthesis' in window) {
    window.speechSynthesis.getVoices();
    const warmUp = new SpeechSynthesisUtterance('');
    warmUp.volume = 0;
    window.speechSynthesis.speak(warmUp);
  }
  runBootSequence({ resumePercent: 0, resumePaused: false });
}

function runBootSequence(options = {}) {
  const bootTextEl = document.getElementById("boot-text");
  const bootPercentEl = document.getElementById("boot-percent-text");
  const bootScreenEl = document.getElementById("boot-screen");
  const bootProgressFill = document.getElementById("boot-progress-fill");
  if (!bootScreenEl || !bootProgressFill) return;

  const initialPercent = Math.max(0, Math.min(100, Number(options.resumePercent ?? 0)));
  const initialPaused = Boolean(options.resumePaused);

  stopBootPauseListeners();
  resetCliConsole();

  isBootPaused = initialPaused;
  isBootRunning = true;
  currentBootPercent = initialPercent;
  syncLiveIndicatorState(isBootPaused);
  startCliSpinnerLoop();

  const firstStep = bootSteps[0] || { cmd: "./connect.sh", text: "Menghubungkan ke server pusat..." };
  let activeElapsed = Math.round((initialPercent / 100) * TOTAL_BOOT_DURATION);
  let lastTickTime = performance.now();
  let lastStepIndex = -1;
  let isFinished = false;

  function getStepIndexFromElapsed(elapsedMs) {
    let acc = 0;
    for (let i = 0; i < bootSteps.length; i++) {
      acc += bootSteps[i].duration;
      if (elapsedMs < acc) return i;
    }
    return bootSteps.length - 1;
  }

  function syncLogsUpToStep(targetIdx, skipTypewriter = false) {
    for (let i = lastStepIndex + 1; i <= targetIdx; i++) appendCliLog(bootSteps[i], i);
    lastStepIndex = targetIdx;
    updateTelemetryStage(targetIdx);
    if (skipTypewriter) {
      stopBootStepTypewriter();
      currentTypedStepIdx = targetIdx;
      const stepObj = bootSteps[targetIdx] || firstStep;
      if (bootTextEl) { bootTextEl.dataset.baseStepText = stepObj.text; bootTextEl.style.opacity = "1"; bootTextEl.innerText = stepObj.text; }
    } else if (currentTypedStepIdx !== targetIdx) {
      typeBootStepText(targetIdx);
    }
  }

  const startStepIdx = getStepIndexFromElapsed(activeElapsed);
  const startStepObj = bootSteps[startStepIdx] || firstStep;
  currentBootStepText = startStepObj.text;
  setBootProgressBar(initialPercent);
  if (bootPercentEl) bootPercentEl.innerText = Math.round(initialPercent) + "%";

  if (initialPercent > 0) syncLogsUpToStep(startStepIdx, true);
  else {
    if (bootTextEl) { bootTextEl.dataset.baseStepText = startStepObj.text; bootTextEl.style.opacity = "1"; bootTextEl.innerText = ""; }
    typeBootStepText(0);
  }

  publishBootState({ percent: Math.round(initialPercent), stepText: startStepObj.text, paused: isBootPaused, active: !isBootPaused && initialPercent < 100 }, true);
  startBootPauseStream();

  function tickBoot() {
    if (isFinished) return;
    const now = performance.now();
    const delta = Math.max(0, now - lastTickTime);
    lastTickTime = now;
    if (!isBootPaused) activeElapsed = Math.min(activeElapsed + delta, TOTAL_BOOT_DURATION);
    const progress = TOTAL_BOOT_DURATION > 0 ? Math.min((activeElapsed / TOTAL_BOOT_DURATION) * 100, 100) : 100;
    const currentPercentRounded = Math.round(progress);
    const activeStepIdx = getStepIndexFromElapsed(activeElapsed);
    const activeStepObj = bootSteps[activeStepIdx] || firstStep;

    currentBootPercent = currentPercentRounded;
    currentBootStepText = activeStepObj.text;

    if (activeStepIdx > lastStepIndex) syncLogsUpToStep(activeStepIdx, false);
    setBootProgressBar(progress);
    if (bootPercentEl) bootPercentEl.innerText = currentPercentRounded + "%";
    publishBootState({ percent: currentPercentRounded, stepText: activeStepObj.text, paused: isBootPaused, active: !isBootPaused && progress < 100 }, false);

    if (!isBootPaused && progress >= 100) {
      isFinished = true;
      isBootRunning = false;
      stopBootStepTypewriter();
      syncLiveIndicatorState(false);
      stopCliSpinnerLoop("✓", "#4ade80");
      stopBootPauseListeners();
      publishBootState({ percent: 100, stepText: "Memuat system...", paused: false, active: false }, true);
      if (typeof speakSystemReady === 'function') speakSystemReady();
      bootScreenEl.style.opacity = "0";
      bootScreenEl.style.visibility = "hidden";
      const mainContainer = document.querySelector('.container');
      if (mainContainer) mainContainer.classList.add('run-animation');
      if (typeof showNxToast === 'function') showNxToast("Sistem siap beroperasi secara maksimal!", "🟢");
      const initBtn = document.getElementById("init-btn");
      if (initBtn) {
        initBtn.style.opacity = "1";
        initBtn.style.pointerEvents = "auto";
        initBtn.innerHTML = `<span style="color: #38bdf8;">nx@pipeline</span>:<span style="color: #4ade80;">~</span>$ ./run_pipeline.sh <span style="color: #7dd3fc;">--init</span> <span class="tui-cursor"></span>`;
      }
      if (typeof initTextFadeRotator === 'function') initTextFadeRotator();
      return;
    }
    requestAnimationFrame(tickBoot);
  }

  document.addEventListener("visibilitychange", function onBootVisibilityChange() {
    if (isFinished) { document.removeEventListener("visibilitychange", onBootVisibilityChange); return; }
    lastTickTime = performance.now();
    if (!document.hidden) tickBoot();
  });

  requestAnimationFrame(tickBoot);
}

function updateClock() {
  const clockEl = document.getElementById("live-clock");
  if (clockEl) {
    const now = new Date();
    clockEl.innerText = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')} WIB`;
  }
}
setInterval(updateClock, 1000);

window.addEventListener("load", () => {
  updateClock();
  setWeeklyOperator();
  stopBootPauseListeners();
  stopBootStepTypewriter();
  isBootRunning = false;
  isBootPaused = false;
  currentBootPercent = 0;
  currentBootStepText = "Menunggu inisialisasi manual...";
  resetSavedBootSession();
  resetCliConsole();
  setBootProgressBar(0);
  syncLiveIndicatorState(false);
  renderCliSpinnerSymbol("•", "#64748b");

  const bootPercentEl = document.getElementById("boot-percent-text");
  const bootTextEl = document.getElementById("boot-text");
  const statusLabelEl = document.getElementById("kali-cli-status-label");
  const initBtn = document.getElementById("init-btn");
  if (bootPercentEl) bootPercentEl.innerText = "0%";
  if (bootTextEl) { bootTextEl.dataset.baseStepText = "Menunggu inisialisasi manual..."; bootTextEl.innerText = "Menunggu inisialisasi manual..."; }
  if (statusLabelEl) { statusLabelEl.innerText = "THREAD: STANDBY"; statusLabelEl.style.color = "#94a3b8"; }
  if (initBtn) {
    initBtn.style.opacity = "1";
    initBtn.style.pointerEvents = "auto";
    initBtn.innerHTML = `<span style="color: #38bdf8;">nx@pipeline</span>:<span style="color: #4ade80;">~</span>$ ./run_pipeline.sh <span style="color: #7dd3fc;">--init</span> <span class="tui-cursor"></span>`;
  }

  showPortalGateInitialState();
  startPortalSystemTypewriter();
  publishBootState({ percent: 0, stepText: "Menunggu inisialisasi manual...", paused: false, active: false }, true);

  const portalInput = document.getElementById("portalOperatorNameInput");
  if (portalInput) {
    portalInput.addEventListener("keydown", function(e) {
      if (e.key === "Enter") { e.preventDefault(); if (isPortalBootDone) submitKaliRootPortal(); }
    });
  }
});

// =========================================================================
// 2. MODAL SECURITY ACCESS (DASHBOARD)
// =========================================================================
let targetDashboardUrl = "";
function tutupModalKeamanan() { document.getElementById('nxCustomSecurityModal').style.display = 'none'; }
function verifikasiKodeAksesCustom() {
  const inputCode = document.getElementById('inputCustomAccessCode').value.trim();
  const KODE_RAHASIA_ADMIN = "NX-ROOT@ECOSYSTEM-2026#SECURE";
  if (inputCode === KODE_RAHASIA_ADMIN) {
    tampilkanToastCyberpunkSukses("AKSES DITERIMA // WELCOME, SYSTEM OWNER");
    tutupModalKeamanan();
    setTimeout(() => { if (targetDashboardUrl) window.location.href = targetDashboardUrl; }, 1500);
  } else {
    document.getElementById('customAccessError').style.display = 'block';
    document.getElementById('inputCustomAccessCode').value = '';
    document.getElementById('inputCustomAccessCode').focus();
  }
}
function tampilkanToastCyberpunkSukses(pesan) {
  let existingToast = document.getElementById('nx-cyber-success-toast');
  if (existingToast) existingToast.remove();
  const toast = document.createElement('div');
  toast.id = 'nx-cyber-success-toast';
  toast.style.cssText = `
    position: fixed; top: 30px; left: 50%; transform: translateX(-50%) translateY(-20px);
    background: rgba(15, 23, 42, 0.95); border: 1.5px solid #22c55e;
    color: #f8fafc; padding: 14px 24px; border-radius: 14px;
    box-shadow: 0 20px 40px rgba(0,0,0,0.8), 0 0 30px rgba(34, 197, 94, 0.4);
    font-family: monospace; font-size: 13px; z-index: 2147483647;
    display: flex; align-items: center; gap: 12px; backdrop-filter: blur(12px);
    opacity: 0; transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
  `;
  toast.innerHTML = `<div style="width: 24px; height: 24px; background: rgba(34, 197, 94, 0.2); border: 1px solid #22c55e; border-radius: 6px; display: flex; align-items: center; justify-content: center; color: #22c55e; font-size: 14px; box-shadow: 0 0 10px rgba(34, 197, 94, 0.5);"><i class="fa-solid fa-bolt"></i></div><span style="font-weight: bold; letter-spacing: 0.5px; color: #4ade80;">${pesan}</span>`;
  document.body.appendChild(toast);
  setTimeout(() => { toast.style.opacity = '1'; toast.style.transform = 'translateX(-50%) translateY(0)'; }, 20);
  setTimeout(() => { toast.style.opacity = '0'; toast.style.transform = 'translateX(-50%) translateY(-20px)'; setTimeout(() => toast.remove(), 400); }, 1200);
}
document.addEventListener("DOMContentLoaded", function() {
  const codeInput = document.getElementById('inputCustomAccessCode');
  if (codeInput) codeInput.addEventListener('keypress', function(e) { if (e.key === 'Enter') verifikasiKodeAksesCustom(); });
});

// =========================================================================
// 3. ULASAN SEKALI SAJA (MODUL: PROSES DATA)
// =========================================================================
(function() {
  const REVIEW_MODUL_NAME = "Proses Data";
  const REVIEW_DB_URL = "https://gudang-nuhsantara-auth-default-rtdb.asia-southeast1.firebasedatabase.app/gudang_nuhsantara/reviews.json";
  const TARGET_DAY_KEY = "2026-11-21";
  const SUBMITTED_KEY = `gn_review_once_done_${REVIEW_MODUL_NAME}`;

  function getTodayKey() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }

  function bolehMunculSekali() {
    if (localStorage.getItem(SUBMITTED_KEY) === "true") return false;
    return getTodayKey() === TARGET_DAY_KEY;
  }

  function buatPopupUlasan() {
    if (!bolehMunculSekali() || document.getElementById("gn-once-review-modal")) return;
    const namaDefault = localStorage.getItem("gudang_staff_name") || "";
    let ratingDipilih = 5;
    const wrap = document.createElement("div");
    wrap.id = "gn-once-review-modal";
    wrap.style.cssText = `position: fixed; inset: 0; width: 100vw; height: 100vh; background: rgba(7, 11, 20, 0.85); backdrop-filter: blur(8px); z-index: 2147483647; display: flex; justify-content: center; align-items: center; padding: 16px; box-sizing: border-box; font-family: monospace;`;
    wrap.innerHTML = `
      <div style="width: min(100%, 400px); background: #0f172a; border: 1.5px solid #38bdf8; border-radius: 16px; padding: 20px; color: #f8fafc; box-shadow: 0 20px 50px rgba(0,0,0,0.85); box-sizing: border-box;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;"><strong style="color:#38bdf8; font-size:13px;">ULASAN ${REVIEW_MODUL_NAME.toUpperCase()}</strong><span style="font-size:10px; color:#94a3b8;">Muncul 1x Saja</span></div>
        <label style="display:block; font-size:11px; color:#cbd5e1; margin-bottom:4px;">Nama Staf</label>
        <input id="gnRevName" type="text" value="${namaDefault.replace(/"/g, "&quot;")}" placeholder="Nama kamu..." style="width:100%; padding:8px 10px; margin-bottom:10px; background:#020617; border:1px solid #334155; border-radius:8px; color:#fff; font-family:monospace; font-size:11.5px; box-sizing:border-box;" />
        <label style="display:block; font-size:11px; color:#cbd5e1; margin-bottom:4px;">Rating</label>
        <div id="gnRevStars" style="display:flex; gap:6px; margin-bottom:10px;">
          ${[1,2,3,4,5].map(n => `<button type="button" data-star="${n}" style="flex:1; padding:7px 0; border-radius:7px; border:1px solid #fbbf24; background:${n<=5?'rgba(251,191,36,0.2)':'#020617'}; color:#fbbf24; font-weight:bold; cursor:pointer; font-family:monospace;">${n}★</button>`).join("")}
        </div>
        <label style="display:block; font-size:11px; color:#34d399; margin-bottom:4px;">Kelebihan</label>
        <input id="gnRevPlus" type="text" placeholder="Apa yang sudah bagus?" style="width:100%; padding:8px 10px; margin-bottom:10px; background:#020617; border:1px solid #334155; border-radius:8px; color:#fff; font-family:monospace; font-size:11.5px; box-sizing:border-box;" />
        <label style="display:block; font-size:11px; color:#f87171; margin-bottom:4px;">Kekurangan</label>
        <input id="gnRevMinus" type="text" placeholder="Bagian mana yang perlu diperbaiki?" style="width:100%; padding:8px 10px; margin-bottom:10px; background:#020617; border:1px solid #334155; border-radius:8px; color:#fff; font-family:monospace; font-size:11.5px; box-sizing:border-box;" />
        <label style="display:block; font-size:11px; color:#93c5fd; margin-bottom:4px;">Komentar Tambahan</label>
        <textarea id="gnRevNote" rows="2" placeholder="Saran atau catatan singkat..." style="width:100%; padding:8px 10px; margin-bottom:14px; background:#020617; border:1px solid #334155; border-radius:8px; color:#fff; font-family:monospace; font-size:11.5px; resize:none; box-sizing:border-box;"></textarea>
        <div style="display:flex; gap:8px;">
          <button type="button" id="gnRevClose" style="flex:1; padding:9px; background:#1e293b; border:1px solid #475569; color:#cbd5e1; border-radius:8px; cursor:pointer; font-family:monospace; font-size:11.5px;">Nanti Saja</button>
          <button type="button" id="gnRevSend" style="flex:1.4; padding:9px; background:#0284c7; border:1px solid #38bdf8; color:#fff; border-radius:8px; cursor:pointer; font-family:monospace; font-size:11.5px; font-weight:bold;">Kirim Ulasan</button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    const starBtns = wrap.querySelectorAll("#gnRevStars button");
    function refreshStars() {
      starBtns.forEach(btn => {
        const active = Number(btn.getAttribute("data-star")) <= ratingDipilih;
        btn.style.background = active ? "rgba(251,191,36,0.22)" : "#020617";
        btn.style.opacity = active ? "1" : "0.55";
      });
    }
    starBtns.forEach(btn => btn.addEventListener("click", () => { ratingDipilih = Number(btn.getAttribute("data-star")); refreshStars(); }));
    refreshStars();
    wrap.querySelector("#gnRevClose").addEventListener("click", () => wrap.remove());
    wrap.querySelector("#gnRevSend").addEventListener("click", async () => {
      const payload = {
        staffName: (wrap.querySelector("#gnRevName").value || "").trim() || "Staf Gudang",
        modul: REVIEW_MODUL_NAME,
        rating: ratingDipilih,
        kelebihan: (wrap.querySelector("#gnRevPlus").value || "").trim() || "-",
        kekurangan: (wrap.querySelector("#gnRevMinus").value || "").trim() || "-",
        komentar: (wrap.querySelector("#gnRevNote").value || "").trim() || "-",
        timestamp: Date.now()
      };
      try {
        await fetch(REVIEW_DB_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
        localStorage.setItem(SUBMITTED_KEY, "true");
        wrap.remove();
      } catch (e) { console.error("Gagal mengirim ulasan:", e); }
    });
  }
  window.addEventListener("load", () => { setTimeout(buatPopupUlasan, 1200); });
})();

// =========================================================================
// 4. PRESENCE REAL-TIME + INSTANT CLEANUP (MODUL: PROSES DATA)
// =========================================================================
(function initProsesDataPresenceRealtime() {
  const PRESENCE_BASE = "https://gudang-nuhsantara-auth-default-rtdb.asia-southeast1.firebasedatabase.app/gudang_nuhsantara/presence";
  const NAMA_MODUL = "Proses Data";
  const LAST_KEY_STORAGE = "gudang_last_presence_key";

  function bacaNamaOperatorAktif() {
    const directStaff = (localStorage.getItem("gudang_staff_name") || "").trim();
    if (directStaff) return directStaff;
    const rawOp = localStorage.getItem("gudang_active_operator");
    if (rawOp) {
      try { const parsed = JSON.parse(rawOp); if (parsed && parsed.name) return String(parsed.name).trim(); }
      catch (e) { if (String(rawOp).trim()) return String(rawOp).trim(); }
    }
    const opUiText = (document.getElementById("operatorName")?.textContent || "").trim();
    return (opUiText && opUiText !== "LOCKED" && opUiText !== "-") ? opUiText : "";
  }

  function getStaffKey(name) { return String(name || "Staf").trim().replace(/[^a-zA-Z0-9_-]/g, "_"); }
  function getDeviceLabel() { return (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent || "") || window.innerWidth <= 768) ? "Mobile" : "Desktop"; }

  function pushPresence(customName) {
    const name = String(customName || bacaNamaOperatorAktif() || "").trim();
    if (!name) return;
    const key = getStaffKey(name);
    localStorage.setItem(LAST_KEY_STORAGE, key);
    fetch(`${PRESENCE_BASE}/${encodeURIComponent(key)}.json`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, modul: NAMA_MODUL, device: getDeviceLabel(), lastSeen: Date.now() }),
      keepalive: true
    }).catch(() => {});
  }

  function removePresence(customName) {
    const name = String(customName || bacaNamaOperatorAktif() || "").trim();
    const key = name ? getStaffKey(name) : (localStorage.getItem(LAST_KEY_STORAGE) || "").trim();
    if (!key) return;
    const url = `${PRESENCE_BASE}/${encodeURIComponent(key)}.json?x-http-method-override=DELETE`;
    if (navigator.sendBeacon) {
      try { navigator.sendBeacon(url, new Blob([JSON.stringify(null)], { type: "application/json" })); } catch (e) {}
    }
    fetch(`${PRESENCE_BASE}/${encodeURIComponent(key)}.json`, { method: "DELETE", keepalive: true }).catch(() => {});
  }

  window.addEventListener("load", () => { pushPresence(); setTimeout(pushPresence, 1500); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) removePresence(); else pushPresence(); });
  const btnLoginOp = document.querySelector('#loginModal button[onclick*="verifyOperatorLogin"]');
  if (btnLoginOp) btnLoginOp.addEventListener("click", () => { setTimeout(pushPresence, 400); setTimeout(pushPresence, 1500); });
  setInterval(() => { if (!document.hidden) pushPresence(); }, 8000);
  window.addEventListener("pagehide", () => removePresence());
  window.addEventListener("beforeunload", () => removePresence());
  window.syncProsesDataPresence = pushPresence;
  window.clearProsesDataPresence = removePresence;
})();
