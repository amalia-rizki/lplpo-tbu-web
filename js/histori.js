// Halaman Histori mutasi


// ---------- Halaman: Histori mutasi ----------
// Mode LIST: list tanggal expandable → per unit expandable → tabel item
// Mode TABEL: satu tabel besar semua mutasi (Excel-like), bisa difilter
// #/histori?unit=X&tgl=Y → auto-expand tanggal+unit yg sesuai
function renderHistori() {
  isi.textContent = "";
  isi.appendChild(judul("Histori mutasi", "Riwayat transaksi. Klik tanggal untuk lihat detail."));

  // Baca query dari hash URL
  var hashQ = (location.hash || "").split("?")[1] || "";
  var qp = {};
  hashQ.split("&").forEach(function (kv) {
    var p = kv.split("="); if (p[0]) qp[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || "");
  });

  var area = el("div", { class: "hist-area" });
  isi.appendChild(area);

  // ---- Toolbar: filter + toggle mode ----
  var pilUnit = el("select", { class: "hist-sel-unit", "aria-label": "Filter unit" });
  pilUnit.appendChild(el("option", { value: "" }, "Semua unit"));
  LPLPO.daftar("unit", { perPage: 100, sort: "nama" }).then(function (d) {
    d.items.forEach(function (u) { pilUnit.appendChild(el("option", { value: u.id }, u.nama)); });
    if (qp.unit) pilUnit.value = qp.unit;
  });

  var pilJenis = el("select", { class: "hist-sel-jenis", "aria-label": "Filter jenis" });
  [["", "Semua"], ["masuk", "Masuk"], ["keluar", "Keluar"]].forEach(function (j) {
    pilJenis.appendChild(el("option", { value: j[0] }, j[1]));
  });

  // Filter tanggal: default bulan ini, bisa ganti ke rentang custom
  var today = new Date();
  var bulanDefault = today.getFullYear() + "-" + String(today.getMonth()+1).padStart(2,"0");
  var tglDariDefault = bulanDefault + "-01";
  var lastDay = new Date(today.getFullYear(), today.getMonth()+1, 0).getDate();
  var tglSampaiDefault = bulanDefault + "-" + String(lastDay).padStart(2,"0");

  var modeRentang = false; // false = bulan, true = rentang custom

  var inpBulan = el("input", { type: "month", class: "hist-inp-bulan",
    value: bulanDefault });

  var tglDariObj = buatInputTanggal(tglDariDefault, function(){}, { label: "Dari" });
  var tglSampaiObj = buatInputTanggal(tglSampaiDefault, function(){}, { label: "Sampai" });

  var labelBulan = el("label", { class: "hist-toolbar-label" }, [
    el("span", { class: "pudar" }, "Bulan"), inpBulan
  ]);
  var labelRentang = el("div", { class: "hist-toolbar-rentang hist-hidden" }, [
    el("label", { class: "hist-toolbar-label" }, [el("span", { class: "pudar" }, "Dari"), tglDariObj.el]),
    el("label", { class: "hist-toolbar-label" }, [el("span", { class: "pudar" }, "Sampai"), tglSampaiObj.el])
  ]);

  var tombolRentang = el("button", { type: "button", class: "hist-btn-rentang", title: "Pilih rentang tanggal custom" });
  tombolRentang.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="8" y1="14" x2="16" y2="14"/></svg> Rentang';
  tombolRentang.addEventListener("click", function() {
    modeRentang = !modeRentang;
    labelBulan.classList.toggle("hist-hidden", modeRentang);
    labelRentang.classList.toggle("hist-hidden", !modeRentang);
    tombolRentang.classList.toggle("hist-btn-rentang-aktif", modeRentang);
  });

  var modeSaatIni = "list"; // "list" | "tabel"
  var tombolMode = el("button", { type: "button", class: "btn btn-garis hist-btn-mode" }, "☰ Tabel penuh");

  var tombolMuat = el("button", { type: "button", class: "btn btn-sekunder" }, "Tampilkan");

  var toolbar = el("div", { class: "hist-toolbar" }, [
    labelBulan,
    labelRentang,
    tombolRentang,
    el("label", { class: "hist-toolbar-label" }, [el("span", { class: "pudar" }, "Unit"), pilUnit]),
    el("label", { class: "hist-toolbar-label" }, [el("span", { class: "pudar" }, "Jenis"), pilJenis]),
    tombolMuat,
    el("span", { class: "hist-toolbar-sep" }),
    tombolMode
  ]);
  area.appendChild(toolbar);

  var konten = el("div", { class: "hist-konten" });
  area.appendChild(konten);

  // ---- Modal edit mutasi ----
  function buatModalEditMutasi(m, obatE, batchE, unitE, onSelesai) {
    var overlay = el("div", { class: "modal-overlay", role: "dialog", "aria-modal": "true", "aria-label": "Edit mutasi" });
    function tutup() { overlay.remove(); }
    tutupBilaKlikLuar(overlay, tutup);
    overlay.addEventListener("keydown", function (e) { if (e.key === "Escape") tutup(); });

    var kotak = el("div", { class: "modal-kotak" });
    overlay.appendChild(kotak);

    var namaObat = obatE ? (obatE.nama_utama || obatE.kode || "?") : "?";
    var namaUnit = unitE.nama || "?";
    var namaJenis = m.jenis === "masuk" ? "Masuk" : "Keluar";
    var namaBatch = batchE ? (batchE.nomor_batch || "tanpa nomor") + (batchE.expired_date ? " · " + formatED(batchE.expired_date) : "") : "—";

    kotak.appendChild(el("div", { class: "modal-judul" }, [
      el("strong", {}, "Edit mutasi"),
      (function () { var t = el("button", { type: "button", class: "modal-tutup", "aria-label": "Tutup" }, "✕"); t.addEventListener("click", tutup); return t; })()
    ]));

    var pesan = el("p", { class: "pesan", hidden: true });

    var tglObj = buatInputTanggal(m.tanggal, function () {}, { label: "Tanggal", id: "med-tgl" });
    var inpJumlah = el("input", { type: "number", id: "med-jumlah", class: "mob-inp", min: "1", step: "1", value: String(m.jumlah), inputmode: "numeric" });
    var inpKet = el("input", { type: "text", id: "med-ket", class: "mob-inp", value: m.keterangan || "", placeholder: "Keterangan (opsional)" });

    var tombolSimpan = el("button", { type: "button", class: "btn btn-utama" }, "Simpan perubahan");

    kotak.appendChild(el("div", { class: "mob-form" }, [
      pesan,
      el("p", { class: "med-info" }, [
        el("span", { class: "med-label" }, namaJenis + " · "),
        el("span", {}, namaObat),
        el("span", { class: "med-label" }, " · " + namaUnit),
        namaBatch !== "—" ? el("span", { class: "med-label" }, " · Batch " + namaBatch) : el("span", {})
      ]),
      el("div", { class: "field" }, [el("label", { "for": "med-tgl" }, "Tanggal"), tglObj.el]),
      el("div", { class: "field" }, [el("label", { "for": "med-jumlah" }, "Jumlah"), inpJumlah]),
      el("div", { class: "field" }, [el("label", { "for": "med-ket" }, "Keterangan"), inpKet]),
      el("div", { class: "mob-aksi" }, [tombolSimpan])
    ]));

    tombolSimpan.addEventListener("click", function () {
      var tglBaru = tglObj.getValue();
      var jumlahBaru = parseInt(inpJumlah.value, 10);
      if (!tglBaru || isNaN(jumlahBaru) || jumlahBaru < 1) {
        pesan.textContent = "Tanggal dan jumlah wajib diisi.";
        pesan.className = "pesan galat"; pesan.hidden = false;
        return;
      }
      tombolSimpan.disabled = true; tombolSimpan.textContent = "Menyimpan...";
      LPLPO.ubah("mutasi", m.id, {
        tanggal: tglBaru,
        jumlah: jumlahBaru,
        keterangan: inpKet.value.trim()
      }).then(function () {
        // Stok dihitung ulang dari mutasi (bukan ±selisih)
        return sinkronAtauPeringatan(m.obat || (obatE && obatE.id));
      }).then(function () {
        tutup();
        onSelesai();
      }, function (err) {
        pesan.textContent = err.pesan || "Gagal menyimpan.";
        pesan.className = "pesan galat"; pesan.hidden = false;
        tombolSimpan.disabled = false; tombolSimpan.textContent = "Simpan perubahan";
      });
    });

    document.body.appendChild(overlay);
    setTimeout(function () { inpJumlah.focus(); inpJumlah.select(); }, 50);
  }

  // ---- Render tabel item (dipakai di kedua mode) ----
  // modeDetail: true = tabel penuh (semua kolom); false = ringkas di dalam list
  function buatTabelItem(items, unitMap, modeDetail) {
    var ikonHapusSVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>';
    var ikonEditSVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>';

    var tbody = el("tbody");
    items.forEach(function (m) {
      var obatE = m.expand && m.expand.obat;
      var batchE = m.expand && m.expand.batch;
      var unitE = unitMap[m.unit] || {};
      var jenisMasuk = m.jenis === "masuk";

      var btnHapus = el("button", { type: "button", class: "hist-btn-hapus", "aria-label": "Hapus mutasi ini", title: "Hapus" });
      btnHapus.innerHTML = ikonHapusSVG;
      btnHapus.addEventListener("click", function () {
        if (!confirm("Hapus mutasi ini?")) return;
        btnHapus.disabled = true;
        var obatId = m.obat || (obatE && obatE.id);
        var batchId = m.batch || (batchE && batchE.id);
        var jumlahM = m.jumlah || 0;
        LPLPO.hapus("mutasi", m.id).then(function () {
          // Stok dihitung ulang dari mutasi yang tersisa
          return sinkronAtauPeringatan(obatId);
        }).then(muat, function () { btnHapus.disabled = false; alert("Gagal menghapus."); });
      });

      var btnEdit = el("button", { type: "button", class: "hist-btn-edit", "aria-label": "Edit mutasi ini", title: "Edit" });
      btnEdit.innerHTML = ikonEditSVG;
      btnEdit.addEventListener("click", function () {
        buatModalEditMutasi(m, obatE, batchE, unitE, function () { muat(); });
      });

      var tdMasuk = el("td", { "data-label": "Masuk", "data-csv": jenisMasuk ? String(m.jumlah) : "", class: "n" });
      var tdKeluar = el("td", { "data-label": "Keluar", "data-csv": jenisMasuk ? "" : String(m.jumlah), class: "n" });
      if (jenisMasuk) {
        tdMasuk.appendChild(el("span", { class: "hist-masuk" }, formatAngka(m.jumlah)));
      } else {
        tdKeluar.appendChild(el("span", { class: "hist-keluar" }, formatAngka(m.jumlah)));
      }

      // Helper: buat nama obat td dengan kode + nama terpotong max 30 char
      function buatTdObat(obatE) {
        var td = el("td", { "data-label": "Obat", "data-csv": obatE ? (obatE.kode || "") + "\u001f" + (obatE.nama_utama || "") : "?\u001f" });
        if (!obatE) { td.appendChild(el("span", {}, "?")); return td; }
        var wrap = el("span", { class: "hist-obat-wrap" });
        if (obatE.kode) {
          wrap.appendChild(el("span", { class: "hist-obat-kode" }, obatE.kode));
        }
        var nama = obatE.nama_utama || obatE.kode || "?";
        var namaTampil = nama.length > 30 ? nama.slice(0, 30) + "…" : nama;
        var namaEl = el("span", { class: "hist-obat-nama" }, namaTampil);
        if (nama.length > 30) namaEl.title = nama;
        wrap.appendChild(namaEl);
        td.appendChild(wrap);
        return td;
      }

      // Helper: buat td Actions (edit, hapus, opsional ℹ️ jika ada keterangan)
      function buatTdAksi(ket) {
        var btns = [btnEdit, btnHapus];
        if (ket) {
          var btnInfo = el("button", { type: "button", class: "hist-btn-info", title: ket, "aria-label": "Keterangan: " + ket });
          btnInfo.textContent = "ℹ️";
          btns = [btnInfo].concat(btns);
        }
        var inner = el("div", { class: "hist-td-aksi-inner" }, btns);
        return el("td", { class: "hist-td-aksi" }, [inner]);
      }

      if (modeDetail) {
        // Mode tabel penuh: semua kolom
        var batchStr = batchE ? (batchE.nomor_batch || batchE.no_batch || "—") : "—";
        var edStr = batchE && batchE.expired_date ? formatED(batchE.expired_date) : "—";
        var sisaBatch = batchE && batchE.stok_sistem != null ? formatAngka(batchE.stok_sistem) : "—";
        var sisaObat = obatE && obatE.stok_sistem != null ? formatAngka(obatE.stok_sistem) : "—";
        var tdBatch = el("td", { "data-label": "Batch", "data-csv": batchE ? (batchE.nomor_batch || batchE.no_batch || "") : "", class: "pudar hist-td-batch" }, batchStr);
        tbody.appendChild(el("tr", { class: jenisMasuk ? "mut-masuk" : "mut-keluar" }, [
          el("td", { "data-label": "Tgl", "data-csv": csvTgl(m.tanggal), class: "pudar hist-td-tgl" }, formatTglPendek(m.tanggal)),
          el("td", { "data-label": "Unit", class: "pudar hist-td-unit" }, unitE.nama || "?"),
          buatTdObat(obatE),
          tdBatch,
          el("td", { "data-label": "ED", "data-csv": batchE ? csvED(batchE.expired_date) : "", class: "pudar hist-td-ed" }, edStr),
          tdMasuk,
          tdKeluar,
          el("td", { "data-label": "Sisa batch", "data-csv": batchE && batchE.stok_sistem != null ? String(batchE.stok_sistem) : "", class: "n pudar" }, sisaBatch),
          el("td", { "data-label": "Sisa Stok", "data-csv": obatE && obatE.stok_sistem != null ? String(obatE.stok_sistem) : "", class: "n" }, sisaObat),
          buatTdAksi(m.keterangan)
        ]));
      } else {
        // Mode list (ringkas): deteksi jenis dari item, hanya tampilkan kolom Jumlah
        var tdJumlah = el("td", { "data-label": "Jumlah", "data-csv": String(m.jumlah), class: "n" });
        if (jenisMasuk) {
          tdJumlah.appendChild(el("span", { class: "hist-masuk" }, formatAngka(m.jumlah)));
        } else {
          tdJumlah.appendChild(el("span", { class: "hist-keluar" }, formatAngka(m.jumlah)));
        }
        var batchListStr = batchE ? (batchE.nomor_batch || "—") : "—";
        var edListStr = batchE && batchE.expired_date ? formatED(batchE.expired_date) : "—";
        var tdBatchList = el("td", { "data-label": "Batch", "data-csv": batchE ? (batchE.nomor_batch || "") : "", class: "pudar hist-td-batch" }, batchListStr);
        tbody.appendChild(el("tr", { class: jenisMasuk ? "mut-masuk" : "mut-keluar" }, [
          buatTdObat(obatE),
          tdBatchList,
          el("td", { "data-label": "ED", "data-csv": batchE ? csvED(batchE.expired_date) : "", class: "pudar hist-td-ed" }, edListStr),
          tdJumlah,
          buatTdAksi(m.keterangan)
        ]));
      }
    });

    if (modeDetail) {
      return el("table", { class: "tabel hist-tabel hist-tabel-border hist-tabel-penuh" }, [
        el("thead", {}, [el("tr", {}, [
          el("th", { class: "hist-td-tgl" }, "Tgl"), el("th", { class: "hist-td-unit" }, "Unit"), el("th", { class: "hist-th-obat", "data-csv-judul": "Kode\u001fObat" }, "Obat"),
          el("th", { class: "hist-td-batch" }, "Batch"), el("th", { class: "hist-td-ed" }, "ED"),
          el("th", { class: "n" }, "Masuk"), el("th", { class: "n" }, "Keluar"),
          el("th", { class: "n" }, "Sisa\nbatch"),
          el("th", { class: "n" }, "Sisa\nStok"),
          el("th", { class: "hist-th-aksi" }, "")
        ])]),
        tbody
      ]);
    } else {
      return el("table", { class: "tabel hist-tabel hist-tabel-border" }, [
        el("thead", {}, [el("tr", {}, [
          el("th", { class: "hist-th-obat", "data-csv-judul": "Kode\u001fObat" }, "Obat"), el("th", {}, "Batch"), el("th", {}, "ED"),
          el("th", { class: "n" }, "Jumlah"),
          el("th", { class: "hist-th-aksi" }, "Actions")
        ])]),
        tbody
      ]);
    }
  }

  // ---- Ubah massal untuk satu grup (tanggal + unit): tanggal dan/atau unit ----
  function bukaModalUbahGrup(grup, tglLama, unitObj, unitMap) {
    var modal = buatModal("Ubah grup mutasi");
    var kotak = modal.kotak;
    var jenis = grup[0] && grup[0].jenis;
    var tipeUnit = jenis === "masuk" ? "sumber" : "penerima";
    var tglAwal = String(tglLama).slice(0, 10);
    var unitAwal = grup[0] && grup[0].unit;
    var tglObj = buatInputTanggal(tglAwal, function () {}, { label: "Tanggal", id: "gt-tgl" });
    // Unit tujuan dibatasi ke tipe yang sama (sumber untuk penerimaan, penerima untuk pengeluaran), supaya jenis mutasi tetap sah
    var pilUnit = el("select", { id: "gt-unit", class: "pilih" });
    Object.keys(unitMap).map(function (k) { return unitMap[k]; })
      .filter(function (u) { return u.tipe === tipeUnit && (u.aktif !== false || u.id === unitAwal); })
      .sort(function (a, b) { return String(a.nama).localeCompare(String(b.nama)); })
      .forEach(function (u) {
        var o = el("option", { value: u.id }, u.nama + (u.aktif === false ? " (nonaktif)" : ""));
        if (u.id === unitAwal) o.selected = true;
        pilUnit.appendChild(o);
      });
    var pesan = el("p", { class: "pesan", hidden: true });
    var info = el("p", { style: "margin:0 0 8px" },
      grup.length + " mutasi " + (jenis === "masuk" ? "penerimaan dari " : "pengeluaran ke ") + (unitObj.nama || "?") +
      " tanggal " + formatTglPanjang(tglLama) + ". Ubah tanggal, unit, atau keduanya; yang tidak diubah dibiarkan.");
    var catatan = el("p", { class: "pudar", style: "margin:0 0 8px;font-size:13px" },
      "Stok tidak berubah. Bila tanggal pindah ke bulan lain, periksa ulang stockopname bulan yang terkait. " +
      "Bila unit dan tanggal tujuan sudah punya mutasi, grup ini akan bergabung dengannya.");
    var labelSimpan = "Simpan perubahan (" + grup.length + " mutasi)";
    var simpan = el("button", { type: "button", class: "btn btn-utama" }, labelSimpan);
    var batal = el("button", { type: "button", class: "btn btn-garis" }, "Batal");
    batal.addEventListener("click", modal.tutup);
    function galat(t) { pesan.textContent = t; pesan.className = "pesan galat"; pesan.hidden = false; simpan.disabled = false; simpan.textContent = labelSimpan; }
    kotak.appendChild(el("div", { class: "mob-form" }, [
      info,
      el("div", { class: "field" }, [el("label", { "for": "gt-tgl" }, "Tanggal"), tglObj.el]),
      el("div", { class: "field" }, [el("label", { "for": "gt-unit" }, jenis === "masuk" ? "Unit sumber" : "Unit tujuan"), pilUnit]),
      catatan, pesan,
      el("div", { class: "mob-aksi" }, [simpan, batal])
    ]));
    simpan.addEventListener("click", function () {
      var v = tglObj.getValue();
      if (!v) { galat("Isi tanggal lengkap (dd/mm/yyyy)."); return; }
      var p = v.split("-"), y = +p[0], mo = +p[1], d = +p[2];
      if (!y || mo < 1 || mo > 12 || d < 1 || d > new Date(y, mo, 0).getDate()) { galat("Tanggal tidak valid."); return; }
      var ubahTgl = v !== tglAwal, ubahUnit = pilUnit.value && pilUnit.value !== unitAwal;
      if (!ubahTgl && !ubahUnit) { galat("Belum ada yang diubah."); return; }
      var data = {};
      if (ubahTgl) data.tanggal = v;
      if (ubahUnit) data.unit = pilUnit.value;
      simpan.disabled = true; batal.disabled = true; pesan.hidden = true;
      var selesai = 0;
      antrianSeri(grup.map(function (m) {
        return function () {
          return LPLPO.ubah("mutasi", m.id, data).then(function () {
            selesai++;
            simpan.textContent = "Menyimpan " + selesai + " / " + grup.length + "...";
            if (ubahTgl) tandaiPerluPeriksaSO(m.obat || (m.expand && m.expand.obat && m.expand.obat.id));
          });
        };
      })).then(function () {
        modal.tutup();
        muat();
      }, function (err) {
        batal.disabled = false;
        galat("Berhenti setelah " + selesai + " dari " + grup.length + " mutasi: " + ((err && (err.pesan || err.message)) || "gagal") + ". Muat ulang halaman untuk melihat keadaan terbaru.");
        muat();
      });
    });
  }

  // ---- Mode LIST: tanggal → unit → item ----
  function renderList(items, unitMap, autoExpandTgl, autoExpandUnit) {
    // Group by tanggal (sort desc)
    var byTgl = {}; var urutTgl = [];
    items.forEach(function (m) {
      if (!byTgl[m.tanggal]) { byTgl[m.tanggal] = {}; urutTgl.push(m.tanggal); }
      var uid = m.unit;
      if (!byTgl[m.tanggal][uid]) byTgl[m.tanggal][uid] = [];
      byTgl[m.tanggal][uid].push(m);
    });
    // Dedup + sort desc
    urutTgl = urutTgl.filter(function (v, i, a) { return a.indexOf(v) === i; })
      .sort(function (a, b) { return b.localeCompare(a); });

    var ikonPlusSVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>';
    var ikonEditGrupSVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>';
    var ikonPrintSVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>';

    var listEl = el("div", { class: "hist-list" });

    urutTgl.forEach(function (tgl) {
      var unitIds = Object.keys(byTgl[tgl]);

      // Baris tanggal (level 1, bisa diklik expand)
      var expanded = tgl === autoExpandTgl;
      var ikonEl = el("span", { class: "hist-ikon-expand" }, expanded ? "▾" : "▸");
      var ringkasanHari = el("span", { class: "pudar hist-hari-ringkasan" },
        unitIds.length + " kegiatan");

      // Tools di baris tanggal: tombol Tambah penerimaan + Print
      var btnTambahHari = el("button", { type: "button", class: "hist-btn-tool", title: "Tambah penerimaan untuk tanggal ini", "aria-label": "Tambah penerimaan" });
      btnTambahHari.innerHTML = ikonPlusSVG;
      btnTambahHari.addEventListener("click", function (e) {
        e.stopPropagation();
        location.hash = "#/penerimaan?tgl=" + encodeURIComponent(tgl);
      });
      var btnPrintHari = el("button", { type: "button", class: "hist-btn-tool", title: "Print hari ini (segera hadir)", "aria-label": "Print", disabled: true });
      btnPrintHari.innerHTML = ikonPrintSVG;
      btnPrintHari.style.opacity = "0.3";
      var toolsHari = el("div", { class: "hist-header-tools" }, [btnTambahHari, btnPrintHari]);

      var barisTgl = el("button", { type: "button", class: "hist-baris-tgl" }, [
        ikonEl,
        el("span", { class: "hist-tgl-label" }, formatTglPanjang(tgl)),
        ringkasanHari
      ]);
      // Sisipkan tools secara terpisah (bukan child button) — pakai wrapper flex
      var barisTglWrap = el("div", { class: "hist-baris-tgl-wrap" }, [barisTgl, toolsHari]);

      var kontenTgl = el("div", { class: "hist-konten-tgl" + (expanded ? "" : " hist-collapsed") });

      barisTgl.addEventListener("click", function () {
        expanded = !expanded;
        ikonEl.textContent = expanded ? "▾" : "▸";
        kontenTgl.classList.toggle("hist-collapsed", !expanded);
      });

      // Level 2: per unit
      unitIds.forEach(function (uid) {
        var unitObj = unitMap[uid] || {};
        var grup = byTgl[tgl][uid];
        var jenis = grup[0] && grup[0].jenis;
        var badgeKls = jenis === "masuk" ? "hist-badge-masuk" : "hist-badge-keluar";
        var badgeTeks = jenis === "masuk" ? "Penerimaan" : "Pengeluaran";
        var jmlItem = grup.length + " item";

        var expandedUnit = tgl === autoExpandTgl && uid === autoExpandUnit;
        var ikonUnit = el("span", { class: "hist-ikon-expand" }, expandedUnit ? "▾" : "▸");

        // Tools di baris unit: tombol Tambah (ke form sesuai jenis) + Print
        var btnTambahUnit = el("button", { type: "button", class: "hist-btn-tool",
          title: jenis === "masuk" ? "Tambah penerimaan untuk unit ini" : "Tambah pengeluaran untuk unit ini",
          "aria-label": "Tambah" });
        btnTambahUnit.innerHTML = ikonPlusSVG;
        btnTambahUnit.addEventListener("click", function (e) {
          e.stopPropagation();
          var halaman = jenis === "masuk" ? "penerimaan" : "pengeluaran";
          location.hash = "#/" + halaman + "?unit=" + encodeURIComponent(uid) + "&tgl=" + encodeURIComponent(tgl);
        });
        var btnPrintUnit = el("button", { type: "button", class: "hist-btn-tool", title: "Cetak tanda terima", "aria-label": "Cetak" });
        btnPrintUnit.innerHTML = ikonPrintSVG;
        (function (grpSnap, tglSnap, unitSnap, jenisSnap) {
          btnPrintUnit.addEventListener("click", function (e) {
            e.stopPropagation();
            cetakTandaTerimaHistori(grpSnap, tglSnap, unitSnap, jenisSnap);
          });
        })(grup, tgl, unitObj, jenis);
        // Ubah massal: semua mutasi di grup (tanggal + unit) ini dipindah ke tanggal dan/atau unit lain
        var btnEditGrup = el("button", { type: "button", class: "hist-btn-tool", title: "Ubah tanggal atau unit semua mutasi di grup ini", "aria-label": "Ubah grup" });
        btnEditGrup.innerHTML = ikonEditGrupSVG;
        (function (grpSnap, tglSnap, unitSnap) {
          btnEditGrup.addEventListener("click", function (e) {
            e.stopPropagation();
            bukaModalUbahGrup(grpSnap, tglSnap, unitSnap, unitMap);
          });
        })(grup, tgl, unitObj);
        var toolsUnit = el("div", { class: "hist-header-tools" }, [btnTambahUnit, btnEditGrup, btnPrintUnit]);

        var barisUnitBtn = el("button", { type: "button", class: "hist-baris-unit" }, [
          ikonUnit,
          el("span", { class: "hist-unit-nama" }, unitObj.nama || uid),
          el("span", { class: "hist-badge " + badgeKls }, badgeTeks),
          el("span", { class: "pudar hist-unit-ringkasan" }, jmlItem)
        ]);
        var barisUnitWrap = el("div", { class: "hist-baris-unit-wrap" }, [barisUnitBtn, toolsUnit]);

        var kontenUnit = el("div", { class: "hist-konten-unit" + (expandedUnit ? "" : " hist-collapsed") });
        kontenUnit.appendChild(buatTabelItem(grup, unitMap, false));

        barisUnitBtn.addEventListener("click", function () {
          expandedUnit = !expandedUnit;
          ikonUnit.textContent = expandedUnit ? "▾" : "▸";
          kontenUnit.classList.toggle("hist-collapsed", !expandedUnit);
        });

        kontenTgl.appendChild(barisUnitWrap);
        kontenTgl.appendChild(kontenUnit);
      });

      listEl.appendChild(barisTglWrap);
      listEl.appendChild(kontenTgl);
    });

    return listEl;
  }

  // ---- Mode TABEL PENUH ----
  function renderTabelPenuh(items, unitMap) {
    var wrap = el("div", { class: "hist-tabel-wrap" });
    wrap.appendChild(buatTabelItem(items, unitMap, true));
    wrap.appendChild(el("p", { class: "status-koneksi" }, formatAngka(items.length) + " baris."));
    return wrap;
  }

  // ---- Muat data ----
  function muat() {
    konten.textContent = "";
    konten.appendChild(el("p", { class: "status-koneksi" }, "Memuat..."));

    var filterArr = [];
    if (modeRentang) {
      var dari = tglDariObj.getValue();
      var sampai = tglSampaiObj.getValue();
      if (dari)   filterArr.push('tanggal >= "' + dari + '"');
      if (sampai) filterArr.push('tanggal <= "' + sampai + '"');
    } else {
      var bulanVal = inpBulan.value; // "YYYY-MM"
      if (bulanVal) {
        var parts = bulanVal.split("-");
        var y = parts[0], m2 = parts[1];
        var lastDayM = new Date(Number(y), Number(m2), 0).getDate();
        filterArr.push('tanggal >= "' + y + "-" + m2 + '-01"');
        filterArr.push('tanggal <= "' + y + "-" + m2 + "-" + String(lastDayM).padStart(2,"0") + '"');
      }
    }
    if (pilUnit.value)  filterArr.push('unit = "' + pilUnit.value + '"');
    if (pilJenis.value) filterArr.push('jenis = "' + pilJenis.value + '"');

    Promise.all([
      LPLPO.daftar("mutasi", {
        perPage: 1000, sort: "tanggal,created",
        filter: filterArr.join(" && "),
        expand: "obat,unit,batch,obat.kategori"
      }),
      LPLPO.daftar("unit", { perPage: 100, sort: "nama" })
    ]).then(function (hasil) {
      var mutasiItems = hasil[0].items;
      var unitMap = {};
      hasil[1].items.forEach(function (u) { unitMap[u.id] = u; });

      konten.textContent = "";
      if (!mutasiItems.length) {
        konten.appendChild(el("p", { class: "status-koneksi" }, "Tidak ada mutasi untuk filter ini."));
        return;
      }

      if (modeSaatIni === "tabel") {
        konten.appendChild(renderTabelPenuh(mutasiItems, unitMap));
      } else {
        konten.appendChild(renderList(mutasiItems, unitMap, qp.tgl || "", qp.unit || ""));
        // Reset qp setelah sekali auto-expand agar navigasi berikutnya tidak auto-expand lagi
        qp = {};
      }
    }, function (err) { tanganiGalat(err, muat, konten); });
  }

  tombolMuat.addEventListener("click", muat);
  tombolMode.addEventListener("click", function () {
    modeSaatIni = modeSaatIni === "list" ? "tabel" : "list";
    tombolMode.textContent = modeSaatIni === "list" ? "☰ Tabel penuh" : "≡ Mode list";
    muat();
  });

  muat();
}
