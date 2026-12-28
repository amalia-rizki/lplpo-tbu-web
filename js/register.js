// LPLPO → Register: pemakaian obat per unit pelayanan untuk satu bulan atau beberapa bulan (triwulan, dst).
// Satu tampilan untuk "Rekap" di sheet bulanan dan sheet "Register"/"3blnn" di Excel.
// Angkanya dihitung oleh hitungLplpo (js/lplpo-hitung.js), per bulan lalu dijumlahkan, jadi selalu sama dengan LPLPO bulanan.
//
//   Stok Awal   = stok awal bulan pertama
//   Penerimaan  = jumlah penerimaan semua bulan
//   Persediaan  = Stok Awal + Penerimaan
//   Unit        = jumlah keluar ke tiap unit reguler
//   Pemakaian   = jumlah semua unit reguler
//   Non-reguler = keluar ke unit non-reguler (ED/rusak, relokasi)
//   Sisa Stok   = Persediaan − Pemakaian − Non-reguler  (sama dengan sisa akhir bulan terakhir)
// Urutan kolom unit: unit.urutan_register (angka, bila field ada dan terisi), selebihnya menurut nama.

LPLPO_TAB.push({ id: "register", label: "Register",
  ket: "Pemakaian obat per unit pelayanan untuk satu bulan atau beberapa bulan (rekap, triwulan). Bisa diunduh sebagai Excel.",
  render: function (area) { renderLplpoRegister(area); } });

function registerHitung(c, dari, sampai) {
  // Semua obat dihitung sebagai aktif supaya obat nonaktif yang pernah bergerak tidak hilang di tengah rentang;
  // baris tanpa angka sama sekali disaring sendiri di bawah.
  var obatAktif = c.obat.map(function (o) { return Object.assign({}, o, { aktif: true }); });
  var asli = {};
  c.obat.forEach(function (o) { asli[o.id] = o; });
  var unitMap = {};
  c.unit.forEach(function (u) { unitMap[u.id] = u; });

  var agg = {}, urutanAsli = null, bulan = dari;
  while (bulan <= sampai) {
    var h = hitungLplpo({
      bulan: bulan, obat: obatAktif, kategori: c.kategori, unit: c.unit, batch: c.batch, mutasi: c.mutasi,
      pengaturan: c.pengaturan, tersimpan: {}, permintaanLalu: {}
    });
    if (!urutanAsli) urutanAsli = h;
    h.baris.forEach(function (b) {
      var a = agg[b.obat.id];
      if (!a) a = agg[b.obat.id] = { stokAwal: b.stokAwal, penerimaan: 0, perUnit: {}, pemakaian: 0, nonReguler: 0, sisa: 0 };
      a.penerimaan += b.penerimaan;
      a.sisa = b.sisa;
      Object.keys(b.perUnit).forEach(function (uid) {
        var jml = b.perUnit[uid];
        if ((unitMap[uid] || {}).kategori_unit === "non_reguler") a.nonReguler += jml;
        else { a.perUnit[uid] = (a.perUnit[uid] || 0) + jml; a.pemakaian += jml; }
      });
    });
    bulan = lplpoBulanKe(bulan, 1);
  }

  var unitAda = {};
  var bagian = [], jumlahBaris = 0;
  urutanAsli.bagian.forEach(function (g) {
    var baris = [];
    g.baris.forEach(function (b) {
      var o = asli[b.obat.id], a = agg[b.obat.id];
      if (!a) return;
      var kosong = !a.stokAwal && !a.penerimaan && !a.pemakaian && !a.nonReguler && !a.sisa;
      if (kosong) return;
      Object.keys(a.perUnit).forEach(function (uid) { unitAda[uid] = true; });
      baris.push({ obat: o, stokAwal: a.stokAwal, penerimaan: a.penerimaan, persediaan: a.stokAwal + a.penerimaan,
        perUnit: a.perUnit, pemakaian: a.pemakaian, nonReguler: a.nonReguler, sisa: a.sisa });
      jumlahBaris++;
    });
    if (baris.length) bagian.push({ nama: g.kategori.nama || "", romawi: g.romawi, baris: baris });
  });

  var unitKol = c.unit.filter(function (u) { return unitAda[u.id]; });
  unitKol.sort(function (x, y) {
    var ux = Number(x.urutan_register) || 0, uy = Number(y.urutan_register) || 0;
    if ((ux > 0) !== (uy > 0)) return ux > 0 ? -1 : 1;
    if (ux !== uy) return ux - uy;
    return (x.nama || "").localeCompare(y.nama || "");
  });
  return { dari: dari, sampai: sampai, bagian: bagian, unit: unitKol, jumlahBaris: jumlahBaris };
}

