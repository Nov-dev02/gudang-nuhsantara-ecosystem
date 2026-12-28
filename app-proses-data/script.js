const GAS_URL = "https://script.google.com/macros/s/AKfycbwq2061G9-g-m48c9y75x9uS_V9dZ-4W-q1R-fV-m8X-g2P-k9L-o0M/exec";
const SIKLUS_STORAGE_KEY = "gudang_siklus_tgl26_v1";
let currentSiklusData = null;
let selectedPic = "";

// ==========================================
// 🔑 SISTEM LOGIN & KEAMANAN OPERATOR
// ==========================================
function toggleAuthModal(show) {
  const modal = document.getElementById("auth-modal");
  if (!modal) return;
  modal.style.display = show ? "flex" : "none";
  if (show) {
    const passInput = document.getElementById("auth-pass-input");
    if (passInput) passInput.value = "";
    const err = document.getElementById("auth-error-msg");
    if (err) err.textContent = "";
  }
}

function submitLogin() {
  const roleSelect = document.getElementById("auth-role-select");
  const passInput = document.getElementById("auth-pass-input");
  const errEl = document.getElementById("auth-error-msg");
  const role = roleSelect ? roleSelect.value : "OPERATOR";
  const pass = passInput ? passInput.value.trim() : "";

  if (!pass) {
    if (errEl) errEl.textContent = "Masukkan PIN / kata sandi terlebih dahulu.";
    return;
  }

  const isAdmin = role === "ADMIN" && (pass === "admin26" || pass === "NXADMIN");
  const isOp = role === "OPERATOR" && (pass === "1234" || pass === "2626" || pass === "NXOP");

  if (!isAdmin && !isOp) {
    if (errEl) errEl.textContent = "Kredensial tidak valid. Coba lagi.";
    return;
  }

  const session = { role: isAdmin ? "ADMIN" : "OPERATOR", loginAt: Date.now() };
  try { sessionStorage.setItem("nx_session", JSON.stringify(session)); } catch (e) {}
  toggleAuthModal(false);
  updateAuthUI();
  if (typeof showNxToast === "function") showNxToast(`Login berhasil sebagai ${session.role}`, "success");
}

function logoutSession() {
  try { sessionStorage.removeItem("nx_session"); } catch (e) {}
  updateAuthUI();
  if (typeof showNxToast === "function") showNxToast("Sesi operator telah keluar.", "info");
}

