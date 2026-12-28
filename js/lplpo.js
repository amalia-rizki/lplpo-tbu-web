// Menu LPLPO: submenu laporan. Sekarang baru "LPLPO bulanan"; laporan lain (Narkotika, Indikator, Register, Vaksin)
// ditambahkan sebagai entri baru di LPLPO_TAB.
// Perhitungan ada di js/lplpo-hitung.js, file Excel dibuat oleh js/xlsx-mini.js.

var NAMA_BULAN_ID = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

var LPLPO_TAB = [
  { id: "bulanan", label: "LPLPO bulanan", ket: "Pemakaian, sisa stok, dan lembar permintaan obat bulan itu. Bisa diunduh sebagai Excel.",
    render: function (area) { renderLplpoBulanan(area); } }
];

// Bulan yang dipilih di halaman daftar laporan (kosong = bulan bawaan menurut tanggal).
var LPLPO_PERIODE = "";

function lplpoNamaBulan(bulan) { // "2026-11" → "November 2026"
  return NAMA_BULAN_ID[Number(bulan.slice(5, 7)) - 1] + " " + bulan.slice(0, 4);
}

function lplpoAngka(n, desimal) {
  if (n === null || n === undefined || isNaN(n)) return "";
  return Number(n).toLocaleString("id-ID", { maximumFractionDigits: desimal === undefined ? 2 : desimal });
}

function renderLplpo(sub) {
  isi.textContent = "";
  isi.appendChild(judul("LPLPO", "Laporan pemakaian dan lembar permintaan obat, dihitung dari mutasi."));
  var id = String(sub || "").split("?")[0].replace(/^\/+|\/+$/g, "");
  var tab = LPLPO_TAB.filter(function (t) { return t.id === id; })[0];
  var area = el("div", { class: "batas-dalam lp-lebar" });
  isi.appendChild(area);
  if (!tab) { renderDaftarLaporan(area); return; }
  area.appendChild(el("div", { class: "lp-atas" }, [
    el("a", { href: "#/lplpo", class: "btn btn-garis" }, "\u2190 Daftar laporan"),
    el("h2", { class: "lp-judul-laporan" }, tab.label)
  ]));
  tab.render(area);
}

// Bulan bawaan: mulai tanggal ke-N (pengaturan lplpo_hari_ganti_bulan, bawaan 10) = bulan berjalan, sebelum itu = bulan lalu.
function lplpoBulanBawaan(hariGanti) {
  var h = hariIni();
  var bulanIni = h.slice(0, 7);
  return Number(h.slice(8, 10)) >= (hariGanti > 0 ? hariGanti : 10) ? bulanIni : lplpoBulanKe(bulanIni, -1);
}

// Bulan untuk satu laporan: dari alamat (?bulan=), kalau tidak ada dari pilihan di daftar laporan, kalau tidak bulan bawaan.
function lplpoBulanDariAlamat() {
  var b = bacaQueryHash().bulan || "";
  return /^\d{4}-\d{2}$/.test(b) ? b : (LPLPO_PERIODE || lplpoBulanBawaan());
}

