// Perhitungan LPLPO bulanan (fungsi murni, tanpa DOM, supaya bisa diuji terpisah).
// Semua angka bisnis (jendela rata-rata, batas kecukupan, target) dibaca dari koleksi `pengaturan`,
// bukan ditulis di kode. Angka di bawah hanya cadangan bila pengaturan kosong/rusak.

var LPLPO_PENGATURAN = [
  // [kunci, bawaan, batas atas, catatan]
  ["lplpo_rerata_bulan", 12, 36, "Rerata/Bulan otomatis = rata-rata pengeluaran sekian bulan penuh sebelum bulan laporan."],
  ["lplpo_rerata_pendek_bulan", 3, 12, "Rata-rata jangka pendek (dipakai hitungan permintaan) = sekian bulan penuh sebelum bulan laporan."],
  ["lplpo_batas_kecukupan_bulan", 4, 24, "Tingkat kecukupan di bawah angka ini (bulan) dianggap perlu meminta."],
  ["lplpo_target_bulan", 6, 36, "Permintaan diisi sampai stok setara sekian bulan pemakaian."]
];

// Teks (bukan angka): nama puskesmas dan jumlah pustu/bidan untuk kepala laporan.
var LPLPO_PENGATURAN_TEKS = ["lplpo_nama_puskesmas", "lplpo_jumlah_pustu", "lplpo_jumlah_bidan_desa"];

// items: baris koleksi pengaturan [{kunci, nilai}]. Nilai tidak sah (bukan angka > 0) → bawaan; di atas batas → dipotong.
function lplpoBacaPengaturan(items) {
  var peta = {};
  (items || []).forEach(function (r) { if (r && r.kunci) peta[r.kunci] = r.nilai; });
  function angka(kunci, bawaan, atas) {
    var n = Number(String(peta[kunci] === undefined ? "" : peta[kunci]).replace(",", "."));
    if (!isFinite(n) || n <= 0) return bawaan;
    return Math.min(n, atas);
  }
  function teks(kunci) { return peta[kunci] === undefined || peta[kunci] === null ? "" : String(peta[kunci]).trim(); }
  return {
    rerataBulan: Math.floor(angka(LPLPO_PENGATURAN[0][0], LPLPO_PENGATURAN[0][1], LPLPO_PENGATURAN[0][2])),
    rerataPendekBulan: Math.floor(angka(LPLPO_PENGATURAN[1][0], LPLPO_PENGATURAN[1][1], LPLPO_PENGATURAN[1][2])),
    batasKecukupan: angka(LPLPO_PENGATURAN[2][0], LPLPO_PENGATURAN[2][1], LPLPO_PENGATURAN[2][2]),
    targetBulan: angka(LPLPO_PENGATURAN[3][0], LPLPO_PENGATURAN[3][1], LPLPO_PENGATURAN[3][2]),
    namaPuskesmas: teks("lplpo_nama_puskesmas"),
    jumlahPustu: teks("lplpo_jumlah_pustu"),
    jumlahBidanDesa: teks("lplpo_jumlah_bidan_desa")
  };
}

function lplpoDua(n) { return (n < 10 ? "0" : "") + n; }

// "2026-11" + delta bulan → "2026-08" dst.
function lplpoBulanKe(bulan, delta) {
  var y = Number(bulan.slice(0, 4)), m = Number(bulan.slice(5, 7));
  var idx = y * 12 + (m - 1) + delta;
  return Math.floor(idx / 12) + "-" + lplpoDua((idx % 12 + 12) % 12 + 1);
}

function lplpoAkhirBulan(bulan) {
  var y = Number(bulan.slice(0, 4)), m = Number(bulan.slice(5, 7));
  return bulan + "-" + lplpoDua(new Date(y, m, 0).getDate());
}

function lplpoRomawi(n) {
  var p = [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]], s = "";
  p.forEach(function (x) { while (n >= x[0]) { s += x[1]; n -= x[0]; } });
  return s;
}

// Bulatkan ke atas ke kelipatan kemasan (kemasan <= 0 → bulatkan ke bilangan bulat).
function lplpoBulatAtas(n, kemasan) {
  if (!(n > 0)) return 0;
  var k = Number(kemasan) > 0 ? Number(kemasan) : 1;
  return Math.ceil(n / k - 1e-9) * k;
}

