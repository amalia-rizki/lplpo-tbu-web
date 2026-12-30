// Halaman Stok: per obat, per batch, dan kartu stok




// ---------- Halaman: Stok (gabungan Kartu stok + Stok & batch) ----------
// #/stok            → tab "Per obat": daftar stok semua obat + tombol Sinkronkan semua stok
// #/stok/batch      → tab "Batch": semua batch urut ED
// #/stok/obat/<id>  → kartu stok satu obat (rincian batch + riwayat mutasi)
// Alamat lama #/kartu-stok dialihkan ke sini oleh halamanAktif().
function tabStok(aktif) {
  var nav = el("nav", { class: "tab", "aria-label": "Stok" });
  [["obat", "Per obat"], ["batch", "Batch"], ["gabungan", "Gabungan"]].forEach(function (t) {
    var a = el("a", { href: "#/stok/" + t[0] }, t[1]);
    if (t[0] === aktif) a.setAttribute("aria-current", "page");
    nav.appendChild(a);
  });
  return nav;
}

function renderStok(sub) {
  var bagian = (sub || "").split("/");
  var tab = bagian[0] === "batch" ? "batch" : (bagian[0] === "gabungan" ? "gabungan" : "obat");
  var obatId = (bagian[0] === "obat" && bagian[1]) ? bagian[1].split("?")[0] : "";
  isi.textContent = "";
  isi.appendChild(judul("Stok", "Stok per obat dan per batch, serta kartu stok."));
  var ktStok = kotakStokTertunda(); if (ktStok) isi.appendChild(ktStok);
  isi.appendChild(tabStok(tab));
  var area = el("div", { class: "batas-dalam" });
  isi.appendChild(area);
  if (obatId) renderKartuObat(area, obatId);
  else if (tab === "batch") renderStokBatch(area);
  else if (tab === "gabungan") renderStokGabungan(area);
  else renderStokPerObat(area);
}

// Lencana ED: teks bulan + penanda sisa waktu (sama dengan dashboard)
function lencanaED(tgl) {
  if (!tgl) return el("span", { class: "pudar" }, "tanpa ED");
  var sb = selisihBulan(tgl, new Date());
  var lencana;
  if (sb < 0) lencana = el("span", { class: "lencana bahaya" }, "Lewat");
  else if (sb === 0) lencana = el("span", { class: "lencana peringatan" }, "Bulan ini");
  else lencana = el("span", { class: sb <= 1 ? "lencana peringatan" : "lencana netral" }, sb + " bln");
  return el("span", {}, [document.createTextNode(formatED(tgl) + " "), lencana]);
}

// Jadikan baris tabel bisa diklik (dan Enter) → buka kartu stok obat
// Popup ubah nomor batch dan ED satu batch (dari Stok). onSelesai(bt) dipanggil setelah tersimpan.
function bukaModalEditBatch(bt, namaObat, onSelesai) {
  var modal = buatModal("Ubah batch");
  var kotak = modal.kotak;
  var pesan = el("p", { class: "pesan", hidden: true });
  var inpNo = el("input", { type: "text", id: "eb-no", class: "mob-inp", style: "text-transform:uppercase", autocomplete: "off", placeholder: "Nomor batch (boleh kosong)" });
  inpNo.value = bt.nomor_batch || "";
  var inpED = el("input", { type: "month", id: "eb-ed", class: "mob-inp" });
  inpED.value = bt.expired_date ? String(bt.expired_date).slice(0, 7) : "";
  var simpan = el("button", { type: "button", class: "btn btn-utama" }, "Simpan");
  kotak.appendChild(el("div", { class: "mob-form" }, [
    el("p", { class: "pudar", style: "margin:0 0 8px" }, namaObat || ""),
    pesan,
    el("div", { class: "field" }, [el("label", { "for": "eb-no" }, "Nomor batch"), inpNo]),
    el("div", { class: "field" }, [el("label", { "for": "eb-ed" }, "Kadaluwarsa (bulan dan tahun)"), inpED]),
    el("p", { class: "pudar", style: "margin:0 0 8px;font-size:13px" }, "Kosongkan kadaluwarsa kalau memang tidak ada ED. Stok dan mutasi tidak berubah."),
    el("div", { class: "mob-aksi" }, [simpan])
  ]));
  function galat(t) { pesan.textContent = t; pesan.className = "pesan galat"; pesan.hidden = false; simpan.disabled = false; simpan.textContent = "Simpan"; }
  simpan.addEventListener("click", function () {
    var no = inpNo.value.trim().toUpperCase();
    var ed = edDariBulan(inpED.value, bt.expired_date);
    if (!no && !ed) { galat("Isi nomor batch atau ED."); return; }
    simpan.disabled = true; simpan.textContent = "Menyimpan..."; pesan.hidden = true;
    var obatId = bt.obat || bt.daftar_obat;
    daftarSemua("batch", { perPage: 200, filter: 'obat = "' + obatId + '"' }).then(function (d) {
      var kembar = d.items.filter(function (x) {
        return x.id !== bt.id && String(x.nomor_batch || "").trim().toUpperCase() === no && kunciED(x.expired_date) === kunciED(ed);
      })[0];
      if (kembar) { galat("Sudah ada batch lain dengan nomor dan ED yang sama. Gabungkan lewat Gabung batch di Stockopname."); return; }
      return LPLPO.ubah("batch", bt.id, { nomor_batch: no, expired_date: ed }).then(function () {
        bt.nomor_batch = no; bt.expired_date = ed;
        modal.tutup();
        if (onSelesai) onSelesai(bt);
      });
    }).then(null, function (err) {
      if (err && (err.status === 401 || err.status === 403)) { modal.tutup(); return keLogin(); }
      galat("Gagal menyimpan: " + ((err && err.pesan) || "kesalahan tidak diketahui"));
    });
  });
  setTimeout(function () { inpNo.focus(); }, 50);
}

