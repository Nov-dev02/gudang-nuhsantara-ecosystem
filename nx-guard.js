// =========================================================================
// 🛡️ GUDANG NUHSANTARA - 100% PURE CLOUD FIREBASE GUARD & PRO LIVE CHAT (v5.4)
// =========================================================================

const FIREBASE_DB_URL = "https://gudang-nuhsantara-auth-default-rtdb.asia-southeast1.firebasedatabase.app";
const CLOUD_LICENSE_ENDPOINT = `${FIREBASE_DB_URL}/gudang_nuhsantara/license.json`;
const CLOUD_SERVER_CONN_ENDPOINT = `${FIREBASE_DB_URL}/gudang_nuhsantara/server_connection.json`;

const NX_FIREBASE_API_KEY = "AIzaSyCOT-wtQZozXJXbwiwEVCAHAbsfAleuZzI";
const NX_FB_SERVICE_EMAIL = "tkreggaevibe@gmail.com";
const NX_FB_SERVICE_PASSWORD = "Tkreggae26";
const NX_FB_TOKEN_KEY = "nx_fb_id_token";
const NX_FB_TOKEN_EXP_KEY = "nx_fb_id_token_exp";

const NX_RANDOM_CHAR_LEN = 18;
let universalChatPollInterval = null;
let staffTypingTimeout = null;
let guardToastTimeout = null;
let nxAuthPromise = null;
let pendingOptimisticMessages = [];

function getNxFirebaseAuthToken() {
  if (typeof window.getFirebaseIdToken === "function") {
    try {
      const t = window.getFirebaseIdToken();
      if (typeof t === "string" && t.trim()) return t.trim();
    } catch (e) {}
  }
  if (typeof window.NX_FIREBASE_ID_TOKEN === "string" && window.NX_FIREBASE_ID_TOKEN.trim()) {
    return window.NX_FIREBASE_ID_TOKEN.trim();
  }
  try {
    const expNx = Number(localStorage.getItem(NX_FB_TOKEN_EXP_KEY) || 0);
    const savedNx = localStorage.getItem(NX_FB_TOKEN_KEY) || "";
    if (savedNx.trim() && expNx > Date.now()) return savedNx.trim();

    const expPo = Number(localStorage.getItem("po_fb_id_token_exp") || 0);
    const savedPo = localStorage.getItem("po_fb_id_token") || "";
    if (savedPo.trim() && expPo > Date.now()) return savedPo.trim();
  } catch (e) {}
  return "";
}

async function signInNxFirebaseAuth(forceRefresh = false) {
  if (!forceRefresh) {
    const existing = getNxFirebaseAuthToken();
    if (existing) return existing;
  }
  if (nxAuthPromise) return nxAuthPromise;

  nxAuthPromise = (async () => {
    try {
      const res = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${NX_FIREBASE_API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: NX_FB_SERVICE_EMAIL,
            password: NX_FB_SERVICE_PASSWORD,
            returnSecureToken: true
          })
        }
      );
      const data = await res.json();
      if (!res.ok || !data?.idToken) {
        throw new Error(data?.error?.message || "Gagal login Firebase Auth");
      }
      const expiresInSec = Number(data.expiresIn || 3600);
      const expiresAt = Date.now() + Math.max(60, expiresInSec - 120) * 1000;
      try {
        localStorage.setItem(NX_FB_TOKEN_KEY, data.idToken);
        localStorage.setItem(NX_FB_TOKEN_EXP_KEY, String(expiresAt));
        localStorage.setItem("po_fb_id_token", data.idToken);
        localStorage.setItem("po_fb_id_token_exp", String(expiresAt));
      } catch (e) {}
      return data.idToken;
    } finally {
      nxAuthPromise = null;
    }
  })();

  return nxAuthPromise;
}

