let WEB_APP_URL = "https://script.google.com/macros/s/AKfycbwMxaPzNaYATNn-zMyx36NvjYQ1iwjwKYbmpezRMxE_OYWUd-JveOUbFGVMApS1ZZDdvw/exec";
const FIREBASE_RTDB_URL = "https://gudang-nuhsantara-auth-default-rtdb.asia-southeast1.firebasedatabase.app";
const PO_CONFIG_FIREBASE_PATH = `${FIREBASE_RTDB_URL}/gudang_nuhsantara/config/po_web_app.json`;
const CURRENT_APP_VERSION = "v1.2.5";
const PO_THEME_STORAGE_KEY = "gudang_po_theme";
const KEAMANAN_LOGIN_SEEN_KEY = "gudang_po_keamanan_login_v1";
const PO_LOGIN_DATE_STORAGE_KEY = "po_login_date";

const FIREBASE_AUTH_CONFIG = {
    apiKey: "AIzaSyCOT-wtQZozXJXbwiwEVCAHAbsfAleuZzI",
    authDomain: "gudang-nuhsantara-auth.firebaseapp.com",
    databaseURL: FIREBASE_RTDB_URL
};

const PO_FB_SERVICE_EMAIL = "tkreggaevibe@gmail.com";
const PO_FB_SERVICE_PASSWORD = "Tkreggae26";
const PO_FB_TOKEN_STORAGE_KEY = "po_fb_id_token";
const PO_FB_TOKEN_EXP_STORAGE_KEY = "po_fb_id_token_exp";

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
    const expiresInSec = Number(data.expiresIn || 3600);
    const expiresAt = Date.now() + Math.max(60, expiresInSec - 120) * 1000;
    try {
        localStorage.setItem(PO_FB_TOKEN_STORAGE_KEY, data.idToken);
        localStorage.setItem(PO_FB_TOKEN_EXP_STORAGE_KEY, String(expiresAt));
    } catch (e) {}
    return data.idToken;
}

async function getFirebaseAuthToken(forceRefresh = false) {
    if (!forceRefresh) {
        try {
            const cached = localStorage.getItem(PO_FB_TOKEN_STORAGE_KEY) || "";
            const exp = Number(localStorage.getItem(PO_FB_TOKEN_EXP_STORAGE_KEY) || 0);
            if (cached && exp > Date.now()) return cached;
        } catch (e) {}
    }
    return await signInFirebaseServiceAccount();
}