function barisBisaKlik(wadahTabel, daftar, ambilObatId) {
  var rows = wadahTabel.querySelectorAll("tbody tr");
  [].forEach.call(rows, function (tr, i) {
    var id = ambilObatId(daftar[i]);
    if (!id) return;
    tr.className = (tr.className ? tr.className + " " : "") + "stok-tr-klik";
    tr.setAttribute("tabindex", "0");
    tr.addEventListener("click", function () { location.hash = "#/stok/obat/" + id; });
    tr.addEventListener("keydown", function (e) {
      if (e.key === "Enter") location.hash = "#/stok/obat/" + id;
    });
  });
}

// ----- Tab "Per obat" -----
function renderStokPerObat(area) {
  var tombolSinkron = el("button", { type: "button", class: "btn btn-garis" }, "⟳ Sinkronkan semua stok");
  var statusSinkron = el("span", { class: "so-recalc-prog" }, "");
  area.appendChild(el("div", { class: "so-recalc-semua-wrap" }, [tombolSinkron, statusSinkron]));
  area.appendChild(el("p", { class: "pudar", style: "margin:4px 0 12px;font-size:13px" },
    "Sinkronkan menghitung ulang stok live semua batch dan obat dari seluruh mutasi. Pakai jika angka tampak tidak cocok."));
  area.appendChild(panelPeriksaStok());

  var konten = el("div", {});
  area.appendChild(konten);

  function muat() {
    konten.textContent = "";
    konten.appendChild(el("p", { class: "status-koneksi" }, "Memuat daftar obat..."));
    fetchSemua("daftar_obat", { sort: "kode", filter: "aktif = true", expand: "kategori" }).then(gambar, function (err) {
      tanganiGalat(err, muat, konten);
    });
  }

  tombolSinkron.addEventListener("click", function () {
    if (!window.confirm("Sinkronkan stok semua batch dan obat? Proses bisa beberapa menit.")) return;
    tombolSinkron.disabled = true;
    statusSinkron.textContent = "Memulai...";
    jalankanRecalcGlobal(statusSinkron, function () {
      tombolSinkron.disabled = false;
      muat();
    });
  });

  function gambar(obatList) {
    konten.textContent = "";
    var inpCari = el("input", { type: "search", class: "inp-teks stok-cari", placeholder: "Cari nama atau kode obat...", "aria-label": "Cari obat" });
    var pilFilter = el("select", { class: "stok-pil", "aria-label": "Filter stok" }, [
      el("option", { value: "semua" }, "Semua obat"),
      el("option", { value: "ada" }, "Ada stok"),
      el("option", { value: "nol" }, "Stok nol"),
      el("option", { value: "minus" }, "Stok minus")
    ]);
    var info = el("span", { class: "pudar stok-info" }, "");
    konten.appendChild(el("div", { class: "stok-bilah" }, [inpCari, pilFilter, info]));
    var wadah = el("div", { class: "daftar" });
    konten.appendChild(wadah);

    function stokDari(o) { return Number(o.stok_sistem) || 0; }

    function gambarTabel() {
      var q = inpCari.value.trim().toLowerCase();
      var f = pilFilter.value;
      var tampil = obatList.filter(function (o) {
        var s = stokDari(o);
        if (f === "ada" && s <= 0) return false;
        if (f === "nol" && s !== 0) return false;
        if (f === "minus" && s >= 0) return false;
        if (q && ((o.nama_utama || "") + " " + (o.nama_alias || "") + " " + (o.kode || "")).toLowerCase().indexOf(q) === -1) return false;
        return true;
      });
      wadah.textContent = "";
      info.textContent = formatAngka(tampil.length) + " dari " + formatAngka(obatList.length) + " obat";
      if (!tampil.length) {
        wadah.appendChild(el("p", { class: "status-koneksi" }, "Tidak ada obat yang cocok."));
        return;
      }
      var kolom = [
        { judul: "Kode", isi: function (o) { return el("span", { class: "pudar" }, o.kode || ""); } },
        { judul: "Obat", utama: true, isi: function (o) { return o.nama_utama || o.id; } },
        { judul: "Kategori", isi: function (o) { return lencanaKategori(o.expand && o.expand.kategori); } },
        { judul: "Stok", angka: true, csv: { judul: ["Stok", "Satuan"], nilai: function (o) { return [String(stokDari(o)), o.satuan || ""]; } }, isi: function (o) {
          var s = stokDari(o);
          return el("span", { class: s < 0 ? "ks-negatif" : "" }, formatAngka(s) + " " + (o.satuan || ""));
        } }
      ];
      var tabel = buatTabel(kolom, tampil);
      wadah.appendChild(tabel);
      barisBisaKlik(tabel, tampil, function (o) { return o.id; });
    }

    inpCari.addEventListener("input", gambarTabel);
    pilFilter.addEventListener("change", gambarTabel);
    gambarTabel();
  }

  muat();
}

