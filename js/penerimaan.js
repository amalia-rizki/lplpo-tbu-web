// Halaman Penerimaan obat


// ---------- Halaman: Penerimaan ----------
function renderPenerimaan() {
  isi.textContent = "";
  isi.appendChild(judul("Penerimaan obat", "Catat obat masuk dari sumber eksternal."));
  var area = el("div", { class: "batas-dalam" });
  isi.appendChild(area);
  area.appendChild(el("p", { class: "status-koneksi" }, "Memuat data..."));

  // Baca prefill dari query hash (tombol + di histori)
  var qpPnr = bacaQueryHash();

  // Muat unit sumber (tipe = "sumber") dan daftar obat aktif paralel
  Promise.all([
    LPLPO.daftar("unit", { perPage: 100, sort: "nama", filter: 'tipe = "sumber" && aktif = true' }),
    fetchSemua("daftar_obat", { sort: "kode", expand: "kategori" }).then(function (l) { return { items: l }; })
  ]).then(function (hasil) {
    area.textContent = "";
    var unitList  = hasil[0].items;
    var obatList  = hasil[1].items;

    if (!unitList.length) {
      area.appendChild(el("section", { class: "panel" }, [
        el("p", { style: "margin:0" }, "Tidak ada unit sumber (tipe 'luar') yang aktif.")
      ]));
      return;
    }

    // State form — prefill dari query hash jika ada
    var prefillUnit = qpPnr.unit || "";
    var prefillTgl  = qpPnr.tgl  || hariIni();
    var state = {
      unitId: prefillUnit || (unitList.length === 1 ? unitList[0].id : ""),
      tanggal: prefillTgl,
      baris: []   // { obatId, batchId (null = baru), noBatch, ed, jumlah }
    };

    // ---------- Header form: unit sumber + tanggal ----------
    var pilUnit = el("select", { class: "pnr-select", id: "pnr-unit" },
      (unitList.length > 1 ? [el("option", { value: "" }, "— Pilih sumber —")] : [])
      .concat(unitList.map(function (u) {
        return el("option", { value: u.id }, u.nama);
      }))
    );
    if (state.unitId) pilUnit.value = state.unitId;
    var tglObj = buatInputTanggal(state.tanggal, function (iso) { state.tanggal = iso; }, { kelas: "pnr-tgl", label: "Tanggal penerimaan", id: "pnr-tgl" });
    var inpTgl = tglObj.el;
    pilUnit.addEventListener("change", function () { state.unitId = pilUnit.value; });

    var formHeader = el("div", { class: "panel pnr-header" }, [
      el("div", { class: "baris-isian" }, [
        el("div", { class: "field" }, [
          el("label", { "for": "pnr-unit" }, "Sumber"), pilUnit
        ]),
        el("div", { class: "field" }, [
          el("label", { "for": "pnr-tgl" }, "Tanggal"), inpTgl
        ])
      ])
    ]);
    area.appendChild(formHeader);

    // ---------- Tabel item ----------
    var tabelArea = el("div", { class: "batas-dalam" });
    area.appendChild(tabelArea);

    function gambarBaris() {
      tabelArea.textContent = "";
      var aktif = state.baris.filter(function (b) { return !b._hapus; });
      if (!aktif.length) {
        tabelArea.appendChild(el("p", { class: "status-koneksi" }, "Belum ada item. Tambahkan obat di bawah."));
      } else {
        aktif.forEach(function (b, idx) {
          tabelArea.appendChild(buatBarisItem(b, idx, obatList, gambarBaris));
        });
      }
    }

    // ---------- Tambah item ----------
    var cariObat = buatCariObat(obatList, function (o) {
      var sudahAda = state.baris.some(function (b) { return b.obatId === o.id && !b._hapus; });
      if (sudahAda) {
        // Obat sudah ada: tawarkan tambah baris baru (untuk batch berbeda) atau fokus ke baris pertama
        var namaO = o.nama_utama || o.kode || "obat ini";
        if (!window.confirm(namaO + " sudah ada dalam daftar.\n\nTambah baris baru untuk batch yang berbeda?")) {
          // Tidak — fokus ke jumlah baris pertama
          setTimeout(function () {
            var rows = tabelArea.querySelectorAll(".pnr-baris");
            var aktifRows = state.baris.filter(function(b){ return !b._hapus; });
            var idx = aktifRows.findIndex(function(b){ return b.obatId === o.id; });
            if (idx >= 0 && rows[idx]) {
              var inp = rows[idx].querySelector(".pnr-inp-jumlah");
              if (inp) inp.focus();
            }
          }, 50);
          return;
        }
        // Ya — tambah baris baru untuk batch kedua
      }
      state.baris.push({ obatId: o.id, tanpaBatch: !o.pakai_batch, batchId: null, noBatch: "", ed: "", jumlah: "" });
      gambarBaris();
      // Fokus ke batch select dulu (Tab lanjut ke jumlah)
      setTimeout(function () {
        var sels = tabelArea.querySelectorAll(".pnr-sel-batch");
        if (sels.length) sels[sels.length - 1].focus();
      }, 80);
    });

    var tombolObatBaru = el("button", { type: "button", class: "btn btn-garis btn-obat-baru" }, "+ Tambah obat baru");
    tombolObatBaru.addEventListener("click", function () {
      buatModalObatBaru(obatList, function (obatBaru) {
        // Langsung tambahkan ke baris penerimaan
        state.baris.push({ obatId: obatBaru.id, tanpaBatch: !obatBaru.pakai_batch, batchId: null, noBatch: "", ed: "", jumlah: "" });
        gambarBaris();
        setTimeout(function () {
          var sels = tabelArea.querySelectorAll(".pnr-sel-batch");
          if (sels.length) sels[sels.length - 1].focus();
        }, 80);
      });
    });
    var panelTambah = el("div", { class: "panel pnr-tambah" }, [cariObat, tombolObatBaru]);
    area.appendChild(panelTambah);

    // ---------- Tombol simpan (buka review dulu) ----------
    var pesanSimpan = el("p", { class: "pesan", hidden: true, style: "margin-bottom:4px" });
    var tombolSimpan = el("button", { type: "button", class: "btn btn-utama" }, "Review & Simpan →");
    tombolSimpan.addEventListener("click", function () {
      tampilReviewPenerimaan(state, obatList, unitList, area, pesanSimpan);
    });
    var bilahSimpan = el("div", { class: "bilah-simpan" }, [tombolSimpan]);
    area.appendChild(pesanSimpan);
    area.appendChild(bilahSimpan);

    gambarBaris();
  }, function (err) {
    tanganiGalat(err, renderPenerimaan, area);
  });
}

