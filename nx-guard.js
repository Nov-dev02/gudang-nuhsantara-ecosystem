// =========================================================================
// 🛡️ GUDANG NUHSANTARA - 100% PURE CLOUD FIREBASE GUARD & PRO LIVE CHAT (v4.10)
// =========================================================================

// 🌐 URL FIREBASE REALTIME DATABASE MILIKMU
const FIREBASE_DB_URL = "https://gudang-nuhsantara-auth-default-rtdb.asia-southeast1.firebasedatabase.app";
const CLOUD_LICENSE_ENDPOINT = `${FIREBASE_DB_URL}/gudang_nuhsantara/license.json`;
const CLOUD_SERVER_CONN_ENDPOINT = `${FIREBASE_DB_URL}/gudang_nuhsantara/server_connection.json`;

const ADMIN_NX_PIN = "2026";
const NX_RANDOM_CHAR_LEN = 18;
const NX_STORAGE_KEY = "nx_system_access_token_v1";
const NX_STAFF_NAME_KEY = "gudang_staff_name";
const NX_DEVICE_ID_KEY = "gudang_device_unique_id";

const NX_IDLE_MS = 3 * 60 * 1000;
const NX_HEARTBEAT_INTERVAL_MS = 2000;
let nxLastActivityTs = Date.now();
let nxIsPageVisible = !document.hidden;
let nxPresenceHeartbeatTimer = null;

const MAINTENANCE_PAGE_URL = "./maintenance.html";

let cachedCloudData = null;
let cachedServerOnline = true;
let isPermanentLockActive = false;
let isMaintenanceModeActive = false;
let isServerDisconnectedActive = false;
let isExpiredPromptActive = false;
let isChatOpen = false;
let lastReadBroadcastTimestamp = localStorage.getItem('gudang_last_broadcast_ts') || null;
let chatPollingInterval = null;
let typingTimeout = null;
let isModalOpen = false;
const chatCopyRegistry = new Map();
let chatCopySeq = 0;

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function registerChatCopyPayload(text) {
  const key = `nx_copy_${++chatCopySeq}`;
  chatCopyRegistry.set(key, String(text ?? ""));
  return key;
}

window.salinPayloadById = function(key) {
  const text = chatCopyRegistry.get(key);
  if (typeof text !== "string") return;
  salinTokenChat(text);
};

// --- DETEKSI TIPE PERANGKAT STAF ---
function deteksiTipePerangkatStaf() {
  const ua = navigator.userAgent || "";
  if (/iPhone|iPad|iPod/i.test(ua)) return "Mobile (iOS)";
  if (/Android/i.test(ua)) return "Mobile (Android)";
  const isMobileUa = /webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const isSmallScreen = typeof window !== "undefined" && window.innerWidth <= 768;
  if (isMobileUa || isSmallScreen) return "Mobile";
  if (/Windows/i.test(ua)) return "Desktop (Windows)";
  if (/Mac/i.test(ua)) return "Desktop (Mac)";
  if (/Linux/i.test(ua)) return "Desktop (Linux)";
  return "Desktop";
}

function getDeviceUniqueId() {
  let devId = localStorage.getItem(NX_DEVICE_ID_KEY);
  if (!devId) {
    devId = "dev_" + Math.random().toString(36).slice(2, 10) + "_" + Date.now().toString(36);
    localStorage.setItem(NX_DEVICE_ID_KEY, devId);
  }
  return devId;
}

function getActiveStaffName() {
  let name = localStorage.getItem(NX_STAFF_NAME_KEY);
  if (!name || name.trim() === "") {
    name = "Staf Gudang";
    localStorage.setItem(NX_STAFF_NAME_KEY, name);
  }
  return name.trim();
}

function getStaffRoomKey() {
  const rawName = getActiveStaffName();
  const slug = rawName.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "staf";
  return `${slug}__${getDeviceUniqueId()}`;
}

function getLegacyStaffRoomKey() {
  return getActiveStaffName().replace(/[^a-zA-Z0-9_-]/g, '_');
}

function getStaffPresenceKey() {
  const rawName = getActiveStaffName();
  const slug = rawName.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "staf";
  return `${slug}__${getDeviceUniqueId()}`;
}

function detectCurrentModuleName() {
  const path = (window.location.pathname || "").toLowerCase();
  const title = (document.title || "").toLowerCase();
  if (path.includes("po") || title.includes("po") || title.includes("purchase")) return "App PO";
  return "Proses Data";
}

function markNxUserActivity() {
  nxLastActivityTs = Date.now();
}

function getNxActivityDetail() {
  const isIdle = (Date.now() - nxLastActivityTs) >= NX_IDLE_MS;
  const activeEl = document.activeElement;
  const tag = activeEl ? activeEl.tagName.toLowerCase() : "";
  if (isIdle) return "Idle / Tidak ada aktivitas";
  if (tag === "input" || tag === "textarea" || tag === "select") return "Sedang mengisi input/filter data";
  if (isChatOpen) return "Sedang membuka Live Chat CS";
  return "Aktif bekerja di modul";
}

function getNxPresenceStatus() {
  if (!nxIsPageVisible) return "OFFLINE";
  if ((Date.now() - nxLastActivityTs) >= NX_IDLE_MS) return "IDLE";
  return "ONLINE";
}

function removeStaffPresenceNow(useKeepalive = true) {
  const presenceKey = getStaffPresenceKey();
  const legacyKey = getLegacyStaffRoomKey();
  const urls = [
    `${FIREBASE_DB_URL}/gudang_nuhsantara/presence/${encodeURIComponent(presenceKey)}.json`,
    `${FIREBASE_DB_URL}/gudang_nuhsantara/presence/${encodeURIComponent(legacyKey)}.json`
  ];
  urls.forEach((url) => {
    try {
      fetch(url, { method: "DELETE", keepalive: useKeepalive }).catch(() => {});
    } catch (e) {}
  });
}