function appendAuthToRtdbUrl(url, tokenOverride = "") {
  const token = tokenOverride || getNxFirebaseAuthToken();
  if (!token) return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}auth=${encodeURIComponent(token)}`;
}

async function nxFirebaseFetch(url, options = {}, retry = true) {
  let token = getNxFirebaseAuthToken();
  if (!token) {
    try {
      token = await signInNxFirebaseAuth(false);
    } catch (e) {}
  }

  let res = await fetch(appendAuthToRtdbUrl(url, token), {
    cache: "no-store",
    ...options
  });

  if (res.status === 401 && retry) {
    try {
      localStorage.removeItem(NX_FB_TOKEN_KEY);
      localStorage.removeItem(NX_FB_TOKEN_EXP_KEY);
      localStorage.removeItem("po_fb_id_token");
      localStorage.removeItem("po_fb_id_token_exp");
      token = await signInNxFirebaseAuth(true);
      res = await fetch(appendAuthToRtdbUrl(url, token), {
        cache: "no-store",
        ...options
      });
    } catch (e) {}
  }
  return res;
}

function escapeGuardHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function injectKaliGuardStyle() {
  if (document.getElementById("nx-kali-guard-style")) {
    document.getElementById("nx-kali-guard-style").remove();
  }

  const style = document.createElement("style");
  style.id = "nx-kali-guard-style";
  style.textContent = `
    @keyframes nxKaliCursorBlink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }
    @keyframes nxKaliWrenchWork { 0% { transform: rotate(0deg) scale(1); } 14% { transform: rotate(-20deg) scale(1.06); } 28% { transform: rotate(16deg) scale(1.06); } 42% { transform: rotate(-12deg) scale(1.03); } 56%, 100% { transform: rotate(0deg) scale(1); } }
    @keyframes nxKaliPulseDot { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.45; transform: scale(0.85); } }
    .nx-kali-overlay { position: fixed; inset: 0; width: 100vw; height: 100vh; background: radial-gradient(circle at 15% 15%, rgba(56, 189, 248, 0.06) 0%, transparent 42%), radial-gradient(circle at 85% 85%, rgba(244, 63, 94, 0.06) 0%, transparent 45%), linear-gradient(180deg, #040811 0%, #020409 100%); backdrop-filter: blur(18px); z-index: 2147483640; display: flex; justify-content: center; align-items: center; padding: 18px; font-family: 'JetBrains Mono', 'IBM Plex Mono', 'Fira Code', Consolas, monospace; color: #cbd5e1; box-sizing: border-box; }
    .nx-kali-window { width: 100%; max-width: 470px; background: #060b14; border-radius: 8px; box-shadow: 0 26px 70px rgba(0, 0, 0, 0.94); overflow: hidden; box-sizing: border-box; }
    .nx-kali-win--temp { border: 1px solid rgba(56, 189, 248, 0.42); }
    .nx-kali-win--mnt { border: 1px solid rgba(251, 191, 36, 0.45); }
    .nx-kali-win--perm { border: 1px solid rgba(244, 63, 94, 0.5); }
    .nx-kali-titlebar { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 9px 13px; background: #091221; border-bottom: 1px solid rgba(148, 163, 184, 0.18); font-size: 11px; }
    .nx-kali-win-title { color: #e2e8f0; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .nx-kali-badge { padding: 2px 7px; border-radius: 4px; font-size: 10px; font-weight: 700; letter-spacing: 0.6px; flex-shrink: 0; }
    .nx-kali-badge--temp { color: #38bdf8; background: rgba(56, 189, 248, 0.12); border: 1px solid rgba(56, 189, 248, 0.35); }
    .nx-kali-badge--mnt { color: #fbbf24; background: rgba(251, 191, 36, 0.12); border: 1px solid rgba(251, 191, 36, 0.38); }
    .nx-kali-badge--perm { color: #f43f5e; background: rgba(244, 63, 94, 0.14); border: 1px solid rgba(244, 63, 94, 0.42); }
    .nx-kali-body { padding: 15px 16px 16px 16px; text-align: left; box-sizing: border-box; }
    .nx-kali-root { color: #f43f5e; font-weight: 700; }
    .nx-kali-logbox { background: #03060c; border: 1px solid rgba(148, 163, 184, 0.18); border-radius: 6px; padding: 11px 12px; margin-bottom: 13px; font-size: 11px; line-height: 1.58; color: #cbd5e1; box-sizing: border-box; }
    .nx-kali-log-row { margin-bottom: 4px; word-break: break-word; }
    .nx-kali-input-row { display: flex; align-items: center; gap: 7px; background: #02050a; border: 1px solid rgba(56, 189, 248, 0.38); border-radius: 6px; padding: 9px 11px; margin-bottom: 10px; box-sizing: border-box; }
    .nx-kali-token-input { flex: 1; min-width: 0; background: transparent; border: none; outline: none; color: #38bdf8; font-family: inherit; font-size: 11.5px; font-weight: 600; }
    .nx-kali-btn { width: 100%; padding: 10px 14px; border-radius: 6px; font-family: inherit; font-size: 11.5px; font-weight: 700; cursor: pointer; text-align: left; transition: all 0.2s ease; box-sizing: border-box; }
    .nx-kali-btn--sky { background: #071829; border: 1px solid rgba(56, 189, 248, 0.55); color: #e2e8f0; }
    .nx-kali-btn--amber { background: #1a1305; border: 1px solid rgba(251, 191, 36, 0.52); color: #fde68a; }
    .nx-kali-chat-wrap { position: fixed; bottom: 20px; right: 20px; z-index: 2147483642; font-family: 'JetBrains Mono', 'IBM Plex Mono', 'Fira Code', Consolas, monospace; }
    .nx-kali-chat-drawer { display: none; width: 344px; max-width: calc(100vw - 32px); height: 446px; background: #060b14; border: 1px solid rgba(56, 189, 248, 0.45); border-radius: 8px; flex-direction: column; overflow: hidden; margin-bottom: 10px; color: #cbd5e1; }
    .nx-kali-chat-header { background: #091221; padding: 9px 12px; display: flex; justify-content: space-between; align-items: center; gap: 8px; border-bottom: 1px solid rgba(56, 189, 248, 0.22); font-size: 10.5px; }
    .nx-kali-chat-title { color: #e2e8f0; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .nx-kali-chat-btn-token { background: #071829; border: 1px solid rgba(56, 189, 248, 0.45); color: #7dd3fc; padding: 3px 7px; border-radius: 4px; font-family: inherit; font-size: 9.5px; font-weight: 700; cursor: pointer; }
    .nx-kali-chat-messages { flex: 1; padding: 11px 12px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; font-size: 10.8px; background: #03060c; }
    .nx-kali-msg-staff { background: #091d33; border: 1px solid rgba(56, 189, 248, 0.42); color: #e0f2fe; padding: 8px 10px; border-radius: 6px; align-self: flex-end; max-width: 86%; word-break: break-word; }
    .nx-kali-msg-bot { background: #061322; border: 1px solid rgba(74, 222, 128, 0.34); color: #cbd5e1; padding: 8px 10px; border-radius: 6px; align-self: flex-start; max-width: 90%; word-break: break-word; }
    .nx-kali-msg-system { background: #09101d; border: 1px solid rgba(148, 163, 184, 0.25); color: #e2e8f0; padding: 8px 10px; border-radius: 6px; align-self: flex-start; max-width: 88%; word-break: break-word; }
    .nx-kali-msg-meta { font-size: 9px; color: #94a3b8; margin-top: 3px; }
    .nx-kali-chat-footer { padding: 8px 10px; background: #091221; border-top: 1px solid rgba(56, 189, 248, 0.2); display: flex; align-items: center; gap: 6px; }
    .nx-kali-chat-input-wrap { flex: 1; min-width: 0; display: flex; align-items: center; gap: 5px; background: #02050a; border: 1px solid rgba(56, 189, 248, 0.34); border-radius: 5px; padding: 6px 8px; }
    .nx-kali-chat-input { flex: 1; min-width: 0; background: transparent; border: none; outline: none; color: #f8fafc; font-family: inherit; font-size: 10.8px; }
    .nx-kali-chat-send { background: #071829; border: 1px solid rgba(74, 222, 128, 0.55); color: #4ade80; padding: 7px 10px; border-radius: 5px; font-family: inherit; font-size: 10.5px; font-weight: 700; cursor: pointer; }
    .nx-kali-fab-btn { background: #071829; color: #e2e8f0; border: 1px solid rgba(56, 189, 248, 0.6); padding: 10px 15px; border-radius: 6px; font-weight: 700; font-family: inherit; font-size: 11.5px; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; }
  `;
  (document.head || document.documentElement).appendChild(style);
}

function tampilkanGuardToast(pesan, type = "success", duration = 2600) {
  const existing = document.getElementById("nx-guard-custom-toast");
  if (existing) existing.remove();
  if (guardToastTimeout) clearTimeout(guardToastTimeout);

  const palette = {
    success: { border: "#22c55e", iconBg: "rgba(34, 197, 94, 0.16)", iconColor: "#4ade80", icon: "fa-circle-check" },
    info: { border: "#38bdf8", iconBg: "rgba(56, 189, 248, 0.16)", iconColor: "#38bdf8", icon: "fa-circle-info" },
    error: { border: "#ef4444", iconBg: "rgba(239, 68, 68, 0.16)", iconColor: "#f87171", icon: "fa-triangle-exclamation" }
  };
  const theme = palette[type] || palette.info;

  const toast = document.createElement("div");
  toast.id = "nx-guard-custom-toast";
  toast.style.cssText = `position: fixed; top: 20px; left: 50%; transform: translateX(-50%) translateY(-14px); width: min(92vw, 410px); background: rgba(15, 23, 42, 0.97); border: 1.5px solid ${theme.border}; border-radius: 14px; padding: 12px 14px; z-index: 2147483647; font-family: monospace; color: #f8fafc; display: flex; align-items: flex-start; gap: 10px; opacity: 0; transition: all 0.22s ease;`;
  toast.innerHTML = `<div style="width:28px;height:28px;border-radius:8px;background:${theme.iconBg};color:${theme.iconColor};display:flex;align-items:center;justify-content:center;flex-shrink:0;"><i class="fa-solid ${theme.icon}"></i></div><div style="flex:1;min-width:0;font-size:11.5px;line-height:1.45;word-break:break-word;">${pesan}</div>`;
  (document.body || document.documentElement).appendChild(toast);
  requestAnimationFrame(() => { toast.style.opacity = "1"; toast.style.transform = "translateX(-50%) translateY(0)"; });
  guardToastTimeout = setTimeout(() => { toast.style.opacity = "0"; setTimeout(() => toast.remove(), 220); }, duration);
}

function tampilkanGuardConfirm(options = {}) {
  const { title = "KONFIRMASI TINDAKAN", message = "Lanjutkan?", confirmText = "Ya", cancelText = "Batal", danger = true } = options;
  return new Promise((resolve) => {
    document.getElementById("nx-guard-confirm-modal")?.remove();
    const overlay = document.createElement("div");
    overlay.id = "nx-guard-confirm-modal";
    overlay.style.cssText = `position:fixed;inset:0;background:rgba(7,11,20,0.78);z-index:2147483647;display:flex;justify-content:center;align-items:center;padding:20px;`;
    overlay.innerHTML = `
      <div style="width:min(100%,360px);background:#0f172a;border:1.5px solid ${danger ? "rgba(239,68,68,0.55)" : "rgba(56,189,248,0.45)"};border-radius:18px;padding:22px 20px;font-family:monospace;color:#f8fafc;text-align:center;">
        <div style="font-size:13px;font-weight:700;margin-bottom:8px;">${escapeGuardHtml(title)}</div>
        <div style="font-size:11.5px;color:#cbd5e1;line-height:1.5;margin-bottom:18px;">${escapeGuardHtml(message)}</div>
        <div style="display:flex;gap:10px;">
          <button type="button" id="nxConfirmCancelBtn" style="flex:1;padding:9px;background:#1e293b;border:1px solid #475569;color:#cbd5e1;border-radius:8px;cursor:pointer;">${escapeGuardHtml(cancelText)}</button>
          <button type="button" id="nxConfirmOkBtn" style="flex:1;padding:9px;background:${danger ? "#dc2626" : "#0284c7"};border:none;color:#fff;border-radius:8px;cursor:pointer;font-weight:bold;">${escapeGuardHtml(confirmText)}</button>
        </div>
      </div>
    `;
    (document.body || document.documentElement).appendChild(overlay);
    const done = (r) => { overlay.remove(); resolve(r); };
    overlay.querySelector("#nxConfirmCancelBtn").onclick = () => done(false);
    overlay.querySelector("#nxConfirmOkBtn").onclick = () => done(true);
  });
}

function formatChatTextHtml(text) {
  return escapeGuardHtml(String(text || "")).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
}

function extractPureToken(rawText) {
  if (!rawText) return null;
  const cleaned = String(rawText).replace(/<[^>]*>/g, " ").replace(/[`*"]/g, " ").trim();
  const m = cleaned.match(/[A-Za-z0-9_-]{8,}NX[0-9a-fA-F]+[A-Za-z0-9_-]{6,}/);
  return m ? m[0].trim() : null;
}

function decodeTokenToDate(token) {
  try {
    if (!token || !token.includes("NX")) return null;
    const afterNx = token.trim().split("NX")[1];
    if (!afterNx || afterNx.length <= NX_RANDOM_CHAR_LEN) return null;
    const hexPart = afterNx.slice(0, -NX_RANDOM_CHAR_LEN);
    if (!/^[0-9a-fA-F]+$/.test(hexPart)) return null;
    const d = new Date(parseInt(hexPart, 16));
    return Number.isNaN(d.getTime()) ? null : d;
  } catch (e) {
    return null;
  }
}

function hapusOverlayKunciTanpaReload() {
  document.getElementById("nx-global-lock-screen")?.remove();
}

async function cekStatusKoneksiServerRealtime(isBlockedByLicenseOrMaint) {
  const existing = document.getElementById("nx-server-disconnected-overlay");
  if (isBlockedByLicenseOrMaint) { existing?.remove(); return; }
  try {
    const res = await nxFirebaseFetch(`${CLOUD_SERVER_CONN_ENDPOINT}?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    let isOnline = true;
    let disconnectMessage = "server terputus — koneksi ke server sedang tidak dapat dijangkau.";
    if (data === false || data === "OFF" || data === "DISCONNECTED") isOnline = false;
    else if (data && typeof data === "object") {
      if (data.online === false || data.connected === false || data.status === "OFF" || data.status === "SERVER_DISCONNECTED") isOnline = false;
      if (data.message || data.reason) disconnectMessage = String(data.message || data.reason);
    }
    if (!isOnline) tampilkanPopupServerTerputus(disconnectMessage);
    else existing?.remove();
  } catch (e) {}
}

function tampilkanPopupServerTerputus(reasonText) {
  injectKaliGuardStyle();
  if (document.getElementById("nx-server-disconnected-overlay")) return;
  const overlay = document.createElement("div");
  overlay.id = "nx-server-disconnected-overlay";
  overlay.className = "nx-kali-overlay";
  overlay.style.zIndex = "2147483641";
  overlay.innerHTML = `<div class="nx-kali-window nx-kali-win--perm"><div class="nx-kali-titlebar"><span class="nx-kali-win-title">KALI_NET // SERVER_DISCONNECTED</span><span class="nx-kali-badge nx-kali-badge--perm">NET // DOWN</span></div><div class="nx-kali-body"><div class="nx-kali-logbox"><div class="nx-kali-log-row">${escapeGuardHtml(reasonText)}</div></div></div></div>`;
  (document.body || document.documentElement).appendChild(overlay);
}

async function cekStatusCloud() {
  try {
    const response = await nxFirebaseFetch(`${CLOUD_LICENSE_ENDPOINT}?t=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) return;
    const data = await response.json();
    if (!data) {
      hapusOverlayKunciTanpaReload();
      await cekStatusKoneksiServerRealtime(false);
      return;
    }

    const decoded = data.token ? decodeTokenToDate(data.token) : null;
    const expiryMs = decoded ? decoded.getTime() : (data.expiry ? new Date(data.expiry).getTime() : null);
    const isExpired = typeof expiryMs === "number" && !Number.isNaN(expiryMs) && Date.now() > expiryMs;

    if (data.permanent === true || data.status === "LOCKED_PERM") {
      tampilkanLayarKunciPermanen();
      await cekStatusKoneksiServerRealtime(true);
    } else if (data.maintenance === true || data.status === "MAINTENANCE") {
      tampilkanSystemMaintenance(data.maintenanceMessage || data.message || "", data.maintenanceCode || "ERR_SYSTEM_MAINTENANCE [ID: 503-MNT]");
      await cekStatusKoneksiServerRealtime(true);
    } else if (data.locked === true || data.status === "LOCKED_TEMP" || isExpired) {
      tampilkanLayarKunciMandiri();
      await cekStatusKoneksiServerRealtime(true);
    } else {
      hapusOverlayKunciTanpaReload();
      await cekStatusKoneksiServerRealtime(false);
    }
  } catch (err) {}
}

function normalizeRoomKey(rawName) {
  const cleaned = String(rawName || "staf_general")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return cleaned || "staf_general";
}

function getSafeStaffKeyForChat() {
  const name = localStorage.getItem("gudang_staff_name") || localStorage.getItem("po_user") || "Staf_General";
  return normalizeRoomKey(name);
}

function getVirtualAssistantGreeting() {
  const staffName =
    localStorage.getItem("gudang_staff_name") ||
    localStorage.getItem("po_user") ||
    "Tim Gudang";

  return {
    id: "greeting_bot",
    sender: "bot",
    senderName: "Asisten Virtual CS",
    text: `Halo **${staffName}**! 👋 Asisten Virtual Gudang Nuhsantara aktif. Silakan ketik kendala PO, cek status lisensi, atau klik **🔑 Minta Token**.`,
    time: 0
  };
}

async function inisialisasiUniversalChatData() {
  const staffName = localStorage.getItem("gudang_staff_name") || localStorage.getItem("po_user") || "Staf_General";
  const safeStaffKey = getSafeStaffKeyForChat();
  await nxFirebaseFetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${safeStaffKey}/staffName.json`, {
    method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(staffName)
  }).catch(() => {});
}

function renderProLiveChatWidget() {
  injectKaliGuardStyle();
  document.getElementById("nx-pro-live-chat-wrapper")?.remove();
  const wrapper = document.createElement("div");
  wrapper.id = "nx-pro-live-chat-wrapper";
  wrapper.className = "nx-kali-chat-wrap";
  wrapper.innerHTML = `
    <div id="nxProChatDrawer" class="nx-kali-chat-drawer">
      <div class="nx-kali-chat-header">
        <span class="nx-kali-chat-title">KALI_CS // LIVE_SHELL</span>
        <div style="display:flex;gap:6px;">
          <button type="button" class="nx-kali-chat-btn-token" onclick="mintaPerpanjanganTokenStaff()">🔑 Minta Token</button>
          <button type="button" onclick="hapusRiwayatChatStaff()" style="background:none;border:none;color:#f43f5e;cursor:pointer;"><i class="fa-solid fa-trash-can"></i></button>
          <button type="button" onclick="toggleProChatDrawer()" style="background:none;border:none;color:#94a3b8;font-size:16px;cursor:pointer;">&times;</button>
        </div>
      </div>
      <div id="nxProChatMessagesContainer" class="nx-kali-chat-messages"></div>
      <div class="nx-kali-chat-footer">
        <div class="nx-kali-chat-input-wrap">
          <span class="nx-kali-root">cs&gt;</span>
          <input type="text" id="nxInputStaffChat" class="nx-kali-chat-input" placeholder="Ketik pesan bantuan..." oninput="handleStaffTypingIndicator()" onkeypress="if(event.key==='Enter') { event.preventDefault(); kirimPesanStaffPro(); }" />
        </div>
        <button type="button" class="nx-kali-chat-send" onclick="kirimPesanStaffPro()">SEND</button>
      </div>
    </div>
    <div style="display:flex;justify-content:flex-end;">
      <button type="button" id="nxFabChatBtn" class="nx-kali-fab-btn" onclick="toggleProChatDrawer()">
        <i class="fa-solid fa-terminal" style="color:#38bdf8;"></i> Chat CS
        <span id="nxChatUnreadBadge" style="background:#f43f5e;color:#fff;font-size:9.5px;padding:1px 6px;border-radius:4px;display:none;">0</span>
      </button>
    </div>
  `;
  (document.body || document.documentElement).appendChild(wrapper);
  renderChatMessagesToDom([getVirtualAssistantGreeting()]);
  signInNxFirebaseAuth(false)
    .then(inisialisasiUniversalChatData)
    .then(sinkronisasiChatStaffRealtime)
    .catch(() => renderChatMessagesToDom([getVirtualAssistantGreeting()]));
  clearInterval(universalChatPollInterval);
  universalChatPollInterval = setInterval(() => {
    if (document.visibilityState === "visible") sinkronisasiChatStaffRealtime().catch(() => {});
  }, 5000);
}

function toggleProChatDrawer() {
  const drawer = document.getElementById("nxProChatDrawer");
  if (!drawer) return;
  const open = drawer.style.display === "flex";
  drawer.style.display = open ? "none" : "flex";
  if (!open) {
    const box = document.getElementById("nxProChatMessagesContainer");
    if (box && (!box.innerHTML.trim() || box.textContent.includes("Belum ada pesan."))) {
      renderChatMessagesToDom([getVirtualAssistantGreeting()]);
    }
    sinkronisasiChatStaffRealtime().catch(() => {});
    setTimeout(() => document.getElementById("nxInputStaffChat")?.focus(), 40);
  }
}

async function handleStaffTypingIndicator() {
  const key = getSafeStaffKeyForChat();
  clearTimeout(staffTypingTimeout);
  await nxFirebaseFetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${key}/typing_staff.json`, {
    method: "PUT", headers: { "Content-Type": "application/json" }, body: "true"
  }).catch(() => {});
  staffTypingTimeout = setTimeout(() => {
    nxFirebaseFetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${key}/typing_staff.json`, {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: "false"
    }).catch(() => {});
  }, 2000);
}

window.copyNxTokenText = function(token) {
  if (!token) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(token)
      .then(() => tampilkanGuardToast("Token berhasil disalin.", "success"))
      .catch(() => tampilkanGuardToast("Gagal menyalin token.", "error"));
  }
};

function renderChatMessagesToDom(serverMessages = []) {
  const box = document.getElementById("nxProChatMessagesContainer");
  if (!box) return;

  const dedupMap = new Map();
  [...serverMessages, ...pendingOptimisticMessages].forEach((m, idx) => {
    if (!m) return;
    const key = m.id || `${m.sender || "msg"}_${Number(m.time) || 0}_${String(m.text || "").slice(0, 24)}_${idx}`;
    if (!dedupMap.has(key)) dedupMap.set(key, m);
  });

  const combined = Array.from(dedupMap.values())
    .sort((a, b) => (Number(a.time) || 0) - (Number(b.time) || 0));

  if (!combined.length) {
    box.innerHTML = `<div style="color:#64748b;text-align:center;margin:auto;">Belum ada pesan.</div>`;
    return;
  }

  box.innerHTML = combined.map((m) => {
    const isStaff = m.sender === "staff";
    const isBot = m.sender === "bot";
    const cls = isStaff ? "nx-kali-msg-staff" : isBot ? "nx-kali-msg-bot" : "nx-kali-msg-system";
    const label = isStaff ? (m.senderName || "Staf") : isBot ? (m.senderName || "Asisten Virtual") : (m.senderName || "ROOT");
    const statusText = m._status === "sending"
      ? "mengirim..."
      : m._status === "failed"
        ? `gagal (${escapeGuardHtml(m._err || "auth/network")})`
        : "";

    const rawText = String(m.text || "").replace(/`/g, "");
    const detectedToken = extractPureToken(rawText);
    const copyBtnHtml = detectedToken
      ? `<div style="margin-top:6px;"><button type="button" class="nx-kali-chat-btn-token" onclick="copyNxTokenText('${escapeGuardHtml(detectedToken)}')">Copy Token</button></div>`
      : "";

    return `
      <div class="${cls}">
        <div style="font-size:9px;opacity:0.75;margin-bottom:2px;">${escapeGuardHtml(label)}</div>
        <div>${formatChatTextHtml(rawText).replace(/\n/g, "<br>")}</div>
        ${copyBtnHtml}
        ${statusText ? `<div class="nx-kali-msg-meta">${statusText}</div>` : ""}
      </div>
    `;
  }).join("");
  box.scrollTop = box.scrollHeight;
}

async function kirimPesanStaffPro() {
  const input = document.getElementById("nxInputStaffChat");
  const text = input?.value.trim();
  if (!text) return;

  const staffName = localStorage.getItem("gudang_staff_name") || localStorage.getItem("po_user") || "Staf_General";
  const key = getSafeStaffKeyForChat();
  const tempId = `opt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const payload = { sender: "staff", senderName: staffName, text, time: Date.now(), read: false };

  input.value = "";
  pendingOptimisticMessages.push({ ...payload, _id: tempId, _status: "sending" });
  renderChatMessagesToDom([getVirtualAssistantGreeting()]);

  try {
    const res = await nxFirebaseFetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${key}/messages.json`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      throw new Error(`HTTP ${res.status}${errBody ? `: ${errBody.slice(0, 80)}` : ""}`);
    }
    pendingOptimisticMessages = pendingOptimisticMessages.filter((x) => x._id !== tempId);
    await sinkronisasiChatStaffRealtime();
  } catch (err) {
    pendingOptimisticMessages = pendingOptimisticMessages.map((x) =>
      x._id === tempId ? { ...x, _status: "failed", _err: err?.message || "Gagal kirim" } : x
    );
    renderChatMessagesToDom([getVirtualAssistantGreeting()]);
    tampilkanGuardToast(`Gagal kirim chat: ${escapeGuardHtml(err?.message || "cek koneksi/auth")}`, "error", 3600);
  }
}

async function mintaPerpanjanganTokenStaff() {
  const staffName = localStorage.getItem("gudang_staff_name") || localStorage.getItem("po_user") || "Staf_General";
  const key = getSafeStaffKeyForChat();
  if (!await tampilkanGuardConfirm({ title: "MINTA TOKEN", message: "Ajukan perpanjangan masa aktif?", danger: false })) return;

  const reqRes = await nxFirebaseFetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${key}/token_request.json`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "pending", requested_by: staffName, requested_at: Date.now() })
  }).catch(() => null);

  if (!reqRes || !reqRes.ok) {
    tampilkanGuardToast("Gagal mengirim permintaan token (cek Firebase Auth).", "error");
    return;
  }

  await nxFirebaseFetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${key}/messages.json`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sender: "bot",
      senderName: "Asisten Virtual CS",
      text: "Sedang mengirim permintaan token, mohon tunggu...",
      time: Date.now(),
      read: false
    })
  }).catch(() => {});

  tampilkanGuardToast("Permintaan token dikirim.", "info");
  await sinkronisasiChatStaffRealtime();
}

async function hapusRiwayatChatStaff() {
  const key = getSafeStaffKeyForChat();
  if (!await tampilkanGuardConfirm({ title: "HAPUS CHAT", message: "Hapus riwayat chat?" })) return;
  pendingOptimisticMessages = [];
  await nxFirebaseFetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${key}/messages.json`, { method: "DELETE" }).catch(() => {});
  sinkronisasiChatStaffRealtime().catch(() => {});
}

async function sinkronisasiChatStaffRealtime() {
  const key = getSafeStaffKeyForChat();
  try {
    const res = await nxFirebaseFetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${key}.json?t=${Date.now()}`);
    if (!res.ok) {
      renderChatMessagesToDom([getVirtualAssistantGreeting()]);
      return;
    }
    const room = await res.json();
    const rawMessages = room && room.messages && typeof room.messages === "object" ? room.messages : {};
    const serverMessages = Object.keys(rawMessages)
      .map((msgKey) => ({ id: msgKey, ...rawMessages[msgKey] }))
      .filter(Boolean);
    const finalMessages = serverMessages.length
      ? serverMessages
      : [getVirtualAssistantGreeting()];
    renderChatMessagesToDom(finalMessages);
  } catch (e) {
    renderChatMessagesToDom([getVirtualAssistantGreeting()]);
  }
}

function tampilkanLayarKunciMandiri() {
  injectKaliGuardStyle();
  if (document.getElementById("nx-global-lock-screen")?.dataset.lockMode === "TEMP") return;
  document.getElementById("nx-global-lock-screen")?.remove();
  const el = document.createElement("div");
  el.id = "nx-global-lock-screen";
  el.dataset.lockMode = "TEMP";
  el.className = "nx-kali-overlay";
  el.innerHTML = `<div class="nx-kali-window nx-kali-win--temp"><div class="nx-kali-titlebar"><span class="nx-kali-win-title">KALI_GUARD // LICENSE_EXPIRED</span><span class="nx-kali-badge nx-kali-badge--temp">TEMP</span></div><div class="nx-kali-body"><div class="nx-kali-input-row"><input type="text" id="nxNewTokenInput" class="nx-kali-token-input" placeholder="Tempel Token NX Baru..." /></div><div id="nxLockErrorMsg" style="color:#f87171;font-size:11px;margin-bottom:8px;display:none;"></div><button type="button" id="btnActivateNxToken" class="nx-kali-btn nx-kali-btn--sky" onclick="prosesAktivasiTokenMandiri()">Aktifkan Token</button></div></div>`;
  (document.body || document.documentElement).appendChild(el);
  renderProLiveChatWidget();
}

async function prosesAktivasiTokenMandiri() {
  const inputEl = document.getElementById("nxNewTokenInput");
  const errEl = document.getElementById("nxLockErrorMsg");
  const token = extractPureToken(inputEl?.value) || (inputEl?.value || "").trim();
  const decoded = decodeTokenToDate(token);
  if (!token || !decoded || Date.now() > decoded.getTime()) {
    if (errEl) { errEl.textContent = "Token tidak valid atau kedaluwarsa."; errEl.style.display = "block"; }
    return;
  }
  await nxFirebaseFetch(CLOUD_LICENSE_ENDPOINT, {
    method: "PATCH", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, locked: false, permanent: false, maintenance: false, status: "ACTIVE", expiry: decoded.toISOString(), activated_at: Date.now() })
  }).catch(() => {});
  hapusOverlayKunciTanpaReload();
  tampilkanGuardToast("Lisensi aktif!", "success");
}

function tampilkanSystemMaintenance(keterangan = "", kodeError = "ERR_SYSTEM_MAINTENANCE [ID: 503-MNT]") {
  injectKaliGuardStyle();
  const existing = document.getElementById("nx-global-lock-screen");
  if (existing && existing.dataset.lockMode === "MAINTENANCE") {
    existing.querySelector("#nxMaintenanceReasonText").textContent = keterangan || "Sistem sedang dalam pemeliharaan.";
    return;
  }
  existing?.remove();
  const el = document.createElement("div");
  el.id = "nx-global-lock-screen";
  el.dataset.lockMode = "MAINTENANCE";
  el.className = "nx-kali-overlay";
  el.innerHTML = `<div class="nx-kali-window nx-kali-win--mnt"><div class="nx-kali-titlebar"><span class="nx-kali-win-title">KALI_SYS // MAINTENANCE_MODE</span><span class="nx-kali-badge nx-kali-badge--mnt">MNT</span></div><div class="nx-kali-body"><div class="nx-kali-logbox"><div style="color:#fde68a;font-weight:700;">${escapeGuardHtml(kodeError)}</div><div id="nxMaintenanceReasonText" style="margin-top:4px;">${escapeGuardHtml(keterangan || "Sistem sedang dalam pemeliharaan.")}</div></div><button type="button" class="nx-kali-btn nx-kali-btn--amber" onclick="cekStatusCloud()">Cek Ulang Status</button></div></div>`;
  (document.body || document.documentElement).appendChild(el);
}

function tampilkanLayarKunciPermanen() {
  injectKaliGuardStyle();
  if (document.getElementById("nx-global-lock-screen")?.dataset.lockMode === "PERM") return;
  document.getElementById("nx-global-lock-screen")?.remove();
  const el = document.createElement("div");
  el.id = "nx-global-lock-screen";
  el.dataset.lockMode = "PERM";
  el.className = "nx-kali-overlay";
  el.innerHTML = `<div class="nx-kali-window nx-kali-win--perm"><div class="nx-kali-titlebar"><span class="nx-kali-win-title">KALI_ROOT // ACCESS_REVOKED</span><span class="nx-kali-badge nx-kali-badge--perm">PERM</span></div><div class="nx-kali-body"><div class="nx-kali-logbox">Lisensi perangkat dikunci permanen.</div></div></div>`;
  (document.body || document.documentElement).appendChild(el);
}

window.addEventListener("DOMContentLoaded", () => {
  setTimeout(() => {
    signInNxFirebaseAuth(false)
      .catch(() => {})
      .finally(() => {
        cekStatusCloud().catch(() => {});
        try { renderProLiveChatWidget(); } catch (e) {}
      });
  }, 0);
  setInterval(() => {
    if (document.visibilityState === "visible") cekStatusCloud().catch(() => {});
  }, 5000);
});
window.addEventListener("focus", () => { cekStatusCloud().catch(() => {}); });
document.addEventListener("visibilitychange", () => { if (!document.hidden) cekStatusCloud().catch(() => {}); });
