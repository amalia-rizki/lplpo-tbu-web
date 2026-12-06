// Stok: satu rumus hitung (hitungStokDari), sinkron stok live, periksa stok, saldo kartu stok, penanda tertunda / perlu periksa SO


// ========== STOK LIVE: SATU HITUNGAN (Fase 0) ==========
// Rumus satu-satunya:
//   stok batch      = stok_awal + Σmasuk − Σkeluar (mutasi berbatch itu)
//   saldo tanpa batch = Σmasuk − Σkeluar (mutasi obat itu tanpa batch)
//   stok obat       = Σ stok batch + saldo tanpa batch
// Tidak ada lagi ±delta: setelah mutasi berubah, stok obat itu DIHITUNG ULANG dari mutasi
// (idempoten, aman dicoba ulang, tidak bisa melenceng karena dua admin menyimpan bersamaan).
var KUNCI_TERTUNDA = "lplpo_stok_tertunda";
function bacaTertunda() {
  try { var a = JSON.parse(localStorage.getItem(KUNCI_TERTUNDA) || "[]"); return Object.prototype.toString.call(a) === "[object Array]" ? a : []; }
  catch (e) { return []; }
}
function simpanTertunda(a) { try { localStorage.setItem(KUNCI_TERTUNDA, JSON.stringify(a)); } catch (e) {} }
function tandaiTertunda(id) { var a = bacaTertunda(); if (a.indexOf(id) < 0) { a.push(id); simpanTertunda(a); } }
function bersihTertunda(id) { simpanTertunda(bacaTertunda().filter(function (x) { return x !== id; })); }

// Murni (tanpa jaringan): dari daftar batch + daftar mutasi → stok per batch, per obat, dan saldo tanpa batch.
function hitungStokDari(batchList, mutasiList) {
  var dBatch = {}, dTanpa = {};
  mutasiList.forEach(function (m) {
    var j = Number(m.jumlah) || 0;
    var d = m.jenis === "masuk" ? j : -j;
    if (m.batch) dBatch[m.batch] = (dBatch[m.batch] || 0) + d;
    else if (m.obat) dTanpa[m.obat] = (dTanpa[m.obat] || 0) + d;
  });
  var stokBatch = {}, stokObat = {};
  batchList.forEach(function (bt) {
    var n = (Number(bt.stok_awal) || 0) + (dBatch[bt.id] || 0);
    stokBatch[bt.id] = n;
    if (bt.obat) stokObat[bt.obat] = (stokObat[bt.obat] || 0) + n;
  });
  Object.keys(dTanpa).forEach(function (o) { stokObat[o] = (stokObat[o] || 0) + dTanpa[o]; });
  return { stokBatch: stokBatch, stokObat: stokObat, tanpaBatch: dTanpa };
}

// ---------- Kartu stok: urutan + saldo berjalan (dipakai Kartu stok DAN detail SO) ----------
// Hari yang sama: masuk dulu baru keluar (supaya saldo berjalan tidak minus sementara), lalu urut id.
function urutkanMutasiKartu(daftar) {
  return daftar.slice().sort(function (a, c) {
    var ta = (a.tanggal || "").slice(0, 10), tc = (c.tanggal || "").slice(0, 10);
    if (ta !== tc) return ta < tc ? -1 : 1;
    var ja = a.jenis === "masuk" ? 0 : 1, jc = c.jenis === "masuk" ? 0 : 1;
    if (ja !== jc) return ja - jc;
    return (a.id || "").localeCompare(c.id || "");
  });
}

