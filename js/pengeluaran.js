// Halaman Pengeluaran obat dan tanda terima


// ---------- Halaman: Pengeluaran ----------
function renderPengeluaran() {
  isi.textContent = "";
  isi.appendChild(judul("Pengeluaran obat", "Catat obat keluar ke unit."));
  var area = el("div", { class: "batas-dalam" });
  isi.appendChild(area);
  area.appendChild(el("p", { class: "status-koneksi" }, "Memuat data..."));

  // Baca prefill dari query hash (tombol + di histori)
  var qpPgl = bacaQueryHash();

  Promise.all([
    LPLPO.daftar("unit", { perPage: 100, sort: "nama", filter: 'tipe = "penerima" && aktif = true' }),
    fetchSemua("daftar_obat", { sort: "kode", expand: "kategori", filter: "aktif = true" }).then(function (l) { return { items: l }; }),
    LPLPO.daftar("permintaan_unit", { perPage: 200, sort: "-created", filter: 'status = "pending"', expand: "unit" }),
    // Dari halaman Permintaan: ambil semua baris pending dalam satu kode permintaan
    qpPgl.permintaan ? daftarPermintaanKode(qpPgl.permintaan) : Promise.resolve([])
  ]).then(function (hasil) {
    area.textContent = "";
    var unitList = hasil[0].items;
    var obatList = hasil[1].items;
    var permintaanList = hasil[2].items;
    var itemKode = hasil[3];

    if (permintaanList.length && !qpPgl.permintaan) {
      var jumlahKode = {};
      permintaanList.forEach(function (p) { jumlahKode[p.kiriman || p.id] = 1; });
      var notifKartu = el("div", { class: "panel" });
      var tBuka = el("button", { type: "button", class: "btn btn-garis", style: "min-height:36px; padding:0 12px; font-size:15px" }, "Buka Permintaan");
      tBuka.addEventListener("click", function () { location.hash = "#/permintaan"; });
      notifKartu.appendChild(el("div", { style: "display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap" }, [
        el("span", { style: "font-weight:600" }, Object.keys(jumlahKode).length + " permintaan unit belum diproses"),
        tBuka
      ]));
      area.appendChild(notifKartu);
    }

    // Prefill dari query hash jika ada
    var prefillUnitPgl = qpPgl.unit || "";
    var prefillTglPgl  = qpPgl.tgl  || hariIni();
    var state = { unitId: prefillUnitPgl, tanggal: prefillTglPgl, baris: [], permintaanIds: [] };

    var pilUnit = el("select", { class: "pnr-select", id: "pgl-unit" },
      [el("option", { value: "" }, "— Pilih unit tujuan —")]
      .concat(unitList.map(function (u) {
        return el("option", { value: u.id }, u.nama);
      }))
    );
    if (state.unitId) pilUnit.value = state.unitId;
    var tglObj = buatInputTanggal(state.tanggal, function (iso) { state.tanggal = iso; }, { kelas: "pnr-tgl", label: "Tanggal pengeluaran", id: "pgl-tgl" });
    var inpTgl = tglObj.el;
    pilUnit.addEventListener("change", function () { state.unitId = pilUnit.value; });

    var formHeader = el("div", { class: "panel pnr-header", id: "pgl-form-header" }, [
      el("div", { class: "baris-isian" }, [
        el("div", { class: "field" }, [el("label", { "for": "pgl-unit" }, "Unit tujuan"), pilUnit]),
        el("div", { class: "field" }, [el("label", { "for": "pgl-tgl" }, "Tanggal"), inpTgl])
      ])
    ]);
    area.appendChild(formHeader);

    var tabelArea = el("div", { class: "batas-dalam" });
    area.appendChild(tabelArea);

    function gambarBaris() {
      tabelArea.textContent = "";
      state.baris = state.baris.filter(function (b) { return !b._hapus; });
      if (!state.baris.length) {
        tabelArea.appendChild(el("p", { class: "status-koneksi" }, "Belum ada item."));
      } else {
        state.baris.forEach(function (b, idx) {
          tabelArea.appendChild(buatBarisKeluarItem(b, idx, obatList, gambarBaris, state));
        });
      }
    }

    var cariObatPgl = buatCariObat(obatList, function (o) {
      // Obat yang sama boleh punya beberapa baris (batch berbeda); batch otomatis
      // memilih FEFO berikutnya yang belum dipakai baris lain.
      state.baris.push({ obatId: o.id, batchId: null, jumlah: "" });
      gambarBaris();
      // Fokus ke batch select (FEFO sudah auto-pilih, Tab ke jumlah)
      setTimeout(function () {
        var sels = tabelArea.querySelectorAll(".pnr-sel-batch");
        if (sels.length) sels[sels.length - 1].focus();
      }, 80);
    }, { tampilToggleNonaktif: false });

    area.appendChild(el("div", { class: "panel pnr-tambah" }, [cariObatPgl]));

    var pesanSimpan = el("p", { class: "pesan", hidden: true, style: "margin-bottom:4px" });
    var tombolSimpan = el("button", { type: "button", class: "btn btn-utama" }, "Review & Simpan →");
    tombolSimpan.addEventListener("click", function () {
      tampilReviewPengeluaran(state, obatList, unitList, area, pesanSimpan);
    });
    area.appendChild(pesanSimpan);
    area.appendChild(el("div", { class: "bilah-simpan" }, [tombolSimpan]));

    gambarBaris();

    if (qpPgl.permintaan) {
      if (itemKode.length) {
        renderPengeluaranDariPermintaan(area, unitList, obatList, itemKode, itemKode[0].unit);
      } else {
        area.insertBefore(el("p", { class: "pesan galat" }, "Permintaan " + qpPgl.permintaan + " tidak ditemukan atau sudah diproses."), area.firstChild);
      }
    }
  }, function (err) {
    tanganiGalat(err, renderPengeluaran, area);
  });
}

