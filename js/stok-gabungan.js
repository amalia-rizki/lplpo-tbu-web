// Stok → Gabungan: stok gudang (stok sistem akhir bulan) + stok yang dihitung sub-unit (SO sub-unit).
// Data sub-unit: koleksi so_unit_item (periode, unit, obat, jumlah), dikirim unit lewat stok.html.
// Untuk tiap unit dan obat dipakai kiriman terbaru sampai periode yang dilihat; bila bukan dari periode itu, bulannya diberi catatan.
// Gudang dihitung dengan mesin LPLPO (sisa akhir bulan) dan memakai data yang sama dengan halaman LPLPO.

function sgNamaPeriode(p) {
  var s = String(p || "").split("-");
  var b = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  return s.length === 2 ? b[Number(s[1]) - 1] + " " + s[0] : p;
}
function sgBulanPendek(p) {
  var b = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  return b[Number(String(p).slice(5, 7)) - 1];
}

// items: baris so_unit_item; periode: "YYYY-MM"
// → { perObat: { obatId: { total, rincian: [{unit, jumlah, periode}] } }, perUnit: { unitId: { terakhir, ada } } }
function sgHimpun(items, periode) {
  var terbaru = {}; // unit|obat -> baris dengan periode terbesar yang <= periode
  items.forEach(function (r) {
    if (r.periode > periode) return;
    var k = r.unit + "|" + r.obat, t = terbaru[k];
    if (!t || r.periode > t.periode) terbaru[k] = r;
  });
  var perObat = {};
  Object.keys(terbaru).forEach(function (k) {
    var r = terbaru[k];
    var o = perObat[r.obat] || (perObat[r.obat] = { total: 0, rincian: [] });
    o.total += Number(r.jumlah) || 0;
    o.rincian.push({ unit: r.unit, jumlah: Number(r.jumlah) || 0, periode: r.periode });
  });
  var perUnit = {};
  items.forEach(function (r) {
    if (r.periode !== periode) return;
    var u = perUnit[r.unit] || (perUnit[r.unit] = { terakhir: "", n: 0 });
    u.n++;
    if (String(r.updated || "") > u.terakhir) u.terakhir = String(r.updated || "");
  });
  return { perObat: perObat, perUnit: perUnit };
}

