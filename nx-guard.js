// =========================================================================
// 🛡️ GUDANG NUHSANTARA - 100% PURE CLOUD FIREBASE GUARD & PRO LIVE CHAT (v5.0)
// =========================================================================

// 🌐 URL FIREBASE REALTIME DATABASE MILIKMU
const FIREBASE_DB_URL = "https://gudang-nuhsantara-auth-default-rtdb.asia-southeast1.firebasedatabase.app";
const CLOUD_LICENSE_ENDPOINT = `${FIREBASE_DB_URL}/gudang_nuhsantara/license.json`;
const CLOUD_SERVER_CONN_ENDPOINT = `${FIREBASE_DB_URL}/gudang_nuhsantara/server_connection.json`;

const ADMIN_NX_PIN = "2026";
const NX_RANDOM_CHAR_LEN = 18;
let secretClickCount = 0;
let secretClickTimer = null;
let universalChatPollInterval = null;
let staffTypingTimeout = null;
let guardToastTimeout = null;

// --- HELPER ESCAPE HTML AMAN ---
function escapeGuardHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// --- HELPER STYLE KALI LINUX ROOT / SUDO (LOCK SCREEN + LIVE CHAT CS) ---
function injectKaliGuardStyle() {
  if (document.getElementById("nx-kali-guard-style")) {
    document.getElementById("nx-kali-guard-style").remove();
  }

  const style = document.createElement("style");
  style.id = "nx-kali-guard-style";
  style.textContent = `
    @keyframes nxKaliCursorBlink {
      0%, 49% { opacity: 1; }
      50%, 100% { opacity: 0; }
    }

    @keyframes nxKaliWrenchWork {
      0% { transform: rotate(0deg) scale(1); }
      14% { transform: rotate(-20deg) scale(1.06); }
      28% { transform: rotate(16deg) scale(1.06); }
      42% { transform: rotate(-12deg) scale(1.03); }
      56%, 100% { transform: rotate(0deg) scale(1); }
    }

    @keyframes nxKaliPulseDot {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.45; transform: scale(0.85); }
    }

    .nx-kali-overlay {
      position: fixed;
      inset: 0;
      width: 100vw;
      height: 100vh;
      background:
        radial-gradient(circle at 15% 15%, rgba(56, 189, 248, 0.06) 0%, transparent 42%),
        radial-gradient(circle at 85% 85%, rgba(244, 63, 94, 0.06) 0%, transparent 45%),
        linear-gradient(180deg, #040811 0%, #020409 100%);
      backdrop-filter: blur(18px);
      z-index: 2147483640;
      display: flex;
      justify-content: center;
      align-items: center;
      padding: 18px;
      font-family: 'JetBrains Mono', 'IBM Plex Mono', 'Fira Code', Consolas, monospace;
      color: #cbd5e1;
      box-sizing: border-box;
    }

    .nx-kali-window {
      width: 100%;
      max-width: 470px;
      background: #060b14;
      border-radius: 8px;
      box-shadow: 0 26px 70px rgba(0, 0, 0, 0.94);
      overflow: hidden;
      box-sizing: border-box;
    }

    .nx-kali-win--temp {
      border: 1px solid rgba(56, 189, 248, 0.42);
      box-shadow: 0 26px 70px rgba(0, 0, 0, 0.94), 0 0 26px rgba(56, 189, 248, 0.12);
    }

    .nx-kali-win--mnt {
      border: 1px solid rgba(251, 191, 36, 0.45);
      box-shadow: 0 26px 70px rgba(0, 0, 0, 0.94), 0 0 26px rgba(251, 191, 36, 0.12);
    }

    .nx-kali-win--perm {
      border: 1px solid rgba(244, 63, 94, 0.5);
      box-shadow: 0 26px 70px rgba(0, 0, 0, 0.94), 0 0 28px rgba(244, 63, 94, 0.16);
    }

    .nx-kali-titlebar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 9px 13px;
      background: #091221;
      border-bottom: 1px solid rgba(148, 163, 184, 0.18);
      font-size: 11px;
    }

    .nx-kali-title-left {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }

    .nx-kali-leds {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      flex-shrink: 0;
    }

    .nx-kali-led {
      width: 8px;
      height: 8px;
      border-radius: 2px;
      display: inline-block;
    }

    .nx-kali-win-title {
      color: #e2e8f0;
      font-weight: 700;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .nx-kali-badge {
      padding: 2px 7px;
      border-radius: 4px;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.6px;
      flex-shrink: 0;
    }

    .nx-kali-badge--temp {
      color: #38bdf8;
      background: rgba(56, 189, 248, 0.12);
      border: 1px solid rgba(56, 189, 248, 0.35);
    }

    .nx-kali-badge--mnt {
      color: #fbbf24;
      background: rgba(251, 191, 36, 0.12);
      border: 1px solid rgba(251, 191, 36, 0.38);
    }

    .nx-kali-badge--perm {
      color: #f43f5e;
      background: rgba(244, 63, 94, 0.14);
      border: 1px solid rgba(244, 63, 94, 0.42);
    }

    .nx-kali-body {
      padding: 15px 16px 16px 16px;
      text-align: left;
      box-sizing: border-box;
    }

    .nx-kali-prompt-line {
      font-size: 11px;
      margin-bottom: 8px;
      word-break: break-word;
    }

    .nx-kali-root {
      color: #f43f5e;
      font-weight: 700;
    }

    .nx-kali-path {
      color: #4ade80;
      font-weight: 700;
    }

    .nx-kali-cmd {
      color: #38bdf8;
      font-weight: 600;
    }

    .nx-kali-logbox {
      background: #03060c;
      border: 1px solid rgba(148, 163, 184, 0.18);
      border-radius: 6px;
      padding: 11px 12px;
      margin-bottom: 13px;
      font-size: 11px;
      line-height: 1.58;
      color: #cbd5e1;
      box-sizing: border-box;
    }

    .nx-kali-log-row {
      margin-bottom: 4px;
      word-break: break-word;
    }

    .nx-kali-log-row:last-child {
      margin-bottom: 0;
    }

    .nx-kali-input-row {
      display: flex;
      align-items: center;
      gap: 7px;
      background: #02050a;
      border: 1px solid rgba(56, 189, 248, 0.38);
      border-radius: 6px;
      padding: 9px 11px;
      margin-bottom: 10px;
      box-sizing: border-box;
    }

    .nx-kali-input-row:focus-within {
      border-color: #4ade80;
      box-shadow: 0 0 12px rgba(74, 222, 128, 0.14);
    }

    .nx-kali-token-input {
      flex: 1;
      min-width: 0;
      background: transparent;
      border: none;
      outline: none;
      color: #38bdf8;
      font-family: inherit;
      font-size: 11.5px;
      font-weight: 600;
    }

    .nx-kali-token-input::placeholder {
      color: #475569;
      font-weight: 400;
    }

    .nx-kali-cursor {
      display: inline-block;
      width: 7px;
      height: 12px;
      background: #38bdf8;
      vertical-align: middle;
      animation: nxKaliCursorBlink 0.85s steps(1, end) infinite;
      flex-shrink: 0;
    }

    .nx-kali-btn {
      width: 100%;
      padding: 10px 14px;
      border-radius: 6px;
      font-family: inherit;
      font-size: 11.5px;
      font-weight: 700;
      cursor: pointer;
      text-align: left;
      transition: all 0.2s ease;
      box-sizing: border-box;
    }

    .nx-kali-btn--sky {
      background: #071829;
      border: 1px solid rgba(56, 189, 248, 0.55);
      color: #e2e8f0;
    }

    .nx-kali-btn--sky:hover:not(:disabled) {
      background: #0b243d;
      border-color: #4ade80;
    }

    .nx-kali-btn--amber {
      background: #1a1305;
      border: 1px solid rgba(251, 191, 36, 0.52);
      color: #fde68a;
    }

    .nx-kali-btn--amber:hover:not(:disabled) {
      background: #271c07;
      border-color: #fbbf24;
    }

    .nx-kali-footer {
      margin-top: 12px;
      padding-top: 9px;
      border-top: 1px dashed rgba(148, 163, 184, 0.16);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      font-size: 10px;
      color: #64748b;
    }

    .nx-kali-live-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      display: inline-block;
      animation: nxKaliPulseDot 1.5s ease-in-out infinite;
    }

    .nx-kali-wrench {
      display: inline-block;
      animation: nxKaliWrenchWork 2.4s ease-in-out infinite;
      transform-origin: center center;
    }

    /* KALI ROOT / SUDO LIVE CHAT CS WIDGET */
    .nx-kali-chat-wrap {
      position: fixed;
      bottom: 20px;
      right: 20px;
      z-index: 2147483642;
      font-family: 'JetBrains Mono', 'IBM Plex Mono', 'Fira Code', Consolas, monospace;
    }

    .nx-kali-chat-drawer {
      display: none;
      width: 344px;
      max-width: calc(100vw - 32px);
      height: 446px;
      background: #060b14;
      border: 1px solid rgba(56, 189, 248, 0.45);
      border-radius: 8px;
      box-shadow: 0 26px 70px rgba(0, 0, 0, 0.94), 0 0 26px rgba(56, 189, 248, 0.14);
      flex-direction: column;
      overflow: hidden;
      margin-bottom: 10px;
      color: #cbd5e1;
      box-sizing: border-box;
    }

    .nx-kali-chat-header {
      background: #091221;
      padding: 9px 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      border-bottom: 1px solid rgba(56, 189, 248, 0.22);
      font-size: 10.5px;
    }

    .nx-kali-chat-title-row {
      display: flex;
      align-items: center;
      gap: 7px;
      min-width: 0;
    }

    .nx-kali-chat-title {
      color: #e2e8f0;
      font-weight: 700;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .nx-kali-chat-subbar {
      background: #040811;
      padding: 5px 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px dashed rgba(148, 163, 184, 0.16);
      font-size: 9.5px;
      color: #64748b;
    }

    .nx-kali-chat-btn-token {
      background: #071829;
      border: 1px solid rgba(56, 189, 248, 0.45);
      color: #7dd3fc;
      padding: 3px 7px;
      border-radius: 4px;
      font-family: inherit;
      font-size: 9.5px;
      font-weight: 700;
      cursor: pointer;
      white-space: nowrap;
    }

    .nx-kali-chat-btn-token:hover {
      background: #0b243d;
      border-color: #4ade80;
      color: #e2e8f0;
    }

    .nx-kali-chat-messages {
      flex: 1;
      padding: 11px 12px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 8px;
      font-size: 10.8px;
      line-height: 1.5;
      background: #03060c;
    }

    .nx-kali-msg-staff {
      background: #091d33;
      border: 1px solid rgba(56, 189, 248, 0.42);
      color: #e0f2fe;
      padding: 8px 10px;
      border-radius: 6px;
      align-self: flex-end;
      max-width: 86%;
      position: relative;
      padding-right: 24px;
      word-break: break-word;
      box-sizing: border-box;
    }

    .nx-kali-msg-bot {
      background: #061322;
      border: 1px solid rgba(74, 222, 128, 0.34);
      color: #cbd5e1;
      padding: 8px 10px;
      border-radius: 6px;
      align-self: flex-start;
      max-width: 90%;
      word-break: break-word;
      box-sizing: border-box;
    }

    .nx-kali-msg-system {
      background: #09101d;
      border: 1px solid rgba(148, 163, 184, 0.25);
      color: #e2e8f0;
      padding: 8px 10px;
      border-radius: 6px;
      align-self: flex-start;
      max-width: 88%;
      word-break: break-word;
      box-sizing: border-box;
    }

    .nx-kali-chat-footer {
      padding: 8px 10px;
      background: #091221;
      border-top: 1px solid rgba(56, 189, 248, 0.2);
      display: flex;
      align-items: center;
      gap: 6px;
      box-sizing: border-box;
    }

    .nx-kali-chat-input-wrap {
      flex: 1;
      min-width: 0;
      display: flex;
      align-items: center;
      gap: 5px;
      background: #02050a;
      border: 1px solid rgba(56, 189, 248, 0.34);
      border-radius: 5px;
      padding: 6px 8px;
      box-sizing: border-box;
    }

    .nx-kali-chat-input-wrap:focus-within {
      border-color: #4ade80;
    }

    .nx-kali-chat-input {
      flex: 1;
      min-width: 0;
      background: transparent;
      border: none;
      outline: none;
      color: #f8fafc;
      font-family: inherit;
      font-size: 10.8px;
    }

    .nx-kali-chat-input::placeholder {
      color: #475569;
    }

    .nx-kali-chat-send {
      background: #071829;
      border: 1px solid rgba(74, 222, 128, 0.55);
      color: #4ade80;
      padding: 7px 10px;
      border-radius: 5px;
      font-family: inherit;
      font-size: 10.5px;
      font-weight: 700;
      cursor: pointer;
      flex-shrink: 0;
    }

    .nx-kali-chat-send:hover {
      background: #0c261c;
    }

    .nx-kali-fab-btn {
      background: #071829;
      color: #e2e8f0;
      border: 1px solid rgba(56, 189, 248, 0.6);
      padding: 10px 15px;
      border-radius: 6px;
      font-weight: 700;
      font-family: inherit;
      font-size: 11.5px;
      cursor: pointer;
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.85), 0 0 18px rgba(56, 189, 248, 0.2);
      display: inline-flex;
      align-items: center;
      gap: 8px;
      transition: all 0.2s ease;
    }

    .nx-kali-fab-btn:hover {
      background: #0b243d;
      border-color: #4ade80;
    }
  `;

  const parentTarget = document.head || document.documentElement;
  parentTarget.appendChild(style);
}