// Murni. Hasil: { totalAwal, baris:[{ tx, total, sisaBatch, sisaPerBatch:{batchId|"__tanpa__": n} }], akhir:{...} }
// total      = saldo semua batch + tanpa batch setelah baris ini
// sisaBatch  = saldo batch milik baris ini ("__tanpa__" bila mutasi tanpa batch; mulai 0)
function hitungKartuStok(batchList, mutasiList) {
  var run = {}, total = 0;
  batchList.forEach(function (bt) {
    var a = Number(bt.stok_awal) || 0;
    run[bt.id] = a; total += a;
  });
  var totalAwal = total;
  run["__tanpa__"] = 0;
  var baris = urutkanMutasiKartu(mutasiList).map(function (tx) {
    var j = Number(tx.jumlah) || 0;
    var d = tx.jenis === "masuk" ? j : -j;
    var kunci = tx.batch || "__tanpa__";
    run[kunci] = (run[kunci] || 0) + d;
    total += d;
    var salin = {};
    for (var k in run) salin[k] = run[k];
    return { tx: tx, total: total, sisaBatch: run[kunci], sisaPerBatch: salin };
  });
  return { totalAwal: totalAwal, baris: baris, akhir: run, totalAkhir: total };
}

// ---------- Penanda "perlu periksa di Stockopname" (transaksi diubah dari Kartu stok) ----------
var KUNCI_PERIKSA_SO = "lplpo_so_periksa";
function bacaPerluPeriksaSO() {
  try { var o = JSON.parse(localStorage.getItem(KUNCI_PERIKSA_SO) || "{}"); return (o && typeof o === "object") ? o : {}; }
  catch (e) { return {}; }
}
function simpanPerluPeriksaSO(o) { try { localStorage.setItem(KUNCI_PERIKSA_SO, JSON.stringify(o)); } catch (e) {} }
function tandaiPerluPeriksaSO(obatId) {
  if (!obatId) return;
  var o = bacaPerluPeriksaSO(); o[obatId] = new Date().toISOString(); simpanPerluPeriksaSO(o);
}
function hapusPerluPeriksaSO(obatId) { var o = bacaPerluPeriksaSO(); delete o[obatId]; simpanPerluPeriksaSO(o); }

// Panel di halaman SO: obat yang transaksinya diubah/dihapus dari Kartu stok (perangkat ini).
// Melengkapi banner "berubah sejak sinkron terakhir" yang tidak bisa mendeteksi mutasi yang DIHAPUS.
function panelPerluPeriksaSO() {
  var ids = Object.keys(bacaPerluPeriksaSO());
  if (!ids.length) return Promise.resolve(null);
  return fetchSemua("daftar_obat", {
    filter: ids.map(function (i) { return 'id = "' + i + '"'; }).join(" || "),
    fields: "id,kode,nama_utama"
  }).then(function (daftar) {
    var panel = el("section", { class: "panel so-usang" });
    function gambarPanel() {
      panel.textContent = "";
      var sisa = daftar.filter(function (o) { return bacaPerluPeriksaSO()[o.id]; });
      if (!sisa.length) { if (panel.parentNode) panel.parentNode.removeChild(panel); return; }
      panel.appendChild(el("strong", {}, "⚠ " + sisa.length + " obat transaksinya diubah dari Kartu stok"));
      panel.appendChild(el("p", { class: "pudar", style: "margin:4px 0 8px; font-size:13px" },
        "Periksa hitungan stok cutoff dan fisiknya di Stockopname, lalu tekan \"Sudah dicek\"."));
      sisa.forEach(function (o) {
        var tb = el("button", { type: "button", class: "btn btn-garis so-usang-tombol" }, "Sudah dicek");
        tb.addEventListener("click", function () { hapusPerluPeriksaSO(o.id); gambarPanel(); });
        panel.appendChild(el("div", { class: "so-usang-baris" }, [
          el("div", { class: "so-usang-isi" }, [
            el("a", { href: "#/stockopname/item/" + o.id, class: "so-usang-nama" }, (o.kode ? o.kode + " " : "") + (o.nama_utama || o.id))
          ]),
          tb
        ]));
      });
    }
    gambarPanel();
    return panel;
  }, function () { return null; });
}

