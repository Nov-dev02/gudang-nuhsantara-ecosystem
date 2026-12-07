let WEB_APP_URL = "https://script.google.com/macros/s/AKfycbwMxaPzNaYATNn-zMyx36NvjYQ1iwjwKYbmpezRMxE_OYWUd-JveOUbFGVMApS1ZZDdvw/exec";
const FIREBASE_RTDB_URL = "https://gudang-nuhsantara-auth-default-rtdb.asia-southeast1.firebasedatabase.app";
const PO_CONFIG_FIREBASE_PATH = `${FIREBASE_RTDB_URL}/gudang_nuhsantara/config/po_web_app.json`;
const CURRENT_APP_VERSION = "v1.2.4";
const PO_THEME_STORAGE_KEY = "gudang_po_theme";
const KEAMANAN_LOGIN_SEEN_KEY = "gudang_po_keamanan_login_v1";

// 🧪 MODE TES SIMULASI TUTUP BUKU TGL 6 -> BUKA BUKU TGL 7
// Nanti di versi fiks tutup buku tgl 25 -> buka buku tgl 26, ubah angka 7 menjadi 26!
const TANGGAL_BUKA_BUKU_TEST = 7;

// ==========================================
// 📅 DAFTAR LINK WEB APP (/exec) 12 BULAN
// Tutup buku tiap tgl 25 -> Buka buku baru mulai tgl 26
// ==========================================
const DAFTAR_PERIODE_PO_BULANAN = [
    { key: "01", label: "PO JANUARI", url: "https://script.google.com/macros/s/AKfycbzbopUjGcCWRSNAvQkiC2_qY_46uwx8oSBzHFtygrBrBw4Trr99_xlDyF1bt46vBSbY/exec" },
    { key: "02", label: "PO FEBRUARI", url: "https://script.google.com/macros/s/AKfycbw7jlu5to1wWYtKX7Byv1ft6PvO7PV_kSP2XwRaBtbKcelVIie-gsztQMRPEkjJOl6e5A/exec" },
    { key: "03", label: "PO MARET", url: "https://script.google.com/macros/s/AKfycbyl7MuMyTB16p1ahRs_wMJU5cep_YJF0uHYfZfhe1BJwaNVD6hvx7xzxV44y7lfqkVcbQ/exec" },
    { key: "04", label: "PO APRIL", url: "https://script.google.com/macros/s/AKfycbwzax5CoxVTm0O7mV-PacCr8knkpD0sD_XdEBCnSi1UIRO4HoiyR1tOf1siWNhod0oy/exec" },
    { key: "05", label: "PO MEI", url: "https://script.google.com/macros/s/AKfycbzYm3tE6G6uPKq3GhbOp6hyCjBHBqwCLo_X82ThZGJ3RfU-cA0cdrCCzV6epti1jXPu/exec" },
    { key: "06", label: "PO JUNI", url: "https://script.google.com/macros/s/AKfycbzFkiuugtS6co_v6vJaf2yKmHxWmv-b5ArLEMz1JM0J6sJRwtZf9nypDKIoRDMCtXbZZQ/exec" },
    { key: "07", label: "PO JULI", url: "https://script.google.com/macros/s/AKfycbx7dSQcwTkozHZJR_l7CENr9WkPTqpAdNG5WtnsrEX8mqFI3bJUwQr87azuls3zcKLI6A/exec" },
    { key: "08", label: "PO AGUSTUS", url: "https://script.google.com/macros/s/AKfycbzeIBdGCH1_BEDcQ7VAdQrmZos1Q2HzLWgFfHhgeBsTuVnuULFSVca1s8N6Jon885gyRQ/exec" },
    { key: "09", label: "PO SEPTEMBER", url: "https://script.google.com/macros/s/AKfycbw9BjO1SP9MJYz_tVcHEnuTRvUacsOW59FnBXwzQmatCiRl6ZC6N6lETIA-ELjAEZesCA/exec" },
    { key: "10", label: "PO OKTOBER", url: "https://script.google.com/macros/s/AKfycbzkfC9nJ_-IbgBPCbfxU9chkJHdSTSzKi2pd4Ww0bzrOqK-CovfiM4iE6w0JR6zrB-N2g/exec" },
    { key: "11", label: "PO NOVEMBER", url: "https://script.google.com/macros/s/AKfycbwPyB2AsnN6QZgz23Wym5TcdD9ajXOMRY7_IKQmXEX2wB9B_P65FABN9yeSlhMUh6RK/exec" },
    { key: "12", label: "PO DESEMBER", url: "https://script.google.com/macros/s/AKfycbwrrMFDOw4kRI8ePfJ82TSALHQ3_p6M9IoTysUe1rhaoWB3vstTnrSG6PDdCD57_fxs/exec" }
];

// ==========================================
// 🔐 FIREBASE AUTH CONFIG (REGISTER & LOGIN MANDIRI)
// ==========================================
const FIREBASE_AUTH_CONFIG = {
    apiKey: "AIzaSyCOT-wtQZozXJXbwiwEVCAHAbsfAleuZzI",
    authDomain: "gudang-nuhsantara-auth.firebaseapp.com",
    databaseURL: FIREBASE_RTDB_URL
};

let masterBarang = [];
let html5QrCode = null;
let isScannerActive = false;
let stitchAudioCtx = null;
let currentEditRowIndex = null;
let currentAuthMode = "login";
let activePeriodeLabel = "PO DESEMBER";
let activeCycleIdServer = "";
let isPeriodeTerkunciTanggal26 = false;

function isValidAppsScriptExecUrl(url) {
    const trimmed = String(url || "").trim();
    return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(trimmed);
}

function resetFormPoKeAwal() {
    currentEditRowIndex = null;
    const formEl = document.getElementById('poForm');
    if (formEl) formEl.reset();

    const elTgl = document.getElementById('poTanggal');
    const elKode = document.getElementById('poKode');
    const elNama = document.getElementById('poNama');
    const elPic = document.getElementById('poPic');
    const elTrigger = document.getElementById('triggerModal');
    const btnSubmit = document.getElementById('btnSubmit');

    if (elTgl) elTgl.value = getLocalDateString();
    if (elKode) elKode.value = '';
    if (elNama) elNama.value = '';
    if (elPic) elPic.value = '';
    if (elTrigger) elTrigger.textContent = '-- Pilih Barang dari Master --';

    if (btnSubmit) {
        btnSubmit.innerHTML = 'Kirim';
        btnSubmit.style.background = '';
        btnSubmit.style.backgroundColor = '';
    }
    checkFormValidity();
}

function perbaruiTampilanPeriodeAktif(labelBaru) {
    if (labelBaru && String(labelBaru).trim()) {
        activePeriodeLabel = String(labelBaru).trim();
        try {
            localStorage.setItem("gudang_po_active_periode_label", activePeriodeLabel);
        } catch (e) {}
    }

    const headerLabelEl = document.getElementById("poActivePeriodeLabel");
    if (headerLabelEl) {
        headerLabelEl.textContent = activePeriodeLabel;
        headerLabelEl.style.fontFamily = "'Nunito', sans-serif";
    }

    const riwayatSubEl = document.getElementById("riwayatPeriodeSubLabel");
    if (riwayatSubEl) {
        riwayatSubEl.textContent = `Periode: ${activePeriodeLabel}`;
        riwayatSubEl.style.fontFamily = "'Nunito', sans-serif";
    }
}

async function refreshDataPeriodeAktif({ resetForm = true } = {}) {
    if (resetForm) {
        resetFormPoKeAwal();
    }

    masterBarang = [];
    const masterPromise = typeof loadMasterBarang === "function" ? loadMasterBarang() : Promise.resolve();

    const riwayatModal = document.getElementById("riwayatModal");
    const isRiwayatOpen = riwayatModal && window.getComputedStyle(riwayatModal).display !== "none";
    const riwayatPromise = (isRiwayatOpen && typeof loadRiwayatPOData === "function")
        ? loadRiwayatPOData()
        : Promise.resolve();

    await Promise.allSettled([masterPromise, riwayatPromise]);
}

function getSiklusBukaBukuSaatIni(dateObj = new Date()) {
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, "0");
    const dayBuka = String(TANGGAL_BUKA_BUKU_TEST).padStart(2, "0");
    return `${year}-${month}-${dayBuka}`;
}

function getRekomendasiPeriodeBulan(dateObj = new Date()) {
    const tanggal = dateObj.getDate();
    let idxBulan = dateObj.getMonth();
    if (tanggal >= TANGGAL_BUKA_BUKU_TEST) {
        idxBulan = (idxBulan + 1) % 12;
    }
    return DAFTAR_PERIODE_PO_BULANAN[idxBulan] || DAFTAR_PERIODE_PO_BULANAN[0];
}

function evaluasiKunciPeriodeTanggal26(cfg = null, dateObj = new Date()) {
    const tanggalHariIni = dateObj.getDate();
    if (tanggalHariIni < TANGGAL_BUKA_BUKU_TEST) {
        isPeriodeTerkunciTanggal26 = false;
        return false;
    }

    const siklusAktif = getSiklusBukaBukuSaatIni(dateObj);
    const serverCycle = cfg?.cycleId || activeCycleIdServer || "";
    const serverUrl = cfg?.url || WEB_APP_URL;

    // Wajib cocok dengan cycleId siklus buka buku saat ini agar tidak ter-bypass oleh label lama
    const sudahCocokSiklus = (serverCycle === siklusAktif && isValidAppsScriptExecUrl(serverUrl));

    isPeriodeTerkunciTanggal26 = !sudahCocokSiklus;
    return isPeriodeTerkunciTanggal26;
}

function perbaruiBannerKunciPeriodeUI() {
    const formEl = document.getElementById("poForm");
    let banner = document.getElementById("bannerKunciPeriodeTgl26");

    if (!isPeriodeTerkunciTanggal26) {
        if (banner) banner.remove();
        checkFormValidity();
        return;
    }

    const tglTutup = TANGGAL_BUKA_BUKU_TEST - 1;
    const rekomendasi = getRekomendasiPeriodeBulan(new Date());
    if (!banner && formEl) {
        banner = document.createElement("div");
        banner.id = "bannerKunciPeriodeTgl26";
        banner.style.cssText = `
            background: rgba(239, 68, 68, 0.14);
            border: 1.5px solid rgba(239, 68, 68, 0.55);
            color: #fecaca;
            border-radius: 12px;
            padding: 12px 14px;
            margin-bottom: 14px;
            font-size: 12px;
            line-height: 1.45;
            display: flex;
            flex-direction: column;
            gap: 8px;
        `;
        formEl.parentNode.insertBefore(banner, formEl);
    }

    if (banner) {
        banner.innerHTML = `
            <div style="display:flex; align-items:flex-start; gap:9px;">
                <i class="fa-solid fa-lock" style="color:#f87171; font-size:15px; margin-top:2px;"></i>
                <div>
                    <strong style="color:#fca5a5; display:block; font-size:12.5px;">INPUT PO DIKUNCI (TUTUP BUKU TGL ${tglTutup})</strong>
                    <span>Periode aktif masih <b>${escapeHtml(activePeriodeLabel)}</b>. Aktifkan <b>${escapeHtml(rekomendasi.label)}</b> agar PO tidak masuk ke bulan lalu.</span>
                </div>
            </div>
            <button type="button" onclick="bukaPopupGantiPeriodeManual(event)" style="
                background: linear-gradient(135deg, #ef4444 0%, #b91c1c 100%);
                color: #ffffff;
                border: 1px solid rgba(254, 202, 202, 0.35);
                border-radius: 8px;
                padding: 9px 12px;
                font-size: 12px;
                font-weight: 700;
                cursor: pointer;
                width: 100%;
                text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);
                box-shadow: 0 4px 12px rgba(239, 68, 68, 0.35);
            ">
                <i class="fa-solid fa-calendar-check" style="margin-right:6px;"></i>Aktifkan ${escapeHtml(rekomendasi.label)}
            </button>
        `;
    }

    checkFormValidity();
}

async function muatWebAppUrlAktif() {
    try {
        const cachedUrl = localStorage.getItem("gudang_po_active_webapp_url");
        const cachedLabel = localStorage.getItem("gudang_po_active_periode_label");
        if (isValidAppsScriptExecUrl(cachedUrl)) {
            WEB_APP_URL = cachedUrl.trim();
        }
        if (cachedLabel) {
            perbaruiTampilanPeriodeAktif(cachedLabel);
        }
    } catch (e) {}

    try {
        const res = await fetch(`${PO_CONFIG_FIREBASE_PATH}?t=${Date.now()}`);
        const cfg = await res.json();
        if (cfg && isValidAppsScriptExecUrl(cfg.url)) {
            WEB_APP_URL = cfg.url.trim();
            activeCycleIdServer = cfg.cycleId || "";
            try {
                localStorage.setItem("gudang_po_active_webapp_url", WEB_APP_URL);
            } catch (e) {}
            if (cfg.label) {
                perbaruiTampilanPeriodeAktif(cfg.label);
            }
            evaluasiKunciPeriodeTanggal26(cfg, new Date());
            perbaruiBannerKunciPeriodeUI();
            return cfg;
        }
    } catch (err) {
        console.log("Gagal memuat konfigurasi WEB_APP_URL dari Firebase:", err);
    }

    evaluasiKunciPeriodeTanggal26(null, new Date());
    perbaruiBannerKunciPeriodeUI();
    return null;
}

