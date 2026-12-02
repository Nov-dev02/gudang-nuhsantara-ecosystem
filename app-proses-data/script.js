// =========================================================================
// 🌐 KONFIGURASI DINAMIS LINK GAS (SINKRONISASI CLOUD FIREBASE + LOCAL)
// =========================================================================
const DEFAULT_GAS_URL = "https://script.google.com/macros/s/AKfycbzgfgJTg5maF0gLBcmFhLwqQS9dAzqXmFthEcp_GW3WtrOKuOfqP_INVLxlm0-68Yv8fA/exec";
const FIREBASE_CONFIG_URL = "https://gudang-nuhsantara-auth-default-rtdb.asia-southeast1.firebasedatabase.app/gudang_nuhsantara/config/gas_url.json";

function getGasUrl() {
  const saved = localStorage.getItem('GUDANG_GAS_URL');
  return (saved && saved.trim() !== "") ? saved.trim() : DEFAULT_GAS_URL;
}

Object.defineProperty(window, 'WEB_APP_URL', {
  get: function() { return getGasUrl(); },
  configurable: true
});

// Otomatis sinkronisasi link GAS terbaru dari Firebase saat aplikasi dibuka
async function syncGasUrlFromCloud() {
  try {
    const res = await fetch(`${FIREBASE_CONFIG_URL}?t=${Date.now()}`);
    const cloudUrl = await res.json();
    if (cloudUrl && typeof cloudUrl === 'string' && cloudUrl.startsWith('https://script.google.com/')) {
      if (localStorage.getItem('GUDANG_GAS_URL') !== cloudUrl.trim()) {
        localStorage.setItem('GUDANG_GAS_URL', cloudUrl.trim());
        console.log("✅ Link GAS berhasil disinkronkan dari Cloud:", cloudUrl);
      }
    }
  } catch (e) {
    console.warn("Gagal sinkronisasi link GAS dari cloud, menggunakan cache lokal.", e);
  }
}
document.addEventListener('DOMContentLoaded', syncGasUrlFromCloud);

let currentDownloadUrl = "";
const SCRIPT_URL_REKAPAN = "https://script.google.com/macros/s/AKfycbzLud58sY-o4azbshEww7-JSXCLoZ2sbmALaS2z6aRhmT-Q_vvXCzlDn4NqzBCedZpS/exec";
// ==========================================
// 🎨 SCRIPT PENGATUR TEMA DARK / LIGHT / STITCH
// ==========================================
const THEME_ORDER = ['dark', 'light', 'stitch'];

function setTheme(theme) {
  const validTheme = THEME_ORDER.includes(theme) ? theme : 'dark';
  document.documentElement.setAttribute('data-theme', validTheme);
  localStorage.setItem('gudang_theme', validTheme);
  updateThemeButtonUI(validTheme);
}

function cycleTheme() {
  const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
  const currentIndex = THEME_ORDER.indexOf(currentTheme);
  const nextTheme = THEME_ORDER[(currentIndex + 1) % THEME_ORDER.length];
  setTheme(nextTheme);
}

function toggleDarkLightMode() {
  cycleTheme();
}

