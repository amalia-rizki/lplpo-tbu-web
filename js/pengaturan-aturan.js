// Pengaturan → Aturan: angka dan aturan yang dibaca halaman Permintaan unit dan halaman LPLPO.
// Disimpan di koleksi `pengaturan` (kolom kunci, nilai, catatan). Kunci yang belum ada dibuat saat disimpan.
// DAFTAR_ATURAN harus sejalan dengan seed_pengaturan.py dan pb_hooks/lib_unit.js.

var HARI_ATURAN = [["1", "Sen"], ["2", "Sel"], ["3", "Rab"], ["4", "Kam"], ["5", "Jum"], ["6", "Sab"], ["7", "Min"]];

// jenis: angka (bilangan bulat 0..maks) | teks | pilih (opsi) | hari (centang Sen-Min)
var DAFTAR_ATURAN = [
  { grup: "Batas isian permintaan", item: [
    { kunci: "batas_item_permintaan", label: "Jumlah item per permintaan", jenis: "angka", bawaan: "30", maks: 100, ket: "Paling banyak berapa baris obat dalam satu kali kirim." },
    { kunci: "batas_jumlah_per_item", label: "Jumlah maksimal per item", jenis: "angka", bawaan: "1000000", maks: 100000000, ket: "Angka terbesar yang boleh diisi pada satu obat." },
    { kunci: "catatan_maks_karakter", label: "Panjang catatan per item", jenis: "angka", bawaan: "300", maks: 1000, ket: "Jumlah huruf maksimal pada kolom catatan." },
    { kunci: "batas_baris_per_jam", label: "Batas baris per unit (anti-spam)", jenis: "angka", bawaan: "100", maks: 1000, ket: "Jumlah baris maksimal yang boleh dikirim satu unit dalam jendela waktu di bawah." },
    { kunci: "jendela_laju_menit", label: "Jendela waktu anti-spam (menit)", jenis: "angka", bawaan: "60", maks: 1440, ket: "Panjang jendela waktu untuk batas baris di atas." }
  ] },
  { grup: "Tanggal diperlukan", item: [
    { kunci: "batas_hari_tenggat", label: "Paling jauh (hari dari hari ini)", jenis: "angka", bawaan: "45", maks: 120, ket: "Tanggal \"Diperlukan sebelum\" tidak boleh lebih jauh dari ini." },
    { kunci: "hari_tenggat_boleh", label: "Hari yang boleh dipilih", jenis: "hari", bawaan: "1,2,3,4,5,6", ket: "Hari libur nasional diisi terpisah di koleksi hari_libur." },
    { kunci: "batas_item_besar", label: "Permintaan besar: item lebih dari", jenis: "angka", bawaan: "0", maks: 100, ket: "Bila jumlah item melebihi angka ini, tanggal tidak boleh hari ini. 0 = aturan dimatikan." }
  ] },
  { grup: "Masa stok opname (SO)", item: [
    { kunci: "so_hari_kerja", label: "Lama SO (hari kerja terakhir tiap bulan)", jenis: "angka", bawaan: "4", maks: 15, ket: "Pengecualian per bulan diisi di koleksi periode_so." },
    { kunci: "hari_kerja", label: "Hari kerja", jenis: "hari", bawaan: "1,2,3,4,5", ket: "Dipakai untuk menghitung hari kerja terakhir bulan." },
    { kunci: "so_banner_hari", label: "Info SO tampil setelah tanggal", jenis: "angka", bawaan: "20", maks: 31, ket: "Info SO muncul di halaman unit setelah tanggal ini, atau selama SO berlangsung." }
  ] },
  { grup: "Stok sub-unit", item: [
    { kunci: "so_unit_bulan_wajib", label: "Bulan wajib (angka bulan dipisah koma)", jenis: "teks", bawaan: "6,12", ket: "Contoh 6,12 = wajib tiap semester. Hanya untuk unit yang dicentang \"Wajib stok sub-unit\"." },
    { kunci: "so_unit_riwayat_bulan", label: "Daftar awal dari pengeluaran (bulan)", jenis: "angka", bawaan: "12", maks: 36, ket: "Obat yang pernah diberikan ke unit dalam sekian bulan terakhir muncul otomatis." },
    { kunci: "so_unit_mundur_bulan", label: "Boleh mengisi bulan lalu (berapa bulan)", jenis: "angka", bawaan: "1", maks: 6, ket: "Selain bulan berjalan." },
    { kunci: "so_unit_batas_item", label: "Maksimal obat per kali kirim", jenis: "angka", bawaan: "300", maks: 1000, ket: "Pagar pengaman." }
  ] },
  { grup: "Tampilan di halaman unit", item: [
    { kunci: "cari_min_karakter", label: "Daftar obat tampil setelah mengetik", jenis: "angka", bawaan: "2", maks: 5, ket: "Jumlah huruf minimal sebelum daftar obat muncul." },
    { kunci: "saran_variasi_maks", label: "Saran variasi maksimal", jenis: "angka", bawaan: "6", maks: 20, ket: "Untuk item yang stoknya kosong." },
    { kunci: "riwayat_permintaan_maks", label: "Riwayat permintaan ditampilkan", jenis: "angka", bawaan: "50", maks: 200, ket: "Jumlah baris riwayat yang dilihat unit." },
    { kunci: "ed_dekat_bulan", label: "Peringatan ED dekat (bulan)", jenis: "angka", bawaan: "3", maks: 24, ket: "Stok yang ED-nya kurang dari sekian bulan diberi peringatan ringan." },
    { kunci: "pilih_obat_kelompok", label: "Pilihan anggota kelompok", jenis: "pilih", bawaan: "fefo",
      opsi: [["fefo", "ED terdekat dulu (FEFO)"], ["stok_terbanyak", "Stok terbanyak"]],
      ket: "Cara sistem mengisi anggota kelompok. Admin tetap memutuskan saat Pengeluaran." }
  ] },
  { grup: "Laporan LPLPO", item: [
    { kunci: "lplpo_rerata_bulan", label: "Rerata/Bulan: dihitung dari berapa bulan", jenis: "angka", bawaan: "12", maks: 36, ket: "Rata-rata pengeluaran sekian bulan penuh sebelum bulan laporan." },
    { kunci: "lplpo_rerata_pendek_bulan", label: "Rata-rata jangka pendek (bulan)", jenis: "angka", bawaan: "3", maks: 12, ket: "Dipakai untuk menghitung saran permintaan." },
    { kunci: "lplpo_batas_kecukupan_bulan", label: "Perlu meminta bila kecukupan di bawah (bulan)", jenis: "angka", bawaan: "4", maks: 24, ket: "Tingkat kecukupan di bawah angka ini berarti obat perlu diminta." },
    { kunci: "lplpo_target_bulan", label: "Target permintaan (bulan pemakaian)", jenis: "angka", bawaan: "6", maks: 36, ket: "Permintaan diisi sampai stok setara sekian bulan pemakaian." },
    { kunci: "lplpo_hari_ganti_bulan", label: "Bulan bawaan LPLPO berganti pada tanggal", jenis: "angka", bawaan: "10", maks: 28, ket: "Mulai tanggal ini halaman LPLPO membuka bulan berjalan; sebelum itu membuka bulan lalu." },
    { kunci: "lplpo_nama_puskesmas", label: "Nama puskesmas", jenis: "teks", bawaan: "Tambang Ulang", ket: "Pada kepala laporan." },
    { kunci: "lplpo_jumlah_pustu", label: "Jumlah pustu", jenis: "teks", bawaan: "2", ket: "Pada kepala laporan." },
    { kunci: "lplpo_jumlah_bidan_desa", label: "Jumlah bidan desa", jenis: "teks", bawaan: "9", ket: "Pada kepala laporan." }
  ] },
  { grup: "Tautan dan pesan WhatsApp", item: [
    { kunci: "url_halaman_unit", label: "Alamat halaman unit", jenis: "teks", bawaan: "", ket: "Kosong = otomatis (folder yang sama dengan aplikasi ini, permintaan.html). Isi lengkap bila alamat halaman unit berbeda, misalnya https://contoh.com/permintaan.html" },
    { kunci: "wa_teks_link", label: "Pesan saat mengirim tautan unit", jenis: "paragraf", bawaan: WA_BAWAAN.teksLink, sisip: "{link}", ket: "Isian otomatis: {unit} {link}. Harus memuat {link}." },
    { kunci: "wa_teks_selesai", label: "Pesan permintaan selesai", jenis: "paragraf", bawaan: WA_BAWAAN.teksSelesai, sisip: "{link}", ket: "Isian otomatis: {unit} {kode} {jumlah} (jumlah item yang diberikan) {link}. Harus memuat {link}." },
    { kunci: "wa_teks_tolak", label: "Pesan permintaan ditolak", jenis: "paragraf", bawaan: WA_BAWAAN.teksTolak, sisip: "{link}", ket: "Isian otomatis: {unit} {kode} {link}. Harus memuat {link}." }
  ] },
  { grup: "Lain-lain", item: [
    { kunci: "zona_waktu_jam", label: "Selisih jam dari UTC", jenis: "angka", bawaan: "8", maks: 14, ket: "Untuk menentukan \"hari ini\". 8 = WITA." },
    { kunci: "telegram_timeout_detik", label: "Batas tunggu Telegram (detik)", jenis: "angka", bawaan: "8", maks: 30, ket: "Lama menunggu saat mengirim notifikasi." },
    { kunci: "telegram_chat_ids", label: "ID chat Telegram penerima", jenis: "teks", bawaan: "", ket: "Pisahkan dengan koma. Token bot tidak diatur di sini." }
  ] }
];