async function sendStaffPresenceHeartbeat() {
  try {
    if (isPermanentLockActive || isMaintenanceModeActive) {
      removeStaffPresenceNow(false);
      return;
    }

    if (!nxIsPageVisible || document.hidden) {
      removeStaffPresenceNow(false);
      return;
    }

    const staffName = getActiveStaffName();
    const presenceKey = getStaffPresenceKey();
    const modulName = detectCurrentModuleName();
    const deviceType = deteksiTipePerangkatStaf();
    const status = getNxPresenceStatus();
    const activity = getNxActivityDetail();
    const now = Date.now();

    await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/presence/${encodeURIComponent(presenceKey)}.json`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: staffName,
        staffName: staffName,
        modul: modulName,
        device: deviceType,
        deviceId: getDeviceUniqueId(),
        status: status,
        activity: activity,
        lastSeen: now,
        timestamp: now
      }),
      keepalive: true
    });
  } catch (e) {}
}

function startStaffPresenceHeartbeat() {
  if (nxPresenceHeartbeatTimer) return;

  ["mousemove", "mousedown", "keydown", "touchstart", "scroll", "click"].forEach((evtName) => {
    window.addEventListener(evtName, markNxUserActivity, { passive: true });
  });

  document.addEventListener("visibilitychange", () => {
    nxIsPageVisible = !document.hidden;
    if (nxIsPageVisible) {
      markNxUserActivity();
      sendStaffPresenceHeartbeat();
    } else {
      removeStaffPresenceNow(true);
    }
  });

  window.addEventListener("pagehide", () => {
    removeStaffPresenceNow(true);
  });

  window.addEventListener("beforeunload", () => {
    removeStaffPresenceNow(true);
  });

  sendStaffPresenceHeartbeat();
  nxPresenceHeartbeatTimer = setInterval(sendStaffPresenceHeartbeat, NX_HEARTBEAT_INTERVAL_MS);
}

// --- POPUP KONFIRMASI KUSTOM (PENGGANTI BROWSER CONFIRM) ---
function showNxConfirmModal(options = {}) {
  const {
    title = "KONFIRMASI TINDAKAN",
    message = "Apakah Anda yakin ingin melanjutkan?",
    confirmText = "Ya, Lanjutkan",
    cancelText = "Batal",
    danger = true
  } = options;

  return new Promise((resolve) => {
    const existing = document.getElementById("nx-custom-confirm-overlay");
    if (existing) existing.remove();

    const accentColor = danger ? "#ef4444" : "#22c55e";
    const confirmBg = danger
      ? "linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)"
      : "linear-gradient(135deg, #16a34a 0%, #15803d 100%)";

    const overlay = document.createElement("div");
    overlay.id = "nx-custom-confirm-overlay";
    overlay.style.cssText = `
      position: fixed; inset: 0; width: 100vw; height: 100vh;
      background: rgba(7, 11, 14, 0.82); backdrop-filter: blur(10px);
      z-index: 2147483647; display: flex; justify-content: center; align-items: center;
      padding: 20px; box-sizing: border-box;
    `;

    overlay.innerHTML = `
      <div style="width: min(100%, 360px); background: #0d151c; border: 1.5px solid ${danger ? "rgba(239, 68, 68, 0.55)" : "rgba(34, 197, 94, 0.5)"}; border-radius: 16px; padding: 22px 20px; box-shadow: 0 25px 60px rgba(0, 0, 0, 0.9); font-family: monospace; color: #f8fafc; text-align: center; box-sizing: border-box;">
        <div style="width: 44px; height: 44px; border-radius: 50%; background: ${danger ? "rgba(239, 68, 68, 0.14)" : "rgba(34, 197, 94, 0.14)"}; border: 1px solid ${accentColor}; color: ${accentColor}; display: flex; align-items: center; justify-content: center; margin: 0 auto 12px auto; font-size: 18px;">
          <i class="fa-solid ${danger ? "fa-trash-can" : "fa-circle-question"}"></i>
        </div>
        <div style="font-size: 13px; font-weight: 700; color: #fff; letter-spacing: 0.5px; margin-bottom: 8px;">${escapeHtml(title)}</div>
        <div style="font-size: 11.5px; color: #cbd5e1; line-height: 1.5; margin-bottom: 18px;">${escapeHtml(message)}</div>
        <div style="display: flex; gap: 10px;">
          <button type="button" id="nxConfirmCancelBtn" style="flex: 1; padding: 9px 12px; background: #16202a; border: 1px solid #334155; color: #cbd5e1; border-radius: 8px; cursor: pointer; font-family: monospace; font-size: 11.5px; font-weight: bold;">${escapeHtml(cancelText)}</button>
          <button type="button" id="nxConfirmOkBtn" style="flex: 1; padding: 9px 12px; background: ${confirmBg}; border: 1px solid ${accentColor}; color: #fff; border-radius: 8px; cursor: pointer; font-family: monospace; font-size: 11.5px; font-weight: bold;">${escapeHtml(confirmText)}</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    const finish = (val) => {
      document.removeEventListener("keydown", onKeyDown);
      overlay.remove();
      resolve(val);
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") finish(false);
    };
    document.addEventListener("keydown", onKeyDown);
    overlay.addEventListener("click", (e) => { if (e.target === overlay) finish(false); });
    overlay.querySelector("#nxConfirmCancelBtn").addEventListener("click", () => finish(false));
    overlay.querySelector("#nxConfirmOkBtn").addEventListener("click", () => finish(true));
  });
}

// --- POPUP KUSTOM INPUT NAMA STAF ---
function showNxStaffNameModal(options = {}) {
  const {
    title = "IDENTIFIKASI NAMA STAF",
    message = "Silakan masukkan nama kamu sebelum mengirim pesan atau mengajukan perpanjangan:",
    placeholder = "Contoh: Siti - Admin",
    defaultValue = "",
    confirmText = "Simpan & Lanjutkan",
    cancelText = "Batal"
  } = options;

  return new Promise((resolve) => {
    const existing = document.getElementById("nx-staff-name-modal");
    if (existing) existing.remove();

    const overlay = document.createElement("div");
    overlay.id = "nx-staff-name-modal";
    overlay.style.cssText = `
      position: fixed; inset: 0; width: 100vw; height: 100vh;
      background: rgba(7, 11, 14, 0.85); backdrop-filter: blur(12px);
      z-index: 2147483647; display: flex; justify-content: center; align-items: center;
      padding: 20px; box-sizing: border-box;
    `;

    overlay.innerHTML = `
      <div style="width: min(100%, 375px); background: #0d151c; border: 1.5px solid #22c55e; border-radius: 16px; padding: 22px 20px; box-shadow: 0 25px 60px rgba(0, 0, 0, 0.92); font-family: monospace; color: #f8fafc; text-align: center; box-sizing: border-box;">
        <div style="width: 44px; height: 44px; border-radius: 50%; background: rgba(34, 197, 94, 0.14); border: 1px solid #22c55e; color: #22c55e; display: flex; align-items: center; justify-content: center; margin: 0 auto 12px auto; font-size: 18px;">
          <i class="fa-solid fa-user-check"></i>
        </div>
        <div style="font-size: 13px; font-weight: 700; color: #fff; letter-spacing: 0.5px; margin-bottom: 6px;">${escapeHtml(title)}</div>
        <div style="font-size: 11.5px; color: #cbd5e1; line-height: 1.5; margin-bottom: 12px;">${escapeHtml(message)}</div>
        <input type="text" id="nxStaffNameInput" placeholder="${escapeHtml(placeholder)}" style="width: 100%; padding: 10px 12px; background: #02060a; border: 1px solid #263440; color: #22c55e; font-size: 12.5px; border-radius: 9px; outline: none; text-align: center; margin-bottom: 14px; box-sizing: border-box; font-family: monospace;" />
        <div style="display: flex; gap: 10px;">
          <button type="button" id="nxStaffNameCancel" style="flex: 1; padding: 9px 12px; background: #16202a; border: 1px solid #334155; color: #cbd5e1; border-radius: 8px; cursor: pointer; font-family: monospace; font-size: 11.5px; font-weight: bold;">${escapeHtml(cancelText)}</button>
          <button type="button" id="nxStaffNameOk" style="flex: 1; padding: 9px 12px; background: linear-gradient(135deg, #16a34a 0%, #15803d 100%); border: 1px solid #22c55e; color: #fff; border-radius: 8px; cursor: pointer; font-family: monospace; font-size: 11.5px; font-weight: bold;">${escapeHtml(confirmText)}</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    const inputEl = overlay.querySelector("#nxStaffNameInput");
    inputEl.value = defaultValue || "";
    setTimeout(() => inputEl.focus(), 80);

    const finish = (val) => {
      document.removeEventListener("keydown", onKey);
      overlay.remove();
      resolve(val);
    };
    const submitName = () => {
      const cleaned = inputEl.value.trim();
      if (!cleaned) {
        inputEl.style.borderColor = "#ef4444";
        return;
      }
      finish(cleaned);
    };
    const onKey = (e) => {
      if (e.key === "Escape") finish(null);
      if (e.key === "Enter") submitName();
    };
    document.addEventListener("keydown", onKey);
    overlay.addEventListener("click", (e) => { if (e.target === overlay) finish(null); });
    overlay.querySelector("#nxStaffNameCancel").addEventListener("click", () => finish(null));
    overlay.querySelector("#nxStaffNameOk").addEventListener("click", submitName);
  });
}

function decodeNxToken(token) {
  try {
    if (!token || typeof token !== "string") return null;
    const clean = token.trim();
    if (!clean.includes("NX")) return null;
    const parts = clean.split("NX");
    if (parts.length < 2) return null;
    const afterNx = parts[1];
    if (afterNx.length <= NX_RANDOM_CHAR_LEN) return null;
    const hexPart = afterNx.slice(0, -NX_RANDOM_CHAR_LEN);
    if (!/^[0-9a-fA-F]+$/.test(hexPart)) return null;
    const ts = parseInt(hexPart, 16);
    if (Number.isNaN(ts)) return null;
    const targetDate = new Date(ts);
    return Number.isNaN(targetDate.getTime()) ? null : targetDate;
  } catch (e) {
    return null;
  }
}

function generateExpiredNxToken() {
  const expiredDate = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const timeHex = expiredDate.getTime().toString(16);
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let randomPrefix = '';
  for (let i = 0; i < NX_RANDOM_CHAR_LEN; i++) randomPrefix += chars.charAt(Math.floor(Math.random() * chars.length));
  let randomSuffix = '';
  for (let i = 0; i < NX_RANDOM_CHAR_LEN; i++) randomSuffix += chars.charAt(Math.floor(Math.random() * chars.length));
  return randomPrefix + "NX" + timeHex + randomSuffix;
}

// --- FUNGSI SALIN TOKEN BERSIH ---
window.salinTokenChat = function(textTeks) {
  let tokenBersih = String(textTeks || "");
  const nxMatch = tokenBersih.match(/[A-Za-z0-9]{18}NX[0-9a-fA-F]+[A-Za-z0-9]{18}/);
  if (nxMatch && nxMatch[0]) {
    tokenBersih = nxMatch[0];
  } else if (tokenBersih.includes("Token Akses Resmi Anda:")) {
    const parts = tokenBersih.split("Token Akses Resmi Anda:");
    if (parts[1]) tokenBersih = parts[1].replace(/[`<>/b*]/g, '').trim();
  } else {
    tokenBersih = tokenBersih.replace(/<[^>]*>?/gm, '').trim();
  }

  navigator.clipboard.writeText(tokenBersih)
    .then(() => showGuardToast("Token bersih berhasil disalin!", true))
    .catch(() => showGuardToast("Gagal menyalin token!", false));
};