// buatBarisItem: satu baris per obat — nama | batch | jumlah | ✕
// batch: select dropdown (keyboard-friendly); kalau pilih "baru" muncul 2 field inline
function buatBarisItem(b, idx, obatList, refresh) {
  var obat = obatList.filter(function (o) { return o.id === b.obatId; })[0] || {};
  // Default "Tanpa batch" untuk obat yang tidak dikelola per batch (diset saat baris dibuat)
  if (b.tanpaBatch === undefined) b.tanpaBatch = !obat.pakai_batch;
  // Tandai obat nonaktif di label
  var labelTeks = namaObatLabel(obat) || b.obatId;
  if (obat.aktif === false) labelTeks += " ⚠ nonaktif";
  var baris = el("div", { class: "pnr-baris" });

  // Nama obat (tidak bisa diedit, hanya label)
  var labelNama = el("span", { class: "pnr-nama" + (obat.aktif === false ? " pnr-nonaktif" : "") }, labelTeks);

  // Jumlah — dideklarasikan lebih awal agar bisa dirujuk dari event batch
  var inpJumlah = el("input", { class: "pnr-inp-jumlah", style: "width:92px", placeholder: "Jml", "aria-label": "Jumlah" });
  pasangRibuan(inpJumlah, b.jumlah, function (digit) { b.jumlah = digit; }); // b.jumlah tetap angka bersih
  // Enter di jumlah → fokus ke cari obat berikutnya
  inpJumlah.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault();
      var cariInp = document.querySelector(".cari-obat-inp");
      if (cariInp) cariInp.focus();
    }
  });

  var satuan = el("span", { class: "pudar pnr-satuan" }, obat.satuan || "");
  // Tombol hapus
  var tombolHapus = el("button", { type: "button", class: "pnr-hapus", "aria-label": "Hapus " + (obat.nama_utama || "") }, "✕");
  tombolHapus.addEventListener("click", function () { b._hapus = true; refresh(); });

  // Dropdown batch (selalu ada; "Tanpa batch" tersedia untuk semua obat)
  var pilBatch = el("select", { class: "pnr-sel-batch", "aria-label": "Batch" });
  pilBatch.appendChild(el("option", { value: "" }, "— pilih batch —"));
  pilBatch.appendChild(el("option", { value: OPSI_TANPA_BATCH }, "Tanpa batch"));
  pilBatch.appendChild(el("option", { value: "__baru__" }, "+ Batch baru"));
  var OPSI_LEWAT = "__lewat__";
  // Pilihan awal sebelum daftar batch termuat
  if (b._batchBaru) pilBatch.value = "__baru__";
  else if (b.tanpaBatch) pilBatch.value = OPSI_TANPA_BATCH;

  // Muat batch dari server. Batch yang sudah lewat ED disembunyikan; opsi "Tampilkan yang sudah lewat ED"
  // di paling bawah memunculkannya (mis. untuk input data lama).
  daftarSemua("batch", {
    perPage: 200, sort: "expired_date,nomor_batch",
    filter: 'obat = "' + b.obatId + '"'
  }).then(function (db) {
    var opsTanpa = pilBatch.querySelector("option[value='" + OPSI_TANPA_BATCH + "']");
    function buatOpsi(bt, lewat) {
      var stok = bt.stok_sistem !== undefined && bt.stok_sistem !== null ? bt.stok_sistem : "?";
      return el("option", { value: bt.id }, labelBatch(bt) + (lewat ? " ⚠ lewat ED" : "") + " [stok " + stok + "]");
    }
    var aktifB = db.items.filter(function (bt) { return !edLewat(bt.expired_date); });
    var lewatB = db.items.filter(function (bt) { return edLewat(bt.expired_date); });
    aktifB.forEach(function (bt) { pilBatch.insertBefore(buatOpsi(bt, false), opsTanpa); });
    function tampilkanLewat() {
      var awal = pilBatch.options[1]; // sebelum opsi batch pertama / "Tanpa batch": urutan ED terjaga
      lewatB.forEach(function (bt) { pilBatch.insertBefore(buatOpsi(bt, true), awal); });
      var o = pilBatch.querySelector("option[value='" + OPSI_LEWAT + "']"); if (o) o.remove();
      b._tampilLewat = true;
    }
    if (lewatB.length) {
      pilBatch.appendChild(el("option", { value: OPSI_LEWAT }, "Tampilkan yang sudah lewat ED (" + lewatB.length + ")"));
      var terpilihLewat = b.batchId && lewatB.some(function (x) { return x.id === b.batchId; });
      if (b._tampilLewat || terpilihLewat) tampilkanLewat();
      b._tampilkanLewat = tampilkanLewat;
    }
    // Restore pilihan sebelumnya
    if (b.batchId) pilBatch.value = b.batchId;
    else if (b._batchBaru) pilBatch.value = "__baru__";
    else if (b.tanpaBatch) pilBatch.value = OPSI_TANPA_BATCH;
  });

  // Field batch baru (muncul kalau pilih "+ Batch baru")
  var inpNoBatch = el("input", { type: "text", class: "pnr-inp-sm", placeholder: "No. batch (boleh kosong)", autocomplete: "off", style: "text-transform:uppercase;width:12ch" });
  var inpED = buatInputTanggal("", function(){}, { kelas: "pnr-inp-sm pnr-inp-ed-tgl", label: "Expired",
    pilihBulan: function () { return inpEDDd.style.display === "none"; } }); // ikon kalender: pemilih bulan, kecuali "+ tanggal" aktif
  // ED bawaan hanya mm/yyyy (disimpan sebagai akhir bulan). Tombol "+ tanggal" memunculkan kolom dd untuk ED bertanggal.
  var inpEDDd = inpED.el.querySelector(".tgl-dd");
  var sepEDDd = inpED.el.querySelector(".tgl-sep");
  var tombolHariED = el("button", { type: "button", class: "pnr-tombol-hari", title: "Isi tanggal lengkap (jarang dipakai)", style: "border:none;background:none;color:var(--hijau-teks);font-size:12px;cursor:pointer;padding:0 4px;text-decoration:underline" }, "+ tanggal");
  function aturHariED(tampil) {
    inpEDDd.style.display = tampil ? "" : "none";
    sepEDDd.style.display = tampil ? "" : "none";
    if (!tampil) inpEDDd.value = "";
    tombolHariED.textContent = tampil ? "− tanggal" : "+ tanggal";
    tombolHariED.setAttribute("data-tampil", tampil ? "1" : "");
  }
  aturHariED(false);
  tombolHariED.addEventListener("click", function () {
    aturHariED(!tombolHariED.getAttribute("data-tampil"));
    if (tombolHariED.getAttribute("data-tampil")) inpEDDd.focus();
    bacaEDDariKolom();
  });
  // Restore nilai tersimpan ke DOM (penting saat gambarBaris() merender ulang)
  if (b.noBatch) inpNoBatch.value = b.noBatch;
  if (b.ed) {
    var edParts = b.ed.split("-");
    if (edParts.length >= 2) {
      var mmEl = inpED.el.querySelector(".tgl-mm");
      var yyEl = inpED.el.querySelector(".tgl-yy");
      if (mmEl) mmEl.value = edParts[1];
      if (yyEl) yyEl.value = edParts[0];
      // ED bertanggal eksplisit (bukan akhir bulan) → tampilkan kolom dd
      var hh = parseInt(edParts[2], 10);
      if (hh && hh !== new Date(parseInt(edParts[0], 10), parseInt(edParts[1], 10), 0).getDate()) {
        inpEDDd.value = String(edParts[2]).slice(0, 2); aturHariED(true);
      }
    }
  }
  inpNoBatch.addEventListener("input", function () { b.noBatch = inpNoBatch.value.toUpperCase(); inpNoBatch.value = b.noBatch; });
  // Enter di no. batch → fokus ke bulan ED
  inpNoBatch.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault();
      var mmIn = inpED.el.querySelector(".tgl-mm");
      if (mmIn) mmIn.focus();
    }
  });
  var inpEDMm = inpED.el.querySelector(".tgl-mm");
  var inpEDYy = inpED.el.querySelector(".tgl-yy");
  // Enter di bulan ED → fokus ke tahun ED
  if (inpEDMm) inpEDMm.addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); if (inpEDYy) inpEDYy.focus(); }
  });
  // Enter di tahun ED → fokus ke jumlah
  if (inpEDYy) inpEDYy.addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); inpJumlah.focus(); }
  });
  // Baca ED dari kolom bulan/tahun. Dipanggil setiap input/ubah dan sekali lagi saat review, supaya ED
  // tidak hilang walau fokus belum pindah (mis. langsung menekan tombol simpan).
  function bacaEDDariKolom() {
    var mm = inpED.el.querySelector(".tgl-mm").value.trim();
    var yy = inpED.el.querySelector(".tgl-yy").value.trim();
    b._edSalah = false;
    if (!mm && !yy) { b.ed = ""; return; } // ED boleh kosong — batch tanpa expired_date tetap valid
    var bln = parseInt(mm, 10);
    if (yy.length === 2) yy = "20" + yy; // "28" dibaca 2028
    if (mm && yy.length === 4 && bln >= 1 && bln <= 12) {
      var akhirHari = new Date(parseInt(yy, 10), bln, 0).getDate();
      var dd = inpEDDd.style.display === "none" ? "" : inpEDDd.value.trim();
      var hari = dd ? parseInt(dd, 10) : akhirHari; // tanpa tanggal → akhir bulan
      if (hari >= 1 && hari <= akhirHari) b.ed = yy + "-" + String(bln).padStart(2, "0") + "-" + String(hari).padStart(2, "0");
      else { b.ed = ""; b._edSalah = true; }
    }
    else { b.ed = ""; b._edSalah = true; } // terisi sebagian atau tidak valid
  }
  b._bacaED = bacaEDDariKolom;
  inpED.el.addEventListener("input", bacaEDDariKolom);
  inpED.el.addEventListener("change", bacaEDDariKolom);
  inpED.el.addEventListener("focusout", bacaEDDariKolom);
  var formBaru = el("span", { class: "pnr-form-baru", hidden: !b._batchBaru }, [inpNoBatch, inpED.el, tombolHariED]);

  pilBatch.addEventListener("change", function () {
    var v = pilBatch.value;
    if (v === OPSI_LEWAT) {
      if (b._tampilkanLewat) b._tampilkanLewat();
      pilBatch.value = b.batchId || (b._batchBaru ? "__baru__" : (b.tanpaBatch ? OPSI_TANPA_BATCH : ""));
      return;
    }
    if (v === "__baru__") {
      b.batchId = null; b._batchBaru = true; b.tanpaBatch = false;
      formBaru.hidden = false; inpNoBatch.focus();
    } else {
      var adaBatch = !!v && v !== OPSI_TANPA_BATCH;
      b.batchId = adaBatch ? v : null;
      b.tanpaBatch = (v === OPSI_TANPA_BATCH);
      b._batchBaru = false;
      formBaru.hidden = true;
      // Ambil data batch terpilih (untuk label review)
      if (adaBatch) {
        var opts = pilBatch.options;
        for (var i = 0; i < opts.length; i++) {
          if (opts[i].value === v) { b.noBatch = opts[i].text.replace(/ \[stok .*\]$/, ""); break; }
        }
      }
      inpJumlah.focus();
    }
  });

  baris.appendChild(labelNama);
  baris.appendChild(pilBatch);
  baris.appendChild(formBaru);
  baris.appendChild(inpJumlah);
  baris.appendChild(satuan);
  baris.appendChild(tombolHapus);

  // Penanda baris belum lengkap (aktif setelah percobaan simpan; ikut berubah langsung saat diperbaiki)
  b._elBaris = baris;
  b._periksa = function () {
    var m = [];
    var jumlahKurang = !b.jumlah || Number(b.jumlah) < 1;
    var batchKurang = !penerimaanBatchOk(b);
    var edKurang = !!(b._batchBaru && b._edSalah);
    if (jumlahKurang) m.push("jumlah");
    if (batchKurang) m.push(b._batchBaru ? "nomor batch atau ED" : "batch belum dipilih");
    if (edKurang) m.push("ED belum benar");
    var tampil = !!b._tandai;
    baris.classList.toggle("pnr-bermasalah", tampil && m.length > 0);
    pilBatch.classList.toggle("pnr-salah", tampil && batchKurang && !b._batchBaru);
    formBaru.classList.toggle("pnr-salah", tampil && b._batchBaru && (batchKurang || edKurang));
    inpJumlah.classList.toggle("pnr-salah", tampil && jumlahKurang);
    return m;
  };
  baris.addEventListener("input", b._periksa);
  baris.addEventListener("change", b._periksa);
  b._periksa();
  return baris;
}