function updateThemeButtonUI(theme) {
  const thumbEl = document.getElementById('themeSwitchThumb');
  const labelEl = document.getElementById('themeNameLabel');

  if (theme === 'light') {
    if (labelEl) labelEl.textContent = 'Light';
    if (thumbEl) {
      thumbEl.style.transform = 'translateX(22px)';
      thumbEl.style.background = '#f59e0b';
      thumbEl.innerHTML = '<i class="fa-solid fa-sun" style="font-size: 11px; color: #070b14;"></i>';
    }
  } else if (theme === 'stitch') {
    if (labelEl) labelEl.textContent = 'Stitch';
    if (thumbEl) {
      thumbEl.style.transform = 'translateX(44px)';
      thumbEl.style.background = '#fb7185';
      thumbEl.innerHTML = '<i class="fa-solid fa-paw" style="font-size: 11px; color: #ffffff;"></i>';
    }
  } else {
    if (labelEl) labelEl.textContent = 'Dark';
    if (thumbEl) {
      thumbEl.style.transform = 'translateX(0px)';
      thumbEl.style.background = '#38bdf8';
      thumbEl.innerHTML = '<i class="fa-solid fa-moon" style="font-size: 11px; color: #070b14;"></i>';
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const savedTheme = localStorage.getItem('gudang_theme') || 'dark';
  setTheme(savedTheme);
});

// ==========================================
// 🖱️ DRAG & DROP MASKOT STITCH (SAVE POSISI)
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
  const mascot = document.getElementById('stitchMascotFloat');
  if (!mascot || mascot.dataset.dragBound === '1') return;
  mascot.dataset.dragBound = '1';

  const STORAGE_POS_KEY = 'gudang_stitch_pos';
  let isPointerDown = false;
  let hasMoved = false;
  let startX = 0;
  let startY = 0;
  let originLeft = 0;
  let originTop = 0;

  function clampPosition(left, top) {
    const rect = mascot.getBoundingClientRect();
    const width = rect.width || 86;
    const height = rect.height || 86;
    const margin = 8;

    const maxLeft = Math.max(margin, window.innerWidth - width - margin);
    const maxTop = Math.max(margin, window.innerHeight - height - margin);

    return {
      left: Math.min(Math.max(margin, left), maxLeft),
      top: Math.min(Math.max(margin, top), maxTop)
    };
  }

  function applySavedPosition() {
    try {
      const raw = localStorage.getItem(STORAGE_POS_KEY);
      if (!raw) return;
      const pos = JSON.parse(raw);
      if (typeof pos.left === 'number' && typeof pos.top === 'number') {
        const clamped = clampPosition(pos.left, pos.top);
        mascot.style.left = `${clamped.left}px`;
        mascot.style.top = `${clamped.top}px`;
        mascot.style.right = 'auto';
        mascot.style.bottom = 'auto';
      }
    } catch (e) {}
  }

  applySavedPosition();

  mascot.addEventListener('pointerdown', (e) => {
    if (document.documentElement.getAttribute('data-theme') !== 'stitch') return;
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;

    isPointerDown = true;
    hasMoved = false;
    startX = e.clientX;
    startY = e.clientY;

    const rect = mascot.getBoundingClientRect();
    originLeft = rect.left;
    originTop = rect.top;

    mascot.style.left = `${originLeft}px`;
    mascot.style.top = `${originTop}px`;
    mascot.style.right = 'auto';
    mascot.style.bottom = 'auto';

    mascot.classList.add('is-dragging');
    try { mascot.setPointerCapture(e.pointerId); } catch (err) {}
  });

  mascot.addEventListener('pointermove', (e) => {
    if (!isPointerDown) return;

    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    if (Math.hypot(dx, dy) > 6) {
      hasMoved = true;
    }

    if (hasMoved) {
      const clamped = clampPosition(originLeft + dx, originTop + dy);
      mascot.style.left = `${clamped.left}px`;
      mascot.style.top = `${clamped.top}px`;
    }
  });

  function finishDrag(e) {
    if (!isPointerDown) return;
    isPointerDown = false;
    mascot.classList.remove('is-dragging');

    try {
      if (e && e.pointerId !== undefined && mascot.hasPointerCapture(e.pointerId)) {
        mascot.releasePointerCapture(e.pointerId);
      }
    } catch (err) {}

    if (hasMoved) {
      const rect = mascot.getBoundingClientRect();
      const clamped = clampPosition(rect.left, rect.top);
      mascot.style.left = `${clamped.left}px`;
      mascot.style.top = `${clamped.top}px`;
      localStorage.setItem(STORAGE_POS_KEY, JSON.stringify(clamped));
    } else {
      if (typeof showNxToast === 'function') {
        showNxToast("Ohana means family! 💙 Experiment 626 siap bantu gudang!", "🐾");
      } else if (typeof showCustomToastNotification === 'function') {
        showCustomToastNotification("Ohana means family! 💙 Experiment 626 siap bantu gudang!", "#38bdf8");
      }
    }
  }

  mascot.addEventListener('pointerup', finishDrag);
  mascot.addEventListener('pointercancel', finishDrag);

  window.addEventListener('resize', () => {
    if (!mascot.style.left || !mascot.style.top) return;
    const currentLeft = parseFloat(mascot.style.left);
    const currentTop = parseFloat(mascot.style.top);
    if (!Number.isNaN(currentLeft) && !Number.isNaN(currentTop)) {
      const clamped = clampPosition(currentLeft, currentTop);
      mascot.style.left = `${clamped.left}px`;
      mascot.style.top = `${clamped.top}px`;
    }
  });
});


// ==========================================
// 🛡️ DATABASE & VERIFIKASI OPERATOR SHIFT
// ==========================================
const operatorsProfile = {
  "IRGI": {
    id: "GDN-001",
    name: "IRGI",
    photo: "https://raw.githubusercontent.com/Nov-dev02/Gudang-Web-App/main/img/IRGI.jpg"
  },
  "DWI": {
    id: "GDN-003",
    name: "DWI",
    photo: ""
  },
  "ERIKA": {
    id: "GDN-004",
    name: "ERIKA",
    photo: ""
  }
};

function setOperatorProfile(namaOperator) {
  const elName = document.getElementById('operatorName');
  const elId = document.getElementById('operatorId');
  const elAvatarBox = document.getElementById('operatorAvatarBox');
  const settingBtn = document.getElementById('settingBtn');

  if (!namaOperator) {
    if (elName) elName.innerText = "---";
    if (elId) elId.innerText = "ID: ---";
    if (elAvatarBox) {
      elAvatarBox.innerHTML = '<i class="fa-solid fa-lock"></i>';
      elAvatarBox.style.background = 'rgba(239, 68, 68, 0.2)';
      elAvatarBox.style.color = '#ef4444';
    }

    if (settingBtn) {
      settingBtn.disabled = true;
      settingBtn.style.opacity = '0.5';
      settingBtn.style.cursor = 'not-allowed';
    }
    return;
  }

  if (settingBtn) {
    settingBtn.disabled = false;
    settingBtn.style.opacity = '1';
    settingBtn.style.cursor = 'pointer';
  }

  const cleanName = namaOperator.toUpperCase();
  const profile = operatorsProfile[cleanName] || { id: "GDN-999", name: namaOperator, photo: "" };

  if (elName) elName.innerText = profile.name;
  if (elId) elId.innerText = `ID: ${profile.id}`;

  if (elAvatarBox) {
    elAvatarBox.style.color = '';
    if (profile.photo && profile.photo.trim() !== "") {
      elAvatarBox.innerHTML = `<img src="${profile.photo}" alt="${profile.name}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 3px;">`;
      elAvatarBox.style.background = 'transparent';
    } else {
      const initials = profile.name.slice(0, 2).toUpperCase();
      elAvatarBox.innerHTML = initials;
      elAvatarBox.style.background = 'rgba(56, 189, 248, 0.3)';
    }
  }
}