function appendFirebaseAuthParam(url, token) {
    if (!token) return url;
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}auth=${encodeURIComponent(token)}`;
}

async function fbFetch(url, options = {}, retry = true) {
    let token = "";
    try {
        token = await getFirebaseAuthToken(false);
    } catch (e) {
        console.warn("Firebase Auth initial sign-in failed:", e);
    }

    let res = await fetch(appendFirebaseAuthParam(url, token), {
        cache: "no-store",
        ...options
    });

    if (res.status === 401 && retry) {
        try {
            localStorage.removeItem(PO_FB_TOKEN_STORAGE_KEY);
            localStorage.removeItem(PO_FB_TOKEN_EXP_STORAGE_KEY);
            token = await getFirebaseAuthToken(true);
            res = await fetch(appendFirebaseAuthParam(url, token), {
                cache: "no-store",
                ...options
            });
        } catch (e) {
            console.warn("Firebase Auth retry failed:", e);
        }
    }
    return res;
}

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

const WA_ADMIN_GUDANG_BESAR = "6283164760478";
const WA_PO_BATCH_STORAGE_KEY = "gudang_po_wa_batch_v1";
const WA_PO_BATCH_FIREBASE_ROOT = `${FIREBASE_RTDB_URL}/gudang_nuhsantara/wa_po_batch`;
const WA_PO_META_FIREBASE_ROOT = `${FIREBASE_RTDB_URL}/gudang_nuhsantara/wa_po_batch_meta`;

let waPoBatchCache = [];
let waPoBatchMetaCache = null;
let waPoPollTimer = null;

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
        closeModalKirimWaPo();
        sinkronTombolWaPoUI();
    }
};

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
    if (!box) return;

    if (!isWaPoAllowedForCurrentRole()) {
        box.classList.add("hidden");
        box.style.display = "none";
        return;
    }

    const today = getLocalDateString();
    const list = bacaBatchWaPo().filter(x => x.tanggal === today && x.periode === activePeriodeLabel);

    box.classList.remove("hidden");
    box.style.display = "";

    if (textEl) {
        if (list.length > 0) {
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
        } else {
            textEl.textContent = "Input & Kirim PO ke WA Admin";
        }
    }

    renderModalKirimWaPo();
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
            fbFetch(`${WA_PO_BATCH_FIREBASE_ROOT}/${encodeURIComponent(bucketKey)}.json?t=${Date.now()}`),
            fbFetch(`${WA_PO_META_FIREBASE_ROOT}/${encodeURIComponent(bucketKey)}.json?t=${Date.now()}`)
        ]);

        if (!itemsRes.ok) throw new Error(`Gagal ambil batch WA Firebase (${itemsRes.status})`);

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
    sinkronBatchWaPoDariFirebase().catch(() => {});
    waPoPollTimer = setInterval(() => {
        if (document.visibilityState === "visible") {
            sinkronBatchWaPoDariFirebase().catch(() => {});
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
        await fbFetch(`${WA_PO_BATCH_FIREBASE_ROOT}/${encodeURIComponent(bucketKey)}.json`, {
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

function bangunPayloadPesanWaPo(list) {
    const first = list[0];
    const operators = [...new Set(list.map(x => x.operator).filter(Boolean))];
    const tglParts = String(first.tanggal || "").split("-");
    const tglFormat = tglParts.length === 3 ? `${tglParts[2]}/${tglParts[1]}/${tglParts[0]}` : first.tanggal;
    const lastItemTs = list.reduce((max, it) => Math.max(max, Number(it.createdAt) || 0), 0);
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

    return lines.join("\n").trim();
}

function renderWaMasterDropdown(keyword = "") {
    const dropdown = document.getElementById("waMasterDropdown");
    const hiddenVal = document.getElementById("waSelectBarang")?.value || "";
    if (!dropdown) return;

    const term = String(keyword || "").trim().toLowerCase();
    const list = Array.isArray(masterBarang) ? masterBarang : [];

    if (!list.length) {
        dropdown.innerHTML = `<div class="wa-master-option-empty">Master barang belum termuat...</div>`;
        return;
    }

    const filtered = term
        ? list.filter(it =>
            String(it.kode || "").toLowerCase().includes(term) ||
            String(it.nama || "").toLowerCase().includes(term) ||
            String(it.pic || "").toLowerCase().includes(term)
        )
        : list.slice(0, 60);

    if (!filtered.length) {
        dropdown.innerHTML = `<div class="wa-master-option-empty">Barang tidak ditemukan</div>`;
        return;
    }

    dropdown.innerHTML = filtered.slice(0, 80).map(it => {
        const kodeRaw = String(it.kode || "").trim();
        const namaRaw = String(it.nama || "").trim();
        const picRaw = String(it.pic || "").trim();
        const isSelected = kodeRaw !== "" && kodeRaw === hiddenVal;

        return `
            <div class="wa-master-option ${isSelected ? "is-selected" : ""}"
                 onclick="pilihBarangWaPo('${escapeJsAttr(kodeRaw)}', '${escapeJsAttr(namaRaw)}', '${escapeJsAttr(picRaw)}')">
                <span class="wa-master-option-code">${escapeHtml(kodeRaw || "-")}${picRaw ? ` • ${escapeHtml(picRaw)}` : ""}</span>
                <span class="wa-master-option-name">${escapeHtml(namaRaw || kodeRaw)}</span>
            </div>
        `;
    }).join("");
}

function openWaMasterDropdown() {
    const searchInput = document.getElementById("waSearchBarang");
    const dropdown = document.getElementById("waMasterDropdown");
    if (!dropdown) return;
    renderWaMasterDropdown(searchInput?.value || "");
    dropdown.style.display = "block";
}

function filterWaMasterDropdown(keyword) {
    const hiddenEl = document.getElementById("waSelectBarang");
    const searchEl = document.getElementById("waSearchBarang");
    const currentKode = (hiddenEl?.value || "").trim();

    if (currentKode) {
        const found = (masterBarang || []).find(it => String(it.kode || "").trim() === currentKode);
        const expectedLabel = found ? `${found.kode} - ${found.nama}` : currentKode;
        if ((searchEl?.value || "").trim() !== expectedLabel && hiddenEl) {
            hiddenEl.value = "";
        }
    }

    renderWaMasterDropdown(keyword);
    const dropdown = document.getElementById("waMasterDropdown");
    if (dropdown) dropdown.style.display = "block";
}

function pilihBarangWaPo(kode, nama, pic = "") {
    const hiddenEl = document.getElementById("waSelectBarang");
    const searchEl = document.getElementById("waSearchBarang");
    const dropdown = document.getElementById("waMasterDropdown");

    if (hiddenEl) hiddenEl.value = String(kode || "").trim();
    if (searchEl) searchEl.value = nama ? `${kode} - ${nama}` : String(kode || "").trim();
    if (dropdown) dropdown.style.display = "none";

    const qtyEl = document.getElementById("waInputQty");
    if (qtyEl) qtyEl.focus();
}

function clearWaMasterSelection() {
    const hiddenEl = document.getElementById("waSelectBarang");
    const searchEl = document.getElementById("waSearchBarang");
    if (hiddenEl) hiddenEl.value = "";
    if (searchEl) {
        searchEl.value = "";
        searchEl.focus();
    }
    renderWaMasterDropdown("");
}

function isiDropdownMasterWaPo() {
    const searchEl = document.getElementById("waSearchBarang");
    renderWaMasterDropdown(searchEl?.value || "");
}

function renderModalKirimWaPo() {
    const modal = document.getElementById("modalKirimWaPo");
    if (!modal || window.getComputedStyle(modal).display === "none") return;

    const subEl = document.getElementById("waModalPeriodeSubLabel");
    if (subEl) subEl.textContent = `Periode: ${activePeriodeLabel} • Admin: ${WA_ADMIN_GUDANG_BESAR}`;

    isiDropdownMasterWaPo();

    const today = getLocalDateString();
    const list = bacaBatchWaPo().filter(x => x.tanggal === today && x.periode === activePeriodeLabel);
    const tbody = document.getElementById("waModalTableBody");
    const previewEl = document.getElementById("waPreviewText");

    if (tbody) {
        if (!list.length) {
            tbody.innerHTML = `<tr><td colspan="5" class="riwayat-empty-cell">Belum ada item di daftar WA. Ketik & pilih barang di atas lalu klik Tambah.</td></tr>`;
        } else {
            tbody.innerHTML = list.map((item, idx) => `
                <tr style="border-bottom: 1px solid rgba(148,163,184,0.12);">
                    <td style="padding:8px 10px; color:#38bdf8; font-weight:700;">${escapeHtml(item.kode || "-")}</td>
                    <td style="padding:8px 10px;">${escapeHtml(item.nama || "-")}</td>
                    <td style="padding:8px 10px;">${escapeHtml(item.operator || "-")}</td>
                    <td style="padding:8px 10px; text-align:right;">
                        <input type="number" min="1" value="${Number(item.jumlah) || 0}"
                            onchange="ubahQtyItemBatchWa(${idx}, this.value)"
                            class="wa-modal-qty-edit">
                    </td>
                    <td class="riwayat-aksi-col">
                        <button type="button" class="btn-aksi-icon hapus" title="Hapus item" onclick="hapusItemBatchWa(${idx})">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </td>
                </tr>
            `).join("");
        }
    }

    if (previewEl) {
        previewEl.value = list.length ? bangunPayloadPesanWaPo(list) : "";
    }
}

async function openModalKirimWaPo() {
    if (!isWaPoAllowedForCurrentRole()) {
        showCustomModal({
            title: "Akses Dibatasi",
            message: "Fitur kirim WA Admin Gudang Besar hanya untuk role Developer & SuperAdmin.",
            type: "warning"
        });
        return;
    }
    const modal = document.getElementById("modalKirimWaPo");
    if (!modal) return;
    modal.style.display = "flex";
    if (!masterBarang.length && typeof loadMasterBarang === "function") {
        await loadMasterBarang();
    }
    await sinkronBatchWaPoDariFirebase();
    renderModalKirimWaPo();
}

function closeModalKirimWaPo() {
    const modal = document.getElementById("modalKirimWaPo");
    const dropdown = document.getElementById("waMasterDropdown");
    if (dropdown) dropdown.style.display = "none";
    if (modal) modal.style.display = "none";
}

async function tambahItemManualKeBatchWa() {
    const hiddenEl = document.getElementById("waSelectBarang");
    const searchEl = document.getElementById("waSearchBarang");
    const qtyInput = document.getElementById("waInputQty");

    let kode = (hiddenEl?.value || "").trim();
    const rawText = (searchEl?.value || "").trim();
    const qty = parseInt(qtyInput?.value || "0", 10);

    if (!kode && rawText) {
        const lower = rawText.toLowerCase();
        const exact = (masterBarang || []).find(it =>
            String(it.kode || "").trim().toLowerCase() === lower ||
            `${String(it.kode || "").trim()} - ${String(it.nama || "").trim()}`.toLowerCase() === lower
        );
        if (exact) kode = String(exact.kode || "").trim();
    }

    if (!kode || !qty || qty <= 0) {
        await showCustomModal({
            title: "Input Belum Lengkap",
            message: "Ketik & pilih barang dari master, lalu isi jumlah (qty) minimal 1.",
            type: "warning"
        });
        return;
    }

    const found = (masterBarang || []).find(it => String(it.kode || "").trim() === kode);
    await tambahKeBatchWaPo({
        tanggal: getLocalDateString(),
        periode: activePeriodeLabel,
        kodeBarang: kode,
        namaBarang: found?.nama || kode,
        pic: found?.pic || "-",
        jumlah: qty,
        operator: localStorage.getItem("po_user") || localStorage.getItem("gudang_staff_name") || "Admin"
    });

    if (hiddenEl) hiddenEl.value = "";
    if (searchEl) searchEl.value = "";
    if (qtyInput) qtyInput.value = "";
    renderModalKirimWaPo();
}

async function ubahQtyItemBatchWa(index, qtyBaru) {
    const qty = Math.max(1, parseInt(qtyBaru || "1", 10));
    const today = getLocalDateString();
    const bucketKey = getWaBatchBucketKey(today, activePeriodeLabel);
    const list = bacaBatchWaPo().filter(x => x.tanggal === today && x.periode === activePeriodeLabel);
    const target = list[index];
    if (!target) return;

    target.jumlah = qty;
    waPoBatchCache = list;
    simpanBatchWaPoLocal(list);
    sinkronTombolWaPoUI();

    if (target._fbKey) {
        fbFetch(`${WA_PO_BATCH_FIREBASE_ROOT}/${encodeURIComponent(bucketKey)}/${encodeURIComponent(target._fbKey)}.json`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ jumlah: qty })
        }).catch(() => {});
    }
}

async function hapusItemBatchWa(index) {
    const today = getLocalDateString();
    const bucketKey = getWaBatchBucketKey(today, activePeriodeLabel);
    const list = bacaBatchWaPo().filter(x => x.tanggal === today && x.periode === activePeriodeLabel);
    const target = list[index];
    if (!target) return;

    const next = list.filter((_, i) => i !== index);
    waPoBatchCache = next;
    simpanBatchWaPoLocal(next);
    sinkronTombolWaPoUI();

    if (target._fbKey) {
        fbFetch(`${WA_PO_BATCH_FIREBASE_ROOT}/${encodeURIComponent(bucketKey)}/${encodeURIComponent(target._fbKey)}.json`, {
            method: "DELETE"
        }).catch(() => {});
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

    const pesanWa = bangunPayloadPesanWaPo(list);

    const sentPayload = {
        sentBy: pengirim,
        sentAt: Date.now(),
        itemCount: list.length
    };
    waPoBatchMetaCache = sentPayload;
    sinkronTombolWaPoUI();

    fbFetch(`${WA_PO_META_FIREBASE_ROOT}/${encodeURIComponent(bucketKey)}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sentPayload)
    }).catch(() => {});

    const url = `https://wa.me/${WA_ADMIN_GUDANG_BESAR}?text=${encodeURIComponent(pesanWa)}`;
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
            fbFetch(`${WA_PO_BATCH_FIREBASE_ROOT}/${encodeURIComponent(bucketKey)}.json`, { method: "DELETE" }),
            fbFetch(`${WA_PO_META_FIREBASE_ROOT}/${encodeURIComponent(bucketKey)}.json`, { method: "DELETE" })
        ]);
    } catch (e) {}
}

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