async function cekPopupRotasiPeriodeTanggal26() {
    const cfg = await muatWebAppUrlAktif();

    const now = new Date();
    const tanggalHariIni = now.getDate();

    if (tanggalHariIni < TANGGAL_BUKA_BUKU_TEST) {
        isPeriodeTerkunciTanggal26 = false;
        perbaruiBannerKunciPeriodeUI();
        return;
    }

    const siklusAktif = getSiklusBukaBukuSaatIni(now);
    const kunciLokal = `po_rotasi_done_${siklusAktif}`;
    const masihTerkunci = evaluasiKunciPeriodeTanggal26(cfg, now);
    perbaruiBannerKunciPeriodeUI();

    if (!masihTerkunci) {
        try {
            localStorage.setItem(kunciLokal, "true");
        } catch (e) {}
        return;
    }

    try {
        localStorage.removeItem(kunciLokal);
    } catch (e) {}

    tampilkanPopupPilihBulanPO({ siklusAktif, kunciLokal, now, isManual: false, isWajibBlocking: true });
}

window.bukaPopupGantiPeriodeManual = function(event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    const now = new Date();
    const siklusAktif = getSiklusBukaBukuSaatIni(now);
    const kunciLokal = `po_rotasi_done_${siklusAktif}`;
    tampilkanPopupPilihBulanPO({
        siklusAktif,
        kunciLokal,
        now,
        isManual: !isPeriodeTerkunciTanggal26,
        isWajibBlocking: isPeriodeTerkunciTanggal26
    });
};

// ==========================================
// 🔄 OVERLAY LOADING SAAT AKTIFKAN BULAN BARU
// ==========================================
function tampilkanLoadingAktivasiPeriode(labelBulan) {
    let loader = document.getElementById("loadingAktivasiPeriodeOverlay");
    if (!loader) {
        loader = document.createElement("div");
        loader.id = "loadingAktivasiPeriodeOverlay";
        document.body.appendChild(loader);
    }

    const temaAktif = typeof getActivePoTheme === "function" ? getActivePoTheme() : "dark";
    const isCat = temaAktif === "cat";
    const isStitch = temaAktif === "stitch";
    const cardBg = isCat
        ? "linear-gradient(145deg, #fffdf9, #ffedd5)"
        : isStitch
            ? "linear-gradient(145deg, #ffffff, #e0f2fe)"
            : "linear-gradient(145deg, #0f172a, #1e293b)";
    const borderCol = isCat ? "#fdba74" : isStitch ? "#7dd3fc" : "rgba(56, 189, 248, 0.45)";
    const titleCol = isCat ? "#c2410c" : isStitch ? "#0369a1" : "#f8fafc";
    const subCol = isCat ? "#7c2d12" : isStitch ? "#334155" : "#94a3b8";

    loader.style.cssText = `
        position: fixed;
        inset: 0;
        background: rgba(2, 6, 23, 0.88);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 2147483647;
        padding: 20px;
        box-sizing: border-box;
    `;

    loader.innerHTML = `
        <div style="
            background: ${cardBg};
            border: 1.5px solid ${borderCol};
            border-radius: 20px;
            padding: 28px 24px;
            max-width: 360px;
            width: 100%;
            text-align: center;
            box-shadow: 0 25px 60px rgba(0, 0, 0, 0.55);
        ">
            <div style="
                width: 58px;
                height: 58px;
                margin: 0 auto 16px auto;
                border-radius: 50%;
                border: 4px solid rgba(16, 185, 129, 0.2);
                border-top-color: #10b981;
                animation: spinBtn 0.8s linear infinite;
            "></div>
            <h3 style="margin: 0 0 8px 0; font-size: 17px; font-weight: 800; color: ${titleCol};">
                Mengaktifkan ${escapeHtml(labelBulan)}
            </h3>
            <p id="loadingAktivasiPeriodeStep" style="margin: 0; font-size: 12.5px; color: ${subCol}; line-height: 1.5;">
                Menyimpan pengaturan periode ke server...
            </p>
        </div>
    `;
}

function perbaruiTeksLoadingAktivasiPeriode(teks) {
    const stepEl = document.getElementById("loadingAktivasiPeriodeStep");
    if (stepEl) stepEl.textContent = teks;
}

function tutupLoadingAktivasiPeriode() {
    const loader = document.getElementById("loadingAktivasiPeriodeOverlay");
    if (loader) loader.remove();
}

