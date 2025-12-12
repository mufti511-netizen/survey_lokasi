// script.js -------------------------------------------------------------
// Initial setup: Leaflet maps, marker, listeners, validation, JSON export
// -----------------------------------------------------------------------

// Default start coordinates (Jakarta)
const START_LAT = -6.200000;
const START_LNG = 106.816666;

// Leaflet map objects
let mapMain, mapMini, markerMain, markerMini;

// Utility: create check icon (✔️ / ❌)
// Utility: create check icon (Heroicons ✔️ / ❌)
function setCheck(id, ok) {
    const el = document.getElementById(id);
    if (!el) return;

    el.innerHTML = ok
        ? `
        <svg class="w-6 h-6 text-green-400" viewBox="0 0 24 24" fill="none">
            <path d="M9 12.75L11.25 15 15 9.75" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`
        : `
        <svg class="w-6 h-6 text-red-400" viewBox="0 0 24 24" fill="none">
            <path d="M15 9L9 15M9 9l6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`;
}


// Initialize maps
function initMaps() {
    // Map main
    mapMain = L.map("mapMain", { attributionControl: false }).setView([START_LAT, START_LNG], 13);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png").addTo(mapMain);

    // Map mini (no zoom control)
    mapMini = L.map("mapMini", { zoomControl: false, attributionControl: false }).setView([START_LAT, START_LNG], 13);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png").addTo(mapMini);

    // Custom green icon (TNI style) - external image
    const greenIcon = L.icon({
        iconUrl: "https://cdn-icons-png.flaticon.com/512/684/684908.png",
        iconSize: [36, 36],
        iconAnchor: [18, 36]
    });

    markerMain = L.marker([START_LAT, START_LNG], { icon: greenIcon }).addTo(mapMain);
    markerMini = L.marker([START_LAT, START_LNG], { icon: greenIcon }).addTo(mapMini);

    // Click on main map -> fill coords + move markers and mini map view
    mapMain.on("click", function (e) {
        const lat = Number(e.latlng.lat.toFixed(6));
        const lng = Number(e.latlng.lng.toFixed(6));

        document.getElementById("lat").value = lat;
        document.getElementById("lng").value = lng;

        markerMain.setLatLng([lat, lng]);
        markerMini.setLatLng([lat, lng]);
        mapMini.setView([lat, lng], 13);

        // update mini map iframe? we use leaflet mini map already
        validateAll(); // run validation & recalculation when coords change
    });

    // If user manually edits lat/lng, update markers
    ["lat", "lng"].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener("input", function () {
            const lat = Number(document.getElementById("lat").value);
            const lng = Number(document.getElementById("lng").value);
            if (!isNaN(lat) && !isNaN(lng)) {
                markerMain.setLatLng([lat, lng]);
                markerMini.setLatLng([lat, lng]);
                mapMain.setView([lat, lng], 15);
                mapMini.setView([lat, lng], 13);
            }
            validateAll();
        });
    });
}

// Calculate area and update UI
function hitungLuas() {
    const p = Number(document.getElementById("panjang").value) || 0;
    const l = Number(document.getElementById("lebar").value) || 0;
    const luas = p * l;
    document.getElementById("luasResult").textContent = isNaN(luas) ? 0 : luas;
    const ok = !isNaN(luas) && luas >= 900;
    setCheck("chk_luas", ok);
    return ok;
}

// Check numeric indicator with threshold
function checkNumeric(idInput, idCheck, minValue) {
    const val = Number(document.getElementById(idInput).value);
    const ok = !isNaN(val) && val >= minValue;
    setCheck(idCheck, ok);
    return ok;
}

// Check select or choice (expected values)
function checkSelect(idInput, idCheck, goodValues) {
    const val = document.getElementById(idInput).value;
    const ok = goodValues.includes(val);
    setCheck(idCheck, ok);
    return ok;
}