/* =========================================================
   WIDGET CUACA & JAM LINGKARAN REAL-TIME
   ========================================================= */
const PO_WX_DEFAULT_LOC = {
    name: "Surabaya",
    lat: -7.2575,
    lon: 112.7521
};
const PO_WX_STORAGE_KEY = "gudang_po_weather_loc_v1";
let poWxTimerInterval = null;
let poWxFetchInterval = null;

function poWxMapCode(code) {
    const c = Number(code);
    if (c === 0) return { label: "Cerah", icon: "sun" };
    if (c === 1 || c === 2) return { label: "Cerah Berawan", icon: "partly" };
    if (c === 3) return { label: "Berawan", icon: "cloud" };
    if (c === 45 || c === 48) return { label: "Berkabut", icon: "cloud" };
    if ([51, 53, 55, 56, 57].includes(c)) return { label: "Gerimis", icon: "rain" };
    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(c)) return { label: "Hujan", icon: "rain" };
    if ([95, 96, 99].includes(c)) return { label: "Hujan Petir", icon: "storm" };
    return { label: "Berawan", icon: "cloud" };
}

function poWxSvgIcon(type, size = 46) {
    if (type === "sun") {
        return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none">
            <g class="po-wx-anim-sun">
                <circle cx="32" cy="32" r="13" fill="#facc15"/>
                <path d="M32 6v8M32 50v8M6 32h8M50 32h8M13.6 13.6l5.7 5.7M44.7 44.7l5.7 5.7M50.4 13.6l-5.7 5.7M19.3 44.7l-5.7 5.7" stroke="#fde047" stroke-width="4" stroke-linecap="round"/>
            </g>
        </svg>`;
    }
    if (type === "storm") {
        return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none">
            <g class="po-wx-anim-cloud">
                <path d="M20 40h25a10 10 0 0 0 1-20 14 14 0 0 0-27-4A9 9 0 0 0 20 40Z" fill="#94a3b8"/>
            </g>
            <polygon class="po-wx-anim-bolt" points="34,34 25,49 33,49 30,60 43,43 35,43" fill="#facc15"/>
        </svg>`;
    }
    if (type === "rain") {
        return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none">
            <g class="po-wx-anim-cloud">
                <path d="M19 37h26a9.5 9.5 0 0 0 1-19 13.5 13.5 0 0 0-26-3.8A8.5 8.5 0 0 0 19 37Z" fill="#7dd3fc"/>
            </g>
            <g class="po-wx-anim-rain" stroke="#38bdf8" stroke-width="3.5" stroke-linecap="round">
                <line x1="24" y1="43" x2="21" y2="53"/>
                <line x1="34" y1="43" x2="31" y2="53"/>
                <line x1="44" y1="43" x2="41" y2="53"/>
            </g>
        </svg>`;
    }
    if (type === "partly") {
        return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none">
            <circle cx="22" cy="24" r="10" fill="#facc15"/>
            <g class="po-wx-anim-cloud">
                <path d="M23 46h23a8.5 8.5 0 0 0 .8-17 12 12 0 0 0-23.2-3.2A7.8 7.8 0 0 0 23 46Z" fill="#e2e8f0"/>
            </g>
        </svg>`;
    }
    return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none">
        <g class="po-wx-anim-cloud">
            <path d="M18 44h28a9.5 9.5 0 0 0 1-19 13.5 13.5 0 0 0-26-3.8A8.5 8.5 0 0 0 18 44Z" fill="#cbd5e1"/>
        </g>
    </svg>`;
}

function updatePoWeatherClock() {
    const now = new Date();
    const hariPendek = ["MIN", "SEN", "SEL", "RAB", "KAM", "JUM", "SAB"];
    const hariPanjang = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
    const bulanNama = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

    const dayEl = document.getElementById("poWxDayShort");
    const mainEl = document.getElementById("poWxTimeMain");
    const secEl = document.getElementById("poWxTimeSec");
    const dateEl = document.getElementById("poWxDateFull");

    if (dayEl) dayEl.textContent = hariPendek[now.getDay()];
    if (mainEl) mainEl.textContent = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    if (secEl) secEl.textContent = `:${String(now.getSeconds()).padStart(2, "0")}`;
    if (dateEl) dateEl.textContent = `${hariPanjang[now.getDay()]}, ${now.getDate()} ${bulanNama[now.getMonth()]} ${now.getFullYear()}`;
}

function getSavedPoWeatherLoc() {
    try {
        const raw = JSON.parse(localStorage.getItem(PO_WX_STORAGE_KEY) || "null");
        if (raw && typeof raw.lat === "number" && typeof raw.lon === "number") {
            return { name: raw.name || PO_WX_DEFAULT_LOC.name, lat: raw.lat, lon: raw.lon };
        }
    } catch (e) {}
    return { ...PO_WX_DEFAULT_LOC };
}

async function fetchPoWeather(loc = getSavedPoWeatherLoc()) {
    const locEl = document.getElementById("poWxLocationText");
    if (locEl) locEl.innerHTML = `<i class="fa-solid fa-location-dot"></i> ${escapeHtml(loc.name || "Surabaya")}`;

    const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(loc.lat)}&longitude=${encodeURIComponent(loc.lon)}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Asia%2FJakarta&forecast_days=4`;

    try {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();

        const curr = data.current || {};
        const daily = data.daily || {};
        const info = poWxMapCode(curr.weather_code);

        const tempEl = document.getElementById("poWxTempNow");
        const condEl = document.getElementById("poWxConditionLabel");
        const humEl = document.getElementById("poWxHumidityWind");
        const minMaxEl = document.getElementById("poWxMinMaxToday");
        const iconBox = document.getElementById("poWxAnimatedIconBox");

        if (tempEl) tempEl.textContent = `${Math.round(curr.temperature_2m ?? 0)}°`;
        if (condEl) condEl.textContent = info.label;
        if (humEl) humEl.textContent = `Kelembapan ${Math.round(curr.relative_humidity_2m ?? 0)}% • Angin ${Math.round(curr.wind_speed_10m ?? 0)} km/j`;
        if (iconBox) iconBox.innerHTML = poWxSvgIcon(info.icon, 48);

        const tMin = daily.temperature_2m_min || [];
        const tMax = daily.temperature_2m_max || [];
        const dCodes = daily.weather_code || [];

        if (minMaxEl && tMin.length && tMax.length) {
            minMaxEl.textContent = `Min ${Math.round(tMin[0])}° / Maks ${Math.round(tMax[0])}°`;
        }

        const stripEl = document.getElementById("poWxForecastStrip");
        if (stripEl) {
            const labels = ["Besok", "Lusa", "Hari +3"];
            stripEl.innerHTML = labels.map((lbl, i) => {
                const idx = i + 1;
                const dInfo = poWxMapCode(dCodes[idx]);
                const lo = tMin[idx] != null ? `${Math.round(tMin[idx])}°` : "--°";
                const hi = tMax[idx] != null ? `${Math.round(tMax[idx])}°` : "--°";
                return `
                    <div class="po-wx-pill">
                        <div class="po-wx-pill-label">${lbl}</div>
                        <div class="po-wx-pill-icon">${poWxSvgIcon(dInfo.icon, 22)}</div>
                        <div class="po-wx-pill-val">${lo} / ${hi}</div>
                    </div>
                `;
            }).join("");
        }
    } catch (e) {
        const condEl = document.getElementById("poWxConditionLabel");
        if (condEl) condEl.textContent = "Cuaca gagal dimuat";
    }
}