// Halaman awal menu LPLPO: hanya daftar laporan, belum memuat data besar.
function renderDaftarLaporan(area) {
  var bulan = LPLPO_PERIODE || lplpoBulanBawaan();
  var tautan = [];
  var teksBulan = el("strong", {}, lplpoNamaBulan(bulan));
  var inpBulan = el("input", { type: "month", id: "dl-bulan", value: bulan, "aria-label": "Bulan laporan", style: "height:44px; min-height:0; width:200px; padding:0 10px", hidden: true });
  var tGanti = el("button", { type: "button", class: "btn btn-garis" }, "Ganti bulan");
  area.appendChild(el("div", { class: "alat", style: "gap:10px; flex-wrap:wrap; align-items:center; margin-bottom:12px" }, [
    el("span", {}, "Bulan laporan:"), teksBulan, inpBulan, tGanti
  ]));
  function terapkan(b) {
    bulan = b; LPLPO_PERIODE = b;
    teksBulan.textContent = lplpoNamaBulan(b);
    tautan.forEach(function (a) { a.href = "#/lplpo/" + a.getAttribute("data-id") + "?bulan=" + b; });
  }
  tGanti.addEventListener("click", function () {
    inpBulan.hidden = !inpBulan.hidden;
    tGanti.textContent = inpBulan.hidden ? "Ganti bulan" : "Selesai";
    if (!inpBulan.hidden) inpBulan.focus();
  });
  inpBulan.addEventListener("change", function () { if (/^\d{4}-\d{2}$/.test(inpBulan.value)) terapkan(inpBulan.value); });

  var daftar = el("div", { class: "lp-kartu-daftar" });
  LPLPO_TAB.forEach(function (t) {
    var a = el("a", { href: "#/lplpo/" + t.id + "?bulan=" + bulan, class: "lp-kartu", "data-id": t.id }, [
      el("strong", {}, t.label), el("span", { class: "pudar" }, t.ket || "")
    ]);
    tautan.push(a);
    daftar.appendChild(a);
  });
  area.appendChild(daftar);
  area.appendChild(el("p", { class: "pudar", style: "font-size:13px; margin-top:12px" },
    "Data baru dimuat saat sebuah laporan dibuka, dan dipakai ulang untuk laporan berikutnya selama halaman ini tidak ditutup."));

  // Bulan bawaan menurut pengaturan (tanggal ganti bulan). Hanya satu permintaan kecil; gagal = pakai bawaan 10.
  if (!LPLPO_PERIODE) {
    LPLPO.daftar("pengaturan", { perPage: 200 }).then(function (d) {
      if (LPLPO_PERIODE) return;
      var b = lplpoBulanBawaan(lplpoBacaPengaturan(d.items).hariGantiBulan);
      if (b !== bulan) { terapkan(b); inpBulan.value = b; LPLPO_PERIODE = ""; }
    }, function () {});
  }
}

// ---------- Data bersama laporan (dimuat sekali, dipakai ulang antar laporan) ----------
var LPLPO_CACHE = null;
function lplpoBuangCache() { LPLPO_CACHE = null; }

// Ambil semua halaman satu koleksi. Halaman pertama memberi tahu jumlah halaman; sisanya diambil 4 sekaligus.
// lapor(halamanSelesai, totalHalaman) dipanggil tiap halaman selesai.
function lplpoFetchHalaman(koleksi, opts, lapor) {
  function satu(h) { return LPLPO.daftar(koleksi, Object.assign({}, opts, { page: h, perPage: 500 })); }
  return satu(1).then(function (d) {
    var total = d.totalPages || 1;
    lapor(1, total);
    if (total <= 1) return d.items;
    return new Promise(function (ok, gagal) {
      var hasil = {}, berikut = 2, jalan = 0, selesai = 1, rusak = false;
      function jalankan() {
        while (!rusak && jalan < 4 && berikut <= total) {
          (function (h) {
            jalan++;
            satu(h).then(function (x) {
              hasil[h] = x.items; jalan--; selesai++;
              lapor(selesai, total);
              if (selesai >= total) {
                var semua = d.items.slice();
                for (var i = 2; i <= total; i++) semua = semua.concat(hasil[i]);
                ok(semua);
              } else jalankan();
            }, function (e) { rusak = true; gagal(e); });
          })(berikut++);
        }
      }
      jalankan();
    });
  });
}