function tampilkanPopupPilihBulanPO({ siklusAktif, kunciLokal, now = new Date(), isManual = false, isWajibBlocking = false }) {
    const existing = document.getElementById("modalRotasiPeriodePO");
    if (existing) existing.remove();

    const wajibGanti = Boolean(isWajibBlocking || (!isManual && isPeriodeTerkunciTanggal26));
    const tglTutup = TANGGAL_BUKA_BUKU_TEST - 1;

    const temaAktif = typeof getActivePoTheme === "function" ? getActivePoTheme() : "dark";
    const isCat = temaAktif === "cat";
    const isStitch = temaAktif === "stitch";
    const isLight = isCat || isStitch;

    const rekomendasi = getRekomendasiPeriodeBulan(now);
    const itemAktifSekarang = DAFTAR_PERIODE_PO_BULANAN.find(it => it.label === activePeriodeLabel);
    let selectedKey = (!wajibGanti && isManual && itemAktifSekarang) ? itemAktifSekarang.key : rekomendasi.key;

    const modal = document.createElement("div");
    modal.id = "modalRotasiPeriodePO";
    modal.className = `po-periode-picker-overlay theme-${temaAktif}`;
    modal.style.cssText = `
        position: fixed;
        inset: 0;
        background: rgba(2, 6, 23, 0.88);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 2147483646;
        padding: 16px;
        box-sizing: border-box;
    `;

    const renderGridButtons = () => {
        return DAFTAR_PERIODE_PO_BULANAN.map(item => {
            const isSelected = item.key === selectedKey;
            const isRekom = item.key === rekomendasi.key;
            const shortName = escapeHtml(item.label.replace(/^PO\s+/i, ""));

            const badgeRekom = isRekom
                ? `<span style="
                    display: inline-block;
                    padding: 1px 6px;
                    font-size: 8px;
                    font-weight: 900;
                    letter-spacing: 0.6px;
                    text-transform: uppercase;
                    color: #ffffff;
                    background: linear-gradient(135deg, #10b981 0%, #047857 100%);
                    border: 1px solid #a7f3d0;
                    border-radius: 999px;
                    box-shadow: 0 2px 5px rgba(16, 185, 129, 0.4);
                    text-shadow: 0 1px 1px rgba(0, 0, 0, 0.3);
                    line-height: 1.1;
                ">BARU</span>`
                : "";

            const ekstraHighlightRekom = (isRekom && !isSelected)
                ? "border: 1.5px solid #10b981 !important; box-shadow: 0 0 0 1px rgba(16, 185, 129, 0.25);"
                : "";

            // Tinggi dan padding dikunci sama rata untuk semua 12 kotak bulan agar tidak beda baris
            return `
                <button type="button"
                    class="po-month-chip ${isSelected ? "is-selected" : ""}"
                    data-month-key="${escapeHtml(item.key)}"
                    title="${escapeHtml(item.label)}"
                    style="display:flex; flex-direction:column; align-items:center; justify-content:center; gap:2px; min-height:46px; height:46px; padding:6px 8px; box-sizing:border-box; ${ekstraHighlightRekom}">
                    <span style="line-height:1.15;">${shortName}</span>${badgeRekom}
                </button>
            `;
        }).join("");
    };

    const noticeWajibHtml = wajibGanti
        ? `
            <div style="background: rgba(245, 158, 11, 0.14); border: 1px solid rgba(245, 158, 11, 0.45); border-radius: 10px; padding: 10px 12px; margin-bottom: 12px; font-size: 11.5px; line-height: 1.45; color: ${isLight ? '#92400e' : '#fde68a'}; text-align: left;">
                <strong style="display:block; margin-bottom:2px;">⚠️ Tutup Buku Tgl ${tglTutup} Selesai — Wajib Pindah Periode</strong>
                Periode aktif masih <b>${escapeHtml(activePeriodeLabel)}</b>. Aktifkan <b>${escapeHtml(rekomendasi.label)}</b> agar PO tidak masuk ke bulan lalu.
            </div>
        `
        : "";

    modal.innerHTML = `
        <div class="po-periode-picker-card" style="width:100%; max-width:410px; position:relative; z-index:2;">
            <div class="po-periode-picker-head">
                <div class="po-periode-picker-icon">
                    <i class="fa-solid ${wajibGanti ? 'fa-lock' : 'fa-calendar-check'}"></i>
                </div>
                <div class="po-periode-picker-titles">
                    <h3>${wajibGanti ? "Wajib Aktifkan Periode Baru" : isManual ? "Pilih Periode PO" : "Buka Buku PO Baru"}</h3>
                    <span>${wajibGanti ? `Tutup buku tgl ${tglTutup} → buka ${escapeHtml(rekomendasi.label)}` : isManual ? "Klik bulan lalu aktifkan" : `Tutup buku tgl ${tglTutup} → buka tgl ${TANGGAL_BUKA_BUKU_TEST}`}</span>
                </div>
                ${wajibGanti ? "" : `<button type="button" class="po-periode-picker-x" id="btnClosePickerX" aria-label="Tutup">&times;</button>`}
            </div>

            ${noticeWajibHtml}

            <div class="po-month-grid" id="poMonthChipGrid" style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:8px; align-items:stretch;">
                ${renderGridButtons()}
            </div>

            <div id="errRotasiPeriodePO" class="po-periode-picker-err"></div>

            <div class="po-periode-picker-foot">
                ${wajibGanti ? "" : `
                    <button type="button" id="btnNantiRotasiPO" class="po-periode-btn-secondary">
                        ${isManual ? "Batal" : "Nanti"}
                    </button>
                `}
                <button type="button" id="btnAktifkanPeriodePO" class="po-periode-btn-primary" style="
                    ${wajibGanti ? 'width:100%;' : ''}
                    background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
                    color: #ffffff;
                    font-weight: 700;
                    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);
                    box-shadow: 0 6px 16px rgba(29, 78, 216, 0.45);
                ">
                    Aktifkan ${escapeHtml(rekomendasi.label)}
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    const cardEl = modal.querySelector(".po-periode-picker-card");
    if (cardEl) {
        cardEl.addEventListener("click", (e) => {
            e.stopPropagation();
        });
    }

    const gridEl = document.getElementById("poMonthChipGrid");
    const errEl = document.getElementById("errRotasiPeriodePO");
    const btnSimpan = document.getElementById("btnAktifkanPeriodePO");
    const btnNanti = document.getElementById("btnNantiRotasiPO");
    const btnCloseX = document.getElementById("btnClosePickerX");

    gridEl.addEventListener("click", (e) => {
        e.stopPropagation();
        const chip = e.target.closest(".po-month-chip");
        if (!chip) return;
        selectedKey = chip.getAttribute("data-month-key");
        const itemDipilih = DAFTAR_PERIODE_PO_BULANAN.find(it => it.key === selectedKey);
        if (errEl) errEl.textContent = "";
        gridEl.innerHTML = renderGridButtons();
        if (btnSimpan && itemDipilih) {
            btnSimpan.innerHTML = `Aktifkan ${escapeHtml(itemDipilih.label)}`;
        }
        if (isLight && typeof window.playStitchSound === "function") {
            window.playStitchSound("tap");
        }
    });

    const tutupPopup = () => {
        if (wajibGanti) {
            if (errEl) {
                errEl.textContent = `Tidak bisa ditutup sebelum ${rekomendasi.label} diaktifkan!`;
            }
            if (isLight && typeof window.playStitchSound === "function") {
                window.playStitchSound("warn");
            }
            return;
        }
        if (!isManual) {
            try {
                localStorage.setItem(kunciLokal, "true");
            } catch (e) {}
        }
        modal.remove();
    };

    if (btnNanti) {
        btnNanti.onclick = (e) => {
            e.stopPropagation();
            tutupPopup();
        };
    }
    if (btnCloseX) {
        btnCloseX.onclick = (e) => {
            e.stopPropagation();
            tutupPopup();
        };
    }
    modal.addEventListener("click", (e) => {
        if (e.target === modal) tutupPopup();
    });

    btnSimpan.onclick = async (e) => {
        e.stopPropagation();
        const dipilih = DAFTAR_PERIODE_PO_BULANAN.find(item => item.key === selectedKey);
        if (!dipilih) {
            if (errEl) errEl.textContent = "Pilih salah satu bulan PO dulu.";
            return;
        }

        if (wajibGanti && dipilih.key !== rekomendasi.key) {
            const lanjutBulanLain = await showCustomModal({
                title: "Konfirmasi Bulan Periode",
                message: `Sistem mendeteksi periode baru seharusnya ${rekomendasi.label}. Yakin ingin mengaktifkan ${dipilih.label}?`,
                type: "warning",
                showCancel: true,
                confirmText: `Ya, Pakai ${dipilih.label}`,
                cancelText: "Pilih Ulang"
            });
            if (!lanjutBulanLain) return;
        }

        const hasValidExec = isValidAppsScriptExecUrl(dipilih.url);
        if (!hasValidExec && !isManual) {
            if (errEl) errEl.textContent = `Link /exec ${dipilih.label} belum diisi di script.js.`;
            return;
        }

        if (errEl) errEl.textContent = "";
        btnSimpan.disabled = true;
        btnSimpan.innerHTML = `<span class="modern-spinner"></span>Mengaktifkan...`;

        tampilkanLoadingAktivasiPeriode(dipilih.label);

        try {
            const operator = localStorage.getItem("po_user") || localStorage.getItem("gudang_staff_name") || "Tim Gudang";
            const urlAktif = hasValidExec ? dipilih.url.trim() : WEB_APP_URL;

            perbaruiTeksLoadingAktivasiPeriode(`Menyinkronkan ${dipilih.label} ke server...`);
            const putRes = await fetch(PO_CONFIG_FIREBASE_PATH, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    monthKey: dipilih.key,
                    label: dipilih.label,
                    url: urlAktif,
                    cycleId: siklusAktif,
                    updatedBy: operator,
                    updatedAt: Date.now()
                })
            });

            if (!putRes.ok) {
                throw new Error("Gagal sinkron ke Firebase");
            }

            if (hasValidExec) {
                WEB_APP_URL = urlAktif;
                try {
                    localStorage.setItem("gudang_po_active_webapp_url", urlAktif);
                } catch (errStorage) {}
            }

            activeCycleIdServer = siklusAktif;
            perbaruiTampilanPeriodeAktif(dipilih.label);
            isPeriodeTerkunciTanggal26 = false;
            perbaruiBannerKunciPeriodeUI();

            try {
                localStorage.setItem(kunciLokal, "true");
            } catch (errStorage2) {}

            modal.remove();

            perbaruiTeksLoadingAktivasiPeriode(`Memuat ulang data master barang ${dipilih.label}...`);
            await refreshDataPeriodeAktif({ resetForm: true });

            tutupLoadingAktivasiPeriode();

            if (isLight && typeof window.playStitchSound === "function") {
                window.playStitchSound("success");
            }

            const catatanLink = hasValidExec
                ? "tersinkron ke seluruh perangkat tim gudang dan data sudah di-refresh!"
                : `label periode diperbarui (link /exec ${dipilih.label} di script.js belum diisi, memakai endpoint aktif saat ini) dan data sudah di-refresh.`;

            await showCustomModal({
                title: "Periode Aktif Diperbarui",
                message: `${dipilih.label} sekarang aktif — ${catatanLink}`,
                type: hasValidExec ? "success" : "info"
            });
        } catch (err) {
            tutupLoadingAktivasiPeriode();
            if (errEl) errEl.textContent = "Gagal menyimpan pilihan ke server. Cek koneksi lalu coba lagi.";
            btnSimpan.disabled = false;
            btnSimpan.innerHTML = `Aktifkan ${escapeHtml(dipilih.label)}`;
        }
    };
}

// ==========================================
// 🛡️ MODAL INFO KEAMANAN LOGIN (NON-SPREADSHEET)
// ==========================================
window.sinkronkanTemaModalKeamananLogin = function() {
    const card = document.getElementById("modalKeamananLoginCard");
    const title = document.getElementById("modalKeamananLoginTitle");
    const lead = document.getElementById("modalKeamananLoginLead");
    const list = document.getElementById("modalKeamananLoginList");
    if (!card) return;

    if (isCatThemeActive()) {
        card.style.background = "linear-gradient(145deg, #fffdf9, #ffedd5)";
        card.style.borderColor = "#fdba74";
        card.style.color = "#431407";
        if (title) title.style.color = "#c2410c";
        if (lead) lead.style.color = "#431407";
        if (list) list.style.color = "#7c2d12";
    } else if (isStitchThemeActive()) {
        card.style.background = "linear-gradient(145deg, #ffffff, #e0f2fe)";
        card.style.borderColor = "#7dd3fc";
        card.style.color = "#0f172a";
        if (title) title.style.color = "#0369a1";
        if (lead) lead.style.color = "#1e293b";
        if (list) list.style.color = "#334155";
    } else {
        card.style.background = "linear-gradient(145deg, #0f172a, #1e293b)";
        card.style.borderColor = "rgba(56, 189, 248, 0.45)";
        card.style.color = "#f8fafc";
        if (title) title.style.color = "#f8fafc";
        if (lead) lead.style.color = "#e2e8f0";
        if (list) list.style.color = "#cbd5e1";
    }
};

function tampilkanModalKeamananLogin() {
    try {
        if (localStorage.getItem(KEAMANAN_LOGIN_SEEN_KEY) === "done") return;
    } catch (e) {}

    const modal = document.getElementById("modalKeamananLogin");
    const loginSec = document.getElementById("loginSection");
    if (!modal || !loginSec || loginSec.classList.contains("hidden")) return;

    window.sinkronkanTemaModalKeamananLogin();
    modal.style.display = "flex";
}

function tutupModalKeamananLogin(arahKeDaftar = true) {
    try {
        localStorage.setItem(KEAMANAN_LOGIN_SEEN_KEY, "done");
    } catch (e) {}

    const modal = document.getElementById("modalKeamananLogin");
    if (modal) modal.style.display = "none";

    if (arahKeDaftar) {
        if (typeof switchAuthMode === "function") {
            switchAuthMode("register");
        }
        setTimeout(() => {
            const regNama = document.getElementById("regNama");
            if (regNama) regNama.focus();
        }, 120);
    }
}

function initKeamananLoginModal() {
    let sudahTampil = false;

    const cekMuncul = () => {
        if (sudahTampil) return;
        try {
            if (localStorage.getItem(KEAMANAN_LOGIN_SEEN_KEY) === "done") return;
        } catch (e) {}

        const loginSec = document.getElementById("loginSection");
        const splash = document.getElementById("appSplashScreen");
        const skeletonAktif = document.body && document.body.classList.contains("po-skeleton-active");
        const splashMasihAda = splash && window.getComputedStyle(splash).display !== "none" && parseFloat(window.getComputedStyle(splash).opacity || "1") > 0.05;

        if (loginSec && !loginSec.classList.contains("hidden") && !splashMasihAda && !skeletonAktif) {
            sudahTampil = true;
            setTimeout(tampilkanModalKeamananLogin, 250);
        }
    };

    const timer = setInterval(() => {
        cekMuncul();
        if (sudahTampil) clearInterval(timer);
    }, 250);

    setTimeout(() => {
        clearInterval(timer);
        cekMuncul();
    }, 4000);
}

// ==========================================
// 🐾 THEME SWITCHER & KARAKTER (DARK -> STITCH -> CAT)
// ==========================================
function getActivePoTheme() {
    const t = String(document.documentElement.getAttribute('data-theme') || 'dark').toLowerCase();
    if (t === 'cat' || t === 'kucing') return 'cat';
    if (t === 'stitch') return 'stitch';
    return 'dark';
}

function isStitchThemeActive() {
    return getActivePoTheme() === 'stitch';
}

function isCatThemeActive() {
    return getActivePoTheme() === 'cat';
}

function isLightMascotThemeActive() {
    const t = getActivePoTheme();
    return t === 'stitch' || t === 'cat';
}

window.playStitchSound = function(mode = "tap") {
    if (!isLightMascotThemeActive()) return;
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!stitchAudioCtx) stitchAudioCtx = new AudioCtx();
        if (stitchAudioCtx.state === 'suspended') stitchAudioCtx.resume();

        const now = stitchAudioCtx.currentTime;
        const notes = mode === "success"
            ? [523.25, 659.25, 783.99, 1046.5]
            : mode === "warn"
                ? [440, 349.23]
                : [587.33, 880];

        notes.forEach((freq, idx) => {
            const osc = stitchAudioCtx.createOscillator();
            const gain = stitchAudioCtx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, now + idx * 0.065);
            gain.gain.setValueAtTime(0.001, now + idx * 0.065);
            gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.065 + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.14);
            osc.connect(gain);
            gain.connect(stitchAudioCtx.destination);
            osc.start(now + idx * 0.065);
            osc.stop(now + idx * 0.065 + 0.15);
        });
    } catch (e) {}
};

window.updateStitchSpeech = function(customText = null) {
    const bubble = document.getElementById('poStitchBubble');
    if (!bubble) return;

    if (customText) {
        bubble.textContent = customText;
        return;
    }

    const daftarPesan = isCatThemeActive()
        ? [
            "Meow! Mochi siap bantu input PO hari ini! 🐾✨",
            "Jangan lupa cek kode & jumlah barang biar presisi ya! 🐱",
            "Purr~ data PO aman terkendali bareng Mochi! 🧡",
            "Klik aku kalau butuh semangat tambahan bro! ✨"
        ]
        : [
            "Aloha! Ohana siap bantu input PO hari ini! 🌺",
            "Jangan lupa cek kode & jumlah barang biar presisi ya! 🐾",
            "Semangat kerja! Data PO aman terkendali bareng Stitch ✨",
            "Klik aku kalau butuh semangat tambahan bro! 💙"
        ];
    bubble.textContent = daftarPesan[Math.floor(Math.random() * daftarPesan.length)];
};

function normalizeThemeValue(themeName) {
    const val = String(themeName || 'dark').toLowerCase();
    if (val === 'cat' || val === 'kucing') return 'cat';
    if (val === 'stitch') return 'stitch';
    return 'dark';
}

function applyPoTheme(themeName, playSound = false) {
    const resolved = normalizeThemeValue(themeName);

    if (typeof window.terapkanTemaGlobalPo === 'function') {
        window.terapkanTemaGlobalPo(resolved);
    } else {
        const isStitch = resolved === 'stitch';
        const isCat = resolved === 'cat';

        document.documentElement.classList.remove('theme-stitch', 'theme-cat');
        if (isStitch || isCat) {
            document.documentElement.setAttribute('data-theme', resolved);
            document.documentElement.classList.add(isCat ? 'theme-cat' : 'theme-stitch');
        } else {
            document.documentElement.removeAttribute('data-theme');
            const roamBubble = document.getElementById('poStitchRoamBubble');
            if (roamBubble) roamBubble.classList.remove('show');
        }

        if (document.body) {
            document.body.classList.remove('theme-stitch', 'theme-cat');
            if (isStitch || isCat) {
                document.body.setAttribute('data-theme', resolved);
                document.body.classList.add(isCat ? 'theme-cat' : 'theme-stitch');
            } else {
                document.body.removeAttribute('data-theme');
            }
        }

        try {
            localStorage.setItem(PO_THEME_STORAGE_KEY, resolved);
        } catch (e) {}
    }

    const savedUser = localStorage.getItem('po_user');
    if (savedUser) setDynamicGreeting(savedUser);

    if (resolved !== 'dark') {
        window.updateStitchSpeech();
        if (playSound) window.playStitchSound("tap");
    }
}

window.toggleTemaStitchGlobal = function() {
    const saatIni = getActivePoTheme();
    let berikutnya = 'stitch';
    if (saatIni === 'dark') berikutnya = 'stitch';
    else if (saatIni === 'stitch') berikutnya = 'cat';
    else berikutnya = 'dark';

    applyPoTheme(berikutnya, true);
};

function initPoThemeSystem() {
    let savedTheme = 'dark';
    try {
        savedTheme = normalizeThemeValue(localStorage.getItem(PO_THEME_STORAGE_KEY) || 'dark');
    } catch (e) {}
    applyPoTheme(savedTheme, false);

    const stitchAvatar = document.getElementById('poStitchAvatar');
    if (stitchAvatar && !stitchAvatar.dataset.boundAvatar) {
        stitchAvatar.dataset.boundAvatar = "1";
        stitchAvatar.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            if (!isLightMascotThemeActive()) return;
            window.playStitchSound("tap");
            window.updateStitchSpeech();
        });
    }
}

document.addEventListener('DOMContentLoaded', function() {
    initPoThemeSystem();
});

// ==========================================
// 🚀 AUTO-UPDATE & FORCE REFRESH SYSTEM
// ==========================================
async function cekPembaruanAplikasi() {
    try {
        const response = await fetch('./version.json?v=' + Date.now(), { cache: 'no-store' });
        const data = await response.json();
        const versiTersimpan = localStorage.getItem('gudang_skip_version');

        if (data.version && data.version !== CURRENT_APP_VERSION && versiTersimpan !== data.version) {
            tampilkanModalPaksaUpdate(data.version);
        }
    } catch (err) {
        console.log("Auto-update check skipped:", err);
    }
}

function tampilkanModalPaksaUpdate(targetVersion) {
    let modal = document.getElementById('forceUpdateModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'forceUpdateModal';
        modal.style.cssText = `
            position: fixed; top: 0; left: 0; width: 100%; height: 100%;
            background: rgba(15, 23, 42, 0.98); display: flex; justify-content: center;
            align-items: center; z-index: 9999999; padding: 20px; box-sizing: border-box;
            backdrop-filter: blur(8px);
        `;
        modal.innerHTML = `
            <div style="background: linear-gradient(145deg, #1e293b, #0f172a); border: 1px solid rgba(56, 189, 248, 0.3); padding: 30px 25px; border-radius: 20px; max-width: 380px; width: 100%; text-align: center; color: #fff; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.5);">
                <div style="width: 60px; height: 60px; background: rgba(56, 189, 248, 0.15); border: 1px solid rgba(56, 189, 248, 0.4); border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 16px auto; font-size: 26px; color: #38bdf8;">
                    <i class="fa-solid fa-arrows-rotate"></i>
                </div>
                <h3 style="margin-bottom: 12px; font-size: 20px; font-weight: 700; color: #f8fafc;">Pembaruan Sistem Tersedia</h3>
                <p style="font-size: 13px; color: #94a3b8; margin-bottom: 25px; line-height: 1.5;">
                    Versi baru Gudang Nuhsantara dengan fitur notifikasi rekap otomatis telah dirilis. Silakan perbarui sekarang untuk melanjutkan.
                </p>
                <button id="btnExecuteUpdate" style="
                    background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%); color: white; border: none; padding: 14px 20px;
                    border-radius: 12px; font-weight: 600; font-size: 15px; width: 100%; cursor: pointer;
                    box-shadow: 0 4px 12px rgba(59, 130, 246, 0.4);
                ">
                    Perbarui Sekarang
                </button>
            </div>
        `;
        document.body.appendChild(modal);
    } else {
        modal.style.display = 'flex';
    }

    document.getElementById('btnExecuteUpdate').onclick = async () => {
        const btn = document.getElementById('btnExecuteUpdate');
        btn.innerText = "Memperbarui...";
        btn.disabled = true;

        try {
            localStorage.setItem('gudang_skip_version', targetVersion);
            if ('serviceWorker' in navigator) {
                const regs = await navigator.serviceWorker.getRegistrations();
                for (const reg of regs) await reg.unregister();
            }
            if ('caches' in window) {
                const keys = await caches.keys();
                for (const key of keys) await caches.delete(key);
            }
            await new Promise(resolve => setTimeout(resolve, 1000));
        } catch (e) {}

        modal.style.display = 'none';
        window.location.reload(true);
    };
}

// ==========================================
// 🎨 CUSTOM MODERN MODAL HELPER
// ==========================================
function showCustomModal({ title = "Informasi", message = "", type = "info", showCancel = false, confirmText = "OK", cancelText = "Batal" }) {
    return new Promise((resolve) => {
        const modalBox = document.getElementById('customModalBox');
        const wrapper = document.getElementById('modalContentWrapper');
        const titleEl = document.getElementById('modalTitle');
        const msgEl = document.getElementById('modalMessage');
        const iconEl = document.getElementById('modalIcon');
        const iconContainer = document.getElementById('modalIconContainer');
        const btnConfirm = document.getElementById('modalBtnConfirm');
        const btnCancel = document.getElementById('modalBtnCancel');

        if (!modalBox || !wrapper) { resolve(true); return; }

        if (isCatThemeActive()) {
            wrapper.style.background = "linear-gradient(145deg, #fffdf9, #ffedd5)";
            wrapper.style.borderColor = "#fdba74";
            if (titleEl) titleEl.style.color = "#c2410c";
            if (msgEl) msgEl.style.color = "#431407";
        } else if (isStitchThemeActive()) {
            wrapper.style.background = "linear-gradient(145deg, #ffffff, #e0f2fe)";
            wrapper.style.borderColor = "#7dd3fc";
            if (titleEl) titleEl.style.color = "#0369a1";
            if (msgEl) msgEl.style.color = "#334155";
        } else {
            wrapper.style.background = "linear-gradient(145deg, #1e293b, #0f172a)";
            wrapper.style.borderColor = "rgba(56, 189, 248, 0.3)";
            if (titleEl) titleEl.style.color = "#f8fafc";
            if (msgEl) msgEl.style.color = "#94a3b8";
        }

        if (titleEl) titleEl.textContent = title;
        if (msgEl) msgEl.textContent = message;
        if (btnConfirm) btnConfirm.textContent = confirmText;
        if (btnCancel) btnCancel.textContent = cancelText;

        if (iconEl && iconContainer && btnConfirm) {
            if (type === 'success') {
                iconEl.className = "fa-solid fa-check";
                iconContainer.style.background = "rgba(16, 185, 129, 0.15)";
                iconContainer.style.borderColor = "rgba(16, 185, 129, 0.4)";
                iconContainer.style.color = "#10b981";
                btnConfirm.style.background = "linear-gradient(135deg, #10b981 0%, #059669 100%)";
                btnConfirm.style.boxShadow = "0 4px 12px rgba(16, 185, 129, 0.4)";
            } else if (type === 'error') {
                iconEl.className = "fa-solid fa-triangle-exclamation";
                iconContainer.style.background = "rgba(239, 68, 68, 0.15)";
                iconContainer.style.borderColor = "rgba(239, 68, 68, 0.4)";
                iconContainer.style.color = "#ef4444";
                btnConfirm.style.background = "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)";
                btnConfirm.style.boxShadow = "0 4px 12px rgba(239, 68, 68, 0.4)";
            } else if (type === 'warning') {
                iconEl.className = "fa-solid fa-circle-question";
                iconContainer.style.background = "rgba(245, 158, 11, 0.15)";
                iconContainer.style.borderColor = "rgba(245, 158, 11, 0.4)";
                iconContainer.style.color = "#f59e0b";
                btnConfirm.style.background = "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)";
                btnConfirm.style.boxShadow = "0 4px 12px rgba(245, 158, 11, 0.4)";
            } else {
                iconEl.className = "fa-solid fa-circle-info";
                iconContainer.style.background = "rgba(56, 189, 248, 0.15)";
                iconContainer.style.borderColor = "rgba(56, 189, 248, 0.4)";
                iconContainer.style.color = "#38bdf8";
                btnConfirm.style.background = "linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)";
                btnConfirm.style.boxShadow = "0 4px 12px rgba(59, 130, 246, 0.4)";
            }
        }

        if (btnCancel) btnCancel.style.display = showCancel ? "block" : "none";

        modalBox.style.display = "flex";
        setTimeout(() => {
            wrapper.style.transform = "scale(1)";
            wrapper.style.opacity = "1";
        }, 10);

        const cleanup = (result) => {
            wrapper.style.transform = "scale(0.9)";
            wrapper.style.opacity = "0";
            setTimeout(() => {
                modalBox.style.display = "none";
                if (btnConfirm) btnConfirm.onclick = null;
                if (btnCancel) btnCancel.onclick = null;
                resolve(result);
            }, 200);
        };

        if (btnConfirm) btnConfirm.onclick = () => cleanup(true);
        if (btnCancel) btnCancel.onclick = () => cleanup(false);
    });
}

function formatDateLocal(dateObj) {
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function getLocalDateString() {
    return formatDateLocal(new Date());
}

function escapeHtml(text) {
    return String(text ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function escapeJsAttr(text) {
    return String(text ?? '')
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "\\'")
        .replace(/"/g, '&quot;');
}

function injectModernStyles() {
    if (document.getElementById('modernCustomStyles')) return;
    const style = document.createElement('style');
    style.id = 'modernCustomStyles';
    style.innerHTML = `
        #btnLogin, #btnRegister, #btnSubmit {
            background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%) !important;
            color: #ffffff !important;
            border: none !important;
            border-radius: 8px !important;
            font-weight: 600 !important;
            letter-spacing: 0.5px !important;
            transition: all 0.3s ease !important;
            box-shadow: 0 4px 15px rgba(59, 130, 246, 0.3) !important;
        }
        #btnLogin:hover:not(:disabled), #btnRegister:hover:not(:disabled), #btnSubmit:hover:not(:disabled) {
            background: linear-gradient(135deg, #2563eb 0%, #1e40af 100%) !important;
            transform: translateY(-2px) !important;
            box-shadow: 0 6px 20px rgba(59, 130, 246, 0.4) !important;
        }
        #btnLogin:active:not(:disabled), #btnRegister:active:not(:disabled), #btnSubmit:active:not(:disabled) {
            transform: translateY(0) !important;
        }
        .modern-spinner {
            display: inline-block;
            width: 14px;
            height: 14px;
            border: 2px solid rgba(255, 255, 255, 0.3);
            border-top-color: #ffffff;
            border-radius: 50%;
            animation: spinBtn 0.8s linear infinite;
            vertical-align: middle;
            margin-right: 8px;
        }
        @keyframes spinBtn {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
        }
    `;
    document.head.appendChild(style);
}

function updateRealTimeClock() {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    const timeString = `${hours}:${minutes}:${seconds}`;
    document.querySelectorAll('.real-time-clock').forEach(el => { el.textContent = timeString; });
}
setInterval(updateRealTimeClock, 1000);

function setDynamicGreeting(username) {
    const greetingEl = document.getElementById('userGreeting');
    if (!greetingEl) return;

    const hour = new Date().getHours();
    let waktu = "Malam";
    let daftarMotivasi = [];

    if (hour >= 4 && hour < 11) {
        waktu = "Pagi";
        daftarMotivasi = [
            "Awali hari dengan semangat baru dan catat inventaris dengan teliti!",
            "Pagi yang cerah, semoga stok barang hari ini aman terkendali!",
            "Semangat pagi! Jangan lupa senyum dan pastikan data PO akurat."
        ];
    } else if (hour >= 11 && hour < 15) {
        waktu = "Siang";
        daftarMotivasi = [
            "Tetap fokus dan jaga produktivitas kerja di siang hari ini!",
            "Udah jam siang, tetap semangat selesaikan tugas gudangnya ya!",
            "Meskipun gerah di siang hari, pastikan input data tetap presisi!"
        ];
    } else if (hour >= 15 && hour < 18) {
        waktu = "Sore";
        daftarMotivasi = [
            "Sebentar lagi jam pulang, selesaikan rekap PO dengan cermat ya!",
            "Sore-sore gini tetap gaspol, rapikan sisa laporan gudang!",
            "Hampir jam pulang, cek sekali lagi data barang masuknya biar pas."
        ];
    } else {
        waktu = "Malam";
        daftarMotivasi = [
            "Kerja hebat! Pastikan semua data PO tercatat dengan akurat.",
            "Lembur malam tetap produktif, jaga kesehatan ya bro!",
            "Malam tenang, waktunya beresin tugas terakhir dengan teliti."
        ];
    }

    const motivasiAcak = daftarMotivasi[Math.floor(Math.random() * daftarMotivasi.length)];
    const aktifTema = getActivePoTheme();
    const subColor = aktifTema === 'stitch'
        ? '#0369a1'
        : aktifTema === 'cat'
            ? '#9a3412'
            : '#94a3b8';
    greetingEl.innerHTML = `Selamat ${waktu}, <b>${escapeHtml(username)}</b>! <br><span style="font-size: 11px; color: ${subColor};">${escapeHtml(motivasiAcak)}</span>`;
}

window.onload = function() {
    updateRealTimeClock();
    injectModernStyles();
    initPoThemeSystem();
    initKeamananLoginModal();
    cekPembaruanAplikasi();
    switchAuthMode("login");

    const today = getLocalDateString();
    const poTanggal = document.getElementById('poTanggal');
    if (poTanggal) poTanggal.value = today;

    const savedUser = localStorage.getItem('po_user');
    const loginDate = localStorage.getItem('po_login_date');

    const tutupSplashDanLanjut = () => {
        try {
            const splash = document.getElementById('appSplashScreen');
            if (splash) {
                splash.classList.add('fade-out');
                setTimeout(() => {
                    try { splash.remove(); } catch (e) {}
                }, 400);
            }
        } catch (e) {}

        try {
            if (savedUser && loginDate === today) {
                tampilkanFormPO(savedUser);
            } else {
                localStorage.removeItem('po_user');
                localStorage.removeItem('po_login_date');
                tampilkanLogin();
            }
        } catch (e) {
            tampilkanLogin();
        }

        setTimeout(() => {
            cekPopupRotasiPeriodeTanggal26().catch((err) => {
                console.log("Cek rotasi periode gagal:", err);
            });
        }, 450);
    };

    setTimeout(tutupSplashDanLanjut, 800);

    setTimeout(() => {
        const splash = document.getElementById('appSplashScreen');
        if (splash) {
            splash.style.display = 'none';
            splash.remove();
        }
    }, 2500);

    initRobotAnimation();
    initEventListeners();
    checkFormValidity();
};

function tampilkanLogin() {
    const loginSec = document.getElementById('loginSection');
    const poSec = document.getElementById('poSection');
    if (loginSec) loginSec.classList.remove('hidden');
    if (poSec) poSec.classList.add('hidden');
    switchAuthMode("login");

    let savedTheme = 'dark';
    try {
        savedTheme = normalizeThemeValue(localStorage.getItem(PO_THEME_STORAGE_KEY) || 'dark');
    } catch (e) {}
    applyPoTheme(savedTheme, false);

    setTimeout(tampilkanModalKeamananLogin, 250);
}

function tampilkanFormPO(username) {
    const loginSec = document.getElementById('loginSection');
    const poSec = document.getElementById('poSection');
    if (loginSec) loginSec.classList.add('hidden');
    if (poSec) poSec.classList.remove('hidden');

    let savedTheme = 'dark';
    try {
        savedTheme = normalizeThemeValue(localStorage.getItem(PO_THEME_STORAGE_KEY) || 'dark');
    } catch (e) {}
    applyPoTheme(savedTheme, false);

    perbaruiTampilanPeriodeAktif(activePeriodeLabel);
    perbaruiBannerKunciPeriodeUI();
    setDynamicGreeting(username);
    loadMasterBarang();
    cekRekapOtomatis();
    setTimeout(checkAndForceNotification, 1500);
}

// ==========================================
// 🔐 FIREBASE AUTH (REGISTER & LOGIN MANDIRI)
// ==========================================
function switchAuthMode(mode) {
    currentAuthMode = mode === "register" ? "register" : "login";
    const isReg = currentAuthMode === "register";

    const loginForm = document.getElementById("loginForm");
    const registerForm = document.getElementById("registerForm");
    const tabLogin = document.getElementById("tabBtnLogin");
    const tabRegister = document.getElementById("tabBtnRegister");
    const headingTitle = document.getElementById("authHeadingTitle");
    const subtitle = document.getElementById("authSubtitle");
    const loginErr = document.getElementById("loginError");
    const regErr = document.getElementById("registerError");

    if (loginForm) {
        loginForm.classList.toggle("hidden", isReg);
        loginForm.style.display = isReg ? "none" : "block";
    }
    if (registerForm) {
        registerForm.classList.toggle("hidden", !isReg);
        registerForm.style.display = isReg ? "block" : "none";
    }

    if (tabLogin) {
        tabLogin.classList.toggle("is-active", !isReg);
    }
    if (tabRegister) {
        tabRegister.classList.toggle("is-active", isReg);
    }

    if (headingTitle) headingTitle.textContent = isReg ? "Daftar Akun Gudang" : "Login Gudang";
    if (subtitle) {
        subtitle.textContent = isReg
            ? "Buat akun baru dengan nama, username, email, dan password"
            : "Silakan masuk menggunakan username/email dan password";
    }
    if (loginErr) loginErr.textContent = "";
    if (regErr) regErr.textContent = "";
}

function normalizeUsernameKey(rawUser) {
    return String(rawUser || "").trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
}

function mapFirebaseAuthError(code) {
    switch (code) {
        case "EMAIL_EXISTS":
            return "Email ini sudah terdaftar. Silakan login atau pakai email lain.";
        case "INVALID_EMAIL":
            return "Format email tidak valid.";
        case "WEAK_PASSWORD : Password should be at least 6 characters":
        case "WEAK_PASSWORD":
            return "Password minimal 6 karakter.";
        case "EMAIL_NOT_FOUND":
        case "INVALID_LOGIN_CREDENTIALS":
            return "Username/email atau password salah!";
        case "USER_DISABLED":
            return "Akun ini telah dinonaktifkan.";
        case "TOO_MANY_ATTEMPTS_TRY_LATER":
            return "Terlalu banyak percobaan gagal. Coba lagi beberapa saat.";
        default:
            return "Terjadi kendala autentikasi. Periksa kembali data Anda.";
    }
}

async function signUpWithFirebaseEmailPassword(email, password) {
    if (!FIREBASE_AUTH_CONFIG.apiKey || FIREBASE_AUTH_CONFIG.apiKey.startsWith("ISI_")) {
        throw new Error("API Key Firebase Auth belum diisi di FIREBASE_AUTH_CONFIG.");
    }
    const url = `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${encodeURIComponent(FIREBASE_AUTH_CONFIG.apiKey)}`;
    const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            email: email,
            password: password,
            returnSecureToken: true
        })
    });
    const data = await res.json();
    if (!res.ok || data.error) {
        const errCode = data?.error?.message || "AUTH_ERROR";
        throw new Error(mapFirebaseAuthError(errCode));
    }
    return data;
}

async function signInWithFirebaseEmailPassword(email, password) {
    if (!FIREBASE_AUTH_CONFIG.apiKey || FIREBASE_AUTH_CONFIG.apiKey.startsWith("ISI_")) {
        throw new Error("API Key Firebase Auth belum diisi di FIREBASE_AUTH_CONFIG.");
    }
    const url = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(FIREBASE_AUTH_CONFIG.apiKey)}`;
    const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            email: email,
            password: password,
            returnSecureToken: true
        })
    });
    const data = await res.json();
    if (!res.ok || data.error) {
        const errCode = data?.error?.message || "INVALID_LOGIN_CREDENTIALS";
        throw new Error(mapFirebaseAuthError(errCode));
    }
    return data;
}