// --- HELPER TOAST ESTETIK TEMA GUDANG NUHSANTARA ---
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
  toast.style.cssText = `
    position: fixed;
    top: 20px;
    left: 50%;
    transform: translateX(-50%) translateY(-14px);
    width: min(92vw, 410px);
    background: rgba(15, 23, 42, 0.97);
    border: 1.5px solid ${theme.border};
    backdrop-filter: blur(14px);
    border-radius: 14px;
    padding: 12px 14px;
    z-index: 2147483647;
    box-shadow: 0 20px 45px rgba(0, 0, 0, 0.85), 0 0 24px rgba(15, 23, 42, 0.6);
    font-family: monospace;
    color: #f8fafc;
    display: flex;
    align-items: flex-start;
    gap: 10px;
    opacity: 0;
    transition: opacity 0.22s ease, transform 0.22s ease;
    box-sizing: border-box;
  `;

  toast.innerHTML = `
    <div style="width: 28px; height: 28px; border-radius: 8px; background: ${theme.iconBg}; color: ${theme.iconColor}; display: flex; align-items: center; justify-content: center; flex-shrink: 0; font-size: 13px; margin-top: 1px;">
      <i class="fa-solid ${theme.icon}"></i>
    </div>
    <div style="flex: 1; min-width: 0; font-size: 11.5px; line-height: 1.45; word-break: break-word;">
      ${pesan}
    </div>
  `;

  const parentTarget = document.body || document.documentElement;
  parentTarget.appendChild(toast);

  requestAnimationFrame(() => {
    toast.style.opacity = "1";
    toast.style.transform = "translateX(-50%) translateY(0)";
  });

  guardToastTimeout = setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(-50%) translateY(-10px)";
    setTimeout(() => {
      if (toast.parentNode) toast.remove();
    }, 220);
  }, duration);
}