// Hitung stok SATU obat dari server (hanya baca). sampaiTgl opsional untuk cutoff.
// Hasil: { batchList, stokBatch:{id:n}, tanpaBatch:n, total:n }
// batchList opsional: bila sudah dimiliki pemanggil, tidak perlu diambil ulang.
function hitungStokObat(obatId, sampaiTgl, batchList) {
  var fm = 'obat = "' + obatId + '"';
  if (sampaiTgl) fm += ' && tanggal <= "' + sampaiTgl + '"';
  return Promise.all([
    batchList ? Promise.resolve(batchList) : fetchSemua("batch", { filter: 'obat = "' + obatId + '"', sort: "id" }),
    fetchSemua("mutasi", { filter: fm, sort: "tanggal,id" })
  ]).then(function (h) {
    var hit = hitungStokDari(h[0], h[1]);
    return {
      batchList: h[0],
      stokBatch: hit.stokBatch,
      tanpaBatch: hit.tanpaBatch[obatId] || 0,
      total: hit.stokObat[obatId] || 0
    };
  });
}

// Sinkronkan stok live SATU obat (batch.stok_sistem tiap batch + daftar_obat.stok_sistem).
// Hanya menulis yang berbeda. Gagal → obat ditandai "tertunda" (muncul tombol di Dashboard/Stok).
function sinkronkanStokObat(obatId, lapor) {
  lapor = lapor || function () {};
  lapor("Mengambil data...");
  return Promise.all([
    hitungStokObat(obatId),
    LPLPO.daftar("daftar_obat", { filter: 'id = "' + obatId + '"', perPage: 1 })
  ]).then(function (h) {
    var hit = h[0];
    var obat = (h[1].items && h[1].items[0]) || {};
    var antrian = hit.batchList.map(function (bt) {
      return function () {
        var baru = hit.stokBatch[bt.id];
        if (Math.abs(baru - (Number(bt.stok_sistem) || 0)) < 0.001) return Promise.resolve();
        return LPLPO.ubah("batch", bt.id, { stok_sistem: baru });
      };
    });
    lapor("Memperbarui " + hit.batchList.length + " batch...");
    return antrianSeri(antrian).then(function () {
      lapor("Memperbarui stok obat...");
      if (Math.abs(hit.total - (Number(obat.stok_sistem) || 0)) < 0.001) return null;
      return LPLPO.ubah("daftar_obat", obatId, { stok_sistem: hit.total });
    });
  }).then(function () {
    bersihTertunda(obatId);
    lapor("Selesai.");
  }, function (err) {
    tandaiTertunda(obatId);
    throw err;
  });
}

// Sinkron banyak obat (unik), 4 sekaligus. Tidak pernah reject: hasil { gagal: [obatId...] }.
function sinkronkanBanyak(ids, progres) {
  var unik = ids.filter(function (id, i) { return id && ids.indexOf(id) === i; });
  var gagal = [], selesai = 0, idx = 0;
  return new Promise(function (resolve) {
    if (!unik.length) { resolve({ gagal: gagal }); return; }
    function jalan() {
      if (idx >= unik.length) return;
      var id = unik[idx++];
      sinkronkanStokObat(id).then(null, function () { gagal.push(id); }).then(function () {
        selesai++;
        if (progres) progres(selesai, unik.length);
        if (selesai === unik.length) resolve({ gagal: gagal });
        else jalan();
      });
    }
    for (var i = 0; i < Math.min(4, unik.length); i++) jalan();
  });
}

// Dipakai setelah edit/hapus/pindah mutasi di layar: sinkron satu obat; kalau gagal beri tahu
// (mutasi sudah tersimpan, jadi pesannya bukan "gagal menyimpan").
function sinkronAtauPeringatan(obatId) {
  if (!obatId) return Promise.resolve();
  return sinkronkanStokObat(obatId).then(null, function () {
    window.alert("Perubahan tersimpan, tetapi stok obat ini belum berhasil diperbarui. Tekan \"Sinkronkan\" di tombol peringatan pada Dashboard atau menu Stok.");
  });
}

