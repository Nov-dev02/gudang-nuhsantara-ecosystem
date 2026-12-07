let WEB_APP_URL = "https://script.google.com/macros/s/AKfycbwMxaPzNaYATNn-zMyx36NvjYQ1iwjwKYbmpezRMxE_OYWUd-JveOUbFGVMApS1ZZDdvw/exec";
const FIREBASE_RTDB_URL = "https://gudang-nuhsantara-auth-default-rtdb.asia-southeast1.firebasedatabase.app";
const PO_CONFIG_FIREBASE_PATH = `${FIREBASE_RTDB_URL}/gudang_nuhsantara/config/po_web_app.json`;
const CURRENT_APP_VERSION = "v1.2.4";
const PO_THEME_STORAGE_KEY = "gudang_po_theme";
const KEAMANAN_LOGIN_SEEN_KEY = "gudang_po_keamanan_login_v1";

// 🧪 MODE TES SIMULASI TUTUP BUKU TGL 6 DESEMBER 2026 -> BUKA BUKU TGL 7
// Setelah selesai tes, ubah kembali angka 7 di bawah ini menjadi 26!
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
            line-height: 1.5;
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
                    <strong style="color:#fca5a5; display:block; font-size:12.5px;">INPUT PO DIKUNCI SEMENTARA (TUTUP BUKU TGL ${tglTutup})</strong>
                    <span>Hari ini sudah memasuki periode baru (<b>${escapeHtml(rekomendasi.label)}</b>), tetapi sistem masih aktif di <b>${escapeHtml(activePeriodeLabel)}</b>. Aktifkan periode baru dulu agar PO tidak masuk ke bulan lalu.</span>
                </div>
            </div>
            <button type="button" onclick="bukaPopupGantiPeriodeManual(event)" style="
                background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
                color: #fff;
                border: none;
                border-radius: 8px;
                padding: 9px 12px;
                font-size: 12px;
                font-weight: 700;
                cursor: pointer;
                width: 100%;
                box-shadow: 0 4px 12px rgba(239, 68, 68, 0.35);
            ">
                <i class="fa-solid fa-calendar-check" style="margin-right:6px;"></i>Aktifkan ${escapeHtml(rekomendasi.label)} Sekarang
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

    // Hapus flag lokal lama agar popup wajib tetap muncul sampai cycleId Firebase ter-update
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
    // Pastikan overlay selalu muncul di atas splash screen & elemen lain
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

            // Badge BARU lebih tegas, kontras tinggi, berbentuk pill solid
            const badgeRekom = isRekom
                ? `<span style="
                    display: inline-block;
                    margin-top: 4px;
                    padding: 2px 7px;
                    font-size: 9px;
                    font-weight: 900;
                    letter-spacing: 0.7px;
                    text-transform: uppercase;
                    color: #ffffff;
                    background: linear-gradient(135deg, #10b981 0%, #059669 100%);
                    border: 1px solid #6ee7b7;
                    border-radius: 999px;
                    box-shadow: 0 2px 6px rgba(16, 185, 129, 0.45);
                    line-height: 1.1;
                ">BARU</span>`
                : "";

            const ekstraHighlightRekom = (isRekom && !isSelected)
                ? "border: 1.5px solid #10b981 !important; box-shadow: 0 0 0 1px rgba(16, 185, 129, 0.25);"
                : "";

            return `
                <button type="button"
                    class="po-month-chip ${isSelected ? "is-selected" : ""}"
                    data-month-key="${escapeHtml(item.key)}"
                    title="${escapeHtml(item.label)}"
                    style="display:flex; flex-direction:column; align-items:center; justify-content:center; ${ekstraHighlightRekom}">
                    <span>${shortName}</span>${badgeRekom}
                </button>
            `;
        }).join("");
    };

    const noticeWajibHtml = wajibGanti
        ? `
            <div style="background: rgba(245, 158, 11, 0.14); border: 1px solid rgba(245, 158, 11, 0.45); border-radius: 10px; padding: 10px 12px; margin-bottom: 12px; font-size: 11.5px; line-height: 1.45; color: ${isLight ? '#92400e' : '#fde68a'}; text-align: left;">
                <strong style="display:block; margin-bottom:2px;">⚠️ Tutup Buku Tgl ${tglTutup} Selesai — Wajib Pindah Periode</strong>
                Periode aktif saat ini masih <b>${escapeHtml(activePeriodeLabel)}</b>. Pilih &amp; aktifkan <b>${escapeHtml(rekomendasi.label)}</b> sekarang agar data PO tidak masuk ke bulan sebelumnya.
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

            <div class="po-month-grid" id="poMonthChipGrid">
                ${renderGridButtons()}
            </div>

            <div id="errRotasiPeriodePO" class="po-periode-picker-err"></div>

            <div class="po-periode-picker-foot">
                ${wajibGanti ? "" : `
                    <button type="button" id="btnNantiRotasiPO" class="po-periode-btn-secondary">
                        ${isManual ? "Batal" : "Nanti"}
                    </button>
                `}
                <button type="button" id="btnAktifkanPeriodePO" class="po-periode-btn-primary" style="${wajibGanti ? 'width:100%;' : ''}">
                    Aktifkan ${escapeHtml(rekomendasi.label)} &amp; Refresh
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
            btnSimpan.innerHTML = `Aktifkan ${escapeHtml(itemDipilih.label)} &amp; Refresh`;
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

        // Tampilkan layar loading penuh saat proses pindah bulan berjalan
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
            btnSimpan.innerHTML = `Aktifkan ${escapeHtml(dipilih.label)} &amp; Refresh`;
        }
    };
}