function daftarPermintaanKode(kode) {
  var f;
  if (kode.indexOf("id:") === 0) f = 'id = "' + kode.slice(3).replace(/[^A-Za-z0-9]/g, "") + '"';
  else f = 'kiriman = "' + kode.replace(/[^A-Za-z0-9-]/g, "") + '"';
  return LPLPO.daftar("permintaan_unit", { perPage: 200, sort: "created", filter: f + ' && status = "pending"' }).then(function (d) { return d.items; });
}

// ---------- Review sebelum simpan (pengeluaran) ----------
function tampilReviewPengeluaran(state, obatList, unitList, area, pesanLama) {
  if (!state.unitId) {
    pesanLama.textContent = "Pilih unit tujuan terlebih dahulu.";
    pesanLama.className = "pesan galat"; pesanLama.hidden = false; return;
  }
  if (!state.tanggal) {
    pesanLama.textContent = "Isi tanggal pengeluaran.";
    pesanLama.className = "pesan galat"; pesanLama.hidden = false; return;
  }
  var aktif = state.baris.filter(function (b) { return !b._hapus; });
  if (!aktif.length) {
    pesanLama.textContent = "Tambahkan minimal satu item dengan jumlah dan batch.";
    pesanLama.className = "pesan galat"; pesanLama.hidden = false; return;
  }
  // Tandai baris yang bermasalah (jumlah atau batch belum dipilih) supaya mudah dicari
  var masalah = sorotBarisBermasalah(aktif, obatList);
  if (masalah.length) {
    pesanLama.textContent = pesanBarisBermasalah(masalah);
    pesanLama.className = "pesan galat"; pesanLama.hidden = false; return;
  }
  var valid = aktif;

  var unitObj = unitList.filter(function (u) { return u.id === state.unitId; })[0] || {};

  var panel = el("div", { class: "panel review-panel" });
  panel.appendChild(el("h2", { class: "review-judul" }, "Konfirmasi pengeluaran"));

  var infoGrid = el("div", { class: "review-info" }, [
    el("div", {}, [el("span", { class: "pudar" }, "Unit tujuan: "), el("strong", {}, unitObj.nama || state.unitId)]),
    el("div", {}, [el("span", { class: "pudar" }, "Tanggal: "), el("strong", {}, formatTglPanjang(state.tanggal))])
  ]);
  panel.appendChild(infoGrid);

  var tbody = el("tbody");
  valid.forEach(function (b, i) {
    var obat = obatList.filter(function (o) { return o.id === b.obatId; })[0] || {};
    var batchLabel = b.tanpaBatch ? "Tanpa batch" : (b.batchNomor || b.batchId || "");
    var pemilik = (b.milikObatId && b.milikObatId !== b.obatId)
      ? (obatList.filter(function (o) { return o.id === b.milikObatId; })[0] || null) : null;
    tbody.appendChild(el("tr", {}, [
      el("td", { class: "pudar", style: "font-size:12px;padding-right:4px" }, String(i + 1)),
      el("td", {}, pemilik
        ? [obat.nama_utama || b.obatId, el("span", { class: "pnr-penanda", style: "display:block; margin-top:4px" },
            "↪ Diambil dari: " + (pemilik.nama_utama || pemilik.kode || ""))]
        : (obat.nama_utama || b.obatId)),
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

  var pesanReview = el("p", { class: "pesan", hidden: true });

  var tombolKembali = el("button", { type: "button", class: "btn btn-sekunder" }, "← Kembali edit");
  var tombolKonfirmasi = el("button", { type: "button", class: "btn btn-utama" }, "Konfirmasi & Simpan");

  tombolKembali.addEventListener("click", function () { panel.remove(); });
  tombolKonfirmasi.addEventListener("click", function () {
    tombolKonfirmasi.disabled = true; tombolKembali.disabled = true;
    tombolKonfirmasi.textContent = "Menyimpan...";
    simpanPengeluaran(state, obatList, tombolKonfirmasi, pesanReview, area);
  });

  panel.appendChild(el("div", { class: "bilah-simpan" }, [tombolKembali, pesanReview, tombolKonfirmasi]));
  area.appendChild(panel);
  panel.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderPengeluaranDariPermintaan(area, unitList, obatList, permintaanItems, unitId) {
  var formHeader = document.getElementById("pgl-form-header");
  if (!formHeader) return;
  var toRemove = [];
  var node = formHeader;
  while (node) { toRemove.push(node); node = node.nextElementSibling; }
  toRemove.forEach(function (n) { n.remove(); });

  var state = {
    unitId: unitId,
    tanggal: hariIni(),
    baris: permintaanItems.map(function (p) {
      // Jumlah dan batch sengaja KOSONG; admin mengisi sendiri. "diminta" hanya untuk ditampilkan.
      return { obatId: p.obat, batchId: null, jumlah: "", permintaanId: p.id, diminta: Number(p.jumlah_minta) || 0, kelompok: p.kelompok || "", catatanMinta: p.catatan || "" };
    }),
    permintaanIds: permintaanItems.map(function (p) { return p.id; }),
    kodePermintaan: permintaanItems[0].kiriman || ""
  };

  var unitNama = (unitList.filter(function (u) { return u.id === unitId; })[0] || {}).nama || unitId;

  var pilUnit = el("select", { class: "pnr-select", id: "pgl-unit" },
    [el("option", { value: unitId, selected: "selected" }, unitNama)]
    .concat(unitList.filter(function (u) { return u.id !== unitId; }).map(function (u) {
      return el("option", { value: u.id }, u.nama);
    }))
  );
  var tglObj = buatInputTanggal(state.tanggal, function (iso) { state.tanggal = iso; }, { kelas: "pnr-tgl", label: "Tanggal pengeluaran", id: "pgl-tgl" });
  var inpTgl = tglObj.el;
  pilUnit.addEventListener("change", function () { state.unitId = pilUnit.value; });

  area.appendChild(el("div", { class: "panel", style: "margin-bottom:12px" }, [
    el("strong", {}, "Memproses permintaan " + (permintaanItems[0].kiriman || "")),
    el("div", { class: "pudar", style: "font-size:13px" }, (unitNama) + (permintaanItems[0].tenggat ? " · Diperlukan sebelum: " + formatTglPendek(permintaanItems[0].tenggat) : "") +
      ". Isi batch dan jumlah yang diberikan; kolom \"Diminta\" hanya sebagai acuan.")
  ]));
  var formHeader2 = el("div", { class: "panel pnr-header", id: "pgl-form-header" }, [
    el("div", { class: "baris-isian" }, [
      el("div", { class: "field" }, [el("label", { "for": "pgl-unit" }, "Unit tujuan"), pilUnit]),
      el("div", { class: "field" }, [el("label", { "for": "pgl-tgl" }, "Tanggal"), inpTgl])
    ])
  ]);
  area.appendChild(formHeader2);

  var tabelArea = el("div", { class: "batas-dalam" });
  area.appendChild(tabelArea);

  function gambarBaris() {
    tabelArea.textContent = "";
    state.baris = state.baris.filter(function (b) { return !b._hapus; });
    if (!state.baris.length) {
      tabelArea.appendChild(el("p", { class: "status-koneksi" }, "Belum ada item."));
    } else {
      state.baris.forEach(function (b, idx) {
        tabelArea.appendChild(buatBarisKeluarItem(b, idx, obatList, gambarBaris, state));
      });
    }
  }

  var cariObatDp = buatCariObat(obatList, function (o) {
    // Obat yang sama boleh punya beberapa baris (batch berbeda)
    state.baris.push({ obatId: o.id, batchId: null, jumlah: "" });
    gambarBaris();
    setTimeout(function () {
      var sels = tabelArea.querySelectorAll(".pnr-sel-batch");
      if (sels.length) sels[sels.length - 1].focus();
    }, 80);
  });

  area.appendChild(el("div", { class: "panel pnr-tambah" }, [cariObatDp]));

  var pesanSimpan = el("p", { class: "pesan", hidden: true });
  var tombolSimpan = el("button", { type: "button", class: "btn btn-utama" }, "Simpan pengeluaran");
  tombolSimpan.addEventListener("click", function () {
    simpanPengeluaran(state, obatList, tombolSimpan, pesanSimpan, area);
  });
  area.appendChild(el("div", { class: "bilah-simpan" }, [pesanSimpan, tombolSimpan]));

  gambarBaris();
}

// buatBarisKeluarItem: nama | batch select (FEFO, stok > 0, + "Tanpa batch") | jumlah | satuan | ✕
// - Obat yang sama boleh punya beberapa baris (batch berbeda).
// - Sisa batch dikurangi jumlah yang sudah dipakai baris lain untuk batch yang sama.
// - Jumlah > sisa → peringatan (tidak memblokir) + tombol ambil sisanya dari batch berikutnya.
function buatBarisKeluarItem(b, idx, obatList, refresh, state) {
  var obat = obatList.filter(function (o) { return o.id === b.obatId; })[0] || {};
  var bungkus = el("div", { class: "pnr-baris-bungkus" });
  var baris = el("div", { class: "pnr-baris" });
  var peringatan = el("div", { class: "pnr-peringatan", hidden: true });
  bungkus.appendChild(baris);
  bungkus.appendChild(peringatan);

  var labelNama = el("span", { class: "pnr-nama" }, [
    document.createTextNode(namaObatLabel(obat) || b.obatId),
    b.permintaanId ? el("span", { class: "pudar", style: "font-size:12px;margin-left:4px" }, "(permintaan)") : document.createTextNode("")
  ]);

  // Cache batch + stok tanpa batch per obat (sekali ambil per sesi form, dipakai semua baris obat itu)
  state.cacheBatch = state.cacheBatch || {};
  // FEFO lintas kategori: bila obat punya kelompok, batch semua anggota kelompok ikut dipilihkan (urut ED).
  // Mutasi tetap dicatat ke obat pemilik batch (b.milikObatId); stok tiap obat tetap terpisah.
  var anggotaKel = obat.kelompok
    ? obatList.filter(function (o) { return o.kelompok === obat.kelompok; })
    : [];
  if (anggotaKel.length < 2) anggotaKel = [];
  var kunciCache = obat.kelompok && anggotaKel.length ? "kel:" + obat.kelompok + ":" + b.obatId : b.obatId;
  function muatBatch() {
    if (!state.cacheBatch[kunciCache]) {
      var filterBatch = anggotaKel.length
        ? "(" + anggotaKel.map(function (o) { return 'obat = "' + o.id + '"'; }).join(" || ") + ") && stok_sistem > 0"
        : 'obat = "' + b.obatId + '" && stok_sistem > 0';
      var lain = anggotaKel.filter(function (o) { return o.id !== b.obatId; });
      state.cacheBatch[kunciCache] = Promise.all([
        daftarSemua("batch", { perPage: 200, sort: "expired_date,nomor_batch", filter: filterBatch }),
        hitungStokTanpaBatch(b.obatId).then(null, function () { return null; }),
        Promise.all(lain.map(function (o) {
          return hitungStokTanpaBatch(o.id).then(function (n) { return [o.id, n]; }, function () { return [o.id, null]; });
        }))
      ]).then(function (h) {
        var tanpaLain = {};
        h[2].forEach(function (p) { tanpaLain[p[0]] = p[1]; });
        return { batch: h[0].items, tanpa: h[1], tanpaLain: tanpaLain };
      });
    }
    return state.cacheBatch[kunciCache];
  }
  function obatDariId(id) { return obatList.filter(function (o) { return o.id === id; })[0] || {}; }
  function pemilikBatch(bt) { return (bt && (bt.obat || bt.daftar_obat)) || b.obatId; }
  // Nama kategori singkat obat (untuk penanda obat lain dalam kelompok)
  function tagKategori(o) {
    var kat = o && o.expand && o.expand.kategori;
    return (kat && (kat.nama_singkat || kat.nama || kat.kode)) || "";
  }
  // Awalan pilihan dropdown untuk anggota lain: "↪ [kode · kategori singkat]"
  function awalanLain(o) {
    return "↪ [" + (o.kode || "") + (tagKategori(o) ? " · " + tagKategori(o) : "") + "] ";
  }
  function labelBatchKel(bt) {
    var pem = pemilikBatch(bt);
    if (!anggotaKel.length || pem === b.obatId) return labelBatch(bt);
    return awalanLain(obatDariId(pem)) + labelBatch(bt);
  }
  // Penanda jelas bila batch yang dipilih milik obat lain dalam kelompok
  var penandaLintas = el("div", { class: "pnr-penanda", hidden: true });
  bungkus.appendChild(penandaLintas);
  function perbaruiPenanda() {
    var lain = !!(b.milikObatId && b.milikObatId !== b.obatId);
    bungkus.classList.toggle("pnr-lintas", lain);
    penandaLintas.textContent = "";
    penandaLintas.hidden = !lain;
    if (!lain) return;
    var o = obatDariId(b.milikObatId);
    penandaLintas.appendChild(document.createTextNode("↪ Diambil dari obat lain: " + (o.kode || "") + " " + (o.nama_utama || "") + " "));
    var katLain = o.expand && o.expand.kategori;
    if (katLain) penandaLintas.appendChild(el("span", { class: "kategori " + kelasWarnaKategori(katLain) }, katLain.nama_singkat || katLain.nama || katLain.kode || ""));
    penandaLintas.appendChild(document.createTextNode(" · stok yang berkurang: " + (o.kode || "obat ini")));
  }
  b.milikObatId = b.milikObatId || b.obatId;

  var batchMap = {};
  var tanpaStok = null;
  var tanpaLain = {};            // obatId anggota lain → saldo "Tanpa batch"-nya
  var OPSI_TB_LAIN = "__tb__:";  // nilai opsi "Tanpa batch" milik anggota lain kelompok

  function sekelompok(x) {
    if (x.obatId === b.obatId) return true;
    if (!obat.kelompok) return false;
    return obatDariId(x.obatId).kelompok === obat.kelompok;
  }
  function barisLain() {
    return state.baris.filter(function (x) { return x !== b && !x._hapus && sekelompok(x); });
  }
  // kunci: batchId, atau OPSI_TANPA_BATCH (saldo "Tanpa batch" milik pemilik tertentu, default pemilik baris ini)
  function dipakaiLain(kunci, pemilikTanpa) {
    var t = 0;
    barisLain().forEach(function (x) {
      if (x.tanpaBatch) {
        if (kunci === OPSI_TANPA_BATCH && (x.milikObatId || x.obatId) === (pemilikTanpa || b.obatId)) t += Number(x.jumlah) || 0;
      } else if (x.batchId === kunci) t += Number(x.jumlah) || 0;
    });
    return t;
  }
  function batchTerpakaiLain(batchId) {
    return barisLain().some(function (x) { return x.batchId === batchId; });
  }
  function cekSemua() {
    state.baris.forEach(function (x) { if (x._cek) x._cek(); });
  }

  // Sisa stok untuk pilihan baris ini (null = belum diketahui)
  function sisaIni() {
    if (b.tanpaBatch) {
      var pem = b.milikObatId || b.obatId;
      var saldo = pem === b.obatId ? tanpaStok : (tanpaLain[pem] === undefined ? null : tanpaLain[pem]);
      return saldo === null ? null : saldo - dipakaiLain(OPSI_TANPA_BATCH, pem);
    }
    var bt = batchMap[b.batchId];
    if (!bt) return null;
    return (Number(bt.stok_sistem) || 0) - dipakaiLain(b.batchId);
  }

  // Baris baru untuk sisa kekurangan: batch FEFO berikutnya yang belum dipakai, kalau habis → Tanpa batch
  function tambahBarisKekurangan(kurang) {
    var baru = {
      obatId: b.obatId, batchId: null, jumlah: String(kurang),
      permintaanIndukId: b.permintaanId || b.permintaanIndukId || undefined
    };
    var i = state.baris.indexOf(b);
    state.baris.splice(i + 1, 0, baru);
    refresh();
  }

  b._cek = function () {
    peringatan.textContent = "";
    peringatan.hidden = true;
    var sisa = sisaIni();
    var jml = Number(b.jumlah) || 0;
    if (sisa === null || jml <= 0 || jml <= sisa) return;
    var sisaPos = Math.max(sisa, 0);
    var kurang = jml - sisaPos;
    peringatan.hidden = false;
    peringatan.appendChild(document.createTextNode(
      "Sisa pilihan ini " + sisaPos + ", kurang " + kurang + ". "));
    if (sisaPos > 0) {
      var tombolSisa = el("button", { type: "button", class: "btn btn-garis pnr-btn-sisa" },
        "+ Ambil " + kurang + " dari batch berikutnya");
      tombolSisa.addEventListener("click", function () {
        b.jumlah = String(sisaPos);
        tambahBarisKekurangan(kurang);
      });
      peringatan.appendChild(tombolSisa);
    } else {
      peringatan.appendChild(document.createTextNode("Pilih batch lain atau \"Tanpa batch\"."));
    }
  };

  // Select batch
  var pilBatch = el("select", { class: "pnr-sel-batch", "aria-label": "Batch FEFO" });
  pilBatch.appendChild(el("option", { value: "" }, "— pilih batch —"));

  function setPilihan() {
    if (b.tanpaBatch) pilBatch.value = (b.milikObatId && b.milikObatId !== b.obatId) ? OPSI_TB_LAIN + b.milikObatId : OPSI_TANPA_BATCH;
    else if (b.batchId) pilBatch.value = b.batchId;
  }

  var OPSI_LEWAT = "__lewat__";
  muatBatch().then(function (data) {
    tanpaStok = data.tanpa;
    tanpaLain = data.tanpaLain || {};
    // Batch yang sudah lewat ED disembunyikan (tetap ada di batchMap); opsi paling bawah memunculkannya,
    // mis. untuk pengeluaran ke unit EXP (pemusnahan).
    var aktifB = data.batch.filter(function (bt) { return !edLewat(bt.expired_date); });
    var lewatB = data.batch.filter(function (bt) { return edLewat(bt.expired_date); });
    function buatOpsiBatch(bt, lewat) {
      var stok = bt.stok_sistem !== undefined && bt.stok_sistem !== null ? bt.stok_sistem : 0;
      return el("option", { value: bt.id }, labelBatchKel(bt) + (lewat ? " ⚠ lewat ED" : "") + " [stok " + stok + "]");
    }
    data.batch.forEach(function (bt) { batchMap[bt.id] = bt; });
    aktifB.forEach(function (bt) { pilBatch.appendChild(buatOpsiBatch(bt, false)); });
    pilBatch.appendChild(el("option", { value: OPSI_TANPA_BATCH },
      "Tanpa batch" + (data.tanpa !== null ? " [stok " + data.tanpa + "]" : "")));
    // "Tanpa batch" milik anggota lain kelompok yang masih punya saldo
    var daftarTbLain = anggotaKel.filter(function (o) { return o.id !== b.obatId && Number(tanpaLain[o.id]) > 0; });
    daftarTbLain.forEach(function (o) {
      pilBatch.appendChild(el("option", { value: OPSI_TB_LAIN + o.id },
        awalanLain(o) + "Tanpa batch [stok " + tanpaLain[o.id] + "]"));
    });
    // Opsi di paling bawah dropdown
    function tampilkanLewat() {
      var awal = pilBatch.options[1] || null; // setelah "— batch —": urutan ED terjaga
      lewatB.forEach(function (bt) { pilBatch.insertBefore(buatOpsiBatch(bt, true), awal); });
      var o = pilBatch.querySelector("option[value='" + OPSI_LEWAT + "']"); if (o) o.remove();
      b._tampilLewat = true;
    }
    if (lewatB.length) {
      pilBatch.appendChild(el("option", { value: OPSI_LEWAT }, "Tampilkan yang sudah lewat ED (" + lewatB.length + ")"));
      var terpilihLewat = b.batchId && lewatB.some(function (x) { return x.id === b.batchId; });
      if (b._tampilLewat || terpilihLewat) tampilkanLewat();
      b._tampilkanLewat = tampilkanLewat;
    }

    // Batch TIDAK dipilih otomatis: admin harus memilih sendiri (urutan dropdown tetap FEFO, "Tanpa batch" selalu
    // ada sebagai pilihan) supaya tidak ada batch yang terpilih tanpa disengaja.
    setPilihan();
    perbaruiPenanda();
    cekSemua();
  });

  pilBatch.addEventListener("change", function () {
    var v = pilBatch.value;
    if (v === OPSI_LEWAT) {
      if (b._tampilkanLewat) b._tampilkanLewat();
      setPilihan(); // kembalikan pilihan sebelumnya; batch lewat ED kini tersedia di daftar
      return;
    }
    if (v === OPSI_TANPA_BATCH) {
      b.tanpaBatch = true; b.batchId = null; b.batchNomor = "Tanpa batch"; b.milikObatId = b.obatId;
    } else if (v.indexOf(OPSI_TB_LAIN) === 0) {
      b.tanpaBatch = true; b.batchId = null; b.batchNomor = "Tanpa batch"; b.milikObatId = v.slice(OPSI_TB_LAIN.length);
    } else {
      b.tanpaBatch = false; b.batchId = v || null;
      var bt = batchMap[b.batchId];
      b.batchNomor = bt ? labelBatch(bt) : "";
      b.milikObatId = bt ? pemilikBatch(bt) : b.obatId;
    }
    perbaruiPenanda();
    cekSemua();
  });
  // Enter/Space di select → fokus ke jumlah
  pilBatch.addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); inpJumlah.focus(); }
  });

  var inpJumlah = el("input", { class: "pnr-inp-jumlah", style: "width:92px", placeholder: "Jml", "aria-label": "Jumlah" });
  pasangRibuan(inpJumlah, b.jumlah, function (digit) { b.jumlah = digit; cekSemua(); }); // b.jumlah tetap angka bersih
  inpJumlah.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault();
      var cariInp = document.querySelector(".cari-obat-inp");
      if (cariInp) cariInp.focus();
    }
  });

  var satuan = el("span", { class: "pudar pnr-satuan" }, obat.satuan || "");
  var tombolHapus = el("button", { type: "button", class: "pnr-hapus", "aria-label": "Hapus " + (obat.nama_utama || "") }, "✕");
  tombolHapus.addEventListener("click", function () { b._hapus = true; refresh(); });

  baris.appendChild(labelNama);
  if (b.diminta !== undefined) {
    baris.appendChild(el("span", { class: "pnr-diminta", title: "Jumlah yang diminta unit" }, "Diminta: " + formatAngka(b.diminta) + " " + (obat.satuan || "")));
    if (b.catatanMinta) bungkus.appendChild(el("div", { class: "pudar", style: "font-size:13px; margin:0 0 4px" }, "Catatan unit: " + b.catatanMinta));
  }
  baris.appendChild(pilBatch);
  baris.appendChild(inpJumlah);
  baris.appendChild(satuan);
  baris.appendChild(tombolHapus);

  // Penanda baris belum lengkap (aktif setelah percobaan simpan; ikut berubah langsung saat diperbaiki)
  b._elBaris = bungkus;
  b._periksa = function () {
    var m = [];
    var jumlahKurang = !b.jumlah || Number(b.jumlah) < 1;
    var batchKurang = !b.batchId && !b.tanpaBatch;
    if (jumlahKurang) m.push("jumlah");
    if (batchKurang) m.push("batch belum dipilih");
    var tampil = !!b._tandai;
    baris.classList.toggle("pnr-bermasalah", tampil && m.length > 0);
    pilBatch.classList.toggle("pnr-salah", tampil && batchKurang);
    inpJumlah.classList.toggle("pnr-salah", tampil && jumlahKurang);
    return m;
  };
  bungkus.addEventListener("input", b._periksa);
  bungkus.addEventListener("change", b._periksa);
  b._periksa();
  if (anggotaKel.length) {
    var totalKel = 0;
    anggotaKel.forEach(function (o) { totalKel += Number(o.stok_sistem) || 0; });
    bungkus.appendChild(el("div", { class: "pudar", style: "font-size:13px; margin:2px 0 0" },
      "Kelompok: " + anggotaKel.length + " obat, batch dipilih urut ED dari semua anggota · total stok " + formatAngka(totalKel) + " " + (obat.satuan || "")));
  }
  return bungkus;
}