// --- HELPER MODAL KONFIRMASI ESTETIK ---
function tampilkanGuardConfirm(options = {}) {
  const {
    title = "KONFIRMASI TINDAKAN",
    message = "Apakah Anda yakin ingin melanjutkan?",
    confirmText = "Ya, Hapus",
    cancelText = "Batal",
    danger = true
  } = options;

  return new Promise((resolve) => {
    const existing = document.getElementById("nx-guard-confirm-modal");
    if (existing) existing.remove();

    const accentColor = danger ? "#ef4444" : "#38bdf8";
    const confirmBg = danger
      ? "linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)"
      : "linear-gradient(135deg, #0284c7 0%, #0369a1 100%)";

    const overlay = document.createElement("div");
    overlay.id = "nx-guard-confirm-modal";
    overlay.style.cssText = `
      position: fixed;
      inset: 0;
      width: 100vw;
      height: 100vh;
      background: rgba(7, 11, 20, 0.78);
      backdrop-filter: blur(10px);
      z-index: 2147483647;
      display: flex;
      justify-content: center;
      align-items: center;
      padding: 20px;
      box-sizing: border-box;
      opacity: 0;
      transition: opacity 0.2s ease;
    `;

    const modalBox = document.createElement("div");
    modalBox.style.cssText = `
      position: relative;
      width: min(100%, 360px);
      background: #0f172a;
      border: 1.5px solid ${danger ? "rgba(239, 68, 68, 0.55)" : "rgba(56, 189, 248, 0.45)"};
      border-radius: 18px;
      padding: 22px 20px;
      box-shadow: 0 25px 60px rgba(0, 0, 0, 0.9), 0 0 32px rgba(239, 68, 68, 0.14);
      font-family: monospace;
      color: #f8fafc;
      text-align: center;
      transform: scale(0.95);
      transition: transform 0.2s ease;
      box-sizing: border-box;
    `;

    modalBox.innerHTML = `
      <div style="width: 44px; height: 44px; border-radius: 50%; background: ${danger ? "rgba(239, 68, 68, 0.14)" : "rgba(56, 189, 248, 0.14)"}; border: 1px solid ${accentColor}; color: ${accentColor}; display: flex; align-items: center; justify-content: center; margin: 0 auto 12px auto; font-size: 18px;">
        <i class="fa-solid ${danger ? "fa-trash-can" : "fa-circle-question"}"></i>
      </div>
      <div style="font-size: 13px; font-weight: 700; color: #fff; letter-spacing: 0.5px; margin-bottom: 8px;">
        ${escapeGuardHtml(title)}
      </div>
      <div style="font-size: 11.5px; color: #cbd5e1; line-height: 1.5; margin-bottom: 18px;">
        ${escapeGuardHtml(message)}
      </div>
      <div style="display: flex; gap: 10px;">
        <button type="button" id="nxConfirmCancelBtn" style="flex: 1; padding: 9px 12px; background: #1e293b; border: 1px solid #475569; color: #cbd5e1; border-radius: 8px; cursor: pointer; font-family: monospace; font-size: 11.5px; font-weight: bold;">
          ${escapeGuardHtml(cancelText)}
        </button>
        <button type="button" id="nxConfirmOkBtn" style="flex: 1; padding: 9px 12px; background: ${confirmBg}; border: 1px solid ${accentColor}; color: #fff; border-radius: 8px; cursor: pointer; font-family: monospace; font-size: 11.5px; font-weight: bold; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);">
          ${escapeGuardHtml(confirmText)}
        </button>
      </div>
    `;

    overlay.appendChild(modalBox);
    const parentTarget = document.body || document.documentElement;
    parentTarget.appendChild(overlay);

    requestAnimationFrame(() => {
      overlay.style.opacity = "1";
      modalBox.style.transform = "scale(1)";
    });

    const cleanup = (result) => {
      document.removeEventListener("keydown", onKeyDown);
      overlay.style.opacity = "0";
      modalBox.style.transform = "scale(0.95)";
      setTimeout(() => {
        if (overlay.parentNode) overlay.remove();
        resolve(result);
      }, 180);
    };

    const onKeyDown = (e) => {
      if (e.key === "Escape") cleanup(false);
    };

    document.addEventListener("keydown", onKeyDown);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) cleanup(false);
    });
    modalBox.querySelector("#nxConfirmCancelBtn").addEventListener("click", () => cleanup(false));
    modalBox.querySelector("#nxConfirmOkBtn").addEventListener("click", () => cleanup(true));
  });
}

// --- HELPER FORMAT TEKS CHAT ---
function formatChatTextHtml(text) {
  let clean = escapeGuardHtml(String(text || ""));
  clean = clean.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  return clean;
}

