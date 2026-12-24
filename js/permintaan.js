// Halaman Permintaan (admin): permintaan dari unit, dikelompokkan per kode permintaan (kiriman).
// Satu tombol "Proses" per kode → membuka Pengeluaran dengan obat terisi (jumlah & batch kosong).
// Jumlah yang diminta tidak pernah diubah admin; yang dicatat adalah jumlah yang diberikan.

var PERMINTAAN_TAB = "belum";

function tglDariRecord(s) { return s ? String(s).slice(0, 10) : ""; }

function selisihHari(iso) {
  // Selisih hari antara tanggal iso dan hari ini (negatif = sudah lewat)
  if (!iso) return null;
  var a = new Date(iso + "T00:00:00"), b = new Date(hariIni() + "T00:00:00");
  return Math.round((a - b) / 86400000);
}

// Kelompokkan baris permintaan_unit per kode (kiriman). Baris tanpa kode berdiri sendiri.
function kelompokkanKiriman(items) {
  var peta = {}, urut = [];
  items.forEach(function (p) {
    var k = p.kiriman || ("id:" + p.id);
    if (!peta[k]) { peta[k] = { kode: p.kiriman || "", unitId: p.unit, unitNama: (p.expand && p.expand.unit && p.expand.unit.nama) || p.unit, unitObj: (p.expand && p.expand.unit) || null, tenggat: tglDariRecord(p.tenggat), dibuat: p.created, baris: [] }; urut.push(peta[k]); }
    peta[k].baris.push(p);
    if (p.created && (!peta[k].dibuat || p.created < peta[k].dibuat)) peta[k].dibuat = p.created;
  });
  return urut;
}

function labelTenggat(iso) {
  var sel = selisihHari(iso);
  if (sel === null) return null;
  if (sel < 0) return { teks: "Terlambat " + (-sel) + " hari", kelas: "koral" };
  if (sel === 0) return { teks: "Hari ini", kelas: "koral" };
  if (sel === 1) return { teks: "Besok", kelas: "segera" };
  return null;
}

var BATAS_RINGKAS_PERMINTAAN = 3;

// Isi kartu: bila lebih dari 3 obat, yang lain disembunyikan dan bisa dibuka dengan "Lihat semua".
function buatIsiKartuPermintaan(g) {
  var ul = el("ul", { style: "list-style:none; margin:8px 0 0; padding:0" });
  var lebih = [];
  g.baris.forEach(function (p, idx) {
    var o = (p.expand && p.expand.obat) || {};
    var penanda = [];
    if (p.kelompok) penanda.push(el("span", { class: "pudar", style: "font-size:12px; margin-left:6px" }, "(kelompok)"));
    if (o.golongan === "narkotika" || o.golongan === "psikotropika") {
      penanda.push(el("span", { class: "lencana segera", style: "margin-left:6px; padding:1px 8px; font-size:12px" }, o.golongan === "narkotika" ? "Narkotika" : "Psikotropika"));
    }
    var li = el("li", { style: "padding:6px 0; border-top:1px solid var(--garis)" }, [
      el("div", { style: "display:flex; justify-content:space-between; gap:12px" }, [
        el("span", {}, [document.createTextNode(o.nama_utama || p.obat || "-")].concat(penanda)),
        el("strong", { style: "white-space:nowrap; font-variant-numeric:tabular-nums" }, formatAngka(Number(p.jumlah_minta) || 0) + " " + (o.satuan || ""))
      ])
    ]);
    if (p.catatan) li.appendChild(el("div", { class: "pudar", style: "font-size:13px; margin-top:2px" }, "Catatan: " + p.catatan));
    if (idx >= BATAS_RINGKAS_PERMINTAAN) { li.hidden = true; lebih.push(li); }
    ul.appendChild(li);
  });
  if (lebih.length) {
    var terbuka = false;
    var tLihat = el("button", { type: "button", class: "tautan-kartu" }, "Lihat semua (" + g.baris.length + " item)");
    tLihat.addEventListener("click", function () {
      terbuka = !terbuka;
      lebih.forEach(function (li) { li.hidden = !terbuka; });
      tLihat.textContent = terbuka ? "Ringkas" : "Lihat semua (" + g.baris.length + " item)";
      tLihat.setAttribute("aria-expanded", terbuka ? "true" : "false");
    });
    ul.appendChild(el("li", { style: "border-top:1px solid var(--garis); padding-top:4px" }, tLihat));
  }
  return ul;
}