// Kotak peringatan: ada obat yang stoknya belum tersinkron (dari simpan yang gagal di perangkat ini).
function kotakStokTertunda() {
  var daftar = bacaTertunda();
  if (!daftar.length) return null;
  var kotak = el("div", { class: "panel", style: "border-left:4px solid #d9822b" });
  var teks = el("p", { style: "margin:0 0 8px" }, daftar.length + " obat stoknya belum diperbarui setelah simpan yang gagal.");
  var tombol = el("button", { type: "button", class: "btn btn-hijau" }, "⟳ Sinkronkan " + daftar.length + " obat");
  tombol.addEventListener("click", function () {
    tombol.disabled = true;
    sinkronkanBanyak(bacaTertunda(), function (n, t) { tombol.textContent = "Menyinkronkan " + n + "/" + t + "..."; }).then(function (r) {
      if (!r.gagal.length) { kotak.parentNode && kotak.parentNode.removeChild(kotak); return; }
      teks.textContent = r.gagal.length + " obat masih gagal. Periksa koneksi lalu coba lagi.";
      tombol.disabled = false; tombol.textContent = "⟳ Coba lagi";
    });
  });
  kotak.appendChild(teks); kotak.appendChild(tombol);
  return kotak;
}

// ---------- Batch: konstanta & helper bersama ----------
// Nilai opsi dropdown untuk "Tanpa batch" (mutasi disimpan dengan batch kosong)
var OPSI_TANPA_BATCH = "__tanpa__";

// Stok "tanpa batch" satu obat = Σ masuk − Σ keluar dari mutasi yang tidak punya relasi batch.
// sampaiTgl opsional ("YYYY-MM-DD HH:MM:SS"); kosong = semua mutasi (live).
function hitungStokTanpaBatch(obatId, sampaiTgl) {
  var f = 'obat = "' + obatId + '" && batch = ""';
  if (sampaiTgl) f += ' && tanggal <= "' + sampaiTgl + '"';
  return daftarSemua("mutasi", { perPage: 500, filter: f, sort: "tanggal,id" }).then(function (d) {
    // Rumus bersama: tanpa batch = saldo mutasi yang tidak punya relasi batch
    return hitungStokDari([], d.items).tanpaBatch[obatId] || 0;
  });
}

// Periksa stok SEMUA obat (hanya baca): bandingkan stok_sistem tersimpan dengan hitungan dari mutasi.
// Hasil: { batchBeda:[{bt, baru}], obatBeda:[{ob, baru}], negatif:[{ob, baru}] }
function periksaStokSemua(tulis) {
  tulis("Mengambil semua batch, mutasi, dan obat...");
  return Promise.all([
    fetchSemua("batch", { sort: "id" }),
    fetchSemua("mutasi", { sort: "tanggal" }),
    fetchSemua("daftar_obat", { sort: "id" })
  ]).then(function (h) {
    tulis("Diterima: " + h[0].length + " batch, " + h[1].length + " mutasi, " + h[2].length + " obat. Menghitung...");
    var hit = hitungStokDari(h[0], h[1]);
    var batchBeda = [], obatBeda = [], negatif = [];
    h[0].forEach(function (bt) {
      var baru = hit.stokBatch[bt.id];
      if (Math.abs(baru - (Number(bt.stok_sistem) || 0)) >= 0.001) batchBeda.push({ bt: bt, baru: baru });
    });
    h[2].forEach(function (ob) {
      var baru = hit.stokObat[ob.id] || 0;
      if (Math.abs(baru - (Number(ob.stok_sistem) || 0)) >= 0.001) obatBeda.push({ ob: ob, baru: baru });
      if (baru < 0) negatif.push({ ob: ob, baru: baru });
    });
    return { batchBeda: batchBeda, obatBeda: obatBeda, negatif: negatif };
  });
}

// Tulis hasil periksa (hanya yang berbeda).
function perbaikiStokSemua(hasil, tulis) {
  var n = 0, total = hasil.batchBeda.length + hasil.obatBeda.length;
  var antrian = [];
  hasil.batchBeda.forEach(function (x) {
    antrian.push(function () { n++; tulis("Memperbaiki " + n + "/" + total + "..."); return LPLPO.ubah("batch", x.bt.id, { stok_sistem: x.baru }); });
  });
  hasil.obatBeda.forEach(function (x) {
    antrian.push(function () { n++; tulis("Memperbaiki " + n + "/" + total + "..."); return LPLPO.ubah("daftar_obat", x.ob.id, { stok_sistem: x.baru }); });
  });
  return antrianSeri(antrian);
}