// Validate admin uploads existence (but not content)
function checkUploads() {
    const status = document.getElementById("statusLahan").files.length > 0;
    setCheck("chk_status", status);
    const photosOk =
        document.getElementById("fotoKiri").files.length > 0 &&
        document.getElementById("fotoKanan").files.length > 0 &&
        document.getElementById("fotoDepan").files.length > 0 &&
        document.getElementById("fotoBelakang").files.length > 0;

    setCheck("chk_photos", photosOk);
    return { status, photosOk };
}

// Compute overall percentage based on technical indicators:
// indicators used: luas, sutet, sungai, muka, tanah, akses, ramai  (7 items)
function computePercentageAndRemark() {
    const checks = [];
    checks.push(hitungLuas()); // luas
    checks.push(checkNumeric("sutet", "chk_sutet", 50)); // SUTET
    checks.push(checkNumeric("sungai", "chk_sungai", 30)); // Sungai
    checks.push(checkNumeric("muka", "chk_muka", 30)); // Muka
    checks.push(checkSelect("tanah", "chk_tanah", ["cocok"])); // Tipe tanah
    checks.push(checkSelect("akses", "chk_akses", ["baik"])); // Akses
    checks.push(checkSelect("ramai", "chk_ramai", ["rendah", "sedang"])); // Keramaian ideal: rendah/sedang (treat tinggi as not ideal)

    const total = checks.length;
    const passed = checks.filter(Boolean).length;
    const percent = Math.round((passed / total) * 100);

    let remark = "";
    if (percent >= 90) remark = "LAYAK";
    else if (percent >= 70) remark = "LAYAK DENGAN CATATAN";
    else remark = "TIDAK LAYAK";

    // populate UI
    document.getElementById("percent").textContent = percent + "%";
    document.getElementById("remark").textContent = remark;

    return { percent, remark, passed, total };
}

// Create list of failed indicators (human readable)
function getFailedIndicators() {
    const failed = [];

    const luasOk = hitungLuas();
    if (!luasOk) failed.push("Luas lahan kurang dari 900 m²");

    const sutetOk = Number(document.getElementById("sutet").value);
    if (isNaN(sutetOk) || sutetOk < 50) failed.push("Jarak ke SUTET kurang dari 50 m");

    const sungaiOk = Number(document.getElementById("sungai").value);
    if (isNaN(sungaiOk) || sungaiOk < 30) failed.push("Jarak ke sungai kurang dari 30 m");

    const mukaOk = Number(document.getElementById("muka").value);
    if (isNaN(mukaOk) || mukaOk < 30) failed.push("Muka lahan kurang dari 30 m");

    const tanahVal = document.getElementById("tanah").value;
    if (tanahVal !== "cocok") failed.push("Tipe tanah tidak sesuai (harus 'Cocok')");

    const aksesVal = document.getElementById("akses").value;
    if (aksesVal !== "baik") failed.push("Akses jalan tidak memadai (harus 'Baik')");

    const ramaiVal = document.getElementById("ramai").value;
    if (ramaiVal === "" || ramaiVal === "tinggi") failed.push("Tingkat keramaian tidak ideal (harus Rendah/Sedang)");

    return failed;
}

// Validate entire form before sending (fields + numeric + uploads)
function validateBeforeSend() {
    const errors = [];

    // Coordinates
    const lat = document.getElementById("lat").value;
    const lng = document.getElementById("lng").value;
    if (!lat || !lng) errors.push("Koordinat (latitude/longitude) harus diisi.");

    // Dimension
    const p = Number(document.getElementById("panjang").value);
    const l = Number(document.getElementById("lebar").value);
    if (isNaN(p) || p <= 0) errors.push("Panjang lahan harus angka > 0.");
    if (isNaN(l) || l <= 0) errors.push("Lebar lahan harus angka > 0.");

    // Technical numeric checks presence
    ["sutet", "sungai", "muka"].forEach(id => {
        const v = document.getElementById(id).value;
        if (v === "" || isNaN(Number(v))) errors.push(`${id.toUpperCase()} harus diisi dengan angka.`);
    });

    // Selects
    if (!document.getElementById("tanah").value) errors.push("Tipe tanah harus dipilih.");
    if (!document.getElementById("akses").value) errors.push("Akses jalan harus dipilih.");
    if (!document.getElementById("ramai").value) errors.push("Keramaian harus dipilih.");

    // Uploads
    const uploads = checkUploads();
    if (!uploads.status) errors.push("Dokumen status lahan belum diupload.");
    if (!uploads.photosOk) errors.push("Semua 4 foto batas wilayah harus diupload.");

    return errors;
}