// --- AUTO-PILOT TOKEN 1 MINGGU ---
function generateAutomaticOneWeekToken() {
  const now = new Date();
  const dayOfWeek = now.getDay();
  const daysUntilSunday = (7 - dayOfWeek) % 7;

  const targetDate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + daysUntilSunday,
    23,
    59,
    59,
    999
  );

  const timeHex = targetDate.getTime().toString(16);
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let randomPrefix = '';
  for (let i = 0; i < NX_RANDOM_CHAR_LEN; i++) randomPrefix += chars.charAt(Math.floor(Math.random() * chars.length));
  let randomSuffix = '';
  for (let i = 0; i < NX_RANDOM_CHAR_LEN; i++) randomSuffix += chars.charAt(Math.floor(Math.random() * chars.length));
  return randomPrefix + "NX" + timeHex + randomSuffix;
}

// --- SINKRONISASI SERVER CONNECTION (ON / OFF -> POPUP "SERVER TERPUTUS") ---
async function syncServerConnectionStateFromCloud() {
  try {
    const res = await fetch(`${CLOUD_SERVER_CONN_ENDPOINT}?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();

    let isOnline = true;
    let disconnectMessage = "server terputus";

    if (data === false || data === "OFF" || data === "DISCONNECTED") {
      isOnline = false;
    } else if (data && typeof data === "object") {
      if (
        data.online === false ||
        data.connected === false ||
        data.status === "OFF" ||
        data.status === "SERVER_DISCONNECTED"
      ) {
        isOnline = false;
      }
      if (data.message || data.reason) {
        disconnectMessage = String(data.message || data.reason);
      }
    }

    cachedServerOnline = isOnline;
    if (isPermanentLockActive || isMaintenanceModeActive) {
      isServerDisconnectedActive = false;
      removeServerDisconnectedOverlay();
      return;
    }

    if (!isOnline) {
      isServerDisconnectedActive = true;
      showServerDisconnectedPopup(disconnectMessage);
    } else {
      isServerDisconnectedActive = false;
      removeServerDisconnectedOverlay();
    }
  } catch (e) {}
}

function removeServerDisconnectedOverlay() {
  const existing = document.getElementById("nx-server-disconnected-overlay");
  if (existing) existing.remove();
}

function showServerDisconnectedPopup(detailMsg = "server terputus") {
  if (isPermanentLockActive || isMaintenanceModeActive) return;

  let overlay = document.getElementById("nx-server-disconnected-overlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "nx-server-disconnected-overlay";
    overlay.style.cssText = `
      position: fixed; inset: 0; width: 100vw; height: 100vh;
      background: rgba(7, 11, 14, 0.90); backdrop-filter: blur(12px);
      z-index: 2147483640; display: flex; justify-content: center; align-items: center;
      padding: 20px; box-sizing: border-box;
    `;
    document.body.appendChild(overlay);
  }

  overlay.innerHTML = `
    <div style="width: min(100%, 400px); background: #0d151c; border: 2px solid #ef4444; border-radius: 18px; padding: 24px 22px; box-shadow: 0 28px 70px rgba(0, 0, 0, 0.95), 0 0 36px rgba(239, 68, 68, 0.35); font-family: monospace; color: #f8fafc; text-align: center; box-sizing: border-box;">
      <div style="width: 52px; height: 52px; border-radius: 50%; background: rgba(239, 68, 68, 0.15); border: 1.5px solid #ef4444; color: #f87171; display: flex; align-items: center; justify-content: center; margin: 0 auto 14px auto; font-size: 22px;">
        <i class="fa-solid fa-plug-circle-xmark"></i>
      </div>
      <div style="font-size: 11px; color: #fca5a5; letter-spacing: 1px; font-weight: bold; margin-bottom: 6px;">ERR_SERVER_DISCONNECTED</div>
      <h2 style="margin: 0 0 10px 0; font-size: 18px; color: #fff; font-weight: 800;">server terputus</h2>
      <p style="margin: 0 0 18px 0; font-size: 12px; color: #cbd5e1; line-height: 1.55;">
        ${escapeHtml(detailMsg)}<br>
        <span style="font-size: 10.5px; color: #94a3b8;">Akses aplikasi dihentikan sementara. Kamu masih bisa membuka <strong>Chat CS</strong> di pojok kanan bawah.</span>
      </p>
      <div style="display: flex; gap: 10px;">
        <button type="button" onclick="cekUlangKoneksiServerManual()" style="flex: 1; padding: 10px 12px; background: #16202a; border: 1px solid #334155; color: #e2e8f0; border-radius: 9px; cursor: pointer; font-family: monospace; font-size: 11.5px; font-weight: bold;">
          <i class="fa-solid fa-rotate"></i> Cek Koneksi
        </button>
        <button type="button" onclick="toggleChatWidget()" style="flex: 1; padding: 10px 12px; background: linear-gradient(135deg, #16a34a 0%, #15803d 100%); border: 1px solid #22c55e; color: #fff; border-radius: 9px; cursor: pointer; font-family: monospace; font-size: 11.5px; font-weight: bold;">
          <i class="fa-solid fa-headset"></i> Chat CS
        </button>
      </div>
    </div>
  `;
}

window.cekUlangKoneksiServerManual = async function() {
  showGuardToast("Memeriksa status koneksi server...", true);
  await syncServerConnectionStateFromCloud();
  if (!isServerDisconnectedActive) {
    showGuardToast("Koneksi server sudah kembali normal!", true);
  }
};

// --- FUNGSI NOTIFIKASI & GETAR LIVE BROADCAST ---
function playAlertSoundAndVibrate() {
  if ("vibrate" in navigator) {
    try { navigator.vibrate([300, 150, 300, 150, 500]); } catch (e) {}
  }
  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc1 = audioCtx.createOscillator();
    const gain1 = audioCtx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, audioCtx.currentTime);
    osc1.frequency.setValueAtTime(880, audioCtx.currentTime + 0.15);
    gain1.gain.setValueAtTime(0.15, audioCtx.currentTime);
    gain1.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.6);
    osc1.connect(gain1); gain1.connect(audioCtx.destination);
    osc1.start(); osc1.stop(audioCtx.currentTime + 0.6);
  } catch (e) {}
}

function tampilkanPopupWhatsApp(data) {
  const existingBanner = document.getElementById('nx-live-broadcast-banner');
  if (existingBanner) existingBanner.remove();
  playAlertSoundAndVibrate();

  const banner = document.createElement('div');
  banner.id = 'nx-live-broadcast-banner';
  banner.style.cssText = `
    position: fixed; top: 20px; left: 50%; transform: translateX(-50%) translateY(-50px);
    width: 92%; max-width: 460px; background: rgba(13, 21, 28, 0.98);
    border: 2px solid #ef4444; backdrop-filter: blur(14px);
    border-radius: 16px; padding: 20px; z-index: 2147483647;
    box-shadow: 0 25px 60px rgba(0, 0, 0, 0.95), 0 0 40px rgba(239, 68, 68, 0.4);
    font-family: monospace; color: #f8fafc; opacity: 0;
    transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
  `;
  const safeTs = escapeHtml(String(data.timestamp));
  const waktuPesan = escapeHtml(new Date(data.timestamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }));
  banner.innerHTML = `
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; border-bottom: 1px solid rgba(239, 68, 68, 0.3); padding-bottom: 8px;">
      <span style="font-size: 11.5px; color: #ef4444; font-weight: bold; letter-spacing: 0.5px; display: flex; align-items: center; gap: 6px;">
        <i class="fa-solid fa-triangle-exclamation fa-bounce"><b> PENGUMUMAN PENTING SYSTEM</b></i>
      </span>
      <span style="font-size: 10px; color: #94a3b8;">${waktuPesan} WIB</span>
    </div>
    <div style="font-size: 13.5px; line-height: 1.6; color: #fff; word-wrap: break-word; margin-bottom: 18px; background: rgba(239, 68, 68, 0.08); padding: 12px; border-radius: 10px; border: 1px solid rgba(239, 68, 68, 0.2);">
      ${escapeHtml(data.message)}
    </div>
    <div style="display: flex; gap: 10px;">
      <button type="button" onclick="tandaiBroadcastDibaca('${safeTs}')" style="flex: 1; background: #1e293b; border: 1px solid #475569; color: #cbd5e1; padding: 10px; border-radius: 8px; font-weight: bold; cursor: pointer; font-size: 11.5px; font-family: monospace;">✔ Tandai Dibaca</button>
      <button type="button" onclick="bukaChatDariBroadcast('${safeTs}')" style="flex: 1; background: linear-gradient(135deg, #16a34a 0%, #15803d 100%); border: 1px solid #22c55e; color: white; padding: 10px; border-radius: 8px; font-weight: bold; cursor: pointer; font-size: 11.5px; font-family: monospace;">💬 Balas Chat</button>
    </div>
  `;
  document.body.appendChild(banner);
  setTimeout(() => { banner.style.transform = 'translateX(-50%) translateY(0)'; banner.style.opacity = '1'; }, 50);
}

window.tandaiBroadcastDibaca = function(timestamp) {
  localStorage.setItem('gudang_last_broadcast_ts', String(timestamp));
  lastReadBroadcastTimestamp = String(timestamp);
  const banner = document.getElementById('nx-live-broadcast-banner');
  if (banner) {
    banner.style.transform = 'translateX(-50%) translateY(-30px)'; banner.style.opacity = '0';
    setTimeout(() => banner.remove(), 400);
  }
};

window.bukaChatDariBroadcast = function(timestamp) {
  tandaiBroadcastDibaca(timestamp);
  if (!isChatOpen) toggleChatWidget();
};

function mulaiPantauBroadcastRealtime() {
  async function cekInstantBroadcast() {
    try {
      const res = await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/broadcast.json?t=${Date.now()}`, { cache: "no-store" });
      const data = await res.json();
      if (!data || !data.message || !data.timestamp) return;
      const currentReadTs = localStorage.getItem('gudang_last_broadcast_ts');
      if (currentReadTs !== String(data.timestamp) && !document.getElementById('nx-live-broadcast-banner')) {
        tampilkanPopupWhatsApp(data);
      }
    } catch (e) {}
  }
  cekInstantBroadcast();
  setInterval(cekInstantBroadcast, 3500);
  window.addEventListener('focus', cekInstantBroadcast);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) cekInstantBroadcast(); });
}

