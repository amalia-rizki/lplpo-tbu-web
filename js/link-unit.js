// Tautan unit: daftar tautan permintaan per unit (token), QR, nomor WhatsApp pengelola, unduh CSV.
// Juga pembantu pesan WhatsApp yang dipakai halaman Permintaan (kabar permintaan selesai/ditolak).
// Tidak memakai API WhatsApp: tombol hanya membuka https://wa.me/<nomor>?text=... lalu kamu menekan kirim sendiri.
// Teks pesan dan alamat halaman unit diatur di Pengaturan → Aturan (koleksi pengaturan).

var WA_BAWAAN = {
  teksLink: "Halo, ini tautan permintaan obat ke Apotek Puskesmas Tambang Ulang untuk {unit}. Tautan ini khusus untuk unit Anda, mohon tidak dibagikan ke pihak lain. Buka: {link}",
  teksSelesai: "Permintaan {kode} dari {unit} sudah diproses: {jumlah} item diberikan. Rincian: {link}",
  teksTolak: "Permintaan {kode} dari {unit} tidak dapat dipenuhi. Rincian dan alasan: {link}"
};

// Alamat halaman unit bila tidak diatur: folder yang sama dengan app.html
function waUrlBawaan() {
  return location.origin + location.pathname.replace(/[^\/]*$/, "") + "permintaan.html";
}

// Membaca pengaturan alamat dan teks pesan. Selalu berhasil (memakai nilai bawaan bila gagal).
function waMuatPengaturan() {
  return fetchSemua("pengaturan", { sort: "kunci" }).then(function (rows) { return rows; }, function () { return []; }).then(function (rows) {
    var p = {};
    rows.forEach(function (r) { p[r.kunci] = String(r.nilai === undefined || r.nilai === null ? "" : r.nilai).trim(); });
    return {
      url: p.url_halaman_unit || waUrlBawaan(),
      urlAtur: !!p.url_halaman_unit,
      teksLink: p.wa_teks_link || WA_BAWAAN.teksLink,
      teksSelesai: p.wa_teks_selesai || WA_BAWAAN.teksSelesai,
      teksTolak: p.wa_teks_tolak || WA_BAWAAN.teksTolak
    };
  });
}

function waIsiTeks(templat, isian) {
  return String(templat).replace(/\{(\w+)\}/g, function (m, k) { return isian[k] !== undefined ? String(isian[k]) : m; });
}

// "0812-3456 789" / "+62 812..." / "812..." -> "628123456789". Kosong -> "". Tidak masuk akal -> null.
function waRapikanNomor(teks) {
  var t = String(teks || "").replace(/[\s\-().]/g, "");
  if (!t) return "";
  if (!/^\+?\d+$/.test(t)) return null;
  t = t.replace(/^\+/, "");
  if (t.indexOf("00") === 0) t = t.slice(2);
  if (t.indexOf("0") === 0) t = "62" + t.slice(1);
  else if (t.indexOf("8") === 0) t = "62" + t;
  return t.length >= 9 && t.length <= 15 ? t : null;
}

function linkUnit(dasar, unit, kode) {
  if (!unit || !unit.token_akses) return "";
  return dasar + "?t=" + encodeURIComponent(unit.token_akses) + (kode ? "&kode=" + encodeURIComponent(kode) : "");
}

function waTautan(nomor, teks) {
  return "https://wa.me/" + (nomor || "") + "?text=" + encodeURIComponent(teks);
}

function waBuka(nomor, teks) {
  window.open(waTautan(nomor, teks), "_blank", "noopener");
}

// Kabar untuk satu kode permintaan (g dari kelompokkanKiriman). Mengembalikan teks pesan.
function waTeksKabar(g, ps, unit) {
  var semuaTolak = g.baris.every(function (p) { return p.status === "ditolak"; });
  var diberi = g.baris.filter(function (p) { return p.status === "selesai" && Number(p.jumlah_beri) > 0; }).length;
  var isian = { unit: g.unitNama, kode: g.kode, jumlah: diberi, link: linkUnit(ps.url, unit, g.kode) };
  return waIsiTeks(semuaTolak ? ps.teksTolak : ps.teksSelesai, isian);
}

function salinKeClipboard(teks, sukses) {
  function cadangan() {
    var t = document.createElement("textarea");
    t.value = teks; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
    document.body.appendChild(t); t.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) {}
    t.remove();
    sukses(ok);
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(teks).then(function () { sukses(true); }, cadangan);
  } else cadangan();
}