// Memuat unit, kategori, obat, batch, pengaturan, dan mutasi sampai tanggal akhir. lapor(persen, teks) untuk progress bar.
// Bila data sudah ada dan sudah mencakup tanggal akhir, langsung dipakai; bila kurang, hanya mutasi tambahannya yang diambil.
function lplpoMuatData(akhir, lapor) {
  var c = LPLPO_CACHE;
  if (c && c.mutasiAkhir && akhir <= c.mutasiAkhir) { lapor(100, "Data sudah dimuat."); return Promise.resolve(c); }
  var bobot = { unit: 5, kategori: 5, obat: 15, batch: 15, pengaturan: 5, mutasi: 55 };
  var kemajuan = {}, teksTahap = { unit: "unit", kategori: "kategori", obat: "obat", batch: "batch", mutasi: "mutasi" };
  function laporTahap(nama) {
    return function (h, t) {
      kemajuan[nama] = h / t;
      var persen = 0;
      Object.keys(bobot).forEach(function (k) { persen += bobot[k] * (kemajuan[k] || 0); });
      lapor(Math.min(99, Math.round(persen)), "Memuat " + (teksTahap[nama] || nama) + (t > 1 ? " (halaman " + h + " dari " + t + ")" : "") + "...");
    };
  }
  var tugas = [];
  if (!c) {
    tugas.push(lplpoFetchHalaman("unit", { sort: "nama" }, laporTahap("unit")));
    tugas.push(lplpoFetchHalaman("kategori", { sort: "urutan" }, laporTahap("kategori")));
    tugas.push(lplpoFetchHalaman("daftar_obat", { sort: "kode" }, laporTahap("obat")));
    tugas.push(lplpoFetchHalaman("batch", { sort: "id" }, laporTahap("batch")));
    tugas.push(LPLPO.daftar("pengaturan", { perPage: 200 }).then(function (d) { kemajuan.pengaturan = 1; return d.items; }, function () { kemajuan.pengaturan = 1; return []; }));
  }
  var filter = c
    ? 'tanggal > "' + c.mutasiAkhir + ' 23:59:59" && tanggal <= "' + akhir + ' 23:59:59"'
    : 'tanggal <= "' + akhir + ' 23:59:59"';
  var pMutasi = lplpoFetchHalaman("mutasi", { sort: "tanggal,id", filter: filter }, laporTahap("mutasi"));
  return Promise.all([Promise.all(tugas), pMutasi]).then(function (h) {
    if (!c) {
      c = { unit: h[0][0], kategori: h[0][1], obat: h[0][2], batch: h[0][3], pengaturan: lplpoBacaPengaturan(h[0][4]), mutasi: h[1] };
    } else {
      c.mutasi = c.mutasi.concat(h[1]);
    }
    c.mutasiAkhir = akhir;
    LPLPO_CACHE = c;
    lapor(100, "Selesai.");
    return c;
  });
}