// --- INJEKSI WIDGET LIVE CHAT MELAYANG (TETAP AKTIF SAAT SERVER TERPUTUS) ---
function injectFloatingChatWidget() {
  if (document.getElementById('nx-chat-wrapper')) return;

  const wrapper = document.createElement('div');
  wrapper.id = 'nx-chat-wrapper';
  wrapper.style.cssText = "position: fixed; bottom: 20px; right: 20px; z-index: 2147483645; font-family: monospace;";

  wrapper.innerHTML = `
    <button id="nx-chat-toggle-btn" onclick="toggleChatWidget()" style="position: relative; width: 50px; height: 50px; border-radius: 50%; background: linear-gradient(135deg, #16a34a 0%, #15803d 100%); color: white; border: 2px solid #22c55e; font-size: 20px; box-shadow: 0 8px 25px rgba(22, 163, 74, 0.45); cursor: pointer; display: flex; justify-content: center; align-items: center; transition: transform 0.2s;">
      <i class="fa-solid fa-headset"></i>
      <span id="nx-chat-unread-dot" style="position: absolute; top: -2px; right: -2px; background: #ef4444; color: white; font-size: 10px; font-weight: bold; min-width: 18px; height: 18px; border-radius: 99px; display: none; justify-content: center; align-items: center; padding: 0 4px;">0</span>
    </button>

    <div id="nx-chat-window" style="position: fixed; bottom: 80px; right: 20px; width: min(350px, calc(100vw - 32px)); max-height: 440px; background: #0d151c; border: 1.5px solid #22c55e; border-radius: 16px; box-shadow: 0 20px 50px rgba(0,0,0,0.85); display: none; flex-direction: column; overflow: hidden; z-index: 2147483646;">
      <div style="background: rgba(15, 23, 32, 0.95); padding: 12px 14px; border-bottom: 1px solid rgba(255,255,255,0.08); display: flex; justify-content: space-between; align-items: center;">
        <div>
          <div style="font-size: 12px; font-weight: bold; color: #22c55e; display: flex; align-items: center; gap: 6px;"><i class="fa-solid fa-headset"></i> Live Chat System</div>
          <div id="nx-chat-staff-name-display" style="font-size: 10px; color: #94a3b8; cursor: pointer;" onclick="gantiNamaStaf()" title="Klik untuk ganti nama">Staf: Memuat... ✎</div>
        </div>
        <div style="display: flex; align-items: center; gap: 8px;">
          <button onclick="hapusSemuaRiwayatChat()" title="Bersihkan Riwayat Chat" style="background: none; border: none; color: #ef4444; font-size: 14px; cursor: pointer;"><i class="fa-solid fa-trash-can"></i></button>
          <button onclick="toggleChatWidget()" style="background: none; border: none; color: #94a3b8; font-size: 18px; cursor: pointer;">&times;</button>
        </div>
      </div>

      <div id="nx-chat-messages" style="flex: 1; padding: 12px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; font-size: 11.5px; max-height: 260px;">
        <div style="color: #64748b; text-align: center; margin: auto;">Memuat percakapan...</div>
      </div>

      <div id="nx-typing-indicator" style="font-size: 10px; color: #22c55e; font-style: italic; padding: 0 12px 4px 12px; display: none;">System sedang mengetik...</div>

      <div style="padding: 8px 10px; background: rgba(15,23,32,0.8); border-top: 1px solid rgba(255,255,255,0.05); display: flex; gap: 6px;">
        <button onclick="ajukanPerpanjanganTokenOtomatis()" style="background: rgba(34, 197, 94, 0.14); border: 1px solid rgba(34, 197, 94, 0.4); color: #22c55e; padding: 6px 8px; border-radius: 7px; font-size: 10px; font-weight: bold; cursor: pointer; flex: 1; font-family: monospace;">⚡ Minta Perpanjangan (1 Minggu)</button>
      </div>

      <div style="padding: 10px; background: #070b0e; display: flex; gap: 6px; border-top: 1px solid rgba(255,255,255,0.08);">
        <input type="text" id="nx-chat-input" placeholder="Ketik pesan ke system..." oninput="handleStaffTyping()" onkeypress="if(event.key === 'Enter') kirimPesanStaf()" style="flex: 1; padding: 8px 10px; background: #0d151c; border: 1px solid #263440; color: #f8fafc; border-radius: 8px; font-size: 11px; outline: none; font-family: monospace;" />
        <button onclick="kirimPesanStaf()" style="background: #16a34a; border: none; color: white; padding: 8px 12px; border-radius: 8px; font-weight: bold; cursor: pointer; font-size: 11px; font-family: monospace;">Kirim</button>
      </div>
    </div>
  `;

  document.body.appendChild(wrapper);
  updateStaffNameDisplay();
  mulaiPollingChatStaf();
}

