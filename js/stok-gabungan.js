// Stok → Gabungan: stok gudang (stok sistem akhir bulan) + stok yang dihitung sub-unit (SO sub-unit).
// Data sub-unit: koleksi so_unit_item (periode, unit, obat, batch / batch_lain / ed_lain, jumlah), dikirim unit lewat stok.html.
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

// items: baris so_unit_item (satu baris per unit + obat + batch); periode: "YYYY-MM"
// → { perObat: { obatId: { total, rincian: [{unit, jumlah, periode}] } }, perUnit: { unitId: { terakhir, n } }, baris: [baris terpakai] }
// Untuk tiap unit + obat dipakai kiriman dari periode terbaru (<= periode yang dilihat); semua baris batch periode itu ikut.
function sgHimpun(items, periode) {
  var terbaru = {}; // unit|obat -> periode terbesar yang <= periode
  items.forEach(function (r) {
    if (r.periode > periode) return;
    var k = r.unit + "|" + r.obat;
    if (!terbaru[k] || r.periode > terbaru[k]) terbaru[k] = r.periode;
  });
  var perObat = {}, pakai = [], rinci = {};
  items.forEach(function (r) {
    var k = r.unit + "|" + r.obat;
    if (terbaru[k] !== r.periode) return;
    pakai.push(r);
    var o = perObat[r.obat] || (perObat[r.obat] = { total: 0, rincian: [] });
    var j = Number(r.jumlah) || 0;
    o.total += j;
    var rk = r.unit + "|" + r.obat;
    var x = rinci[rk];
    if (!x) { x = rinci[rk] = { unit: r.unit, jumlah: 0, periode: r.periode }; o.rincian.push(x); }
    x.jumlah += j;
  });
  var perUnit = {};
  items.forEach(function (r) {
    if (r.periode !== periode) return;
    var u = perUnit[r.unit] || (perUnit[r.unit] = { terakhir: "", n: 0, _o: {} });
    u._o[r.obat] = true;
    u.n = Object.keys(u._o).length;
    if (String(r.updated || "") > u.terakhir) u.terakhir = String(r.updated || "");
  });
  return { perObat: perObat, perUnit: perUnit, baris: pakai };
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
      fetchSemua("unit", { sort: "nama" }),
      fetchSemua("batch", {}).then(function (b) { return b; }, function () { return []; })
    ]).then(function (h) {
      s.items = h[0]; s.unit = h[1]; s.batchMap = {};
      h[2].forEach(function (b) { s.batchMap[b.id] = b; });
      var daftar = {};
      s.items.forEach(function (r) { daftar[r.periode] = true; });
      s.periodeAda = Object.keys(daftar).sort().reverse();
      if (!s.periode || s.periodeAda.indexOf(s.periode) < 0) s.periode = s.periodeAda[0] || "";
      gambar();
    }, function (err) {
      if (err && err.status === 404) {
        konten.textContent = "";
        konten.appendChild(el("p", { class: "pesan galat" }, "Koleksi so_unit_item belum dibuat di PocketBase (field: periode text, unit relasi, obat relasi, jumlah angka; field batch dibuat otomatis oleh server)."));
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
    var detailUnit = el("div", { style: "margin-bottom:16px" });
    var unitTerbuka = null, kartuTerbuka = null;
    function daftarObatUntukDetail() {
      if (s.cache && s.cache.obat) return Promise.resolve(s.cache.obat);
      if (s.obatDetail) return Promise.resolve(s.obatDetail);
      return fetchSemua("daftar_obat", {}).then(function (l) { s.obatDetail = l; return l; });
    }
    function tampilDetail(u, kartu) {
      if (unitTerbuka === u.id) {
        unitTerbuka = null; detailUnit.textContent = ""; kartu.setAttribute("aria-pressed", "false"); kartu.style.outline = ""; return;
      }
      if (kartuTerbuka) { kartuTerbuka.setAttribute("aria-pressed", "false"); kartuTerbuka.style.outline = ""; }
      unitTerbuka = u.id; kartuTerbuka = kartu;
      kartu.setAttribute("aria-pressed", "true"); kartu.style.outline = "2px solid var(--aksen, #7c5cff)";
      detailUnit.textContent = "";
      detailUnit.appendChild(el("p", { class: "status-koneksi" }, "Memuat kiriman " + u.nama + "..."));
      daftarObatUntukDetail().then(function (lo) {
        if (unitTerbuka !== u.id) return;
        var om = {}; lo.forEach(function (o) { om[o.id] = o; });
        var rows = s.items.filter(function (r) { return r.periode === s.periode && r.unit === u.id; }).map(function (r) {
          var o = om[r.obat] || {}, b = infoBatch(r);
          return { kode: o.kode || "", nama: o.nama_utama || "(obat)", satuan: o.satuan || "", no: b.no, ed: b.ed, jml: Number(r.jumlah) || 0, sumber: b.sumber, upd: String(r.updated || "") };
        }).sort(function (a, b) { return String(a.kode).localeCompare(String(b.kode), undefined, { numeric: true }) || a.no.localeCompare(b.no); });
        var total = rows.reduce(function (t, x) { return t + x.jml; }, 0);
        var terakhir = rows.reduce(function (t, x) { return x.upd > t ? x.upd : t; }, "");
        detailUnit.textContent = "";
        var tutup = el("button", { type: "button", class: "btn btn-garis", style: "min-height:0; height:36px" }, "Tutup");
        tutup.addEventListener("click", function () { tampilDetail(u, kartu); });
        detailUnit.appendChild(el("div", { class: "panel", style: "padding:16px" }, [
          el("div", { style: "display:flex; gap:12px; align-items:center; justify-content:space-between; flex-wrap:wrap; margin-bottom:8px" }, [
            el("strong", {}, "Kiriman " + u.nama + " - " + sgNamaPeriode(s.periode)), tutup]),
          el("p", { class: "pudar", style: "margin:0 0 12px; font-size:13px" },
            rows.length + " baris, total " + formatAngka(total) + (terakhir ? ", diperbarui " + terakhir.slice(0, 10) : "")),
          rows.length ? buatTabel([
            { judul: "Kode", isi: function (x) { return x.kode; } },
            { judul: "Obat", utama: true, isi: function (x) { return x.nama; } },
            { judul: "No batch", isi: function (x) { return x.no || "-"; } },
            { judul: "ED", isi: function (x) { return x.ed || "-"; } },
            { judul: "Jumlah", angka: true, isi: function (x) { return el("strong", {}, formatAngka(x.jml) + (x.satuan ? " " + x.satuan : "")); } },
            { judul: "Keterangan", isi: function (x) { return el("span", { class: "pudar", style: "font-size:13px" }, x.sumber === "Sistem" ? "" : (x.sumber === "Ketik sendiri" ? "batch ketikan unit, belum ada di gudang" : "tanpa batch")); } }
          ], rows) : el("p", { class: "pudar" }, "Tidak ada baris.")
        ]));
        if (detailUnit.scrollIntoView) detailUnit.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }, function (err) { detailUnit.textContent = ""; tanganiGalat(err, function () { unitTerbuka = null; tampilDetail(u, kartu); }, detailUnit); });
    }
    daftarUnit.forEach(function (u) {
      var st = h.perUnit[u.id];
      var kartu = el("div", Object.assign({ class: "lp-kartu", style: "cursor:" + (st ? "pointer" : "default") },
        st ? { role: "button", tabindex: "0", "aria-pressed": "false", "aria-label": "Lihat kiriman " + u.nama } : {}), [
        el("strong", {}, u.nama),
        el("span", { class: st ? "lencana netral" : "lencana bahaya" }, st ? "Sudah mengirim (" + st.n + " obat)" : "Belum mengirim"),
        st ? el("span", { class: "pudar", style: "font-size:13px" }, "Diperbarui " + String(st.terakhir).slice(0, 10) + " - ketuk untuk melihat") : el("span")
      ]);
      if (st) {
        kartu.addEventListener("click", function () { tampilDetail(u, kartu); });
        kartu.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tampilDetail(u, kartu); } });
      }
      kartuUnit.appendChild(kartu);
    });
    if (daftarUnit.length) { konten.appendChild(kartuUnit); konten.appendChild(detailUnit); }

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
      var tUnduhBatch = el("button", { type: "button", class: "btn btn-garis" }, "Unduh Excel per batch (sub-unit)");
      var cbKosong = el("input", { type: "checkbox", id: "sg-sembunyi" });
      cbKosong.checked = !!s.sembunyiKosong;
      cbKosong.addEventListener("change", function () { s.sembunyiKosong = cbKosong.checked; });
      var kotakTabel = el("div", {});
      tempat.appendChild(el("div", { style: "display:flex; gap:12px; flex-wrap:wrap; align-items:center; margin-bottom:12px" }, [inpCari, tUnduh, tUnduhBatch]));
      tempat.appendChild(el("p", { class: "pudar", style: "margin:0 0 12px; font-size:13px" },
        "Unduh Excel: tabel lebar per obat+batch, satu kolom per unit (seperti sheet utama SO). Unduh Excel per batch: tabel panjang (Periode, Unit, Obat, Batch, Jumlah, Kode, ED, Sumber) untuk ditempel ke sheet Input Unit. Keduanya hanya berisi kiriman periode yang dipilih."));
      tempat.appendChild(el("label", { "for": "sg-sembunyi", style: "display:flex; gap:8px; align-items:center; margin:0 0 12px; font-size:14px" }, [cbKosong, "Sembunyikan kolom unit yang belum mengisi (pada Unduh Excel)"]));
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
      tUnduhBatch.addEventListener("click", unduhPerBatch);
      tUnduh.addEventListener("click", unduhLebar);
    }

    // ---------- Unduhan Excel (hanya kiriman periode yang dipilih) ----------
    function sgNorm(t) { return String(t || "").toUpperCase().replace(/[\s\-\/]/g, ""); }
    function barisPeriode() { return s.items.filter(function (r) { return r.periode === s.periode; }); }
    function kategoriMap() { var m = {}; ((s.cache && s.cache.kategori) || []).forEach(function (k) { m[k.id] = k; }); return m; }
    function obatMapCache() { var m = {}; ((s.cache && s.cache.obat) || []).forEach(function (o) { m[o.id] = o; }); return m; }
    function infoBatch(r) {
      var bt = r.batch ? s.batchMap[r.batch] : null;
      return {
        no: bt ? String(bt.nomor_batch || "") : String(r.batch_lain || ""),
        ed: bt ? String(bt.expired_date || "").slice(0, 7) : String(r.ed_lain || ""),
        sumber: bt ? "Sistem" : (r.batch_lain ? "Ketik sendiri" : "Tanpa batch")
      };
    }

    // Tabel panjang: Periode | Nama unit | Nama obat | No batch | Jumlah | Kode obat | ED | Sumber batch
    // Kolom B-H cocok dengan Input Unit di Excel SO (A-G): tempel sekali jalan.
    function unduhPerBatch() {
      var obatMap = obatMapCache();
      var kep = ["Periode", "Nama unit", "Nama obat", "No batch", "Jumlah", "Kode obat", "ED", "Sumber batch"].map(function (t) { return { v: t, g: "header" }; });
      var isi = barisPeriode().map(function (r) {
        var u = unitMap[r.unit], o = obatMap[r.obat] || {}, b = infoBatch(r);
        return { u: u ? u.nama : "?", kode: o.kode || "", nama: o.nama_utama || "(obat)", no: b.no, ed: b.ed, jml: Number(r.jumlah) || 0, sumber: b.sumber };
      }).sort(function (a, b) {
        return a.u.localeCompare(b.u) || String(a.kode).localeCompare(String(b.kode), undefined, { numeric: true }) || a.no.localeCompare(b.no);
      });
      var baris = [kep].concat(isi.map(function (x) {
        return [{ v: s.periode, g: "teks" }, { v: x.u, g: "teks" }, { v: x.nama, g: "teks" }, { v: x.no, g: "teks" }, { v: x.jml, g: "angka" },
          { v: x.kode, g: "teks" }, { v: x.ed, g: "teks" }, { v: x.sumber, g: "teks" }];
      }));
      unduhBlob(buatXlsx([{ nama: "Stok sub-unit", kolom: [10, 24, 44, 18, 10, 10, 10, 14], baris: baris, bekuBaris: 1, bekuKolom: 3 }]),
        "Stok sub-unit per batch " + sgNamaPeriode(s.periode) + ".xlsx");
    }

    // Stok gudang per batch pada akhir bulan: stok_awal + masuk - keluar (mutasi s.d. akhir bulan).
    // Sisa obat yang tidak tercakup batch (tanpa batch) = sisa obat (mesin LPLPO) - jumlah semua batch.
    function gudangPerBatch() {
      var per = {}, tanpa = {};
      Object.keys(s.batchMap).forEach(function (id) { per[id] = Number(s.batchMap[id].stok_awal) || 0; });
      var ak = lplpoAkhirBulan(s.periode);
      ak = typeof ak === "string" ? ak.slice(0, 10) : (ak && ak.toISOString ? ak.toISOString().slice(0, 10) : "");
      var mut = s.cache && Array.isArray(s.cache.mutasi) ? s.cache.mutasi : [];
      mut.forEach(function (m) {
        if (!m.batch || per[m.batch] === undefined) return;
        if (ak && String(m.tanggal || "").slice(0, 10) > ak) return;
        var j = Number(m.jumlah) || 0;
        per[m.batch] += m.jenis === "masuk" ? j : (m.jenis === "keluar" ? -j : 0);
      });
      var jumlahBatch = {};
      Object.keys(per).forEach(function (id) { var o = s.batchMap[id].obat || s.batchMap[id].daftar_obat; jumlahBatch[o] = (jumlahBatch[o] || 0) + per[id]; });
      Object.keys(s.hasil || {}).forEach(function (oid) {
        var d = Math.round(((s.hasil[oid] || 0) - (jumlahBatch[oid] || 0)) * 1000) / 1000;
        if (Math.abs(d) >= 0.5) tanpa[oid] = d;
      });
      return { per: per, tanpa: tanpa };
    }

    // Tabel lebar: No | Kode | Nama obat | Sediaan | No batch | ED | Gudang | satu kolom per unit | Total
    function unduhLebar() {
      var obatMap = obatMapCache(), katMap = kategoriMap(), gd = gudangPerBatch();
      var rowsUnit = barisPeriode();
      var adaData = {};
      rowsUnit.forEach(function (r) { adaData[r.unit] = true; });
      var kolomUnit = {};
      wajib.forEach(function (u) { kolomUnit[u.id] = true; });
      Object.keys(adaData).forEach(function (id) { kolomUnit[id] = true; });
      var unitTampil = Object.keys(kolomUnit).map(function (id) { return unitMap[id]; }).filter(Boolean)
        .filter(function (u) { return !s.sembunyiKosong || adaData[u.id]; })
        .sort(function (a, b) {
          var x = Number(a.urutan), y = Number(b.urutan);
          if (isFinite(x) && isFinite(y) && x !== y) return x - y;
          return String(a.nama).localeCompare(String(b.nama));
        });

      // entri per obat: { batchId, no, ed, gudang, sumber, unit: {unitId: jumlah} }
      var perObat = {};
      function ambil(oid) { return perObat[oid] || (perObat[oid] = { entri: [], norm: {} }); }
      Object.keys(gd.per).forEach(function (bid) {
        if (!gd.per[bid]) return;
        var b = s.batchMap[bid], oid = b.obat || b.daftar_obat, po = ambil(oid);
        var e = { batchId: bid, no: String(b.nomor_batch || ""), ed: String(b.expired_date || "").slice(0, 7), gudang: gd.per[bid], unit: {} };
        po.entri.push(e); po.norm[sgNorm(e.no)] = po.norm[sgNorm(e.no)] || e;
      });
      function entriBatchId(po, bid, oid) {
        for (var i = 0; i < po.entri.length; i++) if (po.entri[i].batchId === bid) return po.entri[i];
        var b = s.batchMap[bid] || {};
        var e = { batchId: bid, no: String(b.nomor_batch || ""), ed: String(b.expired_date || "").slice(0, 7), gudang: 0, unit: {} };
        po.entri.push(e); po.norm[sgNorm(e.no)] = po.norm[sgNorm(e.no)] || e; return e;
      }
      function entriTanpa(po, oid) {
        for (var i = 0; i < po.entri.length; i++) if (po.entri[i].tanpa) return po.entri[i];
        var e = { tanpa: true, no: "", ed: "", gudang: gd.tanpa[oid] || 0, unit: {} };
        po.entri.push(e); return e;
      }
      Object.keys(gd.tanpa).forEach(function (oid) { entriTanpa(ambil(oid), oid); });
      rowsUnit.forEach(function (r) {
        var po = ambil(r.obat), e;
        if (r.batch) e = entriBatchId(po, r.batch, r.obat);
        else if (r.batch_lain) {
          var n = sgNorm(r.batch_lain);
          e = po.norm[n];
          if (!e) { e = { no: String(r.batch_lain), ed: String(r.ed_lain || ""), gudang: 0, unit: {} }; po.entri.push(e); po.norm[n] = e; }
        } else e = entriTanpa(po, r.obat);
        e.unit[r.unit] = (e.unit[r.unit] || 0) + (Number(r.jumlah) || 0);
      });

      var daftarObat = Object.keys(perObat).map(function (id) { return obatMap[id] || { id: id, kode: "", nama_utama: "(obat)", satuan: "" }; });
      daftarObat.sort(function (a, b) {
        var ka = katMap[a.kategori] || {}, kb = katMap[b.kategori] || {};
        return String(ka.urutan || "99").localeCompare(String(kb.urutan || "99"))
          || ((Number(a.posisi) || 0) - (Number(b.posisi) || 0))
          || String(a.kode).localeCompare(String(b.kode), undefined, { numeric: true });
      });
      var lebarKol = 7 + unitTampil.length + 1;
      var kep = ["No", "Kode", "Nama obat", "Sediaan", "No batch", "ED", "Gudang"].concat(unitTampil.map(function (u) { return u.nama; }), ["Total"])
        .map(function (t) { return { v: t, g: "header" }; });
      var baris = [kep], no = 0, katSekarang = null;
      daftarObat.forEach(function (o) {
        if (o.kategori !== katSekarang) {
          katSekarang = o.kategori;
          var k = katMap[o.kategori];
          var jd = [{ v: k ? ((k.kode ? k.kode + ". " : "") + (k.nama || "")) : "(tanpa kategori)", g: "header" }];
          for (var i = 1; i < lebarKol; i++) jd.push({ v: "", g: "header" });
          baris.push(jd);
        }
        var po = perObat[o.id];
        po.entri.sort(function (a, b) { return (a.tanpa ? 1 : 0) - (b.tanpa ? 1 : 0) || String(a.ed || "9999").localeCompare(String(b.ed || "9999")) || a.no.localeCompare(b.no); });
        po.entri.forEach(function (e) {
          no++;
          var tot = e.gudang, sel = [];
          unitTampil.forEach(function (u) { var j = e.unit[u.id]; sel.push(j === undefined ? { v: "", g: "teks" } : { v: j, g: "angka" }); tot += j || 0; });
          baris.push([{ v: no, g: "angka" }, { v: o.kode || "", g: "teks" }, { v: o.nama_utama || "", g: "teks" }, { v: o.satuan || "", g: "teks" },
            { v: e.no, g: "teks" }, { v: e.ed, g: "teks" }, { v: e.gudang, g: "angka" }].concat(sel, [{ v: tot, g: "angka" }]));
        });
      });
      var lebar = [6, 10, 44, 12, 18, 10, 10].concat(unitTampil.map(function () { return 12; }), [12]);
      unduhBlob(buatXlsx([{ nama: "Stok per batch", kolom: lebar, baris: baris, bekuBaris: 1, bekuKolom: 3 }]),
        "Stok gabungan per batch " + sgNamaPeriode(s.periode) + ".xlsx");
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