// Build JSON object for export (file names for file inputs)
function buildSurveyJSON() {
    const filesToNames = (elId) => {
        const el = document.getElementById(elId);
        if (!el || !el.files) return null;
        const arr = [];
        for (let i = 0; i < el.files.length; i++) arr.push(el.files[i].name);
        return arr;
    };

    const obj = {
        lokasi: {
            lat: document.getElementById("lat").value,
            lng: document.getElementById("lng").value
        },
        dimensi: {
            panjang: document.getElementById("panjang").value,
            lebar: document.getElementById("lebar").value,
            luas: document.getElementById("luasResult").textContent
        },
        teknis: {
            sutet_m: document.getElementById("sutet").value,
            sungai_m: document.getElementById("sungai").value,
            muka_m: document.getElementById("muka").value,
            tipe_tanah: document.getElementById("tanah").value,
            akses_jalan: document.getElementById("akses").value,
            keramaian: document.getElementById("ramai").value
        },
        administratif: {
            dok_status_lahan: filesToNames("statusLahan"),
            foto_kiri: filesToNames("fotoKiri"),
            foto_kanan: filesToNames("fotoKanan"),
            foto_depan: filesToNames("fotoDepan"),
            foto_belakang: filesToNames("fotoBelakang")
        },
        hasil: computePercentageAndRemark()
    };

    // add failed indicators list
    obj.hasil.failed_indicators = getFailedIndicators();

    return obj;
}

// Create and show modal popup with JSON summary and failed list
function showConfirmationModal(jsonObj, onConfirm, onCancel) {
    // create backdrop
    let back = document.createElement("div");
    back.id = "surveyModalBackdrop";
    back.style.position = "fixed";
    back.style.inset = "0";
    back.style.background = "rgba(0,0,0,0.65)";
    back.style.zIndex = 9999;
    back.style.display = "flex";
    back.style.alignItems = "center";
    back.style.justifyContent = "center";

    // modal box
    let box = document.createElement("div");
    box.style.background = "#243424";
    box.style.border = "1px solid #3b583b";
    box.style.color = "#d6ffd6";
    box.style.padding = "18px";
    box.style.borderRadius = "10px";
    box.style.width = "92%";
    box.style.maxWidth = "720px";
    box.style.maxHeight = "80vh";
    box.style.overflowY = "auto";

    // header
    let h = document.createElement("h3");
    h.textContent = "Konfirmasi Data Survei";
    h.style.fontSize = "18px";
    h.style.marginBottom = "8px";
    h.style.color = "#a5ff8f";
    box.appendChild(h);

    // remark & percent
    const per = jsonObj.hasil.percent || jsonObj.hasil.persen || jsonObj.hasil.persen;
    const remarkText = jsonObj.hasil.remark || jsonObj.hasil.remark;
    let info = document.createElement("p");
    info.innerHTML = `<strong>Persentase:</strong> ${jsonObj.hasil.percent ?? jsonObj.hasil.persen ?? document.getElementById("percent").textContent}<br>
                      <strong>Remark:</strong> ${jsonObj.hasil.remark ?? document.getElementById("remark").textContent}`;
    info.style.marginBottom = "10px";
    box.appendChild(info);

    // failed list
    if (jsonObj.hasil.failed_indicators && jsonObj.hasil.failed_indicators.length > 0) {
        let failTitle = document.createElement("p");
        failTitle.textContent = "Indikator yang tidak memenuhi:";
        failTitle.style.color = "#ffb4b4";
        failTitle.style.fontWeight = "600";
        failTitle.style.marginTop = "6px";
        box.appendChild(failTitle);

        let ul = document.createElement("ul");
        ul.style.marginLeft = "18px";
        ul.style.marginBottom = "12px";
        jsonObj.hasil.failed_indicators.forEach(it => {
            let li = document.createElement("li");
            li.textContent = it;
            li.style.color = "#ff7b7b";
            ul.appendChild(li);
        });
        box.appendChild(ul);
    } else {
        let okMsg = document.createElement("p");
        okMsg.textContent = "Semua indikator memenuhi syarat.";
        okMsg.style.color = "#bfffc5";
        okMsg.style.marginBottom = "12px";
        box.appendChild(okMsg);
    }

    // show JSON snippet (pretty)
    let pre = document.createElement("pre");
    pre.style.background = "#1b2a1b";
    pre.style.padding = "8px";
    pre.style.border = "1px solid #334933";
    pre.style.borderRadius = "6px";
    pre.style.maxHeight = "220px";
    pre.style.overflowY = "auto";
    pre.textContent = JSON.stringify(jsonObj, null, 2);
    box.appendChild(pre);

    // buttons
    let btnRow = document.createElement("div");
    btnRow.style.display = "flex";
    btnRow.style.gap = "10px";
    btnRow.style.marginTop = "12px";

    let cancelBtn = document.createElement("button");
    cancelBtn.textContent = "Batal";
    cancelBtn.className = "btn-green";
    cancelBtn.onclick = () => {
        document.body.removeChild(back);
        if (onCancel) onCancel();
    };

    let confirmBtn = document.createElement("button");
    confirmBtn.textContent = "Konfirmasi & Kirim";
    confirmBtn.style.background = "#2d5f2d";
    confirmBtn.style.color = "#fff";
    confirmBtn.style.border = "none";
    confirmBtn.style.padding = "8px 12px";
    confirmBtn.style.borderRadius = "6px";
    confirmBtn.onclick = () => {
        document.body.removeChild(back);
        if (onConfirm) onConfirm();
    };

    btnRow.appendChild(cancelBtn);
    btnRow.appendChild(confirmBtn);
    box.appendChild(btnRow);

    back.appendChild(box);
    document.body.appendChild(back);
}

