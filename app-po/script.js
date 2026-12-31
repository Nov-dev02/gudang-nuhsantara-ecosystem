let WEB_APP_URL = "https://script.google.com/macros/s/AKfycbwMxaPzNaYATNn-zMyx36NvjYQ1iwjwKYbmpezRMxE_OYWUd-JveOUbFGVMApS1ZZDdvw/exec";
const FIREBASE_RTDB_URL = "https://gudang-nuhsantara-auth-default-rtdb.asia-southeast1.firebasedatabase.app";
const PO_CONFIG_FIREBASE_PATH = `${FIREBASE_RTDB_URL}/gudang_nuhsantara/config/po_web_app.json`;
const CURRENT_APP_VERSION = "v1.2.5";
const PO_THEME_STORAGE_KEY = "gudang_po_theme";
const KEAMANAN_LOGIN_SEEN_KEY = "gudang_po_keamanan_login_v1";
const PO_LOGIN_DATE_STORAGE_KEY = "po_login_date";

// ==========================================
// 🔐 FIREBASE AUTH CONFIG (REGISTER & LOGIN MANDIRI)
// ==========================================
const FIREBASE_AUTH_CONFIG = {
    apiKey: "AIzaSyCOT-wtQZozXJXbwiwEVCAHAbsfAleuZzI",
    authDomain: "gudang-nuhsantara-auth.firebaseapp.com",
    databaseURL: FIREBASE_RTDB_URL
};

// GANTI 2 BARIS INI DENGAN USER BARU YANG KAMU ADD DI FIREBASE AUTH
const PO_FB_SERVICE_EMAIL = "tkreggaevibe@gmail.com";
const PO_FB_SERVICE_PASSWORD = "Tkreggae26";
const PO_FB_TOKEN_STORAGE_KEY = "po_fb_id_token";

