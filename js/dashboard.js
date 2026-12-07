// Halaman Dashboard


// Item dashboard yang ditampilkan (per perangkat). Item baru cukup ditambahkan di sini.
var ITEM_DASHBOARD = [
  { kunci: "angka", label: "Kartu angka ringkasan (obat, kategori, unit, batch, mutasi)" },
  { kunci: "expired", label: "Batch mendekati expired" }
];
function bacaItemDashboard() {
  var hasil = {};
  var simpan = {};
  try { simpan = JSON.parse(localStorage.getItem("lplpo_dashboard_item") || "{}") || {}; } catch (e) {}
  ITEM_DASHBOARD.forEach(function (it) { hasil[it.kunci] = simpan[it.kunci] !== false; });
  return hasil;
}
function simpanItemDashboard(obj) {
  try { localStorage.setItem("lplpo_dashboard_item", JSON.stringify(obj)); } catch (e) {}
}

function renderDashboard() {
  isi.textContent = "";
  isi.appendChild(judul("Dashboard", "Ringkasan data yang tersimpan di server."));
  var ktDash = kotakStokTertunda(); if (ktDash) isi.appendChild(ktDash);
  var muat = el("p", { class: "status-koneksi" }, "Memuat data...");
  isi.appendChild(muat);

  Promise.all([
    LPLPO.jumlah("daftar_obat", "aktif=true"),
    LPLPO.jumlah("kategori"),
    LPLPO.jumlah("unit", "aktif=true"),
    LPLPO.jumlah("batch"),
    LPLPO.jumlah("mutasi")
  ]).then(
    function (h) {
      var data = [
        ["Obat aktif", h[0]],
        ["Kategori", h[1]],
        ["Unit aktif", h[2]],
        ["Batch", h[3]],
        ["Mutasi tercatat", h[4]]
      ];
      var item = bacaItemDashboard();
      var grid = el("div", { class: "kartu-angka" });
      data.forEach(function (d) {
        grid.appendChild(el("div", { class: "panel" }, [
          el("div", { class: "angka" }, formatAngka(d[1])),
          el("div", { class: "nama-angka" }, d[0])
        ]));
      });
      if (item.angka) muat.replaceWith(grid); else muat.remove();
      if (item.angka) isi.appendChild(el("p", { class: "status-koneksi" }, "Tersambung ke " + window.LPLPO_CONFIG.API.replace("https://", "") + "."));

      // Section batch mendekati expired
      if (item.expired) {
        var areaBatch = el("div", { class: "db-expired-wrap" });
        isi.appendChild(areaBatch);
        muatDashboardExpired(areaBatch);
      }
      if (!item.angka && !item.expired) {
        isi.appendChild(el("p", { class: "status-koneksi" }, [
          "Semua item dashboard dimatikan. Atur di ", el("a", { href: "#/pengaturan/umum" }, "Pengaturan → Umum"), "."
        ]));
      }
    },
    function (err) {
      if (err.status === 401 || err.status === 403) return keLogin();
      muat.replaceWith(tampilkanGalat(err, renderDashboard));
    }
  );
}

function muatDashboardExpired(area) {
  var KUNCI_BULAN = "lplpo_expired_bulan";
  var nBulan;
  try { nBulan = parseInt(localStorage.getItem(KUNCI_BULAN), 10) || 3; } catch(e) { nBulan = 3; }

  area.textContent = "";

  var sekarang = new Date();
  var batasAkhir = akhirBulan(new Date(sekarang.getFullYear(), sekarang.getMonth() + nBulan - 1, 1));
  var batasStr = batasAkhir.toISOString().slice(0, 10);
  var hariIniStr = sekarang.toISOString().slice(0, 10);

  // Header section dengan kontrol N bulan
  var lblN = el("span", { class: "db-exp-label" }, "Mendekati expired (dalam ");
  var inpN = el("input", { type: "number", class: "db-exp-n", value: String(nBulan), min: "1", max: "24" });
  var lblN2 = el("span", { class: "db-exp-label" }, " bulan ke depan):");
  var hdr = el("div", { class: "db-exp-header" }, [lblN, inpN, lblN2]);
  area.appendChild(hdr);

  var areaHasil = el("div", { class: "db-exp-hasil" });
  area.appendChild(areaHasil);

  function tampilExpired() {
    areaHasil.textContent = "";
    areaHasil.appendChild(el("p", { class: "status-koneksi" }, "Memuat..."));

    LPLPO.daftar("batch", {
      perPage: 500, sort: "expired_date",
      filter: 'expired_date != "" && expired_date >= "' + hariIniStr + '" && expired_date <= "' + batasStr + '" && stok_sistem > 0',
      expand: "obat"
    }).then(function (d) {
      areaHasil.textContent = "";
      if (!d.items.length) {
        areaHasil.appendChild(el("p", { class: "status-koneksi" }, "Tidak ada batch yang akan expired dalam periode ini."));
        return;
      }
      var kolom = [
        { judul: "Nama obat", utama: true, isi: function (b) { return (b.expand && b.expand.obat && b.expand.obat.nama_utama) || b.obat; },
          csv: { judul: ["Kode", "Nama obat"], nilai: function (b) { var o = (b.expand && b.expand.obat) || {}; return [o.kode || "", o.nama_utama || b.obat]; } } },
        { judul: "Batch", isi: function (b) { return b.nomor_batch || "(tanpa batch)"; }, csv: { judul: ["Batch"], nilai: function (b) { return [b.nomor_batch || ""]; } } },
        { judul: "ED", isi: function (b) { return formatED(b.expired_date); }, csv: { judul: ["ED"], nilai: function (b) { return [csvED(b.expired_date)]; } } },
        { judul: "Bulan tersisa", angka: true, csv: { judul: ["Sisa bulan"], nilai: function (b) { return [csvSisaBulan(b.expired_date)]; } }, isi: function (b) {
          var sb = selisihBulan(b.expired_date, sekarang);
          if (sb < 0) return el("span", { class: "lencana bahaya" }, "Lewat");
          if (sb === 0) return el("span", { class: "lencana peringatan" }, "Bulan ini");
          return el("span", { class: sb <= 1 ? "lencana peringatan" : "lencana netral" }, sb + " bln");
        }},
        { judul: "Stok", angka: true, isi: function (b) { return formatAngka(b.stok_sistem); }, csv: { judul: ["Stok"], nilai: function (b) { return [String(b.stok_sistem)]; } } }
      ];
      areaHasil.appendChild(buatTabel(kolom, d.items));
    }, function (err) {
      areaHasil.textContent = "";
      areaHasil.appendChild(el("p", { class: "status-koneksi" }, "Gagal memuat: " + (err.pesan || err.message || "")));
    });
  }

  inpN.addEventListener("change", function () {
    var v = parseInt(inpN.value, 10);
    if (!v || v < 1) v = 1;
    if (v > 24) v = 24;
    inpN.value = v;
    nBulan = v;
    try { localStorage.setItem(KUNCI_BULAN, String(v)); } catch(e) {}
    batasAkhir = akhirBulan(new Date(sekarang.getFullYear(), sekarang.getMonth() + nBulan - 1, 1));
    batasStr = batasAkhir.toISOString().slice(0, 10);
    tampilExpired();
  });

  tampilExpired();
}