// Batch pada baris penerimaan sudah lengkap? (pilih batch ada, "Tanpa batch",
// atau batch baru dengan nomor atau ED terisi — nomor boleh kosong asal ada ED)
function penerimaanBatchOk(b) {
  if (b.tanpaBatch || b.batchId) return true;
  if (b._batchBaru) return !!(String(b.noBatch || "").trim() || b.ed);
  return false;
}

// ---------- Review sebelum simpan (penerimaan) ----------
function tampilReviewPenerimaan(state, obatList, unitList, area, pesanLama) {
  // Validasi awal sebelum tampil review
  if (!state.unitId) {
    pesanLama.textContent = "Pilih sumber terlebih dahulu.";
    pesanLama.className = "pesan galat"; pesanLama.hidden = false; return;
  }
  if (!state.tanggal) {
    pesanLama.textContent = "Isi tanggal penerimaan.";
    pesanLama.className = "pesan galat"; pesanLama.hidden = false; return;
  }
  var aktif = state.baris.filter(function (b) { return !b._hapus; });
  // Baca ulang ED dari kolom (jaga-jaga fokus belum pindah), lalu tolak ED yang terisi sebagian/tidak valid
  aktif.forEach(function (b) { if (b._batchBaru && typeof b._bacaED === "function") b._bacaED(); });
  // Tandai baris yang bermasalah (jumlah, batch, atau ED belum benar) supaya mudah dicari
  var masalah = sorotBarisBermasalah(aktif, obatList);
  if (masalah.length) {
    pesanLama.textContent = pesanBarisBermasalah(masalah);
    pesanLama.className = "pesan galat"; pesanLama.hidden = false; return;
  }
  var valid = aktif.filter(function (b) {
    return b.jumlah && Number(b.jumlah) > 0 && penerimaanBatchOk(b);
  });
  if (!valid.length) {
    pesanLama.textContent = "Tambahkan minimal satu item dengan jumlah.";
    pesanLama.className = "pesan galat"; pesanLama.hidden = false; return;
  }
  var unitObj = unitList.filter(function (u) { return u.id === state.unitId; })[0] || {};

  // Buat panel review — overlay di atas area
  var panel = el("div", { class: "panel review-panel" });
  panel.appendChild(el("h2", { class: "review-judul" }, "Konfirmasi penerimaan"));

  // Info header
  var infoGrid = el("div", { class: "review-info" }, [
    el("div", {}, [el("span", { class: "pudar" }, "Sumber: "), el("strong", {}, unitObj.nama || state.unitId)]),
    el("div", {}, [el("span", { class: "pudar" }, "Tanggal: "), el("strong", {}, formatTglPanjang(state.tanggal))])
  ]);
  panel.appendChild(infoGrid);

  // Tabel item
  var tbody = el("tbody");
  valid.forEach(function (b, i) {
    var obat = obatList.filter(function (o) { return o.id === b.obatId; })[0] || {};
    var batchLabel = "Tanpa batch";
    if (b._batchBaru) {
      batchLabel = labelBatch({ nomor_batch: b.noBatch, expired_date: b.ed }) + (b.ed ? "" : " · tanpa ED") + " (baru)";
    } else if (b.batchId) {
      batchLabel = b.noBatch || "batch ada";
    }
    var nonaktifBadge = obat.aktif === false ? el("span", { class: "review-badge-nonaktif" }, " → akan diaktifkan") : null;
    var namaTd = el("td", {});
    namaTd.appendChild(document.createTextNode(obat.nama_utama || b.obatId));
    if (nonaktifBadge) namaTd.appendChild(nonaktifBadge);
    tbody.appendChild(el("tr", {}, [
      el("td", { class: "pudar", style: "font-size:12px;padding-right:4px" }, String(i + 1)),
      namaTd,
      el("td", { class: "pudar", style: "font-size:12px" }, batchLabel),
      el("td", { class: "n", style: "text-align:right;font-variant-numeric:tabular-nums" },
        formatAngka(Number(b.jumlah)) + " " + (obat.satuan || ""))
    ]));
  });
  var tabelReview = el("table", { class: "review-tabel" }, [
    el("thead", {}, [el("tr", {}, [
      el("th", {}, "#"), el("th", {}, "Obat"), el("th", {}, "Batch"), el("th", { class: "n" }, "Jumlah")
    ])]),
    tbody
  ]);
  panel.appendChild(tabelReview);

  // Pesan error simpan
  var pesanReview = el("p", { class: "pesan", hidden: true });
  panel.appendChild(pesanReview);

  // Tombol
  var tombolKembali = el("button", { type: "button", class: "btn btn-sekunder" }, "← Kembali edit");
  var tombolKonfirmasi = el("button", { type: "button", class: "btn btn-utama" }, "Konfirmasi & Simpan");

  tombolKembali.addEventListener("click", function () {
    panel.remove();
  });

  tombolKonfirmasi.addEventListener("click", function () {
    tombolKonfirmasi.disabled = true; tombolKembali.disabled = true;
    tombolKonfirmasi.textContent = "Menyimpan...";
    simpanPenerimaan(state, obatList, tombolKonfirmasi, pesanReview, area);
  });

  panel.appendChild(el("div", { class: "bilah-simpan" }, [tombolKembali, pesanReview, tombolKonfirmasi]));
  // Tampilkan di atas area dengan scroll ke atas
  area.appendChild(panel);
  panel.scrollIntoView({ behavior: "smooth", block: "start" });
}