function simpanPengeluaran(state, obatList, tombol, pesan, area) {
  if (!state.unitId) {
    pesan.textContent = "Pilih unit tujuan.";
    pesan.className = "pesan galat"; pesan.hidden = false; return;
  }
  if (!state.tanggal) {
    pesan.textContent = "Isi tanggal pengeluaran.";
    pesan.className = "pesan galat"; pesan.hidden = false; return;
  }
  state.baris = state.baris.filter(function (b) { return !b._hapus; });
  if (!state.baris.length) {
    pesan.textContent = "Tambahkan minimal satu item.";
    pesan.className = "pesan galat"; pesan.hidden = false; return;
  }
  var tidakLengkap = state.baris.filter(function (b) {
    return !b.jumlah || Number(b.jumlah) < 1 || (!b.batchId && !b.tanpaBatch);
  });
  if (tidakLengkap.length) {
    pesan.textContent = tidakLengkap.length + " item belum lengkap (jumlah atau batch belum dipilih).";
    pesan.className = "pesan galat"; pesan.hidden = false; return;
  }

  tombol.disabled = true; tombol.textContent = "Menyimpan...";
  pesan.hidden = true;

  // Guard retry: baris yang mutasinya sudah tersimpan (_tersimpan) tidak disimpan ulang
  var antrian = state.baris.filter(function (b) { return !b._tersimpan; });
  var hasilList = state._hasil = state._hasil || [];
  var obatTerkena = state._obatTerkena = state._obatTerkena || [];
  var sudahSinkron = false;

  function prosesBerikutnya() {
    if (!antrian.length && !sudahSinkron) {
      // Semua mutasi tersimpan → hitung ulang stok SEKALI per obat pemilik batch (4 sekaligus)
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
      var updateList = state.baris.filter(function (b) { return b.permintaanId; });
      if (!updateList.length) {
        tampilRingkasanKeluar(area, hasilList, obatList, state);
        return;
      }
      var uAntrian = updateList.slice();
      function updateBerikutnya() {
        if (!uAntrian.length) { tampilRingkasanKeluar(area, hasilList, obatList, state); return; }
        var b = uAntrian.shift();
        // jumlah_beri = total semua baris dari permintaan ini (termasuk baris tambahan beda batch)
        var totalBeri = 0;
        state.baris.forEach(function (x) {
          if (x.permintaanId === b.permintaanId || x.permintaanIndukId === b.permintaanId) {
            totalBeri += Number(x.jumlah) || 0;
          }
        });
        var dataUbah = { status: "selesai", jumlah_beri: totalBeri };
        if (b.kelompok) {
          // Item kelompok: catat obat yang benar-benar diberikan (anggota dengan jumlah terbesar)
          var perObat = {}, terbesar = null;
          state.baris.forEach(function (x) {
            if (x.permintaanId === b.permintaanId || x.permintaanIndukId === b.permintaanId) {
              var oid = x.milikObatId || x.obatId;
              perObat[oid] = (perObat[oid] || 0) + (Number(x.jumlah) || 0);
            }
          });
          Object.keys(perObat).forEach(function (oid) { if (terbesar === null || perObat[oid] > perObat[terbesar]) terbesar = oid; });
          if (terbesar) dataUbah.obat = terbesar;
        }
        LPLPO.ubah("permintaan_unit", b.permintaanId, dataUbah).then(updateBerikutnya, updateBerikutnya);
      }
      updateBerikutnya();
      return;
    }
    var b = antrian.shift();
    var idObatMutasi = b.milikObatId || b.obatId; // FEFO lintas kelompok: obat pemilik batch / saldo tanpa batch
    var obat = obatList.filter(function (o) { return o.id === idObatMutasi; })[0] || {};
    LPLPO.buat("mutasi", {
      obat: idObatMutasi,
      batch: b.batchId || undefined, // "Tanpa batch" → relasi batch kosong
      unit: state.unitId,
      jenis: "keluar",
      jumlah: Number(b.jumlah),
      tanggal: state.tanggal,
      status: "confirmed",
      catatan: ""
    }).then(function () {
      b._tersimpan = true; // mutasi sudah masuk; jangan disimpan lagi bila ada retry
      obatTerkena.push(idObatMutasi); // stok dihitung ulang setelah semua mutasi tersimpan
      hasilList.push({ obat: obat, jumlah: Number(b.jumlah), diminta: idObatMutasi !== b.obatId ? (obatList.filter(function (o) { return o.id === b.obatId; })[0] || null) : null });
      tombol.textContent = "Menyimpan... (" + hasilList.length + "/" + state.baris.length + ")";
      prosesBerikutnya();
    }, function (err) {
      pesan.textContent = "Gagal menyimpan " + (obat.nama_utama || "") + ": " + (err && err.pesan || "error");
      pesan.className = "pesan galat"; pesan.hidden = false;
      tombol.disabled = false; tombol.textContent = "Konfirmasi & Simpan";
    });
  }
  prosesBerikutnya();
}

