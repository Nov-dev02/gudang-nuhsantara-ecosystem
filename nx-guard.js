// =========================================================================
// 🛡️ GUDANG NUHSANTARA - 100% PURE CLOUD FIREBASE GUARD & PRO LIVE CHAT (v5.0)
// =========================================================================

// 🌐 URL FIREBASE REALTIME DATABASE MILIKMU
const FIREBASE_DB_URL = "https://gudang-nuhsantara-auth-default-rtdb.asia-southeast1.firebasedatabase.app";
const CLOUD_LICENSE_ENDPOINT = `${FIREBASE_DB_URL}/gudang_nuhsantara/license.json`;

const ADMIN_NX_PIN = "2026";
const NX_RANDOM_CHAR_LEN = 18;
let secretClickCount = 0;
let secretClickTimer = null;
let universalChatPollInterval = null;
let staffTypingTimeout = null;
let guardToastTimeout = null;
let consecutiveServerFailCount = 0;
const SERVER_DISCONNECT_FAIL_THRESHOLD = 2;

// --- HELPER ESCAPE HTML AMAN ---
function escapeGuardHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// --- POPUP & BLOKIR AKSES "SERVER TERPUTUS" ---
function tampilkanPopupServerTerputus(alasan = "Koneksi ke server terputus. Silakan tunggu hingga koneksi server kembali terhubung.") {
  injectKaliGuardStyle();

  const safeAlasan = String(alasan || "").trim() || "Koneksi ke server terputus.";

  let lockScreen = document.getElementById("nx-server-disconnected-lock");
  if (!lockScreen) {
    lockScreen = document.createElement("div");
    lockScreen.id = "nx-server-disconnected-lock";
    lockScreen.className = "nx-lock-screen";
    lockScreen.style.background = "rgba(7, 11, 14, 0.94)";
    lockScreen.style.backdropFilter = "blur(8px)";
    lockScreen.style.zIndex = "2147483647";

    lockScreen.innerHTML = `
      <div class="nx-lock-box kali-terminal-box" style="border-color: #ef4444; box-shadow: 0 25px 65px rgba(0,0,0,0.95), 0 0 36px rgba(239,68,68,0.28); max-width: 440px;">
        <div class="kali-term-topbar">
          <div class="kali-term-dots"><span class="r"></span><span class="y"></span><span class="g"></span></div>
          <div class="kali-term-title">kali@nuhsantara: ~/socket-disconnect</div>
        </div>
        <div class="nx-lock-icon" style="color: #ef4444; font-size: 38px;"><i class="fa-solid fa-plug-circle-xmark"></i></div>
        <div class="nx-lock-title" style="color: #f87171;">SERVER TERPUTUS</div>
        <div class="nx-lock-subtitle" style="margin-bottom: 12px;">Koneksi ke Server Terputus Sementara</div>
        <div id="nx-server-disconnect-reason" class="nx-lock-desc" style="color: #e2e8f0; background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.35); border-radius: 8px; padding: 10px 12px; font-size: 11.5px; line-height: 1.5; margin-bottom: 14px;"></div>
        <div style="display: flex; gap: 8px; justify-content: center; flex-wrap: wrap;">
          <button type="button" id="btnRetryServerConnection" class="nx-btn nx-btn-primary" style="background: #ef4444; border-color: #f87171; color: #fff;">
            <i class="fa-solid fa-rotate-right"></i> Coba Hubungkan Ulang
          </button>
        </div>
        <div class="nx-lock-footer" style="margin-top: 12px;">
          <span id="nx-secret-trigger-server-off" style="cursor: pointer;" title="Ketuk 5x untuk akses darurat admin">●</span> KALI GUARD • SERVER LINK MONITOR
        </div>
      </div>
    `;
    document.body.appendChild(lockScreen);

    lockScreen.querySelector("#btnRetryServerConnection")?.addEventListener("click", () => {
      consecutiveServerFailCount = 0;
      cekStatusCloud();
    });
    lockScreen.querySelector("#nx-secret-trigger-server-off")?.addEventListener("click", triggerSecretAdmin);
  }

  const reasonEl = lockScreen.querySelector("#nx-server-disconnect-reason");
  if (reasonEl) {
    reasonEl.textContent = safeAlasan;
  }

  lockScreen.style.display = "flex";
}

function sembunyikanPopupServerTerputus() {
  const lockScreen = document.getElementById("nx-server-disconnected-lock");
  if (lockScreen) {
    lockScreen.style.display = "none";
  }
}