function simpanPenerimaan(state, obatList, tombol, pesan, area) {
  if (!state.unitId) {
    pesan.textContent = "Pilih sumber terlebih dahulu.";
    pesan.className = "pesan galat"; pesan.hidden = false; return;
  }
  if (!state.tanggal) {
    pesan.textContent = "Isi tanggal penerimaan.";
    pesan.className = "pesan galat"; pesan.hidden = false; return;
  }

  // Filter baris yang dihapus
  state.baris = state.baris.filter(function (b) { return !b._hapus; });

  var valid = state.baris.filter(function (b) {
    // pakai_batch=false: cukup ada jumlah
    // pakai_batch=true: harus ada batchId (existing) atau _batchBaru
    return b.jumlah && Number(b.jumlah) > 0 && penerimaanBatchOk(b);
  });

  if (!valid.length) {
    pesan.textContent = "Tambahkan minimal satu item dengan jumlah dan batch.";
    pesan.className = "pesan galat"; pesan.hidden = false; return;
  }

  var tidakLengkap = state.baris.filter(function (b) {
    if (b._hapus) return false;
    if (!b.jumlah || Number(b.jumlah) < 1) return true;
    // pakai_batch=true wajib punya batch
    if (!penerimaanBatchOk(b)) return true;
    return false;
  });
  if (tidakLengkap.length) {
    pesan.textContent = tidakLengkap.length + " item belum lengkap (jumlah atau batch kosong).";
    pesan.className = "pesan galat"; pesan.hidden = false; return;
  }

  tombol.disabled = true; tombol.textContent = "Menyimpan...";
  pesan.hidden = true;

  // Proses berurutan: untuk setiap baris, buat batch baru dulu kalau perlu, lalu buat mutasi
  var unitItem = null;
  // Cari jenis unit sumber untuk menentukan jenis mutasi
  LPLPO.daftar("unit", { filter: 'id = "' + state.unitId + '"', perPage: 1 }).then(function (du) {
    unitItem = du.items[0];
    var jenis = (unitItem && unitItem.tipe === "penerima") ? "keluar" : "masuk";

    // Auto-aktifkan obat yang nonaktif tapi ada di penerimaan ini
    var nonaktifIds = valid.map(function (b) {
      var o = obatList.filter(function (x) { return x.id === b.obatId; })[0];
      return (o && o.aktif === false) ? b.obatId : null;
    }).filter(Boolean);
    var unikNonaktif = nonaktifIds.filter(function (id, i) { return nonaktifIds.indexOf(id) === i; });
    var aktifkanSemua = unikNonaktif.length
      ? Promise.all(unikNonaktif.map(function (id) { return LPLPO.ubah("daftar_obat", id, { aktif: true }); }))
      : Promise.resolve();

    // Proses satu per satu (tidak paralel, agar mudah debug)
    // Guard retry: baris yang mutasinya sudah tersimpan (_tersimpan) tidak disimpan ulang,
    // supaya klik ulang setelah gagal di tengah jalan tidak membuat mutasi duplikat.
    var antrian = valid.filter(function (b) { return !b._tersimpan; });
    var hasil = state._hasil = state._hasil || [];
    var obatTerkena = state._obatTerkena = state._obatTerkena || [];
    var sudahSinkron = false;

    function prosesBerikutnya() {
      if (!antrian.length && !sudahSinkron) {
        // Semua mutasi tersimpan → hitung ulang stok SEKALI per obat (4 sekaligus)
        sudahSinkron = true;
        tombol.textContent = "Memperbarui stok...";
        sinkronkanBanyak(obatTerkena, function (n, t) { tombol.textContent = "Memperbarui stok " + n + "/" + t + "..."; }).then(function (r) {
          state._gagalSinkron = r.gagal.length;
          if (!r.gagal.length) state._obatTerkena = [];
          prosesBerikutnya();
        });
        return;
      }
      if (!antrian.length) {
        // Update aktif di obatList lokal agar tampilan label ikut update
        unikNonaktif.forEach(function (id) {
          var o = obatList.filter(function (x) { return x.id === id; })[0];
          if (o) o.aktif = true;
        });
        tampilRingkasan(area, hasil, obatList, state);
        return;
      }
      var b = antrian.shift();
      var obat = obatList.filter(function (o) { return o.id === b.obatId; })[0] || {};

      function buatMutasi(batchId) {
        return LPLPO.buat("mutasi", {
          obat: b.obatId,
          batch: batchId || undefined,
          unit: state.unitId,
          jenis: jenis,
          jumlah: Number(b.jumlah),
          tanggal: state.tanggal,
          status: "confirmed",
          catatan: ""
        }).then(function () {
          b._tersimpan = true; // mutasi sudah masuk; jangan disimpan lagi bila ada retry
          obatTerkena.push(b.obatId); // stok dihitung ulang setelah semua mutasi tersimpan
          hasil.push({ obat: obat, jumlah: Number(b.jumlah) });
          tombol.textContent = "Menyimpan... (" + hasil.length + "/" + valid.length + ")";
          prosesBerikutnya();
        }, function (err) {
          pesan.textContent = "Gagal menyimpan " + (obat.nama_utama || "") + ": " + (err && err.pesan || "error");
          pesan.className = "pesan galat"; pesan.hidden = false;
          tombol.disabled = false; tombol.textContent = "Konfirmasi & Simpan";
        });
      }

      if (b._batchBaru) {
        // Pakai ulang batch yang sama (obat + nomor + ED bulan sama), kalau belum ada baru dibuat.
        // Nomor kosong dengan ED terisi = batch "tanpa nomor" yang sah.
        var noB = String(b.noBatch || "").trim().toUpperCase();
        daftarSemua("batch", { perPage: 200, filter: 'obat = "' + b.obatId + '"' }).then(function (dbAda) {
          var ada = dbAda.items.filter(function (x) {
            return String(x.nomor_batch || "").trim().toUpperCase() === noB &&
                   kunciED(x.expired_date) === kunciED(b.ed);
          })[0];
          if (ada) return ada;
          return LPLPO.buat("batch", {
            obat: b.obatId,
            nomor_batch: noB,
            expired_date: b.ed || "",
            stok_awal: 0,
            stok_sistem: 0
          });
        }).then(function (bt) {
          b.batchId = bt.id; b._batchBaru = false; // retry memakai batch ini, tidak bikin lagi
          b.noBatch = labelBatch(bt);
          buatMutasi(bt.id);
        }, function (err) {
          pesan.textContent = "Gagal membuat batch untuk " + (obat.nama_utama || "") + ": " + (err.pesan || "");
          pesan.className = "pesan galat"; pesan.hidden = false;
          tombol.disabled = false; tombol.textContent = "Konfirmasi & Simpan";
        });
      } else {
        buatMutasi(b.batchId);
      }
    }
    // Aktifkan obat nonaktif dulu, lalu mulai proses
    aktifkanSemua.then(function () {
      prosesBerikutnya();
    }, function () {
      // Gagal aktifkan — tetap lanjut, hanya log
      prosesBerikutnya();
    });
  }, function (err) {
    pesan.textContent = err.pesan || "Gagal memuat data unit.";
    pesan.className = "pesan galat"; pesan.hidden = false;
    tombol.disabled = false; tombol.textContent = "Konfirmasi & Simpan";
  });
}

