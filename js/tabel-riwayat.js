// Komponen tabel riwayat transaksi bersama (Kartu stok + detail Stockopname)


// ---------- Tabel riwayat transaksi BERSAMA (Kartu stok + detail SO) ----------
// opsi: { batchList, mutasi (array; komponen boleh mengubah isinya), obatId, bisaEdit, tampilDokumen,
//         muatUlang(): dipanggil setelah pisah batch, sesudahUbah(tx, apa): dipanggil setelah ubah/hapus,
//         pesanHapus: teks setelah hapus }
// Hasil: { el, gambar(), setEdit(bool), setFilter("semua"|"masuk"|"keluar") }
function buatTabelRiwayat(opsi) {
  var wadah = el("div", {});
  var pesanEl = el("p", { class: "pesan", hidden: true });
  var isiEl = el("div", {});
  wadah.appendChild(pesanEl); wadah.appendChild(isiEl);
  var filterJenis = "semua";
  var obatId = opsi.obatId;
  var tampilDokumen = opsi.tampilDokumen !== false;

  function tampilPesan(teks, jenis) {
    pesanEl.textContent = teks; pesanEl.className = "pesan " + (jenis || "info"); pesanEl.hidden = !teks;
  }
  function batchDari(id) { return opsi.batchList.filter(function (b) { return b.id === id; })[0]; }
  function namaBatch(tx) {
    if (!tx.batch) return "Tanpa batch";
    var bt = batchDari(tx.batch) || (tx.expand && tx.expand.batch);
    return bt ? (bt.nomor_batch || "(tanpa nomor)") : "?";
  }
  // Baris kecil ED di bawah nomor batch ("" bila bukan batch bernomor)
  function teksED(bt) {
    if (!bt) return "";
    return bt.expired_date ? "ED " + formatED(bt.expired_date) : "tanpa ED";
  }
  function edBatch(tx) {
    return tx.batch ? teksED(batchDari(tx.batch) || (tx.expand && tx.expand.batch)) : "";
  }
  function sesudah(tx, apa) { if (opsi.sesudahUbah) opsi.sesudahUbah(tx, apa); }

  function selJumlah(td, tx, gambarUlang) {
    var jumlah = Number(tx.jumlah) || 0;
    var spanJ = el("span", {}, formatAngka(jumlah));
    var inpJ = el("input", { type: "number", min: "1", step: "1", class: "so-inp-tabel so-inp-jumlah-tabel", value: String(jumlah), hidden: true, inputmode: "numeric" });
    var indJ = el("span", { class: "so-ind", "aria-hidden": "true" });
    td.appendChild(spanJ); td.appendChild(inpJ); td.appendChild(indJ);
    spanJ.addEventListener("click", function () { spanJ.hidden = true; inpJ.hidden = false; inpJ.focus(); inpJ.select(); });
    inpJ.addEventListener("blur", function () {
      var v = Number(inpJ.value);
      if (!v || v < 1 || v === jumlah) { spanJ.hidden = false; inpJ.hidden = true; return; }
      indJ.className = "so-ind so-ind-loading";
      LPLPO.ubah("mutasi", tx.id, { jumlah: v }).then(function () { return sinkronAtauPeringatan(obatId); }).then(function () {
        tx.jumlah = v;
        sesudah(tx, "jumlah");
        gambarUlang();
      }, function () { indJ.className = "so-ind so-ind-err"; spanJ.hidden = false; inpJ.hidden = true; });
    });
    inpJ.addEventListener("keydown", function (e) {
      if (e.key === "Enter") inpJ.blur();
      if (e.key === "Escape") { inpJ.value = String(jumlah); inpJ.blur(); }
    });
  }

  function gambar() {
    var kartu = hitungKartuStok(opsi.batchList, opsi.mutasi);
    var edit = !!opsi.bisaEdit;
    isiEl.textContent = "";

    var kepala = [el("th", {}, "Tanggal")];
    if (tampilDokumen) kepala.push(el("th", {}, "Dokumen"));
    kepala.push(el("th", {}, "Dari / Ke"), el("th", { "data-csv-judul": "Batch\u001fED" }, "Batch / ED"),
      el("th", { class: "n" }, "Masuk"), el("th", { class: "n" }, "Keluar"),
      el("th", { class: "n so-th-sisa" }, "Sisa batch"), el("th", { class: "n so-th-sisa" }, "Sisa total"));
    if (edit) kepala.push(el("th", {}, ""));
    var jmlKolom = kepala.length;
    var tbody = el("tbody", {});

    // Saldo awal per batch (hanya yang > 0)
    var awal = opsi.batchList.filter(function (bt) { return (Number(bt.stok_awal) || 0) > 0; })
      .sort(function (a, c) { return (a.expired_date || "9999").localeCompare(c.expired_date || "9999"); });
    var kum = 0;
    awal.forEach(function (bt, bi) {
      var a = Number(bt.stok_awal) || 0; kum += a;
      var sel = [el("td", { "data-label": "Tanggal", "data-csv": bi === 0 ? "Saldo awal" : "", class: "pudar" }, bi === 0 ? "Saldo awal" : "")];
      if (tampilDokumen) sel.push(el("td", { "data-label": "Dokumen" }, ""));
      sel.push(el("td", { "data-label": "Dari / Ke" }, ""),
        el("td", { "data-label": "Batch / ED", "data-csv": (bt.nomor_batch || "") + "\u001f" + (bt.expired_date ? String(bt.expired_date).slice(0, 7) : ""), class: "pudar" }, [el("div", {}, bt.nomor_batch || "—"), el("div", { class: "ks-ed-kecil" }, teksED(bt))]),
        el("td", { "data-label": "Masuk", "data-csv": String(a), class: "n ks-masuk" }, formatAngka(a)),
        el("td", { "data-label": "Keluar", class: "n" }, ""),
        el("td", { "data-label": "Sisa batch", "data-csv": String(a), class: "n" }, formatAngka(a)),
        el("td", { "data-label": "Sisa total", "data-csv": String(kum), class: "n" }, formatAngka(kum)));
      if (edit) sel.push(el("td", {}, ""));
      tbody.appendChild(el("tr", { class: "ks-tr-awal" }, sel));
    });

    var tampil = kartu.baris.filter(function (r) { return filterJenis === "semua" || r.tx.jenis === filterJenis; });
    if (!tampil.length) {
      tbody.appendChild(el("tr", {}, [el("td", { colspan: String(jmlKolom), class: "ks-td-kosong" }, "Tidak ada transaksi.")]));
    }

    tampil.forEach(function (r) {
      var tx = r.tx;
      var unitNama = (tx.expand && tx.expand.unit && tx.expand.unit.nama) || "—";
      var masuk = tx.jenis === "masuk";
      var jumlah = Number(tx.jumlah) || 0;

      // data-csv = nilai mentah untuk ekspor CSV (lihat js/ekspor.js)
      var btCsv = tx.batch ? (batchDari(tx.batch) || (tx.expand && tx.expand.batch)) : null;
      var nilaiBatchCsv = (btCsv && btCsv.nomor_batch ? btCsv.nomor_batch : "") + "\u001f" +
        (btCsv && btCsv.expired_date ? String(btCsv.expired_date).slice(0, 7) : "");
      var tdTgl = el("td", { "data-label": "Tanggal", "data-csv": tx.tanggal ? String(tx.tanggal).slice(0, 10) : "", class: edit ? "so-td-edit" : "" });
      var spanTgl = el("span", {}, formatTglPendek(tx.tanggal));
      tdTgl.appendChild(spanTgl);
      var tdBatch = el("td", { "data-label": "Batch / ED", "data-csv": nilaiBatchCsv, class: edit ? "so-td-edit" : "pudar" });
      var spanBatch = el("span", {}, namaBatch(tx));
      var edKecil = el("div", { class: "ks-ed-kecil" }, edBatch(tx));
      tdBatch.appendChild(spanBatch);
      tdBatch.appendChild(edKecil);
      var tdMasuk = el("td", { "data-label": "Masuk", "data-csv": masuk ? String(jumlah) : "", class: "n" + (edit ? " so-td-edit" : "") + (masuk ? " ks-masuk" : "") });
      var tdKeluar = el("td", { "data-label": "Keluar", "data-csv": !masuk ? String(jumlah) : "", class: "n" + (edit ? " so-td-edit" : "") + (!masuk ? " ks-keluar" : "") });

      if (!edit) {
        if (masuk) tdMasuk.textContent = formatAngka(jumlah); else tdKeluar.textContent = formatAngka(jumlah);
      } else {
        // tanggal
        // Input tanggal dd/mm/yyyy (bukan input date bawaan browser yang mengikuti bahasa browser, bisa mm/dd/yyyy)
        var tglAwal = tx.tanggal ? tx.tanggal.slice(0, 10) : "";
        var tg = buatInputTanggal(tglAwal, null, { label: "Tanggal transaksi" });
        tg.el.style.display = "none";
        var indTgl = el("span", { class: "so-ind", "aria-hidden": "true" });
        tdTgl.appendChild(tg.el); tdTgl.appendChild(indTgl);
        function tutupTgl() { tg.el.style.display = "none"; spanTgl.hidden = false; }
        spanTgl.addEventListener("click", function () {
          spanTgl.hidden = true; tg.el.style.display = "";
          var i1 = tg.el.querySelector("input"); if (i1) i1.focus();
        });
        function tanggalSahih(v) {
          var p = v.split("-"); var y = +p[0], m = +p[1], d = +p[2];
          if (!y || m < 1 || m > 12 || d < 1) return false;
          return d <= new Date(y, m, 0).getDate();
        }
        var sedangSimpanTgl = false;
        function simpanTgl() {
          if (sedangSimpanTgl) return;
          var v = tg.getValue();
          if (!v || v === tglAwal) { tutupTgl(); return; }
          if (!tanggalSahih(v)) { indTgl.className = "so-ind so-ind-err"; tg.setValue(tglAwal); tutupTgl(); return; }
          sedangSimpanTgl = true;
          indTgl.className = "so-ind so-ind-loading";
          LPLPO.ubah("mutasi", tx.id, { tanggal: v }).then(function () {
            tx.tanggal = v;
            sesudah(tx, "tanggal");
            gambar();
          }, function () { sedangSimpanTgl = false; indTgl.className = "so-ind so-ind-err"; tutupTgl(); });
        }
        tg.el.addEventListener("focusout", function (e) {
          if (e.relatedTarget && tg.el.contains(e.relatedTarget)) return;
          setTimeout(simpanTgl, 0);
        });
        tg.el.addEventListener("keydown", function (e) {
          if (e.key === "Enter") { var f = tg.el.querySelector("input:focus"); if (f) f.blur(); }
          if (e.key === "Escape") { tg.setValue(tglAwal); tutupTgl(); }
        });
        // batch (dropdown)
        var selBatch = el("select", { class: "so-pilih-mutasi", hidden: true });
        var indBatch = el("span", { class: "so-ind", "aria-hidden": "true" });
        tdBatch.appendChild(selBatch); tdBatch.appendChild(indBatch);
        var opsiSudah = false;
        spanBatch.addEventListener("click", function () {
          if (!opsiSudah) {
            opsiSudah = true;
            selBatch.appendChild(el("option", { value: "" }, "Tanpa batch"));
            opsi.batchList.forEach(function (bt) {
              selBatch.appendChild(el("option", { value: bt.id }, (bt.nomor_batch || "tanpa nomor") + (bt.expired_date ? " (ED " + formatED(bt.expired_date) + ")" : "")));
            });
            selBatch.value = tx.batch || "";
          }
          spanBatch.hidden = true; edKecil.hidden = true; selBatch.hidden = false; selBatch.focus();
        });
        selBatch.addEventListener("change", function () {
          indBatch.className = "so-ind so-ind-loading";
          LPLPO.ubah("mutasi", tx.id, { batch: selBatch.value || null }).then(function () { return sinkronAtauPeringatan(obatId); }).then(function () {
            tx.batch = selBatch.value;
            if (tx.expand) delete tx.expand.batch;
            sesudah(tx, "batch");
            gambar();
          }, function () { indBatch.className = "so-ind so-ind-err"; spanBatch.hidden = false; edKecil.hidden = false; selBatch.hidden = true; });
        });
        selBatch.addEventListener("blur", function () { setTimeout(function () { spanBatch.hidden = false; edKecil.hidden = false; selBatch.hidden = true; }, 200); });
        // jumlah
        if (masuk) selJumlah(tdMasuk, tx, gambar); else selJumlah(tdKeluar, tx, gambar);
      }

      var sel = [tdTgl];
      if (tampilDokumen) sel.push(el("td", { "data-label": "Dokumen" }, ""));
      sel.push(el("td", { "data-label": "Dari / Ke" }, unitNama), tdBatch,
        tdMasuk, tdKeluar,
        el("td", { "data-label": "Sisa batch", "data-csv": String(r.sisaBatch), class: "n" + (r.sisaBatch < 0 ? " ks-negatif" : "") }, formatAngka(r.sisaBatch)),
        el("td", { "data-label": "Sisa total", "data-csv": String(r.total), class: "n" + (r.total < 0 ? " ks-negatif" : "") }, el("span", { class: "ks-sisa-total" }, formatAngka(r.total))));

      if (edit) {
        var tdAksi = el("td", { class: "so-td-aksi" });
        var tbPisah = el("button", { type: "button", class: "btn btn-garis so-btn-pisah-tx", title: "Pisahkan ke dua batch", "aria-label": "Pisah" }, "⇥");
        tbPisah.addEventListener("click", function () {
          opsi.batchList.forEach(function (bt) { if (bt._stok_sistem === undefined) bt._stok_sistem = Number(bt.stok_sistem) || 0; });
          bukaPopupPisahBatch(tx, Number(tx.jumlah) || 0, opsi.batchList, function () {
            sesudah(tx, "pisah");
            if (opsi.muatUlang) opsi.muatUlang();
          });
        });
        var tbHapus = el("button", { type: "button", class: "btn btn-bahaya so-btn-hapus-tx", title: "Hapus", "aria-label": "Hapus" }, "✕");
        tbHapus.addEventListener("click", function () {
          var label = formatTglPendek(tx.tanggal) + " · " + (masuk ? "Masuk" : "Keluar") + " " + (Number(tx.jumlah) || 0) + " · " + unitNama;
          if (!window.confirm("Hapus mutasi ini?\n" + label + "\n\nTidak bisa dibatalkan.")) return;
          tbHapus.disabled = true;
          hapusRecord("mutasi", tx.id).then(function () { return sinkronAtauPeringatan(obatId); }).then(function () {
            opsi.mutasi.splice(opsi.mutasi.indexOf(tx), 1);
            sesudah(tx, "hapus");
            gambar();
            if (opsi.pesanHapus) tampilPesan(opsi.pesanHapus, "info");
          }, function (err) {
            tampilPesan((err && (err.pesan || err.message)) || "Gagal menghapus.", "galat");
            tbHapus.disabled = false;
          });
        });
        tdAksi.appendChild(tbPisah); tdAksi.appendChild(tbHapus);
        sel.push(tdAksi);
      }
      tbody.appendChild(el("tr", { class: "ks-tr-" + tx.jenis }, sel));
    });

    isiEl.appendChild(el("div", { class: "daftar ks-tabel-bungkus" }, [
      el("div", { class: "tabel-gulir" }, [el("table", { class: "kartu so-tx-tabel" }, [el("thead", {}, [el("tr", {}, kepala)]), tbody])])
    ]));
    if (edit) isiEl.appendChild(el("p", { class: "pudar", style: "margin:4px 0 8px; font-size:13px" }, "Klik tanggal, batch, atau jumlah untuk mengedit langsung."));
  }

  gambar();
  return {
    el: wadah,
    gambar: gambar,
    setEdit: function (v) { opsi.bisaEdit = !!v; gambar(); },
    setFilter: function (v) { filterJenis = v; gambar(); }
  };
}