window.deteksiLokasiCuacaPoGps = function() {
    if (!navigator.geolocation) {
        fetchPoWeather(PO_WX_DEFAULT_LOC);
        return;
    }
    const locEl = document.getElementById("poWxLocationText");
    if (locEl) locEl.innerHTML = `<i class="fa-solid fa-location-dot"></i> Mendeteksi...`;

    navigator.geolocation.getCurrentPosition(
        async (pos) => {
            const lat = pos.coords.latitude;
            const lon = pos.coords.longitude;
            let name = "";

            try {
                const bdcRes = await fetch(
                    `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&localityLanguage=id`,
                    { cache: "no-store" }
                );
                if (bdcRes.ok) {
                    const bdc = await bdcRes.json();
                    const kec = bdc.locality || bdc.city || "";
                    const kota = (bdc.principalSubdivision || "").replace(/^Provinsi\s+/i, "");
                    if (kec && kota && kec.toLowerCase() !== kota.toLowerCase()) {
                        name = `${kec}, ${kota}`;
                    } else {
                        name = kec || kota || "";
                    }
                }
            } catch (e) {}

            if (!name) {
                try {
                    const geoRes = await fetch(
                        `https://geocoding-api.open-meteo.com/v1/reverse?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&count=1&language=id`,
                        { cache: "no-store" }
                    );
                    if (geoRes.ok) {
                        const geoData = await geoRes.json();
                        const first = geoData?.results?.[0];
                        if (first) name = first.city || first.name || first.admin2 || "";
                    }
                } catch (e) {}
            }

            const loc = { name: name || "Surabaya", lat, lon };
            try { localStorage.setItem(PO_WX_STORAGE_KEY, JSON.stringify(loc)); } catch (e) {}
            fetchPoWeather(loc);
        },
        () => {
            fetchPoWeather(getSavedPoWeatherLoc());
        },
        { enableHighAccuracy: true, timeout: 10000 }
    );
};

function initWeatherPoWidget() {
    updatePoWeatherClock();
    fetchPoWeather(getSavedPoWeatherLoc());
    clearInterval(poWxTimerInterval);
    clearInterval(poWxFetchInterval);
    poWxTimerInterval = setInterval(updatePoWeatherClock, 1000);
    poWxFetchInterval = setInterval(() => fetchPoWeather(getSavedPoWeatherLoc()), 15 * 60 * 1000);
}

