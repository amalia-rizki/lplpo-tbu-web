// Pembantu bersama: elemen kerangka, el(), judul, format, galat, tabel, lencana kategori, input tanggal, modal, pencarian obat, akses data umum
function terapkanTampilan() {
  var tema = "", mode = "";
  try { tema = localStorage.getItem("lplpo_tema") || ""; mode = localStorage.getItem("lplpo_mode") || ""; } catch (e) {}
  var root = document.documentElement;
  if (tema === "biru" || tema === "ungu") root.setAttribute("data-tema", tema); else root.removeAttribute("data-tema");
  if (mode === "terang" || mode === "gelap") root.setAttribute("data-mode", mode); else root.removeAttribute("data-mode");
}
terapkanTampilan();

var isi = document.getElementById("isi");
var menu = document.getElementById("menu");

// ---------- Pembantu ----------
var _urutNamaField = 0;
function el(tag, atribut, anak) {
  var e = document.createElement(tag);
  for (var k in atribut || {}) {
    if (k === "class") e.className = atribut[k];
    else e.setAttribute(k, atribut[k]);
  }
  // Kolom isian tanpa id/name diberi name otomatis (peringatan "form field should have an id or name" di Chrome Issues)
  if ((tag === "input" || tag === "select" || tag === "textarea") && !e.id && !e.getAttribute("name")) {
    e.setAttribute("name", "f" + (++_urutNamaField));
  }
  [].concat(anak || []).forEach(function (a) {
    e.appendChild(typeof a === "string" ? document.createTextNode(a) : a);
  });
  return e;
}

function judul(teks, keterangan) {
  var h1 = el("h1", { tabindex: "-1" }, teks);
  var bagian = el("div", { class: "judul-halaman" }, [h1]);
  if (keterangan) bagian.appendChild(el("p", {}, keterangan));
  return bagian;
}

function formatAngka(n) {
  return Number(n).toLocaleString("id-ID");
}

function tampilkanGalat(err, ulang) {
  var kotak = el("section", { class: "panel kotak-galat", role: "alert" }, [
    el("p", {}, err.pesan || "Terjadi kesalahan. Coba lagi.")
  ]);
  var tombol = el("button", { type: "button", class: "btn btn-garis" }, "Coba lagi");
  tombol.addEventListener("click", ulang);
  kotak.appendChild(tombol);
  return kotak;
}

// Galat dari server: sesi habis kembali ke login, selain itu tampilkan kotak galat di "tempat".
function tanganiGalat(err, ulang, tempat) {
  if (err.status === 401 || err.status === 403) return keLogin();
  tempat.textContent = "";
  tempat.appendChild(tampilkanGalat(err, ulang));
}

// Tabel kartu stok. Di HP, tiap baris otomatis menjadi kartu (lihat tema.css).
// kolom: [{ judul, utama (kolom nama, tanpa label di HP), angka (rata kanan), isi: function(baris) }]
// Kolom boleh punya csv: { judul: ["Kode", "Obat"], nilai: function (baris) { return [kode, nama]; } }
// → dipakai ekspor CSV (js/ekspor.js) untuk memecah satu kolom layar jadi beberapa kolom bernilai mentah.
function buatTabel(kolom, baris) {
  var kepala = el("thead", {}, [
    el("tr", {}, kolom.map(function (k) {
      var attr = { class: k.angka ? "n" : "" };
      if (k.csv) attr["data-csv-judul"] = k.csv.judul.join("\u001f");
      return el("th", attr, k.judul);
    }))
  ]);
  var badan = el("tbody", {}, baris.map(function (b) {
    return el("tr", {}, kolom.map(function (k) {
      var kelas = (k.angka ? "n " : "") + (k.utama ? "utama" : "");
      var attr = { class: kelas.trim(), "data-label": k.utama ? "" : k.judul };
      if (k.csv) attr["data-csv"] = k.csv.nilai(b).join("\u001f");
      return el("td", attr, k.isi(b));
    }));
  }));
  return el("div", { class: "tabel-gulir" }, [el("table", { class: "kartu" }, [kepala, badan])]);
}

// Kelompok kategori dari urutan LPLPO: 07 = obat buffer, 08 dst = obat program, 01-06 = reguler.
function kelompokKategori(k) {
  var n = parseInt(k && k.urutan, 10);
  if (n === 7) return "buffer";
  if (n >= 8) return "program";
  return "reguler";
}
// Pilihan hue (warna dasar). Dari field kategori.warna (varian lama "-muda"/"-tua" tetap dikenali sebagai hue);
// bila kosong dipilih dari kode kategori, tanpa kuning (supaya tidak mirip warna buffer).
var HUE_VALID = { merah: 1, oranye: 1, kuning: 1, hijau: 1, teal: 1, biru: 1, ungu: 1, pink: 1, coklat: 1, abu: 1 };
var HUE_OTOMATIS = ["merah", "oranye", "hijau", "teal", "biru", "ungu", "pink", "coklat", "abu"];
function hueKategori(k) {
  var w = k && k.warna ? String(k.warna).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").replace(/-(muda|tua)$/, "") : "";
  if (HUE_VALID[w]) return w;
  var kode = String((k && (k.kode || k.id)) || "");
  var jumlah = 0;
  for (var i = 0; i < kode.length; i++) jumlah += kode.charCodeAt(i);
  return HUE_OTOMATIS[jumlah % HUE_OTOMATIS.length];
}
// Tingkat warna otomatis: reguler = muda, buffer = emas khusus, program = tua. Kelompok juga bersimbol (◆ buffer, ● program).
function kelasWarnaKategori(k) {
  var grup = kelompokKategori(k);
  if (grup === "buffer") return "kat-buffer grup-buffer";
  var kelas = "kat-h-" + hueKategori(k) + " kat-t-" + (grup === "program" ? "tua" : "muda");
  if (grup === "program") kelas += " grup-program";
  return kelas;
}
function lencanaKategori(k) {
  if (!k) return "-";
  return el("span", { class: "kategori " + kelasWarnaKategori(k) }, k.nama || k.kode || "");
}

