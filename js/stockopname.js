// Halaman Stockopname (penghitungan, penyesuaian, detail obat, popup batch)


// ---------- Halaman: Stockopname ----------

// ---------- Halaman: Stockopname ----------

// Ambil atau buat SO draft untuk bulan ini.
// Kembalikan Promise<{id, status}> record stockopname.
function ambilAtauBuatSO() {
  var now = new Date();
  var tglAwal = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-01";
  var tglAkhirD = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  var tglAkhir = tglAkhirD.getFullYear() + "-" + String(tglAkhirD.getMonth() + 1).padStart(2, "0") + "-01";

  return LPLPO.daftar("stockopname", {
    filter: 'tanggal >= "' + tglAwal + '" && tanggal < "' + tglAkhir + '"',
    perPage: 1,
    sort: "-created"
  }).then(function (d) {
    if (d.items && d.items.length) return d.items[0];
    // Belum ada → buat baru
    return LPLPO.buat("stockopname", {
      tanggal: tglAwal,
      status: "draft",
      catatan: ""
    });
  });
}

// Ambil semua stockopname_item untuk SO tertentu.
function ambilItemSO(soId) {
  return daftarSemua("stockopname_item", {
    filter: 'stockopname = "' + soId + '"',
    perPage: 200
  });
}

// Simpan/update satu item SO. Kembalikan Promise<record>.
function simpanItemSO(soId, batchId, obatId, stokFisik, itemId) {
  var data = {
    stockopname: soId,
    // Baris virtual "Tanpa batch" (id "tb:...") disimpan dengan relasi batch kosong
    batch: (batchId && String(batchId).indexOf(PREFIKS_TANPA) === 0) ? undefined : batchId,
    obat: obatId,
    stok_fisik: stokFisik
  };
  if (itemId) {
    return LPLPO.ubah("stockopname_item", itemId, { stok_fisik: stokFisik });
  }
  return LPLPO.buat("stockopname_item", data);
}

// Tanda ringan "hitung nanti" per batch di SO tab 1. Disimpan di localStorage perangkat ini
// (tidak membuat record di PocketBase), per SO.
function bacaTandaSO(soId) {
  try { return JSON.parse(localStorage.getItem("lplpo_so_tanda_" + soId) || "{}") || {}; } catch (e) { return {}; }
}
function simpanTandaSO(soId, obj) {
  try { localStorage.setItem("lplpo_so_tanda_" + soId, JSON.stringify(obj)); } catch (e) {}
}

// Tanda "sudah dicek" untuk banner "fisik perlu dicek ulang": { obatId: [idMutasi, ...] } per SO, di perangkat ini
function bacaDicekSO(soId) {
  try { return JSON.parse(localStorage.getItem("lplpo_so_dicek_" + soId) || "{}") || {}; } catch (e) { return {}; }
}
function simpanDicekSO(soId, obj) {
  try { localStorage.setItem("lplpo_so_dicek_" + soId, JSON.stringify(obj)); } catch (e) {}
}

// soAktifId: ID stockopname yang sedang dipakai (dipilih user), atau null
var soAktifId = null;

