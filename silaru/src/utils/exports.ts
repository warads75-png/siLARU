import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import JSZip from 'jszip';
import { AppSettings, TeacherSubmission } from '../types/bindu';
import { LEGAL_BASIS_TEXT, TAB_A_DOCS, TAB_B_DOCS } from '../data/constants';
import { countTabAUploaded, countTabBUploaded } from '../data/seed';
import { finalStatusLabel, formatDateID } from './storage';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportSubmissionsToExcel(
  records: TeacherSubmission[],
  settings: AppSettings
) {
  const rows = records.map((r, index) => {
    const aCount = countTabAUploaded(r.tabA);
    const bCount = countTabBUploaded(r.tabB[r.bulanLaporan]);
    return {
      No: index + 1,
      'No Registrasi': r.noRegistrasi,
      'Nama Guru': r.nama,
      NIP: r.nip,
      NUPTK: r.nuptk,
      NRG: r.nrg,
      'No Serdik': r.noSerdik,
      Sekolah: r.sekolah,
      Kecamatan: r.kecamatan,
      'Status Kepegawaian': r.statusKepegawaian,
      Periode: `${r.periode} ${r.tahun}`,
      'Bulan Laporan': r.bulanLaporan,
      'Tanggal Kirim': formatDateID(r.tanggalKirim, true),
      'Status Tab A': aCount === 5 ? 'Lengkap (5/5)' : `Belum (${aCount}/5)`,
      'Status Tab B': bCount === 7 ? 'Lengkap (7/7)' : `Belum (${bCount}/7)`,
      'Status Akhir': finalStatusLabel(r.statusAkhir),
      'No HP / WA': r.noHp,
      Email: r.email,
      'Catatan Admin': r.catatanAdmin || '-',
    };
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 22 },
    { wch: 30 },
    { wch: 20 },
    { wch: 20 },
    { wch: 15 },
    { wch: 16 },
    { wch: 28 },
    { wch: 14 },
    { wch: 12 },
    { wch: 12 },
    { wch: 13 },
    { wch: 22 },
    { wch: 16 },
    { wch: 16 },
    { wch: 20 },
    { wch: 16 },
    { wch: 26 },
    { wch: 34 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Rekap TPG Si LARU');
  const twSlug = settings.periodeAktif.replace(/\s+/g, '');
  XLSX.writeFile(
    wb,
    `Rekap_SiLARU_Kota_Kupang_${twSlug}_${settings.tahunAktif}.xlsx`
  );
}

export function exportSubmissionsToPdf(
  records: TeacherSubmission[],
  settings: AppSettings
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  doc.setFillColor(10, 42, 94);
  doc.rect(0, 0, 297, 28, 'F');
  doc.setFillColor(201, 162, 39);
  doc.rect(0, 28, 297, 1.5, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('Si LARU — APLIKASI PELAPORAN GURU KOTA KUPANG (TPG)', 14, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Bimbingan Masyarakat Hindu · Kantor Kementerian Agama Kota Kupang, NTT · Periode ${settings.periodeAktif} Tahun ${settings.tahunAktif}`,
    14,
    18.5
  );
  doc.setFontSize(8);
  doc.text(`Dasar Hukum: ${LEGAL_BASIS_TEXT}`, 14, 24);

  const disetujui = records.filter((r) => r.statusAkhir === 'disetujui').length;
  const menunggu = records.filter((r) => r.statusAkhir === 'menunggu').length;
  const ditolak = records.filter((r) => r.statusAkhir === 'ditolak').length;
  const belum = records.filter((r) => r.statusAkhir === 'belum_lengkap').length;

  doc.setTextColor(30, 41, 59);
  doc.setFontSize(9);
  doc.text(
    `Total Data: ${records.length} guru   |   Disetujui: ${disetujui}   |   Menunggu: ${menunggu}   |   Ditolak: ${ditolak}   |   Belum Lengkap: ${belum}   |   Dicetak: ${formatDateID(new Date().toISOString(), true)}`,
    14,
    36
  );

  const body = records.map((r, i) => [
    String(i + 1),
    r.noRegistrasi,
    r.nama,
    r.nuptk,
    r.sekolah,
    r.kecamatan,
    `${r.periode} ${r.tahun}\n(${r.bulanLaporan})`,
    `${countTabAUploaded(r.tabA)}/5`,
    `${countTabBUploaded(r.tabB[r.bulanLaporan])}/7`,
    finalStatusLabel(r.statusAkhir),
    formatDateID(r.tanggalKirim),
  ]);

  autoTable(doc, {
    startY: 40,
    head: [
      [
        'No',
        'No Registrasi',
        'Nama Guru',
        'NUPTK',
        'Sekolah',
        'Kecamatan',
        'Periode',
        'Tab A',
        'Tab B',
        'Status Akhir',
        'Tgl Kirim',
      ],
    ],
    body,
    styles: {
      fontSize: 7.8,
      cellPadding: 2.6,
      valign: 'middle',
      textColor: [15, 30, 54],
    },
    headStyles: {
      fillColor: [10, 42, 94],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    alternateRowStyles: {
      fillColor: [246, 248, 251],
    },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 34 },
      2: { cellWidth: 42 },
      3: { cellWidth: 28 },
      4: { cellWidth: 38 },
      5: { cellWidth: 22 },
      6: { cellWidth: 22 },
      7: { cellWidth: 14, halign: 'center' },
      8: { cellWidth: 14, halign: 'center' },
      9: { cellWidth: 28 },
      10: { cellWidth: 20 },
    },
    margin: { left: 14, right: 14 },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? 170;
  if (finalY < 180) {
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text('Kupang, ' + formatDateID(new Date().toISOString()), 225, finalY + 14);
    doc.text('Koordinator Verifikasi Si LARU Kota Kupang,', 225, finalY + 19);
    doc.setFont('helvetica', 'bold');
    doc.text(settings.namaVerifikatorDefault, 225, finalY + 34);
  }

  const twSlug = settings.periodeAktif.replace(/\s+/g, '');
  doc.save(`Rekap_PDF_SiLARU_Kupang_${twSlug}_${settings.tahunAktif}.pdf`);
}

function dataUrlToBase64(dataUrl: string): string {
  const idx = dataUrl.indexOf(',');
  return idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
}

export async function downloadAllDocumentsZip(
  records: TeacherSubmission[],
  settings: AppSettings
): Promise<number> {
  const zip = new JSZip();
  let totalFiles = 0;

  const summaryLines = [
    'ARSIP BERKAS SERTIFIKASI GURU (TPG) — Si LARU KOTA KUPANG',
    `Bimbingan Masyarakat Hindu · Kantor Kementerian Agama Kota Kupang, NTT`,
    `Periode Aktif: ${settings.periodeAktif} Tahun ${settings.tahunAktif}`,
    `Dasar Hukum: ${LEGAL_BASIS_TEXT}`,
    `Diekspor pada: ${formatDateID(new Date().toISOString(), true)}`,
    `Jumlah Guru: ${records.length}`,
    '====================================================================',
    '',
  ];

  for (const r of records) {
    const safeName = `${r.noRegistrasi.replace(/\//g, '-')}_${r.nama.replace(/[^a-zA-Z0-9]+/g, '_')}`;
    const folder = zip.folder(safeName);
    if (!folder) continue;

    summaryLines.push(
      `- ${r.noRegistrasi} | ${r.nama} | ${r.sekolah} (${r.kecamatan}) | ${finalStatusLabel(r.statusAkhir)}`
    );

    const folderA = folder.folder('Tab_A_Awal_Tahun');
    for (const def of TAB_A_DOCS) {
      const item = r.tabA[def.code];
      if (!item?.fileName) continue;
      if (item.dataUrl && folderA) {
        folderA.file(item.fileName, dataUrlToBase64(item.dataUrl), { base64: true });
      } else if (folderA) {
        folderA.file(
          `${item.fileName}.txt`,
          [
            `ARSIP RINGKASAN BERKAS — Si LARU KOTA KUPANG`,
            `Kode: ${def.code} — ${def.title}`,
            `Deskripsi: ${def.description}`,
            `Nama File: ${item.fileName}`,
            `Guru: ${r.nama} (NUPTK: ${r.nuptk})`,
            `Sekolah: ${r.sekolah}, Kec. ${r.kecamatan}`,
            `Status Verifikasi: ${item.status.toUpperCase()}`,
            item.rejectionReason ? `Alasan Penolakan: ${item.rejectionReason}` : '',
          ]
            .filter(Boolean)
            .join('\n')
        );
      }
      totalFiles++;
    }

    const folderB = folder.folder(`Tab_B_${r.bulanLaporan}`);
    const monthDocs = r.tabB[r.bulanLaporan];
    for (const def of TAB_B_DOCS) {
      const item = monthDocs?.[def.code];
      if (!item?.fileName) continue;
      if (item.dataUrl && folderB) {
        folderB.file(item.fileName, dataUrlToBase64(item.dataUrl), { base64: true });
      } else if (folderB) {
        folderB.file(
          `${item.fileName}.txt`,
          [
            `ARSIP RINGKASAN BERKAS — Si LARU KOTA KUPANG`,
            `Kode: ${def.code} — ${def.title} (Bulan ${r.bulanLaporan})`,
            `Deskripsi: ${def.description}`,
            `Nama File: ${item.fileName}`,
            `Guru: ${r.nama} (NUPTK: ${r.nuptk})`,
            `Sekolah: ${r.sekolah}, Kec. ${r.kecamatan}`,
            `Status Verifikasi: ${item.status.toUpperCase()}`,
            item.rejectionReason ? `Alasan Penolakan: ${item.rejectionReason}` : '',
          ]
            .filter(Boolean)
            .join('\n')
        );
      }
      totalFiles++;
    }
  }

  zip.file('00_RINGKASAN_ARSIP_SILARU.txt', summaryLines.join('\n'));
  const blob = await zip.generateAsync({ type: 'blob' });
  const twSlug = settings.periodeAktif.replace(/\s+/g, '');
  triggerDownload(
    blob,
    `Berkas_SiLARU_Kota_Kupang_${twSlug}_${settings.tahunAktif}.zip`
  );
  return totalFiles;
}