function renderStokGabungan(area) {
  area.appendChild(el("p", { class: "pudar", style: "margin:0 0 12px; font-size:13px" },
    "Stok gudang (stok sistem akhir bulan) ditambah stok yang dihitung sub-unit. Tiap unit memakai kiriman terbarunya sampai bulan yang dipilih."));
  var konten = el("div", {});
  area.appendChild(konten);

  var s = { items: null, unit: null, periode: "", cache: null, hasil: null };

  function muat() {
    konten.textContent = "";
    konten.appendChild(el("p", { class: "status-koneksi" }, "Memuat kiriman sub-unit..."));
    Promise.all([
      fetchSemua("so_unit_item", { sort: "-periode" }),
      fetchSemua("unit", { sort: "nama" })
    ]).then(function (h) {
      s.items = h[0]; s.unit = h[1];
      var daftar = {};
      s.items.forEach(function (r) { daftar[r.periode] = true; });
      s.periodeAda = Object.keys(daftar).sort().reverse();
      if (!s.periode || s.periodeAda.indexOf(s.periode) < 0) s.periode = s.periodeAda[0] || "";
      gambar();
    }, function (err) {
      if (err && err.status === 404) {
        konten.textContent = "";
        konten.appendChild(el("p", { class: "pesan galat" }, "Koleksi so_unit_item belum dibuat di PocketBase (field: periode text, unit relasi, obat relasi, jumlah angka)."));
        return;
      }
      tanganiGalat(err, muat, konten);
    });
  }

  function gambar() {
    konten.textContent = "";
    var wajib = s.unit.filter(function (u) { return u.so_wajib === true; });
    if (wajib.length === 0 && s.items.length === 0) {
      konten.appendChild(el("p", { class: "pesan" }, "Belum ada unit yang wajib mengisi stok. Centang \"Wajib stok sub-unit\" di Pengaturan → Unit, lalu bagikan tautan stok ke unit itu (tautan permintaan yang sama, halaman stok.html)."));
      return;
    }
    var pil = el("select", { id: "sg-periode", "aria-label": "Periode stok", style: "height:44px; min-height:0" });
    var opsi = s.periodeAda.slice();
    if (!opsi.length) opsi = [s.periode];
    opsi.forEach(function (p) { pil.appendChild(el("option", { value: p }, sgNamaPeriode(p))); });
    pil.value = s.periode;
    pil.addEventListener("change", function () { s.periode = pil.value; s.hasil = null; gambar(); });
    konten.appendChild(el("div", { class: "lp-atas", style: "display:flex; gap:12px; align-items:center; flex-wrap:wrap; margin-bottom:12px" }, [
      el("label", { "for": "sg-periode", style: "font-weight:600" }, "Periode:"), pil
    ]));
    if (!s.periode) { konten.appendChild(el("p", { class: "pudar" }, "Belum ada kiriman stok dari sub-unit.")); }

    var h = sgHimpun(s.items, s.periode);
    var unitMap = {}; s.unit.forEach(function (u) { unitMap[u.id] = u; });

    // Status pengiriman unit yang wajib (dan unit lain yang kebetulan mengirim)
    var idUnit = {};
    wajib.forEach(function (u) { idUnit[u.id] = true; });
    Object.keys(h.perUnit).forEach(function (id) { idUnit[id] = true; });
    var daftarUnit = Object.keys(idUnit).map(function (id) { return unitMap[id]; }).filter(Boolean)
      .sort(function (a, b) { return String(a.nama).localeCompare(String(b.nama)); });
    var kartuUnit = el("div", { class: "lp-kartu-daftar", style: "margin-bottom:16px" });
    daftarUnit.forEach(function (u) {
      var st = h.perUnit[u.id];
      kartuUnit.appendChild(el("div", { class: "lp-kartu", style: "cursor:default" }, [
        el("strong", {}, u.nama),
        el("span", { class: st ? "lencana netral" : "lencana bahaya" }, st ? "Sudah mengirim (" + st.n + " obat)" : "Belum mengirim"),
        st ? el("span", { class: "pudar", style: "font-size:13px" }, "Diperbarui " + String(st.terakhir).slice(0, 10)) : el("span")
      ]));
    });
    if (daftarUnit.length) konten.appendChild(kartuUnit);

    // Tabel gabungan
    var tempat = el("div", {});
    konten.appendChild(tempat);
    if (!s.periode) return;
    var idObat = Object.keys(h.perObat);
    if (!idObat.length) { tempat.appendChild(el("p", { class: "pudar" }, "Belum ada obat yang diisi untuk periode ini.")); return; }

    function gambarTabel() {
      tempat.textContent = "";
      var sisa = s.hasil;
      var obatMap = {}; s.cache.obat.forEach(function (o) { obatMap[o.id] = o; });
      var items = idObat.map(function (id) {
        var o = obatMap[id] || { id: id, kode: "", nama_utama: "(obat)", satuan: "" };
        var g = sisa[id] === undefined ? 0 : sisa[id];
        return { obat: o, gudang: g, sub: h.perObat[id].total, rincian: h.perObat[id].rincian };
      }).sort(function (a, b) { return String(a.obat.kode).localeCompare(String(b.obat.kode), undefined, { numeric: true }); });

      var inpCari = el("input", { type: "search", class: "inp-teks", placeholder: "Cari nama atau kode obat...", "aria-label": "Cari obat", style: "max-width:320px" });
      var tUnduh = el("button", { type: "button", class: "btn btn-garis" }, "Unduh Excel");
      var kotakTabel = el("div", {});
      tempat.appendChild(el("div", { style: "display:flex; gap:12px; flex-wrap:wrap; align-items:center; margin-bottom:12px" }, [inpCari, tUnduh]));
      tempat.appendChild(kotakTabel);

      function rincianTeks(b) {
        return b.rincian.map(function (r) {
          var u = unitMap[r.unit];
          return (u ? u.nama : "?") + " " + formatAngka(r.jumlah) + (r.periode !== s.periode ? " (" + sgBulanPendek(r.periode) + ")" : "");
        }).join("; ");
      }
      function isiTabel() {
        kotakTabel.textContent = "";
        var q = inpCari.value.trim().toLowerCase();
        var tampil = items.filter(function (b) { return !q || (String(b.obat.nama_utama) + " " + String(b.obat.kode)).toLowerCase().indexOf(q) >= 0; });
        kotakTabel.appendChild(buatTabel([
          { judul: "Kode", isi: function (b) { return b.obat.kode || ""; } },
          { judul: "Obat", utama: true, isi: function (b) { return b.obat.nama_utama || ""; } },
          { judul: "Satuan", isi: function (b) { return b.obat.satuan || ""; } },
          { judul: "Gudang", angka: true, isi: function (b) { return formatAngka(b.gudang); } },
          { judul: "Sub-unit", angka: true, isi: function (b) { return formatAngka(b.sub); } },
          { judul: "Gabungan", angka: true, isi: function (b) { return el("strong", {}, formatAngka(b.gudang + b.sub)); } },
          { judul: "Rincian sub-unit", isi: function (b) { return el("span", { class: "pudar", style: "font-size:13px" }, rincianTeks(b)); } }
        ], tampil));
        if (!tampil.length) kotakTabel.appendChild(el("p", { class: "pudar" }, "Tidak ada obat yang cocok."));
      }
      inpCari.addEventListener("input", isiTabel);
      isiTabel();
      tUnduh.addEventListener("click", function () {
        var kep = ["Kode", "Obat", "Satuan", "Gudang", "Sub-unit", "Gabungan", "Rincian sub-unit"].map(function (t) { return { v: t, g: "header" }; });
        var baris = [kep].concat(items.map(function (b) {
          return [{ v: b.obat.kode || "", g: "teks" }, { v: b.obat.nama_utama || "", g: "teks" }, { v: b.obat.satuan || "", g: "teks" },
            { v: b.gudang, g: "angka" }, { v: b.sub, g: "angka" }, { v: b.gudang + b.sub, g: "angka" }, { v: rincianTeks(b), g: "teks" }];
        }));
        unduhBlob(buatXlsx([{ nama: "Stok gabungan", kolom: [10, 44, 12, 12, 12, 12, 60], baris: baris, bekuBaris: 1, bekuKolom: 2 }]),
          "Stok gabungan " + sgNamaPeriode(s.periode) + ".xlsx");
      });
    }

    if (s.hasil) { gambarTabel(); return; }
    var progres = lplpoProgres(tempat);
    var akhir = lplpoAkhirBulan(s.periode);
    lplpoMuatData(akhir, function (persen, teks) { progres.perbarui(persen, teks); }).then(function (c) {
      s.cache = c;
      var obatAktif = c.obat.map(function (o) { return Object.assign({}, o, { aktif: true, sembunyi_lplpo: false }); });
      var hh = hitungLplpo({
        bulan: s.periode, obat: obatAktif, kategori: c.kategori, unit: c.unit, batch: c.batch, mutasi: c.mutasi,
        pengaturan: c.pengaturan, tersimpan: {}, permintaanLalu: {}
      });
      var sisa = {};
      hh.bagian.forEach(function (g) { g.baris.forEach(function (b) { sisa[b.obat.id] = b.sisa; }); });
      s.hasil = sisa;
      gambarTabel();
    }, function (err) {
      tempat.textContent = "";
      tanganiGalat(err, gambar, tempat);
    });
  }

  muat();
}