function registerNamaPeriode(dari, sampai) {
  return dari === sampai ? lplpoNamaBulan(dari) : lplpoNamaBulan(dari) + " - " + lplpoNamaBulan(sampai);
}

function registerLembarExcel(r, p) {
  var G = function (v, g) { return { v: v, g: g }; };
  var tetap = ["NO", "JENIS OBAT", "SATUAN", "KODE", "STOK AWAL", "PENERIMAAN", "PERSEDIAAN"];
  var akhir = ["JUMLAH PEMAKAIAN", "ED / RUSAK / RELOKASI", "SISA STOK"];
  var jml = tetap.length + r.unit.length + akhir.length;
  var kolUnit0 = tetap.length;                       // indeks kolom unit pertama (0)
  var judulPeriode = r.dari === r.sampai ? "BULAN " + lplpoNamaBulan(r.dari).toUpperCase() : "PERIODE " + registerNamaPeriode(r.dari, r.sampai).toUpperCase();
  var baris = [];
  baris.push([G("REGISTER PENERIMAAN DAN PEMAKAIAN OBAT", "judul")]);
  baris.push([G("PUSKESMAS " + String(p.namaPuskesmas || "").toUpperCase(), "tebal")]);
  baris.push([G(judulPeriode, "tebal")]);
  baris.push([]);
  var h1 = [], h2 = [];
  tetap.forEach(function (t) { h1.push(G(t, "header")); h2.push(G("", "header")); });
  r.unit.forEach(function (u, i) { h1.push(G(i === 0 ? "UNIT PELAYANAN" : "", "header")); h2.push(G(u.nama, "header")); });
  akhir.forEach(function (t) { h1.push(G(t, "header")); h2.push(G("", "header")); });
  var barisH1 = baris.length + 1;
  baris.push(h1); baris.push(h2);
  var gabung = [];
  function huruf(i) { return xlsxKolom(i); }
  for (var i = 0; i < jml; i++) {
    var unit = i >= kolUnit0 && i < kolUnit0 + r.unit.length;
    if (!unit) gabung.push(huruf(i) + barisH1 + ":" + huruf(i) + (barisH1 + 1));
  }
  if (r.unit.length > 1) gabung.push(huruf(kolUnit0) + barisH1 + ":" + huruf(kolUnit0 + r.unit.length - 1) + barisH1);
  r.bagian.forEach(function (g) {
    var nomor = baris.length + 1;
    var judulBagian = [G((g.romawi ? g.romawi + ". " : "") + g.nama, "bagian")];
    for (var k = 1; k < jml; k++) judulBagian.push(G("", "bagian"));
    baris.push(judulBagian);
    gabung.push("A" + nomor + ":" + huruf(jml - 1) + nomor);
    g.baris.forEach(function (b, n) {
      var row = [G(n + 1, "tengah"), G(b.obat.nama_lplpo || b.obat.nama_utama || "", "bungkus"), G(b.obat.satuan || "", "teks"), G(b.obat.kode || "", "teks"),
        G(b.stokAwal, "angka"), G(b.penerimaan, "angka"), G(b.persediaan, "angka")];
      r.unit.forEach(function (u) { row.push(G(b.perUnit[u.id] || "", "angka")); });
      row.push(G(b.pemakaian, "angka"), G(b.nonReguler || "", "angka"), G(b.sisa, "angka"));
      baris.push(row);
    });
  });
  var kolom = [5, 42, 10, 9, 10, 11, 11].concat(r.unit.map(function () { return 10; })).concat([12, 14, 10]);
  return [{
    nama: ("Register " + registerNamaPeriode(r.dari, r.sampai)).slice(0, 31), kolom: kolom, baris: baris, gabung: gabung,
    bekuBaris: barisH1 + 1, bekuKolom: 2, cetakUlang: [barisH1, barisH1 + 1]
  }];
}