// ----- Tab "Batch" -----
function renderStokBatch(area) {
  var konten = el("div", {});
  area.appendChild(konten);

  function muat() {
    konten.textContent = "";
    konten.appendChild(el("p", { class: "status-koneksi" }, "Memuat batch..."));
    fetchSemua("batch", { sort: "expired_date", expand: "obat,obat.kategori" }).then(gambar, function (err) {
      tanganiGalat(err, muat, konten);
    });
  }

  function gambar(batchList) {
    konten.textContent = "";
    var inpCari = el("input", { type: "search", class: "inp-teks stok-cari", placeholder: "Cari obat atau nomor batch...", "aria-label": "Cari batch" });
    var pilStok = el("select", { class: "stok-pil", "aria-label": "Filter stok batch" }, [
      el("option", { value: "ada" }, "Ada stok"),
      el("option", { value: "semua" }, "Semua batch"),
      el("option", { value: "minus" }, "Stok minus")
    ]);
    var pilED = el("select", { class: "stok-pil", "aria-label": "Filter ED" }, [
      el("option", { value: "semua" }, "Semua ED"),
      el("option", { value: "lewat" }, "Sudah lewat"),
      el("option", { value: "3" }, "≤ 3 bulan"),
      el("option", { value: "6" }, "≤ 6 bulan"),
      el("option", { value: "tanpa" }, "Tanpa ED")
    ]);
    var pilUrut = el("select", { class: "stok-pil", "aria-label": "Urutan batch" }, [
      el("option", { value: "ed" }, "Urut: ED terdekat"),
      el("option", { value: "nama" }, "Urut: Nama obat"),
      el("option", { value: "kategori" }, "Urut: Kategori (seperti LPLPO)"),
      el("option", { value: "mut_awal" }, "Urut: Mutasi pertama (terlama dulu)"),
      el("option", { value: "mut_akhir" }, "Urut: Mutasi terakhir (terbaru dulu)")
    ]);
    // Tanggal mutasi pertama/terakhir per batch: dimuat hanya saat dibutuhkan (data mutasi besar)
    var petaMut = null, memuatMut = false;
    function muatPetaMut(lalu) {
      if (petaMut) { lalu(); return; }
      if (memuatMut) return;
      memuatMut = true;
      info.textContent = "Memuat tanggal mutasi...";
      fetchSemua("mutasi", { sort: "tanggal", fields: "id,batch,tanggal" }).then(function (list) {
        var peta = {};
        list.forEach(function (m) {
          if (!m.batch || !m.tanggal) return;
          var t = String(m.tanggal).slice(0, 10);
          var e = peta[m.batch];
          if (!e) peta[m.batch] = { awal: t, akhir: t };
          else { if (t < e.awal) e.awal = t; if (t > e.akhir) e.akhir = t; }
        });
        petaMut = peta; memuatMut = false; lalu();
      }, function (err) {
        memuatMut = false;
        pilUrut.value = "ed";
        info.textContent = "Gagal memuat mutasi, urutan dikembalikan ke ED.";
        gambarTabel();
      });
    }
    try { var uTersimpan = localStorage.getItem("lplpo_stok_urut"); if (uTersimpan === "nama" || uTersimpan === "kategori" || uTersimpan === "mut_awal" || uTersimpan === "mut_akhir") pilUrut.value = uTersimpan; } catch (e) {}
    var info = el("span", { class: "pudar stok-info" }, "");
    // Peringatan: batch sudah lewat ED tetapi stoknya masih ada (supaya tidak hilang diam-diam)
    var peringatanLewat = el("div", { class: "pnr-peringatan", hidden: true, style: "margin:0 0 8px" });
    konten.appendChild(peringatanLewat);
    var tEditMassal = el("button", { type: "button", class: "btn btn-garis" }, "Edit massal (Excel)");
    tEditMassal.addEventListener("click", function () { bukaEditBatchMassal(muat); });
    konten.appendChild(el("div", { class: "stok-bilah" }, [inpCari, pilStok, pilED, pilUrut, tEditMassal, info]));
    var wadah = el("div", { class: "daftar" });
    konten.appendChild(wadah);

    function stokDari(b) {
      return Number(b.stok_sistem !== null && b.stok_sistem !== undefined ? b.stok_sistem : (b.stok_awal || 0)) || 0;
    }
    function obatDari(b) { return (b.expand && b.expand.obat) || {}; }

    function gambarTabel() {
      var urutMut = pilUrut.value === "mut_awal" || pilUrut.value === "mut_akhir";
      if (urutMut && !petaMut) { muatPetaMut(gambarTabel); return; }
      var q = inpCari.value.trim().toLowerCase();
      var fs = pilStok.value, fe = pilED.value;
      var sekarang = new Date();
      var tampil = batchList.filter(function (b) {
        var s = stokDari(b);
        if (fs === "ada" && s <= 0) return false;
        if (fs === "minus" && s >= 0) return false;
        if (fe === "tanpa" && b.expired_date) return false;
        if (fe !== "semua" && fe !== "tanpa") {
          if (!b.expired_date) return false;
          var sb = selisihBulan(b.expired_date, sekarang);
          if (fe === "lewat" && sb >= 0) return false;
          if ((fe === "3" || fe === "6") && sb > Number(fe)) return false;
        }
        if (q) {
          var o = obatDari(b);
          var gabung = ((o.nama_utama || "") + " " + (o.kode || "") + " " + (b.nomor_batch || "")).toLowerCase();
          if (gabung.indexOf(q) === -1) return false;
        }
        return true;
      }).sort(function (a, c) {
        var oa = obatDari(a), oc = obatDari(c);
        var ea = a.expired_date || "9999", ec = c.expired_date || "9999";
        if ((pilUrut.value === "mut_awal" || pilUrut.value === "mut_akhir") && petaMut) {
          var pa = petaMut[a.id], pc = petaMut[c.id];
          // Batch tanpa mutasi selalu paling bawah
          if (!pa !== !pc) return pa ? -1 : 1;
          if (pa && pc) {
            var ta = pilUrut.value === "mut_awal" ? pa.awal : pa.akhir;
            var tc = pilUrut.value === "mut_awal" ? pc.awal : pc.akhir;
            if (ta !== tc) {
              if (pilUrut.value === "mut_awal") return ta < tc ? -1 : 1;
              return ta > tc ? -1 : 1;
            }
          }
        } else if (pilUrut.value === "nama") {
          var dn = (oa.nama_utama || "").localeCompare(oc.nama_utama || "");
          if (dn) return dn;
        } else if (pilUrut.value === "kategori") {
          var ka = (oa.expand && oa.expand.kategori && oa.expand.kategori.urutan) || "99";
          var kc = (oc.expand && oc.expand.kategori && oc.expand.kategori.urutan) || "99";
          if (ka !== kc) return ka < kc ? -1 : 1;
          var dn2 = (oa.nama_utama || "").localeCompare(oc.nama_utama || "");
          if (dn2) return dn2;
        }
        // ED terdekat dulu; tanpa ED paling bawah
        if (ea !== ec) return ea < ec ? -1 : 1;
        return (oa.nama_utama || "").localeCompare(oc.nama_utama || "");
      });

      wadah.textContent = "";
      info.textContent = formatAngka(tampil.length) + " batch";
      if (!tampil.length) {
        wadah.appendChild(el("p", { class: "status-koneksi" }, "Tidak ada batch yang cocok."));
        return;
      }
      var kolom = [
        { judul: "Obat", utama: true, csv: { judul: ["Kode", "Obat"], nilai: function (b) { var o = obatDari(b); return [o.kode || "", o.nama_utama || ""]; } }, isi: function (b) {
          var o = obatDari(b);
          return el("span", {}, [o.nama_utama || "?", el("span", { class: "pudar" }, o.kode ? " · " + o.kode : "")]);
        } },
        { judul: "Batch", isi: function (b) { return (b.nomor_batch || "").trim() || "(tanpa nomor)"; }, csv: { judul: ["Batch"], nilai: function (b) { return [(b.nomor_batch || "").trim()]; } } },
        { judul: "ED", isi: function (b) { return lencanaED(b.expired_date); }, csv: { judul: ["ED", "Sisa bulan"], nilai: function (b) { return [csvED(b.expired_date), csvSisaBulan(b.expired_date)]; } } },
        { judul: "Stok", angka: true, csv: { judul: ["Stok", "Satuan"], nilai: function (b) { return [String(stokDari(b)), obatDari(b).satuan || ""]; } }, isi: function (b) {
          var s = stokDari(b);
          return el("span", { class: s < 0 ? "ks-negatif" : "" }, formatAngka(s) + " " + (obatDari(b).satuan || ""));
        } },
        { judul: "Ubah", isi: function (b) {
          var t = el("button", { type: "button", class: "ks-edit-kecil", title: "Ubah nomor batch / ED", "aria-label": "Ubah batch" }, "✎");
          t.addEventListener("click", function (e) {
            e.stopPropagation();
            bukaModalEditBatch(b, obatDari(b).nama_utama, function () { gambarTabel(); });
          });
          t.addEventListener("keydown", function (e) { e.stopPropagation(); });
          return t;
        } }
      ];
      if (urutMut) {
        var jenisMut = pilUrut.value === "mut_awal" ? "awal" : "akhir";
        kolom.splice(3, 0, { judul: jenisMut === "awal" ? "Mutasi pertama" : "Mutasi terakhir",
          csv: { judul: [jenisMut === "awal" ? "Mutasi pertama" : "Mutasi terakhir"], nilai: function (b) { var e = petaMut[b.id]; return [e ? e[jenisMut] : ""]; } },
          isi: function (b) { var e = petaMut[b.id]; return e ? formatTglPendek(e[jenisMut]) : el("span", { class: "pudar" }, "—"); } });
      }
      var tabel = buatTabel(kolom, tampil);
      wadah.appendChild(tabel);
      barisBisaKlik(tabel, tampil, function (b) { return b.obat; });
    }

    // Hitung batch lewat ED yang masih bersaldo (peringatan di atas daftar)
    var nLewat = batchList.filter(function (b) {
      return b.expired_date && edLewat(b.expired_date) && stokDari(b) > 0;
    }).length;
    if (nLewat) {
      var tLewat = el("button", { type: "button", class: "btn btn-garis", style: "margin-left:8px" }, "Tampilkan");
      tLewat.addEventListener("click", function () { pilStok.value = "ada"; pilED.value = "lewat"; inpCari.value = ""; gambarTabel(); });
      peringatanLewat.appendChild(el("span", {}, "⚠ " + formatAngka(nLewat) + " batch sudah lewat ED tetapi stoknya masih ada."));
      peringatanLewat.appendChild(tLewat);
      peringatanLewat.hidden = false;
    }

    inpCari.addEventListener("input", gambarTabel);
    pilStok.addEventListener("change", gambarTabel);
    pilED.addEventListener("change", gambarTabel);
    pilUrut.addEventListener("change", function () { try { localStorage.setItem("lplpo_stok_urut", pilUrut.value); } catch (e) {} gambarTabel(); });
    gambarTabel();
  }

  muat();
}