// --- TOAST NOTIFIKASI KUSTOM ---
function showGuardToast(message, isSuccess = true) {
  let toast = document.getElementById("nx-guard-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "nx-guard-toast";
    toast.style.cssText = `
      position: fixed;
      bottom: 84px;
      left: 50%;
      transform: translateX(-50%);
      padding: 10px 18px;
      border-radius: 10px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 11.5px;
      font-weight: bold;
      color: #ffffff;
      z-index: 2147483647;
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.55);
      pointer-events: none;
      max-width: 90vw;
      text-align: center;
      opacity: 0;
      transition: opacity 0.22s ease;
    `;
    document.body.appendChild(toast);
  }

  toast.textContent = message;
  toast.style.background = isSuccess
    ? "linear-gradient(135deg, #15803d 0%, #166534 100%)"
    : "linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)";
  toast.style.border = isSuccess
    ? "1px solid #22c55e"
    : "1px solid #f87171";
  toast.style.opacity = "1";

  clearTimeout(guardToastTimeout);
  guardToastTimeout = setTimeout(() => {
    toast.style.opacity = "0";
  }, 2600);
}

// --- MODAL KONFIRMASI KUSTOM ---
function tampilkanGuardConfirm(options = {}) {
  const {
    title = "KONFIRMASI TINDAKAN",
    message = "Apakah Anda yakin ingin melanjutkan?",
    confirmText = "Ya, Lanjutkan",
    cancelText = "Batal",
    danger = true
  } = options;

  return new Promise((resolve) => {
    const existing = document.getElementById("nx-guard-confirm-modal");
    if (existing) existing.remove();

    const accentColor = danger ? "#ef4444" : "#22c55e";
    const confirmBg = danger
      ? "linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)"
      : "linear-gradient(135deg, #15803d 0%, #166534 100%)";

    const overlay = document.createElement("div");
    overlay.id = "nx-guard-confirm-modal";
    overlay.style.cssText = `
      position: fixed;
      inset: 0;
      width: 100vw;
      height: 100vh;
      background: rgba(7, 11, 14, 0.85);
      backdrop-filter: blur(8px);
      z-index: 2147483647;
      display: flex;
      justify-content: center;
      align-items: center;
      padding: 20px;
      box-sizing: border-box;
    `;

    overlay.innerHTML = `
      <div style="width: min(100%, 360px); background: #0d151c; border: 1.5px solid ${danger ? "rgba(239, 68, 68, 0.55)" : "rgba(34, 197, 94, 0.5)"}; border-radius: 16px; padding: 22px 20px; box-shadow: 0 25px 60px rgba(0, 0, 0, 0.9); font-family: 'JetBrains Mono', monospace; color: #f8fafc; text-align: center; box-sizing: border-box;">
        <div style="width: 44px; height: 44px; border-radius: 50%; background: ${danger ? "rgba(239, 68, 68, 0.14)" : "rgba(34, 197, 94, 0.14)"}; border: 1px solid ${accentColor}; color: ${accentColor}; display: flex; align-items: center; justify-content: center; margin: 0 auto 12px auto; font-size: 18px;">
          <i class="fa-solid ${danger ? "fa-trash-can" : "fa-circle-question"}"></i>
        </div>
        <div style="font-size: 13px; font-weight: 700; color: #ffffff; letter-spacing: 0.5px; margin-bottom: 8px;">${escapeGuardHtml(title)}</div>
        <div style="font-size: 11.5px; color: #cbd5e1; line-height: 1.5; margin-bottom: 18px;">${escapeGuardHtml(message)}</div>
        <div style="display: flex; gap: 10px;">
          <button type="button" id="guardConfirmCancelBtn" style="flex: 1; padding: 9px 12px; background: #1e293b; border: 1px solid #475569; color: #cbd5e1; border-radius: 8px; cursor: pointer; font-family: 'JetBrains Mono', monospace; font-size: 11.5px; font-weight: bold;">${escapeGuardHtml(cancelText)}</button>
          <button type="button" id="guardConfirmOkBtn" style="flex: 1; padding: 9px 12px; background: ${confirmBg}; border: 1px solid ${accentColor}; color: #ffffff; border-radius: 8px; cursor: pointer; font-family: 'JetBrains Mono', monospace; font-size: 11.5px; font-weight: bold;">${escapeGuardHtml(confirmText)}</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    const finish = (result) => {
      document.removeEventListener("keydown", onKeyDown);
      overlay.remove();
      resolve(result);
    };

    const onKeyDown = (e) => {
      if (e.key === "Escape") finish(false);
    };

    document.addEventListener("keydown", onKeyDown);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) finish(false);
    });
    overlay.querySelector("#guardConfirmCancelBtn").addEventListener("click", () => finish(false));
    overlay.querySelector("#guardConfirmOkBtn").addEventListener("click", () => finish(true));
  });
}

// --- DETEKSI TIPE PERANGKAT STAF ---
function detectStaffDeviceType() {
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

// --- FUNGSI BANTUAN EKSTRAK TANGGAL DARI TOKEN NX ---
function decodeNxTokenDate(token) {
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

// --- DETEKSI IDENTITAS NAMA STAF ---
function getActiveStaffIdentity() {
  const keys = ["gudang_staff_name", "nama_staf", "nama_admin", "current_staff", "user_name", "admin_name"];
  for (let k of keys) {
    const val = localStorage.getItem(k);
    if (val && val.trim() !== "") return val.trim();
  }
  return null;
}

// --- DETEKSI MODUL APLIKASI SAAT INI ---
function getCurrentAppModule() {
  const path = window.location.pathname.toLowerCase();
  if (path.includes("app-po") || path.includes("/po/")) return "App PO";
  if (path.includes("proses-data") || path.includes("proses")) return "Proses Data";
  return "Aplikasi Gudang";
}

// --- AUDIT LOG HELPER ---
async function writeAuditLogFromModule(aksiText) {
  try {
    const staffName = getActiveStaffIdentity() || "Staf Gudang";
    const modulName = getCurrentAppModule();
    await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/logs.json`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        aksi: `[${modulName}] ${staffName} — ${aksiText}`,
        waktu: Date.now(),
        actor: staffName,
        read: false
      })
    });
  } catch (e) {}
}

