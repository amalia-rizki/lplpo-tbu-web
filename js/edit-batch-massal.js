// Edit massal nomor batch dan ED lewat Excel (dari Stok → Batch).
// Alur: unduh Excel batch → isi kolom "No batch baru" / "ED baru" → unggah → tinjau → terapkan.
// Sel kosong = tidak diubah; "-" = dikosongkan. Stok dan mutasi tidak berubah (batch tetap record yang sama).
// Memakai pembaca xlsx dari impor-obat.js.

// "2027-05", "2027-5", "05/2027", "2027-05-31", angka seri Excel → "YYYY-MM"; "" bila tidak dikenali
function editBatchBulan(teks) {
  var s = String(teks === undefined || teks === null ? "" : teks).trim(), m;
  if ((m = s.match(/^(\d{4})[-\/.](\d{1,2})(?:[-\/.]\d{1,2})?/))) return m[1] + "-" + ("0" + m[2]).slice(-2);
  if ((m = s.match(/^(\d{1,2})[-\/.](\d{4})$/))) return m[2] + "-" + ("0" + m[1]).slice(-2);
  if (/^\d{5}(\.\d+)?$/.test(s)) { // angka seri tanggal Excel
    var d = new Date(Math.round((Number(s) - 25569) * 86400000));
    return d.getUTCFullYear() + "-" + ("0" + (d.getUTCMonth() + 1)).slice(-2);
  }
  return "";
}