function getSession() {
  try {
    const raw = sessionStorage.getItem("nx_session");
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}

function updateAuthUI() {
  const session = getSession();
  const badge = document.getElementById("auth-status-badge");
  const btnLogin = document.getElementById("btn-open-login");
  const btnLogout = document.getElementById("btn-logout");

  if (session) {
    if (badge) {
      badge.textContent = `● ${session.role}`;
      badge.style.color = "#4ade80";
      badge.style.borderColor = "rgba(74, 222, 128, 0.35)";
      badge.style.background = "rgba(74, 222, 128, 0.12)";
    }
    if (btnLogin) btnLogin.style.display = "none";
    if (btnLogout) btnLogout.style.display = "inline-flex";
  } else {
    if (badge) {
      badge.textContent = "● GUEST";
      badge.style.color = "#94a3b8";
      badge.style.borderColor = "rgba(148, 163, 184, 0.25)";
      badge.style.background = "rgba(148, 163, 184, 0.08)";
    }
    if (btnLogin) btnLogin.style.display = "inline-flex";
    if (btnLogout) btnLogout.style.display = "none";
  }
}

// ==========================================
// 🗓️ LOGIKA SIKLUS TANGGAL 26 (GAS + CACHE)
// ==========================================
function getTodayDateKey(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function computeSiklusTgl26(refDate = new Date()) {
  const year = refDate.getFullYear();
  const month = refDate.getMonth();
  const day = refDate.getDate();

  let startDate, endDate, label;
  if (day >= 26) {
    startDate = new Date(year, month, 26);
    endDate = new Date(year, month + 1, 25);
  } else {
    startDate = new Date(year, month - 1, 26);
    endDate = new Date(year, month, 25);
  }

  const fmt = (d) => d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
  label = `${fmt(startDate)} – ${fmt(endDate)}`;

  const msPerDay = 86400000;
  const todayMid = new Date(year, month, day).getTime();
  const endMid = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate()).getTime();
  const sisaHari = Math.max(0, Math.round((endMid - todayMid) / msPerDay));

  return {
    periodeLabel: label,
    startKey: getTodayDateKey(startDate),
    endKey: getTodayDateKey(endDate),
    sisaHari,
    updatedAt: new Date().toISOString(),
    source: "local-calc"
  };
}

function loadCachedSiklus() {
  try {
    const raw = localStorage.getItem(SIKLUS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.periodeLabel) return parsed;
  } catch (e) {}
  return null;
}

function saveCachedSiklus(data) {
  try { localStorage.setItem(SIKLUS_STORAGE_KEY, JSON.stringify(data)); } catch (e) {}
}

function renderSiklusBadge(data) {
  currentSiklusData = data;
  const el = document.getElementById("siklus-badge-text");
  if (!el || !data) return;
  el.textContent = `Siklus 26: ${data.periodeLabel} (Sisa ${data.sisaHari} hr)`;
}

async function syncSiklusFromGAS(forceRefresh = false) {
  const cached = loadCachedSiklus();
  const localComputed = computeSiklusTgl26();
  renderSiklusBadge(cached || localComputed);

  if (!forceRefresh && cached && cached.endKey === localComputed.endKey) {
    return cached;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(`${GAS_URL}?action=siklus`, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const json = await res.json();
      if (json && json.periodeLabel) {
        const merged = { ...localComputed, ...json, source: "gas" };
        saveCachedSiklus(merged);
        renderSiklusBadge(merged);
        return merged;
      }
    }
  } catch (e) {}

  saveCachedSiklus(localComputed);
  renderSiklusBadge(localComputed);
  return localComputed;
}

function openSiklusModal() {
  const modal = document.getElementById("siklus-modal");
  if (!modal) return;
  const data = currentSiklusData || computeSiklusTgl26();
  const periodeEl = document.getElementById("siklus-modal-periode");
  const rangeEl = document.getElementById("siklus-modal-range");
  const sisaEl = document.getElementById("siklus-modal-sisa");
  const srcEl = document.getElementById("siklus-modal-source");

  if (periodeEl) periodeEl.textContent = data.periodeLabel;
  if (rangeEl) rangeEl.textContent = `${data.startKey} s/d ${data.endKey}`;
  if (sisaEl) sisaEl.textContent = `${data.sisaHari} hari`;
  if (srcEl) srcEl.textContent = data.source === "gas" ? "GAS Live Sync" : "Kalkulasi Lokal (26–25)";
  modal.style.display = "flex";
}

function closeSiklusModal() {
  const modal = document.getElementById("siklus-modal");
  if (modal) modal.style.display = "none";
}

async function refreshSiklusManual() {
  if (typeof showNxToast === "function") showNxToast("Menyinkronkan siklus tanggal 26...", "info");
  const data = await syncSiklusFromGAS(true);
  openSiklusModal();
  if (typeof showNxToast === "function") showNxToast(`Siklus aktif: ${data.periodeLabel}`, "success");
}

// ==========================================
// 📋 PASTE & PARSING DATA REKAPAN
// ==========================================
async function ambilDanPasteRekapan(btn) {
  const textarea = document.querySelector("textarea");
  if (!textarea) return;
  try {
    const text = await navigator.clipboard.readText();
    if (!text || !text.trim()) {
      if (typeof showNxToast === "function") showNxToast("Clipboard kosong.", "warning");
      return;
    }
    textarea.value = text.trim();
    textarea.dispatchEvent(new Event("input"));
    if (btn) {
      const orig = btn.innerHTML;
      btn.innerHTML = '<i class="fa-solid fa-check"></i> TERTEMPEL';
      setTimeout(() => { btn.innerHTML = orig; }, 1200);
    }
    if (typeof showNxToast === "function") showNxToast("Data rekapan berhasil ditempel.", "success");
  } catch (err) {
    if (typeof showNxToast === "function") showNxToast("Izin clipboard ditolak. Paste manual (Ctrl+V).", "warning");
  }
}

function parseRekapanRows(rawText) {
  const lines = String(rawText || "")
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  const rows = [];
  for (const line of lines) {
    if (/^(no|resi|order|sku|channel|status)/i.test(line) && line.includes("\t")) continue;
    const cols = line.includes("\t") ? line.split("\t") : line.split(/\s{2,}|\s*\|\s*/);
    const cleanCols = cols.map(c => c.trim()).filter(Boolean);
    if (cleanCols.length === 0) continue;

    const joined = cleanCols.join(" ");
    const channelMatch = joined.match(/\b(SPX|SHOPEE|TTS|TIKTOK|LAZADA|TOKOPEDIA)\b/i);
    let channel = "LAINNYA";
    if (channelMatch) {
      const ch = channelMatch[1].toUpperCase();
      channel = (ch === "SHOPEE") ? "SPX" : (ch === "TIKTOK") ? "TTS" : ch;
    }

    const isPending = /pending|menunggu|hold|antre/i.test(joined);
    const isCancel = /cancel|batal|void|gagal|retur/i.test(joined);
    const status = isCancel ? "CANCEL" : (isPending ? "PENDING" : "OK");

    const skuMatch = joined.match(/\b([A-Z]{2,5}[-_][A-Z0-9-]+)\b/i);
    const sku = skuMatch ? skuMatch[1].toUpperCase() : (cleanCols[1] || cleanCols[0]).slice(0, 24);

    rows.push({ raw: line, channel, status, sku });
  }
  return rows;
}

function selectPic(picName, el) {
  selectedPic = picName;
  document.querySelectorAll(".pic-chip").forEach(chip => chip.classList.remove("active"));
  if (el) el.classList.add("active");
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ==========================================
// 🚀 EKSEKUSI & KIRIM KE GAS
// ==========================================
async function prosesKirimRekapan() {
  const textarea = document.getElementById("shopeeData");
  const rawText = textarea ? textarea.value.trim() : "";
  if (!rawText) {
    if (typeof showNxCustomAlert === "function") {
      showNxCustomAlert("Data Kosong", "Silakan tempel data rekapan terlebih dahulu.");
    }
    return;
  }

  const rows = parseRekapanRows(rawText);
  if (rows.length === 0) {
    if (typeof showNxToast === "function") showNxToast("Tidak ada baris valid yang terdeteksi.", "warning");
    return;
  }

  const session = getSession();
  const pic = selectedPic || (session ? session.role : "OPERATOR");
  const siklus = currentSiklusData || computeSiklusTgl26();

  let spxCount = 0, ttsCount = 0, pendingCount = 0, cancelCount = 0;
  const skuMap = {};

  rows.forEach(r => {
    if (r.channel === "SPX") spxCount++;
    if (r.channel === "TTS") ttsCount++;
    if (r.status === "PENDING") pendingCount++;
    if (r.status === "CANCEL") cancelCount++;
    skuMap[r.sku] = (skuMap[r.sku] || 0) + 1;
  });

  const fastMoving = Object.entries(skuMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([sku, count]) => ({ sku, count, pic }));

  const payload = {
    action: "rekapan",
    pic,
    siklusPeriode: siklus.periodeLabel,
    totalRows: rows.length,
    spxCount,
    ttsCount,
    pendingCount,
    cancelCount,
    rows,
    timestamp: new Date().toISOString()
  };

  const btn = document.getElementById("btn-kirim-rekapan");
  const origHtml = btn ? btn.innerHTML : "";
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> MENGIRIM...';
  }

  let gasStatus = "LOCAL_SAVED";
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(GAS_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    clearTimeout(timer);
    gasStatus = res ? "SENT_TO_GAS" : "LOCAL_SAVED";
  } catch (e) {
    gasStatus = "OFFLINE_QUEUED";
  }

  recordAnalyticsData(
    rows.length,
    { fastMoving },
    { spx: spxCount, tts: ttsCount, pending: pendingCount, cancel: cancelCount }
  );

  if (btn) {
    btn.disabled = false;
    btn.innerHTML = origHtml;
  }

  openSuccessModal({
    total: rows.length,
    pic,
    spx: spxCount,
    tts: ttsCount,
    pending: pendingCount,
    cancel: cancelCount,
    siklus: siklus.periodeLabel,
    status: gasStatus
  });
}

function openSuccessModal(summary) {
  const modal = document.getElementById("success-modal");
  if (!modal) return;
  const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setText("sum-total", summary.total);
  setText("sum-pic", summary.pic);
  setText("sum-spx", summary.spx);
  setText("sum-tts", summary.tts);
  setText("sum-issue", `${summary.pending} / ${summary.cancel}`);
  setText("sum-siklus", summary.siklus);
  setText("sum-status", summary.status);
  modal.style.display = "flex";
}

function closeSuccessModal() {
  const modal = document.getElementById("success-modal");
  if (modal) modal.style.display = "none";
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
      const prev = store.skus[key] || { count: 0, pic: item.pic || "-" };
      store.skus[key] = {
        count: prev.count + Number(item.count || 0),
        pic: item.pic || prev.pic || "-"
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
    const fast = sortedSkus.slice(0, 5);
    fastListEl.innerHTML = fast.length
      ? fast.map(([sku, info], idx) => `<li><span style="color:#94a3b8;">#${idx + 1}</span> <span class="termux-sku-tag-fast">${escapeHtml(sku)}</span> — <b>${Number(info.count || 0)}x</b> <span style="color:#64748b;">(${escapeHtml(info.pic || "-")})</span></li>`).join("")
      : '<li style="color:#64748b;">Belum ada data eksekusi</li>';
  }

  if (slowListEl) {
    const slow = [...sortedSkus].reverse().slice(0, 5);
    slowListEl.innerHTML = slow.length
      ? slow.map(([sku, info], idx) => `<li><span style="color:#94a3b8;">#${idx + 1}</span> <span class="termux-sku-tag-slow">${escapeHtml(sku)}</span> — <b>${Number(info.count || 0)}x</b> <span style="color:#64748b;">(${escapeHtml(info.pic || "-")})</span></li>`).join("")
      : '<li style="color:#64748b;">Belum ada data eksekusi</li>';
  }
}

window.loadAnalyticsDashboard = renderAnalyticsDashboard;

document.addEventListener("DOMContentLoaded", () => {
  updateAuthUI();
  syncSiklusFromGAS(false);
  renderAnalyticsDashboard();
});