function updateStaffNameDisplay() {
  const el = document.getElementById('nx-chat-staff-name-display');
  if (el) el.innerHTML = `Staf: <b style="color: #fff;">${escapeHtml(getActiveStaffName())}</b> ✎`;
}

window.gantiNamaStaf = async function() {
  const baru = await showNxStaffNameModal({
    title: "GANTI NAMA STAF",
    message: "Masukkan nama baru kamu untuk riwayat chat & kehadiran:",
    placeholder: "Contoh: Siti - Admin",
    defaultValue: getActiveStaffName(),
    confirmText: "Simpan Nama"
  });
  if (baru && baru.trim() !== "") {
    localStorage.setItem(NX_STAFF_NAME_KEY, baru.trim());
    updateStaffNameDisplay();
    sendStaffPresenceHeartbeat();
    muatPesanStaf();
  }
};

window.toggleChatWidget = function() {
  const win = document.getElementById('nx-chat-window');
  isChatOpen = (win.style.display === 'none' || win.style.display === '');
  win.style.display = isChatOpen ? 'flex' : 'none';
  if (isChatOpen) {
    markNxUserActivity();
    sendStaffPresenceHeartbeat();
    muatPesanStaf();
    tandaiPesanSebagaiTerbaca();
    setTimeout(() => document.getElementById('nx-chat-input').focus(), 100);
  }
};

window.hapusPesanStaf = async function(messageKey) {
  const yakin = await showNxConfirmModal({
    title: "HAPUS PESAN",
    message: "Hapus pesan ini dari percakapan?",
    confirmText: "Hapus",
    cancelText: "Batal",
    danger: true
  });
  if (!yakin) return;
  const staffKey = getStaffRoomKey();
  try {
    await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${encodeURIComponent(staffKey)}/messages/${encodeURIComponent(messageKey)}.json`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: "🚫 Pesan telah dihapus" })
    });
    muatPesanStaf();
  } catch (e) {}
};

window.hapusSemuaRiwayatChat = async function() {
  const yakin = await showNxConfirmModal({
    title: "BERSIHKAN RIWAYAT CHAT",
    message: "Hapus seluruh riwayat chat Anda dengan System secara permanen?",
    confirmText: "Bersihkan",
    cancelText: "Batal",
    danger: true
  });
  if (!yakin) return;
  const staffKey = getStaffRoomKey();
  const staffName = getActiveStaffName();
  try {
    await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${encodeURIComponent(staffKey)}/messages.json`, { method: 'DELETE' });
    await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${encodeURIComponent(staffKey)}/messages.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sender: 'bot', text: `Riwayat chat dibersihkan oleh ${staffName}.`, time: Date.now(), read: true })
    });
    muatPesanStaf();
    showGuardToast("Riwayat chat berhasil dibersihkan!", true);
  } catch (e) {}
};

async function tandaiPesanSebagaiTerbaca() {
  const staffKey = getStaffRoomKey();
  try {
    const res = await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${encodeURIComponent(staffKey)}/messages.json`);
    const data = await res.json() || {};
    let updates = {};
    Object.keys(data).forEach(k => {
      if ((data[k].sender === 'owner' || data[k].sender === 'bot') && !data[k].read) {
        updates[`${k}/read`] = true;
      }
    });
    if (Object.keys(updates).length > 0) {
      await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${encodeURIComponent(staffKey)}/messages.json`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(updates)
      });
    }
    const dot = document.getElementById('nx-chat-unread-dot');
    if (dot) dot.style.display = 'none';
  } catch (e) {}
}