function renderPermintaan() {
  isi.textContent = "";
  isi.appendChild(judul("Permintaan dari unit", "Satu kode permintaan = satu kali kiriman dari unit."));
  var qp = bacaQueryHash();
  PERMINTAAN_TAB = qp.tab === "selesai" ? "selesai" : "belum";

  var tab = el("div", { class: "tab" });
  var aBelum = el("a", { href: "#/permintaan" }, "Belum diproses");
  var aSudah = el("a", { href: "#/permintaan?tab=selesai" }, "Sudah diproses");
  tab.appendChild(aBelum); tab.appendChild(aSudah);
  if (PERMINTAAN_TAB === "selesai") aSudah.setAttribute("aria-current", "page"); else aBelum.setAttribute("aria-current", "page");
  isi.appendChild(tab);

  var area = el("div", { class: "batas-dalam" });
  isi.appendChild(area);
  area.appendChild(el("p", { class: "status-koneksi" }, "Memuat data..."));
  if (PERMINTAAN_TAB === "selesai") renderPermintaanSelesai(area); else renderPermintaanBelum(area);
}

function renderPermintaanBelum(area) {
  fetchSemua("permintaan_unit", { sort: "tenggat,created", filter: 'status = "pending"', expand: "unit,obat" }).then(function (items) {
    area.textContent = "";
    var grup = kelompokkanKiriman(items);
    grup.sort(function (a, b) {
      var ta = a.tenggat || "9999-99-99", tb = b.tenggat || "9999-99-99";
      if (ta !== tb) return ta < tb ? -1 : 1;
      return String(a.dibuat) < String(b.dibuat) ? -1 : 1;
    });
    if (!grup.length) {
      area.appendChild(el("p", { class: "status-koneksi" }, "Tidak ada permintaan yang menunggu. 🎉"));
      return;
    }
    area.appendChild(el("p", { class: "pudar", style: "margin:0 0 8px" }, grup.length + " permintaan, diurutkan dari yang paling dekat batas \"Diperlukan sebelum\"."));
    grup.forEach(function (g) {
      var lab = labelTenggat(g.tenggat);
      var kepala = el("div", { style: "display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap" }, [
        el("div", {}, [
          el("strong", { style: "font-size:17px" }, g.unitNama),
          el("div", { class: "pudar", style: "font-size:13px" }, (g.kode ? "Kode " + g.kode + " · " : "") + g.baris.length + " item · dikirim " + formatTglPendek(g.dibuat))
        ]),
        el("div", { style: "text-align:right" }, [
          el("div", { style: "font-size:14px" }, g.tenggat ? "Diperlukan sebelum: " + formatTglPendek(g.tenggat) : "Tanpa batas tanggal"),
          lab ? el("span", { class: "lencana " + lab.kelas, style: "margin-top:4px" }, lab.teks) : document.createTextNode("")
        ])
      ]);
      var tProses = el("button", { type: "button", class: "btn btn-utama" }, "Proses");
      var tTolak = el("button", { type: "button", class: "btn btn-bahaya" }, "Tolak");
      tProses.addEventListener("click", function () {
        location.hash = "#/pengeluaran?permintaan=" + encodeURIComponent(g.kode || ("id:" + g.baris[0].id));
      });
      tTolak.addEventListener("click", function () { dialogTolakPermintaan(g, function () { renderPermintaan(); }); });
      area.appendChild(el("div", { class: "panel", style: "margin-bottom:12px" }, [
        kepala, buatIsiKartuPermintaan(g),
        el("div", { class: "pnr-aksi" }, [tTolak, tProses])
      ]));
    });
  }, function (err) { tanganiGalat(err, renderPermintaan, area); });
}

// Tolak seluruh kode permintaan dengan alasan (teks bebas, dilihat unit di "Permintaan saya")
function dialogTolakPermintaan(g, selesai) {
  var m = buatModal("Tolak permintaan " + (g.kode || ""));
  var ta = el("textarea", { rows: "3", style: "width:100%", placeholder: "Alasan penolakan (boleh dikosongkan)", "aria-label": "Alasan penolakan" });
  var pesan = el("p", { class: "pesan", hidden: true });
  var tBatal = el("button", { type: "button", class: "btn btn-sekunder" }, "Batal");
  var tOk = el("button", { type: "button", class: "btn btn-utama" }, "Tolak permintaan");
  m.kotak.appendChild(el("p", {}, g.unitNama + " · " + g.baris.length + " item. Semua item dalam kode ini akan ditolak."));
  m.kotak.appendChild(ta);
  m.kotak.appendChild(pesan);
  m.kotak.appendChild(el("div", { class: "bilah-simpan" }, [tBatal, tOk]));
  tBatal.addEventListener("click", m.tutup);
  tOk.addEventListener("click", function () {
    var alasan = ta.value.replace(/^\s+|\s+$/g, "");
    tOk.disabled = true; tBatal.disabled = true; tOk.textContent = "Menyimpan...";
    antrianSeri(g.baris.map(function (p) {
      return function () { return LPLPO.ubah("permintaan_unit", p.id, { status: "ditolak", alasan: alasan }); };
    })).then(function () { m.tutup(); selesai(); }, function (err) {
      pesan.textContent = "Gagal menolak: " + (err && err.pesan || "error") + ". Bisa dicoba lagi.";
      pesan.className = "pesan galat"; pesan.hidden = false;
      tOk.disabled = false; tBatal.disabled = false; tOk.textContent = "Tolak permintaan";
    });
  });
  ta.focus();
}

