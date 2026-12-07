// Ekspor CSV lewat URL ("pintu belakang"): tambahkan ?csv=1 di belakang alamat halaman,
// mis. #/stok/obat/<id>?csv=1 . Tidak ada tombol di layar.
//   csv=1 / csv=2 ...  tabel ke-1, ke-2 ... di halaman (urutan dari atas)
//   csv=daftar         tampilkan daftar tabel yang tersedia
//   csv=<teks>         tabel yang judulnya memuat teks itu (mis. csv=transaksi)
//   &sep=,             pemisah koma (bawaan titik koma, cocok untuk Excel Indonesia)
// Isi yang diekspor = tabel yang sedang tampil di halaman (tab/filter aktif ikut).

// Dibaca dan dibuang dari alamat SEBELUM halaman dirender, supaya halaman tidak ikut membaca parameter ini
// dan refresh tidak mengunduh ulang.
function ambilPermintaanCsv() {
  var h = location.hash || "";
  var i = h.indexOf("?");
  if (i < 0) return null;
  var qp = {}, sisa = [];
  h.slice(i + 1).split("&").forEach(function (kv) {
    if (!kv) return;
    var p = kv.split("=");
    var k = decodeURIComponent(p[0]);
    if (k === "csv" || k === "sep" || k === "mentah" || k === "dari" || k === "sampai") qp[k] = decodeURIComponent(p[1] || "");
    else sisa.push(kv);
  });
  if (qp.csv === undefined) return null;
  var baru = h.slice(0, i) + (sisa.length ? "?" + sisa.join("&") : "");
  try { history.replaceState(null, "", location.pathname + location.search + baru); } catch (e) {}
  return { nama: qp.csv || "1", sep: qp.sep === "," ? "," : ";", mentah: qp.mentah === "1", dari: qp.dari || "", sampai: qp.sampai || "" };
}

function teksSelCsv(td) {
  if (td.hasAttribute("data-csv")) return td.getAttribute("data-csv");
  var salin = td.cloneNode(true);
  // buang bagian yang sedang tersembunyi di layar (mis. kotak isian tanggal/jumlah yang belum dibuka)
  var asli = td.querySelectorAll("*"), kloning = salin.querySelectorAll("*");
  for (var q = asli.length - 1; q >= 0; q--) {
    if (!asli[q].offsetParent && asli[q].getClientRects().length === 0) kloning[q].remove();
  }
  var teksTombol = [].map.call(salin.querySelectorAll("button"), function (x) { return x.textContent.trim(); })
    .filter(function (x) { return x && !/^(ubah|hapus|edit|[✎✏🗑×✕✖\uFE0F\s]+)$/i.test(x); }).join(" ");
  [].forEach.call(salin.querySelectorAll("button, .sembunyi-csv"), function (x) { x.remove(); });
  [].forEach.call(salin.querySelectorAll("input, select, textarea"), function (x) {
    var v = x.tagName === "SELECT" ? (x.options[x.selectedIndex] ? x.options[x.selectedIndex].textContent : "") : x.value;
    x.parentNode.replaceChild(document.createTextNode(v || ""), x);
  });
  var t = salin.textContent.replace(/\s+/g, " ").trim();
  if (!t) t = teksTombol.replace(/^[✓✗●◆○\s]+/, ""); // mis. tombol status Aktif/Nonaktif
  // Angka berformat Indonesia (1.234 atau 1.234,5) → angka polos (1234 / 1234.5)
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t) || /^-?\d+,\d+$/.test(t)) t = t.replace(/\./g, "").replace(",", ".");
  return t;
}

function namaTabelCsv(tabel, no) {
  var cap = tabel.querySelector("caption");
  if (cap && cap.textContent.trim()) return cap.textContent.trim();
  var a = tabel.getAttribute("aria-label");
  if (a) return a;
  // judul terdekat di atas tabel (h2/h3/h4) di dalam halaman
  var n = tabel;
  while (n && n.id !== "isi") {
    var s = n.previousElementSibling;
    while (s) {
      if (/^H[2-4]$/.test(s.tagName)) return s.textContent.trim();
      var hd = s.querySelector && s.querySelector("h2, h3, h4");
      if (hd) return hd.textContent.trim();
      s = s.previousElementSibling;
    }
    n = n.parentNode;
  }
  return "tabel " + no;
}

function daftarTabelHalaman() {
  var hasil = [];
  [].forEach.call(isi.querySelectorAll("table"), function (t) {
    if (!t.offsetParent) return;                       // tersembunyi
    if (!t.querySelector("tbody tr, tr + tr")) return; // kosong
    hasil.push({ tabel: t, nama: namaTabelCsv(t, hasil.length + 1) });
  });
  return hasil;
}