async function resolveIdentifierToEmail(identifier) {
    const trimmed = String(identifier || "").trim();
    if (trimmed.includes("@")) {
        return { email: trimmed.toLowerCase(), username: trimmed.split("@")[0] };
    }

    const unameKey = normalizeUsernameKey(trimmed);
    if (!unameKey) {
        throw new Error("Username atau email tidak valid.");
    }

    const res = await fetch(`${FIREBASE_RTDB_URL}/gudang_nuhsantara/usernames/${encodeURIComponent(unameKey)}.json`);
    const record = await res.json();
    if (!record || !record.email) {
        throw new Error("Username tidak ditemukan atau belum terdaftar.");
    }
    return {
        email: String(record.email).trim().toLowerCase(),
        username: record.username || trimmed
    };
}

async function handleRegister() {
    const namaInput = document.getElementById("regNama");
    const userInput = document.getElementById("regUsername");
    const emailInput = document.getElementById("regEmail");
    const passInput = document.getElementById("regPassword");
    const errDiv = document.getElementById("registerError");
    const btnReg = document.getElementById("btnRegister");

    const nama = namaInput ? namaInput.value.trim() : "";
    const usernameRaw = userInput ? userInput.value.trim() : "";
    const usernameKey = normalizeUsernameKey(usernameRaw);
    const email = emailInput ? emailInput.value.trim().toLowerCase() : "";
    const pass = passInput ? passInput.value : "";

    if (!nama || !usernameRaw || !email || !pass) {
        if (errDiv) {
            errDiv.style.color = "#ef4444";
            errDiv.textContent = "Nama, username, email, dan password wajib diisi!";
        }
        return;
    }

    if (!usernameKey || usernameKey.length < 3) {
        if (errDiv) {
            errDiv.style.color = "#ef4444";
            errDiv.textContent = "Username minimal 3 karakter huruf/angka.";
        }
        return;
    }

    if (pass.length < 6) {
        if (errDiv) {
            errDiv.style.color = "#ef4444";
            errDiv.textContent = "Password minimal 6 karakter.";
        }
        return;
    }

    if (errDiv) errDiv.textContent = "";
    if (btnReg) {
        btnReg.disabled = true;
        btnReg.style.opacity = "0.7";
        btnReg.innerHTML = `<span class="modern-spinner"></span>Mendaftarkan...`;
    }

    try {
        if (errDiv) {
            errDiv.style.color = "#38bdf8";
            errDiv.textContent = "Memeriksa ketersediaan username...";
        }

        const checkRes = await fetch(`${FIREBASE_RTDB_URL}/gudang_nuhsantara/usernames/${encodeURIComponent(usernameKey)}.json`);
        const existingUser = await checkRes.json();
        if (existingUser && existingUser.email) {
            throw new Error("Username sudah digunakan. Silakan pilih username lain.");
        }

        if (errDiv) {
            errDiv.style.color = "#38bdf8";
            errDiv.textContent = "Membuat akun di Firebase Auth...";
        }

        const authData = await signUpWithFirebaseEmailPassword(email, pass);
        const uid = authData.localId;

        await Promise.all([
            fetch(`${FIREBASE_RTDB_URL}/gudang_nuhsantara/usernames/${encodeURIComponent(usernameKey)}.json`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    uid: uid,
                    email: email,
                    username: usernameRaw,
                    nama: nama,
                    createdAt: Date.now()
                })
            }),
            fetch(`${FIREBASE_RTDB_URL}/gudang_nuhsantara/users_auth/${encodeURIComponent(uid)}.json`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    uid: uid,
                    nama: nama,
                    username: usernameRaw,
                    email: email,
                    createdAt: Date.now()
                })
            })
        ]);

        if (errDiv) {
            errDiv.style.color = "#10b981";
            errDiv.textContent = "Pendaftaran berhasil! Silakan login dengan akun Anda.";
        }

        const loginUserField = document.getElementById("username");
        const loginPassField = document.getElementById("password");
        if (loginUserField) loginUserField.value = usernameRaw;
        if (loginPassField) loginPassField.value = "";

        if (document.getElementById("registerForm")) {
            document.getElementById("registerForm").reset();
        }

        setTimeout(() => {
            switchAuthMode("login");
            if (loginPassField) loginPassField.focus();
        }, 700);
    } catch (err) {
        if (errDiv) {
            errDiv.style.color = "#ef4444";
            errDiv.textContent = err.message || "Gagal mendaftarkan akun.";
        }
    } finally {
        if (btnReg) {
            btnReg.innerHTML = "Daftar Sekarang";
            btnReg.disabled = false;
            btnReg.style.opacity = "1";
        }
    }
}