// a = {
//   bulan: "2026-11",                    bulan pemakaian yang dilaporkan
//   obat, kategori, unit, batch, mutasi  isi koleksi (mutasi sampai akhir bulan sudah cukup)
//   pengaturan: hasil lplpoBacaPengaturan
//   tersimpan:   { obatId: permintaan }  permintaan yang sudah disimpan untuk bulan ini (menimpa saran)
//   permintaanLalu: { obatId: permintaan }  permintaan yang disimpan bulan sebelumnya
// }
// Aturan (sama dengan sheet Excel, tapi memakai bulan yang benar):
//   Stok Awal     = Σ stok_awal batch + Σ(masuk − keluar) sebelum tanggal 1 bulan itu
//   Penerimaan    = Σ masuk dalam bulan
//   Pengeluaran   = Σ keluar dalam bulan ke unit yang BUKAN non_reguler
//   Ket           = Σ keluar dalam bulan ke unit non_reguler (EXP, Relokasi, dst)
//   Sisa Stok     = Stok Awal + Penerimaan − Pengeluaran − Ket
//   Rerata/Bulan  = rerata_manual obat (bila > 0), selain itu rata-rata Pengeluaran N bulan penuh sebelum bulan laporan
//   Kecukupan     = Sisa / Rerata (bulan); Rerata 0 → 0 (seperti IFERROR di Excel)
//   max           = yang lebih besar antara rata-rata pendek dan Rerata/Bulan
//   Keperluan     = bila Sisa < batas × max maka target × max − Sisa, selain itu 0
//   Saran         = Keperluan dibulatkan ke atas ke satuan_kemasan
//   Permintaan    = bila Kecukupan < batas: yang lebih besar antara permintaan bulan lalu dan Saran, selain itu 0
function hitungLplpo(a) {
  var p = a.pengaturan;
  var mulai = a.bulan + "-01", akhir = lplpoAkhirBulan(a.bulan);
  var unitMap = {};
  (a.unit || []).forEach(function (u) { unitMap[u.id] = u; });

  var awalBatch = {};
  (a.batch || []).forEach(function (bt) {
    if (bt.obat) awalBatch[bt.obat] = (awalBatch[bt.obat] || 0) + (Number(bt.stok_awal) || 0);
  });

  var S = {};
  function dapat(id) {
    return S[id] || (S[id] = { mutAwal: 0, mutTahun: 0, masuk: 0, keluar: 0, ket: 0, perUnit: {}, bulanan: {} });
  }
  (a.mutasi || []).forEach(function (m) {
    var tgl = (m.tanggal || "").slice(0, 10);
    if (!tgl || !m.obat || tgl > akhir) return;
    var j = Number(m.jumlah) || 0;
    var masuk = m.jenis === "masuk";
    var s = dapat(m.obat);
    if (tgl >= a.bulan.slice(0, 4) + "-01-01") s.mutTahun++;
    var u = unitMap[m.unit] || {};
    var nonReguler = u.kategori_unit === "non_reguler";
    if (tgl < mulai) {
      s.mutAwal += masuk ? j : -j;
      if (!masuk && !nonReguler) {
        var bk = tgl.slice(0, 7);
        s.bulanan[bk] = (s.bulanan[bk] || 0) + j;
      }
      return;
    }
    if (masuk) { s.masuk += j; return; }
    if (nonReguler) s.ket += j; else s.keluar += j;
    s.perUnit[m.unit] = (s.perUnit[m.unit] || 0) + j;
  });

  function rataRata(s, banyak) {
    var t = 0;
    for (var i = 1; i <= banyak; i++) t += s.bulanan[lplpoBulanKe(a.bulan, -i)] || 0;
    return banyak > 0 ? t / banyak : 0;
  }

  var tersimpan = a.tersimpan || {}, lalu = a.permintaanLalu || {};
  var katMap = {};
  (a.kategori || []).forEach(function (k) { katMap[k.id] = k; });

  var baris = [];
  var adaUrutanObat = (a.obat || []).some(function (o) { return Number(o.urutan_lplpo) > 0; });
  (a.obat || []).forEach(function (o) {
    var s = dapat(o.id);
    var stokAwal = (awalBatch[o.id] || 0) + s.mutAwal;
    var ada = stokAwal !== 0 || s.masuk !== 0 || s.keluar !== 0 || s.ket !== 0 || tersimpan[o.id] !== undefined;
    if (!o.aktif && !ada) return;
    // Obat yang tidak ada di urutan sheet (urutan_lplpo kosong) hanya ditampilkan bila ada stok
    // atau ada mutasi pada tahun laporan; selain itu tidak perlu muncul di LPLPO.
    if (adaUrutanObat && !(Number(o.urutan_lplpo) > 0) && !(stokAwal !== 0 || s.mutTahun > 0 || tersimpan[o.id] !== undefined)) return;
    var sisa = stokAwal + s.masuk - s.keluar - s.ket;
    var manual = Number(o.rerata_manual) || 0;
    var rerataOto = rataRata(s, p.rerataBulan);
    var rerata = manual > 0 ? manual : rerataOto;
    var pendek = rataRata(s, p.rerataPendekBulan);
    var kecukupan = rerata > 0 ? sisa / rerata : 0;
    var maks = Math.max(pendek, rerata);
    var perlu = sisa < p.batasKecukupan * maks ? p.targetBulan * maks - sisa : 0;
    if (perlu < 0) perlu = 0;
    var saran = lplpoBulatAtas(perlu, o.satuan_kemasan);
    var otomatis = kecukupan < p.batasKecukupan ? Math.max(Number(lalu[o.id]) || 0, saran) : 0;
    var adaSimpan = tersimpan[o.id] !== undefined;
    baris.push({
      obat: o, kategoriId: o.kategori,
      stokAwal: stokAwal, penerimaan: s.masuk, pengeluaran: s.keluar, ket: s.ket, sisa: sisa,
      rerata: rerata, rerataOtomatis: rerataOto, rerataManual: manual, rerataPendek: pendek,
      kecukupan: kecukupan, keperluan: perlu, saran: saran,
      permintaanOtomatis: otomatis,
      permintaan: adaSimpan ? Number(tersimpan[o.id]) || 0 : otomatis,
      tersimpan: adaSimpan,
      perUnit: s.perUnit
    });
  });

  // Urutan: obat yang punya urutan_lplpo (diisi dari sheet Excel) ditaruh sesuai urutan itu, dikelompokkan per bagian_lplpo.
  // Obat tanpa urutan_lplpo ditaruh di akhir menurut kategori (urutan, posisi, kode) dalam bagian "Belum diurutkan".
  // Bila belum ada obat yang punya urutan_lplpo sama sekali, semua dikelompokkan per kategori seperti biasa.
  var adaUrutan = baris.some(function (b) { return Number(b.obat.urutan_lplpo) > 0; });
  function kunciUrut(b) {
    var k = katMap[b.kategoriId] || {};
    var u = Number(b.obat.urutan_lplpo) || 0;
    return [adaUrutan && u > 0 ? "0" : "1", ("0000000" + u).slice(-7),
      k.urutan || "99", ("0000000" + (Number(b.obat.posisi) || 0)).slice(-7), b.obat.kode || ""];
  }
  baris.sort(function (x, y) {
    var a1 = kunciUrut(x), b1 = kunciUrut(y);
    for (var i = 0; i < a1.length; i++) if (a1[i] !== b1[i]) return a1[i] < b1[i] ? -1 : 1;
    return 0;
  });

  var bagian = [], peta = {}, terakhir = null;
  baris.forEach(function (b) {
    var u = Number(b.obat.urutan_lplpo) || 0;
    var kat = katMap[b.kategoriId] || { nama: "Tanpa kategori" };
    var urut = adaUrutan && u > 0;
    var nama = urut ? (b.obat.bagian_lplpo || kat.nama || "") : (adaUrutan ? "Belum diurutkan: " + (kat.nama || "") : (kat.nama || ""));
    // bagian berurutan mengikuti sheet: obat yang bersebelahan dengan nama bagian sama masuk satu bagian
    var kunci = (urut ? "u:" : "k:") + nama;
    var g = urut ? (terakhir && terakhir.kunci === kunci ? terakhir : null) : peta[kunci];
    if (!g) {
      g = { kunci: kunci, kategori: { nama: nama }, baris: [], urut: urut || !adaUrutan };
      bagian.push(g);
      if (!urut) peta[kunci] = g;
    }
    if (urut) terakhir = g;
    g.baris.push(b);
  });
  var nomorBagian = 0;
  bagian.forEach(function (g) { g.romawi = g.urut ? lplpoRomawi(++nomorBagian) : ""; });

  return {
    bulan: a.bulan, bulanMinta: lplpoBulanKe(a.bulan, 1), mulai: mulai, akhir: akhir,
    baris: baris, bagian: bagian
  };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { hitungLplpo: hitungLplpo, lplpoBacaPengaturan: lplpoBacaPengaturan, lplpoBulanKe: lplpoBulanKe, lplpoAkhirBulan: lplpoAkhirBulan, lplpoBulatAtas: lplpoBulatAtas, LPLPO_PENGATURAN: LPLPO_PENGATURAN };
}
