// Penulis file .xlsx kecil tanpa library (zip tanpa kompresi + XML minimal).
// Dipakai untuk unduh laporan berformat (judul, header berwarna, garis tabel, lebar kolom, freeze).
//
// buatXlsx(lembar) → Blob. lembar = [{
//   nama: "LPLPO", kolom: [lebar, ...], baris: [[sel, ...], ...],
//   gabung: ["A1:F1"], validasi: [{ rentang: "E2:E700", daftar: ["a", "b"] }] (dropdown), bekuBaris: 0, bekuKolom: 0, cetakUlang: [barisAwal, barisAkhir] (1-based, baris judul tiap halaman)
// }]
// sel = null | angka | teks | { v: nilai, g: "gaya" }. Gaya: judul, tebal, header, bagian, teks, tengah, angka, angka1, bungkus.

var XLSX_GAYA = { biasa: 0, judul: 1, tebal: 2, header: 3, bagian: 4, teks: 5, angka: 6, angka1: 7, tengah: 8, bungkus: 9 };

function xlsxEsc(s) {
  return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; })
    // karakter kontrol yang tidak sah di XML 1.0
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
}

function xlsxKolom(n) { // 0 → A, 26 → AA
  var s = "";
  n += 1;
  while (n > 0) { var r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

function xlsxCrcTabel() {
  var t = [], c, n, k;
  for (n = 0; n < 256; n++) {
    c = n;
    for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
}
var XLSX_CRC = xlsxCrcTabel();
function xlsxCrc(bytes) {
  var c = 0xFFFFFFFF;
  for (var i = 0; i < bytes.length; i++) c = XLSX_CRC[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function xlsxZip(berkas) { // berkas: [{nama, isi:string}] → Uint8Array (tanpa kompresi)
  var enc = new TextEncoder();
  var bagian = [], pusat = [], offset = 0;
  function u16(v) { return [v & 255, (v >>> 8) & 255]; }
  function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
  berkas.forEach(function (b) {
    var nama = enc.encode(b.nama), isi = enc.encode(b.isi), crc = xlsxCrc(isi);
    var lokal = [].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21),
      u32(crc), u32(isi.length), u32(isi.length), u16(nama.length), u16(0));
    bagian.push(new Uint8Array(lokal), nama, isi);
    pusat.push(new Uint8Array([].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21),
      u32(crc), u32(isi.length), u32(isi.length), u16(nama.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset))), nama);
    offset += lokal.length + nama.length + isi.length;
  });
  var ukuranPusat = 0;
  pusat.forEach(function (x) { ukuranPusat += x.length; });
  var akhir = new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(berkas.length), u16(berkas.length),
    u32(ukuranPusat), u32(offset), u16(0)));
  var semua = bagian.concat(pusat, [akhir]), total = 0;
  semua.forEach(function (x) { total += x.length; });
  var hasil = new Uint8Array(total), pos = 0;
  semua.forEach(function (x) { hasil.set(x, pos); pos += x.length; });
  return hasil;
}

function xlsxStyles() {
  var tepi = '<border><left style="thin"><color rgb="FF808080"/></left><right style="thin"><color rgb="FF808080"/></right><top style="thin"><color rgb="FF808080"/></top><bottom style="thin"><color rgb="FF808080"/></bottom><diagonal/></border>';
  function xf(font, fill, border, fmt, align) {
    return '<xf numFmtId="' + fmt + '" fontId="' + font + '" fillId="' + fill + '" borderId="' + border + '" xfId="0"' +
      (fmt ? ' applyNumberFormat="1"' : '') + ' applyFont="1" applyFill="1" applyBorder="1"' + (align ? ' applyAlignment="1">' + align + '</xf>' : '/>');
  }
  var tengah = '<alignment horizontal="center" vertical="center" wrapText="1"/>';
  var atas = '<alignment vertical="top" wrapText="1"/>';
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<numFmts count="1"><numFmt numFmtId="164" formatCode="0.0"/></numFmts>' +
    '<fonts count="3"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font><font><b/><sz val="14"/><name val="Arial"/></font></fonts>' +
    '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFD9EAD3"/><bgColor indexed="64"/></patternFill></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFEFEFEF"/><bgColor indexed="64"/></patternFill></fill></fills>' +
    '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>' + tepi + '</borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="10">' +
    xf(0, 0, 0, 0) + xf(2, 0, 0, 0) + xf(1, 0, 0, 0) + xf(1, 2, 1, 0, tengah) + xf(1, 3, 1, 0) +
    xf(0, 0, 1, 0, atas) + xf(0, 0, 1, 0) + xf(0, 0, 1, 164) + xf(0, 0, 1, 0, '<alignment horizontal="center" vertical="top"/>') +
    xf(0, 0, 1, 0, atas) +
    '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
}

