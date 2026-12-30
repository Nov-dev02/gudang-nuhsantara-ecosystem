let WEB_APP_URL = "https://script.google.com/macros/s/AKfycbwMxaPzNaYATNn-zMyx36NvjYQ1iwjwKYbmpezRMxE_OYWUd-JveOUbFGVMApS1ZZDdvw/exec";
const FIREBASE_RTDB_URL = "https://gudang-nuhsantara-auth-default-rtdb.asia-southeast1.firebasedatabase.app";
const PO_CONFIG_FIREBASE_PATH = `${FIREBASE_RTDB_URL}/gudang_nuhsantara/config/po_web_app.json`;
const CURRENT_APP_VERSION = "v1.2.5";
const PO_THEME_STORAGE_KEY = "gudang_po_theme";
const KEAMANAN_LOGIN_SEEN_KEY = "gudang_po_keamanan_login_v1";

// ==========================================
// 🔐 ROLE & HAK AKSES UI (DEVELOPER / SUPERADMIN / ADMIN)
// ==========================================
const ROLE_DEVELOPER_USERS = ["novan", "novan arifki"];
const ROLE_SUPERADMIN_USERS = ["erika"];

function normalisasiRolePo(roleRaw, nameRaw = "") {
    const r = String(roleRaw || "").trim().toLowerCase();
    const n = String(nameRaw || "").trim().toLowerCase();

    if (r === "developer" || r === "dev" || ROLE_DEVELOPER_USERS.some(u => n.includes(u))) {
        return "developer";
    }
    if (r === "superadmin" || r === "super admin" || ROLE_SUPERADMIN_USERS.some(u => n.includes(u))) {
        return "superadmin";
    }
    return "admin";
}

function getCurrentUserRole() {
    const savedRole = localStorage.getItem("po_role") || "";
    const savedName = localStorage.getItem("po_user") || localStorage.getItem("gudang_staff_name") || "";
    return normalisasiRolePo(savedRole, savedName);
}

function isWaPoAllowedForCurrentRole() {
    const role = getCurrentUserRole();
    return role === "developer" || role === "superadmin";
}

window.applyRolePermissionsUI = function() {
    const role = getCurrentUserRole();
    const bolehWa = role === "developer" || role === "superadmin";

    const badgeEl = document.getElementById("poRoleBadgeLabel");
    if (badgeEl) {
        badgeEl.textContent = role.toUpperCase();
        badgeEl.setAttribute("data-role", role.toUpperCase());
        badgeEl.classList.remove("role-developer", "role-superadmin", "role-admin");
        badgeEl.classList.add(`role-${role}`);
    }

    document.querySelectorAll('[data-role-wa-po="true"]').forEach(el => {
        if (!bolehWa) {
            el.classList.add("hidden");
            el.style.display = "none";
            if ("disabled" in el) el.disabled = true;
        } else {
            el.style.display = "";
            if ("disabled" in el) el.disabled = false;
        }
    });

    if (bolehWa) {
        mulaiPollingBatchWaPo();
    } else {
        clearInterval(waPoPollTimer);
        waPoPollTimer = null;
        waPoBatchCache = [];
        waPoBatchMetaCache = null;
        sinkronTombolWaPoUI();
    }
};

// ==========================================
// 📱 WHATSAPP ADMIN GUDANG BESAR (SHARED BATCH FIREBASE + STATUS TERKIRIM)
// ==========================================
const WA_ADMIN_GUDANG_BESAR = "6283164760478";
const WA_PO_BATCH_STORAGE_KEY = "gudang_po_wa_batch_v1";
const WA_PO_BATCH_FIREBASE_ROOT = `${FIREBASE_RTDB_URL}/gudang_nuhsantara/wa_po_batch`;
const WA_PO_META_FIREBASE_ROOT = `${FIREBASE_RTDB_URL}/gudang_nuhsantara/wa_po_batch_meta`;

let waPoBatchCache = [];
let waPoBatchMetaCache = null;
let waPoPollTimer = null;

function getWaBatchBucketKey(tanggal = getLocalDateString(), periode = activePeriodeLabel) {
    const tgl = String(tanggal || getLocalDateString()).replace(/[^0-9-]/g, "");
    const per = String(periode || "PO")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");
    return `${tgl}__${per || "default"}`;
}

function formatJamPendek(ts) {
    if (!ts) return "";
    const d = new Date(Number(ts));
    if (Number.isNaN(d.getTime())) return "";
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
}

function bacaBatchWaPoLocal() {
    try {
        const raw = JSON.parse(localStorage.getItem(WA_PO_BATCH_STORAGE_KEY) || "[]");
        return Array.isArray(raw) ? raw : [];
    } catch (e) {
        return [];
    }
}

function simpanBatchWaPoLocal(list) {
    try {
        localStorage.setItem(WA_PO_BATCH_STORAGE_KEY, JSON.stringify(list));
    } catch (e) {}
}

function bacaBatchWaPo() {
    return Array.isArray(waPoBatchCache) ? waPoBatchCache : [];
}

function sinkronTombolWaPoUI() {
    const box = document.getElementById("waPoActionBox");
    const textEl = document.getElementById("btnKirimWaAdminText");
    if (!box) return;

    if (!isWaPoAllowedForCurrentRole()) {
        box.classList.add("hidden");
        box.style.display = "none";
        return;
    }

    const today = getLocalDateString();
    const list = bacaBatchWaPo().filter(x => x.tanggal === today && x.periode === activePeriodeLabel);

    if (list.length > 0) {
        box.classList.remove("hidden");
        box.style.display = "";

        if (textEl) {
            const ops = [...new Set(list.map(x => x.operator).filter(Boolean))];
            const opInfo = ops.length > 1 ? ` • ${ops.length} staf` : "";
            const meta = waPoBatchMetaCache;
            const sudahTerkirim = meta && meta.sentBy && meta.sentAt;
            const lastItemTs = list.reduce((max, it) => Math.max(max, Number(it.createdAt) || 0), 0);
            const adaItemBaruSetelahKirim = sudahTerkirim && lastItemTs > Number(meta.sentAt);

            if (sudahTerkirim && !adaItemBaruSetelahKirim) {
                const jam = formatJamPendek(meta.sentAt);
                textEl.textContent = `Terkirim oleh ${meta.sentBy}${jam ? ` (${jam})` : ""} — ${list.length} item`;
            } else if (adaItemBaruSetelahKirim) {
                textEl.textContent = `Kirim PO Baru (${list.length} item${opInfo})`;
            } else {
                textEl.textContent = `Kirim PO ke WA Admin (${list.length} item${opInfo})`;
            }
        }
    } else {
        box.classList.add("hidden");
    }
}