async function handleStaffTyping() {
  markNxUserActivity();
  const staffKey = getStaffRoomKey();
  clearTimeout(typingTimeout);
  await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${encodeURIComponent(staffKey)}/typing_staff.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: 'true' });
  typingTimeout = setTimeout(async () => {
    await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${encodeURIComponent(staffKey)}/typing_staff.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: 'false' });
  }, 2000);
}

window.kirimPesanStaf = async function() {
  markNxUserActivity();
  const input = document.getElementById('nx-chat-input');
  const text = input.value.trim();
  if (!text) return;

  let staffName = localStorage.getItem(NX_STAFF_NAME_KEY);
  if (!staffName || staffName.trim() === "") {
    const entered = await showNxStaffNameModal({
      title: "IDENTIFIKASI NAMA STAF",
      message: "Masukkan nama kamu sebelum mengirim pesan ke System:",
      placeholder: "Contoh: Siti - Admin",
      defaultValue: "",
      confirmText: "Kirim Pesan"
    });
    if (!entered) return;
    localStorage.setItem(NX_STAFF_NAME_KEY, entered);
    updateStaffNameDisplay();
  }

  const cleanStaffName = getActiveStaffName();
  const staffKey = getStaffRoomKey();
  input.value = "";

  try {
    await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${encodeURIComponent(staffKey)}.json`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ staffName: cleanStaffName, lastActive: Date.now() })
    });
    await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${encodeURIComponent(staffKey)}/messages.json`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sender: 'staff', senderName: cleanStaffName, text, time: Date.now(), read: false })
    });
    muatPesanStaf();
  } catch (e) { showGuardToast("Gagal mengirim pesan!", false); }
};

window.ajukanPerpanjanganTokenOtomatis = async function() {
  markNxUserActivity();
  let staffName = localStorage.getItem(NX_STAFF_NAME_KEY);
  if (!staffName || staffName.trim() === "") {
    const entered = await showNxStaffNameModal({
      title: "IDENTIFIKASI NAMA STAF",
      message: "Masukkan nama kamu sebelum mengajukan perpanjangan masa aktif:",
      placeholder: "Contoh: Siti - Admin",
      defaultValue: "",
      confirmText: "Ajukan Perpanjangan"
    });
    if (!entered) return;
    localStorage.setItem(NX_STAFF_NAME_KEY, entered);
    updateStaffNameDisplay();
  }

  const cleanStaffName = getActiveStaffName();
  const staffKey = getStaffRoomKey();
  const waktuSekarang = Date.now();

  try {
    await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${encodeURIComponent(staffKey)}.json`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ staffName: cleanStaffName, lastActive: waktuSekarang, token_request: { status: 'pending', requested_at: waktuSekarang } })
    });
    await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${encodeURIComponent(staffKey)}/messages.json`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sender: 'staff', senderName: cleanStaffName, text: "⚡ Mengajukan perpanjangan masa aktif aplikasi (Otomatis 1 Minggu).", time: waktuSekarang, read: false })
    });

    showGuardToast("Permintaan dikirim! System sedang memproses token otomatis...", true);
    muatPesanStaf();

    setTimeout(async () => {
      try {
        const res = await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${encodeURIComponent(staffKey)}/token_request.json?t=${Date.now()}`, { cache: "no-store" });
        const tr = await res.json();
        if (tr && tr.status === 'pending') {
          const tokenOtomatis = generateAutomaticOneWeekToken();
          const pesanBalasan = `🤖 [AUTO-SYSTEM]\nPermintaan perpanjangan masa aktif Anda telah diproses otomatis oleh System (Batas maksimal & pembaruan otomatis: **1 Minggu**).\n\nToken Akses Resmi Anda:\n\`${tokenOtomatis}\`\n\n*(Silakan salin token di atas untuk memperpanjang masa aktif aplikasi)*`;

          await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${encodeURIComponent(staffKey)}/messages.json`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sender: 'bot', text: pesanBalasan, time: Date.now(), read: false })
          });
          await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${encodeURIComponent(staffKey)}/token_request.json`, {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'approved', approved_at: Date.now() })
          });
          muatPesanStaf();
          showGuardToast("Token baru 1 minggu berhasil diterbitkan oleh System!", true);
        }
      } catch (e) {}
    }, 3000);
  } catch (e) { showGuardToast("Gagal mengajukan perpanjangan!", false); }
};

async function muatPesanStaf() {
  const staffKey = getStaffRoomKey();
  const container = document.getElementById('nx-chat-messages');
  const dot = document.getElementById('nx-chat-unread-dot');
  const typingEl = document.getElementById('nx-typing-indicator');
  if (!container) return;

  try {
    const res = await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${encodeURIComponent(staffKey)}.json?t=${Date.now()}`, { cache: "no-store" });
    const data = await res.json();

    if (!data) {
      container.innerHTML = `<div style="color: #64748b; text-align: center; margin: auto; font-size: 11px;">Belum ada pesan. Klik tombol <b>⚡ Minta Perpanjangan</b> atau ketik pesan ke System.</div>`;
      return;
    }

    if (typingEl) typingEl.style.display = (data.typing_owner === true) ? 'block' : 'none';

    const messages = data.messages || {};
    let unreadCount = 0;
    let html = "";

    Object.keys(messages).forEach(msgKey => {
      const m = messages[msgKey];
      const waktu = m.time ? new Date(m.time).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : "";
      const rawText = String(m.text ?? "");
      const copyKey = registerChatCopyPayload(rawText);
      const safeMsgKey = escapeHtml(msgKey);
      const formattedText = escapeHtml(rawText).replace(/\n/g, "<br>");

      if (m.sender === 'owner') {
        if (!m.read) unreadCount++;
        html += `<div style="background: rgba(34, 197, 94, 0.16); border: 1px solid rgba(34, 197, 94, 0.4); color: #f8fafc; padding: 8px 28px 8px 10px; border-radius: 10px; align-self: flex-start; max-width: 85%; position: relative;"><div>${formattedText}</div><button type="button" onclick="salinPayloadById('${copyKey}')" title="Salin Pesan" style="position: absolute; top: 6px; right: 6px; background: rgba(34, 197, 94, 0.2); border: 1px solid rgba(34, 197, 94, 0.5); color: #22c55e; border-radius: 5px; padding: 2px 5px; cursor: pointer; font-size: 9px;"><i class="fa-solid fa-copy"></i></button><div style="font-size: 8.5px; color: #22c55e; margin-top: 3px;">System • ${escapeHtml(waktu)}</div></div>`;
      } else if (m.sender === 'bot') {
        if (!m.read) unreadCount++;
        html += `<div style="background: rgba(16, 185, 129, 0.14); border: 1px dashed rgba(16, 185, 129, 0.45); color: #6ee7b7; padding: 8px 28px 8px 10px; border-radius: 10px; align-self: flex-start; max-width: 85%; position: relative;"><div>${formattedText}</div><button type="button" onclick="salinPayloadById('${copyKey}')" title="Salin Token / Pesan" style="position: absolute; top: 6px; right: 6px; background: rgba(16, 185, 129, 0.25); border: 1px solid #10b981; color: #fff; border-radius: 5px; padding: 2px 5px; cursor: pointer; font-size: 9px;"><i class="fa-solid fa-copy"></i></button><div style="font-size: 8.5px; color: #34d399; margin-top: 3px;">Auto-Pilot System • ${escapeHtml(waktu)}</div></div>`;
      } else {
        html += `<div style="background: #1e293b; color: #f8fafc; padding: 8px 26px 8px 10px; border-radius: 10px; align-self: flex-end; max-width: 85%; position: relative;"><div>${formattedText}</div><button type="button" onclick="hapusPesanStaf('${safeMsgKey}')" title="Hapus Pesan" style="position: absolute; top: 6px; right: 6px; background: none; border: none; color: #f87171; cursor: pointer; font-size: 10px;"><i class="fa-solid fa-trash"></i></button><div style="font-size: 8.5px; color: #94a3b8; margin-top: 3px; text-align: right;">${escapeHtml(m.senderName || 'Anda')} • ${escapeHtml(waktu)}</div></div>`;
      }
    });

    container.innerHTML = html || `<div style="color: #64748b; text-align: center; margin: auto;">Belum ada pesan.</div>`;
    container.scrollTop = container.scrollHeight;

    if (unreadCount > 0 && !isChatOpen) {
      if (dot) { dot.innerText = unreadCount; dot.style.display = 'flex'; }
    } else if (isChatOpen && unreadCount > 0) {
      tandaiPesanSebagaiTerbaca();
    } else if (dot) {
      dot.style.display = 'none';
    }
  } catch (e) {}
}

function mulaiPollingChatStaf() {
  if (chatPollingInterval) clearInterval(chatPollingInterval);
  muatPesanStaf();
  chatPollingInterval = setInterval(muatPesanStaf, 3000);
}

// --- LOGIKA INTI PENGAMANAN ---
function redirectToMaintenancePage() {
  const path = (window.location.pathname || "").toLowerCase();
  if (path.endsWith("/maintenance.html") || path === "maintenance.html") return;
  try {
    window.location.replace(MAINTENANCE_PAGE_URL);
  } catch (e) {
    window.location.href = MAINTENANCE_PAGE_URL;
  }
}

async function fetchLicenseFromCloud() {
  try {
    const response = await fetch(`${CLOUD_LICENSE_ENDPOINT}?t=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) return null;
    const data = await response.json();
    cachedCloudData = data;
    return data;
  } catch (err) {
    return null;
  }
}