async function signInFirebaseServiceAccount() {
    const res = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FIREBASE_AUTH_CONFIG.apiKey}`,
        {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: PO_FB_SERVICE_EMAIL,
                password: PO_FB_SERVICE_PASSWORD,
                returnSecureToken: true
            })
        }
    );
    const data = await res.json();
    if (!res.ok || !data?.idToken) {
        throw new Error(data?.error?.message || "Gagal login Firebase Auth");
    }
    try {
        localStorage.setItem(PO_FB_TOKEN_STORAGE_KEY, data.idToken);
    } catch (e) {}
    return data.idToken;
}

async function getFirebaseAuthToken(forceRefresh = false) {
    try {
        if (!forceRefresh) {
            const cached = localStorage.getItem(PO_FB_TOKEN_STORAGE_KEY) || "";
            if (cached) return cached;
        }
        return await signInFirebaseServiceAccount();
    } catch (e) {
        return "";
    }
}

function appendFirebaseAuthParam(url, token) {
    if (!token) return url;
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}auth=${encodeURIComponent(token)}`;
}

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
        badgeEl.classList.remove("role-developer", "role-superadmin", "role-admin");
        badgeEl.dataset.role = role;

        if (role === "developer") {
            badgeEl.classList.add("role-developer");
            badgeEl.innerHTML = `<i class="fa-solid fa-code"></i> DEVELOPER`;
        } else if (role === "superadmin") {
            badgeEl.classList.add("role-superadmin");
            badgeEl.innerHTML = `<i class="fa-solid fa-crown"></i> SUPERADMIN`;
        } else {
            badgeEl.classList.add("role-admin");
            badgeEl.innerHTML = `<i class="fa-solid fa-shield"></i> ADMIN`;
        }
    }

    document.querySelectorAll('[data-role-wa-po="true"]').forEach(el => {
        if (!bolehWa) {
            el.classList.add("hidden");
            el.style.display = "none";
            if ("disabled" in el) el.disabled = true;
        } else {
            el.classList.remove("hidden");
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

function formatRibuanWaPo(num) {
    const n = Number(num) || 0;
    return n.toLocaleString("id-ID");
}

function formatJamWibWaPo(ts) {
    const d = ts ? new Date(Number(ts)) : new Date();
    if (Number.isNaN(d.getTime())) return "--:-- WIB";
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${hh}:${mm} WIB`;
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
    const badgeEl = document.getElementById("waDraftCountBadge");
    const btnInputWa = document.getElementById("btnInputPoWa");

    if (!isWaPoAllowedForCurrentRole()) {
        if (box) {
            box.classList.add("hidden");
            box.style.display = "none";
        }
        if (btnInputWa) {
            btnInputWa.classList.add("hidden");
            btnInputWa.style.display = "none";
        }
        return;
    }

    const today = getLocalDateString();
    const list = bacaBatchWaPo().filter(x => x.tanggal === today && x.periode === activePeriodeLabel);

    if (badgeEl) badgeEl.textContent = String(list.length);
    if (btnInputWa) {
        btnInputWa.classList.remove("hidden");
        btnInputWa.style.display = "";
    }

    if (!box) return;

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

        const modalWa = document.getElementById("antreanWaModal");
        if (modalWa && window.getComputedStyle(modalWa).display !== "none") {
            renderModalAntreanWa();
        }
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

async function tambahFormKeAntreanWaManual() {
    if (!isWaPoAllowedForCurrentRole()) {
        await showCustomModal({
            title: "Akses Dibatasi",
            message: "Fitur antrean WA Admin Gudang Besar hanya untuk role Developer & SuperAdmin.",
            type: "warning"
        });
        return;
    }

    if (isPeriodeTerkunciTanggal26) {
        await showCustomModal({
            title: "Periode Baru Wajib Diaktifkan",
            message: `Aktifkan ${getRekomendasiPeriodeBulan(new Date()).label} dulu sebelum menambah PO ke antrean WA.`,
            type: "warning"
        });
        bukaPopupGantiPeriodeManual();
        return;
    }

    const tanggal = document.getElementById("poTanggal")?.value || getLocalDateString();
    const kodeBarang = (document.getElementById("poKode")?.value || "").trim();
    const namaBarang = (document.getElementById("poNama")?.value || "").trim();
    const pic = (document.getElementById("poPic")?.value || "").trim();
    const jumlah = parseInt(document.getElementById("poJumlah")?.value || "0", 10);

    if (!kodeBarang || !jumlah || jumlah <= 0) {
        await showCustomModal({
            title: "Data Belum Lengkap",
            message: "Pilih barang dari master dan isi jumlah PO (> 0) dulu sebelum masuk antrean WA.",
            type: "warning"
        });
        return;
    }

    const operator = localStorage.getItem("po_user") || localStorage.getItem("gudang_staff_name") || "Staf Gudang";

    await tambahKeBatchWaPo({
        tanggal,
        kodeBarang,
        namaBarang: namaBarang || kodeBarang,
        pic: pic || "LAINNYA",
        jumlah,
        operator,
        periode: activePeriodeLabel
    });

    const jumlahEl = document.getElementById("poJumlah");
    if (jumlahEl) jumlahEl.value = "";
    checkFormValidity();

    const modalWa = document.getElementById("antreanWaModal");
    if (modalWa && window.getComputedStyle(modalWa).display !== "none") {
        renderModalAntreanWa();
    }

    await showCustomModal({
        title: "Masuk Antrean WA",
        message: `${kodeBarang} (${jumlah} pcs) ditambahkan ke antrean WA Admin (${activePeriodeLabel}).`,
        type: "success"
    });
}

function bukaModalAntreanWa() {
    if (!isWaPoAllowedForCurrentRole()) return;
    const modal = document.getElementById("antreanWaModal");
    if (!modal) return;
    const sub = document.getElementById("antreanWaSubLabel");
    if (sub) sub.textContent = `Periode: ${activePeriodeLabel} • ${getLocalDateString()}`;
    renderModalAntreanWa();
    modal.style.display = "flex";
}

function tutupModalAntreanWa() {
    const modal = document.getElementById("antreanWaModal");
    if (modal) modal.style.display = "none";
}

function renderModalAntreanWa() {
    const tbody = document.getElementById("modalAntreanWaBody");
    if (!tbody) return;

    const today = getLocalDateString();
    const list = bacaBatchWaPo().filter(x => x.tanggal === today && x.periode === activePeriodeLabel);

    if (!list.length) {
        tbody.innerHTML = `<tr><td colspan="5" class="riwayat-empty-cell">Belum ada item di antrean WA hari ini.</td></tr>`;
        return;
    }

    tbody.innerHTML = list.map(item => `
        <tr style="border-bottom: 1px solid rgba(148,163,184,0.12);">
            <td style="padding: 8px 10px; color: #38bdf8; font-weight: 700; white-space: nowrap;">${escapeHtml(item.kode || "-")}</td>
            <td style="padding: 8px 10px;">${escapeHtml(item.nama || "-")}</td>
            <td style="padding: 8px 10px;">${escapeHtml(item.pic || "-")}</td>
            <td style="padding: 8px 10px; text-align: right; font-weight: 700;">${escapeHtml(formatRibuanWaPo(item.jumlah))}</td>
            <td class="riwayat-aksi-col">
                <button type="button" class="btn-aksi-icon hapus" title="Hapus dari antrean WA"
                    onclick="hapusItemBatchWaPo('${escapeJsAttr(item._fbKey || "")}')">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </td>
        </tr>
    `).join("");
}

async function hapusItemBatchWaPo(fbKey) {
    if (!isWaPoAllowedForCurrentRole()) return;
    const today = getLocalDateString();
    const bucketKey = getWaBatchBucketKey(today, activePeriodeLabel);

    const yakin = await showCustomModal({
        title: "Hapus Item Antrean WA",
        message: "Hapus item ini dari antrean WA Admin?",
        type: "warning",
        showCancel: true,
        confirmText: "Ya, Hapus",
        cancelText: "Batal"
    });
    if (!yakin) return;

    waPoBatchCache = waPoBatchCache.filter(it => it._fbKey !== fbKey);
    simpanBatchWaPoLocal(waPoBatchCache);
    if (waPoBatchCache.length === 0) {
        waPoBatchMetaCache = null;
    }
    sinkronTombolWaPoUI();
    renderModalAntreanWa();

    if (fbKey) {
        try {
            await fetch(`${WA_PO_BATCH_FIREBASE_ROOT}/${encodeURIComponent(bucketKey)}/${encodeURIComponent(fbKey)}.json`, {
                method: "DELETE"
            });
            if (waPoBatchCache.length === 0) {
                await fetch(`${WA_PO_META_FIREBASE_ROOT}/${encodeURIComponent(bucketKey)}.json`, { method: "DELETE" });
            }
            await sinkronBatchWaPoDariFirebase();
            renderModalAntreanWa();
        } catch (e) {}
    }
}

function deteksiKategoriWaPo(item) {
    const src = `${item.kode || ""} ${item.nama || ""}`.toUpperCase();
    if (src.includes("FLASHCARD")) return "FLASHCARD LAMA";
    if (src.includes("POSTER") || src.includes("ARTPAPER")) return "POSTER";
    if (src.includes("TOPI")) return "TOPI";
    if (src.includes("MINI-BK") || src.includes("MINI BOOK")) return "MINI BK";
    return String(item.pic || "LAINNYA").toUpperCase();
}

function ringkasNamaVarianWaPo(item) {
    let nama = String(item.nama || item.kode || "-").toUpperCase();
    nama = nama
        .replace(/FLASH\s*CARD\s*EDUKASI\s*ANAK\s*ISI\s*\d+\s*PCS/gi, "")
        .replace(/POSTER\s*EDUKASI\s*BAHAN\s*KERTAS\s*ART\s*PAPER/gi, "")
        .replace(/TOPI\s*ULANG\s*TAHUN\s*TALI\s*KARAKTER/gi, "")
        .replace(/MINI\s*BOOK\s*BALITA\s*BILINGUAL/gi, "")
        .replace(/HURUF\s*/gi, "")
        .replace(/TATA\s*CARA\s*/gi, "")
        .replace(/ANGGOTA\s*TUBUH|ANGT\s*TUBUH/gi, "anggota tubuh")
        .replace(/BUAH\s*&\s*SAYUR/gi, "buah sayur")
        .replace(/HIJAYAH/gi, "hijaiyah")
        .replace(/WUDHU\s*CEWEK/gi, "wudhu cewe")
        .replace(/PEMBAGIAN\s*ANGKA/gi, "pembagian")
        .replace(/DINOSAURUS/gi, "dino")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();

    return nama || String(item.kode || "-").toLowerCase();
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
    const tglParts = String(first.tanggal || "").split("-");
    const tglFormat = tglParts.length === 3 ? `${tglParts[2]}/${tglParts[1]}/${tglParts[0]}` : first.tanggal;
    const jamInput = formatJamWibWaPo(lastItemTs || Date.now());

    const grouped = new Map();
    list.forEach(item => {
        const groupKey = deteksiKategoriWaPo(item);
        if (!grouped.has(groupKey)) grouped.set(groupKey, []);
        grouped.get(groupKey).push(item);
    });

    const lines = [
        "Halo Tim Gudang, mohon diproses pengajuan PO berikut ya.",
        "",
        `Tanggal : ${tglFormat}`,
        `Jam     : ${jamInput}`,
        `Input   : ${operators.join(", ") || "-"}`,
        ""
    ];

    let grandTotal = 0;

    grouped.forEach((items, groupKey) => {
        let subtotal = 0;
        lines.push(`- *${groupKey}:*`);
        items.forEach(item => {
            const qty = Number(item.jumlah) || 0;
            subtotal += qty;
            lines.push(`${ringkasNamaVarianWaPo(item)} : ${formatRibuanWaPo(qty)} pcs`);
        });
        grandTotal += subtotal;
        lines.push(`_Subtotal : ${formatRibuanWaPo(subtotal)} pcs_`);
        lines.push("");
    });

    lines.push(`*Total : ${formatRibuanWaPo(grandTotal)} pcs*`);
    lines.push("Terima kasih.");
    lines.push("");
    lines.push(`_Dikirim otomatis via Sistem PO Gudang Nuhsantara • ${activePeriodeLabel}_`);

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

    const url = `https://wa.me/${WA_ADMIN_GUDANG_BESAR}?text=${encodeURIComponent(lines.join("\n").trim())}`;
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
    renderModalAntreanWa();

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
        const token = await getFirebaseAuthToken(false);
        const cfgUrl = appendFirebaseAuthParam(`${PO_CONFIG_FIREBASE_PATH}?t=${Date.now()}`, token);
        const res = await fetch(cfgUrl);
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
            const payload = JSON.stringify({
                monthKey: dipilih.key,
                label: dipilih.label,
                url: urlAktif,
                cycleId: siklusAktif,
                updatedBy: operator,
                updatedAt: Date.now()
            });

            let token = await getFirebaseAuthToken(false);
            let putRes = await fetch(appendFirebaseAuthParam(PO_CONFIG_FIREBASE_PATH, token), {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: payload
            });

            if (putRes.status === 401) {
                try { localStorage.removeItem(PO_FB_TOKEN_STORAGE_KEY); } catch (e) {}
                token = await getFirebaseAuthToken(true);
                putRes = await fetch(appendFirebaseAuthParam(PO_CONFIG_FIREBASE_PATH, token), {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: payload
                });
            }

            if (!putRes.ok) {
                const errText = await putRes.text().catch(() => "");
                throw new Error(`HTTP ${putRes.status}: ${errText || "Gagal sinkron ke Firebase"}`);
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
            if (errEl) {
                errEl.textContent = `Gagal menyimpan (${err.message || "cek koneksi lalu coba lagi"}).`;
            }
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

    const pickerOverlay = document.getElementById('modalRotasiPeriodePO');
    if (pickerOverlay) {
        pickerOverlay.classList.remove('theme-stitch', 'theme-cat', 'theme-dark');
        pickerOverlay.classList.add(`theme-${resolved}`);
    }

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
            "Udara boleh panas, tapi semangat kerja gudang harus tetap membara!",
            "Jangan lupa minum air putih ya, tetap jaga kesehatan!"
        ];
    } else if (hour >= 15 && hour < 19) {
        waktu = "Sore";
        daftarMotivasi = [
            "Sore hari yang pas untuk menyelesaikan sisa PO dengan tuntas!",
            "Hampir ke penghujung hari, tetap teliti cek setiap kode barang!",
            "Sedikit lagi beres, pertahankan kualitas kerja terbaikmu!"
        ];
    } else {
        waktu = "Malam";
        daftarMotivasi = [
            "Terima kasih atas dedikasinya, jangan lupa istirahat setelah selesai!",
            "Malam yang tenang, semoga semua rekap data hari ini beres sempurna!",
            "Lembur boleh saja, tapi kesehatan tetap nomor satu ya!"
        ];
    }

    const motivasi = daftarMotivasi[Math.floor(Math.random() * daftarMotivasi.length)];
    greetingEl.innerHTML = `Halo, <b>${escapeHtml(username)}</b>! Selamat ${waktu} — ${motivasi}`;
}

function setRobotExpression(state, customMsg = null) {
    const bubble = document.getElementById('robotBubble');
    if (bubble) {
        if (customMsg) {
            bubble.textContent = customMsg;
        } else if (state === 'login') {
            bubble.textContent = isCatThemeActive()
                ? "Meow! Mochi siap bantu login! 🐾"
                : isStitchThemeActive()
                    ? "Aloha! Ohana siap bantu login! 🌺"
                    : "Masukkan akun internal gudang";
        } else if (state === 'register') {
            bubble.textContent = isCatThemeActive()
                ? "Buat akun baru bareng Mochi! 🐱"
                : isStitchThemeActive()
                    ? "Buat akun baru dulu ya! ✨"
                    : "Daftarkan akun staf baru";
        } else if (state === 'loading') {
            bubble.textContent = "Memproses...";
        } else if (state === 'success') {
            bubble.textContent = "Berhasil! Masuk ke sistem...";
        } else if (state === 'error') {
            bubble.textContent = "Data belum sesuai, cek lagi ya!";
        }
    }
}

function switchAuthMode(mode) {
    currentAuthMode = mode === "register" ? "register" : "login";

    const loginForm = document.getElementById("loginForm");
    const registerForm = document.getElementById("registerForm");
    const tabLogin = document.getElementById("tabBtnLogin");
    const tabRegister = document.getElementById("tabBtnRegister");
    const heading = document.getElementById("authHeadingTitle");
    const subtitle = document.getElementById("authSubtitle");
    const loginError = document.getElementById("loginError");
    const registerError = document.getElementById("registerError");

    if (loginError) loginError.textContent = "";
    if (registerError) registerError.textContent = "";

    if (currentAuthMode === "register") {
        if (loginForm) {
            loginForm.classList.add("hidden");
            loginForm.style.display = "none";
        }
        if (registerForm) {
            registerForm.classList.remove("hidden");
            registerForm.style.display = "block";
        }
        if (tabLogin) tabLogin.classList.remove("is-active");
        if (tabRegister) tabRegister.classList.add("is-active");
        if (heading) heading.textContent = "Daftar Akun";
        if (subtitle) subtitle.textContent = "Buat akun baru untuk mengakses Sistem PO Gudang";
        setRobotExpression("register");
    } else {
        if (registerForm) {
            registerForm.classList.add("hidden");
            registerForm.style.display = "none";
        }
        if (loginForm) {
            loginForm.classList.remove("hidden");
            loginForm.style.display = "block";
        }
        if (tabRegister) tabRegister.classList.remove("is-active");
        if (tabLogin) tabLogin.classList.add("is-active");
        if (heading) heading.textContent = "Login Gudang";
        if (subtitle) subtitle.textContent = "Silakan masuk menggunakan username/email dan password";
        setRobotExpression("login");
    }
}

function togglePasswordVisibility(inputId, iconId) {
    const input = document.getElementById(inputId);
    const icon = document.getElementById(iconId);
    if (!input || !icon) return;

    if (input.type === 'password') {
        input.type = 'text';
        icon.classList.remove('fa-eye-slash');
        icon.classList.add('fa-eye');
        setRobotExpression('login', 'Password terlihat!');
    } else {
        input.type = 'password';
        icon.classList.remove('fa-eye');
        icon.classList.add('fa-eye-slash');
        setRobotExpression('login', 'Password disembunyikan');
    }
}

async function sha256Hex(plainText) {
    const encoder = new TextEncoder();
    const data = encoder.encode(plainText);
    const hashBuffer = await crypto.subtle.digest("SHA-256", data);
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
        .replace(/\./g, "_dot_")
        .replace(/@/g, "_at_");
}

async function getFirebaseAuthUsers() {
    const res = await fetch(`${FIREBASE_AUTH_CONFIG.databaseURL}/gudang_nuhsantara/auth_users.json?t=${Date.now()}`);
    if (!res.ok) throw new Error("Gagal membaca database akun");
    const data = await res.json();
    return data && typeof data === "object" ? data : {};
}

async function handleRegister() {
    const namaInput = document.getElementById("regNama");
    const usernameInput = document.getElementById("regUsername");
    const emailInput = document.getElementById("regEmail");
    const passwordInput = document.getElementById("regPassword");
    const errorEl = document.getElementById("registerError");
    const btnRegister = document.getElementById("btnRegister");

    const nama = (namaInput?.value || "").trim();
    const usernameRaw = (usernameInput?.value || "").trim();
    const usernameKey = sanitizeUsernameKey(usernameRaw);
    const email = (emailInput?.value || "").trim().toLowerCase();
    const password = passwordInput?.value || "";

    if (errorEl) errorEl.textContent = "";

    if (!nama || !usernameKey || !email || password.length < 6) {
        if (errorEl) errorEl.textContent = "Lengkapi semua data dan password minimal 6 karakter.";
        setRobotExpression("error");
        return;
    }

    if (btnRegister) {
        btnRegister.disabled = true;
        btnRegister.innerHTML = `<span class="modern-spinner"></span>Mendaftarkan...`;
    }
    setRobotExpression("loading", "Mendaftarkan akun...");

    try {
        const users = await getFirebaseAuthUsers();
        const emailKey = encodeEmailKey(email);

        const existingByUsername = Object.values(users).find(
            u => sanitizeUsernameKey(u.username) === usernameKey
        );
        if (existingByUsername) {
            throw new Error("Username sudah digunakan. Pilih username lain.");
        }

        const existingByEmail = Object.values(users).find(
            u => String(u.email || "").trim().toLowerCase() === email
        );
        if (existingByEmail) {
            throw new Error("Email sudah terdaftar. Silakan login.");
        }

        const passwordHash = await sha256Hex(`${usernameKey}:${password}`);
        const newUser = {
            nama,
            username: usernameKey,
            email,
            emailKey,
            passwordHash,
            role: normalisasiRolePo("staff", nama),
            createdAt: Date.now()
        };

        const createRes = await fetch(
            `${FIREBASE_AUTH_CONFIG.databaseURL}/gudang_nuhsantara/auth_users/${encodeURIComponent(usernameKey)}.json`,
            {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(newUser)
            }
        );

        if (!createRes.ok) {
            throw new Error("Gagal menyimpan akun ke database.");
        }

        setRobotExpression("success", "Akun berhasil dibuat!");

        if (namaInput) namaInput.value = "";
        if (usernameInput) usernameInput.value = "";
        if (emailInput) emailInput.value = "";
        if (passwordInput) passwordInput.value = "";

        switchAuthMode("login");
        const loginUserInput = document.getElementById("username");
        if (loginUserInput) loginUserInput.value = usernameKey;

        await showCustomModal({
            title: "Pendaftaran Berhasil",
            message: `Akun ${nama} (${usernameKey}) sudah terdaftar. Silakan login menggunakan username atau email Anda.`,
            type: "success"
        });
    } catch (err) {
        if (errorEl) errorEl.textContent = err.message || "Gagal mendaftar akun.";
        setRobotExpression("error");
    } finally {
        if (btnRegister) {
            btnRegister.disabled = false;
            btnRegister.innerHTML = "Daftar Sekarang";
        }
    }
}

function handleLogin() {
    const uInput = document.getElementById('username');
    const pInput = document.getElementById('password');
    const u = uInput ? uInput.value.trim() : '';
    const p = pInput ? pInput.value.trim() : '';
    const errEl = document.getElementById('loginError');
    const btnLogin = document.getElementById('btnLogin');

    if (!u || !p) {
        if (errEl) errEl.textContent = "Username/email dan password wajib diisi.";
        setRobotExpression('error');
        return;
    }

    if (errEl) errEl.textContent = "";
    setRobotExpression('loading');
    if (btnLogin) {
        btnLogin.disabled = true;
        btnLogin.innerHTML = `<span class="modern-spinner"></span>Memproses...`;
    }

    (async () => {
        try {
            const users = await getFirebaseAuthUsers();
            const identifier = u.toLowerCase();
            const userKeyCandidate = sanitizeUsernameKey(identifier);

            let foundUser = users[userKeyCandidate] || null;
            if (!foundUser) {
                foundUser = Object.values(users).find(
                    item =>
                        sanitizeUsernameKey(item.username) === userKeyCandidate ||
                        String(item.email || "").trim().toLowerCase() === identifier
                ) || null;
            }

            if (!foundUser || !foundUser.passwordHash) {
                throw new Error("Akun tidak ditemukan. Silakan daftar akun terlebih dahulu.");
            }

            const canonicalUsername = sanitizeUsernameKey(foundUser.username || userKeyCandidate);
            const inputHash = await sha256Hex(`${canonicalUsername}:${p}`);

            if (inputHash !== foundUser.passwordHash) {
                throw new Error("Password salah. Periksa kembali password Anda.");
            }

            const displayName = foundUser.nama || canonicalUsername;
            const resolvedRole = normalisasiRolePo(foundUser.role, `${canonicalUsername} ${displayName}`);

            setRobotExpression('success');
            localStorage.setItem('po_user', displayName);
            localStorage.setItem('po_role', resolvedRole);
            localStorage.setItem('gudang_staff_name', displayName);
            localStorage.setItem('po_auth_provider', 'firebase_auth');
            localStorage.setItem(PO_LOGIN_DATE_STORAGE_KEY, getLocalDateString());

            if (isLightMascotThemeActive()) window.playStitchSound("success");
            tampilkanFormPO(displayName);
        } catch (err) {
            if (errEl) errEl.textContent = err.message || "Gagal login.";
            setRobotExpression('error');
            if (isLightMascotThemeActive()) window.playStitchSound("warn");
        } finally {
            if (btnLogin) {
                btnLogin.disabled = false;
                btnLogin.innerHTML = "Login";
            }
        }
    })();
}

function handleLogout() {
    let temaAktif = 'dark';
    try {
        temaAktif = normalizeThemeValue(
            document.documentElement.getAttribute('data-theme') ||
            localStorage.getItem(PO_THEME_STORAGE_KEY) ||
            'dark'
        );
    } catch (e) {}

    localStorage.removeItem('po_user');
    localStorage.removeItem('po_role');
    localStorage.removeItem('po_auth_provider');
    localStorage.removeItem(PO_LOGIN_DATE_STORAGE_KEY);

    clearInterval(waPoPollTimer);
    waPoPollTimer = null;
    waPoBatchCache = [];
    waPoBatchMetaCache = null;

    const loginSec = document.getElementById('loginSection');
    const poSec = document.getElementById('poSection');
    if (poSec) poSec.classList.add('hidden');
    if (loginSec) loginSec.classList.remove('hidden');

    switchAuthMode('login');
    const pInput = document.getElementById('password');
    const errEl = document.getElementById('loginError');
    if (pInput) pInput.value = '';
    if (errEl) errEl.textContent = '';

    applyPoTheme(temaAktif, false);
    setRobotExpression('login');
    if (isScannerActive) toggleScanner();
}

function tampilkanFormPO(username) {
    const loginSec = document.getElementById('loginSection');
    const poSec = document.getElementById('poSection');
    if (loginSec) loginSec.classList.add('hidden');
    if (poSec) poSec.classList.remove('hidden');

    setDynamicGreeting(username);
    perbaruiTampilanPeriodeAktif(activePeriodeLabel);
    perbaruiBannerKunciPeriodeUI();
    window.applyRolePermissionsUI();

    const poTgl = document.getElementById('poTanggal');
    if (poTgl) poTgl.value = getLocalDateString();

    resetFormPoKeAwal();

    if (isLightMascotThemeActive()) {
        window.updateStitchSpeech(`Halo ${username}! Siap bantu rekap PO hari ini! ✨`);
    }

    if (masterBarang.length === 0) {
        loadMasterBarang();
    }
    cekPopupRotasiPeriodeTanggal26();
}

async function loadMasterBarang() {
    const btnTrigger = document.getElementById('triggerModal');
    if (!btnTrigger) return;
    btnTrigger.innerHTML = `<span class="modern-spinner" style="border-color: rgba(56, 189, 248, 0.3); border-top-color: #38bdf8;"></span>Memuat Master Barang...`;
    btnTrigger.disabled = true;

    try {
        const res = await fetch(`${WEB_APP_URL}?action=getMasterBarang&t=${Date.now()}`);
        const data = await res.json();
        if (data.status === 'success') {
            masterBarang = data.data || [];
            btnTrigger.textContent = '-- Pilih Barang dari Master --';
            btnTrigger.disabled = false;
        } else {
            btnTrigger.textContent = 'Gagal memuat master barang';
        }
    } catch (e) {
        btnTrigger.textContent = 'Error memuat master barang';
    }
}

function openSearchModal() {
    const popup = document.getElementById('popupSearch');
    const input = document.getElementById('searchInputPopup');
    if (popup) popup.style.display = 'flex';
    if (input) {
        input.value = '';
        input.focus();
    }
    renderItemList('');
}

function closeSearchModal() {
    const popup = document.getElementById('popupSearch');
    if (popup) popup.style.display = 'none';
}

function renderItemList(keyword) {
    const container = document.getElementById('itemListPopup');
    if (!container) return;
    const term = keyword.toLowerCase().trim();
    const filtered = masterBarang.filter(item =>
        (item.kode && item.kode.toLowerCase().includes(term)) ||
        (item.nama && item.nama.toLowerCase().includes(term))
    );

    if (filtered.length === 0) {
        container.innerHTML = `<div style="padding: 15px; text-align: center; color: #94a3b8; font-size: 13px;">Barang tidak ditemukan</div>`;
        return;
    }

    container.innerHTML = filtered.map(item => `
        <div class="item-pilihan" onclick="pilihBarang('${escapeJsAttr(item.kode)}', '${escapeJsAttr(item.nama)}', '${escapeJsAttr(item.pic || '')}')">
            <span class="item-kode">${escapeHtml(item.kode)}</span>
            <span class="item-nama">${escapeHtml(item.nama)}</span>
        </div>
    `).join('');
}

function pilihBarang(kode, nama, pic) {
    const elKode = document.getElementById('poKode');
    const elNama = document.getElementById('poNama');
    const elPic = document.getElementById('poPic');
    const btnTrigger = document.getElementById('triggerModal');

    if (elKode) elKode.value = kode;
    if (elNama) elNama.value = nama;
    if (elPic) elPic.value = pic;
    if (btnTrigger) btnTrigger.textContent = `${kode} - ${nama}`;

    closeSearchModal();
    checkFormValidity();
    if (isLightMascotThemeActive()) {
        window.playStitchSound("tap");
        window.updateStitchSpeech(`Sip! ${kode} sudah kepilih. Tinggal isi jumlah PO ya!`);
    }
}

function tambahJumlah(val) {
    const input = document.getElementById('poJumlah');
    if (!input) return;
    const current = parseInt(input.value) || 0;
    input.value = current + val;
    checkFormValidity();
    if (isLightMascotThemeActive()) window.playStitchSound("tap");
}

function checkFormValidity() {
    const elKode = document.getElementById('poKode');
    const elJumlah = document.getElementById('poJumlah');
    const btnSubmit = document.getElementById('btnSubmit');

    if (isPeriodeTerkunciTanggal26 && currentEditRowIndex === null) {
        if (btnSubmit) {
            btnSubmit.disabled = true;
            btnSubmit.style.opacity = '0.5';
            btnSubmit.innerHTML = '<i class="fa-solid fa-lock" style="margin-right:6px;"></i>Periode Baru Wajib Diaktifkan';
        }
        return;
    }

    const valid = elKode && elKode.value.trim() !== '' && elJumlah && parseInt(elJumlah.value) > 0;
    if (btnSubmit) {
        btnSubmit.disabled = !valid;
        btnSubmit.style.opacity = valid ? '1' : '0.6';
        if (currentEditRowIndex !== null) {
            btnSubmit.innerHTML = '<i class="fa-solid fa-floppy-disk" style="margin-right:6px;"></i>Simpan Perubahan PO';
        } else {
            btnSubmit.innerHTML = 'Kirim';
        }
    }
}

function toggleScanner() {
    const readerEl = document.getElementById('reader');
    const titleEl = document.getElementById('scannerTextTitle');
    if (!readerEl) return;

    if (isScannerActive) {
        if (html5QrCode) {
            html5QrCode.stop().then(() => {
                readerEl.style.display = 'none';
                isScannerActive = false;
                if (titleEl) titleEl.textContent = 'Scan QR';
            }).catch(() => {});
        }
    } else {
        readerEl.style.display = 'block';
        if (titleEl) titleEl.textContent = 'Tutup Scanner';
        html5QrCode = new Html5Qrcode("reader");
        html5QrCode.start(
            { facingMode: "environment" },
            { fps: 10, qrbox: { width: 200, height: 200 } },
            (decodedText) => {
                const found = masterBarang.find(item => item.kode && item.kode.toLowerCase() === decodedText.trim().toLowerCase());
                if (found) {
                    pilihBarang(found.kode, found.nama, found.pic || '');
                    toggleScanner();
                    showCustomModal({ title: "Berhasil Scan", message: `Barang ditemukan: ${found.kode} - ${found.nama}`, type: "success" });
                } else {
                    showCustomModal({ title: "Kode Tidak Dikenal", message: `Kode ${decodedText} tidak ada di master barang.`, type: "warning" });
                }
            },
            () => {}
        ).then(() => {
            isScannerActive = true;
        }).catch(err => {
            showCustomModal({ title: "Kamera Gagal", message: "Tidak dapat mengakses kamera: " + err, type: "error" });
            readerEl.style.display = 'none';
        });
    }
}

async function submitPO(e) {
    e.preventDefault();

    const isEditMode = currentEditRowIndex !== null;

    if (!isEditMode && isPeriodeTerkunciTanggal26) {
        await showCustomModal({
            title: "Periode Baru Wajib Diaktifkan",
            message: `Hari ini sudah memasuki siklus buka buku baru (${getRekomendasiPeriodeBulan(new Date()).label}). Aktifkan periode baru terlebih dahulu sebelum mengirim PO.`,
            type: "warning"
        });
        bukaPopupGantiPeriodeManual();
        return;
    }

    const btnSubmit = document.getElementById('btnSubmit');
    const msgEl = document.getElementById('poMessage');
    if (btnSubmit) {
        btnSubmit.disabled = true;
        btnSubmit.innerHTML = `<span class="modern-spinner"></span>${isEditMode ? 'Menyimpan Perubahan...' : 'Mengirim...'}`;
    }

    const dataPO = {
        action: isEditMode ? 'updatePO' : 'submitPO',
        rowIndex: isEditMode ? currentEditRowIndex : undefined,
        tanggal: document.getElementById('poTanggal').value,
        kodeBarang: document.getElementById('poKode').value,
        namaBarang: document.getElementById('poNama').value,
        pic: document.getElementById('poPic').value,
        jumlah: parseInt(document.getElementById('poJumlah').value),
        operator: localStorage.getItem('po_user') || localStorage.getItem('gudang_staff_name') || 'Staf Gudang',
        periode: activePeriodeLabel
    };

    try {
        const res = await fetch(WEB_APP_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(dataPO)
        });
        const result = await res.json();

        if (result.status === 'success') {
            if (!isEditMode) {
                const pencatat = localStorage.getItem('gudang_staff_name') || dataPO.pic || 'Staf';
                const notifPayload = {
                    pesan: `PO Baru oleh ${pencatat}: ${dataPO.jumlah} pcs ${dataPO.namaBarang} (${dataPO.kodeBarang}) - Periode: ${activePeriodeLabel}`,
                    timestamp: Date.now()
                };
                fetch(`${FIREBASE_RTDB_URL}/gudang_nuhsantara/notifications/po_baru.json`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(notifPayload)
                }).catch(() => {});
            }

            if (msgEl) {
                msgEl.textContent = isEditMode ? "Perubahan PO berhasil disimpan!" : "PO berhasil dikirim ke Spreadsheet!";
            }
            if (isLightMascotThemeActive()) {
                window.playStitchSound("success");
                window.updateStitchSpeech(isEditMode ? "Sip! Perubahan PO sudah tersimpan! ✅" : "Mantap! PO sudah tersimpan ke sheet! 🎉");
            }
            await showCustomModal({
                title: isEditMode ? "Perubahan Tersimpan" : "Berhasil",
                message: isEditMode
                    ? `Data PO baris #${currentEditRowIndex} pada ${activePeriodeLabel} berhasil diperbarui!`
                    : `PO ${dataPO.kodeBarang} (${dataPO.jumlah}) berhasil dicatat ke ${activePeriodeLabel}!`,
                type: "success"
            });

            resetFormPoKeAwal();

            const riwayatModal = document.getElementById('riwayatModal');
            if (riwayatModal && window.getComputedStyle(riwayatModal).display !== 'none') {
                loadRiwayatPOData();
            }
        } else {
            throw new Error(result.message || 'Gagal memproses PO');
        }
    } catch (err) {
        if (msgEl) msgEl.textContent = "";
        if (isLightMascotThemeActive()) window.playStitchSound("warn");
        await showCustomModal({ title: "Gagal", message: err.message || "Terjadi kesalahan saat menyimpan PO.", type: "error" });
    } finally {
        checkFormValidity();
    }
}