async function sinkronBatchWaPoDariFirebase() {
    if (!isWaPoAllowedForCurrentRole()) {
        waPoBatchCache = [];
        waPoBatchMetaCache = null;
        sinkronTombolWaPoUI();
        return [];
    }

    const today = getLocalDateString();
    const bucketKey = getWaBatchBucketKey(today, activePeriodeLabel);

    try {
        const [itemsRes, metaRes] = await Promise.all([
            fetch(`${WA_PO_BATCH_FIREBASE_ROOT}/${encodeURIComponent(bucketKey)}.json?t=${Date.now()}`, { cache: "no-store" }),
            fetch(`${WA_PO_META_FIREBASE_ROOT}/${encodeURIComponent(bucketKey)}.json?t=${Date.now()}`, { cache: "no-store" })
        ]);

        if (!itemsRes.ok) throw new Error("Gagal ambil batch WA Firebase");

        const data = await itemsRes.json();
        const meta = metaRes.ok ? await metaRes.json() : null;

        const list = data && typeof data === "object"
            ? Object.entries(data)
                .map(([fbKey, item]) => ({ ...(item || {}), _fbKey: fbKey }))
                .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
            : [];

        waPoBatchCache = list;
        waPoBatchMetaCache = meta && typeof meta === "object" ? meta : null;
        simpanBatchWaPoLocal(list);
        sinkronTombolWaPoUI();
        return list;
    } catch (e) {
        const fallback = bacaBatchWaPoLocal().filter(x => x.tanggal === today && x.periode === activePeriodeLabel);
        waPoBatchCache = fallback;
        sinkronTombolWaPoUI();
        return fallback;
    }
}

function mulaiPollingBatchWaPo() {
    clearInterval(waPoPollTimer);
    sinkronBatchWaPoDariFirebase();
    waPoPollTimer = setInterval(() => {
        if (document.visibilityState === "visible") {
            sinkronBatchWaPoDariFirebase();
        }
    }, 6000);
}

async function tambahKeBatchWaPo(dataPO) {
    const today = dataPO.tanggal || getLocalDateString();
    const periode = dataPO.periode || activePeriodeLabel;
    const bucketKey = getWaBatchBucketKey(today, periode);

    const entry = {
        tanggal: today,
        periode,
        kode: dataPO.kodeBarang || "-",
        nama: dataPO.namaBarang || "-",
        pic: dataPO.pic || "-",
        jumlah: dataPO.jumlah || 0,
        operator: dataPO.operator || "-",
        createdAt: Date.now()
    };

    const localNext = bacaBatchWaPoLocal().filter(x => x.tanggal === today && x.periode === periode);
    localNext.push(entry);
    simpanBatchWaPoLocal(localNext);

    if (periode === activePeriodeLabel && today === getLocalDateString()) {
        waPoBatchCache = localNext;
        sinkronTombolWaPoUI();
    }

    try {
        await fetch(`${WA_PO_BATCH_FIREBASE_ROOT}/${encodeURIComponent(bucketKey)}.json`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(entry)
        });
        if (periode === activePeriodeLabel && today === getLocalDateString()) {
            await sinkronBatchWaPoDariFirebase();
        }
    } catch (e) {
        console.log("Gagal simpan batch WA ke Firebase, tersimpan lokal:", e);
    }
}

async function kirimPoKeAdminWA() {
    if (!isWaPoAllowedForCurrentRole()) {
        showCustomModal({
            title: "Akses Dibatasi",
            message: "Fitur kirim WA Admin Gudang Besar hanya untuk role Developer & SuperAdmin.",
            type: "warning"
        });
        return;
    }

    const today = getLocalDateString();
    const bucketKey = getWaBatchBucketKey(today, activePeriodeLabel);
    const latestList = await sinkronBatchWaPoDariFirebase();
    const list = latestList.filter(x => x.tanggal === today && x.periode === activePeriodeLabel);

    if (!list.length) {
        await showCustomModal({
            title: "Batch Kosong",
            message: "Belum ada PO gabungan untuk dikirim ke WA Admin Gudang Besar.",
            type: "info"
        });
        return;
    }

    const pengirim = localStorage.getItem("po_user") || localStorage.getItem("gudang_staff_name") || "Admin";
    const meta = waPoBatchMetaCache;
    const lastItemTs = list.reduce((max, it) => Math.max(max, Number(it.createdAt) || 0), 0);

    if (meta && meta.sentBy && meta.sentAt && lastItemTs <= Number(meta.sentAt)) {
        const jam = formatJamPendek(meta.sentAt);
        const tetapKirim = await showCustomModal({
            title: "Batch Sudah Pernah Dikirim",
            message: `Gabungan PO ini sudah dikirim oleh ${meta.sentBy}${jam ? ` pada jam ${jam}` : ""}. Yakin ingin kirim ulang ke WA Admin?`,
            type: "warning",
            showCancel: true,
            confirmText: "Ya, Kirim Ulang",
            cancelText: "Batal"
        });
        if (!tetapKirim) return;
    }

    const first = list[0];
    const operators = [...new Set(list.map(x => x.operator).filter(Boolean))];
    const lines = [
        "Halo Admin Gudang Besar, berikut gabungan daftar PO baru:",
        `Periode: ${first.periode}`,
        `Tanggal: ${first.tanggal}`,
        `Input oleh: ${operators.join(", ") || "-"}`,
        ""
    ];

    list.forEach((item, idx) => {
        lines.push(`${idx + 1}. [${item.kode}] ${item.nama} — ${item.jumlah} (PIC: ${item.pic} | Input: ${item.operator || "-"})`);
    });

    const sentPayload = {
        sentBy: pengirim,
        sentAt: Date.now(),
        itemCount: list.length
    };
    waPoBatchMetaCache = sentPayload;
    sinkronTombolWaPoUI();

    fetch(`${WA_PO_META_FIREBASE_ROOT}/${encodeURIComponent(bucketKey)}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sentPayload)
    }).catch(() => {});

    const url = `https://wa.me/${WA_ADMIN_GUDANG_BESAR}?text=${encodeURIComponent(lines.join("\n"))}`;
    window.open(url, "_blank", "noopener,noreferrer");
}

async function resetBatchWaPo() {
    if (!isWaPoAllowedForCurrentRole()) return;

    const yakin = await showCustomModal({
        title: "Reset Batch WA Gabungan",
        message: `Bersihkan antrean WA gabungan (${activePeriodeLabel}) untuk semua staf?`,
        type: "warning",
        showCancel: true,
        confirmText: "Ya, Reset",
        cancelText: "Batal"
    });
    if (!yakin) return;

    const today = getLocalDateString();
    const bucketKey = getWaBatchBucketKey(today, activePeriodeLabel);

    const sisaLocal = bacaBatchWaPoLocal().filter(x => !(x.tanggal === today && x.periode === activePeriodeLabel));
    simpanBatchWaPoLocal(sisaLocal);
    waPoBatchCache = [];
    waPoBatchMetaCache = null;
    sinkronTombolWaPoUI();

    try {
        await Promise.all([
            fetch(`${WA_PO_BATCH_FIREBASE_ROOT}/${encodeURIComponent(bucketKey)}.json`, { method: "DELETE" }),
            fetch(`${WA_PO_META_FIREBASE_ROOT}/${encodeURIComponent(bucketKey)}.json`, { method: "DELETE" })
        ]);
    } catch (e) {}
}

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

    sinkronTombolWaPoUI();
}

