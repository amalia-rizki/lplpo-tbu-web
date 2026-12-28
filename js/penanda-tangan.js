// Penanda tangan laporan. Data di koleksi `penanda_tangan`: bulan (mulai berlaku, boleh kosong), peran, jabatan, nama, nip.
//  - "bulan" kosong = berlaku sejak awal. Untuk pergantian pejabat cukup tambah baris baru dengan bulan mulai berlaku;
//    bulan-bulan sesudahnya otomatis memakai baris terbaru, bulan-bulan sebelumnya tetap memakai yang lama.
//  - "jabatan" = jabatan orang itu sendiri, dicetak persis seperti tertulis (mis. "plt. Kepala Dinas Kesehatan Kabupaten Tanah Laut").

var PT_PERAN = ["Kepala Dinas", "Kepala Instalasi Farmasi", "Kasubag Tata Usaha", "Kepala Puskesmas", "Pengelola Obat", "Pembuat Laporan"];

function ptMuat() {
  return fetchSemua("penanda_tangan", { sort: "created" });
}

function ptBulanSah(b) { return /^\d{4}-(0[1-9]|1[0-2])$/.test(b); }

// Baris yang berlaku untuk tiap peran pada bulan tertentu: yang bulannya terbesar tetapi tidak melewati bulan itu (kosong = paling awal).
function ptBerlaku(items, bulan) {
  var hasil = {};
  items.forEach(function (r) {
    var b = (r.bulan || "").trim();
    if (b > bulan) return;
    var k = hasil[r.peran];
    if (!k || b >= (k.bulan || "").trim()) hasil[r.peran] = r;
  });
  return hasil;
}

// Daftar orang (nama + NIP unik) untuk pilihan "Ditandatangani oleh". Tiap orang memakai baris terbarunya yang berlaku pada bulan itu.
function ptOrang(items, bulan) {
  var peta = {};
  items.forEach(function (r) {
    var kunci = (r.nip || "").trim() || (r.nama || "").trim();
    if (!kunci) return;
    var b = (r.bulan || "").trim();
    var lama = peta[kunci];
    var sahBaru = b <= bulan, sahLama = lama && (lama.bulan || "").trim() <= bulan;
    if (!lama || (sahBaru && !sahLama) || (sahBaru === sahLama && b >= (lama.bulan || "").trim())) peta[kunci] = r;
  });
  return Object.keys(peta).map(function (k) { return peta[k]; }).sort(function (a, b) { return (a.nama || "").localeCompare(b.nama || ""); });
}

function ptNamaBulan(b) {
  return b ? lplpoNamaBulan(b) : "Bawaan (sejak awal)";
}

function renderPenandaTangan(area) {
  function muat() {
    area.textContent = "";
    area.appendChild(el("p", { class: "status-koneksi" }, "Memuat data..."));
    ptMuat().then(function (items) {
      area.textContent = "";
      var tTambah = el("button", { type: "button", class: "btn btn-utama" }, "+ Tambah penanda tangan");
      tTambah.addEventListener("click", function () { ptForm(null, items, muat); });
      area.appendChild(el("p", { class: "pudar" },
        "Nama dan jabatan yang dicetak di laporan. Bulan kosong = berlaku sejak awal. Saat ada pergantian, tambah baris baru dengan bulan mulai berlaku; bulan sesudahnya otomatis mengikuti dan laporan bulan lalu tidak berubah."));
      area.appendChild(el("div", { class: "alat", style: "margin: 8px 0 12px" }, [tTambah]));

      var urut = items.slice().sort(function (a, b) {
        var pa = PT_PERAN.indexOf(a.peran), pb = PT_PERAN.indexOf(b.peran);
        if (pa !== pb) return pa - pb;
        return (b.bulan || "").localeCompare(a.bulan || "");
      });
      if (!urut.length) {
        area.appendChild(el("p", { class: "pudar" }, "Belum ada data. Jalankan seed_penanda_tangan.py atau tambah lewat tombol di atas."));
        return;
      }
      var kolom = [
        { judul: "Peran", utama: true, isi: function (b) { return b.peran || ""; } },
        { judul: "Mulai berlaku", isi: function (b) { return ptNamaBulan((b.bulan || "").trim()); } },
        { judul: "Nama", isi: function (b) { return b.nama || ""; } },
        { judul: "NIP", isi: function (b) { return b.nip || ""; } },
        { judul: "Jabatan dicetak", isi: function (b) { return b.jabatan || ""; } },
        { judul: "Ubah", isi: function (b) {
          var t = el("button", { type: "button", class: "btn btn-garis" }, "Ubah");
          t.addEventListener("click", function () { ptForm(b, items, muat); });
          return t;
        } }
      ];
      area.appendChild(el("div", { class: "daftar" }, [buatTabel(kolom, urut)]));
    }, function (err) { tanganiGalat(err, muat, area); });
  }
  muat();
}