// --- HELPER EKSTRAK TOKEN MURNI ---
function extractPureToken(rawText) {
  if (!rawText) return null;

  const cleaned = String(rawText)
    .replace(/<[^>]*>/g, " ")
    .replace(/[`*"]/g, " ")
    .trim();

  if (!cleaned) return null;

  const nxExactMatch = cleaned.match(/[A-Za-z0-9]{18}NX[0-9a-fA-F]+[A-Za-z0-9]{18}/);
  if (nxExactMatch && nxExactMatch[0]) {
    return nxExactMatch[0].trim();
  }

  const nxLooseMatch = cleaned.match(/[A-Za-z0-9_-]{8,}NX[0-9a-fA-F]+[A-Za-z0-9_-]{6,}/);
  if (nxLooseMatch && nxLooseMatch[0]) {
    return nxLooseMatch[0].trim();
  }

  return null;
}

// --- DECODER TOKEN NX ---
function decodeTokenToDate(token) {
  try {
    if (!token || typeof token !== "string") return null;
    const cleanToken = token.trim();
    if (!cleanToken.includes("NX")) return null;

    const parts = cleanToken.split("NX");
    if (parts.length < 2) return null;

    const afterNx = parts[1];
    if (afterNx.length <= NX_RANDOM_CHAR_LEN) return null;

    const hexPart = afterNx.slice(0, -NX_RANDOM_CHAR_LEN);
    if (!/^[0-9a-fA-F]+$/.test(hexPart)) return null;

    const timestamp = parseInt(hexPart, 16);
    if (Number.isNaN(timestamp)) return null;

    const targetDate = new Date(timestamp);
    if (Number.isNaN(targetDate.getTime())) return null;

    return targetDate;
  } catch (e) {
    return null;
  }
}

// --- HAPUS OVERLAY KUNCI / MAINTENANCE SECARA REALTIME ---
function hapusOverlayKunciTanpaReload() {
  const lockScreen = document.getElementById("nx-global-lock-screen");
  if (lockScreen) {
    lockScreen.remove();
  }
}

// --- SINKRONISASI REALTIME SERVER CONNECTION (OFF -> POPUP MUNCUL, ON -> HILANG) ---
async function cekStatusKoneksiServerRealtime(isBlockedByLicenseOrMaint) {
  const existingServerOverlay = document.getElementById("nx-server-disconnected-overlay");
  if (isBlockedByLicenseOrMaint) {
    if (existingServerOverlay) existingServerOverlay.remove();
    return;
  }

  try {
    const res = await fetch(`${CLOUD_SERVER_CONN_ENDPOINT}?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();

    let isOnline = true;
    let disconnectMessage = "server terputus — koneksi ke server sedang tidak dapat dijangkau.";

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
        const rawMsg = String(data.message || data.reason);
        disconnectMessage = rawMsg.toLowerCase().includes("administrator")
          ? "server terputus — koneksi ke server sedang tidak dapat dijangkau."
          : rawMsg;
      }
    }

    if (!isOnline) {
      tampilkanPopupServerTerputus(disconnectMessage);
    } else if (existingServerOverlay) {
      existingServerOverlay.remove();
    }
  } catch (e) {}
}

function tampilkanPopupServerTerputus(reasonText) {
  injectKaliGuardStyle();
  const existing = document.getElementById("nx-server-disconnected-overlay");
  if (existing) {
    const reasonEl = existing.querySelector("#nxServerDisconnectReason");
    if (reasonEl) reasonEl.textContent = reasonText;
    return;
  }

  const overlay = document.createElement("div");
  overlay.id = "nx-server-disconnected-overlay";
  overlay.className = "nx-kali-overlay";
  overlay.style.zIndex = "2147483641";

  overlay.innerHTML = `
    <div class="nx-kali-window nx-kali-win--perm">
      <div class="nx-kali-titlebar">
        <div class="nx-kali-title-left">
          <span class="nx-kali-leds">
            <span class="nx-kali-led" style="background: #ef4444;"></span>
            <span class="nx-kali-led" style="background: #eab308;"></span>
            <span class="nx-kali-led" style="background: #22c55e;"></span>
          </span>
          <span class="nx-kali-win-title">┌─[ KALI_NET // SERVER_DISCONNECTED ]─┐</span>
        </div>
        <span class="nx-kali-badge nx-kali-badge--perm">NET // DOWN</span>
      </div>

      <div class="nx-kali-body">
        <div class="nx-kali-prompt-line">
          <span class="nx-kali-root">root@kali-net</span>:<span class="nx-kali-path">/var/log/net</span># <span style="color:#f43f5e;font-weight:700;">ping -c 1 cloud-gateway</span>
        </div>

        <div class="nx-kali-logbox" style="border-color: rgba(244, 63, 94, 0.35);">
          <div class="nx-kali-log-row">
            <span style="color:#f43f5e;font-weight:700;">[ALERT]</span>
            <span style="color:#fda4af;font-weight:700;">server terputus</span>
          </div>
          <div class="nx-kali-log-row" id="nxServerDisconnectReason" style="color:#e2e8f0;margin-top:4px;">
            ${escapeGuardHtml(reasonText)}
          </div>
        </div>

        <div class="nx-kali-footer">
          <span style="display:inline-flex;align-items:center;gap:6px;color:#f43f5e;">
            <span class="nx-kali-live-dot" style="background:#f43f5e;"></span>
            AUTO_SYNC :: WAITING_SERVER_ON
          </span>
          <span>ID: <span style="color:#fda4af;">GN-SRV-OFF</span></span>
        </div>
      </div>
    </div>
  `;

  const parentTarget = document.body || document.documentElement;
  parentTarget.appendChild(overlay);
}