function lencanaStatus(aktif) {
  return el("span", { class: "lencana " + (aktif ? "aman" : "netral") }, aktif ? "Aktif" : "Nonaktif");
}

// ---------- Halaman: Dashboard ----------
// Helper: hitung akhir bulan dari Date
function akhirBulan(d) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0);
}

// Helper: selisih bulan antara dua tanggal (a - b), bisa negatif
function selisihBulan(tglStr, sekarang) {
  var tgl = new Date(tglStr);
  return (tgl.getFullYear() - sekarang.getFullYear()) * 12 + (tgl.getMonth() - sekarang.getMonth());
}

// ---------- Input tanggal dd/mm/yyyy (tiga field, navigasi otomatis) ----------
// Mengembalikan { el: wrapperElement, getValue: fn→"YYYY-MM-DD", setValue: fn(str) }
// onChange(isoString) dipanggil setiap kali nilai berubah lengkap.
function buatInputTanggal(nilaiAwal, onChange, opts) {
  opts = opts || {};
  var wrap = el("div", { class: "tgl-wrap" + (opts.kelas ? " " + opts.kelas : ""), "aria-label": opts.label || "Tanggal" });

  var iDD = el("input", { type: "text", class: "tgl-dd", maxlength: "2", inputmode: "numeric",
    placeholder: "dd", "aria-label": "Tanggal", size: "2", autocomplete: "off" });
  if (opts.id) iDD.id = opts.id; // agar <label for> menunjuk ke kolom pertama (dd)
  var iMM = el("input", { type: "text", class: "tgl-mm", maxlength: "2", inputmode: "numeric",
    placeholder: "mm", "aria-label": "Bulan", size: "2", autocomplete: "off" });
  var iYY = el("input", { type: "text", class: "tgl-yy", maxlength: "4", inputmode: "numeric",
    placeholder: "yyyy", "aria-label": "Tahun", size: "4", autocomplete: "off" });

  wrap.appendChild(iDD);
  wrap.appendChild(el("span", { class: "tgl-sep", "aria-hidden": "true" }, "/"));
  wrap.appendChild(iMM);
  wrap.appendChild(el("span", { class: "tgl-sep", "aria-hidden": "true" }, "/"));
  wrap.appendChild(iYY);

  // Isi nilai awal
  function setValue(iso) {
    if (!iso) return;
    var s = String(iso).slice(0, 10);
    var parts = s.split("-");
    if (parts.length === 3) {
      iDD.value = parts[2];
      iMM.value = parts[1];
      iYY.value = parts[0];
    }
  }
  setValue(nilaiAwal);

  // Ambil nilai ISO
  function getValue() {
    var d = iDD.value.trim(), m = iMM.value.trim(), y = iYY.value.trim();
    if (!d || !m || !y || y.length < 4) return "";
    return y + "-" + m.padStart(2,"0") + "-" + d.padStart(2,"0");
  }

  function emit() { if (onChange) onChange(getValue()); }

  function hanyaAngka(e) {
    // Izinkan: angka, Backspace, Delete, Tab, arrow
    if (!/^\d$/.test(e.key) && !["Backspace","Delete","Tab","ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key)) {
      e.preventDefault();
    }
  }

  function buatHandler(inp, maks, berikut) {
    inp.addEventListener("keydown", function (e) {
      hanyaAngka(e);
      if (e.key === "Backspace" && inp.value === "" && inp.previousElementSibling && inp.previousElementSibling.previousElementSibling) {
        // mundur ke field sebelumnya (lewati span pemisah)
      }
    });
    inp.addEventListener("input", function () {
      // Hanya angka
      inp.value = inp.value.replace(/\D/g, "").slice(0, maks);
      // Auto-maju
      if (inp.value.length === maks && berikut) { berikut.focus(); berikut.select(); }
      emit();
    });
    inp.addEventListener("focus", function () { inp.select(); });
  }

  buatHandler(iDD, 2, iMM);
  buatHandler(iMM, 2, iYY);
  buatHandler(iYY, 4, null);

  // Tombol kalender di ujung wrap
  var tombolKal = el("button", {
    type: "button", class: "tgl-btn-kal", "aria-label": "Pilih dari kalender", title: "Pilih tanggal"
  });
  tombolKal.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>';

  // Input date tersembunyi untuk native picker
  var inpNative = el("input", { type: "date", class: "tgl-inp-native", tabindex: "-1", "aria-label": "Pilih tanggal dari kalender" });
  // Pemilih BULAN (untuk ED): dipakai bila opts.pilihBulan() bernilai true, mis. saat kolom tanggal disembunyikan.
  var inpNativeBulan = el("input", { type: "month", class: "tgl-inp-native", tabindex: "-1", "aria-label": "Pilih bulan dari kalender" });
  tombolKal.addEventListener("click", function () {
    var modeBulan = !!(opts.pilihBulan && opts.pilihBulan());
    var target = modeBulan ? inpNativeBulan : inpNative;
    if (modeBulan) {
      var mm = iMM.value.trim().padStart(2, "0"), yy = iYY.value.trim();
      if (yy.length === 2) yy = "20" + yy;
      inpNativeBulan.value = (/^(0[1-9]|1[0-2])$/.test(mm) && /^\d{4}$/.test(yy)) ? yy + "-" + mm : "";
    }
    target.focus();
    try { target.showPicker(); } catch(e) { target.click(); }
  });
  inpNative.addEventListener("change", function () {
    if (inpNative.value) { setValue(inpNative.value); emit(); }
  });
  inpNativeBulan.addEventListener("change", function () {
    var p = inpNativeBulan.value.split("-");
    if (p.length === 2) { iYY.value = p[0]; iMM.value = p[1]; emit(); }
  });

  wrap.appendChild(inpNativeBulan);
  wrap.appendChild(inpNative);
  wrap.appendChild(tombolKal);

  return { el: wrap, getValue: getValue, setValue: setValue };
}

// Warna badge per kategori (urutan → warna)
function katBadgeKelas(kat) {
  if (!kat) return "kat-abu";
  return kelasWarnaKategori(kat);
}

// Helper: nama obat + badge kategori inline satu baris
function namaObatEl(obat) {
  if (!obat) return el("span", {}, "?");
  var kat = obat.expand && obat.expand.kategori;
  var singkat = kat && kat.nama_singkat;
  var wrap = el("span", { class: "obat-nama-wrap" });
  wrap.appendChild(el("span", { class: "obat-nama-utama" }, obat.nama_utama || obat.kode || "?"));
  if (singkat) {
    wrap.appendChild(el("span", { class: "obat-kat-badge " + katBadgeKelas(kat) }, singkat));
  }
  return wrap;
}

// Helper string (untuk konteks non-DOM, misal title/aria)
function namaObatLabel(obat) {
  if (!obat) return "?";
  var kat = obat.expand && obat.expand.kategori;
  var singkat = kat && kat.nama_singkat;
  return singkat ? obat.nama_utama + " · " + singkat : (obat.nama_utama || obat.kode || "?");
}

// ---------- Modal tambah obat baru ----------
// obatList: array live (akan di-push obat baru setelah simpan)
// onBerhasil(obatBaru): dipanggil setelah POST berhasil
// Kode otomatis: angka tertinggi di antara SEMUA obat berkode "<kodeKategori>-<angka>" (lintas kategori) + 1.
// Awalan kode obat sebuah kategori: pakai kategori.kode bila terisi; bila kosong, ambil awalan terbanyak
// dari kode obat yang sudah ada di kategori itu (supaya tidak jadi "undefined-001").
function awalanKodeKategori(katId, katKode) {
  var k = String(katKode || "").trim();
  if (k && k !== "undefined" && k !== "null") return Promise.resolve(k);
  return LPLPO.daftar("daftar_obat", { perPage: 200, filter: 'kategori = "' + katId + '"', fields: "kode" }).then(function (d) {
    var hitung = {}, terbaik = "", maks = 0;
    d.items.forEach(function (o) {
      var m = String(o.kode || "").match(/^(.+)-\d+$/);
      if (!m) return;
      hitung[m[1]] = (hitung[m[1]] || 0) + 1;
      if (hitung[m[1]] > maks) { maks = hitung[m[1]]; terbaik = m[1]; }
    });
    if (!terbaik) throw { pesan: "Kode kategori tidak ditemukan. Isi kode obat manual." };
    return terbaik;
  });
}
function kodeObatBerikutnya(katKode) {
  var awalan = katKode + "-";
  return fetchSemua("daftar_obat", { filter: 'kode ~ "' + awalan + '"', fields: "kode" }).then(function (list) {
    var maks = 0;
    list.forEach(function (o) {
      var k = String(o.kode || "");
      if (k.indexOf(awalan) !== 0) return;
      var m = k.slice(awalan.length).match(/^(\d+)$/);
      if (m) maks = Math.max(maks, parseInt(m[1], 10));
    });
    return awalan + String(maks + 1).padStart(3, "0");
  });
}

// Tutup modal hanya bila tekan DAN lepas klik sama-sama di area gelap luar kotak.
// (Memblok teks di dalam kotak lalu melepas mouse di luar kotak tidak boleh menutup modal.)
function tutupBilaKlikLuar(overlay, tutupFn) {
  var mulaiDiLuar = false;
  overlay.addEventListener("mousedown", function (e) { mulaiDiLuar = (e.target === overlay); });
  overlay.addEventListener("touchstart", function (e) { mulaiDiLuar = (e.target === overlay); }, { passive: true });
  overlay.addEventListener("click", function (e) {
    var ok = mulaiDiLuar && e.target === overlay;
    mulaiDiLuar = false;
    if (ok) tutupFn();
  });
}

function buatModalObatBaru(obatList, onBerhasil) {
  var overlay = el("div", { class: "modal-overlay", role: "dialog", "aria-modal": "true", "aria-label": "Tambah obat baru" });

  function tutup() { overlay.remove(); }

  // Klik overlay untuk tutup
  tutupBilaKlikLuar(overlay, tutup);

  var kotak = el("div", { class: "modal-kotak" });
  overlay.appendChild(kotak);

  kotak.appendChild(el("div", { class: "modal-judul" }, [
    el("strong", {}, "Tambah obat baru"),
    (function () {
      var t = el("button", { type: "button", class: "modal-tutup", "aria-label": "Tutup" }, "✕");
      t.addEventListener("click", tutup);
      return t;
    })()
  ]));

  var pesan = el("p", { class: "pesan", hidden: true });

  // Form fields
  var inpNama = el("input", { type: "text", id: "mob-nama", class: "mob-inp", placeholder: "Nama utama obat", autocomplete: "off" });
  var inpNamaLplpo = el("input", { type: "text", id: "mob-nama-lplpo", class: "mob-inp", placeholder: "Nama resmi LPLPO (boleh kosong)", autocomplete: "off" });
  var inpSatuan = el("input", { type: "text", id: "mob-satuan", class: "mob-inp", placeholder: "Contoh: Tab, Kapsul, Vial", autocomplete: "off" });
  var pilKategori = el("select", { id: "mob-kategori", class: "mob-inp" }, [el("option", { value: "" }, "— Memuat kategori... —")]);
  var inpKode = el("input", { type: "text", id: "mob-kode", class: "mob-inp", placeholder: "Kode (otomatis jika kosong)", autocomplete: "off" });
  // Kategori buffer (urutan 07): kode = kode obat induk + "B"; nama/satuan dibantu dari obat induk
  var kategoriData = {};   // id kategori -> record kategori
  var indukObat = null;    // obat utama yang dipilih untuk buffer
  var namaSaran = "";
  function adalahBuffer() {
    var kv = pilKategori.value.split("|");
    var k = kategoriData[kv[0]];
    return !!(k && String(k.urutan) === "07");
  }
  var infoInduk = el("div", { class: "pudar", style: "margin-top:4px" });
  var chkKelompok = el("input", { type: "checkbox", id: "mob-kelompok" });
  var barisKelompok = el("label", { "for": "mob-kelompok", class: "pudar", style: "display:none;margin-top:4px" }, [chkKelompok, " Masukkan ke kelompok yang sama dengan obat induk"]);
  var cariInduk = buatCariObat(obatList.filter(function (o) {
    var kat = o.expand && o.expand.kategori;
    return !(kat && String(kat.urutan) === "07");
  }), function (o) {
    indukObat = o;
    infoInduk.textContent = "Induk: " + (o.nama_utama || "") + " (" + (o.kode || "") + ")";
    var namaBaru = (o.nama_utama || "") + " BPROV";
    if (!inpNama.value.trim() || inpNama.value.trim() === namaSaran) { inpNama.value = namaBaru; namaSaran = namaBaru; }
    if (!inpSatuan.value.trim()) inpSatuan.value = o.satuan || "";
    barisKelompok.style.display = o.kelompok ? "" : "none";
    if (!o.kelompok) chkKelompok.checked = false;
    hitungSaran();
  }, { tampilToggleNonaktif: false });
  var inpInduk = cariInduk.querySelector("input");
  if (inpInduk) inpInduk.id = "mob-induk";
  var fieldInduk = el("div", { class: "field", hidden: true }, [
    el("label", { "for": "mob-induk" }, "Buffer dari obat *"), cariInduk, infoInduk, barisKelompok
  ]);

  // Saran kode otomatis: diisi ke kolom Kode begitu kategori dipilih (boleh diubah)
  var kodeSaran = "";
  function pasangSaran(kode) {
    if (!inpKode.value.trim() || inpKode.value.trim() === kodeSaran) { inpKode.value = kode; kodeSaran = kode; }
    inpKode.placeholder = "Kode (otomatis jika kosong)";
  }
  function hitungSaran() {
    var kv = pilKategori.value.split("|");
    var kk = kv[1] || "";
    if (!kv[0]) return;
    var buffer = adalahBuffer();
    fieldInduk.hidden = !buffer;
    if (inpKode.value.trim() && inpKode.value.trim() !== kodeSaran) return; // sudah diketik sendiri
    if (buffer) {
      if (indukObat) pasangSaran((indukObat.kode || "") + "B");
      else { inpKode.value = ""; kodeSaran = ""; inpKode.placeholder = "Pilih obat induk dulu"; }
      return;
    }
    inpKode.placeholder = "Menghitung kode...";
    awalanKodeKategori(kv[0], kk).then(kodeObatBerikutnya).then(pasangSaran, function () { inpKode.placeholder = "Kode (otomatis jika kosong)"; });
  }
  pilKategori.addEventListener("change", hitungSaran);
  // Muat kategori
  LPLPO.daftar("kategori", { perPage: 100, sort: "urutan" }).then(function (d) {
    pilKategori.textContent = "";
    pilKategori.appendChild(el("option", { value: "" }, "— Pilih kategori —"));
    d.items.forEach(function (k) {
      kategoriData[k.id] = k;
      pilKategori.appendChild(el("option", { value: k.id + "|" + (k.kode || "") }, k.nama + (k.nama_singkat ? " (" + k.nama_singkat + ")" : "")));
    });
  });

  var tombolSimpan = el("button", { type: "button", class: "btn btn-utama" }, "Simpan obat baru");

  kotak.appendChild(el("div", { class: "mob-form" }, [
    pesan,
    fieldInduk,
    el("div", { class: "field" }, [el("label", { "for": "mob-nama" }, "Nama utama *"), inpNama]),
    el("div", { class: "field" }, [el("label", { "for": "mob-nama-lplpo" }, "Nama LPLPO"), inpNamaLplpo]),
    el("div", { class: "field" }, [el("label", { "for": "mob-satuan" }, "Satuan *"), inpSatuan]),
    el("div", { class: "field" }, [el("label", { "for": "mob-kategori" }, "Kategori *"), pilKategori]),
    el("div", { class: "field" }, [el("label", { "for": "mob-kode" }, "Kode"), inpKode]),
    el("div", { class: "mob-aksi" }, [tombolSimpan])
  ]));

  tombolSimpan.addEventListener("click", function () {
    var nama = inpNama.value.trim();
    var satuan = inpSatuan.value.trim();
    var katVal = pilKategori.value;

    if (!nama) { inpNama.focus(); return; }
    if (!satuan) { inpSatuan.focus(); return; }
    if (!katVal) { pilKategori.focus(); return; }

    var parts = katVal.split("|");
    var katId = parts[0];
    var katKode = parts[1] || "";
    var buffer = adalahBuffer();
    if (buffer && !indukObat) {
      pesan.textContent = "Pilih obat induk untuk obat buffer ini.";
      pesan.className = "pesan galat"; pesan.hidden = false; return;
    }

    tombolSimpan.disabled = true;
    tombolSimpan.textContent = "Menyimpan...";
    pesan.hidden = true;

    // Generate kode jika kosong: ambil kode tertinggi dari kategori ini
    var kodeManual = inpKode.value.trim();
    var lanjutSimpan = function (kodeAkhir) {
      LPLPO.buat("daftar_obat", {
        nama_utama: nama,
        nama_lplpo: inpNamaLplpo.value.trim() || undefined,
        satuan: satuan,
        kategori: katId,
        kode: kodeAkhir,
        kelompok: (buffer && indukObat && indukObat.kelompok && chkKelompok.checked) ? indukObat.kelompok : undefined,
        aktif: true,
        pakai_batch: true // default: pilih batch FEFO; "Tanpa batch" selalu tersedia di dropdown
      }).then(function (obatBaru) {
        // Expand kategori manual agar namaObatLabel bisa baca nama_singkat
        obatBaru.expand = obatBaru.expand || {};
        // Tambahkan ke obatList live
        obatList.push(obatBaru);
        tutup();
        onBerhasil(obatBaru);
      }, function (err) {
        // Periksa dulu apakah kodenya bentrok, supaya pesannya jelas
        LPLPO.daftar("daftar_obat", { filter: 'kode = "' + kodeAkhir + '"', perPage: 1 }).then(function (d) {
          if (d.items.length) {
            pesan.textContent = "Kode " + kodeAkhir + " sudah dipakai obat lain (" + (d.items[0].nama_utama || "") + "). Ganti kodenya lalu simpan lagi.";
            inpKode.value = kodeAkhir; 
          } else {
            pesan.textContent = (err && err.pesan) || "Gagal menyimpan.";
          }
          pesan.className = "pesan galat"; pesan.hidden = false;
          tombolSimpan.disabled = false; tombolSimpan.textContent = "Simpan obat baru";
        }, function () {
          pesan.textContent = (err && err.pesan) || "Gagal menyimpan.";
          pesan.className = "pesan galat"; pesan.hidden = false;
          tombolSimpan.disabled = false; tombolSimpan.textContent = "Simpan obat baru";
        });
      });
    };

    if (kodeManual && kodeManual !== kodeSaran) {
      // Validasi unik
      LPLPO.daftar("daftar_obat", { filter: 'kode = "' + kodeManual + '"', perPage: 1 }).then(function (d) {
        if (d.items.length) {
          pesan.textContent = "Kode " + kodeManual + " sudah dipakai.";
          pesan.className = "pesan galat"; pesan.hidden = false;
          tombolSimpan.disabled = false; tombolSimpan.textContent = "Simpan obat baru";
          inpKode.focus();
        } else {
          lanjutSimpan(kodeManual);
        }
      });
    } else if (buffer) {
      // Buffer: kode = kode induk + "B" (bila bentrok, pesan jelas muncul dari lanjutSimpan)
      lanjutSimpan((indukObat.kode || "") + "B");
    } else {
      // Kode kosong atau masih saran otomatis: hitung ulang saat menyimpan (data bisa berubah sejak disarankan)
      awalanKodeKategori(katId, katKode).then(kodeObatBerikutnya).then(lanjutSimpan, function (err) {
        pesan.textContent = "Gagal menghitung kode otomatis: " + ((err && err.pesan) || "kesalahan jaringan") + ". Isi kode manual.";
        pesan.className = "pesan galat"; pesan.hidden = false;
        tombolSimpan.disabled = false; tombolSimpan.textContent = "Simpan obat baru";
      });
    }
  });

  // Esc untuk tutup
  overlay.addEventListener("keydown", function (e) { if (e.key === "Escape") tutup(); });

  document.body.appendChild(overlay);
  setTimeout(function () { inpNama.focus(); }, 50);
}

// ---------- Autocomplete cari obat ----------
// onPilih(obat) dipanggil saat user memilih satu item.
// Mengembalikan elemen wrapper yang bisa langsung dimasukkan ke DOM.
// opsi.tampilToggleNonaktif (bool, default true) — tampilkan checkbox nonaktif
function buatCariObat(obatList, onPilih, opsi) {
  opsi = opsi || {};
  var bolehNonaktif = opsi.tampilToggleNonaktif !== false;
  var bungkus = el("div", { class: "cari-obat-bungkus" });
  var inp = el("input", {
    type: "search", class: "cari-obat-inp",
    placeholder: "Cari nama obat...", autocomplete: "off",
    "aria-label": "Cari obat", "aria-autocomplete": "list"
  });
  // Toggle tampilkan obat nonaktif (hanya untuk penerimaan)
  var tampilNonaktif = false;
  var daftar = el("div", { class: "cari-obat-daftar", hidden: true, role: "listbox" });
  bungkus.appendChild(inp);
  bungkus.appendChild(daftar);
  if (bolehNonaktif) {
    var lblToggle = el("label", { class: "cari-obat-toggle-nonaktif", title: "Tampilkan obat yang tidak aktif" }, [
      el("input", { type: "checkbox", style: "margin-right:4px" }),
      "Tampilkan nonaktif"
    ]);
    var chkNonaktif = lblToggle.querySelector("input");
    chkNonaktif.addEventListener("change", function () {
      tampilNonaktif = chkNonaktif.checked;
      if (inp.value) buka(inp.value);
    });
    bungkus.appendChild(lblToggle);
  }

  var fokusIdx = -1;
  var itemEls = [];
  var hasilTampil = []; // obat sesuai urutan yang tampil di layar (dipakai Enter, supaya sama dengan yang disorot)

  function tutup() {
    daftar.hidden = true;
    daftar.textContent = "";
    itemEls = [];
    hasilTampil = [];
    fokusIdx = -1;
  }

  function buka(teks) {
    var t = teks.trim().toLowerCase();
    daftar.textContent = "";
    itemEls = [];
    hasilTampil = [];
    fokusIdx = -1;

    if (!t) { daftar.hidden = true; return; }

    // Filter aktif/nonaktif, lalu cari di nama_utama, nama_alias, kode
    var pool = tampilNonaktif ? obatList : obatList.filter(function (o) { return o.aktif !== false; });
    var cocok = pool.filter(function (o) {
      return (o.nama_utama || "").toLowerCase().indexOf(t) !== -1 ||
             (o.nama_alias || "").toLowerCase().indexOf(t) !== -1 ||
             (o.kode || "").toLowerCase().indexOf(t) !== -1;
    });
    // Sort: match di awal nama_utama dulu, baru match di tengah
    cocok.sort(function (a, b) {
      var na = (a.nama_utama || "").toLowerCase();
      var nb = (b.nama_utama || "").toLowerCase();
      var aAwl = na.indexOf(t) === 0 ? 0 : 1;
      var bAwl = nb.indexOf(t) === 0 ? 0 : 1;
      if (aAwl !== bAwl) return aAwl - bAwl;
      return na.localeCompare(nb);
    });
    cocok = cocok.slice(0, 30);
    hasilTampil = cocok;

    if (!cocok.length) {
      var pesanTdk = el("div", { class: "cari-obat-kosong" });
      pesanTdk.textContent = tampilNonaktif
        ? "Tidak ditemukan."
        : "Tidak ditemukan. Centang \"Tampilkan nonaktif\" untuk obat yang tidak aktif.";
      daftar.appendChild(pesanTdk);
      daftar.hidden = false;
      return;
    }

    cocok.forEach(function (o, i) {
      var kat = o.expand && o.expand.kategori;
      var katStr = kat ? kat.nama || kat.kode : "";
      var itemIsi = el("span", {});
      var namaLabel = o.nama_utama || o.kode || "?";
      if (o.aktif === false) namaLabel += " ⚠";
      itemIsi.appendChild(document.createTextNode(namaLabel));
      if (katStr) itemIsi.appendChild(el("span", { class: "cari-obat-kat" }, " — " + katStr));
      var item = el("div", {
        class: "cari-obat-item" + (o.aktif === false ? " cari-obat-nonaktif" : ""),
        role: "option", "data-idx": String(i)
      }, [itemIsi]);
      item.addEventListener("mousedown", function (e) {
        e.preventDefault(); // jaga focus tidak pindah dari inp
        inp.value = "";
        tutup();
        onPilih(o);
      });
      daftar.appendChild(item);
      itemEls.push(item);
    });

    // Auto-highlight item pertama agar bisa langsung Enter
    fokusIdx = 0;
    if (itemEls[0]) itemEls[0].classList.add("fokus");

    daftar.hidden = false;
  }

  inp.addEventListener("input", function () { buka(inp.value); });
  inp.addEventListener("focus", function () { if (inp.value) buka(inp.value); });
  inp.addEventListener("blur", function () { setTimeout(tutup, 150); });

  inp.addEventListener("keydown", function (e) {
    if (daftar.hidden) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      fokusIdx = Math.min(fokusIdx + 1, itemEls.length - 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      fokusIdx = Math.max(fokusIdx - 1, 0);
    } else if (e.key === "Enter") {
      e.preventDefault();
      // Pilih persis obat yang sedang disorot di daftar yang tampil
      var o2 = hasilTampil[fokusIdx >= 0 ? fokusIdx : 0];
      if (o2) { inp.value = ""; tutup(); onPilih(o2); }
      return;
    } else if (e.key === "Escape") {
      tutup(); return;
    }
    itemEls.forEach(function (it, i) {
      it.classList.toggle("fokus", i === fokusIdx);
    });
    if (itemEls[fokusIdx]) itemEls[fokusIdx].scrollIntoView({ block: "nearest" });
  });

  return bungkus;
}

// ---------- Helper: baca query string dari hash URL ----------
function bacaQueryHash() {
  var hashQ = (location.hash || "").split("?")[1] || "";
  var qp = {};
  hashQ.split("&").forEach(function (kv) {
    var p = kv.split("="); if (p[0]) qp[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || "");
  });
  return qp;
}

// ---------- Autocomplete cari obat ----------
function hariIni() {
  var d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

// Format tanggal pendek untuk tabel: dd-mm-yy (misal "15-10-26")
function formatTglPendek(tgl) {
  if (!tgl) return "—";
  var s = typeof tgl === "string" ? tgl.slice(0, 10) : "";
  if (!s || s.length < 10) return tgl ? String(tgl).slice(0, 10) : "—";
  var parts = s.split("-");
  if (parts.length !== 3) return s;
  return parts[2] + "-" + parts[1] + "-" + parts[0].slice(2);
}

// Format tanggal panjang untuk judul/heading: dd mmmm yyyy (misal "15 Oktober 2026")
function formatTglPanjang(tgl) {
  if (!tgl) return "?";
  var d = new Date(tgl);
  if (isNaN(d)) return String(tgl).slice(0, 10);
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}

// Format tanggal ED: "Jan 2026" atau "-"
// Nilai mentah untuk CSV: ED "YYYY-MM" dan sisa bulan sampai ED (negatif = sudah lewat)
function csvED(tgl) { return tgl ? String(tgl).slice(0, 7) : ""; }
function csvSisaBulan(tgl) { return tgl ? String(selisihBulan(tgl, new Date())) : ""; }
function csvTgl(tgl) { return tgl ? String(tgl).slice(0, 10) : ""; }

// ED bulan-tahun disimpan sebagai tanggal TERAKHIR bulan itu (2027-03 → 2027-03-31).
// ED dengan tanggal eksplisit (bukan awal/akhir bulan) tampil lengkap: "15 Mar 2027".
function edAkhirBulan(ym) {
  if (!ym) return "";
  var p = String(ym).split("-");
  var y = parseInt(p[0], 10), m = parseInt(p[1], 10);
  if (!y || !m) return "";
  return y + "-" + String(m).padStart(2, "0") + "-" + String(new Date(y, m, 0).getDate()).padStart(2, "0");
}
// Nilai ED dari kolom bulan ("YYYY-MM"): bila bulannya tidak diubah, pertahankan ED lama (mungkin bertanggal eksplisit).
function edDariBulan(ym, edLama) {
  if (!ym) return "";
  if (edLama && String(edLama).slice(0, 7) === ym) return String(edLama).slice(0, 10);
  return edAkhirBulan(ym);
}

function formatED(tgl) {
  if (!tgl) return "-";
  var d = new Date(tgl);
  if (isNaN(d)) return tgl;
  var s = String(tgl);
  var y = parseInt(s.slice(0, 4), 10), m = parseInt(s.slice(5, 7), 10), h = parseInt(s.slice(8, 10), 10);
  var spesifik = y && m && h && h !== 1 && h !== new Date(y, m, 0).getDate();
  return d.toLocaleDateString("id-ID", spesifik ? { day: "numeric", month: "short", year: "numeric" } : { month: "short", year: "numeric" });
}

// Penanda baris isian yang belum lengkap (Penerimaan/Pengeluaran).
// Tiap baris menyediakan b._periksa() → daftar masalah (teks) dan memberi kelas pnr-bermasalah / pnr-salah bila b._tandai.
function sorotBarisBermasalah(rows, obatList) {
  var daftar = [];
  rows.forEach(function (b) {
    b._tandai = true; // sejak ini penanda ikut berubah langsung saat baris diperbaiki
    var m = b._periksa ? b._periksa() : [];
    if (m.length) {
      var o = obatList.filter(function (x) { return x.id === b.obatId; })[0];
      daftar.push({ b: b, nama: (o && o.nama_utama) || "?", masalah: m });
    }
  });
  if (daftar.length && daftar[0].b._elBaris) {
    var elb = daftar[0].b._elBaris;
    try { elb.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {}
    var f = elb.querySelector("select.pnr-salah, input.pnr-salah, .pnr-salah input");
    if (f) { try { f.focus({ preventScroll: true }); } catch (e) {} }
  }
  return daftar;
}
function pesanBarisBermasalah(daftar) {
  var bagian = daftar.slice(0, 4).map(function (d) { return d.nama + " (" + d.masalah.join(", ") + ")"; });
  var sisa = daftar.length - bagian.length;
  return daftar.length + " item belum lengkap: " + bagian.join("; ") + (sisa > 0 ? "; dan " + sisa + " lainnya" : "") + ". Baris ditandai merah.";
}

// Kolom isian angka dengan pemisah ribuan (1.000). Nilai bersih (hanya angka) dikirim ke onChange.
function pasangRibuan(inp, nilaiAwal, onChange) {
  inp.type = "text";
  inp.setAttribute("inputmode", "numeric");
  inp.setAttribute("autocomplete", "off");
  function tampil(digit) { return digit ? Number(digit).toLocaleString("id-ID") : ""; }
  inp.value = tampil(String(nilaiAwal || "").replace(/\D/g, ""));
  inp.addEventListener("input", function () {
    var v = inp.value, pos = inp.selectionStart;
    var digitSebelum = v.slice(0, pos).replace(/\D/g, "").length;
    var digit = v.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
    inp.value = tampil(digit);
    var n = 0, i = 0;
    while (i < inp.value.length && n < digitSebelum) { if (/\d/.test(inp.value.charAt(i))) n++; i++; }
    try { inp.setSelectionRange(i, i); } catch (e) {}
    if (onChange) onChange(digit);
  });
}

// Apakah ED sudah lewat?
function edLewat(tgl) {
  if (!tgl) return false;
  var d = new Date(tgl);
  if (isNaN(d)) return false;
  var sekarang = new Date();
  return d < new Date(sekarang.getFullYear(), sekarang.getMonth(), 1);
}

// Muat semua halaman hasil (PocketBase membatasi perPage), lalu kembalikan { items }.
function daftarSemua(koleksi, opsi) {
  var semua = [];
  function ambil(hal) {
    var o = {};
    for (var k in opsi) o[k] = opsi[k];
    o.page = hal;
    return LPLPO.daftar(koleksi, o).then(function (d) {
      semua = semua.concat(d.items);
      if (d.page >= d.totalPages || !d.items.length) return { items: semua };
      return ambil(hal + 1);
    });
  }
  return ambil(1);
}

// Label batch: "NOMOR · Mei 2027" atau "(tanpa nomor) · Mei 2027"
function labelBatch(bt) {
  var no = (bt.nomor_batch || "").trim();
  return (no || "(tanpa nomor)") + (bt.expired_date ? " · " + formatED(bt.expired_date) : "");
}

// Kunci ED per bulan: "2027-09" (dari "2027-09-01 00:00:00.000Z" atau "2027-09-01")
function kunciED(tgl) { return tgl ? String(tgl).slice(0, 7) : ""; }

// Hapus satu record.
function hapusRecord(koleksi, id) {
  if (typeof LPLPO.hapus === "function") return LPLPO.hapus(koleksi, id);
  var s = LPLPO.sesi() || {};
  return fetch(window.LPLPO_CONFIG.API + "/api/collections/" + koleksi + "/records/" + id, {
    method: "DELETE",
    headers: { Authorization: s.token || "" }
  }).then(function (r) {
    if (r.ok) return true;
    var e = new Error("Gagal menghapus");
    e.status = r.status;
    e.pesan = "Gagal menghapus (kode " + r.status + ").";
    throw e;
  });
}

// --- Popup helper: buat dan tampilkan modal ---
function buatModal(judul, onTutup) {
  var overlay = el("div", { class: "modal-overlay aktif", role: "dialog", "aria-modal": "true", "aria-label": judul });
  var kotak = el("div", { class: "modal-kotak" });
  var kepalaModal = el("div", { class: "modal-kepala" });
  kepalaModal.appendChild(el("h2", { class: "modal-judul" }, judul));
  var tombolX = el("button", { type: "button", class: "modal-tutup", "aria-label": "Tutup" }, "✕");
  tombolX.addEventListener("click", function () {
    overlay.remove();
    if (onTutup) onTutup();
  });
  kepalaModal.appendChild(tombolX);
  kotak.appendChild(kepalaModal);
  overlay.appendChild(kotak);
  document.body.appendChild(overlay);
  tutupBilaKlikLuar(overlay, function () { overlay.remove(); if (onTutup) onTutup(); });
  return { overlay: overlay, kotak: kotak, tutup: function () { overlay.remove(); } };
}

// Fetch semua halaman dari satu collection (handle pagination PocketBase)
function fetchSemua(koleksi, opts) {
  var hasil = [];
  function ambilHal(hal) {
    var o = Object.assign({}, opts, { page: hal, perPage: 500 });
    return LPLPO.daftar(koleksi, o).then(function (d) {
      hasil = hasil.concat(d.items);
      if (hal < d.totalPages) return ambilHal(hal + 1);
      return hasil;
    });
  }
  return ambilHal(1);
}

// Jalankan array fungsi () => Promise satu per satu
function antrianSeri(arr) {
  return arr.reduce(function (p, fn) { return p.then(fn); }, Promise.resolve());
}