function ptForm(rec, semua, setelah) {
  var baru = !rec;
  var data = rec || { bulan: "", peran: PT_PERAN[3], jabatan: "", nama: "", nip: "" };
  var overlay = el("div", { class: "modal-overlay aktif", role: "dialog", "aria-modal": "true", "aria-label": baru ? "Tambah penanda tangan" : "Ubah penanda tangan" });
  function tutup() { overlay.remove(); }
  tutupBilaKlikLuar(overlay, tutup);
  var kotak = el("div", { class: "modal-kotak" });
  overlay.appendChild(kotak);
  var tombolX = el("button", { type: "button", class: "modal-tutup", "aria-label": "Tutup" }, "\u2715");
  tombolX.addEventListener("click", tutup);
  kotak.appendChild(el("div", { class: "modal-judul" }, [el("strong", {}, baru ? "Tambah penanda tangan" : "Ubah penanda tangan"), tombolX]));

  var pesan = el("p", { class: "pesan", hidden: true });
  var selPeran = el("select", { id: "pt-peran", class: "mob-inp" }, PT_PERAN.map(function (p) {
    var o = el("option", { value: p }, p); if (p === data.peran) o.selected = true; return o;
  }));
  var inpBulan = el("input", { type: "text", id: "pt-bulan", class: "mob-inp", autocomplete: "off", placeholder: "kosong, atau mis. 2027-01", value: (data.bulan || "").trim() });
  var inpNama = el("input", { type: "text", id: "pt-nama", class: "mob-inp", autocomplete: "off", value: data.nama || "" });
  var inpNip = el("input", { type: "text", id: "pt-nip", class: "mob-inp", autocomplete: "off", inputmode: "numeric", placeholder: "mis. 19791109 200701 2 010", value: data.nip || "" });
  var inpJabatan = el("input", { type: "text", id: "pt-jabatan", class: "mob-inp", autocomplete: "off", value: data.jabatan || "" });
  function field(label, inp, bantuan) {
    var anak = [el("label", { "for": inp.id }, label), inp];
    if (bantuan) anak.push(el("div", { class: "pudar", style: "font-size:12px" }, bantuan));
    return el("div", { class: "field" }, anak);
  }
  var tSimpan = el("button", { type: "button", class: "btn btn-hijau" }, "Simpan");
  var tBatal = el("button", { type: "button", class: "btn btn-garis" }, "Batal");
  var aksi = [tBatal];
  var tHapus = null;
  if (!baru) {
    tHapus = el("button", { type: "button", class: "btn btn-garis", style: "margin-right:auto" }, "Hapus");
    aksi.unshift(tHapus);
  }
  aksi.push(tSimpan);
  kotak.appendChild(el("div", { class: "mob-form" }, [
    pesan,
    field("Peran", selPeran, "Kolom tanda tangan tempat orang ini biasa tampil."),
    field("Berlaku mulai bulan", inpBulan, "Format TTTT-BB, mis. 2027-01. Kosong = berlaku sejak awal."),
    field("Nama (dengan gelar)", inpNama),
    field("NIP", inpNip, "Boleh kosong. \"NIP.\" ditambahkan otomatis saat dicetak."),
    field("Jabatan yang dicetak", inpJabatan, "Persis seperti di laporan, mis. \"plt. Kepala Dinas Kesehatan Kabupaten Tanah Laut\"."),
    el("div", { class: "mob-aksi", style: "gap:8px" }, aksi)
  ]));
  document.body.appendChild(overlay);
  inpNama.focus();

  function galat(t, inp) { pesan.textContent = t; pesan.hidden = false; if (inp) inp.focus(); }
  tBatal.addEventListener("click", tutup);
  if (tHapus) tHapus.addEventListener("click", function () {
    if (!window.confirm("Hapus baris ini (" + (data.peran || "") + ", " + (data.nama || "") + ")?")) return;
    LPLPO.hapus("penanda_tangan", rec.id).then(function () { tutup(); setelah(); }, function (err) { galat("Gagal menghapus: " + ((err && err.pesan) || "error")); });
  });
  tSimpan.addEventListener("click", function () {
    var b = inpBulan.value.trim();
    if (b && !ptBulanSah(b)) return galat("Bulan harus berformat TTTT-BB (mis. 2027-01) atau dikosongkan.", inpBulan);
    if (!inpNama.value.trim()) return galat("Nama wajib diisi.", inpNama);
    if (!inpJabatan.value.trim()) return galat("Jabatan wajib diisi.", inpJabatan);
    for (var i = 0; i < semua.length; i++) {
      var x = semua[i];
      if ((!rec || x.id !== rec.id) && x.peran === selPeran.value && (x.bulan || "").trim() === b) {
        return galat("Sudah ada baris untuk " + selPeran.value + " dengan bulan yang sama. Ubah baris itu saja.", inpBulan);
      }
    }
    var isi = { bulan: b, peran: selPeran.value, jabatan: inpJabatan.value.trim(), nama: inpNama.value.trim(), nip: inpNip.value.trim() };
    tSimpan.disabled = true; tSimpan.textContent = "Menyimpan...";
    var p = baru ? LPLPO.buat("penanda_tangan", isi) : LPLPO.ubah("penanda_tangan", rec.id, isi);
    p.then(function () { tutup(); setelah(); }, function (err) {
      tSimpan.disabled = false; tSimpan.textContent = "Simpan";
      galat("Gagal menyimpan: " + ((err && err.pesan) || "error"));
    });
  });
}
