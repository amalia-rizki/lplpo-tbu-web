// Isi massal Golongan/rak dan Satuan kemasan obat lewat Excel (tanpa PC: cukup dari browser, setelah login).
// Alur: unduh Excel berisi semua obat aktif → isi kolomnya → unggah → tinjau perubahan → terapkan.
// Membaca .xlsx langsung di browser (zip + XML) tanpa library; butuh DecompressionStream (Chrome/Edge/Firefox/Safari terbaru).
// Aturan sel: kosong = tidak diubah; "-" = dikosongkan.

// ---------- Pembaca .xlsx sederhana ----------
function xlsxBacaZip(buf) {
  var dv = new DataView(buf), u8 = new Uint8Array(buf), i, ke = -1;
  for (i = buf.byteLength - 22; i >= 0 && i > buf.byteLength - 70000; i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { ke = i; break; }
  }
  if (ke < 0) return Promise.reject(new Error("Bukan berkas .xlsx yang valid."));
  var jml = dv.getUint16(ke + 10, true), pos = dv.getUint32(ke + 16, true);
  var dek = new TextDecoder("utf-8"), entri = {};
  for (i = 0; i < jml; i++) {
    if (dv.getUint32(pos, true) !== 0x02014b50) break;
    var metode = dv.getUint16(pos + 10, true), ukuranKompres = dv.getUint32(pos + 20, true);
    var np = dv.getUint16(pos + 28, true), ne = dv.getUint16(pos + 30, true), nk = dv.getUint16(pos + 32, true);
    var lokal = dv.getUint32(pos + 42, true);
    var nama = dek.decode(u8.subarray(pos + 46, pos + 46 + np));
    entri[nama] = { metode: metode, ukuran: ukuranKompres, lokal: lokal };
    pos += 46 + np + ne + nk;
  }
  function isi(nama) {
    var e = entri[nama];
    if (!e) return Promise.resolve(null);
    var l = e.lokal, n2 = dv.getUint16(l + 26, true), e2 = dv.getUint16(l + 28, true);
    var data = u8.subarray(l + 30 + n2 + e2, l + 30 + n2 + e2 + e.ukuran);
    if (e.metode === 0) return Promise.resolve(dek.decode(data));
    if (typeof DecompressionStream === "undefined") return Promise.reject(new Error("Browser ini belum bisa membaca Excel. Perbarui browser atau pakai Chrome."));
    var s = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Response(s).arrayBuffer().then(function (ab) { return dek.decode(ab); });
  }
  return Promise.resolve({ isi: isi, ada: function (n) { return !!entri[n]; } });
}

function xlsxXml(teks) { return new DOMParser().parseFromString(teks, "application/xml"); }
function xlsxKolomIndeks(ref) {
  var h = String(ref).replace(/[0-9]/g, "").toUpperCase(), n = 0;
  for (var i = 0; i < h.length; i++) n = n * 26 + (h.charCodeAt(i) - 64);
  return n - 1;
}