function renderStockopname() {
  isi.textContent = "";
  isi.appendChild(judul("Stockopname", "Cocokkan stok fisik dengan stok sistem. Isi jumlah fisik per batch, lalu simpan."));

  var area = el("div", { class: "batas-dalam" });
  isi.appendChild(area);

  var hashSub = (location.hash || "").replace(/^#\/stockopname\/?/, "");
  var subBagian = hashSub.split("/");
  var sub = subBagian[0] || "hitung";
  var subObatId = subBagian[1] || "";
  if (sub !== "sesuaikan" && sub !== "item") sub = "hitung";

  // Jika ada soAktifId (user sudah pilih periode), langsung ke tab
  if (soAktifId) {
    renderSOTabs(area, soAktifId, sub, subObatId);
    return;
  }

  // Tampilkan pilih periode SO
  tampilPilihPeriodeSO(area, function (soId) {
    soAktifId = soId;
    renderSOTabs(area, soId, sub, subObatId);
  });
}

function formatBulanSO(tgl) {
  if (!tgl) return "?";
  var d = new Date(tgl);
  if (isNaN(d)) return tgl.slice(0, 7);
  return d.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
}

function tampilPilihPeriodeSO(area, onPilih) {
  area.textContent = "";
  area.appendChild(el("p", { class: "status-koneksi" }, "Memuat daftar stockopname..."));

  LPLPO.daftar("stockopname", { perPage: 50, sort: "-tanggal" }).then(function (d) {
    area.textContent = "";

    var daftarSO = d.items || [];

    var kartuPilih = el("div", { class: "panel" });
    kartuPilih.appendChild(el("h3", { style: "margin:0 0 12px; font-size:15px" }, "Pilih periode stockopname"));

    if (daftarSO.length) {
      var ul = el("ul", { class: "so-periode-list" });
      daftarSO.forEach(function (so) {
        var bulan = formatBulanSO(so.tanggal);
        var statusBadge = el("span", { class: "so-status-badge so-status-" + (so.status || "draft") }, so.status || "draft");
        var tombol = el("button", { type: "button", class: "so-periode-btn" }, "");
        tombol.appendChild(el("span", { class: "so-periode-nama" }, bulan));
        tombol.appendChild(statusBadge);
        tombol.addEventListener("click", function () { onPilih(so.id); });
        ul.appendChild(el("li", {}, [tombol]));
      });
      kartuPilih.appendChild(ul);
    } else {
      kartuPilih.appendChild(el("p", { class: "pudar", style: "margin:0 0 12px" }, "Belum ada stockopname. Buat yang pertama:"));
    }

    kartuPilih.appendChild(el("hr", { style: "margin:12px 0" }));
    kartuPilih.appendChild(el("p", { class: "pudar", style: "margin:0 0 8px; font-size:13px" }, "Atau buat stockopname baru untuk periode tertentu:"));

    var now = new Date();
    var akhirBulan = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    var tglDefault = akhirBulan.getFullYear() + "-" + String(akhirBulan.getMonth() + 1).padStart(2, "0") + "-" + String(akhirBulan.getDate()).padStart(2, "0");
    var tglSOObj = buatInputTanggal(tglDefault, function(){}, { kelas: "so-inp-edit", label: "Tanggal stockopname" });
    var inpTgl = tglSOObj.el;
    var inpCatatan = el("input", { type: "text", class: "so-inp-edit", placeholder: "Catatan (opsional)", "aria-label": "Catatan" });
    var tombolBuat = el("button", { type: "button", class: "btn btn-utama" }, "+ Buat SO baru");
    var pesanBuat = el("p", { class: "pesan", hidden: true });

    tombolBuat.addEventListener("click", function () {
      var tglVal = tglSOObj.getValue();
      if (!tglVal) {
        pesanBuat.textContent = "Pilih tanggal SO (format: dd/mm/yyyy).";
        pesanBuat.className = "pesan galat"; pesanBuat.hidden = false; return;
      }
      tombolBuat.disabled = true; tombolBuat.textContent = "Membuat...";
      LPLPO.buat("stockopname", {
        tanggal: tglVal,
        status: "draft",
        catatan: inpCatatan.value || ""
      }).then(function (so) {
        onPilih(so.id);
      }, function (err) {
        pesanBuat.textContent = (err && (err.pesan || err.message)) || "Gagal membuat SO.";
        pesanBuat.className = "pesan galat"; pesanBuat.hidden = false;
        tombolBuat.disabled = false; tombolBuat.textContent = "+ Buat SO baru";
      });
    });

    kartuPilih.appendChild(el("div", { style: "display:flex; gap:8px; flex-wrap:wrap; align-items:center" }, [inpTgl, inpCatatan, tombolBuat]));
    kartuPilih.appendChild(pesanBuat);
    area.appendChild(kartuPilih);
  }, function (err) {
    tanganiGalat(err, renderStockopname, area);
  });
}

function renderSOTabs(area, soId, sub, subObatId) {
  area.textContent = "";

  // Tombol ganti periode
  var tombolGanti = el("button", { type: "button", class: "btn btn-garis", style: "font-size:12px; margin-bottom:8px" }, "← Ganti periode");
  tombolGanti.addEventListener("click", function () {
    soAktifId = null;
    renderStockopname();
  });
  area.appendChild(tombolGanti);

  var tabNav = el("nav", { class: "tab", "aria-label": "Tahap stockopname" });
  var tabHitung    = el("a", { href: "#/stockopname/hitung" }, "1 · Penghitungan");
  var tabSesuaikan = el("a", { href: "#/stockopname/sesuaikan" }, "2 · Penyesuaian");
  tabNav.appendChild(tabHitung);
  tabNav.appendChild(tabSesuaikan);
  area.appendChild(tabNav);

  var kontenTab = el("div", { class: "batas-dalam" });
  area.appendChild(kontenTab);

  // Muat info SO untuk label status
  kontenTab.appendChild(el("p", { class: "status-koneksi" }, "Memuat..."));
  LPLPO.daftar("stockopname", { filter: 'id = "' + soId + '"', perPage: 1 }).then(function (d) {
    var so = (d.items && d.items[0]) || { id: soId, status: "draft", tanggal: "" };
    kontenTab.textContent = "";

    var lblStatus = el("div", { class: "so-status-label so-periode-judul" }, [
      el("strong", {}, "Periode " + formatBulanSO(so.tanggal)),
      el("span", { class: "so-status-badge so-status-" + (so.status || "draft") }, so.status || "draft")
    ]);
    // Judul periode ditaruh di luar kontenTab, karena tiap tahap mengosongkan kontenTab saat dirender
    area.insertBefore(lblStatus, kontenTab);

    if (sub === "item" && subObatId) {
      tabSesuaikan.setAttribute("aria-current", "page");
      renderDetailItem(kontenTab, soId, subObatId, so.tanggal || "");
    } else if (sub === "hitung") {
      tabHitung.setAttribute("aria-current", "page");
      tahapHitung(kontenTab, soId, lblStatus);
    } else {
      tabSesuaikan.setAttribute("aria-current", "page");
      tahapSesuaikan(kontenTab, soId);
    }
  }, function (err) {
    kontenTab.textContent = "";
    tanganiGalat(err, renderStockopname, kontenTab);
  });
}

// ---------- Stockopname: baris virtual "Tanpa batch" ----------
// Baris ini bukan record batch. Id-nya "tb:<obatId>"; di stockopname_item disimpan dengan
// batch kosong dan obat terisi. Stok sistemnya selalu dihitung dari mutasi tanpa batch s.d. cutoff.
var PREFIKS_TANPA = "tb:";
function idBatchTanpa(obatId) { return PREFIKS_TANPA + obatId; }

// Kunci item SO di itemIndex: id batch, atau "tb:<obatId>" bila batch kosong
function kunciItemSO(si) { return si.batch ? si.batch : idBatchTanpa(si.obat); }

// Cutoff SO = hari terakhir bulan SO, pukul 23:59:59
function cutoffDariTanggal(tgl) {
  if (!tgl) return "9999-12-31 23:59:59";
  var p = String(tgl).slice(0, 10).split("-");
  var akhir = new Date(parseInt(p[0], 10), parseInt(p[1], 10), 0);
  return akhir.getFullYear() + "-" + String(akhir.getMonth() + 1).padStart(2, "0") + "-" +
         String(akhir.getDate()).padStart(2, "0") + " 23:59:59";
}
function ambilCutoffSO(soId) {
  return LPLPO.daftar("stockopname", { filter: 'id = "' + soId + '"', perPage: 1 }).then(function (d) {
    var so = (d.items && d.items[0]) || {};
    return cutoffDariTanggal(so.tanggal);
  });
}

// Bangun baris virtual "Tanpa batch" (array objek mirip batch) untuk SO.
// Dibuat untuk obat aktif yang: punya mutasi tanpa batch s.d. cutoff, atau sudah punya item SO
// tanpa batch. Satu fetch mutasi untuk semua obat.
function bangunBatchTanpa(cutoff, obatList, soItems) {
  return daftarSemua("mutasi", {
    perPage: 500, sort: "tanggal,id",
    filter: 'batch = "" && tanggal <= "' + cutoff + '"'
  }).then(function (dm) {
    var saldo = {}, ada = {};
    dm.items.forEach(function (tx) {
      if (!tx.obat) return;
      ada[tx.obat] = true;
      var j = Number(tx.jumlah) || 0;
      saldo[tx.obat] = (saldo[tx.obat] || 0) + (tx.jenis === "masuk" ? j : -j);
    });
    soItems.forEach(function (si) { if (!si.batch && si.obat) ada[si.obat] = true; });
    var hasil = [];
    obatList.forEach(function (o) {
      if (o.aktif === false) return;
      if (!ada[o.id]) return;
      hasil.push({
        id: idBatchTanpa(o.id), _tanpa: true, obat: o.id,
        nomor_batch: "", expired_date: "", stok_awal: 0,
        _stok_sistem: saldo[o.id] || 0,
        expand: { obat: o }
      });
    });
    return hasil;
  });
}

var soPesanTerakhir = "";
var soRakAktif = {}; // soId → nilai golongan yang sedang difokuskan ("" = semua rak), bertahan selama sesi
var soBukaManual = {}; // "<soId>:<obatId>" → true bila panel obat stok nol dibuka manual (bertahan selama sesi)

function labelRak(k) {
  if (!k) return "Tanpa golongan";
  var t = String(k).replace(/_/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
}
// Teks gabungan untuk pencarian obat: nama_utama + nama_lplpo + alias + kode (huruf kecil)
function teksCariObat(o) {
  return [o.nama_utama, o.nama_lplpo, (o.nama_alias || "").replace(/\|/g, " "), o.kode].join(" ").toLowerCase();
}

function tahapHitung(area, soId, lblStatus) {
  area.textContent = "";
  area.appendChild(el("p", { class: "status-koneksi" }, "Memuat data batch..."));

  var URUT_KAT = ["A","T","B","F","D","C","E","G","H","I","J","K","L","M","V","W","N","O","P","Q","R","S","X","U","Y"];
  function urutObatKode(kode) {
    if (!kode) return [99, "", ""];
    var bagian = kode.split("-");
    var kat = bagian[0] || "";
    var idx = URUT_KAT.indexOf(kat);
    return [idx === -1 ? 98 : idx, kat, kode];
  }

  // Muat batch, item SO, semua obat, dan cutoff SO secara paralel; lalu bangun baris "Tanpa batch"
  Promise.all([
    daftarSemua("batch", { perPage: 500, sort: "nomor_batch", expand: "obat" }),
    ambilItemSO(soId),
    daftarSemua("daftar_obat", { perPage: 500, sort: "kode" }),
    ambilCutoffSO(soId)
  ]).then(function (h) {
    return bangunBatchTanpa(h[3], h[2].items, h[1].items).then(function (tanpa) {
      h.push(tanpa);
      return h;
    });
  }).then(function (hasil) {
    var semuaBatch = hasil[0].items.concat(hasil[4]); // batch nyata + baris virtual "Tanpa batch"
    var soItems    = hasil[1].items;
    // Obat aktif yang dikelola per batch tapi belum punya batch: tetap tampil (dengan tombol + Batch)
    var semuaObat  = hasil[2].items; // nonaktif disembunyikan lewat checkbox

    // Index: batchId (atau "tb:<obatId>") → stockopname_item
    var itemIndex = {};
    soItems.forEach(function (si) { itemIndex[kunciItemSO(si)] = si; });

    // _stok_sistem: pakai stok_cutoff dari SO kalau sudah ada, fallback ke stok_sistem live
    // (baris "Tanpa batch" sudah punya _stok_sistem hasil hitung mutasi s.d. cutoff)
    semuaBatch.forEach(function (b) {
      if (b._tanpa) return;
      var si = itemIndex[b.id];
      if (si && si.stok_cutoff !== null && si.stok_cutoff !== undefined && si.stok_cutoff !== "") {
        b._stok_sistem = Number(si.stok_cutoff);
      } else {
        b._stok_sistem = (b.stok_sistem !== null && b.stok_sistem !== undefined) ? b.stok_sistem : (b.stok_awal || 0);
      }
    });

    // Kelompokkan batch per obat (hanya yang belum ED)
    var obatMap = {}; // obatId → { obat, batch[] }
    semuaBatch.forEach(function (b) {
      if (edLewat(b.expired_date)) return;
      var obat = (b.expand && (b.expand.obat || b.expand.daftar_obat)) || {};
      var obatId = b.obat || obat.id;
      if (!obatId) return;
      if (!obatMap[obatId]) obatMap[obatId] = { obat: obat, batch: [] };
      obatMap[obatId].batch.push(b);
    });

    // Tambahkan obat yang ada di daftar_obat tapi belum punya batch aktif
    semuaObat.forEach(function (o) {
      if (!obatMap[o.id]) obatMap[o.id] = { obat: o, batch: [] };
    });

    // Urutkan obat berdasarkan kode LPLPO
    var daftarObatUrut = Object.keys(obatMap).map(function (id) {
      return obatMap[id];
    }).sort(function (a, b) {
      var ua = urutObatKode(a.obat.kode), ub = urutObatKode(b.obat.kode);
      if (ua[0] !== ub[0]) return ua[0] - ub[0];
      if (ua[2] < ub[2]) return -1;
      if (ua[2] > ub[2]) return 1;
      return 0;
    });

    area.textContent = "";

    if (!daftarObatUrut.length) {
      area.appendChild(el("section", { class: "panel" }, [
        el("p", { style: "margin:0" }, "Belum ada data obat.")
      ]));
      return;
    }

    var tersembunyi = semuaBatch.filter(function (b) { return edLewat(b.expired_date); }).length;
    if (tersembunyi > 0) {
      area.appendChild(el("p", { class: "status-koneksi" },
        tersembunyi + " batch ED lewat tidak ditampilkan; dianggap fisik 0 di tab Penyesuaian."));
    }

    // Map global: batchId → {inp, state} untuk navigasi Enter
    var inputMap = {};
    var totalBatch = 0;
    var panelList = []; // { panel, baris:[{tr,status}] } untuk filter

    // Bilah filter: Semua / Belum dihitung / Ditandai
    var tandaSO = bacaTandaSO(soId);
    var filterAktif = "semua";
    var kataCari = "";
    var tampilNonaktif = false;
    var infoIsi = el("p", { class: "status-koneksi" }, "");

    // Bilah cari + checkbox "tampilkan nonaktif"
    var inpCari = el("input", { type: "search", class: "stok-cari", placeholder: "Cari nama, kode, atau alias obat…", "aria-label": "Cari obat" });
    inpCari.addEventListener("input", function () { kataCari = inpCari.value.trim().toLowerCase(); terapkanFilter(); perbaruiInfo(); });
    var cbNonaktif = el("input", { type: "checkbox", id: "so-cb-nonaktif" });
    cbNonaktif.addEventListener("change", function () { tampilNonaktif = cbNonaktif.checked; terapkanFilter(); perbaruiInfo(); });
    area.appendChild(el("div", { class: "so-bar-cari" }, [
      inpCari,
      el("label", { class: "so-cb-nonaktif", for: "so-cb-nonaktif" }, [cbNonaktif, document.createTextNode(" Tampilkan nonaktif")])
    ]));
    var tombolFilter = {};
    var barFilter = el("div", { class: "ks-filter-bar" });
    [["semua", "Semua"], ["belum", "Belum dihitung"], ["tanda", "Ditandai"]].forEach(function (f) {
      var t = el("button", { type: "button", class: "ks-filter-btn" + (f[0] === "semua" ? " ks-filter-aktif" : "") }, f[1]);
      t.addEventListener("click", function () {
        filterAktif = f[0];
        Object.keys(tombolFilter).forEach(function (k) {
          tombolFilter[k].className = "ks-filter-btn" + (k === filterAktif ? " ks-filter-aktif" : "");
        });
        terapkanFilter();
      });
      tombolFilter[f[0]] = t;
      barFilter.appendChild(t);
    });
    area.appendChild(barFilter);

    // Bilah "Rak": fokus ke satu golongan/rak saja (hanya tampilan). Isinya diambil dari data golongan obat.
    var rakAktif = soRakAktif[soId] === undefined ? "*" : soRakAktif[soId]; // "*" = semua rak, "" = obat tanpa golongan
    var rakNama = {};
    daftarObatUrut.forEach(function (g) { rakNama[g.obat.golongan || ""] = true; });
    var rakDaftar = Object.keys(rakNama).filter(function (k) { return k !== ""; }).sort(function (a, b) {
      return labelRak(a).localeCompare(labelRak(b));
    });
    if (rakNama[""]) rakDaftar.push("");
    if (rakAktif !== "*" && rakDaftar.indexOf(rakAktif) === -1) rakAktif = "*";
    var tombolRak = {};
    if (rakDaftar.length > 1) {
      var barRak = el("div", { class: "ks-filter-bar so-bar-rak" });
      barRak.appendChild(el("span", { class: "pudar so-rak-label" }, "Rak:"));
      [["*", "Semua rak"]].concat(rakDaftar.map(function (k) { return [k, labelRak(k)]; })).forEach(function (f) {
        var t = el("button", { type: "button", class: "ks-filter-btn" + (f[0] === rakAktif ? " ks-filter-aktif" : "") }, f[1]);
        t.addEventListener("click", function () {
          rakAktif = f[0]; soRakAktif[soId] = rakAktif;
          Object.keys(tombolRak).forEach(function (k) {
            tombolRak[k].className = "ks-filter-btn" + (k === "#" + rakAktif ? " ks-filter-aktif" : "");
          });
          perbaruiInfo(); terapkanFilter();
          window.scrollTo(0, 0);
        });
        tombolRak["#" + f[0]] = t;
        barRak.appendChild(t);
      });
      area.appendChild(barRak);
    }

    function perbaruiInfo() {
      var ids = Object.keys(inputMap).filter(function (k) {
        return (tampilNonaktif || inputMap[k].aktif) && !inputMap[k].ref.ciut && (rakAktif === "*" || inputMap[k].rak === rakAktif); // panel diciutkan tidak dihitung
      }), diisi = 0, tanda = 0;
      ids.forEach(function (k) {
        if (inputMap[k].inp.value !== "") diisi++;
      });
      tanda = panelList.filter(function (p) { return p.ref.tanda && (tampilNonaktif || p.aktif) && (rakAktif === "*" || p.rak === rakAktif); }).length;
      var belum = ids.length - diisi;
      var jmlCiut = panelList.filter(function (p) { return p.ref.ciut && (tampilNonaktif || p.aktif) && (rakAktif === "*" || p.rak === rakAktif); }).length;
      infoIsi.textContent = diisi + " dari " + ids.length + " batch sudah diisi · " + belum + " belum dihitung · " + tanda + " obat ditandai" +
        (jmlCiut ? " · " + jmlCiut + " obat stok nol diciutkan." : ".");
      tombolFilter.belum.textContent = "Belum dihitung (" + belum + ")";
      tombolFilter.tanda.textContent = "Ditandai (" + tanda + " obat)";
      // Progres per rak: batch terisi / total (obat aktif, tidak diciutkan)
      var per = {};
      Object.keys(inputMap).forEach(function (k) {
        var m = inputMap[k];
        if (!(tampilNonaktif || m.aktif) || m.ref.ciut) return;
        var r = per[m.rak] || (per[m.rak] = { d: 0, t: 0 });
        r.t++; if (m.inp.value !== "") r.d++;
      });
      Object.keys(tombolRak).forEach(function (k) {
        var kode = k.slice(1);
        if (kode === "*") { tombolRak[k].textContent = "Semua rak"; return; }
        var r = per[kode] || { d: 0, t: 0 };
        tombolRak[k].textContent = labelRak(kode) + " (" + r.d + "/" + r.t + ")";
      });
    }
    function terapkanFilter() {
      panelList.forEach(function (p) {
        var tampil = 0;
        p.baris.forEach(function (r) {
          var ok = r.cocok(filterAktif);
          r.tr.hidden = !ok;
          if (ok) tampil++;
        });
        var cocokAktif = tampilNonaktif || p.aktif;
        var cocokCari = !kataCari || p.teks.indexOf(kataCari) !== -1;
        // Hasil pencarian otomatis dibuka walau stok nol
        if (kataCari && cocokCari && cocokAktif && p.ref.ciut) p.atur(false);
        var sembunyiFilter = filterAktif === "tanda" ? !p.ref.tanda
          : (filterAktif !== "semua" && (tampil === 0 || p.ref.ciut));
        var cocokRak = rakAktif === "*" || p.rak === rakAktif;
        p.panel.hidden = !cocokAktif || !cocokCari || sembunyiFilter || !cocokRak;
      });
    }

    daftarObatUrut.forEach(function (grup) {
      var obat = grup.obat;
      var barisPanel = [];
      var batchList = grup.batch.sort(function (a, b) {
        if (!!a._tanpa !== !!b._tanpa) return a._tanpa ? 1 : -1; // "Tanpa batch" selalu paling bawah
        return (a.nomor_batch || "").localeCompare(b.nomor_batch || "");
      });
      var adaBarisTanpa = batchList.some(function (b) { return b._tanpa; });

      // Obat yang bisa diciutkan: semua batch stok sistem 0 (atau tanpa batch), belum ada yang diisi / ditandai
      var bisaCiut = !tandaSO[obat.id] && !batchList.some(function (b) { return itemIndex[b.id]; }) &&
        batchList.every(function (b) { return (Number(b._stok_sistem) || 0) === 0; });
      var kunciBuka = soId + ":" + obat.id;
      var ref = { ciut: bisaCiut && !soBukaManual[kunciBuka], tanda: !!tandaSO[obat.id] };

      // Panel per obat
      var panel = el("div", { class: "so-grup-obat panel" });

      // Header: nama obat + tombol tambah batch
      var tombolTambah = el("button", {
        type: "button", class: "so-btn-tambah-batch btn btn-garis",
        title: "Tambah batch untuk " + (obat.nama_utama || "")
      }, "+ Batch");
      tombolTambah.addEventListener("click", function () {
        bukaTambahBatch(area, soId, obat, function () { tahapHitung(area, soId, lblStatus); });
      });

      var aksiHeader = [tombolTambah];
      if (!adaBarisTanpa) {
        // Obat ini belum punya baris "Tanpa batch": tawarkan untuk menghitung stok fisik tanpa batch
        var tombolTanpa = el("button", {
          type: "button", class: "so-btn-tambah-batch btn btn-garis",
          title: "Hitung stok fisik tanpa batch untuk " + (obat.nama_utama || "")
        }, "+ Tanpa batch");
        tombolTanpa.addEventListener("click", function () {
          var v = window.prompt("Jumlah fisik TANPA batch untuk " + (obat.nama_utama || "obat ini") + ":");
          if (v === null || v === "" || isNaN(Number(v))) return;
          tombolTanpa.disabled = true;
          simpanItemSO(soId, idBatchTanpa(obat.id), obat.id, Number(v), null).then(function () {
            tahapHitung(area, soId, lblStatus);
          }, function () { tombolTanpa.disabled = false; });
        });
        aksiHeader.unshift(tombolTanpa);
      }

      var tombolBuka = el("button", { type: "button", class: "so-btn-buka", "aria-label": "Buka / ciutkan " + (obat.nama_utama || "") }, "▸");
      tombolBuka.hidden = !bisaCiut;
      var ringkasCiut = el("span", { class: "pudar so-ciut-ringkas" },
        batchList.length ? "stok 0 · " + batchList.length + " batch" : "tidak ada batch aktif");
      var spanNama = el("span", { class: "so-grup-nama" }, (obat.kode ? obat.kode + " · " : "") + (obat.nama_utama || obat.id) + (obat.aktif === false ? " (nonaktif)" : ""));
      var spanAksi = el("span", { class: "so-grup-aksi" }, aksiHeader);
      // Tanda "hitung nanti" per obat (ikon kecil, tersimpan di localStorage perangkat ini)
      var tombolTandaObat = el("button", { type: "button", class: "so-btn-tanda", "aria-label": "Tandai obat: hitung nanti", title: "Tandai: hitung nanti" }, "⚑");
      var kepalaGrup = el("div", { class: "so-grup-header" }, [
        el("span", { class: "so-grup-kiri" }, [tombolBuka, spanNama, ringkasCiut, tombolTandaObat]),
        spanAksi
      ]);
      panel.appendChild(kepalaGrup);
      var isiGrup = el("div", { class: "so-grup-isi" });
      panel.appendChild(isiGrup);

      function aturCiut(ciut) {
        ref.ciut = ciut;
        if (ciut) delete soBukaManual[kunciBuka]; else if (bisaCiut) soBukaManual[kunciBuka] = true;
        panel.className = "so-grup-obat panel" + (ref.ciut ? " so-ciut" : "") + (ref.tanda ? " so-ditandai-obat" : "");
        tombolTandaObat.className = "so-btn-tanda" + (ref.tanda ? " aktif" : "");
        tombolTandaObat.setAttribute("aria-pressed", ref.tanda ? "true" : "false");
        isiGrup.hidden = ref.ciut;
        spanAksi.hidden = ref.ciut;
        ringkasCiut.hidden = !ref.ciut;
        tombolBuka.textContent = ref.ciut ? "▸" : "▾";
        tombolBuka.setAttribute("aria-expanded", ref.ciut ? "false" : "true");
      }
      aturCiut(ref.ciut);
      tombolTandaObat.addEventListener("click", function () {
        ref.tanda = !ref.tanda;
        if (ref.tanda) tandaSO[obat.id] = 1; else delete tandaSO[obat.id];
        simpanTandaSO(soId, tandaSO);
        aturCiut(ref.tanda ? false : ref.ciut); // obat yang ditandai selalu terbuka
        perbaruiInfo(); terapkanFilter();
      });
      if (bisaCiut) {
        var gantiCiut = function () { aturCiut(!ref.ciut); perbaruiInfo(); terapkanFilter(); };
        tombolBuka.addEventListener("click", gantiCiut);
        spanNama.addEventListener("click", gantiCiut);
        spanNama.style.cursor = "pointer";
      }

      if (!batchList.length) {
        // Obat tanpa batch — tampilkan baris kosong sebagai petunjuk
        isiGrup.appendChild(el("p", { class: "so-no-batch pudar" }, "Belum ada batch. Gunakan + Batch untuk menambah."));
        panelList.push({ panel: panel, baris: [], aktif: obat.aktif !== false, teks: teksCariObat(obat), ref: ref, atur: aturCiut, rak: obat.golongan || "" });
        area.appendChild(panel);
        return;
      }

      // Tabel batch dalam panel
      var kepala = el("thead", {}, [el("tr", {}, [
        el("th", {}, "No. batch"),
        el("th", {}, "ED"),
        el("th", { class: "n" }, "Stok\nsistem"),
        el("th", { class: "n so-th-fisik" }, "Jumlah\nfisik")
      ])]);

      var badan = el("tbody");

      batchList.forEach(function (b) {
        var siItem = itemIndex[b.id];
        var nilaiSimpan = siItem ? siItem.stok_fisik : "";

        var indikator = el("span", {
          class: "so-ind" + (siItem ? " so-ind-ok" : ""),
          title: siItem ? "tersimpan" : "belum disimpan",
          "aria-hidden": "true"
        }, "");

        var inp = el("input", {
          type: "number", min: "0", step: "1",
          class: "inp-fisik", "data-id": b.id,
          value: nilaiSimpan !== "" && nilaiSimpan !== null && nilaiSimpan !== undefined ? String(nilaiSimpan) : "",
          inputmode: "numeric",
          "aria-label": "Jumlah fisik batch " + (b.nomor_batch || "tanpa nomor")
        });

        var state = { itemId: siItem ? siItem.id : null, saving: false };
        inputMap[b.id] = { inp: inp, state: state, aktif: obat.aktif !== false, ref: ref, rak: obat.golongan || "" };
        totalBatch++;

        var tr = null;

        function simpan() {
          var v = inp.value;
          if (v === "" || isNaN(Number(v))) return;
          if (state.saving) return;
          state.saving = true;
          indikator.className = "so-ind so-ind-loading";
          indikator.title = "menyimpan...";
          simpanItemSO(soId, b.id, obat.id, Number(v), state.itemId).then(function (rec) {
            state.itemId = rec.id;
            state.saving = false;
            indikator.className = "so-ind so-ind-ok";
            indikator.title = "tersimpan";
            perbaruiInfo();
          }, function () {
            state.saving = false;
            indikator.className = "so-ind so-ind-err";
            indikator.title = "gagal simpan";
          });
        }

        inp.addEventListener("keydown", function (e) {
          if (e.key === "Enter") {
            e.preventDefault();
            var kunci = Object.keys(inputMap);
            var posisi = kunci.indexOf(b.id);
            // lompat ke isian berikutnya yang terlihat (lewati panel tersembunyi oleh filter/rak/ciut)
            for (var j = posisi + 1; j < kunci.length; j++) {
              var calon = inputMap[kunci[j]].inp;
              if (calon.offsetParent !== null) { calon.focus(); calon.select(); break; }
            }
            simpan();
          }
        });
        inp.addEventListener("blur", simpan);

        // Edit no. batch & ED inline
        var spanBatchTeks = el("span", {}, b.nomor_batch || "—");
        var spanEDTeks    = el("span", {}, formatED(b.expired_date));
        var tombolEBatch  = el("button", { type: "button", class: "so-btn-edit-inline", title: "Edit", "aria-label": "Edit batch" }, "✏");
        var inpBatchEdit  = el("input", { type: "text", class: "so-inp-tabel so-inp-batch-edit", value: b.nomor_batch || "", placeholder: "No. batch", hidden: true, style: "text-transform:uppercase" });
        var edValEdit     = b.expired_date ? b.expired_date.slice(0, 7) : "";
        var inpEDEdit     = el("input", { type: "month", class: "so-inp-tabel", value: edValEdit, hidden: true });
        var tombolSimpEB  = el("button", { type: "button", class: "btn btn-garis so-btn-simpan-ed", hidden: true }, "✓");
        var tombolBatalEB = el("button", { type: "button", class: "so-btn-edit-inline", hidden: true, title: "Batal" }, "✕");
        var indEB         = el("span", { class: "so-ind", "aria-hidden": "true" }, "");

        inpBatchEdit.addEventListener("input", function () { inpBatchEdit.value = inpBatchEdit.value.toUpperCase(); });

        function bukaEditB() {
          spanBatchTeks.hidden = true; tombolEBatch.hidden = true;
          inpBatchEdit.hidden = false; inpEDEdit.hidden = false;
          tombolSimpEB.hidden = false; tombolBatalEB.hidden = false;
          inpBatchEdit.focus();
        }
        function tutupEditB() {
          spanBatchTeks.hidden = false; tombolEBatch.hidden = false;
          inpBatchEdit.hidden = true; inpEDEdit.hidden = true;
          tombolSimpEB.hidden = true; tombolBatalEB.hidden = true;
        }
        tombolEBatch.addEventListener("click", bukaEditB);
        tombolBatalEB.addEventListener("click", tutupEditB);
        tombolSimpEB.addEventListener("click", function () {
          var noBaru = inpBatchEdit.value.trim().toUpperCase();
          var edBaru = edDariBulan(inpEDEdit.value, b.expired_date);
          indEB.className = "so-ind so-ind-loading";
          LPLPO.ubah("batch", b.id, { nomor_batch: noBaru, expired_date: edBaru }).then(function () {
            b.nomor_batch = noBaru; b.expired_date = edBaru;
            spanBatchTeks.textContent = noBaru || "—";
            spanEDTeks.textContent = formatED(edBaru);
            indEB.className = "so-ind so-ind-ok";
            tutupEditB();
          }, function () { indEB.className = "so-ind so-ind-err"; });
        });

        var edBulanIni = false;
        if (b.expired_date) {
          var d2 = new Date(b.expired_date);
          var skrg = new Date();
          edBulanIni = d2.getFullYear() === skrg.getFullYear() && d2.getMonth() === skrg.getMonth();
        }

        // Baris "Tanpa batch": bukan record batch, jadi tidak ada edit nomor/ED
        var selBatch = b._tanpa
          ? el("td", { "data-label": "No. batch" }, [el("em", { class: "pudar" }, "Tanpa batch")])
          : el("td", { "data-label": "No. batch" }, [spanBatchTeks, tombolEBatch, inpBatchEdit, indEB]);
        var selED = b._tanpa
          ? el("td", { "data-label": "ED" }, [el("span", { class: "pudar" }, "—")])
          : el("td", { "data-label": "ED" }, [spanEDTeks, inpEDEdit, tombolSimpEB, tombolBatalEB]);

        tr = el("tr", { class: edBulanIni ? "terpilih" : "" }, [
          selBatch,
          selED,
          el("td", { class: "n", "data-label": "Stok sistem" },
            b._stok_sistem !== undefined ? String(b._stok_sistem) : "-"),
          el("td", { class: "n so-td-fisik", "data-label": "Jumlah fisik" }, [inp, indikator])
        ]);
        barisPanel.push({ tr: tr, cocok: function (f) {
          return f === "semua" || (f === "belum" && inp.value === "") || (f === "tanda" && ref.tanda);
        } });
        badan.appendChild(tr);
      });

      isiGrup.appendChild(el("div", { class: "tabel-gulir" }, [
        el("table", { class: "so-tabel-batch" }, [kepala, badan])
      ]));
      panelList.push({ panel: panel, baris: barisPanel, aktif: obat.aktif !== false, teks: teksCariObat(obat), ref: ref, atur: aturCiut, rak: obat.golongan || "" });
      area.appendChild(panel);
    });

    terapkanFilter();
    perbaruiInfo();
    area.appendChild(infoIsi);

    var tombolLanjut = el("button", { type: "button", class: "btn btn-utama" }, "Lihat selisih →");
    tombolLanjut.addEventListener("click", function () { location.hash = "#/stockopname/sesuaikan"; });
    area.appendChild(el("div", { class: "bilah-simpan" }, [tombolLanjut]));

  }, function (err) {
    tanganiGalat(err, function () { tahapHitung(area, soId, lblStatus); }, area);
  });
}

// obatPreset: object {id, nama_utama} opsional — kalau diisi, field obat langsung terpilih & readonly
function bukaTambahBatch(areaSO, soId, obatPreset, onSelesai) {
  // Backward compat: bukaTambahBatch(area, soId, callback)
  if (typeof obatPreset === "function") { onSelesai = obatPreset; obatPreset = null; }

  var overlay = el("div", { class: "modal-overlay" });
  var kotak = el("div", { class: "modal-kotak panel modal-kotak-scroll" });
  overlay.appendChild(kotak);
  document.body.appendChild(overlay);

  function tutup() { document.body.removeChild(overlay); }
  tutupBilaKlikLuar(overlay, tutup);

  var judulModal = obatPreset
    ? "Tambah Batch · " + (obatPreset.nama_utama || obatPreset.id)
    : "Tambah Batch Baru";
  kotak.appendChild(el("h3", { style: "margin-top:0" }, judulModal));

  // Kalau obat sudah diketahui, tidak perlu load daftar obat
  if (obatPreset && obatPreset.id) {
    _isiFormTambahBatch(kotak, soId, obatPreset, tutup, onSelesai);
    return;
  }

  kotak.appendChild(el("p", { class: "status-koneksi" }, "Memuat daftar obat..."));

  fetchSemua("daftar_obat", { sort: "kode", filter: "aktif=true", expand: "kategori" })
    .then(function (l) { return { items: l }; })
    .then(function (dObat) {
      kotak.textContent = "";
      kotak.appendChild(el("h3", { style: "margin-top:0" }, judulModal));

      var obatList = dObat.items;
      var state = { obatId: "", obatNama: "" };

      var cariObat = buatCariObat(obatList, function (o) {
        state.obatId = o.id;
        state.obatNama = o.nama_utama;
        inpNamaObat.value = o.nama_utama;
        inpNamaObat.dataset.id = o.id;
      });
      var inpNamaObat = cariObat.querySelector("input");
      inpNamaObat.placeholder = "Ketik nama obat...";

      var inpBatch = el("input", { type: "text", class: "inp-teks", placeholder: "Nomor batch (kosongkan jika tidak ada)", style: "text-transform:uppercase" });
      inpBatch.addEventListener("input", function () { inpBatch.value = inpBatch.value.toUpperCase(); });
      var inpED = el("input", { type: "month", class: "inp-teks" });
      var inpJumlah = el("input", { type: "number", class: "inp-teks", min: "0", step: "1", placeholder: "Jumlah fisik saat ini" });

      var pesanForm = el("p", { class: "pesan", hidden: true });
      var tombolSimpanBatch = el("button", { type: "button", class: "btn btn-utama" }, "Simpan batch");
      var tombolBatal = el("button", { type: "button", class: "btn btn-garis" }, "Batal");
      tombolBatal.addEventListener("click", tutup);

      tombolSimpanBatch.addEventListener("click", function () {
        var obatId = inpNamaObat.dataset && inpNamaObat.dataset.id;
        var jumlah = inpJumlah.value;
        if (!obatId) { pesanForm.textContent = "Pilih obat terlebih dahulu."; pesanForm.className = "pesan galat"; pesanForm.hidden = false; return; }
        if (jumlah === "" || isNaN(Number(jumlah))) { pesanForm.textContent = "Isi jumlah fisik."; pesanForm.className = "pesan galat"; pesanForm.hidden = false; return; }

        tombolSimpanBatch.disabled = true;
        tombolSimpanBatch.textContent = "Menyimpan...";

        var edVal = edAkhirBulan(inpED.value);

        LPLPO.buat("batch", {
          obat: obatId,
          nomor_batch: inpBatch.value.trim(),
          expired_date: edVal,
          stok_awal: 0,
          aktif: true
        }).then(function (rec) {
          // Langsung buat item SO untuk batch baru ini
          return simpanItemSO(soId, rec.id, obatId, Number(jumlah), null).then(function () {
            tutup();
            onSelesai();
          });
        }, function (err) {
          tombolSimpanBatch.disabled = false;
          tombolSimpanBatch.textContent = "Simpan batch";
          pesanForm.textContent = "Gagal menyimpan: " + (err && err.message ? err.message : String(err));
          pesanForm.className = "pesan galat";
          pesanForm.hidden = false;
        });
      });

      var isiModal = el("div", { class: "modal-isi" }, [
        el("div", { class: "field" }, [el("label", { class: "field-label" }, "Nama obat"), cariObat]),
        el("div", { class: "field" }, [el("label", { class: "field-label" }, "Nomor batch"), inpBatch]),
        el("div", { class: "field" }, [el("label", { class: "field-label" }, "Expired date"), inpED]),
        el("div", { class: "field" }, [el("label", { class: "field-label" }, "Jumlah fisik"), inpJumlah]),
        pesanForm
      ]);
      var tombolModal = el("div", { class: "modal-tombol" }, [tombolBatal, tombolSimpanBatch]);
      kotak.appendChild(isiModal);
      kotak.appendChild(tombolModal);
    }, function () {
      kotak.textContent = "";
      kotak.appendChild(el("p", {}, "Gagal memuat daftar obat."));
    });
}

// Helper: isi form tambah batch dengan obat sudah diketahui (dari tombol di panel obat)
function _isiFormTambahBatch(kotak, soId, obat, tutup, onSelesai) {
  var inpBatch = el("input", { type: "text", class: "inp-teks", placeholder: "Nomor batch (kosongkan jika tidak ada)", style: "text-transform:uppercase" });
  inpBatch.addEventListener("input", function () { inpBatch.value = inpBatch.value.toUpperCase(); });
  var inpED = el("input", { type: "month", class: "inp-teks" });
  var inpJumlah = el("input", { type: "number", class: "inp-teks", min: "0", step: "1", placeholder: "Jumlah fisik saat ini" });

  var pesanForm = el("p", { class: "pesan", hidden: true });
  var tombolSimpan = el("button", { type: "button", class: "btn btn-utama" }, "Simpan batch");
  var tombolBatal  = el("button", { type: "button", class: "btn btn-garis" }, "Batal");
  tombolBatal.addEventListener("click", tutup);

  tombolSimpan.addEventListener("click", function () {
    var jumlah = inpJumlah.value;
    if (jumlah === "" || isNaN(Number(jumlah))) {
      pesanForm.textContent = "Isi jumlah fisik.";
      pesanForm.className = "pesan galat"; pesanForm.hidden = false; return;
    }
    tombolSimpan.disabled = true; tombolSimpan.textContent = "Menyimpan...";
    var edVal = edAkhirBulan(inpED.value);
    LPLPO.buat("batch", {
      obat: obat.id,
      nomor_batch: inpBatch.value.trim(),
      expired_date: edVal,
      stok_awal: 0,
      aktif: true
    }).then(function (rec) {
      return simpanItemSO(soId, rec.id, obat.id, Number(jumlah), null).then(function () {
        tutup(); onSelesai();
      });
    }, function (err) {
      tombolSimpan.disabled = false; tombolSimpan.textContent = "Simpan batch";
      pesanForm.textContent = "Gagal: " + (err && err.message ? err.message : String(err));
      pesanForm.className = "pesan galat"; pesanForm.hidden = false;
    });
  });

  var isiModal = el("div", { class: "modal-isi" }, [
    el("div", { class: "field" }, [el("label", { class: "field-label" }, "Nomor batch"), inpBatch]),
    el("div", { class: "field" }, [el("label", { class: "field-label" }, "Expired date"), inpED]),
    el("div", { class: "field" }, [el("label", { class: "field-label" }, "Jumlah fisik"), inpJumlah]),
    pesanForm
  ]);
  kotak.appendChild(isiModal);
  kotak.appendChild(el("div", { class: "modal-tombol" }, [tombolBatal, tombolSimpan]));
  inpBatch.focus();
}

// Recalc semua stok_cutoff untuk semua batch dalam satu SO
// Fetch mutasi semua obat ter-cutoff, hitung, simpan ke stockopname_item.stok_cutoff
function jalankanRecalcSOSemua(soId, semuaBatch, soItems, itemIndex, progEl, selesai) {
  function prog(t) { progEl.textContent = t; }

  // Ambil soTanggal dari PocketBase dulu
  prog("Memuat periode SO...");
  LPLPO.daftar("stockopname", { filter: 'id = "' + soId + '"', perPage: 1 }).then(function (d) {
    var so = (d.items && d.items[0]) || {};
    var soTanggal = so.tanggal || "";

    // Hitung cutoff (akhir bulan SO)
    var cutoff = (function (tgl) {
      if (!tgl) return new Date().toISOString().slice(0, 10);
      var parts = tgl.slice(0, 10).split("-");
      var y = parseInt(parts[0], 10), m = parseInt(parts[1], 10) - 1;
      var akhir = new Date(y, m + 1, 0);
      return akhir.getFullYear() + "-" + String(akhir.getMonth() + 1).padStart(2, "0") + "-" + String(akhir.getDate()).padStart(2, "0") + " 23:59:59";
    })(soTanggal);

    // Kelompokkan batch per obat
    var obatBatch = {}; // obatId → [batch]
    semuaBatch.forEach(function (bt) {
      if (bt._tanpa) return; // "Tanpa batch" dihitung langsung dari mutasi, tidak perlu disimpan
      var obatId = bt.obat || bt.daftar_obat;
      if (!obatId) return;
      if (!obatBatch[obatId]) obatBatch[obatId] = [];
      obatBatch[obatId].push(bt);
    });

    var obatIds = Object.keys(obatBatch);
    var total = obatIds.length;
    var selesaiN = 0;
    prog("0 / " + total + " obat...");

    // Proses satu obat: fetch mutasi ter-cutoff, hitung, simpan stok_cutoff
    function prosesObat(obatId) {
      var batchList = obatBatch[obatId];
      return hitungStokObat(obatId, cutoff, batchList).then(function (hit) {
        var sisaBatch = hit.stokBatch; // rumus bersama

        // Simpan stok_cutoff hanya ke item SO yang sudah ada (batch yang sudah dihitung fisiknya).
        // Tidak membuat item baru: PocketBase v0.22 menyimpan angka kosong sebagai 0, sehingga
        // item buatan recalc akan terbaca sebagai "fisik = 0" padahal belum dihitung.
        var patches = [];
        batchList.forEach(function (bt) {
          var cutoffVal = sisaBatch[bt.id] !== undefined ? sisaBatch[bt.id] : 0;
          var si = itemIndex[bt.id];
          if (si) {
            patches.push(LPLPO.ubah("stockopname_item", si.id, { stok_cutoff: cutoffVal }).then(function () {
              si.stok_cutoff = cutoffVal;
              bt._stok_sistem = cutoffVal;
            }));
          }
        });
        return Promise.all(patches);
      }).then(function () {
        selesaiN++;
        prog(selesaiN + " / " + total + " obat...");
      });
    }

    return antrianSeri(obatIds.map(function (id) { return function () { return prosesObat(id); }; }));
  }).then(function () {
    progEl.textContent = "Selesai.";
    setTimeout(function () { progEl.textContent = ""; }, 3000);
    selesai();
  }, function (err) {
    progEl.textContent = "Error: " + (err.pesan || err.message || "Gagal recalc.");
    selesai();
  });
}

// Cek obat yang stok_cutoff-nya sudah usang: ada mutasi bertanggal <= cutoff yang dicatat/diubah
// setelah item SO obat itu terakhir diperbarui. Kandidat dari satu query, lalu dihitung ulang
// per obat dan dibandingkan dengan stok_cutoff tersimpan (hanya yang benar-benar beda yang dilaporkan).
// Catatan: mutasi yang dihapus tidak terdeteksi (recordnya sudah hilang).
function cekPerluSinkronSO(cutoff, semuaBatch, soItems) {
  var minUpd = {}, gmin = "";
  soItems.forEach(function (si) {
    if (!si.batch || !si.updated) return;
    if (!minUpd[si.obat] || si.updated < minUpd[si.obat]) minUpd[si.obat] = si.updated;
    if (!gmin || si.updated < gmin) gmin = si.updated;
  });
  if (!gmin) return Promise.resolve([]);

  return daftarSemua("mutasi", {
    perPage: 500, fields: "id,obat,updated",
    filter: 'tanggal <= "' + cutoff + '" && updated > "' + gmin + '"'
  }).then(function (dm) {
    var kandidat = {};
    dm.items.forEach(function (tx) {
      if (minUpd[tx.obat] && tx.updated > minUpd[tx.obat]) kandidat[tx.obat] = true;
    });
    var hasil = [];
    var ids = Object.keys(kandidat);
    return antrianSeri(ids.map(function (obatId) {
      return function () {
        var batchObat = semuaBatch.filter(function (bt) { return !bt._tanpa && (bt.obat || bt.daftar_obat) === obatId; });
        return hitungStokObat(obatId, cutoff, batchObat).then(function (hit) {
          var sisa = hit.stokBatch; // rumus bersama
          var perubahan = [];
          soItems.forEach(function (si) {
            if (!si.batch || si.obat !== obatId) return;
            var baru = sisa[si.batch] !== undefined ? sisa[si.batch] : 0;
            var lama = Number(si.stok_cutoff) || 0;
            if (baru !== lama) {
              var bt = batchObat.filter(function (x) { return x.id === si.batch; })[0];
              perubahan.push({ si: si, lama: lama, baru: baru, label: bt ? labelBatch(bt) : "batch" });
            }
          });
          if (perubahan.length) hasil.push({ obatId: obatId, perubahan: perubahan });
        });
      };
    })).then(function () { return hasil; });
  });
}

// Cek obat yang stok fisiknya sudah dihitung, tetapi setelah hari hitung (tanggal created item SO
// paling awal obat itu) masih ada mutasi bertanggal <= cutoff. Fisiknya belum memuat mutasi itu.
// Mutasi yang dihapus tidak terdeteksi.
function cekFisikPerluDicek(cutoff, soItems) {
  var hariHitung = {}, gmin = "";
  soItems.forEach(function (si) {
    if (!si.created) return;
    var h = si.created.slice(0, 10);
    if (!hariHitung[si.obat] || h < hariHitung[si.obat]) hariHitung[si.obat] = h;
    if (!gmin || h < gmin) gmin = h;
  });
  if (!gmin) return Promise.resolve([]);
  return daftarSemua("mutasi", {
    perPage: 500, sort: "tanggal,id", expand: "unit",
    filter: 'tanggal > "' + gmin + ' 23:59:59" && tanggal <= "' + cutoff + '"'
  }).then(function (dm) {
    var perObat = {};
    dm.items.forEach(function (tx) {
      var h = hariHitung[tx.obat];
      if (!h || (tx.tanggal || "").slice(0, 10) <= h) return;
      if (!perObat[tx.obat]) perObat[tx.obat] = [];
      perObat[tx.obat].push(tx);
    });
    return Object.keys(perObat).map(function (id) {
      return { obatId: id, hariHitung: hariHitung[id], mutasi: perObat[id] };
    });
  });
}

// Batch yang ikut dibandingkan di tab 2 tapi tidak punya stok_cutoff tersimpan (mis. batch sudah ED,
// fisik dianggap 0 tanpa item SO): hitung stok sistem dari mutasi s.d. cutoff, simpan di b._sistemHit.
// Menghindari pemakaian batch.stok_sistem live yang bisa usang.
function hitungSistemTanpaItem(semuaBatch, soItems, cutoff) {
  var ada = {};
  soItems.forEach(function (si) {
    if (si.batch && si.stok_cutoff !== null && si.stok_cutoff !== undefined && si.stok_cutoff !== "") ada[si.batch] = true;
  });
  var punyaItem = {};
  soItems.forEach(function (si) { if (si.batch) punyaItem[si.batch] = true; });
  // Hanya batch yang ikut dibandingkan: sudah punya item SO, atau sudah ED (fisik dianggap 0)
  var perlu = semuaBatch.filter(function (b) {
    return !b._tanpa && !ada[b.id] && (punyaItem[b.id] || edLewat(b.expired_date));
  });
  if (!perlu.length) return Promise.resolve();
  var sisa = {};
  var potong = [];
  for (var i = 0; i < perlu.length; i += 25) potong.push(perlu.slice(i, i + 25));
  return antrianSeri(potong.map(function (grup) {
    return function () {
      var f = grup.map(function (b) { return 'batch = "' + b.id + '"'; }).join(" || ");
      return daftarSemua("mutasi", {
        perPage: 500, sort: "tanggal,id",
        filter: '(' + f + ') && tanggal <= "' + cutoff + '"',
        fields: "id,batch,jenis,jumlah"
      }).then(function (dm) {
        var hit = hitungStokDari(grup, dm.items); // rumus bersama
        grup.forEach(function (b) { sisa[b.id] = hit.stokBatch[b.id]; });
      });
    };
  })).then(function () {
    perlu.forEach(function (b) { b._sistemHit = sisa[b.id]; });
  });
}

// tahapSesuaikan: daftar per-item (satu baris = satu obat)
function tahapSesuaikan(area, soId) {
  area.textContent = "";
  area.appendChild(el("p", { class: "status-koneksi" }, "Memuat data untuk penyesuaian..."));

  Promise.all([
    daftarSemua("batch", { perPage: 500, sort: "nomor_batch", expand: "obat,daftar_obat" }),
    ambilItemSO(soId),
    daftarSemua("daftar_obat", { perPage: 500, sort: "kode" }),
    ambilCutoffSO(soId)
  ]).then(function (h) {
    return bangunBatchTanpa(h[3], h[2].items, h[1].items).then(function (tanpa) {
      h.push(tanpa);
      return h;
    });
  }).then(function (hasil) {
    return hitungSistemTanpaItem(hasil[0].items, hasil[1].items, hasil[3]).then(function () { return hasil; });
  }).then(function (hasil) {
    var semuaBatch = hasil[0].items.concat(hasil[4]); // batch nyata + baris virtual "Tanpa batch"
    var soItems = hasil[1].items;

    var itemIndex = {};
    soItems.forEach(function (si) { itemIndex[kunciItemSO(si)] = si; });

    if (!soItems.length) {
      area.textContent = "";
      area.appendChild(el("section", { class: "panel" }, [
        el("p", { style: "margin:0" }, "Belum ada data penghitungan. Isi jumlah fisik di tab Penghitungan terlebih dahulu.")
      ]));
      return;
    }

    // _stok_sistem: pakai stok_cutoff dari SO kalau sudah ada, fallback ke stok_sistem live
    // (baris "Tanpa batch" sudah punya _stok_sistem dari hitungan mutasi s.d. cutoff)
    semuaBatch.forEach(function (b) {
      if (b._tanpa) return;
      var si = itemIndex[b.id];
      if (si && si.stok_cutoff !== null && si.stok_cutoff !== undefined && si.stok_cutoff !== "") {
        b._stok_sistem = Number(si.stok_cutoff);
      } else if (b._sistemHit !== undefined) {
        b._stok_sistem = b._sistemHit;
      } else {
        b._stok_sistem = (b.stok_sistem !== null && b.stok_sistem !== undefined) ? b.stok_sistem : (b.stok_awal || 0);
      }
    });

    function fisikDari(b) {
      var si = itemIndex[b.id];
      if (si) return Number(si.stok_fisik);
      if (edLewat(b.expired_date)) return 0;
      return null;
    }

    // Kelompokkan batch per obat, hitung selisih total
    var obatMap = {}; // obatId → { obat, batch[], totalSistem, totalFisik, adaSelisih }
    semuaBatch.forEach(function (b) {
      var obat = (b.expand && (b.expand.obat || b.expand.daftar_obat)) || {};
      var obatId = b.obat || b.daftar_obat || obat.id;
      if (!obatId) return;
      if (!obatMap[obatId]) obatMap[obatId] = { obat: obat, obatId: obatId, batch: [], totalSistem: 0, totalFisik: 0, adaNull: false, belum: 0 };
      var fisik = fisikDari(b);
      obatMap[obatId].batch.push(b);
      // Batch yang belum dihitung tidak ikut perbandingan (sistem maupun fisik)
      if (fisik === null) { obatMap[obatId].adaNull = true; obatMap[obatId].belum++; return; }
      obatMap[obatId].totalSistem += b._stok_sistem;
      obatMap[obatId].totalFisik += fisik;
    });

    var URUT_KAT = ["A","T","B","F","D","C","E","G","H","I","J","K","L","M","V","W","N","O","P","Q","R","S","X","U","Y"];
    function urutObat(kode) {
      if (!kode) return [99, "", ""];
      var bagian = kode.split("-");
      var idx = URUT_KAT.indexOf(bagian[0] || "");
      return [idx === -1 ? 98 : idx, kode];
    }

    // Obat yang sudah dihitung (bukan semua batch belum dihitung / dilewati)
    function urutKode(a, b) {
      var ua = urutObat(a.obat.kode), ub = urutObat(b.obat.kode);
      if (ua[0] !== ub[0]) return ua[0] - ub[0];
      return (ua[1] || "").localeCompare(ub[1] || "");
    }
    var obatTerhitung = Object.keys(obatMap).map(function (id) { return obatMap[id]; })
      .filter(function (item) {
        return !(item.adaNull && item.batch.every(function (b) { return fisikDari(b) === null; }));
      });
    // Selisih: total berbeda, ATAU ada batch (termasuk Tanpa batch) yang berbeda walau total impas
    function adaSelisihItem(item) {
      if (item.totalFisik !== item.totalSistem) return true;
      return item.batch.some(function (b) {
        var f = fisikDari(b);
        return f !== null && f !== b._stok_sistem;
      });
    }
    var daftarItem = obatTerhitung.filter(adaSelisihItem).sort(urutKode);
    var daftarSesuai = obatTerhitung.filter(function (i) { return !adaSelisihItem(i); }).sort(urutKode);

    area.textContent = "";

    if (soPesanTerakhir) {
      area.appendChild(el("p", { class: "pesan info" }, soPesanTerakhir));
      soPesanTerakhir = "";
    }

    // Tombol Recalc semua + progress
    var areaRecalcSemua = el("div", { class: "so-recalc-semua-wrap" });
    var tombolRecalcSemua = el("button", { type: "button", class: "btn btn-hijau" }, "⟳ Sinkronkan semua stok cutoff");
    var progRecalcSemua = el("span", { class: "so-recalc-prog" }, "");
    areaRecalcSemua.appendChild(tombolRecalcSemua);
    areaRecalcSemua.appendChild(progRecalcSemua);
    area.appendChild(areaRecalcSemua);

    tombolRecalcSemua.addEventListener("click", function () {
      tombolRecalcSemua.disabled = true;
      jalankanRecalcSOSemua(soId, semuaBatch, soItems, itemIndex, progRecalcSemua, function () {
        tombolRecalcSemua.disabled = false;
        tahapSesuaikan(area, soId);
      });
    });

    // Unduh Excel per batch (stok sistem + hasil hitung) — untuk mengisi format SO kabupaten
    var tombolUnduhSO = el("button", { type: "button", class: "btn btn-garis", style: "margin-left:8px" }, "⬇ Unduh Excel per batch");
    tombolUnduhSO.addEventListener("click", function () {
      var baris = [[
        { v: "Kode", g: "header" }, { v: "Nama obat", g: "header" }, { v: "Satuan", g: "header" },
        { v: "No Batch", g: "header" }, { v: "ED", g: "header" }, { v: "Stok sistem", g: "header" }, { v: "Hasil hitung", g: "header" }
      ]];
      var semua = Object.keys(obatMap).map(function (id) { return obatMap[id]; }).sort(urutKode);
      semua.forEach(function (item) {
        item.batch.forEach(function (b) {
          var f = fisikDari(b);
          var ed = b.expired_date ? String(b.expired_date).slice(0, 10) : "";
          baris.push([
            { v: item.obat.kode || "", g: "teks" }, { v: item.obat.nama_utama || "", g: "teks" }, { v: item.obat.satuan || "", g: "teks" },
            { v: (b.nomor_batch || "").trim(), g: "teks" }, { v: ed, g: "teks" },
            { v: Number(b._stok_sistem) || 0, g: "angka" },
            f === null ? { v: "", g: "teks" } : { v: f, g: "angka" }
          ]);
        });
      });
      var lembarBatch = { nama: "Batch", kolom: [10, 44, 12, 20, 12, 14, 14], baris: baris, bekuBaris: 1 };
      // Daftar unit (collection unit) ikut diunduh agar nama kolom unit di Excel SO kabupaten sama dengan di sistem
      fetchSemua("unit", { sort: "nama" }).then(function (unitSemua) {
        var barisUnit = [[{ v: "Nama unit", g: "header" }, { v: "Kode", g: "header" }, { v: "Tipe", g: "header" }, { v: "Aktif", g: "header" }]];
        unitSemua.forEach(function (u) {
          barisUnit.push([{ v: u.nama || "", g: "teks" }, { v: u.kode || "", g: "teks" }, { v: u.tipe || "", g: "teks" }, { v: u.aktif === false ? "tidak" : "ya", g: "teks" }]);
        });
        unduhBlob(buatXlsx([lembarBatch, { nama: "Unit", kolom: [30, 12, 12, 8], baris: barisUnit, bekuBaris: 1 }]), "SO per batch.xlsx");
      }, function () {
        unduhBlob(buatXlsx([lembarBatch]), "SO per batch.xlsx"); // daftar unit gagal dimuat: tetap unduh batch saja
      });
    });
    areaRecalcSemua.appendChild(tombolUnduhSO);

    // Banner: obat yang transaksinya diubah dari Kartu stok (termasuk yang dihapus)
    var wadahPeriksa = el("div", {});
    area.appendChild(wadahPeriksa);
    panelPerluPeriksaSO().then(function (p) { if (p) wadahPeriksa.appendChild(p); });

    // Banner: obat yang stok cutoff-nya usang karena ada mutasi baru/diubah sebelum cutoff
    var wadahUsang = el("div", {});
    area.appendChild(wadahUsang);
    cekPerluSinkronSO(hasil[3], semuaBatch, soItems).then(function (usang) {
      if (!usang.length) return;
      var namaObat = function (id) { return (obatMap[id] && obatMap[id].obat.nama_utama) || id; };
      var pesanUsang = el("span", { class: "so-recalc-prog" }, "");
      var tombolSemuaUsang = el("button", { type: "button", class: "btn btn-hijau" }, "⟳ Sinkronkan yang berubah saja");
      function terapkan(daftar, tombol) {
        if (tombol) tombol.disabled = true;
        var patches = [];
        daftar.forEach(function (u) {
          u.perubahan.forEach(function (p) {
            patches.push(function () { return LPLPO.ubah("stockopname_item", p.si.id, { stok_cutoff: p.baru }); });
          });
        });
        pesanUsang.textContent = "Menyinkronkan...";
        antrianSeri(patches).then(function () { tahapSesuaikan(area, soId); },
          function (err) {
            pesanUsang.textContent = "Error: " + ((err && (err.pesan || err.message)) || "Gagal.");
            if (tombol) tombol.disabled = false;
          });
      }
      tombolSemuaUsang.addEventListener("click", function () { terapkan(usang, tombolSemuaUsang); });
      var baris = usang.map(function (u) {
        var tombolSatu = el("button", { type: "button", class: "btn btn-garis so-usang-tombol" }, "Sinkronkan");
        tombolSatu.addEventListener("click", function () { terapkan([u], tombolSatu); });
        return el("div", { class: "so-usang-baris" }, [
          el("div", { class: "so-usang-isi" }, [
            el("a", { href: "#/stockopname/item/" + u.obatId, class: "so-usang-nama" }, namaObat(u.obatId)),
            el("div", { class: "so-batch-chips" }, u.perubahan.map(function (p) {
              return el("span", { class: "so-batch-chip" }, p.label + ": " + p.lama + " → " + p.baru);
            }))
          ]),
          tombolSatu
        ]);
      });
      wadahUsang.appendChild(el("section", { class: "panel so-usang" }, [
        el("strong", {}, "⚠ " + usang.length + " obat berubah sejak sinkron terakhir"),
        el("p", { class: "pudar", style: "margin:4px 0 8px; font-size:13px" },
          "Ada mutasi bertanggal sebelum cutoff yang baru dicatat atau diubah, jadi selisih obat ini bisa belum akurat."),
        el("div", { class: "so-recalc-semua-wrap" }, [tombolSemuaUsang, pesanUsang])
      ].concat(baris)));
    }, function () { /* pengecekan gagal: abaikan, tombol sinkron manual tetap ada */ });

    // Banner: fisik sudah dihitung tapi masih ada mutasi setelah hari hitung (sebelum cutoff)
    var wadahFisik = el("div", {});
    area.appendChild(wadahFisik);
    cekFisikPerluDicek(hasil[3], soItems).then(function (perluSemua) {
      function gambarFisik() {
        wadahFisik.textContent = "";
        var dicek = bacaDicekSO(soId);
        // Buang mutasi yang sudah ditandai "sudah dicek"; mutasi baru tetap memicu banner
        var perlu = [];
        perluSemua.forEach(function (u) {
          var sudah = dicek[u.obatId] || [];
          var sisa = u.mutasi.filter(function (tx) { return sudah.indexOf(tx.id) < 0; });
          if (sisa.length) perlu.push({ obatId: u.obatId, hariHitung: u.hariHitung, mutasi: sisa });
        });
        if (!perlu.length) return;
        var baris = perlu.map(function (u) {
          var o = (obatMap[u.obatId] && obatMap[u.obatId].obat) || {};
          var tombolDicek = el("button", { type: "button", class: "btn btn-garis so-usang-tombol" }, "Sudah dicek");
          tombolDicek.addEventListener("click", function () {
            var d = bacaDicekSO(soId);
            var daftarId = d[u.obatId] || [];
            u.mutasi.forEach(function (tx) { if (daftarId.indexOf(tx.id) < 0) daftarId.push(tx.id); });
            d[u.obatId] = daftarId;
            simpanDicekSO(soId, d);
            gambarFisik();
          });
          return el("div", { class: "so-usang-baris" }, [
            el("div", { class: "so-usang-isi" }, [
              el("a", { href: "#/stockopname/item/" + u.obatId, class: "so-usang-nama" }, o.nama_utama || u.obatId),
              el("div", { class: "pudar", style: "font-size:13px" }, "Dihitung " + formatTglPendek(u.hariHitung)),
              el("ul", { class: "so-usang-mutasi" }, u.mutasi.map(function (tx) {
                var unitNama = (tx.expand && tx.expand.unit && tx.expand.unit.nama) || "-";
                return el("li", {}, formatTglPendek(tx.tanggal) + " · " + (tx.jenis === "masuk" ? "Masuk " : "Keluar ") +
                  formatAngka(Number(tx.jumlah) || 0) + " " + (o.satuan || "") + " · " + unitNama);
              }))
            ]),
            tombolDicek
          ]);
        });
        wadahFisik.appendChild(el("section", { class: "panel so-usang" }, [
          el("strong", {}, "⚠ " + perlu.length + " obat: fisik perlu dicek ulang"),
          el("p", { class: "pudar", style: "margin:4px 0 8px; font-size:13px" },
            "Obat ini sudah dihitung, tetapi masih ada mutasi setelah hari hitung dan sebelum cutoff. Hitung ulang atau pastikan fisiknya sudah termasuk mutasi ini, lalu tekan \"Sudah dicek\"."),
          el("p", { class: "pudar", style: "margin:0 0 8px; font-size:12px" }, "Tanda \"sudah dicek\" hanya tersimpan di perangkat ini.")
        ].concat(baris)));
      }
      gambarFisik();
    }, function () { /* gagal cek: abaikan */ });

    // Pilihan tampilan: Selisih / Sesuai ✓
    var modeDaftar = "selisih";
    var barMode = el("div", { class: "ks-filter-bar" });
    var tombolMode = {};
    [["selisih", "Selisih (" + daftarItem.length + ")"], ["sesuai", "✓ Sesuai (" + daftarSesuai.length + ")"]].forEach(function (m) {
      var t = el("button", { type: "button", class: "ks-filter-btn" + (m[0] === modeDaftar ? " ks-filter-aktif" : "") }, m[1]);
      t.addEventListener("click", function () {
        modeDaftar = m[0];
        Object.keys(tombolMode).forEach(function (k) {
          tombolMode[k].className = "ks-filter-btn" + (k === modeDaftar ? " ks-filter-aktif" : "");
        });
        gambarDaftar();
      });
      tombolMode[m[0]] = t;
      barMode.appendChild(t);
    });
    area.appendChild(barMode);
    var wadahDaftar = el("div", {});
    area.appendChild(wadahDaftar);

    function gambarDaftar() {
      wadahDaftar.textContent = "";
      if (modeDaftar === "sesuai") {
        if (!daftarSesuai.length) {
          wadahDaftar.appendChild(el("p", { class: "pudar" }, "Belum ada obat yang sesuai. Klik \"Sinkronkan semua stok cutoff\" bila stok sistem belum terbarui."));
          return;
        }
        wadahDaftar.appendChild(el("p", {}, daftarSesuai.length + " obat sudah sesuai:"));
        daftarSesuai.forEach(function (item) {
          wadahDaftar.appendChild(el("a", {
            href: "#/stockopname/item/" + item.obatId, class: "panel so-kartu so-kartu-item"
          }, [
            el("div", { class: "so-kepala" }, [
              el("strong", { class: "so-nama-obat" }, item.obat.nama_utama || item.obatId),
              el("span", { class: "lencana aman" }, "✓ Sesuai")
            ]),
            el("div", { class: "pudar", style: "font-size:13px" },
              "Sistem " + formatAngka(item.totalSistem) + " " + (item.obat.satuan || "") + " = fisik " + formatAngka(item.totalFisik) +
              (item.belum ? " · " + item.belum + " batch belum dihitung" : ""))
          ]));
        });
        return;
      }

      if (!daftarItem.length) {
        wadahDaftar.appendChild(el("section", { class: "panel" }, [
          el("p", { style: "margin:0" }, "Tidak ada selisih. Semua stok yang sudah dihitung cocok dengan stok sistem. 🎉")
        ]));
        return;
      }
      wadahDaftar.appendChild(el("p", {}, daftarItem.length + " obat memiliki selisih:"));

      daftarItem.forEach(function (item) {
        var diff = item.totalFisik - item.totalSistem;
        var diffStr = (diff > 0 ? "+" : "") + diff;
        var diffKelas = diff > 0 ? "lebih" : diff < 0 ? "kurang" : "";
        var satuan = item.obat.satuan || "";

        // Baris batch yang bermasalah
        var batchBermasalah = item.batch.filter(function (b) {
          var fisik = fisikDari(b);
          return fisik !== null && fisik !== b._stok_sistem;
        });
        var batchRows = batchBermasalah.map(function (b) {
          var fisik = fisikDari(b);
          var d = fisik - b._stok_sistem;
          var dStr = (d > 0 ? "+" : "") + d;
          var label = b._tanpa ? "Tanpa batch" : labelBatch(b);
          return el("span", { class: "so-batch-chip " + (d > 0 ? "lebih" : "kurang") }, label + " " + dStr);
        });

        wadahDaftar.appendChild(el("a", {
          href: "#/stockopname/item/" + item.obatId,
          class: "panel so-kartu so-kartu-item"
        }, [
          el("div", { class: "so-kepala" }, [
            el("strong", { class: "so-nama-obat" }, item.obat.nama_utama || item.obatId),
            el("div", { class: "so-selisih-wrap" }, [
              el("span", { class: "so-selisih-val " + diffKelas }, diffStr),
              el("span", { class: "pudar so-satuan" }, " " + satuan)
            ])
          ]),
          batchRows.length ? el("div", { class: "so-batch-chips" }, batchRows) : el("span", {}),
          item.belum ? el("div", { class: "pudar", style: "font-size:12px; margin-top:4px" }, item.belum + " batch belum dihitung (tidak ikut selisih)") : el("span", {}),
          el("div", { class: "so-kartu-lihat pudar" }, "Lihat detail →")
        ]));
      });
    }
    gambarDaftar();

  }, function (err) {
    tanganiGalat(err, function () { tahapSesuaikan(area, soId); }, area);
  });
}

// renderDetailItem: halaman detail per obat di tab Penyesuaian
// soTanggal: "YYYY-MM-DD" akhir bulan SO, dipakai sebagai cutoff mutasi
function renderDetailItem(area, soId, obatId, soTanggal) {
  area.textContent = "";
  area.appendChild(el("p", { class: "status-koneksi" }, "Memuat detail..."));

  // Jika soTanggal belum diketahui, ambil dulu dari PocketBase
  if (!soTanggal) {
    LPLPO.daftar("stockopname", { filter: 'id = "' + soId + '"', perPage: 1 }).then(function (d) {
      var so = (d.items && d.items[0]) || {};
      renderDetailItem(area, soId, obatId, so.tanggal || "9999-12-31");
    });
    return;
  }

  // Hitung akhir bulan dari soTanggal (pakai hari terakhir bulan tsb)
  var cutoff = (function (tgl) {
    var d = new Date(tgl);
    if (isNaN(d)) return tgl;
    var akhir = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    return akhir.getFullYear() + "-" + String(akhir.getMonth() + 1).padStart(2, "0") + "-" + String(akhir.getDate()).padStart(2, "0") + " 23:59:59";
  })(soTanggal);

  var filterMutasi = 'obat = "' + obatId + '" && tanggal <= "' + cutoff + '"';

  Promise.all([
    LPLPO.daftar("daftar_obat", { filter: 'id = "' + obatId + '"', perPage: 1 }),
    daftarSemua("batch", { perPage: 200, filter: 'obat = "' + obatId + '"', sort: "nomor_batch" }),
    daftarSemua("mutasi", { perPage: 500, filter: filterMutasi, sort: "tanggal,id", expand: "unit,batch" }),
    ambilItemSO(soId)
  ]).then(function (hasil) {
    var obat = (hasil[0].items && hasil[0].items[0]) || {};
    var batchObat = hasil[1].items;
    var semuaTx = hasil[2].items;
    var soItems = hasil[3].items;

    // Urutkan batch untuk semua pemilih batch di halaman ini: tanggal mutasi pertama paling awal dulu,
    // lalu batch tanpa mutasi (sampai cutoff) berdasarkan ED terdekat. Sebelumnya urut nomor batch.
    (function () {
      var tglPertama = {};
      semuaTx.forEach(function (tx) {
        if (!tx.batch || !tx.tanggal) return;
        if (!tglPertama[tx.batch] || tx.tanggal < tglPertama[tx.batch]) tglPertama[tx.batch] = tx.tanggal;
      });
      batchObat.sort(function (a, b) {
        var ta = tglPertama[a.id] || "", tb = tglPertama[b.id] || "";
        if (!!ta !== !!tb) return ta ? -1 : 1;          // yang punya mutasi lebih dulu
        if (ta !== tb) return ta < tb ? -1 : 1;          // mutasi pertama paling awal
        var ea = a.expired_date || "9999", eb = b.expired_date || "9999";
        if (ea !== eb) return ea < eb ? -1 : 1;          // lalu ED terdekat
        return (a.nomor_batch || "").localeCompare(b.nomor_batch || "");
      });
    })();

    var itemIndex = {};
    soItems.forEach(function (si) { itemIndex[kunciItemSO(si)] = si; });

    function fisikDari(b) {
      var si = itemIndex[b.id];
      if (si) return Number(si.stok_fisik);
      if (edLewat(b.expired_date)) return 0;
      return null;
    }

    // Saldo s.d. cutoff dari rumus bersama (semuaTx sudah ter-cutoff)
    var hitCutoff = hitungStokDari(batchObat, semuaTx);

    // _stok_sistem: pakai stok_cutoff dari SO kalau sudah ada, selain itu hitung dari mutasi s.d. cutoff
    // (bukan batch.stok_sistem live yang bisa usang)
    batchObat.forEach(function (b) {
      var si = itemIndex[b.id];
      if (si && si.stok_cutoff !== null && si.stok_cutoff !== undefined && si.stok_cutoff !== "") {
        b._stok_sistem = Number(si.stok_cutoff);
      } else {
        b._stok_sistem = hitCutoff.stokBatch[b.id] || 0;
      }
    });

    // Baris virtual "Tanpa batch": stok sistem = Σ mutasi tanpa batch s.d. cutoff (semuaTx sudah ter-cutoff).
    // Dibuat bila ada mutasi tanpa batch, sudah ada item SO tanpa batch, atau obat tidak dikelola per batch.
    // batchObat tetap hanya batch nyata (dipakai popup gabung/tambah mutasi); batchSO = batchObat + baris virtual.
    var batchSO = batchObat.slice();
    var adaTxTanpa = semuaTx.some(function (tx) { return !tx.batch; });
    if (adaTxTanpa || itemIndex[idBatchTanpa(obatId)]) {
      var saldoTanpa = hitCutoff.tanpaBatch[obatId] || 0;
      batchSO.push({
        id: idBatchTanpa(obatId), _tanpa: true, obat: obatId,
        nomor_batch: "", expired_date: "", stok_awal: 0, _stok_sistem: saldoTanpa
      });
    }

    area.textContent = "";

    // Tombol kembali
    var tombolKembali = el("a", { href: "#/stockopname/sesuaikan", class: "btn btn-garis so-btn-kembali" }, "← Kembali");
    area.appendChild(tombolKembali);

    // Hitung selisih total (sistem vs fisik) untuk header
    var totalSistem = batchSO.reduce(function (acc, bt) {
      return fisikDari(bt) === null ? acc : acc + bt._stok_sistem;
    }, 0);
    var totalFisikHeader = batchSO.reduce(function (acc, bt) {
      var f = fisikDari(bt); return f !== null ? acc + f : acc;
    }, 0);
    var adaFisik = batchSO.some(function (bt) { return fisikDari(bt) !== null; });
    var diffTotal = totalFisikHeader - totalSistem;
    var diffTotalStr = (diffTotal > 0 ? "+" : "") + diffTotal;
    var satuan = obat.satuan || "";

    var semuaBatchSesuai = adaFisik && diffTotal === 0 && batchSO.every(function (bt) {
      var f = fisikDari(bt);
      return f === null || f === bt._stok_sistem;
    });
    var selisihTotalEl = adaFisik && semuaBatchSesuai
      ? el("span", { class: "lencana aman", style: "margin-left:8px" }, "✓ Sesuai")
      : adaFisik
      ? el("span", { class: "so-selisih-val " + (diffTotal > 0 ? "lebih" : diffTotal < 0 ? "kurang" : ""), style: "font-size:18px; margin-left:8px" },
          diffTotalStr + " " + satuan)
      : el("span", { class: "pudar", style: "font-size:13px; margin-left:8px" }, "belum dihitung");

    var headerItem = el("div", { class: "panel so-detail-header" }, [
      el("div", { style: "display:flex; align-items:baseline; flex-wrap:wrap; gap:4px; margin-bottom:4px" }, [
        el("h2", { style: "margin:0" }, obat.nama_utama || obatId),
        selisihTotalEl
      ]),
      el("div", { class: "pudar", style: "font-size:13px" }, [
        el("span", {}, obat.kode || ""),
        el("span", { style: "margin:0 8px" }, "·"),
        el("span", {}, "Sistem: " + formatAngka(totalSistem)),
        adaFisik ? el("span", {}, "  Fisik: " + formatAngka(totalFisikHeader)) : el("span", {}),
        el("span", { style: "margin:0 8px" }, "·"),
        el("span", {}, "Cutoff: " + formatTglPanjang(cutoff)),
        el("span", { style: "margin:0 8px" }, "·"),
        el("a", { href: "#/stok/obat/" + obatId }, "Kartu stok (live) →")
      ])
    ]);
    area.appendChild(headerItem);

    // --- Bagian 1: Ringkasan per batch ---
    var batchSelisih = batchSO.filter(function (b) {
      var fisik = fisikDari(b);
      return fisik !== null && fisik !== b._stok_sistem;
    });

    var seksiBatch = el("div", { class: "panel" });
    seksiBatch.appendChild(el("h3", { style: "margin:0 0 8px; font-size:15px" }, "Selisih per batch"));

    if (!batchSelisih.length) {
      seksiBatch.appendChild(el("p", { class: "pudar", style: "margin:0" }, "Tidak ada selisih per batch."));
    } else {
      var pesanBatch = el("p", { class: "pesan", hidden: true });
      seksiBatch.appendChild(pesanBatch);

      batchSelisih.forEach(function (b) {
        var fisik = fisikDari(b);
        var sistem = b._stok_sistem;
        var diff = fisik - sistem;
        var siItem = itemIndex[b.id];

        var indEdit = el("span", { class: "so-ind", "aria-hidden": "true" });
        var inpFisik = el("input", {
          type: "number", min: "0", step: "1",
          class: "inp-fisik so-inp-inline",
          value: fisik !== null ? String(fisik) : "",
          inputmode: "numeric",
          "aria-label": "Fisik " + (b.nomor_batch || "")
        });
        var diffSpan = el("span", { class: "so-selisih-val " + (diff > 0 ? "lebih" : "kurang") }, (diff > 0 ? "+" : "") + diff);
        var stateB = { itemId: siItem ? siItem.id : null };

        inpFisik.addEventListener("blur", function () {
          var v = inpFisik.value;
          if (v === "" || isNaN(Number(v))) return;
          indEdit.className = "so-ind so-ind-loading";
          simpanItemSO(soId, b.id, obatId, Number(v), stateB.itemId).then(function (rec) {
            stateB.itemId = rec.id;
            indEdit.className = "so-ind so-ind-ok";
            var nd = Number(v) - sistem;
            diffSpan.textContent = (nd > 0 ? "+" : "") + nd;
            diffSpan.className = "so-selisih-val " + (nd > 0 ? "lebih" : (nd < 0 ? "kurang" : ""));
          }, function () { indEdit.className = "so-ind so-ind-err"; });
        });
        inpFisik.addEventListener("keydown", function (e) { if (e.key === "Enter") inpFisik.blur(); });

        seksiBatch.appendChild(el("div", { class: "so-batch-baris-detail" }, [
          el("div", { class: "so-batch-info" }, [
            el("span", { class: "so-batch-no" }, b._tanpa ? "Tanpa batch" : (b.nomor_batch || "(tanpa nomor)")),
            el("span", { class: "pudar" }, b.expired_date ? " · ED " + formatED(b.expired_date) : "")
          ]),
          el("div", { class: "so-batch-stok" }, [
            el("span", { class: "pudar" }, "Sistem: "),
            el("strong", {}, formatAngka(sistem)),
            el("span", { class: "pudar" }, "  Fisik: "),
            inpFisik, indEdit
          ]),
          el("div", { class: "so-batch-diff" }, [diffSpan, el("span", { class: "pudar" }, " " + (obat.satuan || ""))])
        ]));
      });
    }
    area.appendChild(seksiBatch);

    // Merge batch dan tambah mutasi kini ada di popup (tombol di headerTx)

    // --- Bagian 3: Kartu stok editable ---
    var seksiTx = el("div", { class: "panel" });
    var headerTx = el("div", { class: "so-tx-header" }, [
      el("h3", { style: "margin:0; font-size:15px" }, "Riwayat transaksi")
    ]);
    seksiTx.appendChild(headerTx);

    var totalStokAwal = batchObat.reduce(function (acc, bt) { return acc + (Number(bt.stok_awal) || 0); }, 0);

    // Tombol recalc stok_sistem semua batch obat ini
    var indRecalc = el("span", { class: "so-ind", "aria-hidden": "true" });
    var tombolRecalc = el("button", { type: "button", class: "btn btn-hijau", style: "font-size:13px" }, "⟳ Sinkronkan stok cutoff");
    tombolRecalc.addEventListener("click", function () {
      tombolRecalc.disabled = true;
      indRecalc.className = "so-ind so-ind-loading";

      // Hitung stok_cutoff dari semuaTx (sudah difilter s.d. cutoff)
      var sisaBatch = hitungStokDari(batchObat, semuaTx).stokBatch; // rumus bersama

      // Simpan ke stockopname_item.stok_cutoff — tidak sentuh batch.stok_sistem.
      // Hanya untuk item SO yang sudah ada (tidak membuat item baru: angka kosong di PocketBase
      // v0.22 tersimpan sebagai 0 dan akan terbaca sebagai fisik = 0).
      var patches = [];
      batchObat.forEach(function (bt) {
        var cutoff = sisaBatch[bt.id] || 0;
        var si = itemIndex[bt.id];
        if (!si) return;
        patches.push(LPLPO.ubah("stockopname_item", si.id, { stok_cutoff: cutoff }).then(function () {
          bt._stok_sistem = cutoff;
          si.stok_cutoff = cutoff;
        }));
      });
      Promise.all(patches).then(function () {
        indRecalc.className = "so-ind so-ind-ok";
        tombolRecalc.disabled = false;
        renderDetailItem(area, soId, obatId, soTanggal);
      }, function (err) {
        indRecalc.className = "so-ind so-ind-err";
        tombolRecalc.disabled = false;
        pesanTxGlobal.textContent = "Gagal menyimpan stok cutoff: " + ((err && (err.pesan || err.message)) || "kesalahan tidak diketahui");
        pesanTxGlobal.hidden = false;
      });
    });

    // Tombol Gabung batch (popup)
    var tombolGabung = el("button", { type: "button", class: "btn btn-sekunder", style: "font-size:13px" }, "⇄ Gabung batch");
    tombolGabung.addEventListener("click", function () {
      bukaPopupGabungBatch(batchObat, obatId, function () { renderDetailItem(area, soId, obatId); });
    });

    // Tombol Tambah mutasi (popup)
    var tombolTambahMutasi = el("button", { type: "button", class: "btn btn-hijau-garis", style: "font-size:13px" }, "+ Tambah mutasi");
    tombolTambahMutasi.addEventListener("click", function () {
      bukaPopupTambahMutasi(batchObat, obat, function (pesan) {
        soPesanTerakhir = pesan;
        renderDetailItem(area, soId, obatId);
      });
    });

    // Kiri: Recalc | Kanan: Gabung batch + Tambah mutasi
    var grupKiri = el("div", { style: "display:flex;gap:8px;align-items:center" }, [tombolRecalc, indRecalc]);
    var grupKanan = el("div", { style: "display:flex;gap:8px;align-items:center" }, [tombolGabung, tombolTambahMutasi]);
    headerTx.appendChild(el("div", { class: "so-header-aksi" }, [grupKiri, grupKanan]));

    var pesanTxGlobal = el("p", { class: "pesan", hidden: true });
    seksiTx.appendChild(pesanTxGlobal);

    var wadahTabel = el("div", {});
    seksiTx.appendChild(wadahTabel);

    // Tabel riwayat = komponen bersama (sama dengan Kartu stok); di SO selalu mode ubah, tanpa kolom Dokumen
    var tabRiwayat = buatTabelRiwayat({
      batchList: batchObat,
      mutasi: semuaTx,
      obatId: obatId,
      bisaEdit: true,
      tampilDokumen: false,
      muatUlang: function () { renderDetailItem(area, soId, obatId); },
      pesanHapus: "Mutasi dihapus. Klik \"Sinkronkan stok cutoff\" supaya stok cutoff obat ini terbarui."
    });
    wadahTabel.appendChild(tabRiwayat.el);
    area.appendChild(seksiTx);

  }, function (err) {
    tanganiGalat(err, function () { renderDetailItem(area, soId, obatId); }, area);
  });
}

// --- Popup: Gabungkan batch ---
function bukaPopupGabungBatch(batchObat, obatId, onSelesai) {
  var modal = buatModal("Gabungkan batch");
  var kotak = modal.kotak;

  kotak.appendChild(el("p", { class: "pudar", style: "margin:0 0 12px; font-size:13px" },
    "Pilih dua batch yang sebenarnya sama. Semua transaksi akan dipindah ke batch tujuan, lalu batch asal dihapus."));

  function labelBatch(bt) {
    return (bt.nomor_batch || "tanpa nomor") + (bt.expired_date ? " (ED " + formatED(bt.expired_date) + ")" : "") + " · stok " + bt._stok_sistem;
  }

  var pilAsal = el("select", { class: "so-pilih-mutasi" },
    [el("option", { value: "" }, "— Batch asal (akan dihapus) —")].concat(
      batchObat.map(function (bt) { return el("option", { value: bt.id }, labelBatch(bt)); })
    ));
  var pilTujuan = el("select", { class: "so-pilih-mutasi" },
    [el("option", { value: "" }, "— Batch tujuan (dipertahankan) —")].concat(
      batchObat.map(function (bt) { return el("option", { value: bt.id }, labelBatch(bt)); })
    ));
  var tombolMerge = el("button", { type: "button", class: "btn btn-bahaya", disabled: true }, "Gabungkan");
  var pesanMerge = el("p", { class: "pesan", hidden: true });

  function cekMerge() {
    tombolMerge.disabled = !pilAsal.value || !pilTujuan.value || pilAsal.value === pilTujuan.value;
  }
  pilAsal.addEventListener("change", cekMerge);
  pilTujuan.addEventListener("change", cekMerge);

  tombolMerge.addEventListener("click", function () {
    var asalId = pilAsal.value;
    var tujuanId = pilTujuan.value;
    var asalLabel = pilAsal.options[pilAsal.selectedIndex].textContent;
    var tujuanLabel = pilTujuan.options[pilTujuan.selectedIndex].textContent;
    if (!window.confirm("Gabungkan batch?\n\nAsal: " + asalLabel + "\nTujuan: " + tujuanLabel + "\n\nTidak bisa dibatalkan.")) return;

    tombolMerge.disabled = true;
    tombolMerge.textContent = "Menggabungkan...";
    pesanMerge.hidden = true;

    daftarSemua("mutasi", { filter: 'batch = "' + asalId + '"', perPage: 500 }).then(function (txAsal) {
      var patchAll = txAsal.items.map(function (tx) {
        return LPLPO.ubah("mutasi", tx.id, { batch: tujuanId });
      });
      return Promise.all(patchAll);
    }).then(function () {
      return hapusRecord("batch", asalId).then(function () { return sinkronAtauPeringatan(obatId); });
    }).then(function () {
      modal.tutup();
      onSelesai();
    }, function (err) {
      pesanMerge.textContent = (err && (err.pesan || err.message)) || "Gagal menggabungkan.";
      pesanMerge.className = "pesan galat"; pesanMerge.hidden = false;
      tombolMerge.disabled = false; tombolMerge.textContent = "Gabungkan";
    });
  });

  var tombolBatal = el("button", { type: "button", class: "btn btn-garis" }, "Batal");
  tombolBatal.addEventListener("click", function () { modal.tutup(); });

  var isiModal = el("div", { class: "modal-isi" }, [
    el("div", { class: "field" }, [el("label", { class: "field-label" }, "Batch asal (akan dihapus)"), pilAsal]),
    el("div", { class: "field" }, [el("label", { class: "field-label" }, "Batch tujuan (dipertahankan)"), pilTujuan]),
    pesanMerge
  ]);
  var tombolModal = el("div", { class: "modal-tombol" }, [tombolBatal, tombolMerge]);
  kotak.appendChild(isiModal);
  kotak.appendChild(tombolModal);
}

// --- Popup: Tambah mutasi baru ---
function bukaPopupTambahMutasi(batchObat, obat, onSelesai) {
  var modal = buatModal("Tambah mutasi baru");
  var kotak = modal.kotak;

  var pilUnit = el("select", { class: "so-pilih-mutasi" }, [el("option", { value: "" }, "Memuat unit...")]);
  var petunjuk = el("p", { class: "pudar", style: "margin:0 0 8px; font-size:13px" }, "");
  var inpTambahJumlah = el("input", { type: "number", min: "1", step: "1", class: "so-inp-edit", placeholder: "Jumlah", inputmode: "numeric", "aria-label": "Jumlah" });
  var skrg = new Date();
  var tglHari = skrg.getFullYear() + "-" + String(skrg.getMonth() + 1).padStart(2, "0") + "-" + String(skrg.getDate()).padStart(2, "0");
  var tglTambahObj = buatInputTanggal(tglHari, function(){}, { kelas: "so-inp-edit", label: "Tanggal mutasi" });
  var inpTambahTanggal = tglTambahObj.el;
  var pilBatchTambah = el("select", { class: "so-pilih-mutasi", "aria-label": "Batch" },
    [el("option", { value: "" }, "Tanpa batch")].concat(batchObat.map(function (bt) {
      return el("option", { value: bt.id }, (bt.nomor_batch || "tanpa nomor") + (bt.expired_date ? " (ED " + formatED(bt.expired_date) + ")" : ""));
    })));
  if (batchObat.length) pilBatchTambah.value = batchObat[0].id;
  var tombolTambah = el("button", { type: "button", class: "btn btn-utama", disabled: true }, "Tambah mutasi");
  var pesanTambah = el("p", { class: "pesan", hidden: true });
  var tombolBatal = el("button", { type: "button", class: "btn btn-garis" }, "Batal");
  tombolBatal.addEventListener("click", function () { modal.tutup(); });

  function jenisDipilih() {
    var opt = pilUnit.options[pilUnit.selectedIndex];
    if (!opt || !opt.value) return "";
    return opt.getAttribute("data-tipe") === "sumber" ? "masuk" : "keluar";
  }

  LPLPO.daftar("unit", { perPage: 100, sort: "nama", filter: "aktif=true" }).then(function (du) {
    pilUnit.textContent = "";
    pilUnit.appendChild(el("option", { value: "" }, "— Pilih unit asal/tujuan —"));
    du.items.forEach(function (u) {
      pilUnit.appendChild(el("option", { value: u.id, "data-tipe": u.tipe || "" }, u.nama));
    });
    pilUnit.addEventListener("change", function () {
      tombolTambah.disabled = !pilUnit.value;
      var j = jenisDipilih();
      var nama = pilUnit.options[pilUnit.selectedIndex].textContent;
      petunjuk.textContent = j === "masuk" ? "Dicatat sebagai: masuk dari " + nama
        : (j === "keluar" ? "Dicatat sebagai: keluar ke " + nama : "");
    });
  }, function () {
    pilUnit.textContent = "";
    pilUnit.appendChild(el("option", { value: "" }, "Gagal memuat unit"));
  });

  tombolTambah.addEventListener("click", function () {
    var unitId = pilUnit.value;
    var jumlah = Number(inpTambahJumlah.value);
    var tanggal = tglTambahObj.getValue() || tglHari;
    var jenis = jenisDipilih();
    if (!unitId || !jenis || !jumlah || jumlah < 1) {
      pesanTambah.textContent = "Pilih unit dan isi jumlah.";
      pesanTambah.className = "pesan galat"; pesanTambah.hidden = false; return;
    }
    tombolTambah.disabled = true; tombolTambah.textContent = "Menyimpan...";
    LPLPO.buat("mutasi", {
      obat: obat.id,
      batch: pilBatchTambah.value || undefined,
      unit: unitId,
      jenis: jenis,
      jumlah: jumlah,
      tanggal: tanggal,
      status: "confirmed",
      catatan: "Koreksi stockopname"
    }).then(function () {
      return sinkronAtauPeringatan(obat.id);
    }).then(function () {
      modal.tutup();
      onSelesai("Mutasi baru ditambahkan (" + (jenis === "masuk" ? "masuk" : "keluar") + " " + jumlah + ").");
    }, function (err) {
      pesanTambah.textContent = (err && (err.pesan || err.message)) || "Gagal menyimpan.";
      pesanTambah.className = "pesan galat"; pesanTambah.hidden = false;
      tombolTambah.disabled = false; tombolTambah.textContent = "Tambah mutasi";
    });
  });

  var isiModal = el("div", { class: "modal-isi" }, [
    el("div", { class: "field" }, [el("label", { class: "field-label" }, "Unit asal/tujuan"), pilUnit]),
    petunjuk,
    el("div", { class: "field" }, [el("label", { class: "field-label" }, "Jumlah"), inpTambahJumlah]),
    el("div", { class: "field" }, [el("label", { class: "field-label" }, "Tanggal"), inpTambahTanggal]),
    el("div", { class: "field" }, [el("label", { class: "field-label" }, "Batch"), pilBatchTambah]),
    pesanTambah
  ]);
  var tombolModal = el("div", { class: "modal-tombol" }, [tombolBatal, tombolTambah]);
  kotak.appendChild(isiModal);
  kotak.appendChild(tombolModal);
}

// --- Popup: Pisahkan batch satu mutasi jadi dua ---
function bukaPopupPisahBatch(tx, jumlahAsal, batchObat, onSelesai) {
  var modal = buatModal("Pisahkan batch");
  var kotak = modal.kotak;

  var labelBatchAsal = tx.batch
    ? batchObat.reduce(function (acc, bt) { return bt.id === tx.batch ? labelBatch(bt) : acc; }, "?")
    : "Tanpa batch";
  var kunciAsal = tx.batch || OPSI_TANPA_BATCH;

  kotak.appendChild(el("p", { style: "margin:0 0 12px; font-size:13px" },
    "Mutasi " + (tx.jenis === "masuk" ? "masuk" : "keluar") + " " + jumlahAsal + " dari batch " + labelBatchAsal + " akan dipecah menjadi dua baris dengan batch berbeda (boleh \"Tanpa batch\")."));
  kotak.appendChild(el("p", { class: "pudar", style: "margin:0 0 12px; font-size:12px" },
    "Setelah memisahkan, jalankan \"Sinkronkan stok obat ini\" di menu Stok supaya stok live ikut diperbarui."));

  var inpJumlah1 = el("input", { type: "number", min: "1", step: "1", max: String(jumlahAsal - 1), class: "so-inp-edit", placeholder: "Jumlah batch 1", inputmode: "numeric", "aria-label": "Jumlah batch 1" });
  var lblJumlah2 = el("span", { class: "pudar", style: "font-size:13px" }, "Batch 2: —");

  inpJumlah1.addEventListener("input", function () {
    var v = Number(inpJumlah1.value);
    if (v > 0 && v < jumlahAsal) {
      lblJumlah2.textContent = "Batch 2: " + (jumlahAsal - v);
    } else {
      lblJumlah2.textContent = "Batch 2: —";
    }
  });

  // Opsi batch: semua batch nyata + "Tanpa batch" (nilai OPSI_TANPA_BATCH → relasi batch dikosongkan)
  function opsiBatchPisah() {
    return batchObat.map(function (bt) {
      return el("option", { value: bt.id }, labelBatch(bt));
    }).concat([el("option", { value: OPSI_TANPA_BATCH }, "Tanpa batch")]);
  }
  var pilBatch1 = el("select", { class: "so-pilih-mutasi", "aria-label": "Batch untuk bagian 1" }, opsiBatchPisah());
  pilBatch1.value = kunciAsal;
  var pilBatch2 = el("select", { class: "so-pilih-mutasi", "aria-label": "Batch untuk bagian 2" },
    [el("option", { value: "" }, "— Pilih batch —")].concat(opsiBatchPisah().filter(function (o) { return o.value !== kunciAsal; })));

  var tombolPisah = el("button", { type: "button", class: "btn btn-utama" }, "Pisahkan");
  var pesanPisah = el("p", { class: "pesan", hidden: true });
  var tombolBatal = el("button", { type: "button", class: "btn btn-garis" }, "Batal");
  tombolBatal.addEventListener("click", function () { modal.tutup(); });

  tombolPisah.addEventListener("click", function () {
    var j1 = Number(inpJumlah1.value);
    var j2 = jumlahAsal - j1;
    var b1 = pilBatch1.value;
    var b2 = pilBatch2.value;
    if (!j1 || j1 < 1 || j1 >= jumlahAsal) {
      pesanPisah.textContent = "Jumlah batch 1 harus antara 1 dan " + (jumlahAsal - 1) + ".";
      pesanPisah.className = "pesan galat"; pesanPisah.hidden = false; return;
    }
    if (!b2) {
      pesanPisah.textContent = "Pilih batch untuk bagian 2.";
      pesanPisah.className = "pesan galat"; pesanPisah.hidden = false; return;
    }
    if (b1 === b2) {
      pesanPisah.textContent = "Batch 1 dan batch 2 harus berbeda.";
      pesanPisah.className = "pesan galat"; pesanPisah.hidden = false; return;
    }
    tombolPisah.disabled = true; tombolPisah.textContent = "Memproses...";
    pesanPisah.hidden = true;

    // "Tanpa batch" → relasi batch kosong (null saat mengubah, dihilangkan saat membuat baru)
    var b1Nilai = (b1 === OPSI_TANPA_BATCH) ? null : b1;
    var b2Nilai = (b2 === OPSI_TANPA_BATCH) ? undefined : b2;

    // Patch mutasi asli: ganti jumlah ke j1 dan batch ke b1
    LPLPO.ubah("mutasi", tx.id, { jumlah: j1, batch: b1Nilai }).then(function () {
      // Buat mutasi baru untuk j2 dengan batch b2
      return LPLPO.buat("mutasi", {
        obat: tx.obat,
        batch: b2Nilai,
        unit: tx.unit,
        jenis: tx.jenis,
        jumlah: j2,
        tanggal: tx.tanggal,
        status: "confirmed",
        catatan: (tx.catatan ? tx.catatan + " " : "") + "[pisah batch]"
      });
    }).then(function () {
      return sinkronAtauPeringatan(tx.obat);
    }).then(function () {
      modal.tutup();
      onSelesai();
    }, function (err) {
      pesanPisah.textContent = (err && (err.pesan || err.message)) || "Gagal memisahkan.";
      pesanPisah.className = "pesan galat"; pesanPisah.hidden = false;
      tombolPisah.disabled = false; tombolPisah.textContent = "Pisahkan";
    });
  });

  var isiModal = el("div", { class: "modal-isi" }, [
    el("div", { class: "field" }, [el("label", { class: "field-label" }, "Batch bagian 1"), pilBatch1]),
    el("div", { class: "field" }, [
      el("label", { class: "field-label" }, "Jumlah bagian 1"),
      el("div", { style: "display:flex; gap:8px; align-items:center" }, [inpJumlah1, lblJumlah2])
    ]),
    el("div", { class: "field" }, [el("label", { class: "field-label" }, "Batch bagian 2"), pilBatch2]),
    pesanPisah
  ]);
  var tombolModal = el("div", { class: "modal-tombol" }, [tombolBatal, tombolPisah]);
  kotak.appendChild(isiModal);
  kotak.appendChild(tombolModal);
}

// Tambah mutasi baru: jenis ditentukan dari tipe unit
function muatUnitUntukSO(areaTransaksi, batch, obat, batchObat, onSelesai) {
  var bagianTambah = el("div", { class: "so-form-tambah" });
  bagianTambah.appendChild(el("p", { class: "pudar", style: "margin:0 0 8px" }, "Atau tambah mutasi baru:"));

  var pilUnit = el("select", { class: "so-pilih-mutasi" }, [el("option", { value: "" }, "Memuat unit...")]);
  var petunjuk = el("p", { class: "pudar", style: "margin:0 0 8px" }, "");
  var inpTambahJumlah = el("input", { type: "number", min: "1", step: "1", class: "so-inp-edit", placeholder: "Jumlah", inputmode: "numeric", "aria-label": "Jumlah" });
  var skrg = new Date();
  var tglHari = skrg.getFullYear() + "-" + String(skrg.getMonth() + 1).padStart(2, "0") + "-" + String(skrg.getDate()).padStart(2, "0");
  var tglTambahObj = buatInputTanggal(tglHari, function(){}, { kelas: "so-inp-edit", label: "Tanggal mutasi" });
  var inpTambahTanggal = tglTambahObj.el;
  var pilBatchTambah = el("select", { class: "so-pilih-mutasi", "aria-label": "Batch mutasi baru" },
    [el("option", { value: "" }, "Tanpa batch")].concat(batchObat.map(function (bt) {
      return el("option", { value: bt.id }, (bt.nomor_batch || "tanpa nomor") + (bt.expired_date ? " (ED " + formatED(bt.expired_date) + ")" : ""));
    })));
  pilBatchTambah.value = batch.id;
  var tombolTambah = el("button", { type: "button", class: "btn btn-utama", disabled: true }, "Tambah mutasi");
  var pesanTambah = el("p", { class: "pesan", hidden: true });

  bagianTambah.appendChild(pilUnit);
  bagianTambah.appendChild(petunjuk);
  bagianTambah.appendChild(inpTambahJumlah);
  bagianTambah.appendChild(inpTambahTanggal);
  bagianTambah.appendChild(pilBatchTambah);
  bagianTambah.appendChild(tombolTambah);
  bagianTambah.appendChild(pesanTambah);
  areaTransaksi.appendChild(bagianTambah);

  function jenisDipilih() {
    var opt = pilUnit.options[pilUnit.selectedIndex];
    if (!opt || !opt.value) return "";
    return opt.getAttribute("data-tipe") === "sumber" ? "masuk" : "keluar";
  }

  LPLPO.daftar("unit", { perPage: 100, sort: "nama", filter: "aktif=true" }).then(function (du) {
    pilUnit.textContent = "";
    pilUnit.appendChild(el("option", { value: "" }, "— Pilih unit asal/tujuan —"));
    du.items.forEach(function (u) {
      pilUnit.appendChild(el("option", { value: u.id, "data-tipe": u.tipe || "" }, u.nama));
    });
    pilUnit.addEventListener("change", function () {
      tombolTambah.disabled = !pilUnit.value;
      var j = jenisDipilih();
      var nama = pilUnit.options[pilUnit.selectedIndex].textContent;
      petunjuk.textContent = j === "masuk" ? "Dicatat sebagai: masuk dari " + nama
        : (j === "keluar" ? "Dicatat sebagai: keluar ke " + nama : "");
    });
  }, function () {
    pilUnit.textContent = "";
    pilUnit.appendChild(el("option", { value: "" }, "Gagal memuat unit"));
  });

  tombolTambah.addEventListener("click", function () {
    var unitId = pilUnit.value;
    var jumlah = Number(inpTambahJumlah.value);
    var tanggal = tglTambahObj.getValue() || tglHari;
    var jenis = jenisDipilih();
    if (!unitId || !jenis || !jumlah || jumlah < 1) {
      pesanTambah.textContent = "Pilih unit dan isi jumlah.";
      pesanTambah.className = "pesan galat"; pesanTambah.hidden = false; return;
    }
    tombolTambah.disabled = true; tombolTambah.textContent = "Menyimpan...";
    LPLPO.buat("mutasi", {
      obat: obat.id,
      batch: pilBatchTambah.value || undefined,
      unit: unitId,
      jenis: jenis,
      jumlah: jumlah,
      tanggal: tanggal,
      status: "confirmed",
      catatan: "Koreksi stockopname"
    }).then(function () {
      return sinkronAtauPeringatan(obat.id);
    }).then(function () {
      onSelesai("Mutasi baru ditambahkan (" + (jenis === "masuk" ? "masuk" : "keluar") + " " + jumlah + ").");
    }, function (err) {
      pesanTambah.textContent = (err && (err.pesan || err.message)) || "Gagal menyimpan.";
      pesanTambah.className = "pesan galat"; pesanTambah.hidden = false;
      tombolTambah.disabled = false; tombolTambah.textContent = "Tambah mutasi";
    });
  });
}