function renderPengaturanAturan(area) {
  var tempat = el("div", {});
  area.appendChild(tempat);

  function muat(infoSetelah) {
    tempat.textContent = "";
    tempat.appendChild(el("p", { class: "status-koneksi" }, "Memuat pengaturan..."));
    fetchSemua("pengaturan", { sort: "kunci" }).then(function (rows) {
      var ada = {};
      rows.forEach(function (r) { ada[r.kunci] = r; });
      gambar(ada, infoSetelah);
    }, function (err) { tanganiGalat(err, function () { muat(); }, tempat); });
  }

  function gambar(ada, infoSetelah) {
    tempat.textContent = "";
    var pesan = el("p", { class: "pesan", hidden: true });
    var info = el("p", { class: "status-koneksi" }, infoSetelah || "");
    var baca = [];   // [{ item, ambil: function -> string, awal }]

    tempat.appendChild(el("p", { class: "pudar", style: "margin-top:0" },
      "Perubahan dipakai oleh halaman Permintaan unit dan halaman LPLPO. Isi kosong pada angka berarti memakai nilai bawaan."));
    tempat.appendChild(pesan);

    DAFTAR_ATURAN.forEach(function (g) {
      var panel = el("section", { class: "panel", style: "margin-bottom:16px" });
      panel.appendChild(el("h3", { style: "margin-top:0" }, g.grup));
      g.item.forEach(function (it, i) {
        var rec = ada[it.kunci];
        var nilai = rec && rec.nilai !== undefined && rec.nilai !== null && String(rec.nilai) !== "" ? String(rec.nilai) : it.bawaan;
        var id = "ar-" + it.kunci;
        var kontrol, ambil;
        if (it.jenis === "hari") {
          var pilih = {};
          nilai.split(",").forEach(function (x) { pilih[x.trim()] = true; });
          var cbs = HARI_ATURAN.map(function (h) {
            var cb = el("input", { type: "checkbox", id: id + "-" + h[0] });
            cb.checked = !!pilih[h[0]];
            return [h[0], cb, el("label", { "for": id + "-" + h[0], style: "margin-right:10px" }, h[1])];
          });
          kontrol = el("div", { class: "pref-baris" }, cbs.map(function (c) {
            return el("span", { style: "display:inline-flex;align-items:center;gap:4px" }, [c[1], c[2]]);
          }));
          ambil = function () {
            return cbs.filter(function (c) { return c[1].checked; }).map(function (c) { return c[0]; }).join(",");
          };
        } else if (it.jenis === "paragraf") {
          kontrol = el("textarea", { id: id, rows: "4", class: "mob-inp", style: "height:auto;padding:10px 12px;width:100%" });
          kontrol.value = nilai;
          ambil = function () { return kontrol.value.trim(); };
        } else if (it.jenis === "pilih") {
          kontrol = el("select", { id: id, class: "mob-inp" }, it.opsi.map(function (o) {
            var op = el("option", { value: o[0] }, o[1]);
            if (o[0] === nilai) op.selected = true;
            return op;
          }));
          ambil = function () { return kontrol.value; };
        } else {
          kontrol = el("input", { type: "text", id: id, class: "mob-inp", autocomplete: "off", style: it.jenis === "angka" ? "max-width:160px" : "" });
          if (it.jenis === "angka") kontrol.setAttribute("inputmode", "numeric");
          kontrol.value = nilai;
          ambil = function () { return kontrol.value.trim(); };
        }
        var anak = [el("label", { "for": id }, it.label), kontrol];
        var ket = it.ket + (it.jenis === "angka" ? " (bawaan " + it.bawaan + ", maksimal " + formatAngka(it.maks) + ")" : "");
        anak.push(el("div", { class: "pudar", style: "font-size:12px" }, ket));
        panel.appendChild(el("div", { class: "field", style: i ? "margin-top:12px" : "" }, anak));
        baca.push({ item: it, ambil: ambil, awal: nilai, kontrol: kontrol, rec: rec });
      });
      tempat.appendChild(panel);
    });

    var tombol = el("button", { type: "button", class: "btn btn-hijau" }, "Simpan perubahan");
    tempat.appendChild(el("div", { class: "mob-aksi", style: "gap:8px;align-items:center" }, [tombol, info]));

    function galat(teks, kontrol) {
      pesan.textContent = teks;
      pesan.hidden = false;
      if (kontrol && kontrol.focus) kontrol.focus();
    }

    tombol.addEventListener("click", function () {
      pesan.hidden = true;
      info.textContent = "";
      var ubah = [];
      for (var i = 0; i < baca.length; i++) {
        var b = baca[i], it = b.item, v = b.ambil();
        if (it.jenis === "angka") {
          if (v === "") v = it.bawaan;
          if (!/^\d+$/.test(v) || Number(v) > it.maks) {
            return galat(it.label + ": isi bilangan bulat 0 sampai " + formatAngka(it.maks) + ".", b.kontrol);
          }
          v = String(Number(v));
        } else if (it.jenis === "hari") {
          if (!v) return galat(it.label + ": pilih minimal satu hari.", null);
        } else if (it.jenis === "paragraf") {
          if (!v) v = it.bawaan;
          if (it.sisip && v.indexOf(it.sisip) < 0) return galat(it.label + ": teks harus memuat " + it.sisip + ".", b.kontrol);
        }
        if (v !== b.awal) ubah.push({ b: b, nilai: v });
      }
      if (!ubah.length) { info.textContent = "Tidak ada perubahan."; return; }
      tombol.disabled = true;
      info.textContent = "Menyimpan...";
      var rantai = Promise.resolve();
      ubah.forEach(function (u) {
        rantai = rantai.then(function () {
          if (u.b.rec) return LPLPO.ubah("pengaturan", u.b.rec.id, { nilai: u.nilai });
          return LPLPO.buat("pengaturan", { kunci: u.b.item.kunci, nilai: u.nilai, catatan: u.b.item.ket });
        });
      });
      rantai.then(function () {
        tombol.disabled = false;
        muat("Tersimpan (" + ubah.length + " pengaturan diubah).");
      }, function (err) {
        tombol.disabled = false;
        info.textContent = "";
        if (err && (err.status === 401 || err.status === 403)) return keLogin();
        galat("Gagal menyimpan: " + ((err && err.pesan) || "kesalahan tidak diketahui"), null);
      });
    });
  }
  muat();
}