// --- SINKRONISASI MUTLAK REALTIME DARI CLOUD FIREBASE (TANPA HARUS REFRESH) ---
async function cekStatusCloud() {
  try {
    const response = await fetch(`${CLOUD_LICENSE_ENDPOINT}?t=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) return;

    const data = await response.json();
    if (!data) {
      hapusOverlayKunciTanpaReload();
      await cekStatusKoneksiServerRealtime(false);
      return;
    }

    const now = Date.now();
    const decodedFromToken = data.token ? decodeTokenToDate(data.token) : null;
    const expiryMs = decodedFromToken
      ? decodedFromToken.getTime()
      : (data.expiry ? new Date(data.expiry).getTime() : null);
    const isExpired = typeof expiryMs === "number" && !Number.isNaN(expiryMs) && now > expiryMs;

    const isPermanent = data.permanent === true || data.status === "LOCKED_PERM";
    const isMaintenance = data.maintenance === true || data.status === "MAINTENANCE";
    const isTempLocked = data.locked === true || data.status === "LOCKED_TEMP";

    if (isPermanent) {
      tampilkanLayarKunciPermanen();
      await cekStatusKoneksiServerRealtime(true);
    } else if (isMaintenance) {
      const kodeErrorMaintenance =
        data.maintenanceCode ||
        data.errorCode ||
        data.code ||
        "ERR_SYSTEM_MAINTENANCE [ID: 503-MNT]";
      const keteranganMaintenance =
        data.maintenanceMessage ||
        data.maintenanceNote ||
        data.message ||
        data.reason ||
        "Sistem Gudang Nuhsantara sedang dalam tahap pemeliharaan rutin, pembaruan modul, atau sinkronisasi database. Mohon tunggu beberapa saat hingga layanan kembali normal.";
      tampilkanSystemMaintenance(keteranganMaintenance, kodeErrorMaintenance);
      await cekStatusKoneksiServerRealtime(true);
    } else if (isTempLocked || isExpired) {
      tampilkanLayarKunciMandiri();
      await cekStatusKoneksiServerRealtime(true);
    } else {
      hapusOverlayKunciTanpaReload();
      await cekStatusKoneksiServerRealtime(false);
    }
  } catch (err) {
    console.log("Menunggu koneksi cloud...");
  }
}

// =========================================================================
// 💬 PRO LIVE CHAT WIDGET (KALI ROOT / SUDO TERMINAL THEME)
// =========================================================================
function getSafeStaffKeyForChat() {
  let name = localStorage.getItem('gudang_staff_name') || "Staf_General";
  return name.replace(/[^a-zA-Z0-9_-]/g, '_');
}

async function inisialisasiUniversalChatData() {
  const staffName = localStorage.getItem('gudang_staff_name') || "Staf_General";
  const safeStaffKey = getSafeStaffKeyForChat();

  await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${safeStaffKey}/staffName.json`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(staffName)
  }).catch(() => {});

  const res = await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${safeStaffKey}/messages.json`);
  const msgs = await res.json();
  if (!msgs) {
    const botWelcome = {
      sender: 'bot',
      text: `Halo ${staffName}, saya Asisten Virtual Gudang Nuhsantara. Ada kendala operasional atau token yang bisa saya bantu?`,
      time: Date.now(),
      read: true
    };
    await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${safeStaffKey}/messages.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(botWelcome)
    });
  }
}

function renderProLiveChatWidget() {
  injectKaliGuardStyle();

  const existing = document.getElementById('nx-pro-live-chat-wrapper');
  if (existing) existing.remove();

  const wrapper = document.createElement('div');
  wrapper.id = 'nx-pro-live-chat-wrapper';
  wrapper.className = 'nx-kali-chat-wrap';

  wrapper.innerHTML = `
    <div id="nxProChatDrawer" class="nx-kali-chat-drawer">
      <div class="nx-kali-chat-header">
        <div class="nx-kali-chat-title-row">
          <span class="nx-kali-leds">
            <span class="nx-kali-led" style="background: #ef4444;"></span>
            <span class="nx-kali-led" style="background: #eab308;"></span>
            <span class="nx-kali-led" style="background: #22c55e;"></span>
          </span>
          <span class="nx-kali-chat-title">┌─[ KALI_CS // LIVE_SHELL ]─┐</span>
        </div>
        <div style="display: flex; align-items: center; gap: 6px; flex-shrink: 0;">
          <button type="button" class="nx-kali-chat-btn-token" onclick="mintaPerpanjanganTokenStaff()" title="Minta Perpanjangan Masa Aktif">🔑 Minta Token</button>
          <button type="button" onclick="hapusRiwayatChatStaff()" title="Hapus Riwayat Chat" style="background: none; border: none; color: #f43f5e; font-size: 12px; cursor: pointer; padding: 2px;"><i class="fa-solid fa-trash-can"></i></button>
          <button type="button" onclick="toggleProChatDrawer()" title="Tutup" style="background: none; border: none; color: #94a3b8; font-size: 16px; cursor: pointer; line-height: 1; padding: 0 2px;">&times;</button>
        </div>
      </div>

      <div class="nx-kali-chat-subbar">
        <span><span class="nx-kali-root">root@kali-cs</span>:<span class="nx-kali-path">~/support</span>#</span>
        <span id="nxTypingIndicatorStaff" style="color: #fbbf24; font-weight: 700; display: none;">[TYPING: ADMIN...]</span>
      </div>

      <div id="nxProChatMessagesContainer" class="nx-kali-chat-messages">
        <div style="color: #64748b; text-align: center; margin: auto;">Memuat riwayat percakapan...</div>
      </div>

      <div class="nx-kali-chat-footer">
        <div class="nx-kali-chat-input-wrap">
          <span class="nx-kali-root">cs&gt;</span>
          <input type="text" id="nxInputStaffChat" class="nx-kali-chat-input" placeholder="Ketik pesan bantuan..." oninput="handleStaffTypingIndicator()" onkeypress="if(event.key==='Enter') kirimPesanStaffPro()" />
          <span class="nx-kali-cursor" style="width: 6px; height: 11px;"></span>
        </div>
        <button type="button" class="nx-kali-chat-send" onclick="kirimPesanStaffPro()">SEND</button>
      </div>
    </div>

    <div style="display: flex; justify-content: flex-end;">
      <button type="button" id="nxFabChatBtn" class="nx-kali-fab-btn" onclick="toggleProChatDrawer()">
        <span class="nx-kali-root">cs@root</span>:<span class="nx-kali-path">~</span>$ <i class="fa-solid fa-terminal" style="color: #38bdf8;"></i> Chat CS
        <span id="nxChatUnreadBadge" style="background: #f43f5e; color: #fff; font-size: 9.5px; padding: 1px 6px; border-radius: 4px; display: none;">0</span>
      </button>
    </div>
  `;

  const parentTarget = document.body || document.documentElement;
  parentTarget.appendChild(wrapper);

  inisialisasiUniversalChatData().then(() => {
    sinkronisasiChatStaffRealtime();
  });

  if (universalChatPollInterval) clearInterval(universalChatPollInterval);
  universalChatPollInterval = setInterval(sinkronisasiChatStaffRealtime, 3500);
}

function toggleProChatDrawer() {
  const drawer = document.getElementById('nxProChatDrawer');
  if (!drawer) return;
  const isOpen = drawer.style.display === 'flex';
  drawer.style.display = isOpen ? 'none' : 'flex';
  if (!isOpen) {
    const badge = document.getElementById('nxChatUnreadBadge');
    if (badge) {
      badge.innerText = '0';
      badge.style.display = 'none';
    }
    sinkronisasiChatStaffRealtime();
    setTimeout(() => {
      const box = document.getElementById('nxProChatMessagesContainer');
      if (box) box.scrollTop = box.scrollHeight;
      document.getElementById('nxInputStaffChat')?.focus();
    }, 100);
  }
}

async function handleStaffTypingIndicator() {
  const safeStaffKey = getSafeStaffKeyForChat();
  clearTimeout(staffTypingTimeout);
  await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${safeStaffKey}/typing_staff.json`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: 'true'
  }).catch(() => {});

  staffTypingTimeout = setTimeout(async () => {
    await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${safeStaffKey}/typing_staff.json`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: 'false'
    }).catch(() => {});
  }, 2000);
}

async function kirimPesanStaffPro() {
  const input = document.getElementById('nxInputStaffChat');
  const text = input.value.trim();
  if (!text) return;

  const staffName = localStorage.getItem('gudang_staff_name') || "Staf_General";
  const safeStaffKey = getSafeStaffKeyForChat();
  input.value = "";

  await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${safeStaffKey}/staffName.json`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(staffName)
  }).catch(() => {});

  await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${safeStaffKey}/messages.json`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sender: 'staff', senderName: staffName, text, time: Date.now(), read: false })
  });

  if (/token|expired|masa aktif|perpanjang/i.test(text)) {
    const drawerEl = document.getElementById('nxProChatDrawer');
    const isDrawerOpen = drawerEl && drawerEl.style.display === 'flex';
    await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${safeStaffKey}/messages.json`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sender: 'bot', text: "🤖 [AUTO-PILOT] Permintaan terkait token terdeteksi. Sistem memproses otomatis perpanjangan masa aktif (maksimal 1 minggu).", time: Date.now(), read: Boolean(isDrawerOpen) })
    });
  }

  sinkronisasiChatStaffRealtime();
}

async function mintaPerpanjanganTokenStaff() {
  const staffName = localStorage.getItem('gudang_staff_name') || "Staf_General";
  const safeStaffKey = getSafeStaffKeyForChat();

  const yakin = await tampilkanGuardConfirm({
    title: "MINTA PERPANJANGAN TOKEN",
    message: "Ajukan perpanjangan masa aktif aplikasi otomatis (maksimal 1 minggu) ke sistem?",
    confirmText: "Ajukan Sekarang",
    cancelText: "Batal",
    danger: false
  });
  if (!yakin) return;

  await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${safeStaffKey}/staffName.json`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(staffName)
  }).catch(() => {});

  await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${safeStaffKey}/token_request.json`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'pending', requested_by: staffName, requested_at: Date.now() })
  });

  await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${safeStaffKey}/messages.json`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sender: 'staff', senderName: staffName, text: "🔑 Meminta perpanjangan masa aktif / token baru.", time: Date.now(), read: false })
  });

  const drawerEl = document.getElementById('nxProChatDrawer');
  const isDrawerOpen = drawerEl && drawerEl.style.display === 'flex';

  await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${safeStaffKey}/messages.json`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sender: 'bot', text: "🤖 [AUTO-PILOT] Permintaan perpanjangan (batas 1 minggu) dikirim. Token otomatis akan muncul di chat dalam beberapa detik.", time: Date.now(), read: Boolean(isDrawerOpen) })
  });

  tampilkanGuardToast("Permintaan dikirim! Auto-Pilot sedang memproses token 1 minggu.", "info");
  sinkronisasiChatStaffRealtime();
}