// Main send function (attached to button)
function kirimData() {
    // clear previous error
    const errorBox = document.getElementById("errorMessage");
    errorBox.classList.add("hidden");
    errorBox.textContent = "";

    // validate input
    const errors = validateBeforeSend();
    if (errors.length > 0) {
        errorBox.textContent = "⚠ " + errors.join(" • ");
        errorBox.classList.remove("hidden");
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
    }

    // compute & build json
    const surveyObj = buildSurveyJSON();

    // console debug
    console.log("Survey JSON (preview):", surveyObj);

    // show modal confirm with JSON + failed list
    showConfirmationModal(surveyObj, () => {
        // On confirm: store JSON string and redirect to result page
        localStorage.setItem("hasilSurvey", JSON.stringify(surveyObj));
        // Also store readable copy for backward compatibility
        localStorage.setItem("hasilSurvey_pretty", JSON.stringify(surveyObj, null, 2));
        window.location.href = "result.html";
    }, () => {
        // on cancel - do nothing
        console.log("User cancelled sending survey.");
    });
}

// Validate all on change for live UI updates
function validateAll() {
    hitungLuas();
    checkNumeric("sutet", "chk_sutet", 50);
    checkNumeric("sungai", "chk_sungai", 30);
    checkNumeric("muka", "chk_muka", 30);
    checkSelect("tanah", "chk_tanah", ["cocok"]);
    checkSelect("akses", "chk_akses", ["baik"]);
    checkSelect("ramai", "chk_ramai", ["rendah", "sedang"]);
    checkUploads();
    computePercentageAndRemark();
}

// Wire up listeners on DOMContentLoaded
document.addEventListener("DOMContentLoaded", function () {
    initMaps();

    // input listeners
    ["panjang", "lebar", "sutet", "sungai", "muka", "tanah", "akses", "ramai",
     "statusLahan", "fotoKiri", "fotoKanan", "fotoDepan", "fotoBelakang"].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener("input", validateAll);
        el.addEventListener("change", validateAll);
    });

    // initial validate
    validateAll();
});