function bukaEditBatchMassal(onSelesai) {
  var overlay = el("div", { class: "modal-overlay", role: "dialog", "aria-modal": "true", "aria-label": "Edit batch massal" });
  function tutup() { overlay.remove(); }
  tutupBilaKlikLuar(overlay, tutup);
  var kotak = el("div", { class: "modal-kotak" });
  overlay.appendChild(kotak);
  var adaPerubahan = false;
  var tombolX = el("button", { type: "button", class: "modal-tutup", "aria-label": "Tutup" }, "✕");
  tombolX.addEventListener("click", function () { tutup(); if (adaPerubahan && onSelesai) onSelesai(); });
  kotak.appendChild(el("div", { class: "modal-judul" }, [el("strong", {}, "Edit batch massal (Excel)"), tombolX]));
  var badan = el("div", { class: "mob-form" });
  kotak.appendChild(badan);
  var pesan = el("p", { class: "pesan", hidden: true, "aria-live": "polite" });
  function tampilPesan(t, galat) { pesan.textContent = t; pesan.className = "pesan" + (galat ? " galat" : ""); pesan.hidden = !t; }

  badan.appendChild(el("p", { style: "margin-top:0" },
    "Bisa juga mengunggah Excel SO kabupaten yang sudah kamu isi kolom KEPUTUSAN di sheet Tinjauan. Atau cara manual: 1. Unduh Excel batch yang ada stoknya. 2. Isi kolom No batch baru dan/atau ED baru (format 2027-05) hanya pada baris yang mau diubah, lalu unggah kembali. " +
    "Sel kosong tidak mengubah apa-apa; isi tanda - untuk mengosongkan. Stok dan mutasi tidak berubah."));
  var tUnduh = el("button", { type: "button", class: "btn btn-garis" }, "Unduh Excel");
  badan.appendChild(el("div", { class: "field" }, [tUnduh]));
  var inpBerkas = el("input", { type: "file", id: "edit-batch-berkas", accept: ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  badan.appendChild(el("div", { class: "field" }, [el("label", { "for": "edit-batch-berkas" }, "Unggah Excel yang sudah diisi"), inpBerkas]));
  badan.appendChild(pesan);
  var hasil = el("div", { "aria-live": "polite" });
  badan.appendChild(hasil);

  var cache = null;
  function muatBatch() {
    return fetchSemua("batch", { sort: "nomor_batch", expand: "obat" }).then(function (semua) { cache = semua; return semua; });
  }
  function dataObat(b) { return (b.expand && (b.expand.obat || b.expand.daftar_obat)) || {}; }
  function stokDari(b) { return Number(b.stok_sistem !== null && b.stok_sistem !== undefined ? b.stok_sistem : (b.stok_awal || 0)) || 0; }

  tUnduh.addEventListener("click", function () {
    tUnduh.disabled = true; tampilPesan("Menyiapkan...", false);
    muatBatch().then(function (semua) {
      tUnduh.disabled = false; tampilPesan("", false);
      var ada = semua.filter(function (b) { return stokDari(b) !== 0; }).sort(function (a, b) {
        return String(dataObat(a).kode || "").localeCompare(String(dataObat(b).kode || "")) ||
               String(a.nomor_batch || "").localeCompare(String(b.nomor_batch || ""));
      });
      var baris = [[
        { v: "ID (jangan diubah)", g: "header" }, { v: "Kode", g: "header" }, { v: "Nama obat", g: "header" },
        { v: "No batch sekarang", g: "header" }, { v: "ED sekarang", g: "header" }, { v: "Stok sistem", g: "header" },
        { v: "No batch baru", g: "header" }, { v: "ED baru (2027-05)", g: "header" }
      ]];
      ada.forEach(function (b) {
        var o = dataObat(b);
        baris.push([
          { v: b.id, g: "teks" }, { v: o.kode || "", g: "teks" }, { v: o.nama_utama || "", g: "teks" },
          { v: (b.nomor_batch || "").trim(), g: "teks" }, { v: kunciED(b.expired_date), g: "teks" },
          { v: stokDari(b), g: "angka" }, { v: "", g: "teks" }, { v: "", g: "teks" }
        ]);
      });
      unduhBlob(buatXlsx([{ nama: "Batch", kolom: [18, 10, 44, 20, 12, 12, 20, 18], baris: baris, bekuBaris: 1, bekuKolom: 3 }]),
        "Edit batch massal.xlsx");
    }, function (err) {
      tUnduh.disabled = false; tampilPesan((err && err.pesan) || "Gagal memuat batch.", true);
    });
  });

  inpBerkas.addEventListener("change", function () {
    var f = inpBerkas.files && inpBerkas.files[0];
    hasil.textContent = ""; if (!f) return;
    tampilPesan("Membaca berkas...", false);
    var baca = f.arrayBuffer ? f.arrayBuffer() : new Response(f).arrayBuffer();
    // batch dimuat ulang agar pemeriksaan kembar memakai data terbaru
    Promise.all([baca.then(function (ab) { return xlsxBacaLembarPertama(ab, "Tinjauan"); }), muatBatch()]).then(function (h) {
      tampilPesan("", false);
      tinjau(h[0], h[1]);
    }, function (err) {
      tampilPesan((err && (err.pesan || err.message)) || "Gagal membaca berkas.", true);
    });
  });

  // Format helper "Tinjauan" (dari Excel SO kabupaten): cocokkan batch kita lewat Kode + Batch kita + ED kita,
  // lalu ubah menjadi baris format biasa [id, no batch baru, ed baru].
  function dariTinjauan(baris, batchSemua) {
    var kep = (baris[0] || []).map(function (x) { return String(x || "").trim().toLowerCase(); });
    function k(aw) { for (var i = 0; i < kep.length; i++) if (kep[i].indexOf(aw) === 0) return i; return -1; }
    var cKode = k("kode kita"), cBatch = k("batch kita"), cEdK = k("ed kita"), cBT = k("batch template"), cEdT = k("ed template (teks)"), cKep = k("keputusan");
    if (cKode < 0 || cBatch < 0 || cBT < 0 || cEdT < 0 || cKep < 0) return null;
    var indeks = {};
    batchSemua.forEach(function (b) {
      var o = dataObat(b), kunci = String(o.kode || "").toUpperCase() + "|" + String(b.nomor_batch || "").trim().toUpperCase() + "|" + kunciED(b.expired_date);
      (indeks[kunci] = indeks[kunci] || []).push(b);
    });
    var keluar = [["id", "no batch baru", "ed baru"]], dilewati = [], dipakai = {}, ganda = {};
    for (var r = 1; r < baris.length; r++) {
      var x = baris[r], kep2 = String(x[cKep] || "").trim().toLowerCase();
      if (!kep2) continue;
      var kode = String(x[cKode] || "").trim().toUpperCase(), bk = String(x[cBatch] || "").trim().toUpperCase();
      var edk = String(x[cEdK] === undefined ? "" : x[cEdK]).trim();
      var cocok = indeks[kode + "|" + bk + "|" + edk] || [];
      var label = (kode || "?") + " " + (bk || "tanpa batch");
      if (cocok.length !== 1) { dilewati.push(label + (cocok.length ? " (lebih dari satu batch cocok)" : " (batch kita tidak ditemukan)")); continue; }
      var bt = String(x[cBT] || "").trim(), et = String(x[cEdT] || "").trim();
      var ubahNo = kep2 === "ikut template" || kep2 === "batch saja", ubahEd = kep2 === "ikut template" || kep2 === "ed saja";
      if (!ubahNo && !ubahEd) { dilewati.push(label + " (keputusan tidak dikenal: " + kep2 + ")"); continue; }
      if (ubahNo && (!bt || /^\d{2}\/\d{2}\/\d{4}$/.test(bt))) { dilewati.push(label + " (nomor batch template kosong/rusak, ubah manual)"); continue; }
      if (ubahEd && !et) { dilewati.push(label + " (ED template kosong)"); continue; }
      var id = cocok[0].id;
      if (dipakai[id]) { ganda[id] = true; }
      dipakai[id] = true;
      keluar.push([id, ubahNo ? bt : "", ubahEd ? et : "", label]);
    }
    // satu batch kita ditunjuk oleh dua baris → ambigu, lewati semuanya
    var final = [keluar[0]];
    for (var q = 1; q < keluar.length; q++) {
      if (ganda[keluar[q][0]]) dilewati.push(keluar[q][3] + " (dipilih untuk lebih dari satu baris template)"); else final.push(keluar[q]);
    }
    return { baris: final, dilewati: dilewati };
  }

  function tinjau(baris, batchSemua) {
    var tj = dariTinjauan(baris, batchSemua), infoTj = "";
    if (tj) {
      baris = tj.baris;
      if (tj.dilewati.length) infoTj = tj.dilewati.length + " baris keputusan dilewati: " + tj.dilewati.slice(0, 5).join("; ") + (tj.dilewati.length > 5 ? "; …" : "");
    }
    var kepala = (baris[0] || []).map(function (x) { return String(x || "").trim().toLowerCase(); });
    function kol(awalan) { for (var i = 0; i < kepala.length; i++) if (kepala[i].indexOf(awalan) === 0) return i; return -1; }
    var cId = kol("id"), cNo = kol("no batch baru"), cEd = kol("ed baru");
    if (cId < 0 || (cNo < 0 && cEd < 0)) {
      tampilPesan("Judul kolom tidak dikenali. Pakai Excel hasil unduhan dari tombol di atas (kolom ID, No batch baru, ED baru).", true);
      return;
    }
    var peta = {}; batchSemua.forEach(function (b) { peta[b.id] = b; });
    var calon = [], sama = 0, tidakDikenal = [], salahED = [];
    for (var r = 1; r < baris.length; r++) {
      var x = baris[r], id = String(x[cId] || "").trim();
      if (!id) continue;
      var b = peta[id];
      if (!b) { tidakDikenal.push(id); continue; }
      var noBaru = b.nomor_batch || "", edBaru = b.expired_date || "";
      var patch = {}, ket = [];
      if (cNo >= 0) {
        var n = String(x[cNo] === undefined ? "" : x[cNo]).trim();
        if (n !== "") {
          var nn = n === "-" ? "" : n.toUpperCase();
          if (nn !== String(b.nomor_batch || "").trim()) { patch.nomor_batch = nn; noBaru = nn; ket.push("batch: " + (String(b.nomor_batch || "").trim() || "kosong") + " → " + (nn || "kosong")); }
        }
      }
      if (cEd >= 0) {
        var e = String(x[cEd] === undefined ? "" : x[cEd]).trim();
        if (e !== "") {
          var ed;
          if (e === "-") ed = "";
          else { var ym = editBatchBulan(e); if (!ym) { salahED.push(id); continue; } ed = edDariBulan(ym, b.expired_date); }
          if (kunciED(ed) !== kunciED(b.expired_date)) { patch.expired_date = ed; edBaru = ed; ket.push("ED: " + (kunciED(b.expired_date) || "kosong") + " → " + (kunciED(ed) || "kosong")); }
        }
      }
      if (!ket.length) { sama++; continue; }
      calon.push({ b: b, patch: patch, ket: ket.join("; "), no: noBaru, ed: edBaru });
    }
    // Pemeriksaan kembar: obat yang sama, nomor batch + ED sama persis dengan batch lain (setelah semua perubahan)
    var akhir = {}; // kunci → jumlah
    var nasib = {}; batchSemua.forEach(function (b) { nasib[b.id] = { no: String(b.nomor_batch || "").trim(), ed: b.expired_date || "" }; });
    calon.forEach(function (c) { nasib[c.b.id] = { no: String(c.no || "").trim(), ed: c.ed || "" }; });
    batchSemua.forEach(function (b) {
      var s = nasib[b.id], k = (b.obat || b.daftar_obat) + "|" + s.no.toUpperCase() + "|" + kunciED(s.ed);
      akhir[k] = (akhir[k] || 0) + 1;
    });
    var perubahan = [], kembar = [];
    calon.forEach(function (c) {
      var s = nasib[c.b.id], k = (c.b.obat || c.b.daftar_obat) + "|" + s.no.toUpperCase() + "|" + kunciED(s.ed);
      if (akhir[k] > 1) kembar.push(c); else perubahan.push(c);
    });

    hasil.textContent = "";
    var ringkas = perubahan.length + " batch akan diubah · " + sama + " tidak berubah";
    if (tidakDikenal.length) ringkas += " · " + tidakDikenal.length + " ID tidak dikenal (dilewati)";
    if (salahED.length) ringkas += " · " + salahED.length + " ED tidak terbaca (dilewati, pakai format 2027-05)";
    hasil.appendChild(el("p", {}, ringkas + "."));
    if (infoTj) hasil.appendChild(el("p", { class: "pesan galat", style: "font-size:13px" }, infoTj));
    if (kembar.length) {
      hasil.appendChild(el("p", { class: "pesan galat" }, kembar.length + " baris dilewati karena hasilnya sama persis dengan batch lain pada obat yang sama. Gabungkan lewat Gabung batch di Stockopname:"));
      hasil.appendChild(el("ul", { style: "font-size:13px; padding-left:18px; max-height:160px; overflow:auto" }, kembar.slice(0, 15).map(function (c) {
        var o = dataObat(c.b); return el("li", {}, (o.kode || "") + " · " + (o.nama_utama || "") + " — " + c.ket);
      })));
    }
    if (!perubahan.length) return;
    hasil.appendChild(el("ul", { style: "font-size:13px; padding-left:18px; max-height:200px; overflow:auto" }, perubahan.slice(0, 15).map(function (c) {
      var o = dataObat(c.b); return el("li", {}, (o.kode || "") + " · " + (o.nama_utama || "") + " — " + c.ket);
    })));
    if (perubahan.length > 15) hasil.appendChild(el("p", { class: "pudar", style: "font-size:12px" }, "…dan " + (perubahan.length - 15) + " lainnya."));
    var tTerap = el("button", { type: "button", class: "btn btn-hijau" }, "Terapkan " + perubahan.length + " perubahan");
    hasil.appendChild(tTerap);
    tTerap.addEventListener("click", function () { terapkan(perubahan, tTerap); });
  }

  function terapkan(perubahan, tombol) {
    tombol.disabled = true; inpBerkas.disabled = true;
    var selesai = 0, ok = 0, gagal = [], urutan = 0;
    function progres() { tampilPesan("Menyimpan " + selesai + " / " + perubahan.length + "...", false); }
    progres();
    function satu() {
      if (urutan >= perubahan.length) return Promise.resolve();
      var p = perubahan[urutan++];
      return LPLPO.ubah("batch", p.b.id, p.patch).then(function () { ok++; }, function (err) {
        var o = dataObat(p.b);
        if (err && (err.status === 401 || err.status === 403)) { gagal.push((o.kode || p.b.id) + " — sesi habis"); urutan = perubahan.length; return; }
        gagal.push((o.kode || p.b.id) + " — ditolak: " + ((err && err.pesan) || "kesalahan tidak diketahui"));
      }).then(function () { selesai++; progres(); return satu(); });
    }
    Promise.all([satu(), satu(), satu(), satu()]).then(function () {
      if (ok) adaPerubahan = true;
      hasil.textContent = "";
      tampilPesan(ok + " batch berhasil diubah" + (gagal.length ? ", " + gagal.length + " gagal." : "."), gagal.length > 0);
      if (gagal.length) {
        hasil.appendChild(el("ul", { style: "font-size:13px; padding-left:18px; max-height:200px; overflow:auto" },
          gagal.slice(0, 20).map(function (g) { return el("li", {}, g); })));
      }
      inpBerkas.value = ""; inpBerkas.disabled = false;
    });
  }

  document.body.appendChild(overlay);
}