// --- FUNGSI CEK STATUS CLOUD FIREBASE ---
async function cekStatusCloud() {
  try {
    const url = `${CLOUD_LICENSE_ENDPOINT}?t=${Date.now()}`;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    consecutiveServerFailCount = 0;

    if (!data) {
      sembunyikanPopupServerTerputus();
      sembunyikanBlokirSistem();
      sembunyikanModeMaintenance();
      return;
    }

    const isServerOff =
      data.server_online === false ||
      data.server_disconnected === true ||
      data.status === "SERVER_OFF";

    if (isServerOff) {
      sembunyikanBlokirSistem();
      sembunyikanModeMaintenance();
      tampilkanPopupServerTerputus(
        data.disconnectMessage ||
          "Koneksi ke server terputus. Silakan tunggu hingga koneksi server kembali terhubung."
      );
      return;
    }

    sembunyikanPopupServerTerputus();

    if (data.permanent === true || data.status === "LOCKED_PERM") {
      sembunyikanModeMaintenance();
      tampilkanBlokirSistem(
        "LOCKED_PERM",
        "Akses Sistem Dihentikan Permanen",
        "Masa aktif lisensi NX atau hak akses aplikasi ini telah dihentikan secara permanen oleh sistem pusat. Silakan hubungi administrator utama."
      );
      return;
    }

    if (data.maintenance === true || data.status === "MAINTENANCE") {
      sembunyikanBlokirSistem();
      tampilkanModeMaintenance(
        data.maintenanceCode || "ERR_SYSTEM_MAINTENANCE [ID: 503-MNT]",
        data.maintenanceMessage ||
          "Sistem Gudang Nuhsantara sedang dalam tahap pemeliharaan rutin, pembaruan modul, atau sinkronisasi database. Mohon tunggu beberapa saat hingga layanan kembali normal."
      );
      return;
    }

    sembunyikanModeMaintenance();

    if (data.locked === true || data.status === "LOCKED_TEMP") {
      tampilkanBlokirSistem(
        "LOCKED_TEMP",
        "Masa Aktif Lisensi Telah Berakhir",
        "Akses aplikasi sementara diblokir karena masa aktif lisensi telah habis. Silakan ajukan perpanjangan masa aktif atau masukkan Token NX baru."
      );
      return;
    }

    if (data.token && data.token.trim() !== "") {
      const targetDate = decodeNxTokenDate(data.token.trim());
      if (targetDate) {
        const now = new Date();
        if (now > targetDate) {
          tampilkanBlokirSistem(
            "EXPIRED",
            "Masa Aktif Lisensi Telah Berakhir",
            `Lisensi NX telah berakhir pada ${targetDate.toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" })} WIB. Silakan ajukan perpanjangan atau masukkan token baru.`
          );
          return;
        }
      }
    }

    sembunyikanBlokirSistem();
  } catch (err) {
    consecutiveServerFailCount++;
    if (consecutiveServerFailCount >= SERVER_DISCONNECT_FAIL_THRESHOLD) {
      tampilkanPopupServerTerputus(
        "Koneksi ke server terputus atau jaringan tidak terjangkau. Periksa koneksi internet Anda dan coba hubungkan ulang."
      );
    }
    console.warn("Gagal memeriksa status Cloud Firebase:", err);
  }
}