function verifyOperatorLogin() {
  const inputEl = document.getElementById('inputOperatorKey');
  if (!inputEl) return;

  const inputVal = inputEl.value.trim().toUpperCase();
  const errorMsg = document.getElementById('loginErrorMsg');
  const alertBox = document.getElementById('loginAlertBox');
  const modal = document.getElementById('loginModal');

  const activeShiftOperator = (typeof window.getActiveOperator === 'function' ? window.getActiveOperator() : "DWI") || "DWI";
  const activeProfile = operatorsProfile[activeShiftOperator];

  const isInputValid = (inputVal === activeShiftOperator) || (activeProfile && inputVal === activeProfile.id);

  if (isInputValid) {
    const sessionData = {
      name: activeShiftOperator,
      loginTime: new Date().getTime()
    };
    localStorage.setItem('gudang_active_operator', JSON.stringify(sessionData));

    if (errorMsg) errorMsg.style.display = 'none';
    if (alertBox) {
      alertBox.innerHTML = `<i class="fa-solid fa-circle-check"></i> <span id="alertSuccessText">Verifikasi Berhasil! Selamat Bertugas, ${activeShiftOperator}!</span>`;
      alertBox.style.top = '0px';
    }
    setOperatorProfile(activeShiftOperator);

    setTimeout(() => {
      if (modal) {
        modal.style.opacity = '0';
        setTimeout(() => {
          modal.style.display = 'none';

          const welcomeAudio = new Audio(`https://raw.githubusercontent.com/Nov-dev02/Gudang-Web-App/main/audio/${activeShiftOperator}.mp3?v=99`);
          welcomeAudio.volume = 0.9;
          welcomeAudio.play().catch(err => console.log("Audio play blocked/error:", err));
        }, 300);
      }
    }, 1000);
  } else {
    if (errorMsg) {
      errorMsg.innerHTML = `<i class="fa-solid fa-circle-xmark" style="margin-right: 4px;"></i> Access Denied! Harap masukkan operator yang valid`;
      errorMsg.style.display = 'block';
    }
  }
}

function updateRowCounter() {
  const textarea = document.getElementById('shopeeData');
  const rowCounter = document.getElementById('rowCounter');
  if (!textarea || !rowCounter) return;

  const text = textarea.value;
  const lines = text.split('\n').filter(line => line.trim() !== '');
  const totalLines = lines.length;

  if (totalLines === 0) {
    rowCounter.innerHTML = `<i class="fa-solid fa-chart-bar" style="margin-right: 5px; color: #38bdf8;"></i> 0 baris data`;
    return;
  }

  let shopeeCount = 0;
  let tiktokCount = 0;

  lines.forEach(rawLine => {
    const line = rawLine.trim();
    const upperLine = line.toUpperCase();

    const shopeePattern = /^\d{6}[A-Z0-9]{8}$/i;
    const isTiktok = upperLine.startsWith('JY') ||
                     upperLine.startsWith('TG') ||
                     upperLine.startsWith('GTL') ||
                     upperLine.includes('TIKTOK');

    if (shopeePattern.test(line)) {
      shopeeCount++;
    } else if (isTiktok) {
      tiktokCount++;
    }
  });

  if (shopeeCount > 0 || tiktokCount > 0) {
    rowCounter.innerHTML = `<i class="fa-solid fa-chart-bar" style="margin-right: 5px; color: #38bdf8;"></i> ${totalLines.toLocaleString()} baris <span style="font-size: 10px; opacity: 0.85; margin-left: 4px; font-weight: normal;">(Shopee: ${shopeeCount} | TikTok: ${tiktokCount})</span>`;
  } else {
    rowCounter.innerHTML = `<i class="fa-solid fa-chart-bar" style="margin-right: 5px; color: #38bdf8;"></i> ${totalLines.toLocaleString()} baris data`;
  }
}