function tokenAcakUnit() {
  var b = new Uint8Array(16);
  (window.crypto || window.msCrypto).getRandomValues(b);
  var s = "";
  for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function namaBerkasAman(teks) {
  return String(teks || "unit").replace(/[^A-Za-z0-9 ._\-]/g, "").replace(/\s+/g, " ").trim() || "unit";
}

// ---------- QR ----------
function gambarQr(tautan, namaUnit) {
  var qr = qrcode(0, "M");
  qr.addData(tautan);
  qr.make();
  var n = qr.getModuleCount(), skala = 8, tepi = 4;
  var sisi = (n + tepi * 2) * skala;
  var lebar = Math.max(sisi, 320), tinggiCap = 64;
  var kanvas = document.createElement("canvas");
  kanvas.width = lebar; kanvas.height = sisi + tinggiCap;
  var c = kanvas.getContext("2d");
  c.fillStyle = "#ffffff"; c.fillRect(0, 0, kanvas.width, kanvas.height);
  c.fillStyle = "#000000";
  var geser = Math.floor((lebar - sisi) / 2);
  for (var r = 0; r < n; r++) {
    for (var k = 0; k < n; k++) {
      if (qr.isDark(r, k)) c.fillRect(geser + (k + tepi) * skala, (r + tepi) * skala, skala, skala);
    }
  }
  c.textAlign = "center"; c.fillStyle = "#000000";
  c.font = "bold 22px sans-serif";
  c.fillText(namaUnit, lebar / 2, sisi + 28, lebar - 24);
  c.font = "14px sans-serif"; c.fillStyle = "#444444";
  c.fillText("Permintaan obat - Apotek Puskesmas Tambang Ulang", lebar / 2, sisi + 52, lebar - 24);
  kanvas.style.maxWidth = "100%"; kanvas.style.height = "auto";
  return kanvas;
}

function dialogQr(unit, tautan) {
  var m = buatModal("QR " + unit.nama);
  var isi = el("div", { style: "padding: 0 16px 16px" });
  m.kotak.appendChild(isi);
  var kanvas;
  try { kanvas = gambarQr(tautan, unit.nama); } catch (e) {
    isi.appendChild(el("p", { class: "pesan galat" }, "Tautan terlalu panjang untuk dibuat QR."));
    return;
  }
  isi.appendChild(el("div", { style: "text-align:center" }, kanvas));
  isi.appendChild(el("p", { class: "pudar", style: "font-size:13px" }, "QR berisi tautan lengkap unit ini. Siapa pun yang memotretnya bisa membuka halaman permintaan unit ini."));
  var tUnduh = el("button", { type: "button", class: "btn btn-utama" }, "Unduh PNG");
  tUnduh.addEventListener("click", function () {
    kanvas.toBlob(function (b) { if (b) unduhBlob(b, "QR " + namaBerkasAman(unit.nama) + ".png"); }, "image/png");
  });
  var tTutup = el("button", { type: "button", class: "btn btn-garis" }, "Tutup");
  tTutup.addEventListener("click", m.tutup);
  isi.appendChild(el("div", { class: "bilah-simpan" }, [tTutup, tUnduh]));
}

// ---------- Halaman: Pengaturan → Link unit ----------
function renderLinkUnit(area) {
  var tempat = el("div", {});
  area.appendChild(tempat);
  var data = null;     // { unit: [...], ps: pengaturan WA }
  var cariNama = "";

  function muat() {
    tempat.textContent = "";
    tempat.appendChild(el("p", { class: "status-koneksi" }, "Memuat unit..."));
    Promise.all([fetchSemua("unit", { sort: "nama" }), waMuatPengaturan()]).then(function (h) {
      data = { unit: h[0], ps: h[1] };
      gambar();
    }, function (err) { tanganiGalat(err, muat, tempat); });
  }

  function layak(u) { return u.tipe === "penerima" && u.aktif && u.kategori_unit === "reguler"; }

  function unduhCsv() {
    var baris = [["Unit", "Kode", "No WA", "Tautan", "Tautan WhatsApp"]];
    data.unit.filter(function (u) { return u.token_akses; }).forEach(function (u) {
      var tautan = linkUnit(data.ps.url, u);
      var teks = waIsiTeks(data.ps.teksLink, { unit: u.nama, link: tautan });
      baris.push([u.nama, u.kode || "", u.no_wa || "", tautan, waTautan(u.no_wa || "", teks)]);
    });
    var csv = baris.map(function (b) {
      return b.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(",");
    }).join("\r\n");
    unduhBlob(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }), "link-unit.csv");
  }

  function kartuUnit(u, adaNoWa) {
    var tautan = linkUnit(data.ps.url, u);
    var kartu = el("div", { class: "panel lk-kartu" });
    kartu.appendChild(el("div", { class: "lk-atas" }, [el("strong", {}, u.nama), el("span", { class: "pudar" }, u.kode || "")]));

    var inpLink = el("input", { type: "text", readonly: "", class: "lk-link", value: tautan, "aria-label": "Tautan " + u.nama });
    inpLink.addEventListener("focus", function () { inpLink.select(); });
    kartu.appendChild(inpLink);

    var inpWa = el("input", { type: "tel", inputmode: "tel", class: "lk-wa", placeholder: adaNoWa ? "08xx atau 628xx" : "Field no_wa belum ada", "aria-label": "Nomor WhatsApp " + u.nama, autocomplete: "off", name: "wa-" + u.id });
    inpWa.value = u.no_wa || "";
    inpWa.disabled = !adaNoWa;
    var stat = el("span", { class: "status-koneksi lk-stat", "aria-live": "polite" }, "");
    function simpanNo() {
      var r = waRapikanNomor(inpWa.value);
      if (r === null) { stat.textContent = "Nomor tidak valid."; stat.className = "lk-stat galat"; return; }
      if (r === (u.no_wa || "")) { inpWa.value = r; stat.textContent = ""; return; }
      stat.textContent = "Menyimpan..."; stat.className = "lk-stat";
      LPLPO.ubah("unit", u.id, { no_wa: r }).then(function () {
        u.no_wa = r; inpWa.value = r; stat.textContent = "Tersimpan."; stat.className = "lk-stat";
        setTimeout(function () { if (stat.textContent === "Tersimpan.") stat.textContent = ""; }, 2000);
      }, function (err) {
        if (err && (err.status === 401 || err.status === 403)) return keLogin();
        stat.textContent = "Gagal menyimpan: " + ((err && err.pesan) || "error"); stat.className = "lk-stat galat";
      });
    }
    inpWa.addEventListener("change", simpanNo);
    inpWa.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); inpWa.blur(); } });
    var barisWa = [inpWa];
    if (adaNoWa && navigator.contacts && navigator.contacts.select && window.ContactsManager) {
      var tKontak = el("button", { type: "button", class: "btn btn-garis btn-kecil" }, "Pilih dari kontak");
      tKontak.addEventListener("click", function () {
        function gagalKontak(err) {
          var n = err && err.name;
          stat.textContent = (n === "SecurityError" || n === "NotAllowedError" || n === "NotSupportedError")
            ? "Browser ini memblokir akses kontak. Ketik nomornya manual, atau coba buka di Chrome."
            : "Kontak tidak bisa dibuka (" + (n || "error") + "). Ketik nomornya manual.";
          stat.className = "lk-stat galat";
        }
        stat.textContent = ""; stat.className = "lk-stat";
        function hasil(h) {
          if (!h || !h.length) return; /* dibatalkan */
          if (h[0].tel && h[0].tel[0]) { inpWa.value = h[0].tel[0]; simpanNo(); }
          else { stat.textContent = "Kontak itu tidak punya nomor telepon."; stat.className = "lk-stat galat"; }
        }
        function gagalKedua(err) {
          if (err && err.name === "TypeError") {
            stat.textContent = "Browser ini belum bisa membuka daftar kontak (Brave sering begini). Ketik nomornya manual, atau buka di Chrome.";
            stat.className = "lk-stat galat";
          } else gagalKontak(err);
        }
        try {
          navigator.contacts.select(["tel"], { multiple: false }).then(hasil, function (err) {
            if (err && err.name === "TypeError") {
              /* sebagian browser menolak opsi; coba tanpa opsi */
              try { navigator.contacts.select(["tel"]).then(hasil, gagalKedua); } catch (e2) { gagalKedua(e2); }
            } else gagalKontak(err);
          });
        } catch (e) { gagalKontak(e); }
      });
      barisWa.push(tKontak);
    }
    kartu.appendChild(el("div", { class: "field lk-baris-wa" }, [el("label", {}, "No. WhatsApp pengelola"), el("div", { class: "lk-isian" }, barisWa), stat]));

    var tSalin = el("button", { type: "button", class: "btn btn-garis btn-kecil" }, "Salin tautan");
    tSalin.addEventListener("click", function () {
      salinKeClipboard(linkUnit(data.ps.url, u), function (ok) {
        tSalin.textContent = ok ? "Tersalin" : "Gagal menyalin";
        setTimeout(function () { tSalin.textContent = "Salin tautan"; }, 1800);
      });
    });
    var tWa = el("button", { type: "button", class: "btn btn-utama btn-kecil" }, "Kirim WA");
    tWa.addEventListener("click", function () {
      var nomor = waRapikanNomor(inpWa.value);
      if (nomor === null) { stat.textContent = "Nomor tidak valid."; stat.className = "lk-stat galat"; return; }
      waBuka(nomor, waIsiTeks(data.ps.teksLink, { unit: u.nama, link: linkUnit(data.ps.url, u) }));
    });
    var tQr = el("button", { type: "button", class: "btn btn-garis btn-kecil" }, "QR");
    tQr.addEventListener("click", function () { dialogQr(u, linkUnit(data.ps.url, u)); });
    var tUlang = el("button", { type: "button", class: "btn btn-bahaya btn-kecil" }, "Buat ulang token");
    tUlang.addEventListener("click", function () {
      if (!window.confirm("Buat token baru untuk " + u.nama + "?\n\nTautan lama berhenti berlaku, termasuk QR yang sudah dicetak dan pesan WhatsApp yang sudah terkirim.")) return;
      tUlang.disabled = true;
      LPLPO.ubah("unit", u.id, { token_akses: tokenAcakUnit() }).then(function (rec) {
        u.token_akses = rec.token_akses;
        gambar();
      }, function (err) {
        tUlang.disabled = false;
        if (err && (err.status === 401 || err.status === 403)) return keLogin();
        window.alert("Gagal membuat token: " + ((err && err.pesan) || "error"));
      });
    });
    kartu.appendChild(el("div", { class: "lk-aksi" }, [tWa, tSalin, tQr, tUlang]));

    // Stok sub-unit (stockopname unit): hanya bila field so_wajib sudah ada di koleksi unit
    if ("so_wajib" in u) {
      var urlStok = data.ps.url.replace(/[^\/]*$/, "") + "stok.html";
      var cek = el("input", { type: "checkbox", id: "so-" + u.id });
      cek.checked = !!u.so_wajib;
      var statSo = el("span", { class: "lk-stat", "aria-live": "polite" });
      var inpSo = el("input", { type: "text", readonly: "", class: "lk-link", value: linkUnit(urlStok, u), "aria-label": "Tautan stok " + u.nama });
      inpSo.addEventListener("focus", function () { inpSo.select(); });
      var tSalinSo = el("button", { type: "button", class: "btn btn-garis btn-kecil" }, "Salin tautan stok");
      tSalinSo.addEventListener("click", function () {
        salinKeClipboard(linkUnit(urlStok, u), function (ok) {
          tSalinSo.textContent = ok ? "Tersalin" : "Gagal menyalin";
          setTimeout(function () { tSalinSo.textContent = "Salin tautan stok"; }, 1800);
        });
      });
      var tBukaSo = el("a", { class: "btn btn-garis btn-kecil", href: linkUnit(urlStok, u), target: "_blank", rel: "noopener" }, "Buka");
      var barisSo = el("div", { class: "lk-aksi" }, [tSalinSo, tBukaSo]);
      var wadahSo = el("div", {}, [inpSo, barisSo]);
      wadahSo.hidden = !u.so_wajib;
      cek.addEventListener("change", function () {
        cek.disabled = true; statSo.textContent = "Menyimpan..."; statSo.className = "lk-stat";
        LPLPO.ubah("unit", u.id, { so_wajib: cek.checked }).then(function (rec) {
          u.so_wajib = !!rec.so_wajib; cek.checked = u.so_wajib; cek.disabled = false;
          wadahSo.hidden = !u.so_wajib;
          statSo.textContent = u.so_wajib ? "Aktif: unit ini diminta mengisi stok." : "Dinonaktifkan.";
          setTimeout(function () { statSo.textContent = ""; }, 2500);
        }, function (err) {
          cek.checked = !cek.checked; cek.disabled = false;
          if (err && (err.status === 401 || err.status === 403)) return keLogin();
          statSo.textContent = "Gagal menyimpan: " + ((err && err.pesan) || "error"); statSo.className = "lk-stat galat";
        });
      });
      kartu.appendChild(el("div", { class: "field" }, [
        el("label", { "for": "so-" + u.id, style: "display:flex;gap:8px;align-items:center" }, [cek, "Wajib isi stok sub-unit"]), statSo, wadahSo
      ]));
    }
    return kartu;
  }

  function gambar() {
    tempat.textContent = "";
    var adaNoWa = !data.unit.length || ("no_wa" in data.unit[0]);
    tempat.appendChild(el("p", { class: "pudar", style: "margin-top:0" },
      "Satu tautan per unit. Kirim hanya ke pengelola unit yang bersangkutan: siapa pun yang memegang tautan atau QR ini bisa mengirim permintaan atas nama unit itu."));
    var dasarLokal = /^(localhost|127\.|192\.168\.)/.test(location.hostname);
    tempat.appendChild(el("p", { class: "pudar lk-dasar" + (dasarLokal && !data.ps.urlAtur ? " galat" : "") },
      "Alamat halaman unit: " + data.ps.url + (data.ps.urlAtur ? "" : " (otomatis dari alamat aplikasi ini)") +
      (dasarLokal && !data.ps.urlAtur ? ". Kamu membuka aplikasi dari komputer sendiri, jadi tautan di bawah tidak bisa dibuka unit. Buka aplikasi lewat alamat resminya, atau isi alamat di Pengaturan → Aturan." : "")));
    if (!adaNoWa) {
      tempat.appendChild(el("p", { class: "pesan galat" }, "Field no_wa (text) belum ada di koleksi unit di PocketBase. Tambahkan dulu agar nomor bisa disimpan."));
    }

    var inpCari = el("input", { type: "search", placeholder: "Cari unit...", "aria-label": "Cari unit", autocomplete: "off", name: "cari-unit" });
    inpCari.value = cariNama;
    var tCsv = el("button", { type: "button", class: "btn btn-garis" }, "Unduh CSV");
    tCsv.addEventListener("click", unduhCsv);
    tempat.appendChild(el("div", { class: "lk-alat" }, [inpCari, tCsv]));
    var daftar = el("div", {});
    tempat.appendChild(daftar);

    function isiDaftar() {
      daftar.textContent = "";
      var q = cariNama.toLowerCase().trim();
      var cocok = function (u) { return !q || String(u.nama).toLowerCase().indexOf(q) >= 0 || String(u.kode || "").toLowerCase().indexOf(q) >= 0; };
      var punya = data.unit.filter(function (u) { return u.token_akses && cocok(u); });
      punya.forEach(function (u) { daftar.appendChild(kartuUnit(u, adaNoWa)); });
      if (!punya.length) daftar.appendChild(el("p", { class: "status-koneksi" }, "Tidak ada unit dengan tautan" + (q ? " yang cocok." : ".")));
      var tanpa = data.unit.filter(function (u) { return !u.token_akses && layak(u) && cocok(u); });
      if (tanpa.length) {
        daftar.appendChild(el("h3", { style: "margin:20px 0 8px" }, "Belum punya tautan (" + tanpa.length + ")"));
        tanpa.forEach(function (u) {
          var t = el("button", { type: "button", class: "btn btn-utama btn-kecil" }, "Buat tautan");
          t.addEventListener("click", function () {
            t.disabled = true;
            LPLPO.ubah("unit", u.id, { token_akses: tokenAcakUnit() }).then(function (rec) {
              u.token_akses = rec.token_akses; gambar();
            }, function (err) {
              t.disabled = false;
              if (err && (err.status === 401 || err.status === 403)) return keLogin();
              window.alert("Gagal membuat token: " + ((err && err.pesan) || "error"));
            });
          });
          daftar.appendChild(el("div", { class: "panel lk-kartu lk-tanpa" }, [el("strong", {}, u.nama), t]));
        });
      }
    }
    inpCari.addEventListener("input", function () { cariNama = inpCari.value; isiDaftar(); });
    isiDaftar();
  }
  muat();
}