// Sinkronkan semua: periksa, lalu perbaiki yang berbeda (rumus sama dengan hitungStokDari).
// TIDAK mempengaruhi stockopname_item.stok_cutoff
function jalankanRecalcGlobal(statusEl, selesai) {
  function tulis(t) { statusEl.textContent = t; }
  periksaStokSemua(tulis).then(function (hasil) {
    if (!hasil.batchBeda.length && !hasil.obatBeda.length) return null;
    return perbaikiStokSemua(hasil, tulis);
  }).then(function () {
    simpanTertunda([]);
    tulis("Selesai. Stok live semua batch dan obat sudah sesuai mutasi.");
    selesai();
  }, function (err) {
    tulis("Error: " + (err.pesan || err.message || JSON.stringify(err)));
    selesai();
  });
}

// Tombol + hasil "Periksa stok" (hanya baca, ada tombol perbaiki)
function panelPeriksaStok() {
  var kotak = el("div", { class: "so-recalc-semua-wrap", style: "flex-wrap:wrap" });
  var tombol = el("button", { type: "button", class: "btn btn-garis" }, "🔍 Periksa stok");
  var status = el("span", { class: "so-recalc-prog" }, "");
  var hasilEl = el("div", { style: "margin:8px 0 12px; width:100%" });
  kotak.appendChild(tombol); kotak.appendChild(status);
  var luar = el("div", {}, [kotak, hasilEl]);
  tombol.addEventListener("click", function () {
    tombol.disabled = true; hasilEl.textContent = "";
    periksaStokSemua(function (t) { status.textContent = t; }).then(function (h) {
      tombol.disabled = false;
      var tdkCocok = h.batchBeda.length + h.obatBeda.length;
      status.textContent = tdkCocok ? "Ada yang tidak cocok." : "Semua cocok dengan mutasi.";
      if (tdkCocok) {
        hasilEl.appendChild(el("p", { style: "margin:0 0 6px" }, h.batchBeda.length + " batch dan " + h.obatBeda.length + " obat tidak cocok dengan hitungan dari mutasi."));
        var ul = el("ul", { style: "margin:0 0 8px 18px; font-size:13px" });
        h.obatBeda.slice(0, 30).forEach(function (x) {
          ul.appendChild(el("li", {}, (x.ob.kode || "") + " " + (x.ob.nama_utama || "") + ": tersimpan " + (Number(x.ob.stok_sistem) || 0) + ", seharusnya " + x.baru));
        });
        if (h.obatBeda.length > 30) ul.appendChild(el("li", {}, "... dan " + (h.obatBeda.length - 30) + " obat lain"));
        if (!h.obatBeda.length) ul.appendChild(el("li", {}, "Hanya stok batch yang berbeda (stok obat sudah benar)."));
        hasilEl.appendChild(ul);
        var tb = el("button", { type: "button", class: "btn btn-hijau" }, "Perbaiki yang tidak cocok");
        tb.addEventListener("click", function () {
          tb.disabled = true;
          perbaikiStokSemua(h, function (t) { status.textContent = t; }).then(function () {
            simpanTertunda([]);
            status.textContent = "Selesai diperbaiki."; hasilEl.textContent = "";
          }, function (err) {
            status.textContent = "Gagal: " + ((err && (err.pesan || err.message)) || "kesalahan");
            tb.disabled = false;
          });
        });
        hasilEl.appendChild(tb);
      }
      if (h.negatif.length) {
        hasilEl.appendChild(el("p", { class: "pudar", style: "margin:8px 0 0; font-size:13px" },
          h.negatif.length + " obat bersaldo negatif: " + h.negatif.slice(0, 8).map(function (x) { return (x.ob.kode || "") + " (" + x.baru + ")"; }).join(", ") + (h.negatif.length > 8 ? ", ..." : "") + "."));
      }
    }, function (err) {
      tombol.disabled = false;
      status.textContent = "Error: " + ((err && (err.pesan || err.message)) || "kesalahan");
    });
  });
  return luar;
}
