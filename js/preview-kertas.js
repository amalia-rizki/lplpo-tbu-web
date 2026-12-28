// Pratinjau kertas untuk laporan LPLPO: lembar yang sama dengan Excel, ditampilkan seperti kertas A4 landscape (hitam di atas putih,
// walaupun tema gelap), lengkap dengan tanggal dan blok tanda tangan. "Cetak / simpan PDF" memakai fitur cetak browser
// (pilih "Save as PDF" bila memerlukan file). Batas halaman ditentukan browser saat mencetak; kepala tabel diulang tiap halaman.

// Kolom tanda tangan tiap jenis laporan (peran dari koleksi penanda_tangan).
var KP_TTD = {
  bulanan: [
    { peran: "Kepala Dinas", sapaan: "Mengetahui," },
    { peran: "Kepala Instalasi Farmasi" },
    { peran: "Kasubag Tata Usaha" },
    { peran: "Pengelola Obat" }
  ],
  register: [
    { peran: "Kepala Puskesmas", sapaan: "Mengetahui," },
    { peran: "Pengelola Obat" }
  ]
};

function kpIdxKolom(huruf) {
  var n = 0;
  for (var i = 0; i < huruf.length; i++) n = n * 26 + (huruf.charCodeAt(i) - 64);
  return n - 1;
}
function kpUraiRef(ref) {
  var m = /^([A-Z]+)(\d+)$/.exec(ref);
  return { k: kpIdxKolom(m[1]), b: Number(m[2]) - 1 };
}

function kpTanggalIndonesia(iso) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  if (!m) return "";
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}

// Lembar (model yang sama dengan penulis Excel: baris[][] berisi {v,g}) menjadi elemen HTML.
function kpLembarKeDom(lembar) {
  var baris = lembar.baris;
  var awalH = (lembar.cetakUlang ? lembar.cetakUlang[0] : 1) - 1;   // indeks baris judul kolom pertama
  var akhirH = (lembar.cetakUlang ? lembar.cetakUlang[1] : 1) - 1;
  var gabung = {}, tertutup = {};
  (lembar.gabung || []).forEach(function (m) {
    var p = m.split(":"), a = kpUraiRef(p[0]), z = kpUraiRef(p[1]);
    if (a.b < awalH) return;
    gabung[a.b + "," + a.k] = { baris: z.b - a.b + 1, kolom: z.k - a.k + 1 };
    for (var r = a.b; r <= z.b; r++) for (var k = a.k; k <= z.k; k++) if (r !== a.b || k !== a.k) tertutup[r + "," + k] = true;
  });
  var jmlKol = 0;
  for (var i = awalH; i <= akhirH; i++) jmlKol = Math.max(jmlKol, baris[i].length);

  var akar = el("div", { class: "kp-isi" });
  // Judul dan keterangan di atas tabel
  var ket = el("div", { class: "kp-ket" });
  for (var r0 = 0; r0 < awalH; r0++) {
    var sel = (baris[r0] || []).filter(function (c) { return c && c.v !== "" && c.v !== null && c.v !== undefined; });
    if (!sel.length) continue;
    var adaSel = (baris[r0] || []).filter(function (c) { return c; }).length;
    if (sel.length === 1 && sel[0].g !== "judul" && adaSel >= 2) continue;   // "label : (kosong)" tidak dicetak
    if (sel.length === 1 && sel[0].g === "judul") akar.appendChild(el("h1", { class: "kp-judul" }, String(sel[0].v)));
    else if (sel.length >= 2) ket.appendChild(el("div", { class: "kp-ket-baris" }, [el("span", { class: "kp-ket-label" }, String(sel[0].v)), el("span", {}, ": " + sel.slice(1).map(function (c) { return c.v; }).join(" "))]));
    else ket.appendChild(el("div", { class: "kp-baris-tebal" }, String(sel[0].v)));
  }
  akar.appendChild(ket);

  var total = 0;
  (lembar.kolom || []).forEach(function (w) { total += w; });
  var kg = el("colgroup");
  for (var k0 = 0; k0 < jmlKol; k0++) kg.appendChild(el("col", { style: "width:" + Math.round(((lembar.kolom || [])[k0] || 10) / (total || 1) * 1000) / 10 + "%" }));
  var tabel = el("table", { class: "kp-tabel" + (jmlKol > 18 ? " kp-rapat" : "") }, [kg]);
  var kepala = el("thead"), badan = el("tbody");

  function tulisSel(c, r, k) {
    if (tertutup[r + "," + k]) return null;
    var g = c && c.g ? c.g : "teks";
    var v = c && c.v !== undefined && c.v !== null ? c.v : "";
    var teks = v;
    if (typeof v === "number") teks = lplpoAngka(v, g === "angka1" ? 1 : 2);
    var atr = { class: "kp-" + g };
    var m = gabung[r + "," + k];
    if (m) { if (m.kolom > 1) atr.colspan = String(m.kolom); if (m.baris > 1) atr.rowspan = String(m.baris); }
    return el(g === "header" ? "th" : "td", atr, String(teks));
  }
  for (var r = awalH; r < baris.length; r++) {
    var row = baris[r];
    if (!row || !row.length) continue;
    var tr = el("tr", r > akhirH && row[0] && row[0].g === "bagian" ? { class: "kp-tr-bagian" } : {});
    for (var k = 0; k < jmlKol; k++) {
      var td = tulisSel(row[k], r, k);
      if (td) tr.appendChild(td);
    }
    (r <= akhirH ? kepala : badan).appendChild(tr);
  }
  tabel.appendChild(kepala);
  tabel.appendChild(badan);
  akar.appendChild(tabel);
  return akar;
}