function initAppListeners() {
  const textarea = document.getElementById('shopeeData');
  if (textarea) {
    textarea.addEventListener('input', updateRowCounter);
    textarea.addEventListener('keyup', updateRowCounter);
    textarea.addEventListener('paste', () => {
      setTimeout(updateRowCounter, 100);
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAppListeners);
} else {
  initAppListeners();
}

async function processData() {
  const textarea = document.getElementById('shopeeData');
  const rowCounter = document.getElementById('rowCounter');

  if (!textarea) return;
  const shopeeData = textarea.value.trim();

  const btn = document.getElementById('submitBtn');
  const btnSpinner = document.getElementById('btnSpinner');
  const btnText = document.getElementById('btnText');
  const logDiv = document.getElementById('log');
  const logTextSpan = document.getElementById('logText');

  if (!shopeeData) {
    if (typeof showNxCustomAlert === 'function') {
      showNxCustomAlert("Silakan paste data Shopee & TikTok terlebih dahulu ya!", false);
    } else {
      showCustomAlert("Silakan paste data Shopee & TikTok terlebih dahulu ya!", "");
    }
    return;
  }

  if (btn) btn.disabled = true;
  if (btnSpinner) btnSpinner.style.setProperty('display', 'inline-block', 'important');
  if (btnText) btnText.style.setProperty('display', 'none', 'important');

  if (logDiv) logDiv.style.display = 'block';
  if (logTextSpan) logTextSpan.innerHTML = '[' + new Date().toLocaleTimeString() + '] <i class="fa-solid fa-network-wired" style="color: #22c55e; margin-right: 6px;"></i>Menghubungkan ke Cloud Database Google Drive...';
  if (logDiv) logDiv.scrollTop = logDiv.scrollHeight;

  await new Promise(resolve => setTimeout(resolve, 600));

  if (logTextSpan) logTextSpan.innerHTML += '<br>[' + new Date().toLocaleTimeString() + '] <i class="fa-solid fa-magnifying-glass" style="color: #22c55e; margin-right: 6px;"></i>Memvalidasi format data Shopee & TikTok Shop...';
  if (logDiv) logDiv.scrollTop = logDiv.scrollHeight;

  try {
    await new Promise(resolve => setTimeout(resolve, 700));
    if (logTextSpan) logTextSpan.innerHTML += '<br>[' + new Date().toLocaleTimeString() + '] <i class="fa-solid fa-bolt" style="color: #22c55e; margin-right: 6px;"></i>Mengirim payload ke database... (Mohon tunggu sebentar)';
    if (logDiv) logDiv.scrollTop = logDiv.scrollHeight;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 120000);

    const response = await fetch(WEB_APP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ shopeeData: shopeeData }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Server merespons dengan status error HTTP: ${response.status}`);
    }

    const result = await response.text();
    const res = JSON.parse(result);

    if (res.status === 'success') {
      await new Promise(resolve => setTimeout(resolve, 400));
      if (logTextSpan) logTextSpan.innerHTML += '<br>[' + new Date().toLocaleTimeString() + '] <i class="fa-solid fa-circle-check" style="color: #22c55e; margin-right: 6px;"></i>Menerima respon sukses dari server pusat.';
      if (logDiv) logDiv.scrollTop = logDiv.scrollHeight;

      const now = new Date();
      const formattedSyncTime = `${now.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })} - ${now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })} WIB`;

      localStorage.setItem('gudang_last_sync', formattedSyncTime);
      updateLastSyncDisplay(formattedSyncTime);

      const messageLines = res.message ? res.message.split('\n') : [];
      for (let i = 0; i < messageLines.length; i++) {
        if (messageLines[i].trim() !== '') {
          await new Promise(resolve => setTimeout(resolve, 200));
          if (logTextSpan) logTextSpan.innerHTML += '<br>[' + new Date().toLocaleTimeString() + '] <i class="fa-solid fa-angle-right" style="color: #22c55e; margin-right: 6px;"></i>' + messageLines[i];
          if (logDiv) logDiv.scrollTop = logDiv.scrollHeight;
        }
      }

      textarea.value = '';
      if (rowCounter) rowCounter.innerHTML = `<i class="fa-solid fa-chart-bar" style="margin-right: 5px; color: #38bdf8;"></i> 0 baris data`;

      playSuccessSound();
      addCumulativeTotal(messageLines.length);

      currentDownloadUrl = res.downloadUrl || res.fileUrl || res.spreadsheetUrl || "";
      window.globalServerResponse = res;

      setTimeout(() => {
        const modalKonfirmasi = document.getElementById('modalKonfirmasi');
        if (modalKonfirmasi) {
          modalKonfirmasi.style.display = 'flex';
        } else {
          showCustomAlert(res.message || "Transaksi selesai.", currentDownloadUrl);
        }
      }, 1200);
    } else {
      if (logTextSpan) logTextSpan.innerHTML += '<br>[' + new Date().toLocaleTimeString() + '] <i class="fa-solid fa-triangle-exclamation" style="color: #ef4444; margin-right: 6px;"></i>Error: ' + res.message;
      if (logDiv) logDiv.scrollTop = logDiv.scrollHeight;
      setTimeout(() => { showCustomAlert('Terjadi Kesalahan: ' + res.message, ''); }, 800);
    }
  } catch (error) {
    let errorMessage = error.message;
    if (error.name === 'AbortError') {
      errorMessage = "Batas waktu tunggu habis (> 2 menit). Proses server terlalu lama atau koneksi terputus.";
    }
    if (logTextSpan) logTextSpan.innerHTML += '<br>[' + new Date().toLocaleTimeString() + '] <i class="fa-solid fa-circle-xmark" style="color: #ef4444; margin-right: 6px;"></i>System Error: ' + errorMessage;
    if (logDiv) logDiv.scrollTop = logDiv.scrollHeight;
    setTimeout(() => { showCustomAlert('Terjadi Kesalahan: ' + errorMessage, ''); }, 800);
  }

  if (btn) btn.disabled = false;
  if (btnSpinner) btnSpinner.style.setProperty('display', 'none', 'important');
  if (btnText) {
    btnText.style.setProperty('display', 'inline-flex', 'important');
    btnText.innerHTML = '<i class="fa-solid fa-bolt-lightning"></i> EXECUTE';
  }
}

function showCustomAlert(message, downloadUrl) {
  currentDownloadUrl = downloadUrl || "";
  const msgEl = document.getElementById('customAlertMessage');
  if (msgEl) msgEl.innerText = message;
  const downloadBtn = document.getElementById('downloadBtn');
  const progressBar = document.getElementById('downloadProgressBar');
  const downloadBtnText = document.getElementById('downloadBtnText');

  if (progressBar) progressBar.style.width = '0%';
  if (downloadBtnText) downloadBtnText.innerHTML = '<i class="fa-solid fa-download" style="margin-right: 6px;"></i> Download Laporan Excel';
  if (downloadBtn) downloadBtn.disabled = false;

  if (downloadBtn) {
    downloadBtn.style.display = (downloadUrl && downloadUrl.trim() !== "") ? 'flex' : 'none';
  }

  const modal = document.getElementById('customAlertModal');
  if (modal) modal.style.display = 'flex';
}

async function downloadExcelWithProgress(serverResponse) {
  if (serverResponse) {
    window.globalServerResponse = serverResponse;
  }

  const targetUrl = currentDownloadUrl || (window.globalServerResponse && window.globalServerResponse.downloadUrl) || "";
  if (!targetUrl) {
    if (typeof showNxCustomAlert === 'function') {
      showNxCustomAlert("URL download belum tersedia dari server.", false);
    }
    closeCustomAlert();
    return;
  }

  const downloadBtn = document.getElementById('downloadBtn');
  const closeModalBtn = document.getElementById('closeModalBtn');
  const progressBar = document.getElementById('downloadProgressBar');
  const downloadBtnText = document.getElementById('downloadBtnText');

  if (downloadBtn) downloadBtn.disabled = true;
  if (closeModalBtn) {
    closeModalBtn.style.opacity = '0.5';
    closeModalBtn.style.pointerEvents = 'none';
  }

  let progress = 10;
  if (progressBar) progressBar.style.width = progress + '%';
  if (downloadBtnText) downloadBtnText.innerHTML = `<i class="fa-solid fa-spinner fa-spin" style="margin-right: 6px;"></i> Menyiapkan Unduhan... (${progress}%)`;

  try {
    progress = 40;
    if (progressBar) progressBar.style.width = progress + '%';
    if (downloadBtnText) downloadBtnText.innerHTML = `<i class="fa-solid fa-spinner fa-spin" style="margin-right: 6px;"></i> Mengambil Berkas... (${progress}%)`;

    const response = await fetch(targetUrl);
    const blobData = await response.blob();

    progress = 80;
    if (progressBar) progressBar.style.width = progress + '%';
    if (downloadBtnText) downloadBtnText.innerHTML = `<i class="fa-solid fa-spinner fa-spin" style="margin-right: 6px;"></i> Merakit Berkas... (${progress}%)`;

    const months = ["JANUARI", "FEBRUARI", "MARET", "APRIL", "MEI", "JUNI", "JULI", "AGUSTUS", "SEPTEMBER", "OKTOBER", "NOVEMBER", "DESEMBER"];
    const now = new Date();
    const day = ("0" + now.getDate()).slice(-2);
    const dynamicFileName = "TRANSAKSI GUDANG " + day + " " + months[now.getMonth()] + " " + now.getFullYear() + ".xlsx";

    const blobUrl = window.URL.createObjectURL(blobData);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = dynamicFileName;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    progress = 100;
    if (progressBar) progressBar.style.width = progress + '%';
    if (downloadBtnText) downloadBtnText.innerHTML = `<i class="fa-solid fa-circle-check" style="margin-right: 6px; color: #22c55e;"></i> Berhasil Diunduh!`;

    setTimeout(() => {
      document.body.removeChild(a);
      window.URL.revokeObjectURL(blobUrl);
      if (closeModalBtn) {
        closeModalBtn.style.opacity = '1';
        closeModalBtn.style.pointerEvents = 'auto';
      }
      closeCustomAlert();
    }, 600);
  } catch (err) {
    console.error("Gagal mendownload file:", err);
    if (typeof showNxCustomAlert === 'function') {
      showNxCustomAlert("Terjadi kesalahan saat mengunduh file Excel.", false);
    }
    if (downloadBtn) downloadBtn.disabled = false;
    if (closeModalBtn) {
      closeModalBtn.style.opacity = '1';
      closeModalBtn.style.pointerEvents = 'auto';
    }
  }
}

function closeCustomAlert() {
  const modal = document.getElementById('customAlertModal');
  if (modal) modal.style.display = 'none';
}

const fadeTexts = [
  "📦 SISTEM MANAJEMEN GUDANG ONLINE",
  "📑 Scan Resi atau No Transaksi dengan Cepat & Akurat",
  "⚡ Fitur Auto-Expand Baris & Konversi TikTok Aktif",
  "⚡ Pemrosesan & Sinkronisasi Transaksi Super Cepat",
  "🔥 Operasional Gudang Siap Berjalan Maksimal!",
  "💻 Database Cloud Teroptimasi & Aman",
];

let fadeIndex = 0;
let rotatorInterval = null;
function initTextFadeRotator() {
  const textEl = document.getElementById('rotating-text');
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
  const lastSyncEl = document.getElementById('last-sync-text');
  if (lastSyncEl) {
    if (timeString) {
      lastSyncEl.innerText = timeString;
      lastSyncEl.style.color = "#38bdf8";
    } else {
      lastSyncEl.innerText = "Belum ada";
      lastSyncEl.style.color = "#e2e8f0";
    }
  }
}

function initLastSync() {
  const savedLastSync = localStorage.getItem('gudang_last_sync');
  if (savedLastSync) updateLastSyncDisplay(savedLastSync);
}

document.addEventListener('DOMContentLoaded', initLastSync);

function openDeveloperModal() {
  const modal = document.getElementById('developerModal');
  if (modal) modal.style.setProperty('display', 'flex', 'important');
}

function closeDeveloperModal() {
  const modal = document.getElementById('developerModal');
  if (modal) modal.style.setProperty('display', 'none', 'important');
}

function playSuccessSound() {
  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(523.25, audioCtx.currentTime);
    oscillator.frequency.setValueAtTime(783.99, audioCtx.currentTime + 0.1);
    gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.3);
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 0.3);
  } catch (e) {}
}

function getCumulativeTotal() {
  return parseInt(localStorage.getItem('gudang_total_alltime') || '0', 10);
}

function addCumulativeTotal(amount) {
  const newTotal = getCumulativeTotal() + amount;
  localStorage.setItem('gudang_total_alltime', newTotal);
  renderCumulativeCounter();
}

function renderCumulativeCounter() {
  const badge = document.getElementById('dailyCounterBadge');
  if (badge) {
    badge.innerHTML = `<i class="fa-solid fa-box-archive" style="margin-right: 5px; color: #38bdf8;"></i> Total: ${getCumulativeTotal().toLocaleString()} paket`;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  renderCumulativeCounter();

  const savedSession = localStorage.getItem('gudang_active_operator');
  const modal = document.getElementById('loginModal');

  if (savedSession) {
    try {
      let operatorName = "";
      let loginTime = 0;
      if (savedSession.startsWith('{')) {
        const session = JSON.parse(savedSession);
        operatorName = session.name ? session.name.toUpperCase() : "";
        loginTime = session.loginTime || 0;
      } else {
        operatorName = savedSession.toUpperCase();
        loginTime = new Date().getTime();
      }

      const currentTime = new Date().getTime();
      const oneWeekMilliseconds = 7 * 24 * 60 * 60 * 1000;

      if ((currentTime - loginTime) < oneWeekMilliseconds && operatorsProfile[operatorName]) {
        setOperatorProfile(operatorName);
        if (modal) modal.style.display = 'none';
      } else {
        localStorage.removeItem('gudang_active_operator');
        if (modal) modal.style.display = 'flex';
        setOperatorProfile();
      }
    } catch (e) {
      localStorage.removeItem('gudang_active_operator');
      if (modal) modal.style.display = 'flex';
      setOperatorProfile();
    }
  } else {
    if (modal) modal.style.display = 'flex';
    setOperatorProfile();
  }
});

function pilihYaPending() {
  const modalKonfirmasi = document.getElementById('modalKonfirmasi');
  const modalInputPending = document.getElementById('modalInputPending');
  if (modalKonfirmasi) modalKonfirmasi.style.display = 'none';
  if (modalInputPending) modalInputPending.style.display = 'flex';
  const inputEl = document.getElementById('inputNoTrx');
  if (inputEl) inputEl.focus();
}

function selesaiDanDownload() {
  const modalInput = document.getElementById('modalInputPending');
  if (modalInput) modalInput.style.display = 'none';

  const msg = (window.globalServerResponse && window.globalServerResponse.message)
    ? window.globalServerResponse.message
    : "Transaksi selesai dan laporan berhasil diproses!";

  const url = currentDownloadUrl || (window.globalServerResponse && (window.globalServerResponse.downloadUrl || window.globalServerResponse.fileUrl || window.globalServerResponse.spreadsheetUrl)) || "";

  showCustomAlert(msg, url);
}

async function kirimAksiPendingCancel(actionType) {
  const inputEl = document.getElementById('inputNoTrx');
  const noTransaksi = inputEl ? inputEl.value.trim() : '';

  if (!noTransaksi) {
    if (typeof showNxCustomAlert === 'function') {
      showNxCustomAlert("Harap masukkan atau scan Nomor Transaksi terlebih dahulu!", false);
    }
    return;
  }

  const btnId = actionType === 'pending' ? 'btnSetPending' : 'btnSetCancel';
  const btn = document.getElementById(btnId);
  const actionLabel = actionType === 'pending' ? 'Pending' : 'Cancel';

  const toast = document.getElementById('glassToast');
  const spinnerContainer = document.getElementById('toastIconContainer');
  const toastTitle = document.getElementById('toastTitle');
  const toastDesc = document.getElementById('toastDesc');

  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `Memproses<span class="bouncing-dots"><span>.</span><span>.</span><span>.</span></span>`;
  }

  if (spinnerContainer) {
    spinnerContainer.innerHTML = '<div class="gradient-spinner"></div>';
    spinnerContainer.className = 'toast-icon-wrapper';
  }
  if (toastTitle) toastTitle.textContent = `Memproses data (${actionLabel})...`;
  if (toastDesc) toastDesc.innerHTML = `Sabar ya gais, lagi proses ${actionLabel.toLowerCase()} data gudang<span class="bouncing-dots"><span>.</span><span>.</span><span>.</span></span>`;
  if (toast) toast.classList.add('show');

  try {
    const response = await fetch(WEB_APP_URL, {
      method: "POST",
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: actionType,
        noTransaksi: noTransaksi
      })
    });

    const text = await response.text();
    const res = JSON.parse(text);

    if (res.status === 'success') {
      window.globalServerResponse = res;
      const foundUrl = res.downloadUrl || res.fileUrl || res.spreadsheetUrl;
      if (foundUrl) {
        currentDownloadUrl = foundUrl;
      }

      const listLog = document.getElementById('listLogPending');
      if (listLog) {
        if (listLog.children.length === 1 && listLog.children[0].style.color === 'rgb(100, 116, 139)') {
          listLog.innerHTML = '';
        }
        const badgeColor = actionType === 'pending' ? '#f59e0b' : '#ef4444';
        listLog.innerHTML += `<li><b style="color:${badgeColor}">[${actionType.toUpperCase()}]</b> TRX: ${noTransaksi}</li>`;
      }

      if (inputEl) {
        inputEl.value = '';
        inputEl.focus();
      }

      if (spinnerContainer) {
        spinnerContainer.innerHTML = '<span class="checkmark">✓</span>';
        spinnerContainer.className = 'toast-icon-wrapper success';
      }
      if (toastTitle) toastTitle.textContent = 'Berhasil diproses!';
      if (toastDesc) toastDesc.textContent = res.message || `Status gudang berhasil di-${actionLabel.toLowerCase()}.`;

      if (btn) {
        btn.disabled = false;
        btn.innerHTML = `Set ${actionLabel}`;
      }

      setTimeout(() => {
        if (toast) toast.classList.remove('show');
        showCustomAlert(res.message || `Transaksi ${noTransaksi} berhasil diproses.`, foundUrl);
      }, 1500);
    } else {
      throw new Error(res.message || "Gagal memproses data.");
    }
  } catch (error) {
    if (typeof showNxCustomAlert === 'function') {
      showNxCustomAlert("Terjadi kesalahan: " + error.message, false);
    }
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `Set ${actionLabel}`;
    }
    if (toast) toast.classList.remove('show');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const inputTrx = document.getElementById('inputNoTrx');
  if (inputTrx) {
    inputTrx.addEventListener('keypress', function(e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        kirimAksiPendingCancel('pending');
      }
    });
  }

  const inputLogin = document.getElementById('inputOperatorKey');
  if (inputLogin) {
    inputLogin.addEventListener('keypress', function(e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        verifyOperatorLogin();
      }
    });
  }
});

// Putar audio Welcome hanya saat portal berhasil disubmit lewat tombol sudo / Enter
document.addEventListener('DOMContentLoaded', () => {
  const origSubmitKaliRootPortal = window.submitKaliRootPortal;
  if (typeof origSubmitKaliRootPortal === 'function') {
    window.submitKaliRootPortal = function() {
      const inputEl = document.getElementById('portalOperatorNameInput');
      const rawName = (inputEl && inputEl.value ? inputEl.value : '').trim();
      if (rawName) {
        const welcomeAudio = new Audio(`https://raw.githubusercontent.com/Nov-dev02/Gudang-Web-App/main/audio/Welcome.mp3?v=${new Date().getTime()}`);
        welcomeAudio.volume = 0.9;
        welcomeAudio.play().catch(err => console.log("Audio welcome error:", err));
      }
      return origSubmitKaliRootPortal.apply(this, arguments);
    };
  }
});