// → Promise<string[][]> baris-baris lembar pertama (nilai sel sebagai teks)
function xlsxBacaLembarPertama(buf, namaLembar) {
  return xlsxBacaZip(buf).then(function (z) {
    return Promise.all([z.isi("xl/workbook.xml"), z.isi("xl/_rels/workbook.xml.rels"), z.isi("xl/sharedStrings.xml")]).then(function (h) {
      if (!h[0]) throw new Error("Bukan berkas .xlsx yang valid.");
      var wb = xlsxXml(h[0]), sheet = wb.getElementsByTagName("sheet")[0];
      if (namaLembar) { // pilih lembar bernama bila ada; kalau tidak, lembar pertama
        var semuaLembar = wb.getElementsByTagName("sheet");
        for (var li = 0; li < semuaLembar.length; li++) {
          if (String(semuaLembar[li].getAttribute("name") || "").toLowerCase() === namaLembar.toLowerCase()) { sheet = semuaLembar[li]; break; }
        }
      }
      var path = "xl/worksheets/sheet1.xml";
      if (sheet && h[1]) {
        var rid = sheet.getAttribute("r:id") || sheet.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
        var rels = xlsxXml(h[1]).getElementsByTagName("Relationship");
        for (var i = 0; i < rels.length; i++) {
          if (rels[i].getAttribute("Id") === rid) {
            var t = rels[i].getAttribute("Target");
            path = t.charAt(0) === "/" ? t.slice(1) : "xl/" + t.replace(/^\.\//, "");
          }
        }
      }
      var bersama = [];
      if (h[2]) {
        var si = xlsxXml(h[2]).getElementsByTagName("si");
        for (var j = 0; j < si.length; j++) {
          var ts = si[j].getElementsByTagName("t"), s = "";
          for (var k = 0; k < ts.length; k++) {
            if (ts[k].parentNode.nodeName === "rPh") continue; // furigana
            s += ts[k].textContent;
          }
          bersama.push(s);
        }
      }
      return z.isi(path).then(function (xml) {
        if (!xml) throw new Error("Lembar pertama tidak ditemukan.");
        var baris = xlsxXml(xml).getElementsByTagName("row"), hasil = [];
        for (var r = 0; r < baris.length; r++) {
          var no = Number(baris[r].getAttribute("r")) || (r + 1), arr = hasil[no - 1] = [];
          var sel = baris[r].getElementsByTagName("c");
          for (var c = 0; c < sel.length; c++) {
            var tipe = sel[c].getAttribute("t"), ref = sel[c].getAttribute("r"), ix = ref ? xlsxKolomIndeks(ref) : c, nilai = "";
            var v = sel[c].getElementsByTagName("v")[0];
            if (tipe === "inlineStr") {
              var tt = sel[c].getElementsByTagName("t"); for (var q = 0; q < tt.length; q++) nilai += tt[q].textContent;
            } else if (v) {
              nilai = tipe === "s" ? (bersama[Number(v.textContent)] || "") : v.textContent;
            }
            arr[ix] = nilai;
          }
        }
        for (var x = 0; x < hasil.length; x++) if (!hasil[x]) hasil[x] = [];
        return hasil;
      });
    });
  });
}

// ---------- Saran golongan (hanya petunjuk di Excel, tidak ikut diimpor) ----------
function imporSaranGolongan(o) {
  var t = (String(o.nama_utama || "") + " " + String(o.satuan || "")).toLowerCase();
  if (/\b(infus|infuse)\b|\bnacl\b.*(500|100)|ringer|dextrose.*(500|100)/.test(t)) return "infus";
  if (/inj|ampul|vial/.test(t)) return "injeksi";
  if (/sirup|syr|suspensi|susp\b|drop|elixir|eliksir/.test(t)) return "sirup";
  if (/salep|krim|cream|gel\b|ointment|oint|tetes|eye|ear|mata|telinga/.test(t)) return "luar";
  if (/tablet|tab\b|kapsul|kaplet|caplet|capsule/.test(t)) return "tablet";
  return "";
}

// Saran berdasarkan obat yang sudah terisi: golongan terbanyak pada kategori + satuan yang sama
// (min. 3 obat terisi dan ≥ 70% sama), lalu pada kategori yang sama; bila tidak meyakinkan, pakai tebakan kata kunci.
function imporBangunSaran(semua) {
  var gKS = {}, gK = {};
  function tambah(peta, kunci, g) { var m = peta[kunci] || (peta[kunci] = { n: 0, c: {} }); m.n++; m.c[g] = (m.c[g] || 0) + 1; }
  semua.forEach(function (o) {
    if (!o.golongan) return;
    tambah(gKS, (o.kategori || "") + "|" + String(o.satuan || "").toLowerCase(), o.golongan);
    tambah(gK, o.kategori || "", o.golongan);
  });
  function menang(m) {
    if (!m || m.n < 3) return "";
    var top = "", n = 0;
    Object.keys(m.c).forEach(function (g) { if (m.c[g] > n) { n = m.c[g]; top = g; } });
    return n / m.n >= 0.7 ? top : "";
  }
  return function (o) {
    return menang(gKS[(o.kategori || "") + "|" + String(o.satuan || "").toLowerCase()]) || menang(gK[o.kategori || ""]) || imporSaranGolongan(o);
  };
}

function imporNomor(teks) {
  var s = String(teks).trim().replace(",", ".");
  if (s === "" || !/^\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
}

// ---------- Tampilan ----------
function bukaImporObat(onSelesai) {
  var overlay = el("div", { class: "modal-overlay", role: "dialog", "aria-modal": "true", "aria-label": "Isi massal dari Excel" });
  function tutup() { overlay.remove(); }
  tutupBilaKlikLuar(overlay, tutup);
  var kotak = el("div", { class: "modal-kotak" });
  overlay.appendChild(kotak);
  var tombolX = el("button", { type: "button", class: "modal-tutup", "aria-label": "Tutup" }, "✕");
  tombolX.addEventListener("click", function () { tutup(); if (adaPerubahan && onSelesai) onSelesai(); });
  kotak.appendChild(el("div", { class: "modal-judul" }, [el("strong", {}, "Isi massal dari Excel"), tombolX]));
  var adaPerubahan = false;

  var badan = el("div", { class: "mob-form" });
  kotak.appendChild(badan);
  var pesan = el("p", { class: "pesan", hidden: true, "aria-live": "polite" });
  function tampilPesan(t, galat) { pesan.textContent = t; pesan.className = "pesan" + (galat ? " galat" : ""); pesan.hidden = !t; }

  badan.appendChild(el("p", { style: "margin-top:0" }, "1. Unduh Excel berisi semua obat aktif, isi kolom Golongan / rak dan Satuan kemasan, lalu 2. unggah kembali. Sel kosong tidak mengubah apa-apa; isi tanda - untuk mengosongkan."));

  var tUnduh = el("button", { type: "button", class: "btn btn-garis" }, "Unduh Excel");
  var cache = null;
  function muatObat() {
    if (cache) return Promise.resolve(cache);
    return fetchSemua("daftar_obat", { sort: "kode", expand: "kategori" }).then(function (semua) { cache = semua; return semua; });
  }
  // Pilihan field golongan dibaca dari skema PocketBase (admin); bila gagal, pakai pilihan bawaan + yang terpakai
  function muatPilihanGolongan(semua) {
    var cadangan = ["tablet", "sirup", "infus", "injeksi", "luar", "alkes", "reagen", "narkotika", "psikotropika"];
    semua.forEach(function (o) { if (o.golongan && cadangan.indexOf(o.golongan) < 0) cadangan.push(o.golongan); });
    var sesi = LPLPO.sesi() || {};
    return fetch(window.LPLPO_CONFIG.API + "/api/collections/daftar_obat", { headers: { Authorization: sesi.token || "" } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (c) {
        var f = c && c.schema && c.schema.filter(function (x) { return x.name === "golongan"; })[0];
        var v = f && f.options && f.options.values;
        return v && v.length ? v : cadangan;
      }, function () { return cadangan; });
  }
  tUnduh.addEventListener("click", function () {
    tUnduh.disabled = true; tampilPesan("Menyiapkan...", false);
    muatObat().then(function (semua) {
      return muatPilihanGolongan(semua).then(function (pil) { return [semua, pil]; });
    }).then(function (hh) {
      var semua = hh[0], pilihan = hh[1];
      tUnduh.disabled = false; tampilPesan("", false);
      var aktif = semua.filter(function (o) { return o.aktif !== false; });
      var saran = imporBangunSaran(semua);
      var baris = [[
        { v: "Kode", g: "header" }, { v: "Nama obat", g: "header" }, { v: "Satuan", g: "header" }, { v: "Kategori", g: "header" },
        { v: "Golongan / rak", g: "header" }, { v: "Satuan kemasan", g: "header" }, { v: "Kelipatan unit", g: "header" }, { v: "Saran golongan (tidak diimpor)", g: "header" }
      ]];
      aktif.forEach(function (o) {
        var kat = (o.expand && o.expand.kategori && o.expand.kategori.nama) || "";
        baris.push([
          { v: o.kode || "", g: "teks" }, { v: o.nama_utama || "", g: "teks" }, { v: o.satuan || "", g: "teks" }, { v: kat, g: "teks" },
          { v: o.golongan || "", g: "teks" }, o.satuan_kemasan ? { v: Number(o.satuan_kemasan), g: "angka" } : { v: "", g: "teks" },
          o.kelipatan_unit ? { v: Number(o.kelipatan_unit), g: "angka" } : { v: "", g: "teks" },
          { v: o.golongan ? "" : saran(o), g: "teks" }
        ]);
      });
      var petunjuk = [
        [{ v: "Petunjuk", g: "judul" }],
        [{ v: "Isi hanya kolom Golongan / rak dan Satuan kemasan di lembar Obat. Kolom lain jangan diubah (kode dipakai untuk mencocokkan).", g: "teks" }],
        [{ v: "Golongan / rak: pilih dari dropdown di sel (daftarnya dibaca dari PocketBase saat Excel diunduh; pilih - untuk mengosongkan).", g: "teks" }],
        [{ v: "Satuan kemasan: angka, kemasan IFK untuk LPLPO, mis. 100 = saran permintaan ke IFK dibulatkan ke atas per 100.", g: "teks" }],
        [{ v: "Kelipatan unit: angka, kelipatan yang boleh diminta unit (mis. 10 = per strip). Kosong = bebas.", g: "teks" }],
        [{ v: "Sel kosong = tidak diubah. Isi tanda - untuk mengosongkan isi yang sudah ada.", g: "teks" }],
        [{ v: "Kolom Saran golongan hanya tebakan (mengikuti obat yang sudah terisi pada kategori dan satuan yang sama, atau dari kata di nama); salin ke kolom Golongan / rak bila cocok.", g: "teks" }]
      ];
      unduhBlob(buatXlsx([
        { nama: "Obat", kolom: [10, 44, 12, 22, 18, 16, 16, 28], baris: baris, bekuBaris: 1, bekuKolom: 2,
          validasi: [{ rentang: "E2:E" + (baris.length + 50), daftar: pilihan.concat(["-"]) }] },
        { nama: "Petunjuk", kolom: [120], baris: petunjuk }
      ]), "Isi golongan dan satuan kemasan.xlsx");
    }, function (err) {
      tUnduh.disabled = false; tampilPesan((err && err.pesan) || "Gagal memuat daftar obat.", true);
    });
  });
  badan.appendChild(el("div", { class: "field" }, [tUnduh]));

  var inpBerkas = el("input", { type: "file", id: "impor-obat-berkas", accept: ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  badan.appendChild(el("div", { class: "field" }, [el("label", { "for": "impor-obat-berkas" }, "Unggah Excel yang sudah diisi"), inpBerkas]));
  badan.appendChild(pesan);
  var hasil = el("div", { "aria-live": "polite" });
  badan.appendChild(hasil);

  inpBerkas.addEventListener("change", function () {
    var f = inpBerkas.files && inpBerkas.files[0];
    hasil.textContent = ""; if (!f) return;
    tampilPesan("Membaca berkas...", false);
    var baca = f.arrayBuffer ? f.arrayBuffer() : new Response(f).arrayBuffer();
    Promise.all([baca.then(xlsxBacaLembarPertama), muatObat()]).then(function (h) {
      tampilPesan("", false);
      tinjau(h[0], h[1]);
    }, function (err) {
      tampilPesan((err && (err.pesan || err.message)) || "Gagal membaca berkas.", true);
    });
  });

  function tinjau(baris, obat) {
    var kepala = (baris[0] || []).map(function (x) { return String(x || "").trim().toLowerCase(); });
    function kol(awalan) { for (var i = 0; i < kepala.length; i++) if (kepala[i].indexOf(awalan) === 0) return i; return -1; }
    var cKode = kol("kode"), cGol = kol("golongan"), cKem = kol("satuan kemasan"), cKel = kol("kelipatan unit");
    if (cKode < 0 || (cGol < 0 && cKem < 0 && cKel < 0)) {
      tampilPesan("Judul kolom tidak dikenali. Pakai Excel hasil unduhan dari tombol di atas (kolom Kode, lalu Golongan / rak, Satuan kemasan, dan/atau Kelipatan unit).", true);
      return;
    }
    var peta = {}; obat.forEach(function (o) { if (o.kode) peta[String(o.kode).toUpperCase()] = o; });
    var perubahan = [], sama = 0, tidakDikenal = [], salahAngka = [];
    for (var r = 1; r < baris.length; r++) {
      var b = baris[r], kode = String(b[cKode] || "").trim().toUpperCase();
      if (!kode) continue;
      var o = peta[kode];
      if (!o) { tidakDikenal.push(kode); continue; }
      var patch = {}, ket = [];
      if (cGol >= 0) {
        var g = String(b[cGol] === undefined ? "" : b[cGol]).trim().toLowerCase();
        if (g !== "") {
          var baru = g === "-" ? "" : g;
          if (baru !== String(o.golongan || "")) { patch.golongan = baru; ket.push("golongan: " + (o.golongan || "kosong") + " → " + (baru || "kosong")); }
        }
      }
      if (cKem >= 0) {
        var k = String(b[cKem] === undefined ? "" : b[cKem]).trim();
        if (k !== "") {
          var n = k === "-" ? 0 : imporNomor(k);
          if (n === null) { salahAngka.push(kode); }
          else if (n !== (Number(o.satuan_kemasan) || 0)) { patch.satuan_kemasan = n; ket.push("kemasan: " + (o.satuan_kemasan || "kosong") + " → " + (n || "kosong")); }
        }
      }
      if (cKel >= 0) {
        var kl = String(b[cKel] === undefined ? "" : b[cKel]).trim();
        if (kl !== "") {
          var m = kl === "-" ? 0 : imporNomor(kl);
          if (m === null) { salahAngka.push(kode); }
          else if (m !== (Number(o.kelipatan_unit) || 0)) { patch.kelipatan_unit = m; ket.push("kelipatan unit: " + (o.kelipatan_unit || "kosong") + " → " + (m || "kosong")); }
        }
      }
      if (ket.length) perubahan.push({ o: o, patch: patch, ket: ket.join("; ") }); else sama++;
    }
    hasil.textContent = "";
    var ringkas = perubahan.length + " obat akan diubah · " + sama + " tidak berubah";
    if (tidakDikenal.length) ringkas += " · " + tidakDikenal.length + " kode tidak dikenal (dilewati: " + tidakDikenal.slice(0, 5).join(", ") + (tidakDikenal.length > 5 ? ", …" : "") + ")";
    if (salahAngka.length) ringkas += " · " + salahAngka.length + " isian angka (kemasan/kelipatan) bukan angka (dilewati: " + salahAngka.slice(0, 5).join(", ") + (salahAngka.length > 5 ? ", …" : "") + ")";
    hasil.appendChild(el("p", {}, ringkas + "."));
    if (!perubahan.length) return;
    var contoh = perubahan.slice(0, 15).map(function (p) {
      return el("li", {}, (p.o.kode || "") + " · " + (p.o.nama_utama || "") + " — " + p.ket);
    });
    hasil.appendChild(el("ul", { style: "font-size:13px; padding-left:18px; max-height:200px; overflow:auto" }, contoh));
    if (perubahan.length > 15) hasil.appendChild(el("p", { class: "pudar", style: "font-size:12px" }, "…dan " + (perubahan.length - 15) + " lainnya."));
    var tTerap = el("button", { type: "button", class: "btn btn-hijau" }, "Terapkan " + perubahan.length + " perubahan");
    hasil.appendChild(tTerap);
    tTerap.addEventListener("click", function () { terapkan(perubahan, tTerap); });
  }

  function terapkan(perubahan, tombol) {
    tombol.disabled = true; inpBerkas.disabled = true;
    var selesai = 0, ok = 0, gagal = [], urutan = 0;
    function progres() { tampilPesan("Menyimpan " + selesai + " / " + perubahan.length + "...", false); }
    progres();
    function satu() {
      if (urutan >= perubahan.length) return Promise.resolve();
      var p = perubahan[urutan++];
      return LPLPO.ubah("daftar_obat", p.o.id, p.patch).then(function (rec) {
        // PocketBase mengabaikan field yang tidak ada; pastikan benar-benar tersimpan
        var simpan = true;
        for (var k in p.patch) { if (String(rec[k] === undefined ? "" : rec[k]) !== String(p.patch[k])) simpan = false; }
        if (simpan) ok++; else gagal.push({ kode: p.o.kode, alasan: "tidak tersimpan (field belum ada di PocketBase?)" });
      }, function (err) {
        if (err && (err.status === 401 || err.status === 403)) { gagal.push({ kode: p.o.kode, alasan: "sesi habis" }); urutan = perubahan.length; return; }
        gagal.push({ kode: p.o.kode, alasan: "ditolak PocketBase" + (p.patch.golongan ? " (golongan \"" + p.patch.golongan + "\" belum ada di pilihan field?)" : "") });
      }).then(function () { selesai++; progres(); return satu(); });
    }
    Promise.all([satu(), satu(), satu(), satu()]).then(function () {
      if (ok) adaPerubahan = true;
      hasil.textContent = "";
      var t = ok + " obat berhasil diubah" + (gagal.length ? ", " + gagal.length + " gagal." : ".");
      tampilPesan(t, gagal.length > 0);
      if (gagal.length) {
        hasil.appendChild(el("ul", { style: "font-size:13px; padding-left:18px; max-height:200px; overflow:auto" },
          gagal.slice(0, 20).map(function (g) { return el("li", {}, g.kode + " — " + g.alasan); })));
        if (gagal.length > 20) hasil.appendChild(el("p", { class: "pudar", style: "font-size:12px" }, "…dan " + (gagal.length - 20) + " lainnya."));
        hasil.appendChild(el("p", { class: "pudar", style: "font-size:12px" }, "Tambahkan pilihan yang kurang di PocketBase, lalu unggah ulang berkas yang sama; obat yang sudah berubah dilewati otomatis."));
      }
      cache = null; inpBerkas.value = ""; inpBerkas.disabled = false;
    });
  }

  document.body.appendChild(overlay);
}
