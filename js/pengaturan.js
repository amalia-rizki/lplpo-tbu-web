// Halaman Pengaturan (menu tegak) dan Pengaturan Umum


// ---------- Halaman: Pengaturan ----------
// Menu tegak: di HP berupa daftar lalu isi (tombol "← Pengaturan" untuk kembali); di layar lebar menu di kiri, isi di kanan.
var BAGIAN_PENGATURAN = [
  { id: "umum",     nama: "Umum",     ket: "Tema, mode terang/gelap, isi dashboard", judul: "Pengaturan umum", isi: renderPengaturanUmum },
  { id: "aturan",   nama: "Aturan",   ket: "Batas permintaan, masa SO, hitungan LPLPO", judul: "Aturan permintaan dan LPLPO", isi: renderPengaturanAturan },
  { id: "ttd",      nama: "Penanda tangan", ket: "Nama dan jabatan di laporan, per bulan", judul: "Penanda tangan laporan", isi: renderPenandaTangan },
  { id: "link",     nama: "Link unit", ket: "Tautan, QR, dan nomor WhatsApp tiap unit", judul: "Link unit", isi: renderLinkUnit },
  { id: "obat",     nama: "Obat",     ket: "Nama, satuan, aktif/nonaktif", judul: "Obat", isi: daftarObat },
  { id: "unit",     nama: "Unit",     ket: "Unit sumber dan penerima", judul: "Unit", isi: daftarUnit },
  { id: "kategori", nama: "Kategori", ket: "Urutan LPLPO dan warna lencana", judul: "Kategori", isi: daftarKategori },
  { id: "tinjau",   nama: "Tinjau",   ket: "Obat yang mungkin perlu dinonaktifkan", judul: "Tinjau obat", isi: tinjauObat },
  { id: "kelompok", nama: "Kelompok", ket: "Kelompok dan variasi obat", judul: "Kelompok & variasi obat", isi: kelompokObat }
];

function renderPengaturan(sub) {
  // Alamat lama: master, master/obat, master/tinjau, dst → bagian yang sama
  var bagianId = (sub || "").split("?")[0];
  if (bagianId === "master") bagianId = "obat";
  else if (bagianId.indexOf("master/") === 0) bagianId = bagianId.slice("master/".length);
  var adaIsi = !!bagianId;
  var bagian = BAGIAN_PENGATURAN.filter(function (x) { return x.id === bagianId; })[0];
  if (!bagian) { bagian = BAGIAN_PENGATURAN[0]; adaIsi = false; } // tanpa pilihan: HP tampil daftar, layar lebar tampil Umum

  isi.textContent = "";
  isi.appendChild(judul("Pengaturan", "Konfigurasi aplikasi dan pengelolaan master data."));

  var menuNav = el("nav", { class: "peng-menu", "aria-label": "Bagian pengaturan" });
  BAGIAN_PENGATURAN.forEach(function (x) {
    var a = el("a", { href: "#/pengaturan/" + x.id }, [el("strong", {}, x.nama), el("span", {}, x.ket)]);
    if (x.id === bagian.id) a.setAttribute("aria-current", "page");
    menuNav.appendChild(a);
  });
  var area = el("div", { class: "peng-isi batas-dalam" }, [
    el("a", { href: "#/pengaturan", class: "peng-kembali" }, "← Pengaturan"),
    el("h2", { class: "peng-judul" }, bagian.judul)
  ]);
  var konten = el("div", {});
  area.appendChild(konten);
  isi.appendChild(el("div", { class: "peng" + (adaIsi ? " ada-isi" : "") }, [menuNav, area]));
  bagian.isi(konten);
}