function tampilRingkasan(area, hasilList, obatList, state) {
  area.textContent = "";
  area.appendChild(judul("Penerimaan tersimpan", "Berikut obat yang berhasil dicatat."));
  if (state && state._gagalSinkron) {
    area.appendChild(el("p", { class: "pesan galat" }, state._gagalSinkron + " obat stoknya belum berhasil diperbarui. Mutasi sudah tersimpan. Tekan \"Sinkronkan\" di Dashboard atau menu Stok."));
  }

  // Urutkan berdasarkan kategori.urutan lalu obat.posisi
  hasilList.sort(function (a, b) {
    var katA = (a.obat.expand && a.obat.expand.kategori) || {};
    var katB = (b.obat.expand && b.obat.expand.kategori) || {};
    var uA = katA.urutan || "99"; var uB = katB.urutan || "99";
    if (uA !== uB) return uA.localeCompare(uB);
    return (a.obat.posisi || 0) - (b.obat.posisi || 0);
  });

  var kolom = [
    { judul: "Nama obat", utama: true, csv: { judul: ["Kode", "Nama obat"], nilai: function (r) { return [r.obat.kode || "", r.obat.nama_utama || ""]; } }, isi: function (r) { return r.obat.nama_utama || "-"; } },
    { judul: "Kategori", isi: function (r) { return lencanaKategori(r.obat.expand && r.obat.expand.kategori); } },
    { judul: "Jumlah", angka: true, csv: { judul: ["Jumlah", "Satuan"], nilai: function (r) { return [String(r.jumlah), r.obat.satuan || ""]; } }, isi: function (r) { return formatAngka(r.jumlah) + " " + (r.obat.satuan || ""); } }
  ];
  area.appendChild(el("div", { class: "daftar" }, [buatTabel(kolom, hasilList)]));

  // Tombol aksi setelah simpan
  var tombolHistori = el("button", { type: "button", class: "btn btn-sekunder" }, "Lihat di histori");
  tombolHistori.addEventListener("click", function () {
    var q = "unit=" + encodeURIComponent(state.unitId || "") + "&tgl=" + encodeURIComponent(state.tanggal || "");
    location.hash = "#/histori?" + q;
  });
  var tombolBaru = el("button", { type: "button", class: "btn btn-utama" }, "Catat penerimaan baru");
  tombolBaru.addEventListener("click", renderPenerimaan);
  area.appendChild(el("div", { class: "bilah-simpan" }, [tombolHistori, tombolBaru]));
}