async function handleLogin() {
    const usernameInput = document.getElementById('username');
    const passwordInput = document.getElementById('password');
    const errDiv = document.getElementById('loginError');
    const btnLogin = document.getElementById('btnLogin');

    const identifier = usernameInput ? usernameInput.value.trim() : '';
    const pass = passwordInput ? passwordInput.value : '';

    if (!identifier || !pass) {
        if (errDiv) {
            errDiv.style.color = "#ef4444";
            errDiv.innerText = "Username/email dan password wajib diisi!";
        }
        return;
    }

    if (errDiv) errDiv.innerText = "";
    if (btnLogin) {
        btnLogin.disabled = true;
        btnLogin.style.opacity = "0.7";
        btnLogin.innerHTML = `<span class="modern-spinner"></span>Memproses...`;
    }

    try {
        if (errDiv) {
            errDiv.style.color = "#38bdf8";
            errDiv.innerText = "Memverifikasi akun...";
        }

        const resolved = await resolveIdentifierToEmail(identifier);
        const authData = await signInWithFirebaseEmailPassword(resolved.email, pass);
        const uid = authData.localId;

        let displayName = resolved.username || identifier;
        try {
            const profRes = await fetch(`${FIREBASE_RTDB_URL}/gudang_nuhsantara/users_auth/${encodeURIComponent(uid)}.json`);
            const profData = await profRes.json();
            if (profData && (profData.nama || profData.username)) {
                displayName = profData.nama || profData.username;
            }
        } catch (e) {}

        if (errDiv) {
            errDiv.style.color = "#10b981";
            errDiv.innerText = "Akses diterima! Membuka sistem...";
        }
        await new Promise(resolveDelay => setTimeout(resolveDelay, 400));

        const today = getLocalDateString();
        localStorage.setItem('po_user', displayName);
        localStorage.setItem('po_email', resolved.email);
        localStorage.setItem('po_login_date', today);
        if (!localStorage.getItem('gudang_staff_name')) {
            localStorage.setItem('gudang_staff_name', displayName);
        }

        if (errDiv) errDiv.innerText = "";
        tampilkanFormPO(displayName);
    } catch (err) {
        if (errDiv) {
            errDiv.style.color = "#ef4444";
            errDiv.innerText = err.message || "Username/email atau password salah!";
        }
    } finally {
        if (btnLogin) {
            btnLogin.innerHTML = "Login";
            btnLogin.disabled = false;
            btnLogin.style.opacity = "1";
        }
    }
}

async function loadMasterBarang() {
    try {
        const response = await fetch(WEB_APP_URL, {
            method: 'POST',
            body: JSON.stringify({ action: 'getBarang' })
        });
        const result = await response.json();
        if (result.status === 'success' && Array.isArray(result.data)) {
            masterBarang = result.data;
        }
    } catch (error) {
        console.error("Gagal mengambil data dari Google Sheets:", error);
    }
}