async function refreshDataPeriodeAktif({ resetForm = true } = {}) {
    if (resetForm) {
        resetFormPoKeAwal();
    }

    masterBarang = [];
    const masterPromise = typeof loadMasterBarang === "function" ? loadMasterBarang() : Promise.resolve();
    const waPromise = isWaPoAllowedForCurrentRole() ? sinkronBatchWaPoDariFirebase() : Promise.resolve();

    const riwayatModal = document.getElementById("riwayatModal");
    const isRiwayatOpen = riwayatModal && window.getComputedStyle(riwayatModal).display !== "none";
    const riwayatPromise = (isRiwayatOpen && typeof loadRiwayatPOData === "function")
        ? loadRiwayatPOData()
        : Promise.resolve();

    await Promise.allSettled([masterPromise, waPromise, riwayatPromise]);
}

function getSiklusBukaBukuSaatIni(dateObj = new Date()) {
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, "0");
    return `${year}-${month}-26`;
}

function getRekomendasiPeriodeBulan(dateObj = new Date()) {
    const tanggal = dateObj.getDate();
    let idxBulan = dateObj.getMonth();
    if (tanggal >= 26) {
        idxBulan = (idxBulan + 1) % 12;
    }
    return DAFTAR_PERIODE_PO_BULANAN[idxBulan] || DAFTAR_PERIODE_PO_BULANAN[0];
}