async function ambilDanPasteRekapan(btn) {
  const originalText = '<i class="fa-solid fa-rotate"></i> Sync';

  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-rotate fa-spin"></i> Loading...';
  }

  try {
    const response = await fetch(SCRIPT_URL_REKAPAN);
    const res = await response.json();

    if (res.error) {
      if (typeof showNxCustomAlert === 'function') showNxCustomAlert("Error: " + res.error, false);
      return;
    }

    if (!res.transactions || res.transactions.length === 0) {
      if (typeof showNxCustomAlert === 'function') showNxCustomAlert("Tidak ada No Transaksi yang ditemukan di Kolom H sheet 'ALL'!", false);
      return;
    }

    const teksGabungan = res.transactions.join('\n');
    const textarea = document.querySelector('textarea');
    if (textarea) {
      textarea.value = teksGabungan;
      textarea.dispatchEvent(new Event('input'));
    } else {
      if (typeof showNxCustomAlert === 'function') showNxCustomAlert("Kotak teks (textarea) tidak ditemukan!", false);
    }
  } catch (err) {
    if (typeof showNxCustomAlert === 'function') showNxCustomAlert("Gagal mengambil data rekapan: " + err, false);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = originalText;
    }
  }
}

async function refreshAplikasi() {
  const btnRefresh = document.getElementById('btn-refresh');
  const iconRefresh = document.getElementById('icon-refresh');
  const textRefresh = document.getElementById('text-refresh');

  if (textRefresh) textRefresh.innerText = "Memuat...";
  if (iconRefresh) iconRefresh.classList.add('glitch-spin');
  if (btnRefresh) btnRefresh.style.pointerEvents = "none";

  try {
    if (typeof loadDataGudang === 'function') {
      await loadDataGudang();
    } else {
      await new Promise(resolve => setTimeout(resolve, 1200));
      window.location.reload();
      return;
    }

    if (textRefresh) textRefresh.innerText = "Berhasil!";
    setTimeout(() => { if (textRefresh) textRefresh.innerText = "Refresh"; }, 1500);
  } catch (error) {
    console.error("Gagal memuat data:", error);
    if (textRefresh) textRefresh.innerText = "Gagal!";
    setTimeout(() => { if (textRefresh) textRefresh.innerText = "Refresh"; }, 2000);
  } finally {
    if (iconRefresh) iconRefresh.classList.remove('glitch-spin');
    if (btnRefresh) btnRefresh.style.pointerEvents = "auto";
  }
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(err => console.log(err));
  } else {
    if (document.exitFullscreen) document.exitFullscreen();
  }
}