function getEffectiveToken(cloudData) {
  if (cloudData && typeof cloudData.token === "string" && cloudData.token.trim().length > 0) {
    return cloudData.token.trim();
  }
  const localToken = localStorage.getItem(NX_STORAGE_KEY);
  return localToken && localToken.trim().length > 0 ? localToken.trim() : null;
}

function isCloudPermanentLock(cloudData) {
  return Boolean(cloudData && (cloudData.permanent === true || cloudData.status === "LOCKED_PERM"));
}

function isCloudMaintenanceMode(cloudData) {
  return Boolean(cloudData && (cloudData.maintenance === true || cloudData.status === "MAINTENANCE"));
}

function isCloudTemporaryLock(cloudData) {
  return Boolean(cloudData && (cloudData.locked === true || cloudData.status === "LOCKED_TEMP"));
}

function showPermanentLockScreen() {
  if (isPermanentLockActive) return;
  isPermanentLockActive = true;
  isMaintenanceModeActive = false;
  isServerDisconnectedActive = false;
  removeServerDisconnectedOverlay();
  removeExistingPrompt();
  removeExistingBanner();
  removeStaffPresenceNow(false);

  const blocker = document.createElement("div");
  blocker.id = "nx-permanent-lock-overlay";
  blocker.style.cssText = `
    position: fixed; inset: 0; width: 100vw; height: 100vh;
    background: #070b0e; z-index: 2147483647;
    display: flex; justify-content: center; align-items: center; padding: 20px; box-sizing: border-box;
  `;

  blocker.innerHTML = `
    <div style="width: min(100%, 420px); background: rgba(15, 23, 32, 0.96); border: 1.5px solid rgba(239, 68, 68, 0.55); border-radius: 18px; padding: 28px 24px; text-align: center; box-shadow: 0 25px 70px rgba(0, 0, 0, 0.85); color: #f8fafc; font-family: monospace;">
      <div style="width: 58px; height: 58px; border-radius: 50%; background: rgba(239, 68, 68, 0.14); border: 1px solid rgba(239, 68, 68, 0.45); color: #f87171; font-size: 24px; display: flex; align-items: center; justify-content: center; margin: 0 auto 16px auto;">
        <i class="fa-solid fa-lock"></i>
      </div>
      <div style="font-size: 11px; letter-spacing: 1px; color: #f87171; font-weight: bold; margin-bottom: 6px;">SYSTEM ACCESS LOCKED</div>
      <h2 style="margin: 0 0 10px 0; font-size: 20px; color: #fff;">Aplikasi Dikunci Permanen</h2>
      <p style="margin: 0; font-size: 12.5px; color: #94a3b8; line-height: 1.55;">Lisensi sistem telah dihentikan secara permanen oleh System. Aplikasi tidak dapat digunakan lagi pada perangkat ini.</p>
    </div>
  `;

  document.body.innerHTML = "";
  document.body.appendChild(blocker);
}

function removeExistingPrompt() {
  const existing = document.getElementById("nx-license-modal-overlay");
  if (existing) existing.remove();
  isExpiredPromptActive = false;
  isModalOpen = false;
}

function removeExistingBanner() {
  const existing = document.getElementById("nx-expiry-warning-banner");
  if (existing) existing.remove();
}