async function tarikPesanStaff(msgKey) {
  const safeStaffKey = getSafeStaffKeyForChat();
  const yakin = await tampilkanGuardConfirm({
    title: "TARIK PESAN",
    message: "Tarik atau hapus pesan ini dari percakapan?",
    confirmText: "Tarik Pesan",
    cancelText: "Batal",
    danger: true
  });
  if (!yakin) return;

  await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${safeStaffKey}/messages/${msgKey}.json`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: "🚫 Pesan ini telah ditarik" })
  });
  sinkronisasiChatStaffRealtime();
}

async function hapusRiwayatChatStaff() {
  const safeStaffKey = getSafeStaffKeyForChat();
  const yakin = await tampilkanGuardConfirm({
    title: "HAPUS RIWAYAT CHAT",
    message: "Hapus seluruh riwayat chat kamu di room ini?",
    confirmText: "Hapus Riwayat",
    cancelText: "Batal",
    danger: true
  });
  if (!yakin) return;

  await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${safeStaffKey}/messages.json`, { method: 'DELETE' });
  const staffName = localStorage.getItem('gudang_staff_name') || "Staf_General";
  await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${safeStaffKey}/messages.json`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sender: 'bot', text: `Riwayat chat dibersihkan oleh ${staffName}.`, time: Date.now(), read: true })
  });
  sinkronisasiChatStaffRealtime();
  tampilkanGuardToast("Riwayat chat berhasil dibersihkan!", "success");
}

function salinTokenKeInputLisensi(rawText) {
  const tokenMurni = extractPureToken(rawText);
  if (!tokenMurni) {
    tampilkanGuardToast("Format token NX tidak ditemukan pada pesan ini!", "error");
    return;
  }

  navigator.clipboard.writeText(tokenMurni).catch(() => {});

  const inputToken = document.getElementById('nxNewTokenInput');
  if (inputToken) {
    inputToken.value = tokenMurni;
    inputToken.focus();
  }

  tampilkanGuardToast(
    `Token disalin ke clipboard & diisikan ke kolom:<br><code style="color:#38bdf8;font-size:10px;word-break:break-all;">${escapeGuardHtml(tokenMurni)}</code>`,
    "success",
    3600
  );
}

window.salinTokenDariChat = function(btnEl) {
  if (!btnEl) return;
  const encodedB64 = btnEl.getAttribute('data-payload-b64') || '';
  if (!encodedB64) return;
  try {
    const binStr = atob(encodedB64);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
    const rawText = new TextDecoder().decode(bytes);
    salinTokenKeInputLisensi(rawText);
  } catch (e) {
    tampilkanGuardToast("Gagal membaca data token!", "error");
  }
};

function encodeBase64Utf8(str) {
  try {
    const bytes = new TextEncoder().encode(String(str || ''));
    let binStr = '';
    for (let i = 0; i < bytes.length; i++) binStr += String.fromCharCode(bytes[i]);
    return btoa(binStr);
  } catch (e) {
    return '';
  }
}

async function sinkronisasiChatStaffRealtime() {
  const safeStaffKey = getSafeStaffKeyForChat();
  try {
    const res = await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${safeStaffKey}.json?t=` + Date.now());
    const room = await res.json();
    if (!room) return;

    const typingOwnerEl = document.getElementById('nxTypingIndicatorStaff');
    if (typingOwnerEl) typingOwnerEl.style.display = room.typing_owner ? 'inline-block' : 'none';

    const drawerEl = document.getElementById('nxProChatDrawer');
    const isDrawerOpen = drawerEl && drawerEl.style.display === 'flex';

    const messages = room.messages || {};
    let unreadAdmin = 0;
    let html = "";
    const markReadUpdates = {};

    Object.keys(messages).forEach(msgKey => {
      const m = messages[msgKey];
      if (!m) return;
      if ((m.sender === 'owner' || m.sender === 'bot' || m.sender === 'system' || m.sender === 'system_admin') && !m.read) {
        if (isDrawerOpen) {
          markReadUpdates[`${msgKey}/read`] = true;
        } else {
          unreadAdmin++;
        }
      }

      const timeStr = m.time ? new Date(m.time).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : "";
      const rawText = String(m.text || "");
      const payloadB64 = encodeBase64Utf8(rawText);
      const formattedText = formatChatTextHtml(rawText).replace(/\n/g, "<br>");
      const hasToken = Boolean(extractPureToken(rawText));
      const senderLabel = escapeGuardHtml(m.senderName || 'STAFF');

      if (m.sender === 'staff') {
        html += `
          <div class="nx-kali-msg-staff">
            <div style="font-size: 9px; color: #38bdf8; font-weight: 700; margin-bottom: 2px;">[${senderLabel}@TTY]</div>
            <div>${formattedText}</div>
            <button type="button" onclick="tarikPesanStaff('${escapeGuardHtml(msgKey)}')" title="Tarik Pesan" style="position: absolute; top: 6px; right: 6px; background: none; border: none; color: #fda4af; cursor: pointer; font-size: 9.5px;"><i class="fa-solid fa-trash"></i></button>
            <div style="font-size: 8.5px; color: #64748b; margin-top: 4px; text-align: right;">${escapeGuardHtml(timeStr)}</div>
          </div>
        `;
      } else if (m.sender === 'bot') {
        html += `
          <div class="nx-kali-msg-bot">
            <div style="font-size: 9px; color: #4ade80; font-weight: 700; margin-bottom: 2px;">[AUTO-PILOT@DAEMON]</div>
            <div>${formattedText}</div>
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-top: 6px; padding-top: 4px; border-top: 1px dashed rgba(148, 163, 184, 0.14);">
              <span style="font-size: 8.5px; color: #64748b;">${escapeGuardHtml(timeStr)}</span>
              <button type="button" data-payload-b64="${escapeGuardHtml(payloadB64)}" onclick="salinTokenDariChat(this)" style="background: ${hasToken ? "#072617" : "#071829"}; border: 1px solid ${hasToken ? "#4ade80" : "#38bdf8"}; color: ${hasToken ? "#4ade80" : "#7dd3fc"}; padding: 2px 7px; border-radius: 4px; font-size: 9px; font-weight: 700; cursor: pointer; font-family: inherit;">
                <i class="fa-solid fa-copy"></i> ${hasToken ? "Salin Token" : "Salin"}
              </button>
            </div>
          </div>
        `;
      } else {
        html += `
          <div class="nx-kali-msg-system">
            <div style="font-size: 9px; color: #fbbf24; font-weight: 700; margin-bottom: 2px;">[ROOT@ADMIN_NODE]</div>
            <div>${formattedText}</div>
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-top: 6px; padding-top: 4px; border-top: 1px dashed rgba(148, 163, 184, 0.14);">
              <span style="font-size: 8.5px; color: #64748b;">${escapeGuardHtml(timeStr)}</span>
              ${hasToken ? `<button type="button" data-payload-b64="${escapeGuardHtml(payloadB64)}" onclick="salinTokenDariChat(this)" style="background: #072617; border: 1px solid #4ade80; color: #4ade80; padding: 2px 7px; border-radius: 4px; font-size: 9px; font-weight: 700; cursor: pointer; font-family: inherit;"><i class="fa-solid fa-copy"></i> Salin Token</button>` : ""}
            </div>
          </div>
        `;
      }
    });

    if (isDrawerOpen) {
      unreadAdmin = 0;
      if (Object.keys(markReadUpdates).length > 0) {
        fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${safeStaffKey}/messages.json`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(markReadUpdates)
        }).catch(() => {});
      }
    }

    const msgContainer = document.getElementById('nxProChatMessagesContainer');
    if (msgContainer) {
      const wasAtBottom = msgContainer.scrollHeight - msgContainer.scrollTop <= msgContainer.clientHeight + 50;
      msgContainer.innerHTML = html || `<div style="color: #64748b; text-align: center; margin: auto;">[EOF] Belum ada pesan di buffer.</div>`;
      if (wasAtBottom) msgContainer.scrollTop = msgContainer.scrollHeight;
    }

    const badge = document.getElementById('nxChatUnreadBadge');
    if (badge) {
      if (!isDrawerOpen && unreadAdmin > 0) {
        badge.innerText = unreadAdmin;
        badge.style.display = 'inline-block';
      } else {
        badge.innerText = '0';
        badge.style.display = 'none';
      }
    }
  } catch (e) {}
}

// =========================================================================
// 🔒 KALI LINUX ROOT / SUDO LOCK SCREENS (TEMP / MAINTENANCE / PERM)
// =========================================================================
function tampilkanLayarKunciMandiri() {
  injectKaliGuardStyle();

  const existing = document.getElementById('nx-global-lock-screen');
  if (existing) {
    if (existing.dataset.lockMode === 'TEMP') return;
    existing.remove();
  }

  const lockScreen = document.createElement('div');
  lockScreen.id = 'nx-global-lock-screen';
  lockScreen.dataset.lockMode = 'TEMP';
  lockScreen.className = 'nx-kali-overlay';

  lockScreen.innerHTML = `
    <div class="nx-kali-window nx-kali-win--temp">
      <div class="nx-kali-titlebar">
        <div class="nx-kali-title-left">
          <span class="nx-kali-leds">
            <span class="nx-kali-led" style="background: #ef4444;"></span>
            <span class="nx-kali-led" style="background: #eab308;"></span>
            <span class="nx-kali-led" style="background: #22c55e;"></span>
          </span>
          <span class="nx-kali-win-title">┌─[ KALI_GUARD // LICENSE_EXPIRED ]─┐</span>
        </div>
        <span class="nx-kali-badge nx-kali-badge--temp">SUDO // TEMP</span>
      </div>

      <div class="nx-kali-body">
        <div class="nx-kali-prompt-line">
          <span class="nx-kali-root">root@kali-guard</span>:<span class="nx-kali-path">~/license</span># <span class="nx-kali-cmd">nx-auth --verify --strict</span>
        </div>

        <div class="nx-kali-logbox">
          <div class="nx-kali-log-row"><span style="color:#f87171;font-weight:700;">[LOCK]</span> Session lease expired // masa aktif berakhir.</div>
          <div class="nx-kali-log-row"><span style="color:#38bdf8;font-weight:700;">[INFO]</span> Tempel <span style="color:#7dd3fc;">NX_TOKEN</span> baru di prompt bawah atau klik <span style="color:#fbbf24;">🔑 Minta Token</span> pada widget <b>Chat CS</b> (maks. 1 minggu).</div>
        </div>

        <div class="nx-kali-input-row">
          <span class="nx-kali-root">token&gt;</span>
          <input type="text" id="nxNewTokenInput" class="nx-kali-token-input" placeholder="Tempel Token NX Baru di sini..." autocomplete="off" />
          <span class="nx-kali-cursor"></span>
        </div>

        <div id="nxLockErrorMsg" style="color: #f87171; font-size: 10.5px; margin-bottom: 10px; display: none; line-height: 1.4;"></div>

        <button type="button" id="btnActivateNxToken" class="nx-kali-btn nx-kali-btn--sky" onclick="prosesAktivasiTokenMandiri()">
          <span class="nx-kali-root">root@kali-guard</span>:<span class="nx-kali-path">~/license</span># sudo ./activate_nx.sh <span class="nx-kali-cmd">--apply</span>
        </button>

        <div class="nx-kali-footer">
          <span style="display:inline-flex;align-items:center;gap:6px;color:#38bdf8;">
            <span class="nx-kali-live-dot" style="background:#38bdf8;"></span>
            TTY_LOCK :: AWAITING_TOKEN
          </span>
          <span>ID: <span style="color:#94a3b8;">GN-TEMP-LOCKED</span></span>
        </div>
      </div>
    </div>
  `;

  const parentTarget = document.body || document.documentElement;
  parentTarget.appendChild(lockScreen);
  renderProLiveChatWidget();
}

async function prosesAktivasiTokenMandiri() {
  const inputEl = document.getElementById('nxNewTokenInput');
  const errEl = document.getElementById('nxLockErrorMsg');
  const btnEl = document.getElementById('btnActivateNxToken');

  const rawVal = inputEl ? inputEl.value : "";
  const token = extractPureToken(rawVal) || String(rawVal || "").trim();
  if (!token) {
    errEl.innerText = "[ERR] Silakan masukkan Token NX terlebih dahulu!";
    errEl.style.display = "block";
    return;
  }

  const decodedDate = decodeTokenToDate(token);
  if (!decodedDate) {
    errEl.innerText = "[ERR] Format Token NX tidak valid! Pastikan token disalin dengan utuh.";
    errEl.style.display = "block";
    return;
  }

  const now = new Date();
  if (now > decodedDate) {
    errEl.innerText = "[ERR] Token ini sudah kedaluwarsa!";
    errEl.style.display = "block";
    return;
  }

  btnEl.disabled = true;
  btnEl.innerHTML = `<span class="nx-kali-root">root@kali-guard</span>:<span class="nx-kali-path">~/license</span># <span style="color:#fbbf24;">[SYNCING TO FIREBASE CLOUD...]</span>`;
  errEl.style.display = "none";

  try {
    await fetch(CLOUD_LICENSE_ENDPOINT, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: token,
        locked: false,
        permanent: false,
        maintenance: false,
        status: "ACTIVE",
        expiry: decodedDate.toISOString(),
        activated_at: Date.now()
      })
    });

    hapusOverlayKunciTanpaReload();
    tampilkanGuardToast("Lisensi NX berhasil diaktifkan!", "success");
    setTimeout(() => location.reload(), 600);
  } catch (e) {
    errEl.innerText = "[ERR] Gagal menyinkronkan ke server cloud!";
    errEl.style.display = "block";
    btnEl.disabled = false;
    btnEl.innerHTML = `<span class="nx-kali-root">root@kali-guard</span>:<span class="nx-kali-path">~/license</span># sudo ./activate_nx.sh <span class="nx-kali-cmd">--apply</span>`;
  }
}