function tutupSplashDariScript() {
    const splash = document.getElementById("appSplashScreen");
    if (splash) {
        splash.classList.add("hidden", "fade-out");
        splash.style.opacity = "0";
        splash.style.pointerEvents = "none";
        splash.style.display = "none";
    }
    document.body.classList.remove("po-skeleton-active");
}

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
    if (resetForm) resetFormPoKeAwal();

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
        if (isValidAppsScriptExecUrl(cachedUrl)) WEB_APP_URL = cachedUrl.trim();
        if (cachedLabel) perbaruiTampilanPeriodeAktif(cachedLabel);
    } catch (e) {}

    try {
        const res = await fbFetch(`${PO_CONFIG_FIREBASE_PATH}?t=${Date.now()}`);
        const cfg = res.ok ? await res.json() : null;
        if (cfg && isValidAppsScriptExecUrl(cfg.url)) {
            WEB_APP_URL = cfg.url.trim();
            activeCycleIdServer = cfg.cycleId || "";
            try { localStorage.setItem("gudang_po_active_webapp_url", WEB_APP_URL); } catch (e) {}
            if (cfg.label) perbaruiTampilanPeriodeAktif(cfg.label);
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
        try { localStorage.setItem(kunciLokal, "true"); } catch (e) {}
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
            <div class="po-month-grid" id="poMonthChipGrid">${renderGridButtons()}</div>
            <div id="errRotasiPeriodePO" class="po-periode-picker-err"></div>
            <div class="po-periode-picker-foot">
                ${wajibGanti ? "" : `<button type="button" id="btnNantiRotasiPO" class="po-periode-btn-secondary">${isManual ? "Batal" : "Nanti"}</button>`}
                <button type="button" id="btnAktifkanPeriodePO" class="po-periode-btn-primary" style="${wajibGanti ? 'width:100%;' : ''}">Aktifkan ${escapeHtml(rekomendasi.label)}</button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);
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
        if (btnSimpan && itemDipilih) btnSimpan.innerHTML = `Aktifkan ${escapeHtml(itemDipilih.label)}`;
    });

    const tutupPopup = () => {
        if (wajibGanti) {
            if (errEl) errEl.textContent = `Tidak bisa ditutup sebelum ${rekomendasi.label} diaktifkan!`;
            return;
        }
        if (!isManual) {
            try { localStorage.setItem(kunciLokal, "true"); } catch (e) {}
        }
        modal.remove();
    };

    if (btnNanti) btnNanti.onclick = tutupPopup;
    if (btnCloseX) btnCloseX.onclick = tutupPopup;
    modal.addEventListener("click", (e) => { if (e.target === modal) tutupPopup(); });

    btnSimpan.onclick = async () => {
        const dipilih = DAFTAR_PERIODE_PO_BULANAN.find(item => item.key === selectedKey);
        if (!dipilih) return;
        const hasValidExec = isValidAppsScriptExecUrl(dipilih.url);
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

            const putRes = await fbFetch(PO_CONFIG_FIREBASE_PATH, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: payload
            });
            if (!putRes.ok) throw new Error(`HTTP ${putRes.status}`);

            if (hasValidExec) {
                WEB_APP_URL = urlAktif;
                try { localStorage.setItem("gudang_po_active_webapp_url", urlAktif); } catch (e) {}
            }
            activeCycleIdServer = siklusAktif;
            perbaruiTampilanPeriodeAktif(dipilih.label);
            isPeriodeTerkunciTanggal26 = false;
            perbaruiBannerKunciPeriodeUI();
            try { localStorage.setItem(kunciLokal, "true"); } catch (e) {}
            modal.remove();
            await refreshDataPeriodeAktif({ resetForm: true });
        } catch (err) {
            if (errEl) errEl.textContent = `Gagal menyimpan (${err.message || "cek koneksi"}).`;
            btnSimpan.disabled = false;
            btnSimpan.innerHTML = `Aktifkan ${escapeHtml(dipilih.label)}`;
        }
    };
}

window.sinkronkanTemaModalKeamananLogin = function() {
    const card = document.getElementById("modalKeamananLoginCard");
    if (!card) return;
    if (isCatThemeActive()) {
        card.style.background = "linear-gradient(145deg, #fffdf9, #ffedd5)";
        card.style.borderColor = "#fdba74";
        card.style.color = "#431407";
    } else if (isStitchThemeActive()) {
        card.style.background = "linear-gradient(145deg, #ffffff, #e0f2fe)";
        card.style.borderColor = "#7dd3fc";
        card.style.color = "#0f172a";
    } else {
        card.style.background = "linear-gradient(145deg, #0f172a, #1e293b)";
        card.style.borderColor = "rgba(56, 189, 248, 0.45)";
        card.style.color = "#f8fafc";
    }
};

function tampilkanModalKeamananLogin() {
    try { if (localStorage.getItem(KEAMANAN_LOGIN_SEEN_KEY) === "done") return; } catch (e) {}
    const modal = document.getElementById("modalKeamananLogin");
    const loginSec = document.getElementById("loginSection");
    if (!modal || !loginSec || loginSec.classList.contains("hidden")) return;
    window.sinkronkanTemaModalKeamananLogin();
    modal.style.display = "flex";
}

function tutupModalKeamananLogin(arahKeDaftar = true) {
    try { localStorage.setItem(KEAMANAN_LOGIN_SEEN_KEY, "done"); } catch (e) {}
    const modal = document.getElementById("modalKeamananLogin");
    if (modal) modal.style.display = "none";
    if (arahKeDaftar && typeof switchAuthMode === "function") switchAuthMode("register");
}

function initKeamananLoginModal() {
    let sudahTampil = false;
    const timer = setInterval(() => {
        if (sudahTampil) return clearInterval(timer);
        const loginSec = document.getElementById("loginSection");
        if (loginSec && !loginSec.classList.contains("hidden")) {
            sudahTampil = true;
            clearInterval(timer);
            setTimeout(tampilkanModalKeamananLogin, 250);
        }
    }, 250);
}

function getActivePoTheme() {
    const t = String(document.documentElement.getAttribute('data-theme') || 'dark').toLowerCase();
    if (t === 'cat' || t === 'kucing') return 'cat';
    if (t === 'stitch') return 'stitch';
    return 'dark';
}
function isStitchThemeActive() { return getActivePoTheme() === 'stitch'; }
function isCatThemeActive() { return getActivePoTheme() === 'cat'; }
function isLightMascotThemeActive() { return isStitchThemeActive() || isCatThemeActive(); }

window.playStitchSound = function(mode = "tap") {
    if (!isLightMascotThemeActive()) return;
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!stitchAudioCtx) stitchAudioCtx = new AudioCtx();
        const now = stitchAudioCtx.currentTime;
        const notes = mode === "success" ? [523.25, 659.25, 783.99, 1046.5] : [587.33, 880];
        notes.forEach((freq, idx) => {
            const osc = stitchAudioCtx.createOscillator();
            const gain = stitchAudioCtx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, now + idx * 0.065);
            gain.gain.setValueAtTime(0.06, now + idx * 0.065);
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
    if (bubble) bubble.textContent = customText || (isCatThemeActive() ? "Meow! Mochi siap bantu input PO! 🐾" : "Aloha! Ohana siap bantu input PO! 🌺");
};

function lockRoamBoxTrack() {
    const roamBox = document.getElementById("poStitchRoamBox");
    if (!roamBox) return;
    roamBox.style.left = "auto";
    roamBox.style.top = "auto";
}

window.klikStitchRoam = function(event) {
    if (event) event.stopPropagation();
    const bubble = document.getElementById("poStitchRoamBubble");
    if (!bubble) return;
    bubble.textContent = isCatThemeActive()
        ? "Meow! Mochi jalan di jalur bawah ya 🐾"
        : "Aloha! Aman, nggak nutupin jam 🌺";
    bubble.classList.add("show");
    clearTimeout(window._poRoamBubbleTimer);
    window._poRoamBubbleTimer = setTimeout(() => bubble.classList.remove("show"), 2200);
};