// --- INJEKSI GAYA KALI LINUX TERMINAL UNTUK LAYAR KUNCI & MAINTENANCE ---
function injectKaliGuardStyle() {
  if (document.getElementById("kali-guard-styles")) return;
  const style = document.createElement("style");
  style.id = "kali-guard-styles";
  style.textContent = `
    .nx-lock-screen {
      position: fixed;
      inset: 0;
      width: 100vw;
      height: 100vh;
      background:
        radial-gradient(ellipse 70% 45% at 75% 8%, rgba(34, 197, 94, 0.14) 0%, transparent 60%),
        linear-gradient(180deg, #0b1318 0%, #070b0e 55%, #05080b 100%);
      z-index: 2147483647;
      display: none;
      justify-content: center;
      align-items: center;
      font-family: 'JetBrains Mono', 'Fira Code', Consolas, monospace;
      color: #f8fafc;
      padding: 20px;
      box-sizing: border-box;
    }
    .kali-terminal-box {
      width: min(100%, 420px);
      background: rgba(12, 19, 26, 0.94);
      border: 1.5px solid rgba(34, 197, 94, 0.45);
      border-radius: 14px;
      padding: 24px 22px;
      text-align: center;
      box-shadow: 0 25px 60px rgba(0,0,0,0.88), 0 0 28px rgba(34, 197, 94, 0.22);
      box-sizing: border-box;
    }
    .kali-term-topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      background: rgba(2, 6, 10, 0.82);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 8px;
      padding: 6px 10px;
      margin-bottom: 16px;
      font-size: 10px;
      color: #94a3b8;
    }
    .kali-term-dots { display: inline-flex; gap: 5px; }
    .kali-term-dots span { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
    .kali-term-dots .r { background: #ef4444; }
    .kali-term-dots .y { background: #eab308; }
    .kali-term-dots .g { background: #22c55e; }
    .kali-term-title { color: #38bdf8; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .nx-lock-icon { font-size: 36px; margin-bottom: 10px; }
    .nx-lock-title { font-size: 16px; font-weight: 800; letter-spacing: 0.5px; margin-bottom: 6px; color: #ffffff; }
    .nx-lock-subtitle { font-size: 11.5px; font-weight: 700; color: #f87171; margin-bottom: 10px; }
    .nx-lock-desc { font-size: 11px; color: #cbd5e1; line-height: 1.55; margin-bottom: 18px; }
    .nx-lock-input {
      width: 100%;
      padding: 10px 12px;
      background: #02060a;
      border: 1px solid #263440;
      color: #4ade80;
      border-radius: 8px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 11.5px;
      margin-bottom: 10px;
      box-sizing: border-box;
      outline: none;
    }
    .nx-lock-input:focus { border-color: #22c55e; }
    .nx-btn {
      padding: 10px 14px;
      border-radius: 8px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 11.5px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      border: none;
    }
    .nx-btn-primary {
      background: linear-gradient(135deg, #15803d 0%, #166534 100%);
      border: 1px solid #22c55e;
      color: #ffffff;
    }
    .nx-btn-warn {
      background: #d97706;
      color: #ffffff;
    }
    .nx-btn-secondary {
      background: #1e293b;
      border: 1px solid #475569;
      color: #e2e8f0;
    }
    .nx-lock-footer {
      margin-top: 16px;
      font-size: 10px;
      color: #64748b;
      letter-spacing: 0.4px;
    }
  `;
  document.head.appendChild(style);
}