function tampilkanSystemMaintenance(keterangan = "", kodeError = "ERR_SYSTEM_MAINTENANCE [ID: 503-MNT]") {
  injectKaliGuardStyle();

  const existing = document.getElementById('nx-global-lock-screen');
  const safeKet = keterangan && String(keterangan).trim()
    ? String(keterangan).trim()
    : "Sistem Gudang Nuhsantara sedang dalam tahap pemeliharaan rutin, pembaruan modul, atau sinkronisasi database. Mohon tunggu beberapa saat hingga layanan kembali normal.";
  const safeCode = kodeError && String(kodeError).trim()
    ? String(kodeError).trim()
    : "ERR_SYSTEM_MAINTENANCE [ID: 503-MNT]";

  if (existing && existing.dataset.lockMode === 'MAINTENANCE') {
    const ketEl = existing.querySelector('#nxMaintenanceReasonText');
    const codeEl = existing.querySelector('#nxMaintenanceCodeText');
    if (ketEl) ketEl.textContent = safeKet;
    if (codeEl) codeEl.textContent = safeCode;
    return;
  }
  if (existing) existing.remove();

  const lockScreen = document.createElement('div');
  lockScreen.id = 'nx-global-lock-screen';
  lockScreen.dataset.lockMode = 'MAINTENANCE';
  lockScreen.className = 'nx-kali-overlay';

  lockScreen.innerHTML = `
    <div class="nx-kali-window nx-kali-win--mnt">
      <div class="nx-kali-titlebar">
        <div class="nx-kali-title-left">
          <span class="nx-kali-leds">
            <span class="nx-kali-led" style="background: #ef4444;"></span>
            <span class="nx-kali-led" style="background: #eab308;"></span>
            <span class="nx-kali-led" style="background: #22c55e;"></span>
          </span>
          <span class="nx-kali-win-title">┌─[ KALI_SYS // MAINTENANCE_MODE ]─┐</span>
        </div>
        <span class="nx-kali-badge nx-kali-badge--mnt">SUDO // MNT</span>
      </div>

      <div class="nx-kali-body">
        <div class="nx-kali-prompt-line">
          <span class="nx-kali-root">root@kali-guard</span>:<span class="nx-kali-path">/var/log/nx</span># <span style="color:#fbbf24;font-weight:600;">systemctl status gudang-nx.service</span>
          <span class="nx-kali-wrench" style="color:#fbbf24;margin-left:4px;"><i class="fa-solid fa-screwdriver-wrench"></i></span>
        </div>

        <div class="nx-kali-logbox" style="border-color: rgba(251, 191, 36, 0.25);">
          <div class="nx-kali-log-row">
            <span style="color:#fbbf24;font-weight:700;">[MNT ]</span>
            <span id="nxMaintenanceCodeText" style="color:#fde68a;font-weight:700;">${escapeGuardHtml(safeCode)}</span>
          </div>
          <div class="nx-kali-log-row" id="nxMaintenanceReasonText" style="color:#e2e8f0;margin-top:4px;">
            ${escapeGuardHtml(safeKet)}
          </div>
        </div>

        <button type="button" class="nx-kali-btn nx-kali-btn--amber" onclick="cekStatusCloud()">
          <span class="nx-kali-root">root@kali-guard</span>:<span class="nx-kali-path">/var/log/nx</span># sudo ./check_service.sh <span style="color:#fbbf24;">--recheck-live</span>
        </button>

        <div class="nx-kali-footer">
          <span style="display:inline-flex;align-items:center;gap:6px;color:#fbbf24;">
            <span class="nx-kali-live-dot" style="background:#fbbf24;"></span>
            DAEMON :: AUTO_SYNC_LIVE
          </span>
          <span>ID: <span style="color:#fde68a;">GN-MNT-503</span></span>
        </div>
      </div>
    </div>
  `;

  const parentTarget = document.body || document.documentElement;
  parentTarget.appendChild(lockScreen);
}