function renderList(data) {
    const container = document.getElementById('itemListPopup');
    if (!container) return;

    if (!data || data.length === 0) {
        container.innerHTML = `
            <div style="padding: 20px; text-align: center; color: #94a3b8; font-size: 13px;">
                Tidak ada barang ditemukan.<br>
                <button type="button" onclick="muatUlangMasterBarangManual()" style="margin-top: 10px; padding: 6px 14px; background: #3b82f6; border: none; color: white; border-radius: 6px; cursor: pointer; font-weight: 600;">Muat Ulang Data</button>
            </div>`;
        return;
    }

    container.innerHTML = data.map(item => {
        let kode = '-', nama = '-', pic = '-';
        if (Array.isArray(item)) {
            kode = item[0] || '-';
            nama = item[1] || '-';
            pic = item[2] || '-';
        } else if (typeof item === 'object' && item !== null) {
            kode = item.kode_barang || item.kode || item.code || '-';
            nama = item.nama_barang || item.nama || item.name || '-';
            pic = item.pic || item.penanggung_jawab || '-';
        }
        return `
            <div class="item-pilihan" onclick="pilihBarang('${escapeJsAttr(kode)}', '${escapeJsAttr(nama)}', '${escapeJsAttr(pic)}')">
                <span class="item-kode">${escapeHtml(kode)}</span>
                <span class="item-nama">${escapeHtml(nama)} (${escapeHtml(pic)})</span>
            </div>
        `;
    }).join('');
}

async function muatUlangMasterBarangManual() {
    const container = document.getElementById('itemListPopup');
    if (container) {
        container.innerHTML = `<div style="padding: 20px; text-align: center; color: #38bdf8; font-size: 13px;"><span class="modern-spinner"></span> Memuat data...</div>`;
    }
    await loadMasterBarang();
    renderList(masterBarang);
}