function openRiwayatModal() {
    const modal = document.getElementById('riwayatModal');
    if (modal) modal.style.display = 'flex';
    perbaruiTampilanPeriodeAktif(activePeriodeLabel);
    loadRiwayatPOData();
}

function closeRiwayatModal() {
    const modal = document.getElementById('riwayatModal');
    if (modal) modal.style.display = 'none';
}

async function loadRiwayatPOData() {
    const tbody = document.getElementById('modalRiwayatTableBody');
    if (!tbody) return;

    perbaruiTampilanPeriodeAktif(activePeriodeLabel);

    tbody.innerHTML = `<tr><td colspan="6" style="padding: 20px; text-align: center; color: #94a3b8;"><span class="modern-spinner"></span>Memuat data ${escapeHtml(activePeriodeLabel)}...</td></tr>`;

    try {
        const res = await fetch(`${WEB_APP_URL}?action=getRiwayatPO&t=${Date.now()}`);
        const data = await res.json();

        if (data.status === 'success' && Array.isArray(data.data) && data.data.length > 0) {
            const rows = data.data.slice().reverse();
            tbody.innerHTML = rows.map(row => {
                const tglRaw = row.tanggal || row.tgl || '-';
                const kode = row.kodeBarang || row.kode || '-';
                const nama = row.namaBarang || row.nama || '-';
                const pic = row.pic || '-';
                const jumlah = row.jumlah || 0;
                const rowIdx = row.rowIndex || row.row || '';

                return `
                    <tr style="border-bottom: 1px solid rgba(148,163,184,0.12);">
                        <td style="padding: 8px 10px; white-space: nowrap;">${escapeHtml(tglRaw)}</td>
                        <td style="padding: 8px 10px; color: #38bdf8; font-weight: 700; white-space: nowrap;">${escapeHtml(kode)}</td>
                        <td style="padding: 8px 10px;">${escapeHtml(nama)}</td>
                        <td style="padding: 8px 10px;">${escapeHtml(pic)}</td>
                        <td style="padding: 8px 10px; text-align: right; font-weight: 700;">${escapeHtml(jumlah)}</td>
                        <td class="riwayat-aksi-col">
                            <div class="riwayat-aksi-wrap">
                                <button type="button" class="btn-aksi-icon edit" title="Edit PO"
                                    onclick="editRiwayatPO(${Number(rowIdx)}, '${escapeJsAttr(tglRaw)}', '${escapeJsAttr(kode)}', '${escapeJsAttr(nama)}', '${escapeJsAttr(pic)}', ${Number(jumlah) || 0})">
                                    <i class="fa-solid fa-pen"></i>
                                </button>
                                <button type="button" class="btn-aksi-icon hapus" title="Hapus PO"
                                    onclick="hapusRiwayatPO(${Number(rowIdx)}, '${escapeJsAttr(kode)}', '${escapeJsAttr(nama)}')">
                                    <i class="fa-solid fa-trash"></i>
                                </button>
                            </div>
                        </td>
                    </tr>
                `;
            }).join('');
        } else {
            tbody.innerHTML = `<tr><td colspan="6" style="padding: 20px; text-align: center; color: #94a3b8;">Belum ada data riwayat PO di ${escapeHtml(activePeriodeLabel)}.</td></tr>`;
        }
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="6" style="padding: 20px; text-align: center; color: #ef4444;">Gagal memuat riwayat PO.</td></tr>`;
    }
}

function editRiwayatPO(rowIndex, tanggal, kode, nama, pic, jumlah) {
    if (!rowIndex) return;
    currentEditRowIndex = rowIndex;

    const elTgl = document.getElementById('poTanggal');
    const elKode = document.getElementById('poKode');
    const elNama = document.getElementById('poNama');
    const elPic = document.getElementById('poPic');
    const elJumlah = document.getElementById('poJumlah');
    const btnTrigger = document.getElementById('triggerModal');

    if (elTgl && /^\d{4}-\d{2}-\d{2}$/.test(String(tanggal))) {
        elTgl.value = String(tanggal);
    }
    if (elKode) elKode.value = kode;
    if (elNama) elNama.value = nama;
    if (elPic) elPic.value = pic;
    if (elJumlah) elJumlah.value = jumlah;
    if (btnTrigger) btnTrigger.textContent = `${kode} - ${nama}`;

    closeRiwayatModal();
    checkFormValidity();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (isLightMascotThemeActive()) {
        window.playStitchSound("tap");
        window.updateStitchSpeech(`Mode edit aktif untuk ${kode} (${activePeriodeLabel})!`);
    }
}

async function hapusRiwayatPO(rowIndex, kode, nama) {
    if (!rowIndex) return;
    const yakin = await showCustomModal({
        title: "Hapus Data PO",
        message: `Yakin ingin menghapus PO ${kode} - ${nama} (Baris #${rowIndex}) di ${activePeriodeLabel}?`,
        type: "warning",
        showCancel: true,
        confirmText: "Ya, Hapus",
        cancelText: "Batal"
    });
    if (!yakin) return;

    try {
        const res = await fetch(WEB_APP_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({
                action: 'deletePO',
                rowIndex,
                periode: activePeriodeLabel,
                operator: localStorage.getItem('po_user') || localStorage.getItem('gudang_staff_name') || 'Staf Gudang'
            })
        });
        const result = await res.json();
        if (result.status === 'success') {
            if (currentEditRowIndex === rowIndex) {
                resetFormPoKeAwal();
            }
            await showCustomModal({
                title: "Terhapus",
                message: `Data PO ${kode} pada ${activePeriodeLabel} berhasil dihapus.`,
                type: "success"
            });
            loadRiwayatPOData();
        } else {
            throw new Error(result.message || 'Gagal menghapus PO');
        }
    } catch (err) {
        await showCustomModal({
            title: "Gagal Hapus",
            message: err.message || "Terjadi kesalahan saat menghapus PO.",
            type: "error"
        });
    }
}