function renderLplpoRegister(area) {
  var awalBulan = lplpoBulanDariAlamat();
  var sampaiAlamat = bacaQueryHash().sampai || "";
  var s = { dari: awalBulan, sampai: /^\d{4}-\d{2}$/.test(sampaiAlamat) && sampaiAlamat >= awalBulan ? sampaiAlamat : awalBulan, cache: null, hasil: null, cari: "", sibuk: false };

  var inpDari = el("input", { type: "month", id: "rg-dari", value: s.dari, "aria-label": "Dari bulan", style: "height:44px; min-height:0; width:200px; padding:0 10px" });
  var inpSampai = el("input", { type: "month", id: "rg-sampai", value: s.sampai, "aria-label": "Sampai bulan", style: "height:44px; min-height:0; width:200px; padding:0 10px" });
  var tTampil = el("button", { type: "button", class: "btn btn-utama" }, "Tampilkan");
  var tMuat = el("button", { type: "button", class: "btn btn-garis" }, "Muat ulang data");
  var tUnduh = el("button", { type: "button", class: "btn btn-garis" }, "Unduh Excel");
  var tPratinjau = el("button", { type: "button", class: "btn btn-garis" }, "Pratinjau kertas");
  var inpCari = el("input", { type: "search", class: "cari", placeholder: "Cari nama atau kode obat", autocomplete: "off", "aria-label": "Cari obat" });
  var pesan = el("p", { class: "pesan", hidden: true });
  var ringkas = el("p", { class: "pudar", style: "margin:8px 0" });
  var hasilArea = el("div");

  area.appendChild(el("div", { class: "alat", style: "gap:8px; flex-wrap:wrap; align-items:flex-end" }, [
    el("div", { class: "field" }, [el("label", { "for": "rg-dari" }, "Dari bulan"), inpDari]),
    el("div", { class: "field" }, [el("label", { "for": "rg-sampai" }, "Sampai bulan"), inpSampai]),
    tTampil, tMuat
  ]));
  area.appendChild(pesan);
  area.appendChild(ringkas);
  area.appendChild(el("div", { class: "alat", style: "gap:8px; flex-wrap:wrap; align-items:center; margin:8px 0" }, [inpCari, tPratinjau, tUnduh]));
  area.appendChild(hasilArea);

  function tampilPesan(teks, galat) {
    pesan.textContent = teks || "";
    pesan.className = "pesan" + (galat ? " galat" : "");
    pesan.hidden = !teks;
  }

  var progres = null;
  function ambilData() {
    return lplpoMuatData(lplpoAkhirBulan(s.sampai), function (persen, teks) { if (progres) progres.perbarui(persen, teks); }).then(function (c) { s.cache = c; return c; });
  }

  function muat() {
    var re = /^\d{4}-\d{2}$/;
    if (!re.test(inpDari.value) || !re.test(inpSampai.value)) { tampilPesan("Pilih bulan awal dan akhir dulu.", true); return; }
    if (inpSampai.value < inpDari.value) { tampilPesan("Bulan akhir tidak boleh sebelum bulan awal.", true); return; }
    var selisih = (Number(inpSampai.value.slice(0, 4)) - Number(inpDari.value.slice(0, 4))) * 12 + Number(inpSampai.value.slice(5, 7)) - Number(inpDari.value.slice(5, 7));
    if (selisih > 11) { tampilPesan("Rentang paling lama 12 bulan.", true); return; }
    s.dari = inpDari.value; s.sampai = inpSampai.value;
    tampilPesan("");
    hasilArea.textContent = "";
    progres = lplpoProgres(hasilArea);
    s.sibuk = true;
    ambilData().then(function (c) {
      s.sibuk = false;
      s.hasil = registerHitung(c, s.dari, s.sampai);
      gambar();
    }, function (err) {
      s.sibuk = false;
      tanganiGalat(err, muat, hasilArea);
    });
  }

  function gambar() {
    hasilArea.textContent = "";
    var r = s.hasil;
    ringkas.textContent = "Register " + registerNamaPeriode(r.dari, r.sampai) + " · " + r.jumlahBaris + " obat · " + r.unit.length + " unit. Baris tanpa angka sama sekali tidak ditampilkan.";
    var kata = s.cari.trim().toLowerCase();
    var tetap = ["No", "Nama obat", "Kode", "Satuan", "Stok awal", "Penerimaan", "Persediaan"];
    var akhir = ["Pemakaian", "ED/rusak/relokasi", "Sisa stok"];
    var jml = tetap.length + r.unit.length + akhir.length;
    var tabel = el("table", { class: "lp-tabel" });
    tabel.appendChild(el("thead", {}, [el("tr", {}, tetap.map(function (j, i) { return el("th", { class: i >= 4 ? "n" : "" }, j); })
      .concat(r.unit.map(function (u) { return el("th", { class: "n", title: u.nama }, u.nama); }))
      .concat(akhir.map(function (j) { return el("th", { class: "n" }, j); })))]));
    var badan = el("tbody");
    var tampil = 0;
    function sel(n) { return el("td", { class: "n" }, n ? lplpoAngka(n) : ""); }
    r.bagian.forEach(function (g) {
      var baris = g.baris.filter(function (b) {
        return !kata || (b.obat.nama_utama || "").toLowerCase().indexOf(kata) >= 0 || (b.obat.nama_lplpo || "").toLowerCase().indexOf(kata) >= 0 ||
          (b.obat.kode || "").toLowerCase().indexOf(kata) >= 0;
      });
      if (!baris.length) return;
      badan.appendChild(el("tr", { class: "lp-bagian" }, [el("td", { colspan: String(jml) }, (g.romawi ? g.romawi + ". " : "") + g.nama)]));
      baris.forEach(function (b, i) {
        tampil++;
        var tr = [
          el("td", { class: "tengah" }, String(i + 1)),
          el("td", {}, b.obat.nama_lplpo || b.obat.nama_utama || ""),
          el("td", { class: "pudar" }, b.obat.kode || ""),
          el("td", { class: "pudar" }, b.obat.satuan || ""),
          sel(b.stokAwal), sel(b.penerimaan), sel(b.persediaan)
        ];
        r.unit.forEach(function (u) { tr.push(sel(b.perUnit[u.id])); });
        tr.push(sel(b.pemakaian), sel(b.nonReguler), el("td", { class: "n" + (b.sisa < 0 ? " lp-minus" : "") }, lplpoAngka(b.sisa)));
        badan.appendChild(el("tr", {}, tr));
      });
    });
    if (!tampil) badan.appendChild(el("tr", {}, [el("td", { colspan: String(jml), class: "pudar" }, "Tidak ada baris yang cocok.")]));
    tabel.appendChild(badan);
    hasilArea.appendChild(el("div", { class: "lp-gulung" }, [tabel]));
    hasilArea.appendChild(el("p", { class: "pudar", style: "font-size:13px" },
      "Pemakaian = keluar ke unit reguler. ED/rusak/relokasi = keluar ke unit non-reguler. Sisa stok = persediaan − pemakaian − ED/rusak/relokasi. " +
      "Urutan kolom unit mengikuti \"Urutan di Register\" di Pengaturan → Unit (yang kosong menurut nama)."));
  }

  tUnduh.addEventListener("click", function () {
    if (!s.hasil) { tampilPesan("Tampilkan laporan dulu.", true); return; }
    var blob = buatXlsx(registerLembarExcel(s.hasil, s.cache.pengaturan));
    unduhBlob(blob, "Register " + registerNamaPeriode(s.hasil.dari, s.hasil.sampai) + ".xlsx");
  });
  tPratinjau.addEventListener("click", function () {
    if (!s.hasil) { tampilPesan("Tampilkan laporan dulu.", true); return; }
    bukaPreviewKertas({ judul: "Register " + registerNamaPeriode(s.hasil.dari, s.hasil.sampai), lembar: registerLembarExcel(s.hasil, s.cache.pengaturan)[0],
      jenis: "register", bulan: s.hasil.sampai, tanggal: lplpoAkhirBulan(s.hasil.sampai), pengaturan: s.cache.pengaturan });
  });
  tTampil.addEventListener("click", function () { muat(); });
  tMuat.addEventListener("click", function () { lplpoBuangCache(); s.cache = null; muat(); });
  inpDari.addEventListener("change", function () { if (/^\d{4}-\d{2}$/.test(inpDari.value) && (!inpSampai.value || inpSampai.value < inpDari.value)) inpSampai.value = inpDari.value; });
  [inpDari, inpSampai].forEach(function (i) { i.addEventListener("keydown", function (e) { if (e.key === "Enter") muat(); }); });
  var timerCari = null;
  inpCari.addEventListener("input", function () {
    clearTimeout(timerCari);
    timerCari = setTimeout(function () { s.cari = inpCari.value; if (s.hasil) gambar(); }, 200);
  });

  muat();
}