function pilihBarang(kode, nama, pic) {
    const elKode = document.getElementById('poKode');
    const elNama = document.getElementById('poNama');
    const elPic = document.getElementById('poPic');
    const elTrigger = document.getElementById('triggerModal');
    const elPopup = document.getElementById('popupSearch');

    if (elKode) elKode.value = kode;
    if (elNama) elNama.value = nama;
    if (elPic) elPic.value = pic;
    if (elTrigger) elTrigger.textContent = `${kode} - ${nama}`;
    if (elPopup) elPopup.style.display = 'none';

    stopCameraScanner();
    checkFormValidity();

    if (isLightMascotThemeActive()) {
        window.playStitchSound("tap");
        window.updateStitchSpeech(`Sip! Barang "${nama}" terpilih. Tinggal isi jumlahnya ya! 🐾`);
    }

    setTimeout(() => {
        const submitBtn = document.querySelector('#poSection button[type="submit"]');
        if (submitBtn) submitBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 150);
}

function openRiwayatModal() {
    perbaruiTampilanPeriodeAktif(activePeriodeLabel);
    const modal = document.getElementById('riwayatModal');
    if (modal) modal.style.display = 'flex';
    if (isLightMascotThemeActive()) window.playStitchSound("tap");
    loadRiwayatPOData();
}

function closeRiwayatModal() {
    const modal = document.getElementById('riwayatModal');
    if (modal) modal.style.display = 'none';
}

async function loadRiwayatPOData() {
    const tbody = document.getElementById('modalRiwayatTableBody');
    if (!tbody) return;

    tbody.innerHTML = `<tr><td colspan="6" style="padding: 25px; text-align: center; color: #38bdf8;"><span class="modern-spinner"></span> Memuat seluruh riwayat PO (${escapeHtml(activePeriodeLabel)})...</td></tr>`;

    try {
        const response = await fetch(WEB_APP_URL, {
            method: 'POST',
            body: JSON.stringify({ action: 'getFormPoData', periode: activePeriodeLabel })
        });
        const result = await response.json();

        if (result.status === 'success' && Array.isArray(result.data)) {
            const rows = result.data;
            if (rows.length <= 1) {
                tbody.innerHTML = `<tr><td colspan="6" style="padding: 20px; text-align: center; color: #888;">Belum ada data PO pada ${escapeHtml(activePeriodeLabel)}.</td></tr>`;
                return;
            }

            const formattedRows = [];
            for (let i = 1; i < rows.length; i++) {
                formattedRows.push({
                    rowIndex: i + 1,
                    tanggal: rows[i][0] || '',
                    kode: rows[i][1] || '',
                    nama: rows[i][2] || '',
                    pic: rows[i][3] || '-',
                    jumlah: rows[i][4] || '0'
                });
            }

            formattedRows.reverse();

            const borderRow = isStitchThemeActive() ? '#e0f2fe' : isCatThemeActive() ? '#ffedd5' : '#1e293b';
            const hoverBg = isStitchThemeActive() ? '#f0f9ff' : isCatThemeActive() ? '#fff7ed' : 'rgba(255,255,255,0.03)';

            tbody.innerHTML = formattedRows.map(item => {
                let tanggalStr = item.tanggal;
                if (tanggalStr) {
                    try {
                        const d = new Date(tanggalStr);
                        if (!isNaN(d.getTime())) {
                            tanggalStr = d.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' });
                        }
                    } catch (e) {}
                }

                return `
                    <tr style="border-bottom: 1px solid ${borderRow}; transition: background 0.2s;" onmouseover="this.style.background='${hoverBg}'" onmouseout="this.style.background='transparent'">
                        <td style="padding: 10px; white-space: nowrap; color: #94a3b8;">${escapeHtml(tanggalStr)}</td>
                        <td style="padding: 10px; color: #38bdf8; font-weight: 500;">${escapeHtml(item.kode)}</td>
                        <td style="padding: 10px; color: #f8fafc;">${escapeHtml(item.nama)}</td>
                        <td style="padding: 10px; color: #cbd5e1;">${escapeHtml(item.pic)}</td>
                        <td style="padding: 10px; text-align: right; font-weight: 600; color: #34d399;">${escapeHtml(item.jumlah)}</td>
                        <td class="riwayat-aksi-col">
                            <div class="riwayat-aksi-wrap">
                                <button type="button" class="btn-aksi-icon edit" title="Edit" aria-label="Edit" onclick="persiapkanEdit(${item.rowIndex}, '${escapeJsAttr(item.tanggal)}', '${escapeJsAttr(item.kode)}', '${escapeJsAttr(item.nama)}', '${escapeJsAttr(item.pic)}', '${escapeJsAttr(item.jumlah)}')"><i class="fa-solid fa-pen-to-square"></i></button>
                                <button type="button" class="btn-aksi-icon hapus" title="Hapus" aria-label="Hapus" onclick="hapusDataPO(${item.rowIndex})"><i class="fa-solid fa-trash"></i></button>
                            </div>
                        </td>
                    </tr>
                `;
            }).join('');
        } else {
            tbody.innerHTML = `<tr><td colspan="6" style="padding: 20px; text-align: center; color: #ef4444;">Gagal memuat data dari spreadsheet.</td></tr>`;
        }
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="6" style="padding: 20px; text-align: center; color: #ef4444;">Terjadi kesalahan koneksi internet.</td></tr>`;
    }
}

function persiapkanEdit(rowIndex, tanggal, kode, nama, pic, jumlah) {
    currentEditRowIndex = rowIndex;

    const elTgl = document.getElementById('poTanggal');
    if (elTgl) {
        let parsed = false;
        if (tanggal) {
            const d = new Date(tanggal);
            if (!isNaN(d.getTime())) {
                elTgl.value = formatDateLocal(d);
                parsed = true;
            }
        }
        if (!parsed) elTgl.value = getLocalDateString();
    }

    document.getElementById('poKode').value = kode;
    document.getElementById('poNama').value = nama;
    document.getElementById('poPic').value = pic;
    document.getElementById('poJumlah').value = jumlah;
    document.getElementById('triggerModal').textContent = `${kode} - ${nama}`;

    const btnSubmit = document.getElementById('btnSubmit');
    if (btnSubmit) {
        btnSubmit.innerHTML = "💾 Update Data PO";
        btnSubmit.style.background = "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)";
    }

    if (isLightMascotThemeActive()) {
        window.playStitchSound("tap");
        window.updateStitchSpeech(`Mode edit aktif untuk "${nama}". Silakan ubah lalu simpan! ✏️`);
    }

    closeRiwayatModal();
    checkFormValidity();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function hapusDataPO(rowIndex) {
    const isConfirmed = await showCustomModal({
        title: "Konfirmasi Hapus",
        message: "Apakah kamu yakin ingin menghapus data PO ini dari Form PO & Database_PO secara permanen?",
        type: "warning",
        showCancel: true,
        confirmText: "Ya, Hapus",
        cancelText: "Batal"
    });

    if (!isConfirmed) return;

    const modalBox = document.getElementById('customModalBox');
    const wrapper = document.getElementById('modalContentWrapper');
    const titleEl = document.getElementById('modalTitle');
    const msgEl = document.getElementById('modalMessage');
    const iconContainer = document.getElementById('modalIconContainer');
    const btnConfirm = document.getElementById('modalBtnConfirm');
    const btnCancel = document.getElementById('modalBtnCancel');

    if (titleEl) titleEl.textContent = "Memproses...";
    if (msgEl) msgEl.textContent = "Sedang menghapus data dari server, mohon tunggu sebentar...";

    if (iconContainer) {
        iconContainer.innerHTML = `<i id="modalIcon" class="fa-solid fa-spinner fa-spin" style="color: #38bdf8;"></i>`;
        iconContainer.style.background = "rgba(56, 189, 248, 0.15)";
        iconContainer.style.borderColor = "rgba(56, 189, 248, 0.4)";
        iconContainer.style.color = "#38bdf8";
    }

    if (btnCancel) btnCancel.style.display = "none";
    if (btnConfirm) btnConfirm.style.display = "none";

    if (modalBox) modalBox.style.display = "flex";
    if (wrapper) {
        wrapper.style.transform = "scale(1)";
        wrapper.style.opacity = "1";
    }

    try {
        const response = await fetch(WEB_APP_URL, {
            method: 'POST',
            body: JSON.stringify({ action: 'deletePO', rowIndex: rowIndex, periode: activePeriodeLabel })
        });
        const result = await response.json();

        if (result.status === 'success') {
            if (isLightMascotThemeActive()) window.playStitchSound("success");
            if (titleEl) titleEl.textContent = "Berhasil";
            if (msgEl) msgEl.textContent = "Data PO berhasil dihapus!";
            if (iconContainer) {
                iconContainer.innerHTML = `<i id="modalIcon" class="fa-solid fa-check" style="color: #10b981;"></i>`;
                iconContainer.style.background = "rgba(16, 185, 129, 0.15)";
                iconContainer.style.borderColor = "rgba(16, 185, 129, 0.4)";
                iconContainer.style.color = "#10b981";
            }

            await new Promise(resolve => setTimeout(resolve, 1500));

            if (wrapper) {
                wrapper.style.transform = "scale(0.9)";
                wrapper.style.opacity = "0";
            }
            await new Promise(resolve => setTimeout(resolve, 200));
            if (modalBox) modalBox.style.display = "none";

            loadRiwayatPOData();
        } else {
            if (wrapper) { wrapper.style.transform = "scale(0.9)"; wrapper.style.opacity = "0"; }
            await new Promise(resolve => setTimeout(resolve, 200));
            if (modalBox) modalBox.style.display = "none";

            showCustomModal({
                title: "Gagal",
                message: "Gagal menghapus data: " + result.message,
                type: "error",
                showCancel: false,
                confirmText: "Tutup"
            });
        }
    } catch (err) {
        if (wrapper) { wrapper.style.transform = "scale(0.9)"; wrapper.style.opacity = "0"; }
        await new Promise(resolve => setTimeout(resolve, 200));
        if (modalBox) modalBox.style.display = "none";

        showCustomModal({
            title: "Kesalahan",
            message: "Terjadi kesalahan koneksi saat menghapus data.",
            type: "error",
            showCancel: false,
            confirmText: "Tutup"
        });
    } finally {
        if (btnConfirm) btnConfirm.style.display = "block";
    }
}

function initEventListeners() {
    const triggerModal = document.getElementById('triggerModal');
    const popupSearch = document.getElementById('popupSearch');
    const searchInput = document.getElementById('searchInputPopup');
    const btnCloseModal = document.getElementById('btnCloseModal');
    const btnToggleScanner = document.getElementById('btnToggleScanner');
    const poJumlahInput = document.getElementById('poJumlah');

    if (triggerModal) {
        triggerModal.addEventListener('click', async function() {
            if (popupSearch) popupSearch.style.display = 'flex';
            if (searchInput) searchInput.value = '';
            if (isLightMascotThemeActive()) window.playStitchSound("tap");

            if (!masterBarang || masterBarang.length === 0) {
                renderList([{ kode_barang: '', nama_barang: 'Memuat data dari server...', pic: '' }]);
                await loadMasterBarang();
            }
            renderList(masterBarang);
            if (searchInput) searchInput.focus();
        });
    }

    if (btnCloseModal) {
        btnCloseModal.addEventListener('click', function() {
            if (popupSearch) popupSearch.style.display = 'none';
            if (searchInput) searchInput.value = '';
            stopCameraScanner();
        });
    }

    if (popupSearch) {
        popupSearch.addEventListener('click', function(e) {
            if (e.target === popupSearch) {
                popupSearch.style.display = 'none';
                stopCameraScanner();
            }
        });
    }

    if (btnToggleScanner) {
        btnToggleScanner.addEventListener('click', function() {
            if (!isScannerActive) startCameraScanner();
            else stopCameraScanner();
        });
    }

    if (searchInput) {
        searchInput.addEventListener('input', function() {
            const keyword = this.value.toLowerCase().trim();
            const filtered = masterBarang.filter(item => {
                let namaItem = '', kodeItem = '';
                if (Array.isArray(item)) {
                    kodeItem = (item[0] || '').toString();
                    namaItem = (item[1] || '').toString();
                } else if (typeof item === 'object' && item !== null) {
                    kodeItem = (item.kode_barang || item.kode || item.code || '').toString();
                    namaItem = (item.nama_barang || item.nama || item.name || '').toString();
                }
                return namaItem.toLowerCase().includes(keyword) || kodeItem.toLowerCase().includes(keyword);
            });
            renderList(filtered);
        });
    }

    if (poJumlahInput) {
        poJumlahInput.addEventListener('input', function() { checkFormValidity(); });
    }
}

function checkFormValidity() {
    const kode = document.getElementById('poKode') ? document.getElementById('poKode').value.trim() : '';
    const jumlah = document.getElementById('poJumlah') ? document.getElementById('poJumlah').value.trim() : '';
    const btnSubmit = document.getElementById('btnSubmit');

    if (!btnSubmit) return;

    if (isPeriodeTerkunciTanggal26) {
        btnSubmit.disabled = true;
        btnSubmit.style.opacity = "0.55";
        btnSubmit.style.cursor = "not-allowed";
        btnSubmit.innerHTML = "🔒 Aktifkan Periode Baru Dulu";
        return;
    }

    if (btnSubmit.innerHTML.includes("Aktifkan Periode Baru Dulu")) {
        btnSubmit.innerHTML = currentEditRowIndex !== null ? "💾 Update Data PO" : "Kirim";
    }

    if (kode && kode !== "" && jumlah !== "" && parseInt(jumlah, 10) > 0) {
        btnSubmit.disabled = false;
        btnSubmit.style.opacity = "1";
        btnSubmit.style.cursor = "pointer";
    } else {
        btnSubmit.disabled = true;
        btnSubmit.style.opacity = "0.4";
        btnSubmit.style.cursor = "not-allowed";
    }
}

async function startCameraScanner() {
    const readerDiv = document.getElementById('reader');
    const btnToggleScanner = document.getElementById('btnToggleScanner');
    const titleScanner = document.getElementById('scannerTextTitle');
    if (!readerDiv) return;

    readerDiv.style.display = 'block';
    if (titleScanner) titleScanner.textContent = "🔴 Tutup Scanner";
    if (btnToggleScanner) btnToggleScanner.style.borderColor = '#f59e0b';
    isScannerActive = true;

    if (!html5QrCode) html5QrCode = new Html5Qrcode("reader");

    try {
        if (html5QrCode.isScanning) await html5QrCode.stop();
        await html5QrCode.start(
            { facingMode: "environment" },
            { fps: 10, qrbox: { width: 250, height: 250 } },
            onScanSuccess,
            onScanFailure
        );
    } catch (err) {
        showCustomModal({
            title: "Akses Kamera",
            message: "Tidak dapat mengakses kamera: " + (err.message || err),
            type: "error"
        });
        readerDiv.style.display = 'none';
        if (titleScanner) titleScanner.textContent = "Scan QR";
        if (btnToggleScanner) btnToggleScanner.style.borderColor = '#10b981';
        isScannerActive = false;
    }
}

async function stopCameraScanner() {
    const readerDiv = document.getElementById('reader');
    const btnToggleScanner = document.getElementById('btnToggleScanner');
    const titleScanner = document.getElementById('scannerTextTitle');

    if (html5QrCode) {
        try { if (html5QrCode.isScanning) await html5QrCode.stop(); } catch (err) {}
    }

    if (readerDiv) readerDiv.style.display = 'none';
    if (titleScanner) titleScanner.textContent = "Scan QR";
    if (btnToggleScanner) btnToggleScanner.style.borderColor = '#10b981';
    isScannerActive = false;
}

async function onScanSuccess(decodedText) {
    const found = masterBarang.find(item => {
        let kode = '', nama = '';
        if (Array.isArray(item)) {
            kode = (item[0] || '').toString().trim().toLowerCase();
            nama = (item[1] || '').toString().trim().toLowerCase();
        } else if (typeof item === 'object' && item !== null) {
            kode = (item.kode_barang || item.kode || item.code || '').toString().trim().toLowerCase();
            nama = (item.nama_barang || item.nama || item.name || '').toString().trim().toLowerCase();
        }
        const scan = decodedText.trim().toLowerCase();
        return kode === scan || nama.includes(scan);
    });

    if (found) {
        const kode = Array.isArray(found) ? found[0] : (found.kode_barang || found.kode || found.code || '');
        const nama = Array.isArray(found) ? found[1] : (found.nama_barang || found.nama || found.name || '');
        const pic = Array.isArray(found) ? found[2] : (found.pic || found.penanggung_jawab || '');

        pilihBarang(kode, nama, pic);
        await showCustomModal({
            title: "Scan Berhasil",
            message: `Berhasil memilih barang: ${nama}`,
            type: "success"
        });
    } else {
        const elKode = document.getElementById('poKode');
        const elTrigger = document.getElementById('triggerModal');
        if (elKode) elKode.value = decodedText;
        if (elTrigger) elTrigger.textContent = decodedText;
        stopCameraScanner();
        checkFormValidity();
        if (isLightMascotThemeActive()) window.playStitchSound("tap");
        await showCustomModal({
            title: "Kode Ditemukan",
            message: `Kode terdeteksi: ${decodedText} (Dimasukkan manual)`,
            type: "info"
        });

        setTimeout(() => {
            const submitBtn = document.querySelector('#poSection button[type="submit"]');
            if (submitBtn) submitBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 150);
    }
}

function onScanFailure(error) {}

async function submitPO(e) {
    if (e) e.preventDefault();

    await muatWebAppUrlAktif();
    if (isPeriodeTerkunciTanggal26) {
        const now = new Date();
        const siklusAktif = getSiklusBukaBukuSaatIni(now);
        const kunciLokal = `po_rotasi_done_${siklusAktif}`;
        tampilkanPopupPilihBulanPO({ siklusAktif, kunciLokal, now, isManual: false, isWajibBlocking: true });
        return;
    }

    const btn = document.getElementById('btnSubmit');
    const msg = document.getElementById('poMessage');

    const isEditMode = (currentEditRowIndex !== null);
    const actionType = isEditMode ? 'updatePO' : 'submitPO';

    if (btn) {
        btn.disabled = true;
        btn.style.opacity = "0.7";
        btn.innerHTML = `<span class="modern-spinner"></span>${isEditMode ? 'Memperbarui...' : 'Mengirim...'}`;
    }

    if (msg) {
        msg.style.color = isCatThemeActive() ? "#c2410c" : isStitchThemeActive() ? "#0284c7" : "#38bdf8";
        msg.innerText = isEditMode
            ? `Memperbarui data (${activePeriodeLabel}) di kedua sheet...`
            : `Mengirim data PO ke ${activePeriodeLabel}...`;
    }

    const dataPO = {
        action: actionType,
        rowIndex: currentEditRowIndex,
        periode: activePeriodeLabel,
        tanggal: document.getElementById('poTanggal') ? document.getElementById('poTanggal').value : '',
        kodeBarang: document.getElementById('poKode') ? document.getElementById('poKode').value : '',
        namaBarang: document.getElementById('poNama') ? document.getElementById('poNama').value : '',
        pic: document.getElementById('poPic') ? document.getElementById('poPic').value : '',
        jumlah: document.getElementById('poJumlah') ? document.getElementById('poJumlah').value : ''
    };

    try {
        const response = await fetch(WEB_APP_URL, {
            method: 'POST',
            body: JSON.stringify(dataPO)
        });
        const result = await response.json();

        if (result.status === 'success') {
            if (!isEditMode) {
                const namaStafAktif = localStorage.getItem('po_user') || localStorage.getItem('gudang_staff_name') || dataPO.pic || 'Staf';
                fetch(`${FIREBASE_RTDB_URL}/gudang_nuhsantara/po_history.json`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        pic: namaStafAktif,
                        kode: dataPO.kodeBarang,
                        barang: dataPO.namaBarang,
                        jumlah: dataPO.jumlah,
                        periode: activePeriodeLabel,
                        timestamp: Date.now()
                    })
                }).catch(() => {});
            }

            if (isLightMascotThemeActive()) {
                window.playStitchSound("success");
                if (isEditMode) {
                    window.updateStitchSpeech(
                        isCatThemeActive()
                            ? "Meow! Data PO berhasil diperbarui! 🎉"
                            : "Yeay! Data PO berhasil diperbarui! 🎉"
                    );
                } else {
                    window.updateStitchSpeech(
                        isCatThemeActive()
                            ? "Meow! PO baru Mochi simpan! 🚀"
                            : "Mantap Ohana! PO baru sudah tersimpan! 🚀"
                    );
                }
            }

            if (btn) {
                btn.innerHTML = `✨ Berhasil!`;
                btn.style.backgroundColor = "#10b981";
            }

            if (msg) {
                msg.style.color = "#10b981";
                msg.innerText = isEditMode
                    ? `Data PO (${activePeriodeLabel}) Berhasil Diperbarui!`
                    : `Data PO Berhasil Disimpan ke ${activePeriodeLabel}!`;
            }

            await new Promise(resolve => setTimeout(resolve, 800));
            resetFormPoKeAwal();
        } else {
            if (isLightMascotThemeActive()) {
                window.playStitchSound("warn");
                window.updateStitchSpeech("Waduh gagal simpan, coba cek lagi datanya ya bro!");
            }
            await showCustomModal({
                title: "Gagal",
                message: "Gagal: " + result.message,
                type: "error"
            });
            if (btn) {
                btn.innerHTML = isEditMode ? "💾 Update Data PO" : "Kirim";
                btn.disabled = false;
                btn.style.opacity = "1";
            }
        }

        setTimeout(() => { if (msg) msg.innerText = ""; }, 3000);
    } catch (err) {
        if (isLightMascotThemeActive()) {
            window.playStitchSound("warn");
            window.updateStitchSpeech("Koneksi internet terputus sebentar, coba kirim ulang ya!");
        }
        if (msg) {
            msg.style.color = "#ef4444";
            msg.innerText = "Terjadi kendala koneksi internet!";
        }
        if (btn) {
            btn.innerHTML = isEditMode ? "💾 Update Data PO" : "Kirim";
            btn.disabled = false;
            btn.style.opacity = "1";
        }
    } finally {
        checkFormValidity();
    }
}

function initRobotAnimation() {
    const usernameInput = document.getElementById('username');
    const regUsernameInput = document.getElementById('regUsername');
    const passwordInput = document.getElementById('password');
    const regPasswordInput = document.getElementById('regPassword');
    const robotContainer = document.getElementById('robotContainer');
    const robotBubble = document.getElementById('robotBubble');

    if (!robotContainer || !robotBubble) return;

    function updateRobotState() {
        setTimeout(() => {
            const activeEl = document.activeElement;
            if (activeEl === passwordInput || activeEl === regPasswordInput) {
                robotContainer.classList.add('password-active');
                robotBubble.textContent = "Waduh, password rahasia! Aku tutup mata ya 🙈";
            } else if (activeEl === usernameInput || activeEl === regUsernameInput) {
                robotContainer.classList.remove('password-active');
                robotBubble.textContent = "Halo! Masukkan username atau email kamu ya 👤";
            } else {
                robotContainer.classList.remove('password-active');
                robotBubble.textContent = isCatThemeActive()
                    ? "Meow! Ayo kerja input PO! 🐾✨"
                    : isStitchThemeActive()
                        ? "Aloha! Ohana siap bantu login! 🌺"
                        : "Masukkan akun internal gudang";
            }
        }, 50);
    }

    [usernameInput, regUsernameInput, passwordInput, regPasswordInput].forEach(el => {
        if (!el) return;
        el.addEventListener('focus', updateRobotState);
        el.addEventListener('blur', updateRobotState);
    });
}

function togglePasswordVisibility(inputId = 'password', iconId = 'eyeIconToggle') {
    const passwordInput = document.getElementById(inputId);
    const eyeIconToggle = document.getElementById(iconId);
    if (!passwordInput || !eyeIconToggle) return;

    const isPassword = passwordInput.getAttribute('type') === 'password';
    passwordInput.setAttribute('type', isPassword ? 'text' : 'password');
    eyeIconToggle.className = isPassword ? "fa-solid fa-eye" : "fa-solid fa-eye-slash";
}

function handleLogout() {
    localStorage.removeItem('po_user');
    localStorage.removeItem('po_login_date');
    tampilkanLogin();
}

function tambahJumlah(angka) {
    const inputJumlah = document.getElementById('poJumlah');
    if (!inputJumlah) return;
    const nilaiSekarang = parseInt(inputJumlah.value, 10) || 0;
    inputJumlah.value = nilaiSekarang + Number(angka || 0);
    if (isLightMascotThemeActive()) window.playStitchSound("tap");
    checkFormValidity();
}

// =========================================================================
// 🔔 POP-UP BANNER REKAP HARIAN DI DALAM APLIKASI
// =========================================================================
async function cekRekapOtomatis() {
    const namaPicLogin = localStorage.getItem('po_user') || localStorage.getItem('gudang_staff_name') || "";
    if (!namaPicLogin) return;

    const kemarin = new Date();
    kemarin.setDate(kemarin.getDate() - 1);
    const tanggalKemarin = formatDateLocal(kemarin);
    const tanggalKemarinFormatted = kemarin.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

    const kunciKemarin = `banner_rekap_shown_${tanggalKemarin}_${namaPicLogin}`;
    if (localStorage.getItem(kunciKemarin)) return;

    try {
        let totalPO = 0;
        try {
            const response = await fetch(`${WEB_APP_URL}?action=getRekap&pic=${encodeURIComponent(namaPicLogin)}&tanggal=${tanggalKemarin}`);
            const hasil = await response.json();
            if (hasil.status === "success" && typeof hasil.totalPO === 'number') {
                totalPO = hasil.totalPO;
            }
        } catch (e) {
            console.log("Skip getRekap Apps Script:", e);
        }

        const startYesterday = new Date(kemarin.getFullYear(), kemarin.getMonth(), kemarin.getDate(), 0, 0, 0).getTime();
        const endYesterday = new Date(kemarin.getFullYear(), kemarin.getMonth(), kemarin.getDate(), 23, 59, 59, 999).getTime();

        const historyRes = await fetch(`${FIREBASE_RTDB_URL}/gudang_nuhsantara/login_history.json?t=${Date.now()}`);
        const historyData = await historyRes.json() || {};
        const loginList = [];

        Object.values(historyData).forEach(item => {
            if (!item || !item.timestamp) return;
            const ts = Number(item.timestamp);
            const itemName = (item.name || "").toLowerCase();
            const targetName = namaPicLogin.toLowerCase();

            if ((itemName.includes(targetName) || targetName.includes(itemName)) && ts >= startYesterday && ts <= endYesterday) {
                const d = new Date(ts);
                const jamStr = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                loginList.push({
                    ts,
                    jam: `${jamStr} WIB`,
                    modul: item.modul || 'Aplikasi'
                });
            }
        });

        loginList.sort((a, b) => a.ts - b.ts);

        tampilkanBannerRekapHarian({
            nama: namaPicLogin,
            tanggalLabel: tanggalKemarinFormatted,
            loginList: loginList,
            totalPO: totalPO,
            storageKey: kunciKemarin
        });
    } catch (err) {
        console.error("Gagal memuat rekap otomatis:", err);
    }
}

function tampilkanBannerRekapHarian({ nama, tanggalLabel, loginList, totalPO, storageKey }) {
    const existing = document.getElementById('bannerRekapHarianModal');
    if (existing) existing.remove();

    const isCat = isCatThemeActive();
    const isStitch = isStitchThemeActive();
    const isLight = isCat || isStitch;

    const cardBg = isCat
        ? 'linear-gradient(145deg, #fffdf9, #ffedd5)'
        : isStitch
            ? 'linear-gradient(145deg, #ffffff, #e0f2fe)'
            : 'linear-gradient(145deg, #0f172a, #1e293b)';
    const cardBorder = isCat ? '#fdba74' : isStitch ? '#7dd3fc' : 'rgba(56, 189, 248, 0.45)';
    const titleColor = isCat ? '#c2410c' : isStitch ? '#0369a1' : '#fff';
    const textColor = isCat ? '#431407' : isStitch ? '#334155' : '#cbd5e1';
    const accentColor = isCat ? '#ea580c' : isStitch ? '#0284c7' : '#38bdf8';
    const listBoxBg = isCat ? '#fff7ed' : isStitch ? '#f0f9ff' : 'rgba(2, 6, 23, 0.65)';
    const listBoxBorder = isCat ? '#fed7aa' : isStitch ? '#bae6fd' : '#334155';
    const fontStack = isLight
        ? "'Fredoka', 'Nunito', 'Comic Sans MS', cursive, sans-serif"
        : "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif";

    let listHtml = "";
    if (loginList.length > 0) {
        listHtml = loginList.map(log => `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 6px 8px; border-bottom: 1px solid ${isCat ? '#ffedd5' : isStitch ? '#e0f2fe' : 'rgba(255,255,255,0.06)'}; font-size: 11px;">
                <span style="color: ${textColor};">📅 ${escapeHtml(log.jam)}</span>
                <span style="color: ${accentColor}; font-weight: 600;">${escapeHtml(log.modul)}</span>
                <span style="color: #10b981; font-size: 10px;">🟢 Masuk</span>
            </div>
        `).join('');
    } else {
        listHtml = `<div style="padding: 10px; text-align: center; color: #64748b; font-size: 11px;">Tidak ada riwayat sesi login tercatat kemarin.</div>`;
    }

    const modal = document.createElement('div');
    modal.id = 'bannerRekapHarianModal';
    modal.style.cssText = `
        position: fixed; inset: 0; background: rgba(7, 11, 20, 0.85);
        backdrop-filter: blur(10px); display: flex; justify-content: center;
        align-items: center; z-index: 2147483647; padding: 18px; box-sizing: border-box;
        font-family: ${fontStack};
    `;

    modal.innerHTML = `
        <div style="background: ${cardBg}; border: 1.5px solid ${cardBorder}; border-radius: 20px; width: 100%; max-width: 420px; padding: 24px 20px; box-shadow: 0 25px 60px rgba(0,0,0,0.45); color: ${titleColor};">
            <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 14px; border-bottom: 1px solid ${listBoxBorder}; padding-bottom: 12px;">
                <div style="width: 42px; height: 42px; background: rgba(56, 189, 248, 0.15); border: 1px solid ${accentColor}; border-radius: 12px; display: flex; justify-content: center; align-items: center; color: ${accentColor}; font-size: 18px; flex-shrink: 0;">
                    <i class="fa-solid fa-clipboard-check"></i>
                </div>
                <div>
                    <h3 style="margin: 0; font-size: 15px; font-weight: 700; color: ${titleColor};">REKAP AKTIVITAS KEMARIN</h3>
                    <div style="font-size: 11px; color: ${accentColor};">${escapeHtml(tanggalLabel)}</div>
                </div>
            </div>

            <p style="font-size: 12.5px; color: ${textColor}; margin: 0 0 14px 0; line-height: 1.5;">
                Halo <b style="color: ${accentColor};">${escapeHtml(nama)}</b>, berikut catatan kehadiran aplikasi dan produktivitas PO kamu kemarin:
            </p>

            <div style="background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(16, 185, 129, 0.35); border-radius: 12px; padding: 12px 14px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center;">
                <div style="font-size: 12px; color: ${textColor};">
                    <i class="fa-solid fa-file-invoice" style="color: #10b981; margin-right: 6px;"></i> Total Input PO Kemarin
                </div>
                <div style="font-size: 16px; font-weight: 800; color: #10b981; font-family: ${isLight ? fontStack : 'monospace'};">
                    ${totalPO} Kali
                </div>
            </div>

            <div style="font-size: 11px; font-weight: 700; color: #64748b; margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.5px;">
                <i class="fa-solid fa-clock-rotate-left"></i> Riwayat Sesi Login (${loginList.length}x)
            </div>
            <div style="background: ${listBoxBg}; border: 1px solid ${listBoxBorder}; border-radius: 10px; max-height: 165px; overflow-y: auto; margin-bottom: 18px; font-family: ${isLight ? fontStack : 'monospace'};">
                ${listHtml}
            </div>

            <button type="button" id="btnConfirmRekapHarian" style="width: 100%; background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%); border: 1px solid #38bdf8; color: #fff; padding: 12px; border-radius: 10px; font-weight: 700; font-size: 12.5px; cursor: pointer; box-shadow: 0 4px 15px rgba(2, 132, 199, 0.4);">
                ✔ MENGERTI, MULAI KERJA HARI INI
            </button>
        </div>
    `;

    document.body.appendChild(modal);

    document.getElementById('btnConfirmRekapHarian').addEventListener('click', () => {
        localStorage.setItem(storageKey, 'true');
        if (isLightMascotThemeActive()) window.playStitchSound("tap");
        modal.remove();
    });
}

// ==========================================
// 🔔 MODAL PAKSA IZIN NOTIFIKASI & REGISTRASI FCM TOKEN
// ==========================================
async function registerFCMTokenToServer(tokenValue) {
    const currentUser = localStorage.getItem('po_user');
    if (!tokenValue || !currentUser) return;

    try {
        await fetch(WEB_APP_URL, {
            method: 'POST',
            body: JSON.stringify({ action: 'saveFCMToken', user: currentUser, token: tokenValue })
        });
    } catch (err) {}
}

function checkAndForceNotification() {
    if (!("Notification" in window)) return;

    if (Notification.permission === "granted" || localStorage.getItem("gudang_notif_allowed") === "true") {
        let deviceToken = localStorage.getItem("gudang_device_token");
        if (!deviceToken) {
            deviceToken = "token_" + Math.random().toString(36).substring(2) + "_" + Date.now();
            localStorage.setItem("gudang_device_token", deviceToken);
        }
        registerFCMTokenToServer(deviceToken);
        return;
    }

    showForceNotificationModal();
}

function showForceNotificationModal() {
    let modal = document.getElementById('forceNotificationModal');

    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'forceNotificationModal';
        modal.style.cssText = `
            position: fixed; top: 0; left: 0; width: 100%; height: 100%;
            background: rgba(15, 23, 42, 0.95); display: flex; justify-content: center;
            align-items: center; z-index: 999999; padding: 20px; box-sizing: border-box;
            backdrop-filter: blur(8px);
        `;
        modal.innerHTML = `
            <div style="background: linear-gradient(145deg, #1e293b, #0f172a); border: 1px solid rgba(56, 189, 248, 0.3); padding: 30px 25px; border-radius: 20px; max-width: 380px; width: 100%; text-align: center; color: #fff; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.5);">
                <div style="width: 60px; height: 60px; background: rgba(56, 189, 248, 0.15); border: 1px solid rgba(56, 189, 248, 0.4); border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 16px auto; font-size: 26px; color: #38bdf8;">
                    <i class="fa-solid fa-bell"></i>
                </div>
                <h3 style="margin-bottom: 12px; font-size: 20px; font-weight: 700; color: #f8fafc;">Aktifkan Notifikasi</h3>
                <p style="font-size: 13px; color: #94a3b8; margin-bottom: 25px; line-height: 1.5;">
                    Mohon aktifkan izin notifikasi agar kamu bisa menerima rekap harian PO dan informasi penting dari Gudang Nuhsantara secara tepat waktu.
                </p>
                <button id="btnAllowNotif" style="
                    background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; border: none; padding: 14px 20px;
                    border-radius: 12px; font-weight: 600; font-size: 15px; width: 100%; cursor: pointer;
                    box-shadow: 0 4px 12px rgba(16, 185, 129, 0.4);
                ">
                    Izinkan Notifikasi Sekarang
                </button>
            </div>
        `;
        document.body.appendChild(modal);
    } else {
        modal.style.display = 'flex';
    }

    document.getElementById('btnAllowNotif').onclick = async () => {
        try {
            const permission = await Notification.requestPermission();
            if (permission === "granted") {
                localStorage.setItem("gudang_notif_allowed", "true");
                modal.style.display = 'none';

                let deviceToken = localStorage.getItem("gudang_device_token");
                if (!deviceToken) {
                    deviceToken = "token_" + Math.random().toString(36).substring(2) + "_" + Date.now();
                    localStorage.setItem("gudang_device_token", deviceToken);
                }
                registerFCMTokenToServer(deviceToken);
            } else {
                await showCustomModal({
                    title: "Izin Ditolak",
                    message: "Aplikasi memerlukan izin notifikasi agar dapat digunakan oleh tim gudang!",
                    type: "error"
                });
            }
        } catch (error) {}
    };
}

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./firebase-messaging-sw.js').catch(() => {});
    });
}