function normalizeThemeValue(themeName) {
    const val = String(themeName || 'dark').toLowerCase();
    if (val === 'cat' || val === 'kucing') return 'cat';
    if (val === 'stitch') return 'stitch';
    return 'dark';
}

function applyPoTheme(themeName, playSound = false) {
    const resolved = normalizeThemeValue(themeName);
    if (typeof window.terapkanTemaGlobalPo === 'function') window.terapkanTemaGlobalPo(resolved);
    lockRoamBoxTrack();
    if (playSound && resolved !== 'dark') window.playStitchSound("tap");
}

function showCustomModal({ title = "Informasi", message = "", type = "info", showCancel = false, confirmText = "OK", cancelText = "Batal" }) {
    return new Promise((resolve) => {
        const modalBox = document.getElementById('customModalBox');
        const wrapper = document.getElementById('modalContentWrapper');
        const titleEl = document.getElementById('modalTitle');
        const msgEl = document.getElementById('modalMessage');
        const btnConfirm = document.getElementById('modalBtnConfirm');
        const btnCancel = document.getElementById('modalBtnCancel');
        if (!modalBox || !wrapper) return resolve(true);

        if (titleEl) titleEl.textContent = title;
        if (msgEl) msgEl.textContent = message;
        if (btnConfirm) btnConfirm.textContent = confirmText;
        if (btnCancel) {
            btnCancel.textContent = cancelText;
            btnCancel.style.display = showCancel ? "block" : "none";
        }
        modalBox.style.display = "flex";
        setTimeout(() => { wrapper.style.transform = "scale(1)"; wrapper.style.opacity = "1"; }, 10);

        const cleanup = (res) => {
            wrapper.style.transform = "scale(0.9)";
            wrapper.style.opacity = "0";
            setTimeout(() => { modalBox.style.display = "none"; resolve(res); }, 180);
        };
        if (btnConfirm) btnConfirm.onclick = () => cleanup(true);
        if (btnCancel) btnCancel.onclick = () => cleanup(false);
    });
}

function formatDateLocal(dateObj) {
    return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
}
function getLocalDateString() { return formatDateLocal(new Date()); }
function escapeHtml(text) {
    return String(text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function escapeJsAttr(text) {
    return String(text ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '&quot;');
}

function injectModernStyles() {
    if (document.getElementById('modernCustomStyles')) return;
    const style = document.createElement('style');
    style.id = 'modernCustomStyles';
    style.innerHTML = `
        #btnLogin, #btnRegister, #btnSubmit {
            background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%) !important;
            color: #ffffff !important; border: none !important; border-radius: 8px !important; font-weight: 600 !important;
        }
        .modern-spinner {
            display: inline-block; width: 14px; height: 14px;
            border: 2px solid rgba(255, 255, 255, 0.3); border-top-color: #ffffff;
            border-radius: 50%; animation: spinBtn 0.8s linear infinite; vertical-align: middle; margin-right: 8px;
        }
        @keyframes spinBtn { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
    `;
    document.head.appendChild(style);
}

function updateRealTimeClock() {
    const now = new Date();
    const s = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
    document.querySelectorAll('.real-time-clock').forEach(el => { el.textContent = s; });
}
setInterval(updateRealTimeClock, 1000);

function setDynamicGreeting(username) {
    const greetingEl = document.getElementById('userGreeting');
    if (greetingEl) greetingEl.innerHTML = `Halo, <b>${escapeHtml(username)}</b>! Semangat rekap PO hari ini.`;
}

function setRobotExpression(state, customMsg = null) {
    const bubble = document.getElementById('robotBubble');
    if (bubble) bubble.textContent = customMsg || (state === 'error' ? "Cek kembali data akun." : "Masukkan akun internal gudang");
}

function switchAuthMode(mode) {
    currentAuthMode = mode === "register" ? "register" : "login";
    const loginForm = document.getElementById("loginForm");
    const registerForm = document.getElementById("registerForm");
    const tabLogin = document.getElementById("tabBtnLogin");
    const tabRegister = document.getElementById("tabBtnRegister");
    if (currentAuthMode === "register") {
        if (loginForm) { loginForm.classList.add("hidden"); loginForm.style.display = "none"; }
        if (registerForm) { registerForm.classList.remove("hidden"); registerForm.style.display = "block"; }
        tabLogin?.classList.remove("is-active");
        tabRegister?.classList.add("is-active");
    } else {
        if (registerForm) { registerForm.classList.add("hidden"); registerForm.style.display = "none"; }
        if (loginForm) { loginForm.classList.remove("hidden"); loginForm.style.display = "block"; }
        tabRegister?.classList.remove("is-active");
        tabLogin?.classList.add("is-active");
    }
}

function togglePasswordVisibility(inputId, iconId) {
    const input = document.getElementById(inputId);
    const icon = document.getElementById(iconId);
    if (!input || !icon) return;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    icon.classList.toggle('fa-eye-slash', !show);
    icon.classList.toggle('fa-eye', show);
}

async function sha256Hex(plainText) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(plainText));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

function sanitizeUsernameKey(u) { return String(u || "").trim().toLowerCase().replace(/[^a-z0-9._-]/g, "_"); }
function encodeEmailKey(e) { return String(e || "").trim().toLowerCase().replace(/\./g, "_dot_").replace(/@/g, "_at_"); }

async function getFirebaseAuthUsers() {
    const res = await fbFetch(`${FIREBASE_AUTH_CONFIG.databaseURL}/gudang_nuhsantara/auth_users.json?t=${Date.now()}`);
    if (!res.ok) throw new Error(`Gagal membaca akun (${res.status})`);
    const data = await res.json();
    return data && typeof data === "object" ? data : {};
}

async function handleRegister() {
    const nama = (document.getElementById("regNama")?.value || "").trim();
    const usernameKey = sanitizeUsernameKey(document.getElementById("regUsername")?.value || "");
    const email = (document.getElementById("regEmail")?.value || "").trim().toLowerCase();
    const password = document.getElementById("regPassword")?.value || "";
    const errorEl = document.getElementById("registerError");
    if (errorEl) errorEl.textContent = "";
    if (!nama || !usernameKey || !email || password.length < 6) {
        if (errorEl) errorEl.textContent = "Lengkapi data & password minimal 6 karakter.";
        return;
    }
    try {
        const users = await getFirebaseAuthUsers();
        if (Object.values(users).some(u => sanitizeUsernameKey(u.username) === usernameKey)) throw new Error("Username sudah digunakan.");
        if (Object.values(users).some(u => String(u.email || "").toLowerCase() === email)) throw new Error("Email sudah terdaftar.");
        const passwordHash = await sha256Hex(`${usernameKey}:${password}`);
        await fbFetch(`${FIREBASE_AUTH_CONFIG.databaseURL}/gudang_nuhsantara/auth_users/${encodeURIComponent(usernameKey)}.json`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ nama, username: usernameKey, email, emailKey: encodeEmailKey(email), passwordHash, role: normalisasiRolePo("staff", nama), createdAt: Date.now() })
        });
        switchAuthMode("login");
        await showCustomModal({ title: "Berhasil", message: "Akun terdaftar. Silakan login.", type: "success" });
    } catch (err) {
        if (errorEl) errorEl.textContent = err.message || "Gagal daftar.";
    }
}