function showExpiredTokenPrompt(targetDate, cloudData) {
  if (isPermanentLockActive || isMaintenanceModeActive) return;
  if (isServerDisconnectedActive) return;
  if (isModalOpen) return;

  isExpiredPromptActive = true;
  isModalOpen = true;

  let overlay = document.getElementById("nx-license-modal-overlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "nx-license-modal-overlay";
    overlay.style.cssText = `
      position: fixed; inset: 0; width: 100vw; height: 100vh;
      background: rgba(7, 11, 14, 0.65); backdrop-filter: blur(8px);
      z-index: 2147483640; display: flex; justify-content: center; align-items: center;
      padding: 20px; box-sizing: border-box;
    `;
    document.body.appendChild(overlay);
  }

  const formattedExpiry = targetDate && !Number.isNaN(targetDate.getTime())
    ? targetDate.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) + " WIB"
    : "Tidak diketahui";

  overlay.innerHTML = `
    <div style="width: min(100%, 420px); background: #0d151c; border: 1.5px solid rgba(239, 68, 68, 0.5); border-radius: 18px; padding: 24px 22px; box-shadow: 0 25px 65px rgba(0, 0, 0, 0.85); color: #f8fafc; font-family: monospace; text-align: center; box-sizing: border-box;">
      <div style="width: 50px; height: 50px; border-radius: 50%; background: rgba(239, 68, 68, 0.14); border: 1px solid rgba(239, 68, 68, 0.45); color: #f87171; font-size: 20px; display: flex; align-items: center; justify-content: center; margin: 0 auto 12px auto;">
        <i class="fa-solid fa-key"></i>
      </div>
      <div style="font-size: 10.5px; letter-spacing: 0.8px; color: #f87171; font-weight: bold; margin-bottom: 4px;">TOKEN MASA AKTIF BERAKHIR</div>
      <h3 style="margin: 0 0 8px 0; font-size: 17px; color: #fff;">Masukkan Token Lisensi Baru</h3>
      <p style="margin: 0 0 14px 0; font-size: 11.5px; color: #94a3b8; line-height: 1.5;">Masa aktif token sebelumnya telah berakhir pada <strong style="color: #fca5a5;">${escapeHtml(formattedExpiry)}</strong>. Anda dapat meminta perpanjangan otomatis lewat tombol chat di pojok kanan bawah.</p>

      <input type="text" id="nxTokenInputField" placeholder="Tempel Token NX Baru di sini..." autocomplete="off" style="width: 100%; padding: 11px 12px; background: #070b0e; border: 1px solid #263440; border-radius: 10px; color: #22c55e; font-family: monospace; font-size: 12px; margin-bottom: 10px; outline: none; box-sizing: border-box;" />
      <div id="nxTokenErrorMsg" style="min-height: 18px; font-size: 11px; color: #f87171; margin-bottom: 10px; text-align: left;"></div>

      <button type="button" id="nxSubmitTokenBtn" style="width: 100%; padding: 11px 14px; background: linear-gradient(135deg, #16a34a 0%, #15803d 100%); border: 1px solid #22c55e; border-radius: 10px; color: #fff; font-weight: bold; font-size: 12.5px; cursor: pointer; font-family: monospace;">
        Aktifkan Token Sekarang
      </button>
    </div>
  `;

  const inputEl = overlay.querySelector("#nxTokenInputField");
  const errorEl = overlay.querySelector("#nxTokenErrorMsg");
  const submitBtn = overlay.querySelector("#nxSubmitTokenBtn");

  const handleActivate = async () => {
    const rawToken = (inputEl.value || "").trim();
    if (!rawToken) {
      errorEl.textContent = "Silakan masukkan token terlebih dahulu.";
      return;
    }

    const parsedDate = decodeNxToken(rawToken);
    if (!parsedDate || Number.isNaN(parsedDate.getTime())) {
      errorEl.textContent = "Format token tidak valid.";
      return;
    }

    if (parsedDate.getTime() <= Date.now()) {
      errorEl.textContent = "Token tersebut sudah kedaluwarsa.";
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Menyimpan ke Cloud...";
    errorEl.textContent = "";

    try {
      localStorage.setItem(NX_STORAGE_KEY, rawToken);
      const patchBody = {
        token: rawToken,
        prev_token: null,
        locked: false,
        permanent: false,
        maintenance: false,
        status: "ACTIVE",
        expiry: parsedDate.toISOString(),
        updated_at: Date.now()
      };

      const res = await fetch(CLOUD_LICENSE_ENDPOINT, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patchBody)
      });

      if (!res.ok) throw new Error("Gagal menyimpan ke Firebase");

      cachedCloudData = Object.assign({}, cloudData || {}, patchBody);
      removeExistingPrompt();
      showGuardToast("Token baru berhasil diaktifkan!", true);
      evaluateLicenseState(cachedCloudData);
    } catch (e) {
      submitBtn.disabled = false;
      submitBtn.textContent = "Aktifkan Token Sekarang";
      errorEl.textContent = "Gagal menyimpan token ke server. Coba lagi.";
    }
  };

  submitBtn.addEventListener("click", handleActivate);
  inputEl.addEventListener("keydown", (e) => { if (e.key === "Enter") handleActivate(); });
  setTimeout(() => inputEl.focus(), 60);
}

function showExpiryWarningBanner(targetDate) {
  if (isPermanentLockActive || isMaintenanceModeActive) return;
  if (document.getElementById("nx-expiry-warning-banner")) return;

  const banner = document.createElement("div");
  banner.id = "nx-expiry-warning-banner";
  banner.style.cssText = `
    position: fixed; top: 14px; left: 50%; transform: translateX(-50%);
    z-index: 2147483635; background: rgba(15, 23, 32, 0.96);
    border: 1px solid rgba(245, 158, 11, 0.6); color: #fde68a;
    padding: 8px 14px; border-radius: 10px; font-family: monospace; font-size: 11px;
    box-shadow: 0 10px 25px rgba(0,0,0,0.5); display: flex; align-items: center; gap: 8px;
  `;
  const jamStr = targetDate.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  banner.innerHTML = `<i class="fa-solid fa-triangle-exclamation" style="color:#f59e0b;"></i> <span>Masa aktif segera berakhir (<b>${escapeHtml(jamStr)} WIB</b>).</span>`;
  document.body.appendChild(banner);
}

function evaluateLicenseState(cloudData) {
  if (!cloudData) return;

  if (isCloudPermanentLock(cloudData)) {
    showPermanentLockScreen();
    return;
  }

  if (isCloudMaintenanceMode(cloudData)) {
    isMaintenanceModeActive = true;
    removeExistingPrompt();
    removeExistingBanner();
    removeServerDisconnectedOverlay();
    removeStaffPresenceNow(false);
    redirectToMaintenancePage();
    return;
  }

  isMaintenanceModeActive = false;

  if (isServerDisconnectedActive) {
    removeExistingPrompt();
    showServerDisconnectedPopup();
    return;
  }

  const tempLock = isCloudTemporaryLock(cloudData);
  const token = getEffectiveToken(cloudData);
  const targetDate = decodeNxToken(token);
  const now = Date.now();

  if (tempLock) {
    removeExistingBanner();
    showExpiredTokenPrompt(targetDate || new Date(now - 1000), cloudData);
    return;
  }

  if (!targetDate) return;

  const remainingMs = targetDate.getTime() - now;
  if (remainingMs <= 0) {
    removeExistingBanner();
    showExpiredTokenPrompt(targetDate, cloudData);
  } else {
    removeExistingPrompt();
    if (remainingMs <= 3600000) {
      showExpiryWarningBanner(targetDate);
    } else {
      removeExistingBanner();
    }
  }
}

function showGuardToast(msg, isSuccess = true) {
  const toast = document.createElement('div');
  toast.style.cssText = `
    position: fixed; bottom: 80px; left: 50%; transform: translateX(-50%);
    background: ${isSuccess ? '#10b981' : '#ef4444'}; color: white;
    padding: 10px 18px; border-radius: 10px; font-family: monospace;
    font-size: 11.5px; font-weight: bold; box-shadow: 0 10px 25px rgba(0,0,0,0.4);
    z-index: 2147483647; text-align: center;
  `;
  toast.innerText = msg;
  document.body.appendChild(toast);
  setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, 2800);
}

async function runGuardCheckCycle() {
  const cloudData = await fetchLicenseFromCloud();
  if (cloudData) {
    evaluateLicenseState(cloudData);
  }
  await syncServerConnectionStateFromCloud();
}

function initNxGuard() {
  injectFloatingChatWidget();
  startStaffPresenceHeartbeat();
  mulaiPantauBroadcastRealtime();
  runGuardCheckCycle();

  setInterval(() => {
    runGuardCheckCycle();
  }, 4000);

  window.addEventListener("focus", () => {
    markNxUserActivity();
    runGuardCheckCycle();
    sendStaffPresenceHeartbeat();
    muatPesanStaf();
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initNxGuard);
} else {
  initNxGuard();
}