// Blok tanda tangan. pilihan[i] = orang (baris penanda_tangan) atau null untuk kolom ke-i.
function kpTtdDom(slot, pilihan, tempat, tanggal, namaPuskesmas) {
  var wadah = el("div", { class: "kp-ttd" });
  var tgl = kpTanggalIndonesia(tanggal);
  if (tgl) wadah.appendChild(el("div", { class: "kp-ttd-tgl" }, (tempat ? tempat + ", " : "") + tgl));
  var kolom = el("div", { class: "kp-ttd-kolom" });
  slot.forEach(function (s, i) {
    var o = pilihan[i];
    var garis = [];
    garis.push(el("div", { class: "kp-ttd-atas" }, s.sapaan || "\u00a0"));
    if (o) {
      if (s.peran === "Kepala Puskesmas" && o.peran !== "Kepala Puskesmas") {
        garis.push(el("div", {}, "a.n Kepala Puskesmas " + (namaPuskesmas || "")));
        garis.push(el("div", {}, o.jabatan || ""));
      } else {
        garis.push(el("div", {}, o.jabatan || ""));
      }
    }
    garis.push(el("div", { class: "kp-ttd-ruang" }));
    garis.push(el("div", { class: "kp-ttd-nama" }, o ? (o.nama || "") : "(..............................)"));
    if (o && o.nip) garis.push(el("div", {}, "NIP. " + o.nip));
    kolom.appendChild(el("div", { class: "kp-ttd-sel" }, garis));
  });
  wadah.appendChild(kolom);
  return wadah;
}