function renderPengaturanUmum(area) {
  // ----- Tema warna -----
  var TEMA = [
    { id: "", nama: "Hijau daun", warna: ["#0F7B5F", "#F06A8D", "#DDF1E8"] },
    { id: "biru", nama: "Biru laut", warna: ["#1D5FBF", "#F5A524", "#DCE8F8"] },
    { id: "ungu", nama: "Ungu senja", warna: ["#6D3FC0", "#F06A8D", "#E7DDF6"] }
  ];
  var temaSekarang = "", modeSekarang = "";
  try { temaSekarang = localStorage.getItem("lplpo_tema") || ""; modeSekarang = localStorage.getItem("lplpo_mode") || ""; } catch (e) {}

  var panelTema = el("section", { class: "panel" });
  panelTema.appendChild(el("h3", { style: "margin-top:0" }, "Tema warna"));
  var kotakTema = el("div", { class: "tema-pilihan" });
  var tombolTema = [];
  TEMA.forEach(function (t) {
    var tb = el("button", { type: "button", class: "tema-kartu" }, [
      el("span", { class: "tema-contoh" }, t.warna.map(function (w) { return el("span", { style: "background:" + w }); })),
      el("strong", {}, t.nama)
    ]);
    tb.addEventListener("click", function () {
      temaSekarang = t.id;
      try { if (t.id) localStorage.setItem("lplpo_tema", t.id); else localStorage.removeItem("lplpo_tema"); } catch (e) {}
      terapkanTampilan();
      tandai();
    });
    tombolTema.push([t, tb]);
    kotakTema.appendChild(tb);
  });
  panelTema.appendChild(kotakTema);

  panelTema.appendChild(el("h3", {}, "Mode"));
  var kotakMode = el("div", { class: "tema-pilihan" });
  var tombolMode = [];
  [["", "Ikut HP/komputer"], ["terang", "Terang"], ["gelap", "Gelap"]].forEach(function (m) {
    var tb = el("button", { type: "button", class: "tema-kartu" }, [el("strong", {}, m[1])]);
    tb.addEventListener("click", function () {
      modeSekarang = m[0];
      try { if (m[0]) localStorage.setItem("lplpo_mode", m[0]); else localStorage.removeItem("lplpo_mode"); } catch (e) {}
      terapkanTampilan();
      tandai();
    });
    tombolMode.push([m, tb]);
    kotakMode.appendChild(tb);
  });
  panelTema.appendChild(kotakMode);
  panelTema.appendChild(el("p", { class: "pudar", style: "margin:0" }, "Tema dan mode tersimpan di perangkat ini saja. Warna lencana kategori tidak ikut berubah."));
  area.appendChild(panelTema);

  function tandai() {
    tombolTema.forEach(function (p) { p[1].setAttribute("aria-pressed", p[0].id === temaSekarang ? "true" : "false"); });
    tombolMode.forEach(function (p) { p[1].setAttribute("aria-pressed", p[0][0] === modeSekarang ? "true" : "false"); });
  }
  tandai();

  // ----- Dashboard -----
  var panelDb = el("section", { class: "panel", style: "margin-top:16px" });
  panelDb.appendChild(el("h3", { style: "margin-top:0" }, "Isi dashboard"));
  var itemSekarang = bacaItemDashboard();
  ITEM_DASHBOARD.forEach(function (it) {
    var cb = el("input", { type: "checkbox", id: "db-item-" + it.kunci });
    cb.checked = itemSekarang[it.kunci];
    cb.addEventListener("change", function () {
      itemSekarang[it.kunci] = cb.checked;
      simpanItemDashboard(itemSekarang);
    });
    panelDb.appendChild(el("div", { class: "umum-cek" }, [cb, el("label", { "for": "db-item-" + it.kunci }, it.label)]));
  });

  var KUNCI_BULAN = "lplpo_expired_bulan";
  var nBulan;
  try { nBulan = parseInt(localStorage.getItem(KUNCI_BULAN), 10) || 3; } catch (e) { nBulan = 3; }
  var inpBulan = el("input", { type: "number", id: "pref-bulan", class: "db-exp-n", value: String(nBulan), min: "1", max: "24" });
  var statusBulan = el("span", { class: "status-koneksi", style: "margin-left:10px" }, "");
  inpBulan.addEventListener("change", function () {
    var v = parseInt(inpBulan.value, 10);
    if (!v || v < 1) v = 1;
    if (v > 24) v = 24;
    inpBulan.value = v;
    try { localStorage.setItem(KUNCI_BULAN, String(v)); } catch (e) {}
    statusBulan.textContent = "Tersimpan.";
    setTimeout(function () { statusBulan.textContent = ""; }, 2000);
  });
  panelDb.appendChild(el("div", { class: "pref-baris", style: "margin-top:10px" }, [
    el("label", { "for": "pref-bulan" }, "Batch expired ditampilkan dalam "), inpBulan, el("span", {}, " bulan ke depan"), statusBulan
  ]));
  panelDb.appendChild(el("p", { class: "pudar", style: "margin:10px 0 0" }, "Item dashboard tersimpan di perangkat ini saja."));
  area.appendChild(panelDb);
}
