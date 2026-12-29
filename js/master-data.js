// Master data (bagian dari Pengaturan): obat, unit, kategori, tinjau obat, kelompok & variasi


// ---------- Halaman: Master data (hanya baca) ----------
var NAMA_TIPE = { sumber: "Sumber", penerima: "Penerima" };
var NAMA_KATEGORI_UNIT = { reguler: "Reguler", non_reguler: "Non-reguler", luar: "Luar" };


// ---------- Master data: pembantu ubah data ----------
// Tombol Aktif/Nonaktif: simpan langsung ke server, lalu perbarui tampilan tombol di tempat.
function tombolAktifMaster(koleksi, rec) {
  var tombol = el("button", { type: "button", class: "btn btn-garis", style: "min-width:96px" }, "");
  function gambar() {
    tombol.textContent = rec.aktif ? "✓ Aktif" : "Nonaktif";
    tombol.className = "btn " + (rec.aktif ? "btn-hijau-garis" : "btn-garis");
    tombol.setAttribute("aria-pressed", rec.aktif ? "true" : "false");
    tombol.title = rec.aktif ? "Klik untuk menonaktifkan" : "Klik untuk mengaktifkan";
  }
  gambar();
  tombol.addEventListener("click", function () {
    var baru = !rec.aktif;
    tombol.disabled = true;
    LPLPO.ubah(koleksi, rec.id, { aktif: baru }).then(function () {
      rec.aktif = baru;
      tombol.disabled = false;
      gambar();
    }, function (err) {
      tombol.disabled = false;
      if (err && (err.status === 401 || err.status === 403)) return keLogin();
      window.alert("Gagal menyimpan: " + ((err && err.pesan) || "kesalahan tidak diketahui"));
    });
  });
  return tombol;
}

// Formulir ubah satu record master. kolom: [{ kunci, label, jenis: teks|pilih|centang|angka, wajib, opsi: [[nilai,label]], bantuan, baca }]
// baca: true = hanya ditampilkan (tidak bisa diubah). Setelah berhasil, onSimpan() dipanggil.
function bukaModalUbahMaster(judulModal, koleksi, rec, kolom, onSimpan) {
  var overlay = el("div", { class: "modal-overlay", role: "dialog", "aria-modal": "true", "aria-label": judulModal });
  function tutup() { overlay.remove(); }
  tutupBilaKlikLuar(overlay, tutup);
  var kotak = el("div", { class: "modal-kotak" });
  overlay.appendChild(kotak);
  var tombolX = el("button", { type: "button", class: "modal-tutup", "aria-label": "Tutup" }, "✕");
  tombolX.addEventListener("click", tutup);
  kotak.appendChild(el("div", { class: "modal-judul" }, [el("strong", {}, judulModal), tombolX]));

  var pesan = el("p", { class: "pesan", hidden: true });
  var kontrol = {};
  var baris = [pesan];
  kolom.forEach(function (k, i) {
    var id = "mm-" + i;
    var nilai = rec[k.kunci];
    var inp;
    if (k.baca) {
      inp = el("div", { class: "pudar" }, String(nilai === undefined || nilai === null || nilai === "" ? "-" : (k.tampil ? k.tampil(nilai) : nilai)));
    } else if (k.jenis === "pilih") {
      inp = el("select", { id: id, class: "mob-inp" }, k.opsi.map(function (o) {
        var op = el("option", { value: o[0] }, o[1]);
        if (String(o[0]) === String(nilai || "")) op.selected = true;
        return op;
      }));
    } else if (k.jenis === "pilih_baru") {
      // Pilihan dari daftar yang ada + "Tulis bagian baru..." (kolom teks muncul bila dipilih)
      var ada = k.opsi.slice();
      var sekarang = nilai === undefined || nilai === null ? "" : String(nilai);
      if (sekarang && ada.indexOf(sekarang) < 0) ada.push(sekarang);
      inp = el("select", { id: id, class: "mob-inp" }, [el("option", { value: "" }, "(kosong)")].concat(
        ada.map(function (o) { var op = el("option", { value: o }, o); if (o === sekarang) op.selected = true; return op; }),
        [el("option", { value: "__baru__" }, "Tulis baru...")]
      ));
      var tulis = el("input", { type: "text", class: "mob-inp", autocomplete: "off", hidden: true, placeholder: k.contohBaru || "Nama baru, mis. PROGRAM GIZI", "aria-label": k.label + " (baru)" });
      inp.addEventListener("change", function () { tulis.hidden = inp.value !== "__baru__"; if (!tulis.hidden) tulis.focus(); });
      kontrol[k.kunci + "__baru"] = tulis;
    } else if (k.jenis === "centang") {
      inp = el("input", { type: "checkbox", id: id });
      inp.checked = !!nilai;
    } else if (k.jenis === "angka") {
      // Angka opsional: kosong atau 0 = tidak diisi
      inp = el("input", { type: "text", id: id, class: "mob-inp", autocomplete: "off", inputmode: "decimal" });
      inp.value = nilai ? String(nilai) : "";
    } else {
      inp = el("input", { type: "text", id: id, class: "mob-inp", autocomplete: "off" });
      inp.value = nilai === undefined || nilai === null ? "" : String(nilai);
    }
    kontrol[k.kunci] = inp;
    var anak = [el("label", { "for": id }, k.label + (k.wajib ? " *" : "")), inp];
    if (kontrol[k.kunci + "__baru"]) anak.push(kontrol[k.kunci + "__baru"]);
    if (k.bantuan) anak.push(el("div", { class: "pudar", style: "font-size:12px" }, k.bantuan));
    baris.push(el("div", { class: "field" }, anak));
  });

  var tombolSimpan = el("button", { type: "button", class: "btn btn-hijau" }, "Simpan");
  var tombolBatal = el("button", { type: "button", class: "btn btn-garis" }, "Batal");
  tombolBatal.addEventListener("click", tutup);
  baris.push(el("div", { class: "mob-aksi", style: "gap:8px" }, [tombolBatal, tombolSimpan]));
  kotak.appendChild(el("div", { class: "mob-form" }, baris));
  document.body.appendChild(overlay);

  tombolSimpan.addEventListener("click", function () {
    var data = {};
    for (var i = 0; i < kolom.length; i++) {
      var k = kolom[i];
      if (k.baca) continue;
      var el1 = kontrol[k.kunci];
      var v = k.jenis === "centang" ? el1.checked : el1.value.trim();
      if (k.jenis === "pilih_baru" && v === "__baru__") {
        v = kontrol[k.kunci + "__baru"].value.trim();
        v = k.huruf === "kecil" ? v.toLowerCase() : v.toUpperCase();
        if (!v) { pesan.textContent = "Tulis nama " + k.label.toLowerCase() + " yang baru."; pesan.hidden = false; kontrol[k.kunci + "__baru"].focus(); return; }
      }
      if (k.jenis === "angka") {
        var angka = v === "" ? 0 : Number(v.replace(",", "."));
        if (!isFinite(angka) || angka < 0) {
          pesan.textContent = k.label + " harus berupa angka (boleh dikosongkan).";
          pesan.hidden = false;
          el1.focus();
          return;
        }
        v = angka;
      }
      if (k.wajib && v === "") {
        pesan.textContent = k.label + " wajib diisi.";
        pesan.hidden = false;
        el1.focus();
        return;
      }
      data[k.kunci] = v;
    }
    tombolSimpan.disabled = true;
    tombolSimpan.textContent = "Menyimpan...";
    pesan.hidden = true;
    LPLPO.ubah(koleksi, rec.id, data).then(function () {
      tutup();
      if (onSimpan) onSimpan();
    }, function (err) {
      if (err && (err.status === 401 || err.status === 403)) { tutup(); return keLogin(); }
      tombolSimpan.disabled = false;
      tombolSimpan.textContent = "Simpan";
      pesan.textContent = "Gagal menyimpan: " + ((err && err.pesan) || "kesalahan tidak diketahui");
      pesan.hidden = false;
    });
  });
  var pertama = kolom.length ? kontrol[kolom.filter(function (k) { return !k.baca; })[0].kunci] : null;
  if (pertama) pertama.focus();
}