function renderPermintaanSelesai(area) {
  var fUnit = el("select", { "aria-label": "Unit" }, [el("option", { value: "" }, "Semua unit")]);
  var fDari = el("input", { type: "date", "aria-label": "Dari tanggal" });
  var fSampai = el("input", { type: "date", "aria-label": "Sampai tanggal" });
  var hasil = el("div", { class: "batas-dalam" });
  var daftar = [];
  var ps = null;                       // pengaturan alamat dan teks WhatsApp
  var kodeSorot = bacaQueryHash().kode || "";
  var perluGulir = !!kodeSorot;

  function gambar() {
    hasil.textContent = "";
    var u = fUnit.value, d = fDari.value, s = fSampai.value;
    var f = daftar.filter(function (g) {
      var t = tglDariRecord(g.baris[0].updated);
      return (!u || g.unitId === u) && (!d || t >= d) && (!s || t <= s);
    });
    if (!f.length) { hasil.appendChild(el("p", { class: "status-koneksi" }, "Tidak ada data.")); return; }
    f.forEach(function (g) {
      var semuaTolak = g.baris.every(function (p) { return p.status === "ditolak"; });
      var ul = el("ul", { style: "list-style:none; margin:8px 0 0; padding:0" });
      g.baris.forEach(function (p) {
        var o = (p.expand && p.expand.obat) || {};
        var ket = p.status === "ditolak"
          ? "Ditolak" + (p.alasan ? ": " + p.alasan : "")
          : "Diberi " + formatAngka(Number(p.jumlah_beri) || 0) + " dari " + formatAngka(Number(p.jumlah_minta) || 0) + " " + (o.satuan || "");
        ul.appendChild(el("li", { style: "padding:5px 0; border-top:1px solid var(--garis)" }, [
          el("div", {}, o.nama_utama || p.obat || "-"),
          el("div", { class: "pudar", style: "font-size:13px" }, ket)
        ]));
      });
      var tWa = null;
      if (ps) {
        var un = g.unitObj;
        tWa = el("button", { type: "button", class: "btn btn-utama pnr-wa" }, "Kirim WA ke unit");
        if (!un || !un.token_akses) {
          tWa.disabled = true; tWa.title = "Unit ini belum punya tautan";
        } else {
          tWa.addEventListener("click", function () { waBuka(un.no_wa || "", waTeksKabar(g, ps, un)); });
        }
      }
      var kartu = el("div", { class: "panel" + (kodeSorot && g.kode === kodeSorot ? " pnr-sorot" : ""), style: "margin-bottom:10px" }, [
        el("div", { style: "display:flex; justify-content:space-between; gap:12px; flex-wrap:wrap" }, [
          el("div", {}, [el("strong", {}, g.unitNama), el("div", { class: "pudar", style: "font-size:13px" }, (g.kode ? "Kode " + g.kode + " · " : "") + "diproses " + formatTglPendek(g.baris[0].updated))]),
          el("span", { class: "lencana " + (semuaTolak ? "koral" : "aman"), style: "align-self:flex-start" }, semuaTolak ? "Ditolak" : "Selesai")
        ]),
        ul
      ]);
      if (tWa) {
        kartu.appendChild(el("div", { class: "pnr-aksi" }, [tWa]));
        if (g.unitObj && g.unitObj.token_akses && !g.unitObj.no_wa) kartu.appendChild(el("p", { class: "pudar", style: "font-size:13px; margin:6px 0 0" }, "Nomor WA unit belum diisi: pilih kontaknya sendiri di WhatsApp."));
      }
      hasil.appendChild(kartu);
      if (kodeSorot && g.kode === kodeSorot && perluGulir) {
        perluGulir = false;
        setTimeout(function () { if (kartu.scrollIntoView) kartu.scrollIntoView({ block: "center" }); }, 50);
      }
    });
  }
  [fUnit, fDari, fSampai].forEach(function (x) { x.addEventListener("change", gambar); });

  Promise.all([
    fetchSemua("permintaan_unit", { sort: "-updated", filter: 'status != "pending"', expand: "unit,obat" }),
    waMuatPengaturan()
  ]).then(function (h) {
    var items = h[0];
    ps = h[1];
    area.textContent = "";
    daftar = kelompokkanKiriman(items.slice(0, 500));
    var sudah = {};
    daftar.forEach(function (g) { if (!sudah[g.unitId]) { sudah[g.unitId] = 1; fUnit.appendChild(el("option", { value: g.unitId }, g.unitNama)); } });
    area.appendChild(el("div", { class: "panel baris-isian", style: "margin-bottom:12px" }, [
      el("div", { class: "field" }, [el("label", {}, "Unit"), fUnit]),
      el("div", { class: "field" }, [el("label", {}, "Dari"), fDari]),
      el("div", { class: "field" }, [el("label", {}, "Sampai"), fSampai])
    ]));
    area.appendChild(hasil);
    gambar();
  }, function (err) { tanganiGalat(err, renderPermintaan, area); });
}