// Satu sel boleh menghasilkan beberapa kolom: <th data-csv-judul="Batch\u001fED"> dan <td data-csv="no\u001ftgl">.
function tabelKeCsv(tabel, sep, mentah) {
  var baris = [];
  [].forEach.call(tabel.rows, function (tr) {
    var sel = [];
    [].forEach.call(tr.cells, function (c) {
      var v = c.tagName === "TH" ? (c.getAttribute("data-csv-judul") || c.textContent.replace(/\s+/g, " ").trim()) : teksSelCsv(c);
      v.split("\u001f").forEach(function (bag) { sel.push(bag); });
      for (var k = 1; k < (c.colSpan || 1); k++) sel.push("");
    });
    baris.push(sel);
  });
  if (!baris.length) return "";
  // buang kolom aksi (judul kosong / Aksi / Ubah / Hapus) dan kolom yang seluruh isinya kosong (mis. Dokumen)
  var judul = baris[0], buang = {};
  judul.forEach(function (j, i) {
    var kosong = baris.slice(1).every(function (b) { return !b[i]; });
    if (!j || /^(aksi|ubah|hapus|edit)$/i.test(j) || kosong) buang[i] = true;
  });
  // Nomor batch yang hanya angka (atau mirip 1E5) dipaksa jadi teks di Excel supaya nol di depan tidak hilang: ="0123".
  // Tambahkan &mentah=1 di alamat untuk teks apa adanya (mis. untuk PowerQuery).
  var kolomBatch = {};
  judul.forEach(function (j, i) { if (/^(no\.? ?)?batch$/i.test(j)) kolomBatch[i] = true; });
  var lindungi = function (v, i) {
    return (!mentah && kolomBatch[i] && /^(\d+|\d+e\d+)$/i.test(v)) ? '="' + v + '"' : v;
  };
  var kutip = function (v) {
    v = String(v === undefined ? "" : v);
    return (v.indexOf(sep) >= 0 || /["\r\n]/.test(v)) ? '"' + v.replace(/"/g, '""') + '"' : v;
  };
  return baris.map(function (b) {
    return b.map(function (v, i) { return b === baris[0] ? v : lindungi(v, i); })
      .filter(function (_, i) { return !buang[i]; }).map(kutip).join(sep);
  }).join("\r\n");
}

function unduhCsv(isiCsv, namaFile) {
  var blob = new Blob(["﻿" + isiCsv], { type: "text/csv;charset=utf-8" });
  var a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = namaFile;
  document.body.appendChild(a);
  a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

function pesanCsv(teks, galat) {
  var p = el("p", { class: "pesan" + (galat ? " galat" : ""), role: "status" }, teks);
  isi.insertBefore(p, isi.firstChild);
  setTimeout(function () { if (p.parentNode) p.remove(); }, 12000);
}

// ---------- ?csv=semua : ekspor SELURUH data dari server (bukan isi layar) ----------
//   #/histori?csv=semua                      semua mutasi (boleh &dari=2026-01-01&sampai=2026-12-31)
//   #/stok?csv=semua                         semua batch beserta obatnya
// Tidak bergantung filter/mode/tab di layar dan tidak dibatasi jumlah baris yang tampil.
function lindungiBatch(v, mentah) { return (!mentah && /^(\d+|\d+e\d+)$/i.test(v)) ? '="' + v + '"' : v; }

function barisKeCsv(judul, baris, sep) {
  var kutip = function (v) {
    v = String(v === undefined || v === null ? "" : v);
    return (v.indexOf(sep) >= 0 || /["\r\n]/.test(v)) ? '"' + v.replace(/"/g, '""') + '"' : v;
  };
  return [judul].concat(baris).map(function (b) { return b.map(kutip).join(sep); }).join("\r\n");
}

function eksporSemuaData(opsi, idHalaman) {
  var tgl = new Date();
  var stempel = tgl.getFullYear() + "-" + String(tgl.getMonth() + 1).padStart(2, "0") + "-" + String(tgl.getDate()).padStart(2, "0");
  var sep = opsi.sep;
  var tugas;
  if (idHalaman === "histori") {
    var f = [];
    if (opsi.dari) f.push('tanggal >= "' + opsi.dari.replace(/["\\]/g, "") + '"');
    if (opsi.sampai) f.push('tanggal <= "' + opsi.sampai.replace(/["\\]/g, "") + '"');
    tugas = {
      nama: "mutasi",
      ambil: function () {
        return fetchSemua("mutasi", { sort: "tanggal,created", filter: f.join(" && "), expand: "obat,unit,batch,obat.kategori" });
      },
      judul: ["Tanggal", "Jenis", "Unit", "Kode obat", "Obat", "Kategori", "Satuan", "Batch", "ED", "Masuk", "Keluar", "Keterangan", "ID"],
      baris: function (m) {
        var x = m.expand || {}, o = x.obat || {}, u = x.unit || {}, b = x.batch || {}, k = (o.expand && o.expand.kategori) || {};
        var masuk = m.jenis === "masuk";
        return [csvTgl(m.tanggal), m.jenis || "", u.nama || "", o.kode || "", o.nama_utama || "", k.kode || "", o.satuan || "",
          lindungiBatch(b.nomor_batch || "", opsi.mentah), csvED(b.expired_date),
          masuk ? m.jumlah : "", masuk ? "" : m.jumlah, m.keterangan || "", m.id];
      }
    };
  } else if (idHalaman === "stok") {
    tugas = {
      nama: "batch",
      ambil: function () { return fetchSemua("batch", { sort: "created", expand: "obat,obat.kategori" }); },
      judul: ["Kode obat", "Obat", "Kategori", "Satuan", "Batch", "ED", "Sisa bulan", "Stok batch", "ID"],
      baris: function (b) {
        var o = (b.expand && b.expand.obat) || {}, k = (o.expand && o.expand.kategori) || {};
        return [o.kode || "", o.nama_utama || "", k.kode || "", o.satuan || "",
          lindungiBatch((b.nomor_batch || "").trim(), opsi.mentah), csvED(b.expired_date), csvSisaBulan(b.expired_date), b.stok_sistem, b.id];
      }
    };
  } else {
    pesanCsv("?csv=semua hanya tersedia di halaman Histori (semua mutasi) dan Stok (semua batch).", true);
    return;
  }
  pesanCsv("Mengambil semua " + tugas.nama + " dari server...");
  tugas.ambil().then(function (items) {
    var baris = items.map(tugas.baris);
    unduhCsv(barisKeCsv(tugas.judul, baris, sep), tugas.nama + "-semua-" + stempel + ".csv");
    pesanCsv(formatAngka(items.length) + " " + tugas.nama + " diekspor.");
  }, function (err) {
    pesanCsv("Gagal mengambil data: " + ((err && (err.pesan || err.message)) || "kesalahan tidak diketahui"), true);
  });
}

// Tunggu sampai halaman selesai dirender (tidak ada perubahan 700 md dan ada minimal satu tabel), lalu ekspor.
function jalankanEkspor(opsi, idHalaman) {
  if (opsi.nama === "semua") { eksporSemuaData(opsi, idHalaman); return; }
  var diam = null, selesai = false, pengamat;
  function kerja() {
    if (selesai) return;
    selesai = true;
    if (pengamat) pengamat.disconnect();
    var daftar = daftarTabelHalaman();
    if (opsi.nama === "daftar") {
      pesanCsv(daftar.length
        ? "Tabel di halaman ini: " + daftar.map(function (d, i) { return (i + 1) + " = " + d.nama; }).join("; ") + ". Pakai ?csv=nomor atau ?csv=teks-judul."
        : "Tidak ada tabel di halaman ini.");
      return;
    }
    var pilih = null;
    if (/^\d+$/.test(opsi.nama)) pilih = daftar[parseInt(opsi.nama, 10) - 1];
    else pilih = daftar.filter(function (d) { return d.nama.toLowerCase().indexOf(opsi.nama.toLowerCase()) >= 0; })[0];
    if (!pilih) {
      pesanCsv("Tabel \"" + opsi.nama + "\" tidak ditemukan. Coba ?csv=daftar.", true);
      return;
    }
    var tgl = new Date();
    var stempel = tgl.getFullYear() + "-" + String(tgl.getMonth() + 1).padStart(2, "0") + "-" + String(tgl.getDate()).padStart(2, "0");
    unduhCsv(tabelKeCsv(pilih.tabel, opsi.sep, opsi.mentah), idHalaman + "-" + stempel + ".csv");
  }
  function tunda() {
    clearTimeout(diam);
    diam = setTimeout(function () {
      if (daftarTabelHalaman().length || opsi.nama === "daftar") kerja(); else tunda();
    }, 700);
  }
  pengamat = new MutationObserver(tunda);
  pengamat.observe(isi, { childList: true, subtree: true, characterData: true });
  tunda();
  setTimeout(kerja, 20000); // batas waktu
}