function tampilRingkasanKeluar(area, hasilList, obatList, state) {
  area.textContent = "";
  area.appendChild(judul("Pengeluaran tersimpan", "Berikut obat yang berhasil dicatat."));
  if (state && state._gagalSinkron) {
    area.appendChild(el("p", { class: "pesan galat" }, state._gagalSinkron + " obat stoknya belum berhasil diperbarui. Mutasi sudah tersimpan. Tekan \"Sinkronkan\" di Dashboard atau menu Stok."));
  }

  hasilList.sort(function (a, b) {
    var katA = (a.obat.expand && a.obat.expand.kategori) || {};
    var katB = (b.obat.expand && b.obat.expand.kategori) || {};
    var uA = katA.urutan || "99"; var uB = katB.urutan || "99";
    if (uA !== uB) return uA.localeCompare(uB);
    return (a.obat.posisi || 0) - (b.obat.posisi || 0);
  });

  var kolom = [
    { judul: "Nama obat", utama: true, csv: { judul: ["Kode", "Nama obat"], nilai: function (r) { return [r.obat.kode || "", r.obat.nama_utama || ""]; } }, isi: function (r) {
      if (!r.diminta) return r.obat.nama_utama || "-";
      return el("span", {}, [
        r.obat.nama_utama || "-",
        el("span", { class: "pnr-penanda", style: "display:block; margin-top:4px" }, "↪ Diambil dari obat lain; diminta: " + (r.diminta.nama_utama || r.diminta.kode || ""))
      ]);
    } },
    { judul: "Kategori", isi: function (r) { return lencanaKategori(r.obat.expand && r.obat.expand.kategori); } },
    { judul: "Jumlah", angka: true, csv: { judul: ["Jumlah", "Satuan"], nilai: function (r) { return [String(r.jumlah), r.obat.satuan || ""]; } }, isi: function (r) { return formatAngka(r.jumlah) + " " + (r.obat.satuan || ""); } }
  ];
  area.appendChild(el("div", { class: "daftar" }, [buatTabel(kolom, hasilList)]));

  var tombolCetak = el("button", { type: "button", class: "btn btn-garis" }, "Cetak tanda terima");
  tombolCetak.addEventListener("click", function () { cetakTandaTerima(hasilList, state); });
  var tombolHistori = el("button", { type: "button", class: "btn btn-sekunder" }, "Lihat di histori");
  tombolHistori.addEventListener("click", function () {
    var q = "unit=" + encodeURIComponent(state.unitId || "") + "&tgl=" + encodeURIComponent(state.tanggal || "");
    location.hash = "#/histori?" + q;
  });
  var tombolBaru = el("button", { type: "button", class: "btn btn-utama" }, "Catat pengeluaran baru");
  tombolBaru.addEventListener("click", renderPengeluaran);
  var aksiAkhir = [tombolCetak, tombolHistori, tombolBaru];
  if (state && state.kodePermintaan) {
    // Pengeluaran dari permintaan: lanjut ke kartu "Sudah diproses" untuk mengabari unit lewat WhatsApp
    var tKabar = el("button", { type: "button", class: "btn btn-utama" }, "Kabari unit");
    tKabar.addEventListener("click", function () {
      location.hash = "#/permintaan?tab=selesai&kode=" + encodeURIComponent(state.kodePermintaan);
    });
    aksiAkhir = [tombolCetak, tombolHistori, tombolBaru, tKabar];
    area.appendChild(el("p", { class: "pudar", style: "margin:12px 0 0" }, "Permintaan " + state.kodePermintaan + " sudah ditandai selesai."));
  }
  area.appendChild(el("div", { class: "bilah-simpan" }, aksiAkhir));
}