// opsi: { judul, lembar (model), jenis: "bulanan"|"register", bulan: "YYYY-MM" (menentukan penanda tangan yang berlaku),
//         tanggal: "YYYY-MM-DD" (tanggal di atas tanda tangan), pengaturan (hasil lplpoBacaPengaturan) }
function bukaPreviewKertas(opsi) {
  var slot = KP_TTD[opsi.jenis] || [];
  var p = opsi.pengaturan || {};
  var overlay = el("div", { class: "kp-overlay", role: "dialog", "aria-modal": "true", "aria-label": "Pratinjau " + opsi.judul });
  var bar = el("div", { class: "kp-bar" });
  var tTutup = el("button", { type: "button", class: "btn btn-garis" }, "\u2190 Tutup");
  var tCetak = el("button", { type: "button", class: "btn btn-utama" }, "Cetak / simpan PDF");
  var inpTgl = el("input", { type: "date", id: "kp-tgl", value: opsi.tanggal || "", "aria-label": "Tanggal laporan" });
  var daftarPilih = el("div", { class: "kp-pilih" });
  bar.appendChild(el("strong", { class: "kp-bar-judul" }, "Pratinjau: " + opsi.judul));
  bar.appendChild(tTutup); bar.appendChild(tCetak);
  bar.appendChild(el("label", { "for": "kp-tgl", class: "kp-label" }, ["Tanggal ", inpTgl]));
  bar.appendChild(daftarPilih);

  var kertas = el("div", { class: "kp-lembar" });
  var bungkus = el("div", { class: "kp-gulung" }, [kertas]);
  var catatan = el("p", { class: "kp-catatan" }, "Tampilan di layar menyerupai kertas A4 landscape. Batas halaman ditentukan saat mencetak; kepala tabel diulang di tiap halaman. " +
    "Untuk menyimpan PDF, pilih \"Save as PDF\" di jendela cetak.");
  overlay.appendChild(bar);
  overlay.appendChild(bungkus);
  overlay.appendChild(catatan);

  var data = [], orang = [], pilihan = [], blokTtd = null, lembarDom = null;
  function tutup() {
    overlay.remove();
    document.body.classList.remove("kp-cetak");
    document.removeEventListener("keydown", tombolEsc);
  }
  function tombolEsc(e) { if (e.key === "Escape") tutup(); }

  function gambarTtd() {
    var baru = kpTtdDom(slot, pilihan, p.namaPuskesmas || "", inpTgl.value, p.namaPuskesmas || "");
    if (blokTtd) kertas.replaceChild(baru, blokTtd); else kertas.appendChild(baru);
    blokTtd = baru;
  }
  function bangunPilihan() {
    daftarPilih.textContent = "";
    var berlaku = ptBerlaku(data, opsi.bulan);
    pilihan = slot.map(function (s) { return berlaku[s.peran] || null; });
    slot.forEach(function (s, i) {
      var sel = el("select", { id: "kp-pil-" + i, "aria-label": "Ditandatangani oleh (kolom " + s.peran + ")" }, [el("option", { value: "" }, "(kosong)")].concat(
        orang.map(function (o) {
          var op = el("option", { value: o.id }, (o.nama || "") + " \u2013 " + (o.peran || ""));
          if (pilihan[i] && (o.nip || o.nama) === (pilihan[i].nip || pilihan[i].nama)) op.selected = true;
          return op;
        })
      ));
      sel.addEventListener("change", function () {
        pilihan[i] = orang.filter(function (o) { return o.id === sel.value; })[0] || null;
        gambarTtd();
      });
      daftarPilih.appendChild(el("label", { "for": sel.id, class: "kp-label" }, [s.peran + ": ", sel]));
    });
  }

  document.body.appendChild(overlay);
  document.body.classList.add("kp-cetak");
  document.addEventListener("keydown", tombolEsc);
  tTutup.addEventListener("click", tutup);
  tCetak.addEventListener("click", function () { window.print(); });
  inpTgl.addEventListener("change", gambarTtd);

  try { lembarDom = kpLembarKeDom(opsi.lembar); } catch (e) { kertas.appendChild(el("p", { class: "pesan galat" }, "Gagal menyusun pratinjau: " + (e && e.message))); return; }
  kertas.appendChild(lembarDom);
  ptMuat().then(function (items) {
    data = items;
    orang = ptOrang(items, opsi.bulan);
    bangunPilihan();
    gambarTtd();
    if (!items.length) catatan.textContent = "Data penanda tangan belum ada (Pengaturan \u2192 Penanda tangan), jadi kolom tanda tangan dikosongkan. " + catatan.textContent;
  }, function () {
    bangunPilihan(); gambarTtd();
    catatan.textContent = "Data penanda tangan tidak bisa dimuat (koleksi penanda_tangan belum ada?). " + catatan.textContent;
  });
  tCetak.focus();
}
