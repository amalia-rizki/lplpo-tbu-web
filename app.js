// Kerangka aplikasi: pemeriksaan sesi, menu, dan perpindahan halaman lewat #/halaman atau #/halaman/bagian.
// Setiap halaman baru cukup menambah satu fungsi render di js/<halaman>.js dan satu baris di DAFTAR_HALAMAN.


// ---------- Halaman yang belum dibuat ----------
function halamanBelumAda(h) {
  return function () {
    isi.textContent = "";
    isi.appendChild(judul(h.judul, h.info));
    isi.appendChild(el("section", { class: "panel" }, [
      el("p", { style: "margin:0" }, "Halaman ini belum dibuat.")
    ]));
  };
}

var DAFTAR_HALAMAN = [
  { id: "dashboard",   menu: "Dashboard",       judul: "Dashboard",            render: renderDashboard },
  { id: "penerimaan",  menu: "Penerimaan",       judul: "Penerimaan obat",      render: renderPenerimaan },
  { id: "pengeluaran", menu: "Pengeluaran",      judul: "Pengeluaran obat",     render: renderPengeluaran },
  { id: "histori",     menu: "Histori mutasi",   judul: "Histori mutasi",       render: renderHistori },
  { id: "permintaan",  menu: "Permintaan",       judul: "Permintaan dari unit", info: "Periksa permintaan unit, lalu ubah menjadi pengeluaran." },
  { id: "stockopname", menu: "Stockopname",      judul: "Stockopname",          render: renderStockopname },
  { id: "stok",        menu: "Stok",             judul: "Stok",                 render: renderStok },
  { id: "laporan",     menu: "Laporan LPLPO",    judul: "Laporan LPLPO",        info: "Susun laporan bulanan dan ekspor ke Excel." },
  { id: "pengaturan",  menu: "Pengaturan",       judul: "Pengaturan",           render: renderPengaturan }
];

// Routing khusus: #/pengaturan/master/obat → sub = "master/obat"
// Sudah ditangani oleh renderPengaturan via bagian[1] "/" bagian[2]

DAFTAR_HALAMAN.forEach(function (h) {
  if (!h.render) h.render = halamanBelumAda(h);
});

// ---------- Menu dan perpindahan halaman ----------
DAFTAR_HALAMAN.forEach(function (h) {
  menu.appendChild(el("a", { href: "#/" + h.id, "data-id": h.id }, h.menu));
});

// Alamat #/pengaturan/master/obat dibaca sebagai halaman "pengaturan" dengan sub "master/obat".
function halamanAktif() {
  var raw = (location.hash || "").replace(/^#\//, "");
  var bagian = raw.split("/");
  var idBagian = bagian[0].split("?")[0]; // strip query string
  if (idBagian === "kartu-stok") idBagian = "stok"; // alamat lama → menu Stok
  var h = DAFTAR_HALAMAN.filter(function (x) { return x.id === idBagian; })[0] || DAFTAR_HALAMAN[0];
  // Gabungkan sisa bagian sebagai sub (mendukung sub bertingkat seperti "master/obat")
  var sub = bagian.slice(1).join("/") || "";
  return { h: h, sub: sub };
}

var hashTerakhirDirender = null; // alamat (tanpa ?csv) yang halamannya sedang tampil

function tampilkanHalaman() {
  var aktif = halamanAktif();
  var h = aktif.h;
  [].forEach.call(menu.querySelectorAll("a"), function (a) {
    if (a.getAttribute("data-id") === h.id) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  document.title = h.judul + " | LPLPO TBU";
  var permintaanCsv = ambilPermintaanCsv(); // ?csv=... dibuang dari alamat sebelum render
  // Bila hanya ?csv ditambahkan ke alamat halaman yang sedang tampil, jangan render ulang:
  // keadaan layar (mode, tab, filter, ringkasan setelah simpan) dipertahankan dan tabelnya langsung diekspor.
  if (permintaanCsv && location.hash === hashTerakhirDirender) {
    jalankanEkspor(permintaanCsv, h.id);
    return;
  }
  hashTerakhirDirender = location.hash;
  aktif = halamanAktif();
  h = aktif.h;
  h.render(aktif.sub);
  if (permintaanCsv) jalankanEkspor(permintaanCsv, h.id);
  window.scrollTo(0, 0);
  var h1 = isi.querySelector("h1");
  if (h1) h1.focus();
}

// ---------- Sesi ----------
function keLogin() {
  LPLPO.keluar();
  location.replace("index.html");
}

document.getElementById("keluar").addEventListener("click", keLogin);

// ---------- Drawer HP ----------
var menuNav    = document.getElementById("menu-nav");
var overlay    = document.getElementById("drawer-overlay");
var bukaTombol = document.getElementById("buka-drawer");
var tutupTombol = document.getElementById("tutup-drawer");

function bukaDrawer() {
  menuNav.classList.add("terbuka");
  overlay.classList.add("aktif");
  overlay.setAttribute("aria-hidden", "false");
  bukaTombol.setAttribute("aria-expanded", "true");
  tutupTombol.focus();
  document.body.style.overflow = "hidden";
}

function tutupDrawer() {
  menuNav.classList.remove("terbuka");
  overlay.classList.remove("aktif");
  overlay.setAttribute("aria-hidden", "true");
  bukaTombol.setAttribute("aria-expanded", "false");
  bukaTombol.focus();
  document.body.style.overflow = "";
}

bukaTombol.addEventListener("click", bukaDrawer);
tutupTombol.addEventListener("click", tutupDrawer);
overlay.addEventListener("click", tutupDrawer);

// ---------- Toggle panel kiri (desktop) ----------
var toggleNavTombol = document.getElementById("toggle-nav");
var appEl = document.querySelector(".app");
var KUNCI_PANEL = "lplpo_nav_tersembunyi";
if (localStorage.getItem(KUNCI_PANEL) === "1") appEl.classList.add("nav-tersembunyi");
if (toggleNavTombol) {
  toggleNavTombol.addEventListener("click", function () {
    var tersembunyi = appEl.classList.toggle("nav-tersembunyi");
    try { localStorage.setItem(KUNCI_PANEL, tersembunyi ? "1" : "0"); } catch(e) {}
  });
}

document.addEventListener("keydown", function (e) {
  if (e.key === "Escape" && menuNav.classList.contains("terbuka")) tutupDrawer();
});

menu.addEventListener("click", function (e) {
  var a = e.target.closest("a");
  if (a && menuNav.classList.contains("terbuka")) tutupDrawer();
});

// ---------- Mulai ----------
function mulaiAplikasi() {
    var sesi = LPLPO.sesi();
  if (!sesi) {
    keLogin();
    return;
  }
  document.getElementById("email-admin").textContent = sesi.email || "";

  isi.appendChild(el("p", { class: "status-koneksi" }, "Menghubungkan ke server..."));
  LPLPO.segarkan().then(
    function () {
      var baru = LPLPO.sesi();
      document.getElementById("email-admin").textContent = (baru && baru.email) || "";
      window.addEventListener("hashchange", tampilkanHalaman);
      tampilkanHalaman();
    },
    function (err) {
      if (err.status === 401 || err.status === 403) return keLogin();
      isi.textContent = "";
      isi.appendChild(judul("LPLPO TBU"));
      isi.appendChild(tampilkanGalat(err, function () { location.reload(); }));
    }
  );
}

mulaiAplikasi();