// Print tanda terima dari histori (grup mutasi per tanggal+unit)
function cetakTandaTerimaHistori(grup, tgl, unitObj, jenis) {
  var tglFmt = new Date(tgl).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  var unitNama = unitObj.nama || "-";
  var judulDok = jenis === "masuk" ? "TANDA TERIMA PENERIMAAN OBAT" : "BUKTI PENGELUARAN OBAT";
  var labelPihak1 = jenis === "masuk" ? "Diserahkan oleh" : "Diserahkan oleh";
  var labelPihak2 = jenis === "masuk" ? "Diterima oleh" : "Diterima oleh";
  var labelUnit = jenis === "masuk" ? "Sumber" : "Kepada";
  var baris = grup.map(function (m, i) {
    var obatE = m.expand && m.expand.obat;
    var batchE = m.expand && m.expand.batch;
    var namaObat = obatE ? (obatE.nama_utama || obatE.kode || "-") : (m.obat || "-");
    var satuan = obatE ? (obatE.satuan || "") : "";
    var noBatch = batchE ? (batchE.nomor_batch || "-") : "-";
    var edBatch = batchE && batchE.expired_date ? formatED(batchE.expired_date) : "-";
    return "<tr><td>" + (i + 1) + "</td><td>" + namaObat + "</td><td>" + satuan + "</td>" +
           "<td>" + noBatch + "</td><td>" + edBatch + "</td>" +
           "<td style='text-align:right'>" + formatAngka(m.jumlah) + "</td></tr>";
  }).join("");
  var html = "<!doctype html><html><head><meta charset='utf-8'><title>" + judulDok + "</title>" +
    "<style>body{font-family:sans-serif;font-size:13px;padding:20px;max-width:700px;margin:0 auto}" +
    "h2{margin:0 0 4px}p{margin:0 0 6px}" +
    "table{width:100%;border-collapse:collapse;margin-top:8px}" +
    "th,td{border:1px solid #ccc;padding:4px 8px;text-align:left}" +
    "th{background:#f0f0f0}" +
    ".ttd{margin-top:40px;display:flex;justify-content:space-between}" +
    ".ttd div{text-align:center;width:200px}" +
    "@media print{button{display:none}}</style></head><body>" +
    "<h2>" + judulDok + "</h2>" +
    "<p>Puskesmas Tambang Ulang</p>" +
    "<p>Tanggal: " + tglFmt + " &nbsp;|&nbsp; " + labelUnit + ": <strong>" + unitNama + "</strong></p>" +
    "<table><thead><tr><th>#</th><th>Nama Obat</th><th>Sat.</th><th>No. Batch</th><th>ED</th><th>Jumlah</th></tr></thead>" +
    "<tbody>" + baris + "</tbody></table>" +
    "<div class='ttd'>" +
    "<div><p style='margin-top:60px'>_______________</p><p>" + labelPihak1 + "</p></div>" +
    "<div><p style='margin-top:60px'>_______________</p><p>" + labelPihak2 + "</p></div>" +
    "</div>" +
    "<button onclick='window.print()' style='margin-top:20px;padding:8px 20px'>Cetak</button>" +
    "</body></html>";
  var w = window.open("", "_blank");
  if (w) { w.document.write(html); w.document.close(); }
}