function evaluasiKunciPeriodeTanggal26(cfg = null, dateObj = new Date()) {
    const tanggalHariIni = dateObj.getDate();
    if (tanggalHariIni < 26) {
        isPeriodeTerkunciTanggal26 = false;
        return false;
    }

    const siklusAktif = getSiklusBukaBukuSaatIni(dateObj);
    const rekomendasi = getRekomendasiPeriodeBulan(dateObj);

    const serverCycle = cfg?.cycleId || activeCycleIdServer || "";
    const serverLabel = String(cfg?.label || activePeriodeLabel || "").trim().toUpperCase();
    const serverUrl = cfg?.url || WEB_APP_URL;

    const sudahCocokSiklus =
        (serverCycle === siklusAktif && isValidAppsScriptExecUrl(serverUrl)) ||
        (serverLabel === rekomendasi.label.toUpperCase() && isValidAppsScriptExecUrl(serverUrl));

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
                    <strong style="color:#fca5a5; display:block; font-size:12.5px;">INPUT PO DIKUNCI SEMENTARA (TUTUP BUKU TGL 25)</strong>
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

    if (tanggalHariIni < 26) {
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

function tampilkanPopupPilihBulanPO({ siklusAktif, kunciLokal, now = new Date(), isManual = false, isWajibBlocking = false }) {
    const existing = document.getElementById("modalRotasiPeriodePO");
    if (existing) existing.remove();

    const wajibGanti = Boolean(isWajibBlocking || (!isManual && isPeriodeTerkunciTanggal26));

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

    const renderGridButtons = () => {
        return DAFTAR_PERIODE_PO_BULANAN.map(item => {
            const isSelected = item.key === selectedKey;
            const isRekom = item.key === rekomendasi.key;
            const shortName = escapeHtml(item.label.replace(/^PO\s+/i, ""));
            const badgeRekom = (wajibGanti && isRekom)
                ? `<span class="po-month-badge-baru">BARU</span>`
                : "";
            return `
                <button type="button"
                    class="po-month-chip ${isSelected ? "is-selected" : ""}"
                    data-month-key="${escapeHtml(item.key)}"
                    title="${escapeHtml(item.label)}">
                    <span class="po-month-chip-inner">
                        <span class="po-month-chip-label">${shortName}</span>
                        ${badgeRekom}
                    </span>
                </button>
            `;
        }).join("");
    };

    const noticeWajibHtml = wajibGanti
        ? `
            <div style="background: rgba(245, 158, 11, 0.14); border: 1px solid rgba(245, 158, 11, 0.45); border-radius: 10px; padding: 10px 12px; margin-bottom: 12px; font-size: 11.5px; line-height: 1.45; color: ${isLight ? '#92400e' : '#fde68a'}; text-align: left;">
                <strong style="display:block; margin-bottom:2px;">⚠️ Tutup Buku Tgl 25 Selesai — Wajib Pindah Periode</strong>
                Periode aktif saat ini masih <b>${escapeHtml(activePeriodeLabel)}</b>. Pilih &amp; aktifkan <b>${escapeHtml(rekomendasi.label)}</b> sekarang agar data PO tidak masuk ke bulan sebelumnya.
            </div>
        `
        : "";

    modal.innerHTML = `
        <style>
            #modalRotasiPeriodePO .po-month-chip {
                display: flex;
                align-items: center;
                justify-content: center;
                min-height: 46px;
                padding: 6px 8px;
                box-sizing: border-box;
            }
            #modalRotasiPeriodePO .po-month-chip-inner {
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                gap: 2px;
                line-height: 1.15;
            }
            #modalRotasiPeriodePO .po-month-badge-baru {
                display: inline-block;
                font-size: 9px;
                font-weight: 800;
                color: #10b981;
                letter-spacing: 0.4px;
            }
        </style>
        <div class="po-periode-picker-card">
            <div class="po-periode-picker-head">
                <div class="po-periode-picker-icon">
                    <i class="fa-solid ${wajibGanti ? 'fa-lock' : 'fa-calendar-check'}"></i>
                </div>
                <div class="po-periode-picker-titles">
                    <h3>${wajibGanti ? "Wajib Aktifkan Periode Baru" : isManual ? "Pilih Periode PO" : "Buka Buku PO Baru"}</h3>
                    <span>${wajibGanti ? `Tutup buku tgl 25 → buka ${escapeHtml(rekomendasi.label)}` : isManual ? "Klik bulan lalu aktifkan" : "Tutup buku tgl 25 → buka tgl 26"}</span>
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

        try {
            const operator = localStorage.getItem("po_user") || localStorage.getItem("gudang_staff_name") || "Tim Gudang";
            const urlAktif = hasValidExec ? dipilih.url.trim() : WEB_APP_URL;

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

            if (isLight && typeof window.playStitchSound === "function") {
                window.playStitchSound("success");
            }
            modal.remove();

            await refreshDataPeriodeAktif({ resetForm: true });

            const catatanLink = hasValidExec
                ? "tersinkron ke seluruh perangkat tim gudang dan data sudah di-refresh!"
                : `label periode diperbarui (link /exec ${dipilih.label} di script.js belum diisi, memakai endpoint aktif saat ini) dan data sudah di-refresh.`;

            await showCustomModal({
                title: "Periode Aktif Diperbarui",
                message: `${dipilih.label} sekarang aktif — ${catatanLink}`,
                type: hasValidExec ? "success" : "info"
            });
        } catch (err) {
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

    const avatarBtn = document.getElementById('poStitchAvatar');
    if (avatarBtn) {
        avatarBtn.addEventListener('click', () => {
            window.playStitchSound("tap");
            window.updateStitchSpeech();
            if (typeof window.pindahPosisiStitchDiKotak === "function") {
                window.pindahPosisiStitchDiKotak();
            }
        });
    }
}

// ==========================================
// 🔑 SWITCH TAB LOGIN / DAFTAR AKUN
// ==========================================
function switchAuthMode(mode) {
    currentAuthMode = mode === "register" ? "register" : "login";

    const tabLogin = document.getElementById("tabBtnLogin");
    const tabRegister = document.getElementById("tabBtnRegister");
    const loginForm = document.getElementById("loginForm");
    const registerForm = document.getElementById("registerForm");
    const heading = document.getElementById("authHeadingTitle");
    const subtitle = document.getElementById("authSubtitle");
    const bubble = document.getElementById("robotBubble");

    const loginErr = document.getElementById("loginError");
    const regErr = document.getElementById("registerError");
    if (loginErr) loginErr.textContent = "";
    if (regErr) regErr.textContent = "";

    if (currentAuthMode === "register") {
        tabLogin?.classList.remove("is-active");
        tabRegister?.classList.add("is-active");
        if (loginForm) {
            loginForm.classList.add("hidden");
            loginForm.style.display = "none";
        }
        if (registerForm) {
            registerForm.classList.remove("hidden");
            registerForm.style.display = "block";
        }
        if (heading) heading.textContent = "Daftar Akun";
        if (subtitle) subtitle.textContent = "Buat akun baru langsung di sistem gudang (tanpa spreadsheet)";
        if (bubble) {
            bubble.textContent = isCatThemeActive()
                ? "Meow! Isi data akun barumu ya 🐱"
                : isStitchThemeActive()
                    ? "Aloha! Daftar akun baru dulu yuk 🌺"
                    : "Buat akun internal gudang";
        }
    } else {
        tabRegister?.classList.remove("is-active");
        tabLogin?.classList.add("is-active");
        if (registerForm) {
            registerForm.classList.add("hidden");
            registerForm.style.display = "none";
        }
        if (loginForm) {
            loginForm.classList.remove("hidden");
            loginForm.style.display = "block";
        }
        if (heading) heading.textContent = "Login Gudang";
        if (subtitle) subtitle.textContent = "Silakan masuk menggunakan username/email dan password";
        if (bubble) {
            bubble.textContent = isCatThemeActive()
                ? "Meow! Mochi siap bantu kerja PO! 🐾✨"
                : isStitchThemeActive()
                    ? "Aloha! Ohana siap bantu login! 🌺"
                    : "Masukkan akun internal gudang";
        }
    }
}

async function hashPassword(password) {
    const msgBuffer = new TextEncoder().encode(String(password || ""));
    const hashBuffer = await crypto.subtle.digest("SHA-256", msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
}

function sanitizeUsernameKey(username) {
    return String(username || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, "_");
}

function encodeEmailKey(email) {
    return String(email || "")
        .trim()
        .toLowerCase()
        .replace(/\./g, ",")
        .replace(/[^a-z0-9,@_-]/g, "_");
}

// ==========================================
// 🔑 REGISTER AKUN BARU KE FIREBASE RTDB
// ==========================================
async function handleRegister() {
    const nama = (document.getElementById("regNama")?.value || "").trim();
    const username = (document.getElementById("regUsername")?.value || "").trim();
    const email = (document.getElementById("regEmail")?.value || "").trim().toLowerCase();
    const password = document.getElementById("regPassword")?.value || "";
    const errorEl = document.getElementById("registerError");
    const btnRegister = document.getElementById("btnRegister");

    if (errorEl) errorEl.textContent = "";

    if (!nama || !username || !email || !password) {
        if (errorEl) errorEl.textContent = "Semua field pendaftaran wajib diisi.";
        return;
    }

    if (/\s/.test(username)) {
        if (errorEl) errorEl.textContent = "Username tidak boleh mengandung spasi.";
        return;
    }

    if (password.length < 6) {
        if (errorEl) errorEl.textContent = "Password minimal 6 karakter.";
        return;
    }

    const userKey = sanitizeUsernameKey(username);
    const emailKey = encodeEmailKey(email);

    if (btnRegister) {
        btnRegister.disabled = true;
        btnRegister.innerHTML = `<span class="modern-spinner"></span>Mendaftarkan...`;
    }

    try {
        const [existingUserRes, existingEmailRes] = await Promise.all([
            fetch(`${FIREBASE_AUTH_CONFIG.databaseURL}/users/${encodeURIComponent(userKey)}.json`),
            fetch(`${FIREBASE_AUTH_CONFIG.databaseURL}/user_emails/${encodeURIComponent(emailKey)}.json`)
        ]);

        const existingUser = await existingUserRes.json();
        const existingEmail = await existingEmailRes.json();

        if (existingUser) {
            if (errorEl) errorEl.textContent = "Username sudah terdaftar. Gunakan username lain.";
            return;
        }
        if (existingEmail) {
            if (errorEl) errorEl.textContent = "Email sudah terdaftar. Gunakan email lain atau login.";
            return;
        }

        const passwordHash = await hashPassword(password);
        const now = Date.now();
        const roleAwal = normalisasiRolePo("admin", nama);

        const userPayload = {
            nama,
            username: userKey,
            email,
            passwordHash,
            role: roleAwal,
            createdAt: now,
            updatedAt: now
        };

        const saveRes = await fetch(`${FIREBASE_AUTH_CONFIG.databaseURL}/users/${encodeURIComponent(userKey)}.json`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(userPayload)
        });

        if (!saveRes.ok) {
            throw new Error("Gagal menyimpan akun ke Firebase");
        }

        await fetch(`${FIREBASE_AUTH_CONFIG.databaseURL}/user_emails/${encodeURIComponent(emailKey)}.json`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username: userKey, email, createdAt: now })
        });

        await showCustomModal({
            title: "Pendaftaran Berhasil",
            message: `Akun <b>${escapeHtml(nama)}</b> (${escapeHtml(userKey)}) berhasil dibuat. Silakan login sekarang.`,
            type: "success"
        });

        document.getElementById("registerForm")?.reset();
        switchAuthMode("login");
        const loginUserInput = document.getElementById("username");
        if (loginUserInput) loginUserInput.value = userKey;
        document.getElementById("password")?.focus();
    } catch (err) {
        console.error("Register error:", err);
        if (errorEl) errorEl.textContent = "Gagal mendaftar akun. Periksa koneksi internet Anda.";
    } finally {
        if (btnRegister) {
            btnRegister.disabled = false;
            btnRegister.innerHTML = "Daftar Sekarang";
        }
    }
}

// ==========================================
// 🔑 LOGIN MANDIRI FIREBASE RTDB (TANPA SPREADSHEET)
// ==========================================
async function handleLogin() {
    const identifier = (document.getElementById("username")?.value || "").trim();
    const password = document.getElementById("password")?.value || "";
    const errorEl = document.getElementById("loginError");
    const btnLogin = document.getElementById("btnLogin");

    if (errorEl) errorEl.textContent = "";

    if (!identifier || !password) {
        if (errorEl) errorEl.textContent = "Username/email dan password wajib diisi.";
        return;
    }

    if (btnLogin) {
        btnLogin.disabled = true;
        btnLogin.innerHTML = `<span class="modern-spinner"></span>Memeriksa akun...`;
    }

    try {
        let userRecord = null;
        let resolvedUsername = sanitizeUsernameKey(identifier);

        if (identifier.includes("@")) {
            const emailKey = encodeEmailKey(identifier);
            const mapRes = await fetch(`${FIREBASE_AUTH_CONFIG.databaseURL}/user_emails/${encodeURIComponent(emailKey)}.json`);
            const mapData = await mapRes.json();
            if (mapData && mapData.username) {
                resolvedUsername = sanitizeUsernameKey(mapData.username);
            }
        }

        const userRes = await fetch(`${FIREBASE_AUTH_CONFIG.databaseURL}/users/${encodeURIComponent(resolvedUsername)}.json`);
        userRecord = await userRes.json();

        if (!userRecord && !identifier.includes("@")) {
            const allRes = await fetch(`${FIREBASE_AUTH_CONFIG.databaseURL}/users.json`);
            const allUsers = await allRes.json();
            if (allUsers && typeof allUsers === "object") {
                const lowerId = identifier.toLowerCase();
                for (const key of Object.keys(allUsers)) {
                    const u = allUsers[key];
                    if (u && (String(u.email || "").toLowerCase() === lowerId || String(u.username || "").toLowerCase() === lowerId)) {
                        userRecord = u;
                        resolvedUsername = key;
                        break;
                    }
                }
            }
        }

        if (!userRecord) {
            if (errorEl) errorEl.textContent = "Akun tidak ditemukan. Silakan daftar akun terlebih dahulu.";
            return;
        }

        const inputHash = await hashPassword(password);
        const isPasswordValid =
            (userRecord.passwordHash && userRecord.passwordHash === inputHash) ||
            (userRecord.password && userRecord.password === password);

        if (!isPasswordValid) {
            if (errorEl) errorEl.textContent = "Password salah.";
            return;
        }

        const displayName = userRecord.nama || userRecord.username || resolvedUsername;
        const roleFinal = normalisasiRolePo(userRecord.role, displayName);

        localStorage.setItem("po_logged_in", "true");
        localStorage.setItem("po_user", displayName);
        localStorage.setItem("po_username", resolvedUsername);
        localStorage.setItem("po_role", roleFinal);
        localStorage.setItem("gudang_staff_name", displayName);

        window.applyRolePermissionsUI();

        fetch(`${FIREBASE_DB_URL}/gudang_nuhsantara/presence/${encodeURIComponent(resolvedUsername)}.json`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                name: displayName,
                modul: "App PO",
                role: roleFinal,
                loginTime: Date.now(),
                time: Date.now()
            })
        }).catch(() => {});

        showPOSection(displayName);
        await muatWebAppUrlAktif();
        await cekPopupRotasiPeriodeTanggal26();
        loadMasterBarang();
    } catch (err) {
        console.error("Login error:", err);
        if (errorEl) errorEl.textContent = "Terjadi kesalahan saat login. Cek koneksi internet.";
    } finally {
        if (btnLogin) {
            btnLogin.disabled = false;
            btnLogin.innerHTML = "Login";
        }
    }
}

function handleLogout() {
    localStorage.removeItem('po_logged_in');
    localStorage.removeItem('po_user');
    localStorage.removeItem('po_username');
    localStorage.removeItem('po_role');
    localStorage.removeItem('gudang_staff_name');

    if (isScannerActive && html5QrCode) {
        html5QrCode.stop().catch(() => {});
        isScannerActive = false;
        const readerEl = document.getElementById('reader');
        if (readerEl) readerEl.style.display = 'none';
    }

    document.getElementById('poSection').classList.add('hidden');
    document.getElementById('loginSection').classList.remove('hidden');
    switchAuthMode("login");
    const pwdInput = document.getElementById('password');
    if (pwdInput) pwdInput.value = '';
    const errEl = document.getElementById('loginError');
    if (errEl) errEl.textContent = '';

    window.applyRolePermissionsUI();
    tampilkanModalKeamananLogin();
}

function setDynamicGreeting(userName) {
    const greetingEl = document.getElementById('userGreeting');
    if (!greetingEl) return;

    const hour = new Date().getHours();
    let timeGreeting = "Selamat pagi";
    if (hour >= 11 && hour < 15) timeGreeting = "Selamat siang";
    else if (hour >= 15 && hour < 18) timeGreeting = "Selamat sore";
    else if (hour >= 18 || hour < 4) timeGreeting = "Selamat malam";

    if (isCatThemeActive()) {
        greetingEl.textContent = `Meow~ ${timeGreeting}, ${userName}! 🐱`;
    } else if (isStitchThemeActive()) {
        greetingEl.textContent = `Aloha! ${timeGreeting}, ${userName}! 🌺`;
    } else {
        greetingEl.textContent = `Halo, ${userName}!`;
    }
}

function showPOSection(userName) {
    document.getElementById('loginSection').classList.add('hidden');
    document.getElementById('poSection').classList.remove('hidden');
    setDynamicGreeting(userName);
    window.applyRolePermissionsUI();
    perbaruiTampilanPeriodeAktif();
    perbaruiBannerKunciPeriodeUI();
    const today = getLocalDateString();
    const poTanggalEl = document.getElementById('poTanggal');
    if (poTanggalEl && !poTanggalEl.value) {
        poTanggalEl.value = today;
    }
    if (isLightMascotThemeActive()) {
        window.updateStitchSpeech(`Aloha ${userName}! Yuk input PO hari ini 🌺`);
    }
}

function escapeHtml(unsafe) {
    return String(unsafe || '').replace(/[&<>"']/g, function(m) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m];
    });
}

function getLocalDateString() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function updateClock() {
    const now = new Date();
    const timeStr = now.toLocaleTimeString('id-ID', { hour12: false });
    document.querySelectorAll('.real-time-clock').forEach(el => {
        el.textContent = timeStr;
    });
}
setInterval(updateClock, 1000);
updateClock();

function togglePasswordVisibility(inputId, iconId) {
    const pwdInput = document.getElementById(inputId);
    const eyeIcon = document.getElementById(iconId);
    if (!pwdInput) return;

    if (pwdInput.type === 'password') {
        pwdInput.type = 'text';
        if (eyeIcon) {
            eyeIcon.classList.remove('fa-eye-slash');
            eyeIcon.classList.add('fa-eye');
        }
    } else {
        pwdInput.type = 'password';
        if (eyeIcon) {
            eyeIcon.classList.remove('fa-eye');
            eyeIcon.classList.add('fa-eye-slash');
        }
    }
}

function showCustomModal({ title = "Notifikasi", message = "", type = "info", showCancel = false, confirmText = "OK", cancelText = "Batal" }) {
    return new Promise((resolve) => {
        const modalBox = document.getElementById('customModalBox');
        const modalIcon = document.getElementById('modalIcon');
        const modalIconContainer = document.getElementById('modalIconContainer');
        const modalTitle = document.getElementById('modalTitle');
        const modalMessage = document.getElementById('modalMessage');
        const btnConfirm = document.getElementById('modalBtnConfirm');
        const btnCancel = document.getElementById('modalBtnCancel');

        modalTitle.textContent = title;
        modalMessage.innerHTML = message;

        modalIcon.className = 'fa-solid';
        modalIconContainer.style.background = 'rgba(56, 189, 248, 0.1)';
        modalIconContainer.style.borderColor = 'rgba(56, 189, 248, 0.3)';
        modalIcon.style.color = '#38bdf8';

        if (type === 'success') {
            modalIcon.classList.add('fa-circle-check');
            modalIconContainer.style.background = 'rgba(16, 185, 129, 0.15)';
            modalIconContainer.style.borderColor = 'rgba(16, 185, 129, 0.4)';
            modalIcon.style.color = '#10b981';
        } else if (type === 'error') {
            modalIcon.classList.add('fa-circle-xmark');
            modalIconContainer.style.background = 'rgba(239, 68, 68, 0.15)';
            modalIconContainer.style.borderColor = 'rgba(239, 68, 68, 0.4)';
            modalIcon.style.color = '#ef4444';
        } else if (type === 'warning') {
            modalIcon.classList.add('fa-triangle-exclamation');
            modalIconContainer.style.background = 'rgba(245, 158, 11, 0.15)';
            modalIconContainer.style.borderColor = 'rgba(245, 158, 11, 0.4)';
            modalIcon.style.color = '#f59e0b';
        } else {
            modalIcon.classList.add('fa-circle-info');
        }

        btnConfirm.textContent = confirmText;
        btnCancel.textContent = cancelText;
        btnCancel.style.display = showCancel ? 'block' : 'none';

        modalBox.style.display = 'flex';
        setTimeout(() => modalBox.style.opacity = '1', 10);

        const cleanup = () => {
            modalBox.style.opacity = '0';
            setTimeout(() => { modalBox.style.display = 'none'; }, 250);
            btnConfirm.removeEventListener('click', onConfirm);
            btnCancel.removeEventListener('click', onCancel);
        };

        const onConfirm = () => { cleanup(); resolve(true); };
        const onCancel = () => { cleanup(); resolve(false); };

        btnConfirm.addEventListener('click', onConfirm);
        btnCancel.addEventListener('click', onCancel);
    });
}

function loadMasterBarang() {
    if (!WEB_APP_URL) return;
    fetch(`${WEB_APP_URL}?action=getMasterBarang`)
        .then(res => res.json())
        .then(data => {
            if (Array.isArray(data)) {
                masterBarang = data;
            }
        })
        .catch(err => console.log("Gagal memuat master barang:", err));
}

function openSearchModal() {
    const popup = document.getElementById('popupSearch');
    const searchInput = document.getElementById('searchInputPopup');
    popup.style.display = 'flex';
    searchInput.value = '';
    renderBarangList('');
    searchInput.focus();
}

function closeSearchModal() {
    document.getElementById('popupSearch').style.display = 'none';
}

function renderBarangList(query) {
    const container = document.getElementById('itemListPopup');
    container.innerHTML = '';

    const filtered = masterBarang.filter(item => {
        const kode = String(item.kode || '').toLowerCase();
        const nama = String(item.nama || '').toLowerCase();
        const q = query.toLowerCase();
        return kode.includes(q) || nama.includes(q);
    });

    if (filtered.length === 0) {
        container.innerHTML = '<div style="padding:12px;text-align:center;color:#94a3b8;">Barang tidak ditemukan</div>';
        return;
    }

    filtered.forEach(item => {
        const div = document.createElement('div');
        div.className = 'item-pilihan';
        div.innerHTML = `
            <span class="item-kode">${escapeHtml(item.kode)}</span>
            <span class="item-nama">${escapeHtml(item.nama)}</span>
        `;
        div.onclick = () => selectBarang(item);
        container.appendChild(div);
    });
}

function selectBarang(item) {
    document.getElementById('poKode').value = item.kode || '';
    document.getElementById('poNama').value = item.nama || '';
    document.getElementById('poPic').value = item.pic || '';
    document.getElementById('triggerModal').textContent = `${item.kode} - ${item.nama}`;
    closeSearchModal();
    checkFormValidity();
}

function tambahJumlah(val) {
    const input = document.getElementById('poJumlah');
    const current = parseInt(input.value, 10) || 0;
    input.value = current + val;
    checkFormValidity();
}

function checkFormValidity() {
    const kode = document.getElementById('poKode').value.trim();
    const nama = document.getElementById('poNama').value.trim();
    const jumlah = parseInt(document.getElementById('poJumlah').value, 10);
    const btnSubmit = document.getElementById('btnSubmit');

    if (isPeriodeTerkunciTanggal26) {
        btnSubmit.disabled = true;
        btnSubmit.style.opacity = '0.5';
        return;
    }

    const isValid = kode && nama && jumlah > 0;
    btnSubmit.disabled = !isValid;
    btnSubmit.style.opacity = isValid ? '1' : '0.6';
}

function toggleScanner() {
    if (isPeriodeTerkunciTanggal26) {
        const rekomendasi = getRekomendasiPeriodeBulan(new Date());
        showCustomModal({
            title: "Periode Terkunci",
            message: `Aktifkan dulu <b>${escapeHtml(rekomendasi.label)}</b> sebelum scan atau input PO baru.`,
            type: "warning"
        });
        return;
    }

    const readerDiv = document.getElementById('reader');
    const titleSpan = document.getElementById('scannerTextTitle');

    if (!isScannerActive) {
        readerDiv.style.display = 'block';
        titleSpan.textContent = 'Tutup Scanner';

        html5QrCode = new Html5Qrcode("reader");
        html5QrCode.start(
            { facingMode: "environment" },
            { fps: 10, qrbox: { width: 220, height: 220 } },
            (decodedText) => {
                handleScannedCode(decodedText);
                toggleScanner();
            },
            () => {}
        ).catch(() => {
            showCustomModal({ title: "Kamera Error", message: "Tidak dapat mengakses kamera.", type: "error" });
            toggleScanner();
        });
        isScannerActive = true;
    } else {
        if (html5QrCode) {
            html5QrCode.stop().then(() => {
                readerDiv.style.display = 'none';
                titleSpan.textContent = 'Scan QR';
                isScannerActive = false;
            }).catch(() => {});
        }
    }
}

function handleScannedCode(code) {
    const cleanCode = String(code || '').trim();
    const found = masterBarang.find(item => String(item.kode || '').trim().toLowerCase() === cleanCode.toLowerCase());
    if (found) {
        selectBarang(found);
        showCustomModal({ title: "QR Terdeteksi", message: `Barang: <b>${escapeHtml(found.nama)}</b>`, type: "success" });
    } else {
        showCustomModal({ title: "Tidak Ditemukan", message: `Kode QR <b>${escapeHtml(cleanCode)}</b> tidak ada di Master.`, type: "warning" });
    }
}

async function submitPO(event) {
    event.preventDefault();

    if (isPeriodeTerkunciTanggal26) {
        const rekomendasi = getRekomendasiPeriodeBulan(new Date());
        await showCustomModal({
            title: "Input PO Dikunci",
            message: `Periode masih <b>${escapeHtml(activePeriodeLabel)}</b>. Silakan aktifkan <b>${escapeHtml(rekomendasi.label)}</b> terlebih dahulu.`,
            type: "warning"
        });
        bukaPopupGantiPeriodeManual(event);
        return;
    }

    const tanggal = document.getElementById('poTanggal').value;
    const kodeBarang = document.getElementById('poKode').value.trim();
    const namaBarang = document.getElementById('poNama').value.trim();
    const pic = document.getElementById('poPic').value.trim();
    const jumlah = parseInt(document.getElementById('poJumlah').value, 10);
    const operator = localStorage.getItem('po_user') || localStorage.getItem('gudang_staff_name') || 'Admin';

    if (!kodeBarang || !namaBarang || !jumlah || jumlah <= 0) {
        showCustomModal({ title: "Data Belum Lengkap", message: "Pilih barang dan isi jumlah PO dengan benar.", type: "warning" });
        return;
    }

    const btnSubmit = document.getElementById('btnSubmit');
    const msgEl = document.getElementById('poMessage');
    btnSubmit.disabled = true;
    const isEditMode = currentEditRowIndex !== null;
    btnSubmit.innerHTML = `<span class="modern-spinner"></span>${isEditMode ? 'Menyimpan...' : 'Mengirim...'}`;
    msgEl.textContent = '';

    const payload = {
        action: isEditMode ? 'editPO' : 'submitPO',
        rowIndex: isEditMode ? currentEditRowIndex : undefined,
        tanggal,
        kodeBarang,
        namaBarang,
        pic,
        jumlah,
        operator,
        periode: activePeriodeLabel
    };

    try {
        const response = await fetch(WEB_APP_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(payload)
        });
        const result = await response.json();

        if (result.status === 'success' || result.success) {
            msgEl.textContent = isEditMode ? 'Data PO berhasil diperbarui!' : 'PO berhasil dikirim!';
            window.playStitchSound("success");
            window.updateStitchSpeech(isEditMode ? "Sip! Edit PO tersimpan 🐾" : "Mantap! PO sudah masuk sistem 🌺");

            if (!isEditMode) {
                await tambahKeBatchWaPo({
                    tanggal,
                    periode: activePeriodeLabel,
                    kodeBarang,
                    namaBarang,
                    pic,
                    jumlah,
                    operator
                });
            }

            await showCustomModal({
                title: isEditMode ? "Berhasil Diperbarui" : "Berhasil Terkirim",
                message: isEditMode
                    ? `Data PO <b>${escapeHtml(kodeBarang)}</b> (${escapeHtml(activePeriodeLabel)}) berhasil diupdate.`
                    : `PO <b>${escapeHtml(kodeBarang)}</b> sebanyak <b>${jumlah}</b> (${escapeHtml(activePeriodeLabel)}) berhasil dikirim.`,
                type: "success"
            });

            resetFormPoKeAwal();

            const riwayatModal = document.getElementById('riwayatModal');
            if (riwayatModal && window.getComputedStyle(riwayatModal).display !== 'none') {
                loadRiwayatPOData();
            }
        } else {
            throw new Error(result.message || 'Gagal menyimpan data PO');
        }
    } catch (err) {
        console.error(err);
        window.playStitchSound("warn");
        msgEl.textContent = '';
        showCustomModal({ title: "Gagal", message: err.message || "Terjadi kesalahan saat mengirim PO.", type: "error" });
    } finally {
        btnSubmit.disabled = false;
        btnSubmit.innerHTML = 'Kirim';
        checkFormValidity();
    }
}

function openRiwayatModal() {
    perbaruiTampilanPeriodeAktif();
    document.getElementById('riwayatModal').style.display = 'flex';
    loadRiwayatPOData();
}

function closeRiwayatModal() {
    document.getElementById('riwayatModal').style.display = 'none';
}

function loadRiwayatPOData() {
    const tbody = document.getElementById('modalRiwayatTableBody');
    perbaruiTampilanPeriodeAktif();
    tbody.innerHTML = '<tr><td colspan="6" class="riwayat-empty-cell">Memuat riwayat PO...</td></tr>';

    fetch(`${WEB_APP_URL}?action=getRiwayatPO`)
        .then(res => res.json())
        .then(data => {
            if (!Array.isArray(data) || data.length === 0) {
                tbody.innerHTML = '<tr><td colspan="6" class="riwayat-empty-cell">Belum ada data riwayat PO.</td></tr>';
                return;
            }

            tbody.innerHTML = '';
            data.forEach((row) => {
                const tr = document.createElement('tr');
                tr.style.borderBottom = '1px solid rgba(255,255,255,0.06)';
                tr.innerHTML = `
                    <td style="padding: 8px 10px; white-space: nowrap;">${escapeHtml(row.tanggal || '-')}</td>
                    <td style="padding: 8px 10px; font-weight: 600; color: #38bdf8;">${escapeHtml(row.kodeBarang || '-')}</td>
                    <td style="padding: 8px 10px;">${escapeHtml(row.namaBarang || '-')}</td>
                    <td style="padding: 8px 10px;">${escapeHtml(row.pic || '-')}</td>
                    <td style="padding: 8px 10px; text-align: right; font-weight: 700;">${escapeHtml(row.jumlah || 0)}</td>
                    <td class="riwayat-aksi-col">
                        <div class="riwayat-aksi-wrap">
                            <button type="button" class="btn-aksi-icon edit" title="Edit PO" aria-label="Edit PO">
                                <i class="fa-solid fa-pen"></i>
                            </button>
                            <button type="button" class="btn-aksi-icon hapus" title="Hapus PO" aria-label="Hapus PO">
                                <i class="fa-solid fa-trash"></i>
                            </button>
                        </div>
                    </td>
                `;

                const btnEdit = tr.querySelector('.btn-aksi-icon.edit');
                const btnHapus = tr.querySelector('.btn-aksi-icon.hapus');

                btnEdit.onclick = () => startEditRiwayatPO(row);
                btnHapus.onclick = () => confirmDeleteRiwayatPO(row);

                tbody.appendChild(tr);
            });
        })
        .catch(() => {
            tbody.innerHTML = '<tr><td colspan="6" class="riwayat-empty-cell" style="color:#f87171;">Gagal memuat riwayat PO.</td></tr>';
        });
}

function startEditRiwayatPO(row) {
    currentEditRowIndex = row.rowIndex;
    document.getElementById('poTanggal').value = row.tanggal || getLocalDateString();
    document.getElementById('poKode').value = row.kodeBarang || '';
    document.getElementById('poNama').value = row.namaBarang || '';
    document.getElementById('poPic').value = row.pic || '';
    document.getElementById('poJumlah').value = row.jumlah || '';
    document.getElementById('triggerModal').textContent = `${row.kodeBarang} - ${row.namaBarang}`;

    const btnSubmit = document.getElementById('btnSubmit');
    btnSubmit.innerHTML = '<i class="fa-solid fa-floppy-disk" style="margin-right:6px;"></i>Simpan Perubahan PO';
    btnSubmit.style.background = 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)';

    closeRiwayatModal();
    checkFormValidity();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function confirmDeleteRiwayatPO(row) {
    const confirmed = await showCustomModal({
        title: "Hapus Data PO",
        message: `Yakin ingin menghapus PO <b>${escapeHtml(row.kodeBarang)}</b> - <b>${escapeHtml(row.namaBarang)}</b> (${escapeHtml(activePeriodeLabel)})?`,
        type: "warning",
        showCancel: true,
        confirmText: "Ya, Hapus",
        cancelText: "Batal"
    });

    if (!confirmed) return;

    try {
        const res = await fetch(WEB_APP_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({
                action: 'deletePO',
                rowIndex: row.rowIndex,
                periode: activePeriodeLabel
            })
        });
        const result = await res.json();
        if (result.status === 'success' || result.success) {
            await showCustomModal({ title: "Terhapus", message: "Data PO berhasil dihapus.", type: "success" });
            loadRiwayatPOData();
        } else {
            throw new Error(result.message || 'Gagal menghapus data PO');
        }
    } catch (err) {
        showCustomModal({ title: "Gagal", message: err.message || "Terjadi kesalahan saat menghapus PO.", type: "error" });
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    initPoThemeSystem();
    window.applyRolePermissionsUI();
    perbaruiTampilanPeriodeAktif();

    document.getElementById('triggerModal')?.addEventListener('click', openSearchModal);
    document.getElementById('btnCloseModal')?.addEventListener('click', closeSearchModal);
    document.getElementById('searchInputPopup')?.addEventListener('input', (e) => renderBarangList(e.target.value));
    document.getElementById('btnToggleScanner')?.addEventListener('click', toggleScanner);
    document.getElementById('poJumlah')?.addEventListener('input', checkFormValidity);

    const isLoggedIn = localStorage.getItem('po_logged_in') === 'true';
    const savedUser = localStorage.getItem('po_user');

    if (isLoggedIn && savedUser) {
        showPOSection(savedUser);
        await muatWebAppUrlAktif();
        await cekPopupRotasiPeriodeTanggal26();
        loadMasterBarang();
    } else {
        switchAuthMode("login");
        document.getElementById('loginSection').classList.remove('hidden');
        window.applyRolePermissionsUI();
        initKeamananLoginModal();
    }
});