// --- TAMPILKAN / SEMBUNYIKAN LAYAR BLOKIR SISTEM ---
function tampilkanBlokirSistem(mode, subtitle, deskripsi) {
  injectKaliGuardStyle();
  let lockScreen = document.getElementById("nx-system-lock-screen");
  if (!lockScreen) {
    lockScreen = document.createElement("div");
    lockScreen.id = "nx-system-lock-screen";
    lockScreen.className = "nx-lock-screen";
    lockScreen.innerHTML = `
      <div class="nx-lock-box kali-terminal-box">
        <div class="kali-term-topbar">
          <div class="kali-term-dots"><span class="r"></span><span class="y"></span><span class="g"></span></div>
          <div class="kali-term-title">kali@nuhsantara: ~/license-guard</div>
        </div>
        <div class="nx-lock-icon" id="nx-lock-icon-el"><i class="fa-solid fa-shield-halved" style="color: #ef4444;"></i></div>
        <div class="nx-lock-title" id="nx-lock-title-el">AKSES SISTEM TERKUNCI</div>
        <div class="nx-lock-subtitle" id="nx-lock-subtitle-el"></div>
        <div class="nx-lock-desc" id="nx-lock-desc-el"></div>

        <div id="nx-staff-request-area">
          <button type="button" id="btnAjukanPerpanjangan" class="nx-btn nx-btn-warn" style="width: 100%; margin-bottom: 12px;">
            <i class="fa-solid fa-paper-plane"></i> Ajukan Perpanjangan Masa Aktif
          </button>
          <div id="nx-request-status-msg" style="font-size: 11px; color: #34d399; margin-bottom: 12px; display: none;"></div>
        </div>

        <div id="nx-manual-token-area">
          <input type="text" id="nx-input-token-manual" class="nx-lock-input" placeholder="Masukkan Token NX baru (opsional)..." />
          <button type="button" id="btnSimpanTokenManual" class="nx-btn nx-btn-primary" style="width: 100%;">
            <i class="fa-solid fa-key"></i> Aktifkan Token
          </button>
        </div>

        <div class="nx-lock-footer">
          <span id="nx-secret-trigger-lock" style="cursor: pointer;" title="Ketuk 5x untuk akses darurat admin">●</span> KALI GUARD • GUDANG NUHSANTARA
        </div>
      </div>
    `;
    document.body.appendChild(lockScreen);

    lockScreen.querySelector("#btnAjukanPerpanjangan").addEventListener("click", ajukanPerpanjanganLisensi);
    lockScreen.querySelector("#btnSimpanTokenManual").addEventListener("click", simpanTokenManualDariLock);
    lockScreen.querySelector("#nx-secret-trigger-lock").addEventListener("click", triggerSecretAdmin);
  }

  const isPerm = mode === "LOCKED_PERM";
  lockScreen.querySelector("#nx-lock-title-el").textContent = isPerm ? "AKSES DIHENTIKAN PERMANEN" : "MASA AKTIF BERAKHIR";
  lockScreen.querySelector("#nx-lock-subtitle-el").textContent = subtitle;
  lockScreen.querySelector("#nx-lock-desc-el").textContent = deskripsi;
  lockScreen.querySelector("#nx-staff-request-area").style.display = isPerm ? "none" : "block";
  lockScreen.querySelector("#nx-manual-token-area").style.display = isPerm ? "none" : "block";

  lockScreen.style.display = "flex";
}

function sembunyikanBlokirSistem() {
  const lockScreen = document.getElementById("nx-system-lock-screen");
  if (lockScreen) lockScreen.style.display = "none";
}

// --- TAMPILKAN / SEMBUNYIKAN MODE MAINTENANCE ---
function tampilkanModeMaintenance(kodeError, pesanMaint) {
  injectKaliGuardStyle();
  let maintScreen = document.getElementById("nx-maintenance-screen");
  if (!maintScreen) {
    maintScreen = document.createElement("div");
    maintScreen.id = "nx-maintenance-screen";
    maintScreen.className = "nx-lock-screen";
    maintScreen.style.background = "rgba(7, 11, 14, 0.94)";
    maintScreen.style.backdropFilter = "blur(6px)";

    maintScreen.innerHTML = `
      <div class="nx-lock-box kali-terminal-box" style="border-color: #f59e0b; box-shadow: 0 25px 60px rgba(0,0,0,0.9), 0 0 32px rgba(245,158,11,0.22); max-width: 440px;">
        <div class="kali-term-topbar">
          <div class="kali-term-dots"><span class="r"></span><span class="y"></span><span class="g"></span></div>
          <div class="kali-term-title">kali@nuhsantara: ~/maintenance-503</div>
        </div>
        <div class="nx-lock-icon" style="color: #fbbf24;"><i class="fa-solid fa-screwdriver-wrench"></i></div>
        <div class="nx-lock-title" style="color: #fbbf24;">SYSTEM MAINTENANCE</div>
        <div id="nx-maint-code" style="font-size: 10.5px; color: #fcd34d; background: rgba(245, 158, 11, 0.12); border: 1px solid rgba(245, 158, 11, 0.35); border-radius: 6px; padding: 5px 10px; display: inline-block; margin-bottom: 12px;"></div>
        <div class="nx-lock-desc" id="nx-maint-desc" style="margin-bottom: 16px;"></div>
        <button type="button" id="btnCekUlangMaintenance" class="nx-btn nx-btn-secondary" style="width: 100%;">
          <i class="fa-solid fa-rotate"></i> Periksa Status Sistem
        </button>
        <div class="nx-lock-footer">
          <span id="nx-secret-trigger-maint" style="cursor: pointer;" title="Ketuk 5x untuk akses darurat admin">●</span> KALI GUARD • MAINTENANCE MONITOR
        </div>
      </div>
    `;
    document.body.appendChild(maintScreen);

    maintScreen.querySelector("#btnCekUlangMaintenance").addEventListener("click", () => {
      cekStatusCloud();
      showGuardToast("Memeriksa status sistem terbaru...", true);
    });
    maintScreen.querySelector("#nx-secret-trigger-maint").addEventListener("click", triggerSecretAdmin);
  }

  maintScreen.querySelector("#nx-maint-code").textContent = kodeError;
  maintScreen.querySelector("#nx-maint-desc").textContent = pesanMaint;
  maintScreen.style.display = "flex";
}