// Progress bar. Mengembalikan { perbarui(persen, teks) }.
function lplpoProgres(wadah) {
  var isi = el("div", { class: "lp-progres-isi" });
  var batang = el("div", { class: "lp-progres", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": "0", "aria-label": "Kemajuan memuat data" }, [isi]);
  var teks = el("p", { class: "status-koneksi", "aria-live": "polite" }, "Menyiapkan...");
  wadah.appendChild(el("div", { class: "lp-progres-kotak" }, [batang, teks]));
  return {
    perbarui: function (persen, t) {
      isi.style.width = persen + "%";
      batang.setAttribute("aria-valuenow", String(persen));
      if (t) teks.textContent = t + " " + persen + "%";
    }
  };
}

function renderLplpoBulanan(area) {
  var s = {
    bulan: lplpoBulanDariAlamat(), cache: null, hasil: null, nilai: {}, itemId: {}, itemAda: null,
    cari: "", hanyaMinta: false, sibuk: false
  };

  var inpBulan = el("input", { type: "month", id: "lp-bulan", value: s.bulan, "aria-label": "Bulan pemakaian", style: "height:44px; min-height:0; width:200px; padding:0 10px" });
  var tTampil = el("button", { type: "button", class: "btn btn-utama" }, "Tampilkan");
  var tMuat = el("button", { type: "button", class: "btn btn-garis" }, "Muat ulang data");
  var tSimpan = el("button", { type: "button", class: "btn btn-garis" }, "Simpan permintaan");
  var tUnduh = el("button", { type: "button", class: "btn btn-garis" }, "Unduh Excel");
  var tPratinjau = el("button", { type: "button", class: "btn btn-garis" }, "Pratinjau kertas");
  var tReset = el("button", { type: "button", class: "btn btn-garis" }, "Kembalikan ke saran");
  var inpCari = el("input", { type: "search", class: "cari", placeholder: "Cari nama atau kode obat", autocomplete: "off", "aria-label": "Cari obat" });
  var cbMinta = el("input", { type: "checkbox", id: "lp-minta" });
  var pesan = el("p", { class: "pesan", hidden: true });
  var ringkas = el("p", { class: "pudar", style: "margin:8px 0" });
  var hasilArea = el("div");
  var progres = null;

  area.appendChild(el("div", { class: "alat", style: "gap:8px; flex-wrap:wrap; align-items:flex-end" }, [
    el("div", { class: "field" }, [el("label", { "for": "lp-bulan" }, "Bulan pemakaian"), inpBulan]),
    tTampil, tMuat
  ]));
  area.appendChild(pesan);
  area.appendChild(ringkas);
  area.appendChild(el("div", { class: "alat", style: "gap:8px; flex-wrap:wrap; align-items:center; margin:8px 0" }, [
    inpCari,
    el("label", { "for": "lp-minta", style: "display:flex; gap:6px; align-items:center" }, [cbMinta, document.createTextNode("Hanya yang perlu diminta")]),
    tSimpan, tReset, tPratinjau, tUnduh
  ]));
  area.appendChild(hasilArea);

  function tampilPesan(teks, galat) {
    pesan.textContent = teks || "";
    pesan.className = "pesan" + (galat ? " galat" : "");
    pesan.hidden = !teks;
  }

  // ---------- Muat data ----------
  function ambilData() {
    return lplpoMuatData(lplpoAkhirBulan(s.bulan), function (persen, teks) { if (progres) progres.perbarui(persen, teks); }).then(function (c) { s.cache = c; return c; });
  }

  // Permintaan tersimpan (koleksi lplpo_item) bulan ini dan bulan lalu. Koleksi belum dibuat → itemAda = false.
  function ambilItem() {
    var lalu = lplpoBulanKe(s.bulan, -1);
    return fetchSemua("lplpo_item", { filter: 'bulan = "' + s.bulan + '" || bulan = "' + lalu + '"' }).then(function (items) {
      s.itemAda = true;
      var ini = {}, sebelum = {};
      s.itemId = {};
      items.forEach(function (r) {
        if (r.bulan === s.bulan) { ini[r.obat] = Number(r.permintaan) || 0; s.itemId[r.obat] = r.id; }
        else sebelum[r.obat] = Number(r.permintaan) || 0;
      });
      return { ini: ini, lalu: sebelum };
    }, function (err) {
      if (err && (err.status === 404 || err.status === 400)) { s.itemAda = false; s.itemId = {}; return { ini: {}, lalu: {} }; }
      throw err;
    });
  }

  function muat(infoSetelah) {
    if (!/^\d{4}-\d{2}$/.test(inpBulan.value)) { tampilPesan("Pilih bulan dulu.", true); return; }
    s.bulan = inpBulan.value;
    tampilPesan("");
    hasilArea.textContent = "";
    progres = lplpoProgres(hasilArea);
    s.sibuk = true;
    Promise.all([ambilData(), ambilItem()]).then(function (h) {
      s.sibuk = false;
      var c = h[0], it = h[1];
      s.hasil = hitungLplpo({
        bulan: s.bulan, obat: c.obat, kategori: c.kategori, unit: c.unit, batch: c.batch, mutasi: c.mutasi,
        pengaturan: c.pengaturan, tersimpan: it.ini, permintaanLalu: it.lalu
      });
      s.nilai = {};
      s.hasil.baris.forEach(function (b) { s.nilai[b.obat.id] = String(b.permintaan); });
      gambar();
      if (typeof infoSetelah === "string") tampilPesan(infoSetelah);
    }, function (err) {
      s.sibuk = false;
      tanganiGalat(err, muat, hasilArea);
    });
  }

  // ---------- Tampilan tabel ----------
  function nilaiAngka(id) {
    var t = String(s.nilai[id] === undefined ? "" : s.nilai[id]).replace(/\./g, "").replace(",", ".").trim();
    if (t === "") return 0;
    var n = Number(t);
    return isFinite(n) && n >= 0 ? n : NaN;
  }

  function gambar() {
    hasilArea.textContent = "";
    var r = s.hasil;
    var p = s.cache.pengaturan;
    ringkas.textContent = "Pemakaian " + lplpoNamaBulan(r.bulan) + " · permintaan untuk " + lplpoNamaBulan(r.bulanMinta) +
      " · " + r.baris.length + " obat. Rerata dihitung dari " + p.rerataBulan + " bulan sebelumnya; perlu meminta bila kecukupan di bawah " + lplpoAngka(p.batasKecukupan) + " bulan.";
    if (s.itemAda === false) {
      hasilArea.appendChild(el("p", { class: "pesan galat" },
        "Koleksi lplpo_item belum ada di PocketBase, jadi permintaan belum bisa disimpan. Angka tetap bisa diubah di layar dan diunduh."));
    }
    tSimpan.disabled = s.itemAda === false;
    tReset.disabled = s.itemAda === false;

    var kata = s.cari.trim().toLowerCase();
    var gulung = el("div", { class: "lp-gulung" });
    var tabel = el("table", { class: "lp-tabel" });
    var judulKol = ["No", "Nama obat", "Kode", "Satuan", "Stok awal", "Penerimaan", "Rerata/bln", "Pengeluaran", "Ket", "Sisa stok", "Kecukupan (bln)", "Permintaan"];
    tabel.appendChild(el("thead", {}, [el("tr", {}, judulKol.map(function (j, i) {
      return el("th", { class: i >= 4 ? "n" : "" }, j);
    }))]));
    var badan = el("tbody");
    var tampil = 0;
    r.bagian.forEach(function (g) {
      var baris = g.baris.filter(function (b) {
        if (kata && (b.obat.nama_utama || "").toLowerCase().indexOf(kata) < 0 && (b.obat.nama_lplpo || "").toLowerCase().indexOf(kata) < 0 &&
          (b.obat.kode || "").toLowerCase().indexOf(kata) < 0) return false;
        if (s.hanyaMinta && !(nilaiAngka(b.obat.id) > 0)) return false;
        return true;
      });
      if (!baris.length) return;
      badan.appendChild(el("tr", { class: "lp-bagian" }, [el("td", { colspan: String(judulKol.length) }, (g.romawi ? g.romawi + ". " : "") + (g.kategori.nama || ""))]));
      baris.forEach(function (b, i) {
        tampil++;
        var kurang = b.kecukupan < p.batasKecukupan && b.rerata > 0;
        var inp = el("input", { type: "text", inputmode: "decimal", class: "lp-inp", "aria-label": "Permintaan " + (b.obat.nama_utama || ""), autocomplete: "off" });
        inp.value = s.nilai[b.obat.id] === "0" ? "" : (s.nilai[b.obat.id] || "");
        inp.addEventListener("input", function () {
          s.nilai[b.obat.id] = inp.value;
          inp.classList.toggle("lp-salah", isNaN(nilaiAngka(b.obat.id)));
        });
        var ket = b.tersimpan ? el("span", { class: "lp-tanda", title: "Tersimpan" }, "●") : document.createTextNode("");
        var rerataTeks = lplpoAngka(b.rerata, 1) + (b.rerataManual > 0 ? " ✎" : "");
        badan.appendChild(el("tr", {}, [
          el("td", { class: "tengah" }, String(i + 1)),
          el("td", {}, [document.createTextNode(b.obat.nama_lplpo || b.obat.nama_utama || ""), b.obat.aktif ? document.createTextNode("") : el("span", { class: "pudar" }, " (nonaktif)")]),
          el("td", { class: "pudar" }, b.obat.kode || ""),
          el("td", { class: "pudar" }, b.obat.satuan || ""),
          el("td", { class: "n" }, lplpoAngka(b.stokAwal)),
          el("td", { class: "n" }, lplpoAngka(b.penerimaan)),
          el("td", { class: "n", title: b.rerataManual > 0 ? "Manual " + lplpoAngka(b.rerataManual, 1) + "; otomatis " + lplpoAngka(b.rerataOtomatis, 1) : "Otomatis" }, rerataTeks),
          el("td", { class: "n" }, lplpoAngka(b.pengeluaran)),
          el("td", { class: "n" }, b.ket ? lplpoAngka(b.ket) : ""),
          el("td", { class: "n" + (b.sisa < 0 ? " lp-minus" : "") }, lplpoAngka(b.sisa)),
          el("td", { class: "n" + (kurang ? " lp-kurang" : "") }, b.rerata > 0 ? lplpoAngka(b.kecukupan, 1) : "–"),
          el("td", { class: "n lp-sel-inp" }, [inp, ket])
        ]));
      });
    });
    if (!tampil) badan.appendChild(el("tr", {}, [el("td", { colspan: String(judulKol.length), class: "pudar" }, "Tidak ada baris yang cocok.")]));
    tabel.appendChild(badan);
    gulung.appendChild(tabel);
    hasilArea.appendChild(gulung);
    hasilArea.appendChild(el("p", { class: "pudar", style: "font-size:13px" },
      "Permintaan terisi saran otomatis (rumus sheet Excel); ketik angka sendiri untuk menimpa, lalu tekan Simpan permintaan. Tanda ● = sudah tersimpan. ✎ pada rerata = memakai angka manual dari Master data."));
  }

  // ---------- Simpan permintaan ----------
  tSimpan.addEventListener("click", function () {
    if (!s.hasil || s.sibuk) return;
    var ops = [], salah = 0;
    s.hasil.baris.forEach(function (b) {
      var id = b.obat.id, n = nilaiAngka(id);
      if (isNaN(n)) { salah++; return; }
      var ada = s.itemId[id];
      if (ada) {
        if (b.tersimpan && n === b.permintaan) return;
        ops.push(function () { return LPLPO.ubah("lplpo_item", ada, { permintaan: n }); });
      } else if (n > 0) {
        ops.push(function () { return LPLPO.buat("lplpo_item", { bulan: s.bulan, obat: id, permintaan: n }); });
      }
    });
    if (salah) { tampilPesan(salah + " isian permintaan bukan angka. Perbaiki dulu (kotak merah).", true); return; }
    if (!ops.length) { tampilPesan("Tidak ada perubahan untuk disimpan."); return; }
    tSimpan.disabled = true; tSimpan.textContent = "Menyimpan 0/" + ops.length + "...";
    var selesai = 0;
    antrianSeri(ops.map(function (fn) {
      return function () { return fn().then(function () { selesai++; tSimpan.textContent = "Menyimpan " + selesai + "/" + ops.length + "..."; }); };
    })).then(function () {
      tSimpan.textContent = "Simpan permintaan";
      muat("Tersimpan: " + ops.length + " baris permintaan " + lplpoNamaBulan(s.hasil.bulanMinta) + ".");
    }, function (err) {
      tSimpan.disabled = false; tSimpan.textContent = "Simpan permintaan";
      tampilPesan("Gagal menyimpan (" + selesai + " dari " + ops.length + " berhasil): " + ((err && err.pesan) || "error") + ". Tekan Simpan lagi untuk melanjutkan.", true);
    });
  });

  tReset.addEventListener("click", function () {
    var ids = Object.keys(s.itemId).map(function (k) { return s.itemId[k]; });
    if (!ids.length) { tampilPesan("Belum ada permintaan tersimpan untuk bulan ini."); return; }
    if (!window.confirm("Hapus " + ids.length + " permintaan tersimpan bulan ini dan kembali ke saran otomatis?")) return;
    tReset.disabled = true;
    antrianSeri(ids.map(function (id) { return function () { return LPLPO.hapus("lplpo_item", id); }; })).then(function () {
      tReset.disabled = false; muat("Kembali ke saran otomatis.");
    }, function (err) {
      tReset.disabled = false; tampilPesan("Gagal menghapus: " + ((err && err.pesan) || "error"), true);
    });
  });

  // ---------- Unduh Excel ----------
  tUnduh.addEventListener("click", function () {
    if (!s.hasil) { tampilPesan("Tampilkan laporan dulu.", true); return; }
    var salah = s.hasil.baris.filter(function (b) { return isNaN(nilaiAngka(b.obat.id)); }).length;
    if (salah) { tampilPesan(salah + " isian permintaan bukan angka. Perbaiki dulu.", true); return; }
    var blob = buatXlsx(lplpoLembarExcel(s.hasil, s.cache, function (id) { return nilaiAngka(id); }));
    unduhBlob(blob, "LPLPO " + lplpoNamaBulan(s.hasil.bulan) + ".xlsx");
  });

  tPratinjau.addEventListener("click", function () {
    if (!s.hasil) { tampilPesan("Tampilkan laporan dulu.", true); return; }
    var salah = s.hasil.baris.filter(function (b) { return isNaN(nilaiAngka(b.obat.id)); }).length;
    if (salah) { tampilPesan(salah + " isian permintaan bukan angka. Perbaiki dulu.", true); return; }
    var lembar = lplpoLembarExcel(s.hasil, s.cache, function (id) { return nilaiAngka(id); })[0];
    bukaPreviewKertas({ judul: "LPLPO " + lplpoNamaBulan(s.hasil.bulan), lembar: lembar, jenis: "bulanan", bulan: s.hasil.bulanMinta,
      tanggal: s.hasil.bulanMinta + "-01", pengaturan: s.cache.pengaturan });
  });
  tTampil.addEventListener("click", function () { muat(); });
  tMuat.addEventListener("click", function () { lplpoBuangCache(); s.cache = null; muat(); });
  inpBulan.addEventListener("keydown", function (e) { if (e.key === "Enter") muat(); });
  var timerCari = null;
  inpCari.addEventListener("input", function () {
    clearTimeout(timerCari);
    timerCari = setTimeout(function () { s.cari = inpCari.value; if (s.hasil) gambar(); }, 200);
  });
  cbMinta.addEventListener("change", function () { s.hanyaMinta = cbMinta.checked; if (s.hasil) gambar(); });

  muat();
}

// ---------- Susunan file Excel ----------
function lplpoLembarExcel(r, c, ambilPermintaan) {
  var p = c.pengaturan;
  var G = function (v, g) { return { v: v, g: g }; };
  var kolomHeader = ["NO", "NAMA OBAT", "KODE", "SEDIAAN / SATUAN", "STOK AWAL", "PENERIMAAN", "RERATA / BULAN", "PENGELUARAN", "SISA STOK",
    "TINGKAT KECUKUPAN", "PERMINTAAN", "PEMBERIAN", "ED", "BATCH", "KET"];
  var baris = [];
  baris.push([G("LAPORAN PEMAKAIAN DAN LEMBAR PERMINTAAN OBAT", "judul")]);
  baris.push([]);
  baris.push([G("Puskesmas", "tebal"), null, G(p.namaPuskesmas, "biasa")]);
  baris.push([G("Jumlah Pustu", "tebal"), null, G(p.jumlahPustu ? Number(p.jumlahPustu) || p.jumlahPustu : "", "biasa")]);
  baris.push([G("Jumlah Bidan Desa", "tebal"), null, G(p.jumlahBidanDesa ? Number(p.jumlahBidanDesa) || p.jumlahBidanDesa : "", "biasa")]);
  baris.push([G("Laporan Pemakaian (Bulan)", "tebal"), null, G(lplpoNamaBulan(r.bulan), "biasa")]);
  baris.push([G("Laporan Permintaan (Bulan)", "tebal"), null, G(lplpoNamaBulan(r.bulanMinta), "biasa")]);
  baris.push([]);
  var barisHeader = baris.length + 1;
  baris.push(kolomHeader.map(function (j) { return G(j, "header"); }));
  baris.push(["", "1", "", "2", "3", "4", "5", "6", "7=(3+4)-6-13", "8", "9", "10", "11", "12", "13"].map(function (j) {
    return G(j, "tengah");
  }));
  var gabung = ["A1:O1"];
  r.bagian.forEach(function (g) {
    var nomorBaris = baris.length + 1;
    baris.push([G(g.romawi, "bagian"), G(g.kategori.nama || "", "bagian")].concat(kolomHeader.slice(2).map(function () { return G("", "bagian"); })));
    gabung.push("B" + nomorBaris + ":O" + nomorBaris);
    g.baris.forEach(function (b, i) {
      var minta = ambilPermintaan(b.obat.id);
      baris.push([
        G(i + 1, "tengah"), G(b.obat.nama_lplpo || b.obat.nama_utama || "", "bungkus"), G(b.obat.kode || "", "teks"), G(b.obat.satuan || "", "teks"),
        G(b.stokAwal, "angka"), G(b.penerimaan, "angka"), G(Math.round(b.rerata * 10) / 10, "angka1"), G(b.pengeluaran, "angka"),
        G(b.sisa, "angka"), G(b.rerata > 0 ? Math.round(b.kecukupan * 10) / 10 : 0, "angka1"),
        G(minta > 0 ? minta : "", "angka"), G("", "angka"), G("", "teks"), G("", "teks"), G(b.ket || "", "angka")
      ]);
    });
  });
  var lembar1 = {
    nama: "LPLPO " + lplpoNamaBulan(r.bulan).split(" ")[0],
    kolom: [5, 46, 9, 14, 11, 13, 12, 14, 11, 13, 13, 13, 10, 12, 8],
    baris: baris, gabung: gabung, bekuBaris: barisHeader + 1, bekuKolom: 2, cetakUlang: [barisHeader, barisHeader + 1]
  };

  // Lembar 2: rekap pengeluaran per unit (seperti tabel di kanan sheet Excel)
  var unitAda = {};
  r.baris.forEach(function (b) { Object.keys(b.perUnit).forEach(function (u) { unitAda[u] = true; }); });
  var unitKol = c.unit.filter(function (u) { return unitAda[u.id]; });
  unitKol.sort(function (a, b) {
    var na = a.kategori_unit === "non_reguler" ? 1 : 0, nb = b.kategori_unit === "non_reguler" ? 1 : 0;
    if (na !== nb) return na - nb;
    return (a.nama || "").localeCompare(b.nama || "");
  });
  var h2 = [G("NAMA OBAT", "header"), G("KODE", "header")]
    .concat(unitKol.map(function (u) { return G(u.nama, "header"); }))
    .concat([G("TOTAL PEMAKAIAN", "header"), G("SISA STOK", "header")]);
  var b2 = [
    [G("REKAP PENGELUARAN OBAT-OBATAN", "judul")],
    [G("Gudang Obat Puskesmas " + (p.namaPuskesmas || ""), "tebal")],
    [G("Bulan " + lplpoNamaBulan(r.bulan), "tebal")],
    [],
    h2
  ];
  r.baris.forEach(function (b) {
    if (!b.pengeluaran && !b.ket) return;
    b2.push([G(b.obat.nama_lplpo || b.obat.nama_utama || "", "bungkus"), G(b.obat.kode || "", "teks")]
      .concat(unitKol.map(function (u) { return G(b.perUnit[u.id] || "", "angka"); }))
      .concat([G(b.pengeluaran, "angka"), G(b.sisa, "angka")]));
  });
  var lembar2 = {
    nama: "Rekap pengeluaran",
    kolom: [40, 9].concat(unitKol.map(function () { return 11; })).concat([12, 10]),
    baris: b2, bekuBaris: 5, bekuKolom: 2, cetakUlang: [5, 5]
  };
  return [lembar1, lembar2];
}