function daftarObat(area) {
  var s = { hal: 1, teks: "", kat: "", status: "aktif", urut: "kode", seri: 0, timer: null };
  var daftarKategoriObat = []; // diisi dari server, dipakai di formulir ubah
  var daftarGolongan = ["tablet", "sirup", "infus", "injeksi", "luar", "alkes", "reagen", "narkotika", "psikotropika"]; // pilihan field golongan di PocketBase + yang sudah dipakai di data
  var daftarBagian = [];       // nama bagian LPLPO yang sudah ada, urut seperti di laporan

  var cari = el("input", { type: "search", class: "cari", id: "cari-obat", placeholder: "Cari nama atau kode obat", autocomplete: "off" });
  var pilKat = el("select", { class: "pilih", id: "pilih-kategori" }, [el("option", { value: "" }, "Semua kategori")]);
  var pilStatus = el("select", { class: "pilih", id: "pilih-status" }, [
    el("option", { value: "aktif" }, "Obat aktif"),
    el("option", { value: "nonaktif" }, "Obat nonaktif"),
    el("option", { value: "" }, "Semua status"),
    el("option", { value: "sembunyi" }, "Tersembunyi")
  ]);
  var pilUrut = el("select", { class: "pilih", id: "pilih-urut" }, [
    el("option", { value: "kode" }, "Urut: Kode"),
    el("option", { value: "nama_utama" }, "Urut: Nama"),
    el("option", { value: "kategori.urutan,posisi" }, "Urut: Kategori (seperti LPLPO)"),
    el("option", { value: "-aktif,kode" }, "Urut: Aktif dulu"),
    el("option", { value: "aktif,kode" }, "Urut: Nonaktif dulu")
  ]);
  var alat = el("div", { class: "alat" }, [
    el("label", { class: "sr-only", "for": "cari-obat" }, "Cari obat"), cari,
    el("label", { class: "sr-only", "for": "pilih-kategori" }, "Kategori"), pilKat,
    el("label", { class: "sr-only", "for": "pilih-status" }, "Status"), pilStatus,
    el("label", { class: "sr-only", "for": "pilih-urut" }, "Urutan"), pilUrut
  ]);
  // Tambah obat baru tanpa stok (tidak membuat batch maupun mutasi); modal yang sama dengan di Penerimaan
  var btnTambah = el("button", { type: "button", class: "btn btn-utama" }, "+ Tambah obat");
  var pesanTambah = el("p", { class: "pesan", hidden: true, "aria-live": "polite" });
  alat.appendChild(btnTambah);
  var btnImpor = el("button", { type: "button", class: "btn btn-garis" }, "Isi massal (Excel)");
  btnImpor.addEventListener("click", function () { bukaImporObat(function () { muat(); }); });
  alat.appendChild(btnImpor);
  btnTambah.addEventListener("click", function () {
    btnTambah.disabled = true;
    fetchSemua("daftar_obat", { sort: "kode", expand: "kategori" }).then(function (semua) {
      btnTambah.disabled = false;
      buatModalObatBaru(semua, function (o) {
        pesanTambah.textContent = "Obat " + (o.nama_utama || "") + " (" + (o.kode || "") + ") ditambahkan tanpa stok. Stok awal dicatat lewat Penerimaan.";
        pesanTambah.className = "pesan"; pesanTambah.hidden = false;
        muat();
      });
    }, function (err) {
      btnTambah.disabled = false;
      pesanTambah.textContent = (err && err.pesan) || "Gagal memuat daftar obat.";
      pesanTambah.className = "pesan galat"; pesanTambah.hidden = false;
    });
  });
  var hasil = el("div", { class: "batas-dalam", "aria-live": "polite" });
  area.appendChild(alat);
  area.appendChild(pesanTambah);
  area.appendChild(hasil);

  // Daftar kategori untuk pilihan filter. Kalau gagal, filter kategori tetap berisi "Semua".
  LPLPO.daftar("kategori", { perPage: 100, sort: "urutan" }).then(function (d) {
    d.items.forEach(function (k) {
      daftarKategoriObat.push(k);
      pilKat.appendChild(el("option", { value: k.id }, (k.kode ? k.kode + " - " : "") + k.nama));
    });
  }, function () {});

  // Bagian LPLPO yang sudah dipakai, berurutan menurut urutan_lplpo (judul bagian muncul sekali per bagian).
  function muatBagian() {
    return fetchSemua("daftar_obat", { filter: 'bagian_lplpo != ""', sort: "urutan_lplpo" }).then(function (semua) {
      var lihat = {}, hasil = [];
      semua.forEach(function (o) {
        var b = String(o.bagian_lplpo || "").trim();
        if (b && !lihat[b]) { lihat[b] = 1; hasil.push(b); }
      });
      daftarBagian = hasil;
    }, function () {});
  }
  muatBagian();

  function muatGolongan() {
    return fetchSemua("daftar_obat", { filter: 'golongan != ""' }).then(function (semua) {
      semua.forEach(function (o) {
        var g = String(o.golongan || "").trim();
        if (g && daftarGolongan.indexOf(g) < 0) daftarGolongan.push(g);
      });
    }, function () {});
  }
  muatGolongan();

  function saring() {
    var f = [];
    var t = s.teks.replace(/["\\]/g, "").trim();
    if (t) {
      f.push('(nama_utama ~ "' + t + '" || kode ~ "' + t + '" || nama_alias ~ "' + t + '" || nama_lplpo ~ "' + t + '")');
    }
    if (s.kat) f.push('kategori = "' + s.kat.replace(/["\\]/g, "") + '"');
    if (s.status === "aktif") f.push("aktif = true");
    if (s.status === "nonaktif") f.push("aktif = false");
    if (s.status === "sembunyi") f.push("sembunyi_lplpo = true");
    return f.join(" && ");
  }

  function gambar(d) {
    hasil.textContent = "";
    if (!d.items.length) {
      hasil.appendChild(el("section", { class: "panel" }, [
        el("p", { style: "margin:0" }, "Tidak ada obat yang cocok. Ubah kata kunci atau filter.")
      ]));
      return;
    }
    var kolom = [
      { judul: "Nama obat", utama: true, isi: function (b) {
        return b.sembunyi_lplpo ? [b.nama_utama + " ", el("span", { class: "lencana netral lencana-kecil", title: "Obat ini tidak tampil di halaman LPLPO" }, "Tersembunyi")] : b.nama_utama;
      } },
      { judul: "Kode", isi: function (b) { return b.kode; } },
      { judul: "Kategori", isi: function (b) { return lencanaKategori(b.expand && b.expand.kategori); } },
      { judul: "Satuan", isi: function (b) { return b.satuan; } },
      { judul: "Status", isi: function (b) { return tombolAktifMaster("daftar_obat", b); } },
      { judul: "Ubah", isi: function (b) {
        var t = el("button", { type: "button", class: "btn btn-garis" }, "Ubah");
        t.addEventListener("click", function () { ubahObat(b); });
        return t;
      } }
    ];
    hasil.appendChild(el("div", { class: "daftar" }, [buatTabel(kolom, d.items)]));

    var awal = (d.page - 1) * d.perPage + 1;
    var akhir = awal + d.items.length - 1;
    var sebelum = el("button", { type: "button", class: "btn btn-garis" }, "Sebelumnya");
    var sesudah = el("button", { type: "button", class: "btn btn-garis" }, "Berikutnya");
    if (d.page <= 1) sebelum.disabled = true;
    if (d.page >= d.totalPages) sesudah.disabled = true;
    sebelum.addEventListener("click", function () { s.hal--; muat(); window.scrollTo(0, 0); });
    sesudah.addEventListener("click", function () { s.hal++; muat(); window.scrollTo(0, 0); });
    hasil.appendChild(el("div", { class: "pager" }, [
      el("span", { class: "info" }, "Menampilkan " + formatAngka(awal) + "-" + formatAngka(akhir) + " dari " + formatAngka(d.totalItems)),
      el("div", { class: "tombol" }, [sebelum, sesudah])
    ]));
  }

  function ubahObat(b) {
    bukaModalUbahMaster("Ubah obat " + (b.kode || ""), "daftar_obat", b, [
      { kunci: "kode", label: "Kode", baca: true },
      { kunci: "nama_utama", label: "Nama utama", jenis: "teks", wajib: true, bantuan: "Nama di tampilan sehari-hari." },
      { kunci: "nama_lplpo", label: "Nama LPLPO", jenis: "teks", bantuan: "Nama resmi untuk laporan LPLPO." },
      { kunci: "nama_alias", label: "Nama alias", jenis: "teks", bantuan: "Nama lain/ lama, pisahkan dengan tanda | (dipakai untuk pencarian)." },
      { kunci: "satuan", label: "Satuan", jenis: "teks", wajib: true },
      { kunci: "kategori", label: "Kategori", jenis: "pilih", wajib: true,
        opsi: daftarKategoriObat.map(function (k) { return [k.id, (k.kode ? k.kode + " - " : "") + k.nama]; }),
        bantuan: "Kode obat tidak ikut berubah bila kategori diganti." },
      { kunci: "golongan", label: "Golongan / rak", jenis: "pilih_baru", huruf: "kecil", opsi: daftarGolongan, contohBaru: "Nama baru, mis. sirup",
        bantuan: "Dipakai untuk mengelompokkan tampilan Stockopname per rak. Kosong = Tanpa golongan. Pilihan baru harus ditambahkan dulu di PocketBase (field golongan → Values) bila field-nya berjenis select." },
      { kunci: "satuan_kemasan", label: "Satuan kemasan IFK (LPLPO)", jenis: "angka",
        bantuan: "Kemasan dari IFK: saran permintaan LPLPO dibulatkan ke atas per kelipatan ini (mis. 100 = per box 100). Kosong = bilangan bulat." },
      { kunci: "kelipatan_unit", label: "Kelipatan permintaan unit", jenis: "angka",
        bantuan: "Kelipatan yang boleh diminta unit (mis. 10 = per strip). Kosong = bebas. Belum membatasi form permintaan; baru disimpan." },
      { kunci: "rerata_manual", label: "Rerata/Bulan manual (LPLPO)", jenis: "angka",
        bantuan: "Kosong = dihitung otomatis dari pengeluaran beberapa bulan terakhir. Isi bila mau memakai angka sendiri." },
      { kunci: "bagian_lplpo", label: "Bagian di LPLPO", jenis: "pilih_baru", opsi: daftarBagian,
        bantuan: "Judul bagian pada laporan LPLPO. Pilih dari yang ada; bagian baru hanya bila memang perlu." },
      { kunci: "urutan_lplpo", label: "Urutan di LPLPO", jenis: "angka",
        bantuan: "Nomor urut di laporan LPLPO. Boleh desimal untuk menyisipkan, mis. 12,5 = di antara urutan 12 dan 13. Kosong = masuk bagian Belum diurutkan." },
      { kunci: "sembunyi_lplpo", label: "Sembunyikan dari LPLPO", jenis: "centang",
        bantuan: "Dicentang = obat ini tidak muncul di halaman LPLPO." },
      { kunci: "catatan", label: "Catatan", jenis: "teks" }
    ], muat);
  }

  function muat() {
    var nomor = ++s.seri; // jawaban lama yang datang terlambat diabaikan
    hasil.textContent = "";
    hasil.appendChild(el("p", { class: "status-koneksi" }, "Memuat data..."));
    // Di HP tiap obat menjadi kartu tinggi, jadi halaman dibuat lebih pendek.
    var perHalaman = window.matchMedia("(max-width: 720px)").matches ? 15 : 50;
    LPLPO.daftar("daftar_obat", { page: s.hal, perPage: perHalaman, sort: s.urut, expand: "kategori", filter: saring() }).then(
      function (d) { if (nomor === s.seri) gambar(d); },
      function (err) { if (nomor === s.seri) tanganiGalat(err, muat, hasil); }
    );
  }

  cari.addEventListener("input", function () {
    clearTimeout(s.timer);
    s.timer = setTimeout(function () { s.teks = cari.value; s.hal = 1; muat(); }, 300);
  });
  pilKat.addEventListener("change", function () { s.kat = pilKat.value; s.hal = 1; muat(); });
  pilStatus.addEventListener("change", function () { s.status = pilStatus.value; s.hal = 1; muat(); });
  pilUrut.addEventListener("change", function () { s.urut = pilUrut.value; s.hal = 1; muat(); });

  // Dibuka dari tautan (mis. ikon di kartu stok): #/pengaturan/obat?kode=A-001 → cari kode itu dan buka formulirnya.
  var kodeTujuan = (bacaQueryHash().kode || "").replace(/["\\]/g, "").trim();
  if (kodeTujuan) {
    cari.value = kodeTujuan; s.teks = kodeTujuan; s.status = ""; pilStatus.value = "";
    LPLPO.daftar("daftar_obat", { perPage: 1, filter: 'kode = "' + kodeTujuan + '"' }).then(function (d) {
      if (d.items && d.items[0]) ubahObat(d.items[0]);
    }, function () {});
  }
  muat();
}

// ---------- Master data: tinjau obat yang mungkin perlu dinonaktifkan ----------
// Kandidat: obat aktif, stok sistem tepat 0, dan tidak ada mutasi dalam N bulan terakhir (bawaan 24).
// Tidak ada penonaktifan otomatis: Amel memilih sendiri, dan obat bisa diaktifkan lagi kapan saja.
function tinjauObat(area) {
  var bulan = 24;
  try { var b0 = parseInt(localStorage.getItem("lplpo_tinjau_bulan"), 10); if (b0 > 0) bulan = b0; } catch (e) {}
  var data = null;          // { obat: [...], terakhir: { obatId: "YYYY-MM-DD" } }
  var terpilih = {};        // obatId -> true

  var inpBulan = el("input", { type: "number", min: "1", max: "120", step: "1", class: "mob-inp", id: "tinjau-bulan", style: "width:90px" });
  inpBulan.value = String(bulan);
  var pesan = el("p", { class: "pesan", hidden: true });
  var hasil = el("div", { "aria-live": "polite" });
  area.appendChild(el("p", { class: "pudar", style: "margin:0 0 8px" },
    "Obat aktif yang stok sistemnya 0 dan tidak punya mutasi dalam beberapa bulan terakhir. Obat bersaldo minus atau yang masih ada stoknya tidak ikut. Tidak ada yang dinonaktifkan otomatis; centang lalu tekan tombol."));
  area.appendChild(el("div", { class: "alat", style: "align-items:center; margin-bottom:8px" }, [
    el("label", { "for": "tinjau-bulan" }, "Tanpa mutasi dalam"), inpBulan, el("span", {}, "bulan terakhir")
  ]));
  area.appendChild(pesan);
  area.appendChild(hasil);

  function batasTanggal() {
    var d = new Date();
    d.setMonth(d.getMonth() - bulan);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function kandidat() {
    var batas = batasTanggal();
    return data.obat.filter(function (o) {
      if (!o.aktif) return false;
      var stok = (o.stok_sistem === null || o.stok_sistem === undefined) ? 0 : Number(o.stok_sistem);
      if (stok !== 0) return false;
      var t = data.terakhir[o.id];
      return !t || t < batas;
    });
  }

  function gambar() {
    hasil.textContent = "";
    var daftar = kandidat();
    // Buang pilihan yang sudah tidak ada di daftar
    Object.keys(terpilih).forEach(function (id) {
      if (!daftar.some(function (o) { return o.id === id; })) delete terpilih[id];
    });
    var nPilih = Object.keys(terpilih).length;
    if (!daftar.length) {
      hasil.appendChild(el("section", { class: "panel" }, [
        el("p", { style: "margin:0" }, "Tidak ada obat yang memenuhi syarat. Coba perkecil jumlah bulan.")
      ]));
      return;
    }
    var kolom = [
      { judul: "Pilih", isi: function (o) {
        var cb = el("input", { type: "checkbox", "aria-label": "Pilih " + (o.nama_utama || o.kode) });
        cb.checked = !!terpilih[o.id];
        cb.addEventListener("change", function () {
          if (cb.checked) terpilih[o.id] = true; else delete terpilih[o.id];
          perbaruiTombol();
        });
        return cb;
      } },
      { judul: "Nama obat", utama: true, isi: function (o) { return o.nama_utama; } },
      { judul: "Kode", isi: function (o) { return o.kode; } },
      { judul: "Kategori", isi: function (o) { return lencanaKategori(o.expand && o.expand.kategori); } },
      { judul: "Mutasi terakhir", csv: { judul: ["Mutasi terakhir"], nilai: function (o) { return [csvTgl(data.terakhir[o.id])]; } }, isi: function (o) {
        var t = data.terakhir[o.id];
        return t ? formatTglPendek(t) : "Belum pernah";
      } },
      { judul: "Kartu stok", isi: function (o) { return el("a", { href: "#/stok/obat/" + o.id }, "Lihat"); } }
    ];
    var tombolSemua = el("button", { type: "button", class: "btn btn-garis" }, "Pilih semua");
    tombolSemua.addEventListener("click", function () {
      var semua = daftar.every(function (o) { return terpilih[o.id]; });
      daftar.forEach(function (o) { if (semua) delete terpilih[o.id]; else terpilih[o.id] = true; });
      gambar();
    });
    var tombolNonaktif = el("button", { type: "button", class: "btn btn-bahaya" }, "");
    function perbaruiTombol() {
      var n = Object.keys(terpilih).length;
      tombolNonaktif.textContent = "Nonaktifkan yang dipilih (" + n + ")";
      tombolNonaktif.disabled = n === 0;
    }
    perbaruiTombol();
    tombolNonaktif.addEventListener("click", function () {
      var ids = Object.keys(terpilih);
      if (!ids.length) return;
      if (!window.confirm("Nonaktifkan " + ids.length + " obat?\n\nObat tetap tersimpan dan bisa diaktifkan lagi di Master data.")) return;
      tombolNonaktif.disabled = true;
      tombolSemua.disabled = true;
      var selesai = 0;
      pesan.hidden = false;
      pesan.textContent = "Menonaktifkan 0 / " + ids.length + "...";
      antrianSeri(ids.map(function (id) {
        return function () {
          return LPLPO.ubah("daftar_obat", id, { aktif: false }).then(function () {
            selesai++;
            data.obat.forEach(function (o) { if (o.id === id) o.aktif = false; });
            delete terpilih[id];
            pesan.textContent = "Menonaktifkan " + selesai + " / " + ids.length + "...";
          });
        };
      })).then(function () {
        pesan.textContent = selesai + " obat dinonaktifkan.";
        gambar();
      }, function (err) {
        if (err && (err.status === 401 || err.status === 403)) return keLogin();
        pesan.textContent = "Berhenti setelah " + selesai + " obat: " + ((err && err.pesan) || "kesalahan tidak diketahui");
        gambar();
      });
    });

    hasil.appendChild(el("div", { class: "bilah-simpan", style: "padding-bottom:8px" }, [
      el("strong", {}, formatAngka(daftar.length) + " obat kandidat"), tombolSemua, tombolNonaktif
    ]));
    hasil.appendChild(el("div", { class: "daftar" }, [buatTabel(kolom, daftar)]));
  }

  inpBulan.addEventListener("change", function () {
    var n = parseInt(inpBulan.value, 10);
    if (!(n > 0)) { inpBulan.value = String(bulan); return; }
    bulan = n;
    try { localStorage.setItem("lplpo_tinjau_bulan", String(n)); } catch (e) {}
    if (data) gambar();
  });

  function muat() {
    hasil.textContent = "";
    hasil.appendChild(el("p", { class: "status-koneksi" }, "Memuat obat dan seluruh riwayat mutasi (bisa beberapa detik)..."));
    Promise.all([
      fetchSemua("daftar_obat", { filter: "aktif = true", sort: "kode", expand: "kategori" }),
      fetchSemua("mutasi", { sort: "tanggal", fields: "id,obat,tanggal" })
    ]).then(function (h) {
      var terakhir = {};
      h[1].forEach(function (m) {
        var t = (m.tanggal || "").slice(0, 10);
        if (!t || !m.obat) return;
        if (!terakhir[m.obat] || t > terakhir[m.obat]) terakhir[m.obat] = t;
      });
      data = { obat: h[0], terakhir: terakhir };
      gambar();
    }, function (err) { tanganiGalat(err, muat, hasil); });
  }
  muat();
}

// ---------- Master data: kelompok (barang sama) & variasi (barang serumpun) ----------
// kelompok = tingkat "sama": barang yang sama tapi beda record/kategori (stok akan digabung).
// variasi  = tingkat "variasi": beda ukuran/kekuatan/merek; hanya dipakai sebagai saran bila stok habis.
// Alat ini hanya mengisi field daftar_obat.kelompok / daftar_obat.variasi; tidak mengubah stok atau mutasi.
var SATUAN_UKUR = "mg|mcg|g|gr|ml|l|iu|ui|cc|mm|cm|%";
function normNamaKelompok(s, mode) {
  s = String(s || "").toLowerCase();
  s = s.replace(/\([^)]*\)/g, " ");
  s = s.replace(new RegExp("(\\d)\\s*(" + SATUAN_UKUR + ")", "g"), "$1$2");
  if (mode === "variasi") {
    s = s.replace(new RegExp("\\d+([.,]\\d+)?(" + SATUAN_UKUR + ")?(\\s*/\\s*\\d+([.,]\\d+)?(" + SATUAN_UKUR + ")?)*", "g"), " ");
    s = s.replace(/\b(xxs|xs|s|m|l|xl|xxl)\b/g, " ");
    s = s.replace(/\b(tab|tablet|tabs|kaplet|kapsul|kap|caps|sirup|syrup|sir|injeksi|inj|ampul|amp|vial|salep|krim|cream|tetes|drop|supp|suppositoria)\b/g, " ");
  } else {
    s = s.replace(/\b(tab|tablet)\b/g, " ");
  }
  return s.replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}
// Kumpulkan obat yang namanya sama setelah dinormalkan (nama_utama atau nama_lplpo) menjadi calon kelompok.
function carikembarObat(daftar, mode) {
  var induk = {};
  function cari(x) { while (induk[x] !== x) { induk[x] = induk[induk[x]]; x = induk[x]; } return x; }
  daftar.forEach(function (o) { induk[o.id] = o.id; });
  var peta = {};
  daftar.forEach(function (o) {
    [o.nama_utama, o.nama_lplpo].forEach(function (n) {
      var k = normNamaKelompok(n, mode);
      if (!k || (mode === "variasi" && k.length < 4)) return;
      if (peta[k]) induk[cari(o.id)] = cari(peta[k]); else peta[k] = o.id;
    });
  });
  var gr = {};
  daftar.forEach(function (o) { var r = cari(o.id); (gr[r] = gr[r] || []).push(o); });
  return Object.keys(gr).map(function (k) { return gr[k]; }).filter(function (g) {
    if (g.length < 2) return false;
    if (mode === "variasi") {
      // Nama persis sama = urusan "kelompok", bukan variasi
      var k0 = normNamaKelompok(g[0].nama_utama, "sama");
      return !g.every(function (o) { return normNamaKelompok(o.nama_utama, "sama") === k0; });
    }
    return true;
  });
}

function kelompokObat(area) {
  var mode = "sama";
  var data = null;          // { obat: [...], kel: [...] }
  var NAMA_MODE = { sama: "Kelompok", variasi: "Variasi" };
  var tombolMode = {};
  var pesan = el("p", { class: "pesan", hidden: true });
  var isiMode = el("div", {});

  function bidang() { return mode === "sama" ? "kelompok" : "variasi"; }
  function tampilPesan(t, galat) {
    pesan.hidden = !t;
    pesan.textContent = t || "";
    pesan.className = "pesan" + (galat ? " galat" : " info");
  }
  function tanganiErr(err) {
    if (err && (err.status === 401 || err.status === 403)) return keLogin();
    tampilPesan("Gagal menyimpan: " + ((err && err.pesan) || "kesalahan tidak diketahui"), true);
  }
  function kunciAbaikan() { return "lplpo_kelompok_abaikan_" + mode; }
  function bacaAbaikan() {
    try { return JSON.parse(localStorage.getItem(kunciAbaikan()) || "[]"); } catch (e) { return []; }
  }
  function simpanAbaikan(arr) {
    try { localStorage.setItem(kunciAbaikan(), JSON.stringify(arr)); } catch (e) {}
  }
  function kunciGrup(g) { return g.map(function (o) { return o.id; }).sort().join(","); }
  function kelDari(id) {
    for (var i = 0; i < data.kel.length; i++) if (data.kel[i].id === id) return data.kel[i];
    return null;
  }
  function anggotaDari(kelId) {
    return data.obat.filter(function (o) { return o[bidang()] === kelId; });
  }
  function stokTeks(o) {
    var s = (o.stok_sistem === null || o.stok_sistem === undefined) ? 0 : Number(o.stok_sistem);
    return formatAngka(s) + " " + (o.satuan || "");
  }
  function barisObat(o, tambahan) {
    var kat = o.expand && o.expand.kategori;
    var isiBaris = [
      el("strong", {}, o.nama_utama || o.kode),
      el("span", { class: "pudar" }, " " + (o.kode || "") + " · "),
      kat ? lencanaKategori(kat) : "",
      el("span", { class: "pudar" }, " · stok " + stokTeks(o) + (o.aktif === false ? " · nonaktif" : ""))
    ];
    if (tambahan) isiBaris.push(tambahan);
    return el("div", { style: "display:flex; flex-wrap:wrap; gap:6px; align-items:center; padding:4px 0" }, isiBaris);
  }

  // Isi field relasi untuk beberapa obat satu per satu; kelId kosong = lepas.
  function isiRelasi(ids, kelId) {
    var f = bidang();
    var selesai = 0;
    return antrianSeri(ids.map(function (id) {
      return function () {
        var d = {}; d[f] = kelId || "";
        return LPLPO.ubah("daftar_obat", id, d).then(function () {
          selesai++;
          data.obat.forEach(function (o) { if (o.id === id) o[f] = kelId || ""; });
          tampilPesan("Menyimpan " + selesai + " / " + ids.length + "...", false);
        });
      };
    }));
  }
  function jadikan(nama, ids, kelId) {
    tampilPesan("Menyimpan...", false);
    var langkah = kelId ? Promise.resolve({ id: kelId })
      : LPLPO.buat("kelompok_obat", { nama: nama, tingkat: mode }).then(function (k) { data.kel.push(k); return k; });
    return langkah.then(function (k) {
      return isiRelasi(ids, k.id).then(function () {
        tampilPesan(ids.length + " obat dimasukkan ke " + NAMA_MODE[mode].toLowerCase() + " \"" + ((kelDari(k.id) || {}).nama || nama) + "\".", false);
        gambarSemua();
      });
    }).then(null, function (err) { tanganiErr(err); gambarSemua(); });
  }

  // ----- Bagian 1: yang sudah dibuat -----
  function gambarYangAda(wadah) {
    var daftar = data.kel.filter(function (k) { return k.tingkat === mode; })
      .sort(function (a, b) { return (a.nama || "").localeCompare(b.nama || ""); });
    wadah.appendChild(el("h3", { style: "margin:16px 0 8px" }, "Sudah dibuat (" + daftar.length + ")"));
    if (!daftar.length) {
      wadah.appendChild(el("p", { class: "pudar", style: "margin:0" }, "Belum ada. Buat dari saran otomatis atau tambah manual di bawah."));
      return;
    }
    daftar.forEach(function (k) {
      var anggota = anggotaDari(k.id);
      var tombolNama = el("button", { type: "button", class: "btn btn-garis" }, "Ubah nama");
      tombolNama.addEventListener("click", function () {
        var baru = window.prompt("Nama " + NAMA_MODE[mode].toLowerCase() + ":", k.nama || "");
        if (baru === null) return;
        baru = baru.trim();
        if (!baru || baru === k.nama) return;
        LPLPO.ubah("kelompok_obat", k.id, { nama: baru }).then(function () { k.nama = baru; gambarSemua(); }, tanganiErr);
      });
      var tombolBubar = el("button", { type: "button", class: "btn btn-bahaya" }, "Bubarkan");
      tombolBubar.addEventListener("click", function () {
        if (!window.confirm("Bubarkan " + NAMA_MODE[mode].toLowerCase() + " \"" + k.nama + "\"?\n\nObat tidak dihapus; hanya dilepas dari pengelompokan ini.")) return;
        tampilPesan("Membubarkan...", false);
        isiRelasi(anggota.map(function (o) { return o.id; }), "").then(function () {
          return hapusRecord("kelompok_obat", k.id);
        }).then(function () {
          data.kel = data.kel.filter(function (x) { return x.id !== k.id; });
          tampilPesan("Dibubarkan.", false);
          gambarSemua();
        }, function (err) { tanganiErr(err); gambarSemua(); });
      });
      var panel = el("section", { class: "panel", style: "margin-bottom:10px" }, [
        el("div", { style: "display:flex; flex-wrap:wrap; gap:8px; align-items:center; justify-content:space-between" }, [
          el("strong", {}, k.nama + " (" + anggota.length + " obat)"),
          el("span", { style: "display:flex; gap:8px" }, [tombolNama, tombolBubar])
        ])
      ]);
      anggota.forEach(function (o) {
        var lepas = el("button", { type: "button", class: "btn btn-garis", style: "margin-left:auto" }, "Lepas");
        lepas.addEventListener("click", function () {
          isiRelasi([o.id], "").then(function () {
            if (!anggotaDari(k.id).length) {
              return hapusRecord("kelompok_obat", k.id).then(function () {
                data.kel = data.kel.filter(function (x) { return x.id !== k.id; });
              });
            }
          }).then(function () { tampilPesan("Dilepas.", false); gambarSemua(); }, function (err) { tanganiErr(err); gambarSemua(); });
        });
        panel.appendChild(barisObat(o, lepas));
      });
      if (!anggota.length) panel.appendChild(el("p", { class: "pudar", style: "margin:6px 0 0" }, "Belum ada anggota."));
      wadah.appendChild(panel);
    });
  }

  // ----- Bagian 2: saran otomatis -----
  function gambarSaran(wadah) {
    var f = bidang();
    var abaikan = bacaAbaikan();
    var kandidat = carikembarObat(data.obat.filter(function (o) { return o.aktif !== false && !o[f]; }), mode)
      .filter(function (g) { return abaikan.indexOf(kunciGrup(g)) === -1; });
    kandidat.sort(function (a, b) {
      function lintas(g) { var s = {}; g.forEach(function (o) { s[o.kategori] = 1; }); return Object.keys(s).length > 1 ? 0 : 1; }
      return lintas(a) - lintas(b) || b.length - a.length;
    });
    wadah.appendChild(el("h3", { style: "margin:16px 0 4px" }, "Saran otomatis (" + kandidat.length + ")"));
    wadah.appendChild(el("p", { class: "pudar", style: "margin:0 0 8px" }, mode === "sama"
      ? "Obat aktif dengan nama sama setelah dinormalkan (huruf besar-kecil, tanda baca, isi kurung, kata tab/tablet diabaikan), belum punya kelompok. Centang yang benar-benar sama."
      : "Obat aktif dengan nama dasar sama tapi angka kekuatan/ukuran atau bentuknya beda, belum punya variasi. Pasangan beda nama (mis. merek vs generik) tidak terdeteksi di sini; pakai tambah manual."));
    if (!kandidat.length) {
      wadah.appendChild(el("p", { class: "pudar", style: "margin:0" }, "Tidak ada saran."));
      return;
    }
    var BATAS = 40;
    kandidat.slice(0, BATAS).forEach(function (g) {
      var cekList = [];
      var inpNama = el("input", { type: "text", class: "mob-inp", style: "min-width:200px; flex:1 1 200px" });
      inpNama.value = (mode === "sama" ? g[0].nama_utama : normNamaKelompok(g[0].nama_utama, "variasi")) || g[0].nama_utama || "";
      if (mode === "variasi") inpNama.value = inpNama.value.replace(/\b\w/g, function (c) { return c.toUpperCase(); });
      var tombolBuat = el("button", { type: "button", class: "btn btn-utama" }, "Jadikan " + NAMA_MODE[mode].toLowerCase());
      var tombolAbai = el("button", { type: "button", class: "btn btn-garis" }, "Bukan kembar");
      var panel = el("section", { class: "panel", style: "margin-bottom:10px" });
      g.forEach(function (o) {
        var cb = el("input", { type: "checkbox", "aria-label": "Pilih " + (o.nama_utama || o.kode) });
        cb.checked = true;
        cekList.push({ cb: cb, o: o });
        panel.appendChild(el("label", { style: "display:flex; gap:8px; align-items:flex-start" }, [cb, barisObat(o)]));
      });
      panel.appendChild(el("div", { style: "display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-top:8px" }, [inpNama, tombolBuat, tombolAbai]));
      tombolBuat.addEventListener("click", function () {
        var ids = cekList.filter(function (c) { return c.cb.checked; }).map(function (c) { return c.o.id; });
        var nama = inpNama.value.trim();
        if (ids.length < 2) { tampilPesan("Pilih minimal dua obat.", true); return; }
        if (!nama) { tampilPesan("Isi nama " + NAMA_MODE[mode].toLowerCase() + " dulu.", true); return; }
        tombolBuat.disabled = true;
        jadikan(nama, ids, "");
      });
      tombolAbai.addEventListener("click", function () {
        var a = bacaAbaikan(); a.push(kunciGrup(g)); simpanAbaikan(a);
        gambarSemua();
      });
      wadah.appendChild(panel);
    });
    if (kandidat.length > BATAS) {
      wadah.appendChild(el("p", { class: "pudar" }, "Menampilkan " + BATAS + " pertama dari " + kandidat.length + ". Setelah ini diproses, sisanya muncul."));
    }
  }

  // ----- Bagian 3: tambah manual -----
  function gambarManual(wadah) {
    var pilihan = [];   // obat terpilih
    var daftarPilih = el("div", {});
    var inpNama = el("input", { type: "text", class: "mob-inp", placeholder: "Nama " + NAMA_MODE[mode].toLowerCase() + " baru", style: "min-width:200px; flex:1 1 200px" });
    var pilKel = el("select", { class: "mob-inp", "aria-label": "Masukkan ke yang sudah ada" });
    var tombolSimpan = el("button", { type: "button", class: "btn btn-utama" }, "Simpan");
    var tombolMode2 = tombolSimpan;

    function isiPilKel() {
      pilKel.textContent = "";
      pilKel.appendChild(el("option", { value: "" }, "— Buat " + NAMA_MODE[mode].toLowerCase() + " baru —"));
      data.kel.filter(function (k) { return k.tingkat === mode; })
        .sort(function (a, b) { return (a.nama || "").localeCompare(b.nama || ""); })
        .forEach(function (k) { pilKel.appendChild(el("option", { value: k.id }, k.nama)); });
    }
    function gambarPilih() {
      daftarPilih.textContent = "";
      if (!pilihan.length) {
        daftarPilih.appendChild(el("p", { class: "pudar", style: "margin:6px 0" }, "Belum ada obat dipilih."));
      }
      pilihan.forEach(function (o) {
        var x = el("button", { type: "button", class: "btn btn-garis", style: "margin-left:auto", "aria-label": "Buang " + (o.nama_utama || o.kode) }, "✕");
        x.addEventListener("click", function () {
          pilihan = pilihan.filter(function (p) { return p.id !== o.id; });
          gambarPilih();
        });
        var ada = o[bidang()] ? kelDari(o[bidang()]) : null;
        daftarPilih.appendChild(barisObat(o, ada
          ? el("span", { class: "pudar" }, " · sekarang di \"" + ada.nama + "\" (akan dipindah)") : null));
        daftarPilih.lastChild.appendChild(x);
      });
      inpNama.hidden = !!pilKel.value;
    }
    isiPilKel();
    pilKel.addEventListener("change", gambarPilih);

    var cari = buatCariObat(data.obat, function (o) {
      if (!pilihan.some(function (p) { return p.id === o.id; })) pilihan.push(o);
      gambarPilih();
    }, { tampilToggleNonaktif: true });

    tombolSimpan.addEventListener("click", function () {
      var kelId = pilKel.value;
      var nama = inpNama.value.trim();
      var minimal = kelId ? 1 : 2;
      if (pilihan.length < minimal) { tampilPesan(kelId ? "Pilih minimal satu obat." : "Pilih minimal dua obat.", true); return; }
      if (!kelId && !nama) { tampilPesan("Isi nama " + NAMA_MODE[mode].toLowerCase() + " dulu.", true); return; }
      tombolSimpan.disabled = true;
      jadikan(nama, pilihan.map(function (o) { return o.id; }), kelId);
    });

    wadah.appendChild(el("h3", { style: "margin:16px 0 4px" }, "Tambah manual"));
    wadah.appendChild(el("p", { class: "pudar", style: "margin:0 0 8px" },
      "Cari obat apa saja (mis. merek dan generik dengan nama berbeda), pilih dua atau lebih, lalu simpan ke " + NAMA_MODE[mode].toLowerCase() + " baru atau yang sudah ada."));
    wadah.appendChild(el("section", { class: "panel" }, [
      cari, daftarPilih,
      el("div", { style: "display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-top:8px" }, [pilKel, inpNama, tombolMode2])
    ]));
    gambarPilih();
  }

  function gambarSemua() {
    isiMode.textContent = "";
    Object.keys(tombolMode).forEach(function (m) {
      tombolMode[m].className = "btn " + (m === mode ? "btn-utama" : "btn-garis");
      tombolMode[m].setAttribute("aria-pressed", m === mode ? "true" : "false");
    });
    gambarYangAda(isiMode);
    gambarSaran(isiMode);
    gambarManual(isiMode);
  }

  area.appendChild(el("p", { class: "pudar", style: "margin:0 0 8px" },
    "Kelompok = barang yang sama tapi beda record/kategori (generik vs buffer, alkohol swab di beberapa kategori). Variasi = barang serumpun beda ukuran/kekuatan/merek (atau merek vs generik); nanti dipakai sebagai saran saat stok yang diminta habis. Keduanya untuk permintaan unit dan perencanaan, bukan untuk manajemen stok: stok tetap dihitung per obat. Satu obat boleh punya kelompok sekaligus variasi. Alat ini tidak mengubah stok maupun mutasi."));
  var barMode = el("div", { class: "alat", style: "gap:8px; margin-bottom:8px" });
  ["sama", "variasi"].forEach(function (m) {
    var t = el("button", { type: "button", class: "btn btn-garis" }, NAMA_MODE[m]);
    t.addEventListener("click", function () { mode = m; tampilPesan("", false); if (data) gambarSemua(); });
    tombolMode[m] = t;
    barMode.appendChild(t);
  });
  area.appendChild(barMode);
  area.appendChild(pesan);
  area.appendChild(isiMode);

  function muat() {
    isiMode.textContent = "";
    isiMode.appendChild(el("p", { class: "status-koneksi" }, "Memuat obat dan kelompok..."));
    Promise.all([
      fetchSemua("daftar_obat", { sort: "kode", expand: "kategori" }),
      fetchSemua("kelompok_obat", { sort: "nama" })
    ]).then(function (h) {
      data = { obat: h[0], kel: h[1] };
      gambarSemua();
    }, function (err) {
      if (err && err.status === 404) {
        isiMode.textContent = "";
        isiMode.appendChild(el("p", { class: "pesan galat" }, "Koleksi kelompok_obat atau field kelompok/variasi belum ada di PocketBase."));
        return;
      }
      tanganiGalat(err, muat, isiMode);
    });
  }
  muat();
}

function daftarUnit(area) {
  function muat() {
    area.textContent = "";
    area.appendChild(el("p", { class: "status-koneksi" }, "Memuat data..."));
    LPLPO.daftar("unit", { perPage: 100, sort: "nama" }).then(function (d) {
      area.textContent = "";
      var kolom = [
        { judul: "Nama unit", utama: true, isi: function (b) { return b.nama; } },
        { judul: "Kode", isi: function (b) { return b.kode; } },
        { judul: "Tipe", isi: function (b) { return NAMA_TIPE[b.tipe] || b.tipe || "-"; } },
        { judul: "Kategori", isi: function (b) { return NAMA_KATEGORI_UNIT[b.kategori_unit] || b.kategori_unit || "-"; } },
        { judul: "Status", isi: function (b) { return tombolAktifMaster("unit", b); } },
        { judul: "Ubah", isi: function (b) {
          var t = el("button", { type: "button", class: "btn btn-garis" }, "Ubah");
          t.addEventListener("click", function () {
            bukaModalUbahMaster("Ubah unit " + (b.kode || ""), "unit", b, [
              { kunci: "kode", label: "Kode", baca: true },
              { kunci: "tipe", label: "Tipe", baca: true, tampil: function (v) { return NAMA_TIPE[v] || v; },
                bantuan: "Tipe menentukan jenis mutasi (sumber = masuk, penerima = keluar), jadi tidak diubah di sini." },
              { kunci: "nama", label: "Nama unit", jenis: "teks", wajib: true },
              { kunci: "kategori_unit", label: "Kategori unit", jenis: "pilih",
                opsi: [["reguler", "Reguler"], ["non_reguler", "Non-reguler"], ["luar", "Luar"]] },
              { kunci: "so_wajib", label: "Wajib stok sub-unit", jenis: "centang",
                bantuan: "Unit ini menghitung stok sendiri dan mengirimnya lewat halaman stok (tautan sama dengan permintaan). Bulan wajib diatur di Pengaturan → Aturan. Field so_wajib (bool) harus ada di koleksi unit." },
              { kunci: "urutan_register", label: "Urutan di Register", jenis: "angka",
                bantuan: "Urutan kolom unit di LPLPO → Register (1 paling kiri). Kosong = menurut nama, setelah yang berurutan. Field urutan_register (number) harus ada di koleksi unit." }
            ], muat);
          });
          return t;
        } }
      ];
      area.appendChild(el("div", { class: "daftar" }, [buatTabel(kolom, d.items)]));
      area.appendChild(el("p", { class: "status-koneksi" }, formatAngka(d.totalItems) + " unit."));
    }, function (err) { tanganiGalat(err, muat, area); });
  }
  muat();
}

function daftarKategori(area) {
  function muat() {
    area.textContent = "";
    area.appendChild(el("p", { class: "status-koneksi" }, "Memuat data..."));
    LPLPO.daftar("kategori", { perPage: 100, sort: "urutan" }).then(function (d) {
      area.textContent = "";
      var kolom = [
        { judul: "Nama kategori", utama: true, isi: function (b) { return lencanaKategori(b); } },
        { judul: "Kode", isi: function (b) { return b.kode; } },
        { judul: "Urutan di LPLPO", isi: function (b) { return b.urutan; } },
        { judul: "Ubah", isi: function (b) {
          var t = el("button", { type: "button", class: "btn btn-garis" }, "Ubah");
          t.addEventListener("click", function () {
            bukaModalUbahMaster("Ubah kategori " + (b.kode || ""), "kategori", b, [
              { kunci: "kode", label: "Kode", baca: true },
              { kunci: "nama", label: "Nama kategori", jenis: "teks", wajib: true },
              { kunci: "nama_singkat", label: "Nama singkat", jenis: "teks", bantuan: "Dipakai untuk lencana kecil di samping nama obat." },
              { kunci: "urutan", label: "Urutan di LPLPO", jenis: "teks", wajib: true, bantuan: "Teks dua angka, mis. 01, 02, 10. Menentukan urutan kategori di laporan." },
              { kunci: "warna", label: "Warna lencana", jenis: "pilih",
                opsi: [["", "Otomatis"], ["merah", "Merah"], ["oranye", "Oranye"], ["kuning", "Kuning"], ["hijau", "Hijau"],
                       ["teal", "Teal"], ["biru", "Biru"], ["ungu", "Ungu"], ["pink", "Pink"], ["coklat", "Coklat"], ["abu", "Abu-abu"]],
                bantuan: "Memilih warna dasar. Tingkat terang ditentukan otomatis dari urutan: 01-06 muda, 08 dst tua. Kategori 07 (buffer) selalu emas cerah." }
            ], muat);
          });
          return t;
        } }
      ];
      area.appendChild(el("div", { class: "daftar" }, [buatTabel(kolom, d.items)]));
      area.appendChild(el("p", { class: "status-koneksi" }, formatAngka(d.totalItems) + " kategori."));
    }, function (err) { tanganiGalat(err, muat, area); });
  }
  muat();
}