async function handleLogin() {
    const u = (document.getElementById('username')?.value || '').trim();
    const p = (document.getElementById('password')?.value || '').trim();
    const errEl = document.getElementById('loginError');
    if (errEl) errEl.textContent = "";
    try {
        const users = await getFirebaseAuthUsers();
        const id = u.toLowerCase();
        const key = sanitizeUsernameKey(id);
        const found = users[key] || Object.values(users).find(it => sanitizeUsernameKey(it.username) === key || String(it.email || "").toLowerCase() === id);
        if (!found || !found.passwordHash) throw new Error("Akun tidak ditemukan.");
        const canon = sanitizeUsernameKey(found.username || key);
        if ((await sha256Hex(`${canon}:${p}`)) !== found.passwordHash) throw new Error("Password salah.");
        const displayName = found.nama || canon;
        const role = normalisasiRolePo(found.role, `${canon} ${displayName}`);
        localStorage.setItem('po_user', displayName);
        localStorage.setItem('po_role', role);
        localStorage.setItem('gudang_staff_name', displayName);
        localStorage.setItem(PO_LOGIN_DATE_STORAGE_KEY, getLocalDateString());
        tampilkanFormPO(displayName);
    } catch (err) {
        if (errEl) errEl.textContent = err.message || "Gagal login.";
    }
}

function handleLogout() {
    localStorage.removeItem('po_user');
    localStorage.removeItem('po_role');
    localStorage.removeItem(PO_LOGIN_DATE_STORAGE_KEY);
    clearInterval(waPoPollTimer);
    waPoPollTimer = null;
    waPoBatchCache = [];
    waPoBatchMetaCache = null;
    closeModalKirimWaPo();
    document.getElementById('poSection')?.classList.add('hidden');
    document.getElementById('loginSection')?.classList.remove('hidden');
    switchAuthMode('login');
}

function tampilkanFormPO(username) {
    document.getElementById('loginSection')?.classList.add('hidden');
    document.getElementById('poSection')?.classList.remove('hidden');
    setDynamicGreeting(username);
    perbaruiTampilanPeriodeAktif(activePeriodeLabel);
    perbaruiBannerKunciPeriodeUI();
    window.applyRolePermissionsUI();
    initWeatherPoWidget();
    lockRoamBoxTrack();
    resetFormPoKeAwal();
    if (!masterBarang.length) loadMasterBarang().catch(() => {});
    cekPopupRotasiPeriodeTanggal26().catch(() => {});
}

async function loadMasterBarang() {
    const btnTrigger = document.getElementById('triggerModal');
    if (!btnTrigger) return;
    btnTrigger.disabled = true;
    try {
        const res = await fetch(`${WEB_APP_URL}?action=getMasterBarang&t=${Date.now()}`);
        const data = await res.json();
        if (data.status === 'success') {
            masterBarang = data.data || [];
            btnTrigger.textContent = '-- Pilih Barang dari Master --';
            btnTrigger.disabled = false;
            isiDropdownMasterWaPo();
        }
    } catch (e) {
        btnTrigger.textContent = 'Error memuat master barang';
    }
}

function openSearchModal() {
    const popup = document.getElementById('popupSearch');
    if (popup) popup.style.display = 'flex';
    const input = document.getElementById('searchInputPopup');
    if (input) { input.value = ''; input.focus(); }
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
    const filtered = masterBarang.filter(it => (it.kode && it.kode.toLowerCase().includes(term)) || (it.nama && it.nama.toLowerCase().includes(term)));
    container.innerHTML = filtered.length
        ? filtered.map(it => `<div class="item-pilihan" onclick="pilihBarang('${escapeJsAttr(it.kode)}','${escapeJsAttr(it.nama)}','${escapeJsAttr(it.pic || '')}')"><span class="item-kode">${escapeHtml(it.kode)}</span><span class="item-nama">${escapeHtml(it.nama)}</span></div>`).join('')
        : `<div style="padding:15px;text-align:center;color:#94a3b8;">Barang tidak ditemukan</div>`;
}
function pilihBarang(kode, nama, pic) {
    document.getElementById('poKode').value = kode;
    document.getElementById('poNama').value = nama;
    document.getElementById('poPic').value = pic;
    document.getElementById('triggerModal').textContent = `${kode} - ${nama}`;
    closeSearchModal();
    checkFormValidity();
}
function tambahJumlah(val) {
    const input = document.getElementById('poJumlah');
    if (!input) return;
    input.value = (parseInt(input.value) || 0) + val;
    checkFormValidity();
}
function checkFormValidity() {
    const kode = document.getElementById('poKode')?.value.trim() || '';
    const qty = parseInt(document.getElementById('poJumlah')?.value || '0', 10);
    const btnSubmit = document.getElementById('btnSubmit');
    if (!btnSubmit) return;
    if (isPeriodeTerkunciTanggal26 && currentEditRowIndex === null) {
        btnSubmit.disabled = true;
        btnSubmit.innerHTML = '<i class="fa-solid fa-lock" style="margin-right:6px;"></i>Periode Baru Wajib Diaktifkan';
        return;
    }
    const valid = kode !== '' && qty > 0;
    btnSubmit.disabled = !valid;
    btnSubmit.style.opacity = valid ? '1' : '0.6';
    btnSubmit.innerHTML = currentEditRowIndex !== null ? '<i class="fa-solid fa-floppy-disk" style="margin-right:6px;"></i>Simpan Perubahan PO' : 'Kirim';
}

function toggleScanner() {
    const readerEl = document.getElementById('reader');
    const titleEl = document.getElementById('scannerTextTitle');
    if (!readerEl) return;
    if (isScannerActive && html5QrCode) {
        html5QrCode.stop().then(() => { readerEl.style.display = 'none'; isScannerActive = false; if (titleEl) titleEl.textContent = 'Scan QR'; }).catch(() => {});
        return;
    }
    readerEl.style.display = 'block';
    if (titleEl) titleEl.textContent = 'Tutup Scanner';
    html5QrCode = new Html5Qrcode("reader");
    html5QrCode.start({ facingMode: "environment" }, { fps: 10, qrbox: { width: 200, height: 200 } }, (decoded) => {
        const found = masterBarang.find(it => it.kode && it.kode.toLowerCase() === decoded.trim().toLowerCase());
        if (found) { pilihBarang(found.kode, found.nama, found.pic || ''); toggleScanner(); }
    }, () => {}).then(() => { isScannerActive = true; }).catch(() => { readerEl.style.display = 'none'; });
}