function cetakTandaTerima(hasilList, state) {
  var baris = hasilList.map(function (r, i) {
    return "<tr><td>" + (i + 1) + "</td><td>" + (r.obat.nama_utama || "-") + "</td>" +
           "<td>" + (r.obat.satuan || "") + "</td>" +
           "<td style='text-align:right'>" + formatAngka(r.jumlah) + "</td></tr>";
  }).join("");
  var tgl = new Date(state.tanggal);
  var tglFmt = tgl.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  var html = "<!doctype html><html><head><meta charset='utf-8'><title>Tanda Terima</title>" +
    "<style>body{font-family:sans-serif;font-size:13px;padding:20px;max-width:600px;margin:0 auto}" +
    "h2{margin:0 0 4px}p{margin:0 0 12px}" +
    "table{width:100%;border-collapse:collapse;margin-top:8px}" +
    "th,td{border:1px solid #ccc;padding:4px 8px;text-align:left}" +
    "th{background:#f0f0f0}" +
    ".ttd{margin-top:40px;display:flex;justify-content:space-between}" +
    ".ttd div{text-align:center;width:200px}" +
    "@media print{button{display:none}}</style></head><body>" +
    "<h2>TANDA TERIMA OBAT</h2>" +
    "<p>Puskesmas Tambang Ulang</p>" +
    "<p>Tanggal: " + tglFmt + "</p>" +
    "<table><thead><tr><th>#</th><th>Nama Obat</th><th>Satuan</th><th>Jumlah</th></tr></thead>" +
    "<tbody>" + baris + "</tbody></table>" +
    "<div class='ttd'>" +
    "<div><p style='margin-top:60px'>_______________</p><p>Diserahkan oleh</p></div>" +
    "<div><p style='margin-top:60px'>_______________</p><p>Diterima oleh</p></div>" +
    "</div>" +
    "<button onclick='window.print()' style='margin-top:20px;padding:8px 20px'>Cetak</button>" +
    "</body></html>";
  var w = window.open("", "_blank");
  if (w) { w.document.write(html); w.document.close(); }
}