function sembunyikanModeMaintenance() {
  const maintScreen = document.getElementById("nx-maintenance-screen");
  if (maintScreen) maintScreen.style.display = "none";
}

// --- AJUKAN PERPANJANGAN MASA AKTIF OLEH STAF ---
async function ajukanPerpanjanganLisensi() {
  const staffName = getActiveStaffIdentity() || "Staf Gudang";
  const safeKey = staffName.replace(/[^a-zA-Z0-9_-]/g, "_");
  const statusEl = document.getElementById("nx-request-status-msg");
  const btnEl = document.getElementById("btnAjukanPerpanjangan");

  if (btnEl) btnEl.disabled = true;

  try {
    await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${encodeURIComponent(safeKey)}.json`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        staffName,
        token_request: {
          status: "pending",
          requested_at: Date.now(),
          staffName
        }
      })
    });

    await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${encodeURIComponent(safeKey)}/messages.json`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sender: "staff",
        senderName: staffName,
        text: "Halo Admin, saya mengajukan perpanjangan masa aktif lisensi aplikasi.",
        time: Date.now(),
        read: false
      })
    });

    await writeAuditLogFromModule("Mengajukan perpanjangan masa aktif lisensi");

    if (statusEl) {
      statusEl.textContent = "Permintaan perpanjangan terkirim ke sistem! Mohon tunggu beberapa detik.";
      statusEl.style.display = "block";
    }
    showGuardToast("Permintaan perpanjangan terkirim!", true);
  } catch (e) {
    showGuardToast("Gagal mengirim permintaan perpanjangan!", false);
  } finally {
    if (btnEl) btnEl.disabled = false;
  }
}

// --- SIMPAN TOKEN MANUAL DARI LAYAR KUNCI ---
async function simpanTokenManualDariLock() {
  const inputEl = document.getElementById("nx-input-token-manual");
  const tokenVal = (inputEl?.value || "").trim();
  if (!tokenVal) {
    showGuardToast("Masukkan token terlebih dahulu!", false);
    return;
  }

  const decoded = decodeNxTokenDate(tokenVal);
  if (!decoded) {
    showGuardToast("Format token NX tidak valid!", false);
    return;
  }

  try {
    await fetch(CLOUD_LICENSE_ENDPOINT, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: tokenVal,
        locked: false,
        permanent: false,
        maintenance: false,
        server_online: true,
        server_disconnected: false,
        status: "ACTIVE",
        expiry: decoded.toISOString(),
        updated_at: Date.now()
      })
    });
    if (inputEl) inputEl.value = "";
    await writeAuditLogFromModule("Mengaktifkan token lisensi baru");
    showGuardToast("Token berhasil diaktifkan!", true);
    cekStatusCloud();
  } catch (e) {
    showGuardToast("Gagal menyimpan token ke Cloud!", false);
  }
}

// --- AKSES DARURAT ADMIN (KETUK 5X) ---
function triggerSecretAdmin() {
  secretClickCount++;
  clearTimeout(secretClickTimer);
  if (secretClickCount >= 5) {
    secretClickCount = 0;
    const pin = prompt("Masukkan PIN Darurat Admin:");
    if (pin === ADMIN_NX_PIN) {
      sembunyikanPopupServerTerputus();
      sembunyikanBlokirSistem();
      sembunyikanModeMaintenance();
      showGuardToast("Override darurat aktif untuk sesi ini.", true);
    } else if (pin !== null) {
      showGuardToast("PIN Darurat salah!", false);
    }
  } else {
    secretClickTimer = setTimeout(() => {
      secretClickCount = 0;
    }, 1800);
  }
}