function tampilkanLayarKunciPermanen() {
  injectKaliGuardStyle();

  const existing = document.getElementById('nx-global-lock-screen');
  if (existing) {
    if (existing.dataset.lockMode === 'PERM') return;
    existing.remove();
  }

  const lockScreen = document.createElement('div');
  lockScreen.id = 'nx-global-lock-screen';
  lockScreen.dataset.lockMode = 'PERM';
  lockScreen.className = 'nx-kali-overlay';

  lockScreen.innerHTML = `
    <div class="nx-kali-window nx-kali-win--perm">
      <div class="nx-kali-titlebar">
        <div class="nx-kali-title-left">
          <span class="nx-kali-leds">
            <span class="nx-kali-led" style="background: #ef4444;"></span>
            <span class="nx-kali-led" style="background: #eab308;"></span>
            <span class="nx-kali-led" style="background: #22c55e;"></span>
          </span>
          <span class="nx-kali-win-title">┌─[ KALI_ROOT // ACCESS_REVOKED ]─┐</span>
        </div>
        <span class="nx-kali-badge nx-kali-badge--perm">SUDO // PERM</span>
      </div>

      <div class="nx-kali-body">
        <div class="nx-kali-prompt-line">
          <span class="nx-kali-root">root@kali-guard</span>:<span class="nx-kali-path">/etc/nx-guard</span># <span style="color:#f43f5e;font-weight:600;">pam_deny --revoke-device --permanent</span>
        </div>

        <div class="nx-kali-logbox" style="border-color: rgba(244, 63, 94, 0.28);">
          <div class="nx-kali-log-row">
            <span style="color:#f43f5e;font-weight:700;">[PERM]</span>
            <span style="color:#fda4af;font-weight:700;">AKSES DICABUT PERMANEN</span>
          </div>
          <div class="nx-kali-log-row" style="color:#e2e8f0;margin-top:4px;">
            Lisensi perangkat telah dikunci secara permanen oleh <span style="color:#f87171;">System Guard</span>. Aktivasi mandiri dinonaktifkan — hubungi administrator untuk pemulihan akses.
          </div>
        </div>

        <div class="nx-kali-footer">
          <span style="display:inline-flex;align-items:center;gap:6px;color:#f43f5e;">
            <span class="nx-kali-live-dot" style="background:#f43f5e;"></span>
            SHELL_LOCK :: ROOT_REVOKED
          </span>
          <span>ID: <span style="color:#fda4af;">GN-PERM-LOCKED</span></span>
        </div>
      </div>
    </div>
  `;

  const parentTarget = document.body || document.documentElement;
  parentTarget.appendChild(lockScreen);
}

// --- INISIALISASI REALTIME SAAT HALAMAN DIMUAT & FOKUS ---
window.addEventListener('DOMContentLoaded', () => {
  cekStatusCloud();
  renderProLiveChatWidget();
  setInterval(cekStatusCloud, 2000);
});

window.addEventListener('focus', () => {
  cekStatusCloud();
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    cekStatusCloud();
  }
});