function tutupAplikasi() {
  if (typeof showNxCustomAlert === 'function') {
    showNxCustomAlert("Tutup halaman lewat navigasi tab browser kamu ya, Bro!", false);
  }
}

function bukaModalGas() {
  const modal = document.getElementById('modal-gas-config');
  const input = document.getElementById('input-gas-url');
  if (modal && input) {
    input.value = getGasUrl();
    modal.style.display = 'flex';
  }
}

function tutupModalGas() {
  const modal = document.getElementById('modal-gas-config');
  if (modal) modal.style.display = 'none';
}

async function simpanGasUrl() {
  const input = document.getElementById('input-gas-url');
  if (input && input.value.trim() !== '') {
    const newUrl = input.value.trim();

    if (!newUrl.startsWith('https://script.google.com/macros/s/')) {
      showCustomToastNotification("Format URL GAS tidak valid! Harus berawalan https://script.google.com/macros/s/...", "#f43f5e");
      return;
    }

    localStorage.setItem('GUDANG_GAS_URL', newUrl);
    localStorage.setItem('GUDANG_REFRESH_BYPASS', 'true');
    tutupModalGas();
    showCustomToastNotification("Menyimpan ke Cloud & Memperbarui Semua Perangkat...", "#38bdf8");

    try {
      await fetch(FIREBASE_CONFIG_URL, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newUrl)
      });
    } catch (e) {
      console.error("Gagal push URL ke Firebase:", e);
    }

    setTimeout(() => {
      window.location.reload();
    }, 1500);
  } else {
    showCustomToastNotification("Harap masukkan URL GAS yang valid!", "#f43f5e");
  }
}