async function submitPO(e) {
    e.preventDefault();
    const isEditMode = currentEditRowIndex !== null;
    if (!isEditMode && isPeriodeTerkunciTanggal26) {
        await showCustomModal({ title: "Periode Dikunci", message: "Aktifkan periode baru dulu.", type: "warning" });
        return bukaPopupGantiPeriodeManual();
    }
    const dataPO = {
        action: isEditMode ? 'updatePO' : 'submitPO',
        rowIndex: isEditMode ? currentEditRowIndex : undefined,
        tanggal: document.getElementById('poTanggal').value,
        kodeBarang: document.getElementById('poKode').value,
        namaBarang: document.getElementById('poNama').value,
        pic: document.getElementById('poPic').value,
        jumlah: parseInt(document.getElementById('poJumlah').value, 10),
        operator: localStorage.getItem('po_user') || localStorage.getItem('gudang_staff_name') || 'Staf Gudang',
        periode: activePeriodeLabel
    };
    try {
        const res = await fetch(WEB_APP_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(dataPO) });
        const result = await res.json();
        if (result.status !== 'success') throw new Error(result.message || 'Gagal');
        if (!isEditMode) await tambahKeBatchWaPo(dataPO);
        await showCustomModal({ title: "Berhasil", message: "Data PO tersimpan.", type: "success" });
        resetFormPoKeAwal();
    } catch (err) {
        await showCustomModal({ title: "Gagal", message: err.message || "Error kirim PO", type: "error" });
    }
}

function openRiwayatModal() {
    const modal = document.getElementById('riwayatModal');
    if (modal) modal.style.display = 'flex';
    loadRiwayatPOData();
}
function closeRiwayatModal() {
    const modal = document.getElementById('riwayatModal');
    if (modal) modal.style.display = 'none';
}
async function loadRiwayatPOData() {
    const tbody = document.getElementById('modalRiwayatTableBody');
    if (!tbody) return;
    tbody.innerHTML = `<tr><td colspan="6" style="padding:20px;text-align:center;color:#94a3b8;">Memuat...</td></tr>`;
    try {
        const res = await fetch(`${WEB_APP_URL}?action=getRiwayatPO&t=${Date.now()}`);
        const data = await res.json();
        const rows = (data.status === 'success' && Array.isArray(data.data)) ? data.data.slice().reverse() : [];
        tbody.innerHTML = rows.length ? rows.map(row => `
            <tr>
                <td>${escapeHtml(row.tanggal || row.tgl || '-')}</td>
                <td style="color:#38bdf8;font-weight:700;">${escapeHtml(row.kodeBarang || row.kode || '-')}</td>
                <td>${escapeHtml(row.namaBarang || row.nama || '-')}</td>
                <td>${escapeHtml(row.pic || '-')}</td>
                <td style="text-align:right;font-weight:700;">${escapeHtml(row.jumlah || 0)}</td>
                <td class="riwayat-aksi-col">
                    <button type="button" class="btn-aksi-icon edit" onclick="editRiwayatPO(${Number(row.rowIndex || row.row || 0)},'${escapeJsAttr(row.tanggal || '')}','${escapeJsAttr(row.kodeBarang || '')}','${escapeJsAttr(row.namaBarang || '')}','${escapeJsAttr(row.pic || '')}',${Number(row.jumlah) || 0})"><i class="fa-solid fa-pen"></i></button>
                    <button type="button" class="btn-aksi-icon hapus" onclick="hapusRiwayatPO(${Number(row.rowIndex || row.row || 0)},'${escapeJsAttr(row.kodeBarang || '')}','${escapeJsAttr(row.namaBarang || '')}')"><i class="fa-solid fa-trash"></i></button>
                </td>
            </tr>
        `).join('') : `<tr><td colspan="6" style="padding:20px;text-align:center;color:#94a3b8;">Belum ada riwayat.</td></tr>`;
    } catch (e) {
        tbody.innerHTML = `<tr><td colspan="6" style="padding:20px;text-align:center;color:#ef4444;">Gagal memuat riwayat.</td></tr>`;
    }
}
function editRiwayatPO(rowIndex, tanggal, kode, nama, pic, jumlah) {
    currentEditRowIndex = rowIndex;
    document.getElementById('poTanggal').value = tanggal;
    document.getElementById('poKode').value = kode;
    document.getElementById('poNama').value = nama;
    document.getElementById('poPic').value = pic;
    document.getElementById('poJumlah').value = jumlah;
    document.getElementById('triggerModal').textContent = `${kode} - ${nama}`;
    closeRiwayatModal();
    checkFormValidity();
}
async function hapusRiwayatPO(rowIndex, kode, nama) {
    if (!await showCustomModal({ title: "Hapus PO", message: `Hapus ${kode} - ${nama}?`, type: "warning", showCancel: true, confirmText: "Hapus" })) return;
    await fetch(WEB_APP_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'deletePO', rowIndex, periode: activePeriodeLabel }) });
    loadRiwayatPOData();
}

window.addEventListener('DOMContentLoaded', async () => {
    try {
        injectModernStyles();
        updateRealTimeClock();
        initWeatherPoWidget();
        lockRoamBoxTrack();
        perbaruiTampilanPeriodeAktif(activePeriodeLabel);
        switchAuthMode('login');
        await muatWebAppUrlAktif();

        const savedUser = localStorage.getItem('po_user');
        const savedLoginDate = localStorage.getItem(PO_LOGIN_DATE_STORAGE_KEY);
        if (savedUser && savedLoginDate === getLocalDateString()) {
            tampilkanFormPO(savedUser);
        } else {
            document.getElementById('poSection')?.classList.add('hidden');
            document.getElementById('loginSection')?.classList.remove('hidden');
            initKeamananLoginModal();
        }

        window.applyRolePermissionsUI();

        document.getElementById('triggerModal')?.addEventListener('click', openSearchModal);
        document.getElementById('btnCloseModal')?.addEventListener('click', closeSearchModal);
        document.getElementById('searchInputPopup')?.addEventListener('input', (e) => renderItemList(e.target.value));
        document.getElementById('btnToggleScanner')?.addEventListener('click', toggleScanner);
        document.getElementById('poJumlah')?.addEventListener('input', checkFormValidity);
        document.getElementById('poTanggal')?.addEventListener('change', checkFormValidity);

        const popupSearch = document.getElementById('popupSearch');
        popupSearch?.addEventListener('click', (e) => { if (e.target === popupSearch) closeSearchModal(); });

        const riwayatModal = document.getElementById('riwayatModal');
        riwayatModal?.addEventListener('click', (e) => { if (e.target === riwayatModal) closeRiwayatModal(); });

        const modalWa = document.getElementById('modalKirimWaPo');
        modalWa?.addEventListener('click', (e) => { if (e.target === modalWa) closeModalKirimWaPo(); });

        document.addEventListener('click', (e) => {
            const picker = document.getElementById('waMasterPicker');
            const dropdown = document.getElementById('waMasterDropdown');
            if (picker && dropdown && !picker.contains(e.target)) {
                dropdown.style.display = 'none';
            }
        });
    } catch (err) {
        console.error('DOMContentLoaded PO error:', err);
    } finally {
        setTimeout(tutupSplashDariScript, 200);
    }
});