// ----- Kartu stok satu obat (#/stok/obat/<id>) -----
function renderKartuObat(area, obatIdAwal) {
  area.appendChild(el("p", { class: "status-koneksi" }, "Memuat daftar obat..."));

  fetchSemua("daftar_obat", { sort: "kode", filter: "aktif = true", expand: "kategori" }).then(function (obatList) {
    area.textContent = "";

    var labelSatuan = el("span", { class: "status-koneksi ks-satuan-label" }, "");
    var areaHasil;

    var tautanObat = el("a", { href: "#/pengaturan/obat", class: "ikon-tautan", title: "Buka pengaturan obat ini", "aria-label": "Buka pengaturan obat ini", hidden: true }, "\u2699");
    function tampilkan(obat) {
      labelSatuan.textContent = obat.satuan ? "Satuan: " + obat.satuan : "";
      tautanObat.href = "#/pengaturan/obat?kode=" + encodeURIComponent(obat.kode || "");
      tautanObat.hidden = !obat.kode;
      // Perbarui alamat tanpa memicu render ulang halaman
      try { history.replaceState(null, "", "#/stok/obat/" + obat.id); } catch (e) {}
      muatKartuStok(obat, areaHasil);
    }

    var cariEl = buatCariObat(obatList, tampilkan);
    var kembali = el("a", { href: "#/stok", class: "btn btn-garis" }, "← Daftar stok");
    area.appendChild(el("div", { class: "ks-cari-baris" }, [kembali, cariEl, labelSatuan, tautanObat]));

    areaHasil = el("div", { class: "batas-dalam" }, [
      el("p", { class: "status-koneksi" }, "Pilih obat untuk melihat kartu stok.")
    ]);
    area.appendChild(areaHasil);

    var awal = obatList.filter(function (o) { return o.id === obatIdAwal; })[0];
    if (awal) {
      tampilkan(awal);
    } else if (obatIdAwal) {
      // Obat nonaktif atau tidak ada di daftar aktif: ambil langsung
      LPLPO.daftar("daftar_obat", { filter: 'id = "' + obatIdAwal + '"', perPage: 1, expand: "kategori" }).then(function (d) {
        if (d.items && d.items[0]) tampilkan(d.items[0]);
        else areaHasil.textContent = "Obat tidak ditemukan.";
      }, function (err) { tanganiGalat(err, function () { renderKartuObat(area, obatIdAwal); }, areaHasil); });
    }
  }, function (err) {
    tanganiGalat(err, function () { area.textContent = ""; renderKartuObat(area, obatIdAwal); }, area);
  });
}