window.addEventListener('DOMContentLoaded', () => {
    injectModernStyles();
    updateRealTimeClock();
    perbaruiTampilanPeriodeAktif(activePeriodeLabel);
    switchAuthMode('login');

    const splash = document.getElementById('appSplashScreen');
    if (splash) {
        setTimeout(() => {
            splash.classList.add('fade-out');
            setTimeout(() => { splash.style.display = 'none'; }, 400);
        }, 1200);
    }

    cekPembaruanAplikasi();
    muatWebAppUrlAktif();

    const savedUser = localStorage.getItem('po_user');
    const savedLoginDate = localStorage.getItem(PO_LOGIN_DATE_STORAGE_KEY);
    const todayStr = getLocalDateString();

    if (savedUser && savedLoginDate === todayStr) {
        tampilkanFormPO(savedUser);
    } else {
        localStorage.removeItem('po_user');
        localStorage.removeItem('po_role');
        localStorage.removeItem('po_auth_provider');
        localStorage.removeItem(PO_LOGIN_DATE_STORAGE_KEY);

        const loginSec = document.getElementById('loginSection');
        const poSec = document.getElementById('poSection');
        if (poSec) poSec.classList.add('hidden');
        if (loginSec) loginSec.classList.remove('hidden');
        setRobotExpression('login');
        initKeamananLoginModal();
    }

    setInterval(() => {
        const activeUser = localStorage.getItem('po_user');
        const activeDate = localStorage.getItem(PO_LOGIN_DATE_STORAGE_KEY);
        if (activeUser && activeDate && activeDate !== getLocalDateString()) {
            handleLogout();
        }
    }, 60000);

    window.applyRolePermissionsUI();

    const btnTrigger = document.getElementById('triggerModal');
    const btnCloseModal = document.getElementById('btnCloseModal');
    const searchInput = document.getElementById('searchInputPopup');
    const btnToggleScanner = document.getElementById('btnToggleScanner');
    const poJumlah = document.getElementById('poJumlah');
    const poTanggal = document.getElementById('poTanggal');

    if (btnTrigger) btnTrigger.addEventListener('click', openSearchModal);
    if (btnCloseModal) btnCloseModal.addEventListener('click', closeSearchModal);
    if (searchInput) searchInput.addEventListener('input', (e) => renderItemList(e.target.value));
    if (btnToggleScanner) btnToggleScanner.addEventListener('click', toggleScanner);
    if (poJumlah) poJumlah.addEventListener('input', checkFormValidity);
    if (poTanggal) poTanggal.addEventListener('change', checkFormValidity);

    const popupSearch = document.getElementById('popupSearch');
    if (popupSearch) {
        popupSearch.addEventListener('click', (e) => {
            if (e.target === popupSearch) closeSearchModal();
        });
    }

    const riwayatModal = document.getElementById('riwayatModal');
    if (riwayatModal) {
        riwayatModal.addEventListener('click', (e) => {
            if (e.target === riwayatModal) closeRiwayatModal();
        });
    }

    const antreanWaModal = document.getElementById('antreanWaModal');
    if (antreanWaModal) {
        antreanWaModal.addEventListener('click', (e) => {
            if (e.target === antreanWaModal) tutupModalAntreanWa();
        });
    }
});