function showCustomToastNotification(message, borderColor) {
  let container = document.getElementById('global-toast-wrapper');
  if (!container) {
    container = document.createElement('div');
    container.id = 'global-toast-wrapper';
    container.style.cssText = `
      position: fixed; top: 25px; left: 0; width: 100%;
      display: flex; justify-content: center; align-items: center;
      z-index: 2147483647; pointer-events: none;
    `;
    document.body.appendChild(container);
  }

  container.innerHTML = '';

  const notif = document.createElement('div');
  notif.style.cssText = `
    background: rgba(15, 23, 42, 0.98); border: 2px solid ${borderColor};
    color: #f8fafc; padding: 12px 24px; border-radius: 12px;
    box-shadow: 0 10px 30px rgba(0,0,0,0.8); font-family: monospace;
    font-size: 13.5px; display: flex; align-items: center; gap: 12px;
    backdrop-filter: blur(8px); white-space: nowrap;
    animation: fadeInDown 0.3s ease; pointer-events: auto;
  `;

  notif.innerHTML = `
    <div class="modern-spinner"></div>
    <span><i class="fa-solid fa-circle-info" style="margin-right: 6px; color: ${borderColor};"></i>${message}</span>
  `;

  container.appendChild(notif);

  setTimeout(() => {
    if (notif) notif.remove();
  }, 3000);
}

document.addEventListener('DOMContentLoaded', () => {
  const isBypass = localStorage.getItem('GUDANG_REFRESH_BYPASS');
  if (isBypass === 'true') {
    localStorage.removeItem('GUDANG_REFRESH_BYPASS');

    const gate = document.getElementById('tap-to-enter-gate');
    const boot = document.getElementById('boot-screen');

    if (gate) gate.style.display = 'none';
    if (boot) boot.style.display = 'none';

    const mainContainer = document.querySelector('.container');
    if (mainContainer) mainContainer.classList.add('run-animation');
    if (typeof initTextFadeRotator === 'function') initTextFadeRotator();

    setTimeout(() => {
      if (typeof showNxToast === 'function') {
        showNxToast("Sistem Siap! Database GAS Berhasil Diperbarui.", "✅");
      }
    }, 400);
  }
});

function clearGasInput() {
  const input = document.getElementById('input-gas-url');
  if (input) {
    input.value = '';
    input.focus();
  }
}