function muatKartuStok(obat, areaHasil, opsiMuat) {
  areaHasil.textContent = "";
  areaHasil.appendChild(el("p", { class: "status-koneksi" }, "Memuat transaksi..."));

  // Muat mutasi DAN batch paralel — sisa harus mulai dari total stok_awal
  Promise.all([
    daftarSemua("mutasi", {
      perPage: 200,
      sort: "tanggal,id",
      filter: 'obat = "' + obat.id + '"',
      expand: "unit,batch"
    }),
    daftarSemua("batch", {
      perPage: 200,
      filter: 'obat = "' + obat.id + '"',
      fields: "id,nomor_batch,expired_date,stok_awal,stok_sistem,aktif"
    })
  ]).then(function (hasil) {
    areaHasil.textContent = "";
    var items = hasil[0].items.slice();
    var batchList = hasil[1].items;

    // Urutan + saldo berjalan dari inti bersama (sama dengan detail SO)
    var kartu = hitungKartuStok(batchList, items);
    items = kartu.baris.map(function (r) { return r.tx; });

    if (!items.length) {
      areaHasil.appendChild(el("p", { class: "status-koneksi" }, "Belum ada transaksi untuk obat ini."));
      return;
    }

    var baris = kartu.baris.map(function (r) {
      var m = r.tx;
      var jenis = m.jenis;
      var jumlah = Number(m.jumlah) || 0;
      var unit  = m.expand && m.expand.unit;
      var batch = m.expand && m.expand.batch;
      return {
        tanggal:      m.tanggal,
        unit_nama:    unit  ? unit.nama           : "—",
        nomor_batch:  batch ? (batch.nomor_batch || "(tanpa nomor)") : (m.batch ? "?" : "Tanpa batch"),
        expired_date: batch ? (batch.expired_date || "") : "",
        masuk:        jenis === "masuk"  ? jumlah : null,
        keluar:       jenis === "keluar" ? jumlah : null,
        sisa:         r.total,
        sisaBatch:    r.sisaBatch,
        jenis:        jenis
      };
    });

    // Rincian batch aktif (stok_sistem > 0 atau semua batch)
    var batchAktif = batchList.filter(function (bt) {
      return (bt.stok_sistem !== null && bt.stok_sistem !== undefined ? bt.stok_sistem : (bt.stok_awal || 0)) > 0;
    }).sort(function (a, c) {
      return (a.expired_date || "9999").localeCompare(c.expired_date || "9999");
    });

    // Info ringkas + rincian batch
    var sisaTerakhir = kartu.totalAkhir;

    // Stok "Tanpa batch" = saldo mutasi tanpa relasi batch (dari inti bersama)
    var saldoTanpa = kartu.akhir["__tanpa__"] || 0;
    var adaTxTanpa = items.some(function (m) { return !m.batch; });
    var tampilTanpa = adaTxTanpa;

    var batchRincian;
    if (batchAktif.length || tampilTanpa) {
      var batchRows = batchAktif.map(function (bt) {
        var stok = bt.stok_sistem !== null && bt.stok_sistem !== undefined ? bt.stok_sistem : (bt.stok_awal || 0);
        return el("div", { class: "ks-batch-baris" }, [
          el("span", { class: "ks-batch-no" }, bt.nomor_batch || "(tanpa nomor)"),
          el("span", { class: "pudar ks-batch-ed" }, bt.expired_date ? formatED(bt.expired_date) : "tanpa ED"),
          el("span", { class: "ks-batch-stok" + (stok < 0 ? " ks-negatif" : "") }, formatAngka(stok)),
          (function () {
            var t = el("button", { type: "button", class: "ks-edit-kecil", title: "Ubah nomor batch / ED", "aria-label": "Ubah batch" }, "✎");
            t.addEventListener("click", function () {
              bukaModalEditBatch(bt, obat.nama_utama, function () { muatKartuStok(obat, areaHasil); });
            });
            return t;
          })()
        ]);
      });
      if (tampilTanpa) {
        batchRows.push(el("div", { class: "ks-batch-baris" }, [
          el("span", { class: "ks-batch-no" }, "Tanpa batch"),
          el("span", { class: "pudar ks-batch-ed" }, "—"),
          el("span", { class: "ks-batch-stok" + (saldoTanpa < 0 ? " ks-negatif" : "") }, formatAngka(saldoTanpa))
        ]));
      }
      batchRincian = el("div", { class: "ks-ringkas-item ks-batch-wrap" }, [
        el("span", { class: "ks-ringkas-label" }, "Stok per batch"),
        el("div", { class: "ks-batch-daftar" }, batchRows)
      ]);
    } else {
      batchRincian = el("div", { class: "ks-ringkas-item" }, [
        el("span", { class: "ks-ringkas-label" }, "Stok per batch"),
        el("span", { class: "pudar" }, "Tidak ada batch dengan stok > 0")
      ]);
    }

    var infoRingkas = el("div", { class: "ks-ringkas panel" }, [
      el("div", { class: "ks-ringkas-item" }, [
        el("span", { class: "ks-ringkas-label" }, "Obat"),
        el("span", { class: "ks-ringkas-nilai" }, [
          el("strong", {}, obat.nama_utama),
          el("span", { class: "pudar" }, [
            obat.kode ? " · " + obat.kode : "",
            (obat.expand && obat.expand.kategori) ? " · " + (obat.expand.kategori.nama || obat.expand.kategori.kode) : ""
          ].filter(Boolean).join("") || "")
        ])
      ]),
      el("div", { class: "ks-ringkas-item" }, [
        el("span", { class: "ks-ringkas-label" }, "Sisa stok"),
        el("span", {
          class: "ks-ringkas-nilai ks-sisa-besar" + (sisaTerakhir < 0 ? " ks-negatif" : "")
        }, formatAngka(sisaTerakhir) + " " + (obat.satuan || ""))
      ]),
      batchRincian,
      el("div", { class: "ks-ringkas-item" }, [
        el("span", { class: "ks-ringkas-label" }, "Total transaksi"),
        el("span", { class: "ks-ringkas-nilai" }, String(items.length))
      ])
    ]);

    // Tabel riwayat = komponen bersama (sama dengan detail SO). Bawaan: hanya baca.
    var tab = buatTabelRiwayat({
      batchList: batchList,
      mutasi: items,
      obatId: obat.id,
      bisaEdit: !!(opsiMuat && opsiMuat.edit),
      tampilDokumen: true,
      muatUlang: function () { muatKartuStok(obat, areaHasil, { edit: true }); },
      sesudahUbah: function (tx, apa) {
        tandaiPerluPeriksaSO(obat.id);
        // muat ulang kartu supaya ringkasan atas ikut benar (edit tetap menyala);
        // "pisah" memuat ulang lewat muatUlang
        if (apa !== "pisah") muatKartuStok(obat, areaHasil, { edit: true });
      }
    });

    var filterAktif = "semua";
    function buatBtnFilter(val, label) {
      var btn = el("button", {
        type: "button",
        class: "btn btn-garis ks-filter-btn" + (val === filterAktif ? " ks-filter-aktif" : "")
      }, label);
      btn.addEventListener("click", function () {
        filterAktif = val;
        filterBar.querySelectorAll(".ks-filter-btn").forEach(function (b) {
          b.classList.toggle("ks-filter-aktif", b === btn);
        });
        tab.setFilter(val);
      });
      return btn;
    }
    var filterBar = el("div", { class: "ks-filter-bar" }, [
      buatBtnFilter("semua", "Semua"),
      buatBtnFilter("masuk", "Masuk"),
      buatBtnFilter("keluar", "Keluar")
    ]);

    // Tombol "Ubah transaksi": menyalakan mode edit (sel bisa diklik, ada tombol pisah dan hapus)
    var modeEdit = !!(opsiMuat && opsiMuat.edit);
    var tombolUbahTx = el("button", { type: "button", class: "btn btn-garis ks-filter-btn" + (modeEdit ? " ks-filter-aktif" : "") },
      modeEdit ? "✎ Selesai mengubah" : "✎ Ubah transaksi");
    tombolUbahTx.addEventListener("click", function () {
      muatKartuStok(obat, areaHasil, { edit: !modeEdit });
    });
    var catatanEdit = modeEdit
      ? el("p", { class: "pesan info", style: "margin:0 0 8px" }, "Mode ubah aktif. Perubahan transaksi akan menandai obat ini untuk diperiksa di Stockopname.")
      : null;
    var barisFilter = el("div", { class: "ks-filter-bar", style: "justify-content:space-between; align-items:center" }, [filterBar, tombolUbahTx]);
    var tabel = tab.el;

    // Tombol sinkron stok live untuk obat ini (batch.stok_sistem + daftar_obat.stok_sistem)
    var tombolSinkronObat = el("button", { type: "button", class: "btn btn-garis" }, "⟳ Sinkronkan stok obat ini");
    var statusSinkronObat = el("span", { class: "so-recalc-prog" }, "");
    tombolSinkronObat.addEventListener("click", function () {
      tombolSinkronObat.disabled = true;
      sinkronkanStokObat(obat.id, function (t) { statusSinkronObat.textContent = t; }).then(function () {
        muatKartuStok(obat, areaHasil);
      }, function (err) {
        statusSinkronObat.textContent = "Gagal: " + ((err && (err.pesan || err.message)) || "kesalahan tak dikenal");
        tombolSinkronObat.disabled = false;
      });
    });
    var barisSinkron = el("div", { class: "ks-aksi" }, [tombolSinkronObat, statusSinkronObat]);

    areaHasil.append.apply(areaHasil, [infoRingkas, barisSinkron, barisFilter].concat(catatanEdit ? [catatanEdit] : [], [tabel]));

  }, function (err) {
    tanganiGalat(err, function () { muatKartuStok(obat, areaHasil, opsiMuat); }, areaHasil);
  });
}