// --- WIDGET LIVE CHAT BANTUAN STAF ---
function initUniversalStaffChatWidget() {
  if (document.getElementById("nx-staff-chat-fab")) return;

  const fab = document.createElement("button");
  fab.id = "nx-staff-chat-fab";
  fab.type = "button";
  fab.title = "Live Chat Bantuan Admin";
  fab.style.cssText = `
    position: fixed;
    bottom: 20px;
    right: 20px;
    width: 52px;
    height: 52px;
    border-radius: 50%;
    background: linear-gradient(135deg, #15803d 0%, #166534 100%);
    border: 1.5px solid #22c55e;
    color: #ffffff;
    font-size: 20px;
    box-shadow: 0 10px 25px rgba(0, 0, 0, 0.55), 0 0 18px rgba(34, 197, 94, 0.35);
    cursor: pointer;
    z-index: 2147483640;
    display: flex;
    align-items: center;
    justify-content: center;
  `;
  fab.innerHTML = `<i class="fa-solid fa-headset"></i><span id="nx-staff-chat-badge" style="position: absolute; top: -4px; right: -4px; background: #ef4444; color: #fff; font-size: 10px; font-weight: bold; padding: 2px 6px; border-radius: 999px; display: none;">0</span>`;

  const panel = document.createElement("div");
  panel.id = "nx-staff-chat-panel";
  panel.style.cssText = `
    position: fixed;
    bottom: 82px;
    right: 20px;
    width: min(92vw, 350px);
    height: 430px;
    background: #0d151c;
    border: 1.5px solid rgba(34, 197, 94, 0.5);
    border-radius: 16px;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.9);
    z-index: 2147483645;
    display: none;
    flex-direction: column;
    overflow: hidden;
    font-family: 'JetBrains Mono', monospace;
    color: #f8fafc;
  `;

  panel.innerHTML = `
    <div style="padding: 12px 14px; background: rgba(2, 6, 10, 0.9); border-bottom: 1px solid rgba(34, 197, 94, 0.3); display: flex; justify-content: space-between; align-items: center;">
      <div>
        <div style="font-size: 12px; font-weight: bold; color: #4ade80;"><i class="fa-solid fa-terminal"></i> Live Chat Bantuan</div>
        <div id="nx-staff-chat-identity" style="font-size: 10px; color: #94a3b8;">Staf: Memuat...</div>
      </div>
      <button type="button" id="nx-staff-chat-close" style="background: none; border: none; color: #94a3b8; font-size: 18px; cursor: pointer;">&times;</button>
    </div>
    <div id="nx-staff-chat-messages" style="flex: 1; padding: 12px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; font-size: 11px;"></div>
    <div style="padding: 10px; background: rgba(2, 6, 10, 0.9); border-top: 1px solid rgba(34, 197, 94, 0.25); display: flex; gap: 6px;">
      <input type="text" id="nx-staff-chat-input" placeholder="Ketik pesan ke admin..." style="flex: 1; padding: 8px 10px; background: #070b0e; border: 1px solid #263440; color: #fff; border-radius: 8px; font-family: 'JetBrains Mono', monospace; font-size: 11px; outline: none;" />
      <button type="button" id="nx-staff-chat-send" style="background: linear-gradient(135deg, #15803d 0%, #166534 100%); border: 1px solid #22c55e; color: #fff; padding: 0 12px; border-radius: 8px; cursor: pointer; font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: bold;">Kirim</button>
    </div>
  `;

  document.body.appendChild(fab);
  document.body.appendChild(panel);

  const togglePanel = () => {
    const isOpen = panel.style.display === "flex";
    panel.style.display = isOpen ? "none" : "flex";
    if (!isOpen) {
      pollStaffChatMessages();
      panel.querySelector("#nx-staff-chat-input")?.focus();
    }
  };

  fab.addEventListener("click", togglePanel);
  panel.querySelector("#nx-staff-chat-close").addEventListener("click", togglePanel);

  const sendMsg = async () => {
    const input = panel.querySelector("#nx-staff-chat-input");
    const text = (input?.value || "").trim();
    if (!text) return;
    const staffName = getActiveStaffIdentity() || "Staf Gudang";
    const safeKey = staffName.replace(/[^a-zA-Z0-9_-]/g, "_");
    input.value = "";
    try {
      await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${encodeURIComponent(safeKey)}.json`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffName })
      });
      await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${encodeURIComponent(safeKey)}/messages.json`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sender: "staff", senderName: staffName, text, time: Date.now(), read: false })
      });
      pollStaffChatMessages();
    } catch (e) {
      showGuardToast("Gagal mengirim pesan chat!", false);
    }
  };

  panel.querySelector("#nx-staff-chat-send").addEventListener("click", sendMsg);
  panel.querySelector("#nx-staff-chat-input").addEventListener("keypress", (e) => {
    if (e.key === "Enter") sendMsg();
  });
  panel.querySelector("#nx-staff-chat-input").addEventListener("input", () => {
    const staffName = getActiveStaffIdentity() || "Staf Gudang";
    const safeKey = staffName.replace(/[^a-zA-Z0-9_-]/g, "_");
    clearTimeout(staffTypingTimeout);
    fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${encodeURIComponent(safeKey)}/typing_staff.json`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: "true"
    }).catch(() => {});
    staffTypingTimeout = setTimeout(() => {
      fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${encodeURIComponent(safeKey)}/typing_staff.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: "false"
      }).catch(() => {});
    }, 2000);
  });

  async function pollStaffChatMessages() {
    const staffName = getActiveStaffIdentity() || "Staf Gudang";
    const safeKey = staffName.replace(/[^a-zA-Z0-9_-]/g, "_");
    const idLabel = panel.querySelector("#nx-staff-chat-identity");
    if (idLabel) idLabel.textContent = `Staf: ${staffName}`;

    try {
      const res = await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/chats/${encodeURIComponent(safeKey)}/messages.json?t=${Date.now()}`);
      const messages = (await res.json()) || {};
      const msgBox = panel.querySelector("#nx-staff-chat-messages");
      const badge = document.getElementById("nx-staff-chat-badge");
      if (!msgBox) return;

      let unreadFromAdmin = 0;
      let html = "";
      Object.keys(messages).forEach((k) => {
        const m = messages[k] || {};
        if ((m.sender === "owner" || m.sender === "bot") && !m.read) {
          unreadFromAdmin++;
        }
        const isSelf = m.sender === "staff";
        const timeStr = m.time
          ? new Date(m.time).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
          : "";
        html += `
          <div style="max-width: 82%; padding: 8px 11px; border-radius: 10px; line-height: 1.4; word-break: break-word; ${
            isSelf
              ? "align-self: flex-end; background: rgba(34, 197, 94, 0.22); border: 1px solid rgba(34, 197, 94, 0.45); color: #fff;"
              : "align-self: flex-start; background: #16202a; border: 1px solid rgba(255,255,255,0.08); color: #e2e8f0;"
          }">
            <div>${escapeGuardHtml(m.text || "")}</div>
            <div style="font-size: 9px; color: #94a3b8; margin-top: 3px;">${escapeGuardHtml(m.sender || "admin")} • ${escapeGuardHtml(timeStr)}</div>
          </div>
        `;
      });

      msgBox.innerHTML = html || `<div style="color: #64748b; text-align: center; margin: auto;">Belum ada pesan. Kirim pesan untuk memulai bantuan.</div>`;
      if (badge) {
        if (unreadFromAdmin > 0 && panel.style.display !== "flex") {
          badge.textContent = unreadFromAdmin;
          badge.style.display = "inline-block";
        } else {
          badge.style.display = "none";
        }
      }
    } catch (e) {}
  }

  pollStaffChatMessages();
  clearInterval(universalChatPollInterval);
  universalChatPollInterval = setInterval(pollStaffChatMessages, 5000);
}

// --- HEARTBEAT PRESENCE OTOMATIS MODUL STAF ---
function startStaffPresenceHeartbeat() {
  const sendHeartbeat = async () => {
    if (document.hidden) return;
    const staffName = getActiveStaffIdentity();
    if (!staffName) return;
    const safeKey = staffName.replace(/[^a-zA-Z0-9_-]/g, "_");
    const modulName = getCurrentAppModule();
    const deviceType = detectStaffDeviceType();
    const now = Date.now();
    try {
      await fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/presence/${encodeURIComponent(safeKey)}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: staffName,
          modul: modulName,
          device: deviceType,
          status: "ONLINE",
          lastSeen: now,
          timestamp: now
        })
      });
    } catch (e) {}
  };

  sendHeartbeat();
  setInterval(sendHeartbeat, 10000);
}

// --- INISIALISASI SAAT HALAMAN DIMUAT ---
document.addEventListener("DOMContentLoaded", () => {
  cekStatusCloud();
  initUniversalStaffChatWidget();
  startStaffPresenceHeartbeat();
  setInterval(() => {
    if (!document.hidden) cekStatusCloud();
  }, 6000);
});