function xlsxLembar(l) {
  var x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';
  x += '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>';
  var bb = l.bekuBaris || 0, bk = l.bekuKolom || 0;
  x += '<sheetViews><sheetView workbookViewId="0">';
  if (bb || bk) {
    x += '<pane' + (bk ? ' xSplit="' + bk + '"' : '') + (bb ? ' ySplit="' + bb + '"' : '') +
      ' topLeftCell="' + xlsxKolom(bk) + (bb + 1) + '" activePane="' + (bb && bk ? "bottomRight" : bb ? "bottomLeft" : "topRight") + '" state="frozen"/>';
  }
  x += '</sheetView></sheetViews><sheetFormatPr defaultRowHeight="13"/>';
  if (l.kolom && l.kolom.length) {
    x += "<cols>" + l.kolom.map(function (w, i) {
      return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>';
    }).join("") + "</cols>";
  }
  x += "<sheetData>";
  l.baris.forEach(function (baris, r) {
    x += '<row r="' + (r + 1) + '">';
    baris.forEach(function (sel, c) {
      if (sel === null || sel === undefined) return;
      var v = sel, g = 0;
      if (typeof sel === "object") { v = sel.v; g = XLSX_GAYA[sel.g] || 0; }
      var ref = xlsxKolom(c) + (r + 1);
      if (v === null || v === undefined || v === "") { if (g) x += '<c r="' + ref + '" s="' + g + '"/>'; return; }
      if (typeof v === "number" && isFinite(v)) x += '<c r="' + ref + '" s="' + g + '"><v>' + v + "</v></c>";
      else x += '<c r="' + ref + '" s="' + g + '" t="inlineStr"><is><t xml:space="preserve">' + xlsxEsc(v) + "</t></is></c>";
    });
    x += "</row>";
  });
  x += "</sheetData>";
  if (l.gabung && l.gabung.length) {
    x += '<mergeCells count="' + l.gabung.length + '">' + l.gabung.map(function (m) { return '<mergeCell ref="' + m + '"/>'; }).join("") + "</mergeCells>";
  }
  if (l.validasi && l.validasi.length) { // dropdown: [{ rentang: "E2:E700", daftar: ["a","b"] }]
    x += '<dataValidations count="' + l.validasi.length + '">' + l.validasi.map(function (v) {
      return '<dataValidation type="list" errorStyle="warning" allowBlank="1" showErrorMessage="1" errorTitle="Nilai tidak ada di daftar" error="Pilih dari daftar, atau lanjutkan bila memang disengaja." sqref="' + v.rentang + '"><formula1>' +
        xlsxEsc('"' + v.daftar.join(",") + '"') + "</formula1></dataValidation>";
    }).join("") + "</dataValidations>";
  }
  x += '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>';
  x += '<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>';
  return x + "</worksheet>";
}

function buatXlsx(lembar) {
  var nama = lembar.map(function (l, i) {
    var n = String(l.nama || "Lembar" + (i + 1)).replace(/[\\\/\?\*\[\]:]/g, " ").slice(0, 31);
    return n || "Lembar" + (i + 1);
  });
  var berkas = [];
  berkas.push({ nama: "[Content_Types].xml", isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    lembar.map(function (l, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join("") +
    "</Types>" });
  berkas.push({ nama: "_rels/.rels", isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' });
  var defNama = "";
  lembar.forEach(function (l, i) {
    if (l.cetakUlang) defNama += '<definedName name="_xlnm.Print_Titles" localSheetId="' + i + '">\'' + nama[i].replace(/'/g, "''") + "'!$" + l.cetakUlang[0] + ":$" + l.cetakUlang[1] + "</definedName>";
  });
  berkas.push({ nama: "xl/workbook.xml", isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
    nama.map(function (n, i) { return '<sheet name="' + xlsxEsc(n) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join("") +
    "</sheets>" + (defNama ? "<definedNames>" + defNama + "</definedNames>" : "") + "</workbook>" });
  berkas.push({ nama: "xl/_rels/workbook.xml.rels", isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    lembar.map(function (l, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join("") +
    '<Relationship Id="rId' + (lembar.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' });
  berkas.push({ nama: "xl/styles.xml", isi: xlsxStyles() });
  lembar.forEach(function (l, i) { berkas.push({ nama: "xl/worksheets/sheet" + (i + 1) + ".xml", isi: xlsxLembar(l) }); });
  return new Blob([xlsxZip(berkas)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

function unduhBlob(blob, namaBerkas) {
  var url = URL.createObjectURL(blob);
  var a = document.createElement("a");
  a.href = url; a.download = namaBerkas;
  document.body.appendChild(a); a.click();
  setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1000);
}

if (typeof module !== "undefined" && module.exports) module.exports = { buatXlsx: buatXlsx, xlsxZip: xlsxZip };
