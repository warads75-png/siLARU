import * as XLSX from 'xlsx';
import {
  Announcement,
  AppSettings,
  EmploymentStatus,
  Kecamatan,
  TeacherAccount,
  TeacherSubmission,
} from '../types/bindu';
import { EMPLOYMENT_STATUS_LIST, KECAMATAN_LIST } from '../data/constants';

export interface ParsedTeacherRow {
  rowNumber: number;
  nama: string;
  nip: string;
  nuptk: string;
  nrg: string;
  noSerdik: string;
  noHp: string;
  email: string;
  sekolah: string;
  kecamatan: Kecamatan;
  statusKepegawaian: EmploymentStatus;
  password: string;
  status: 'valid' | 'duplicate' | 'error';
  existingAccountId?: string;
  errors: string[];
  warnings: string[];
}

export interface FullBackupPayload {
  version: string;
  exportedAt: string;
  app: 'SILARU_KOTA_KUPANG' | 'BIMDU_KOTA_KUPANG';
  teacherAccounts: TeacherAccount[];
  submissions: TeacherSubmission[];
  announcements: Announcement[];
  settings: AppSettings;
}

function cleanDigits(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') {
    // Avoid scientific notation for 16-digit IDs when Excel stores as number
    return val.toLocaleString('fullwide', { useGrouping: false }).replace(/\D/g, '');
  }
  const str = String(val).trim();
  if (/^\d+(\.\d+)?[eE][+-]?\d+$/.test(str)) {
    const num = Number(str);
    if (!Number.isNaN(num)) {
      return num.toLocaleString('fullwide', { useGrouping: false }).replace(/\D/g, '');
    }
  }
  return str.replace(/\D/g, '');
}

function cleanText(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val).trim();
}

function matchHeader(
  row: Record<string, unknown>,
  candidates: string[]
): unknown {
  const keys = Object.keys(row);
  for (const cand of candidates) {
    const found = keys.find(
      (k) =>
        k
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '') ===
        cand.toLowerCase().replace(/[^a-z0-9]+/g, '')
    );
    if (found !== undefined && row[found] !== '' && row[found] !== undefined) {
      return row[found];
    }
  }
  return '';
}

function normalizeKecamatan(raw: string): { value: Kecamatan; matched: boolean } {
  const clean = raw.toLowerCase().replace(/^kec\.?\s*/i, '').trim();
  const exact = KECAMATAN_LIST.find((k) => k.toLowerCase() === clean);
  if (exact) return { value: exact, matched: true };
  const partial = KECAMATAN_LIST.find(
    (k) => k.toLowerCase().includes(clean) && clean.length >= 3
  );
  if (partial) return { value: partial, matched: true };
  return { value: 'Oebobo', matched: false };
}

function normalizeEmployment(
  raw: string
): { value: EmploymentStatus; matched: boolean } {
  const clean = raw.toUpperCase().trim();
  const exact = EMPLOYMENT_STATUS_LIST.find((s) => s.toUpperCase() === clean);
  if (exact) return { value: exact, matched: true };
  if (clean.includes('P3K') || clean.includes('PPPK'))
    return { value: 'PPPK', matched: true };
  if (clean.includes('ASN') || clean.includes('PNS'))
    return { value: 'PNS', matched: true };
  if (clean.includes('HONOR')) return { value: 'Honor', matched: true };
  if (clean.includes('YAYASAN') || clean.includes('GTY'))
    return { value: 'GTY', matched: true };
  if (clean.includes('GTT')) return { value: 'GTT', matched: true };
  return { value: 'Honor', matched: false };
}

export async function parseTeacherImportFile(
  file: File,
  existingAccounts: TeacherAccount[],
  defaultPassword: string
): Promise<{ rows: ParsedTeacherRow[]; error?: string }> {
  try {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array', raw: false });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return { rows: [], error: 'File tidak memiliki lembar kerja (sheet).' };
    }
    const sheet = workbook.Sheets[firstSheetName];
    const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      defval: '',
      raw: false,
    });

    if (jsonRows.length === 0) {
      return {
        rows: [],
        error: 'File kosong. Pastikan terdapat baris data guru di bawah header.',
      };
    }

    const seenNuptkInFile = new Set<string>();
    const existingByNuptk = new Map(
      existingAccounts.map((a) => [a.nuptk.trim(), a])
    );
    const existingByEmail = new Map(
      existingAccounts.map((a) => [a.email.toLowerCase().trim(), a])
    );

    const parsed: ParsedTeacherRow[] = jsonRows.map((raw, idx) => {
      const rowNumber = idx + 2; // Excel row (header is row 1)
      const errors: string[] = [];
      const warnings: string[] = [];

      const nama = cleanText(
        matchHeader(raw, [
          'Nama Lengkap',
          'Nama Guru',
          'Nama',
          'Nama Lengkap & Gelar',
          'Nama Pendidik',
        ])
      );
      const nipRaw = cleanDigits(matchHeader(raw, ['NIP', 'NIP 16 Digit', 'No NIP']));
      const nuptk = cleanDigits(
        matchHeader(raw, ['NUPTK', 'NUPTK 16 Digit', 'No NUPTK'])
      );
      const nrg = cleanDigits(matchHeader(raw, ['NRG', 'No NRG', 'Nomor Registrasi Guru']));
      const noSerdik = cleanText(
        matchHeader(raw, [
          'No Serdik',
          'No Sertifikat Pendidik',
          'Nomor Sertifikat',
          'Serdik',
          'Sertifikat Pendidik',
        ])
      );
      const noHp = cleanText(
        matchHeader(raw, [
          'No HP WA',
          'No HP',
          'HP',
          'WhatsApp',
          'WA',
          'No WA',
          'Telepon',
        ])
      );
      let email = cleanText(
        matchHeader(raw, ['Email', 'Email Aktif', 'Alamat Email'])
      ).toLowerCase();
      const sekolah = cleanText(
        matchHeader(raw, [
          'Sekolah',
          'Nama Sekolah',
          'Satuan Pendidikan',
          'Unit Kerja',
        ])
      );
      const kecRaw = cleanText(
        matchHeader(raw, ['Kecamatan', 'Kec', 'Wilayah'])
      );
      const statusRaw = cleanText(
        matchHeader(raw, [
          'Status Kepegawaian',
          'Status',
          'Kepegawaian',
          'Jenis PTK',
        ])
      );
      const passRaw = cleanText(
        matchHeader(raw, ['Password Awal', 'Password', 'Kata Sandi', 'Sandi'])
      );

      if (!nama) errors.push('Nama wajib diisi');
      if (!nuptk) {
        errors.push('NUPTK wajib diisi');
      } else if (nuptk.length !== 16) {
        errors.push(`NUPTK harus 16 digit (terbaca ${nuptk.length})`);
      }

      let nip = nipRaw;
      if (nip.length === 18) {
        // Common Indonesian NIP is 18 digits; keep first 16 or warn cleanly
        warnings.push('NIP 18 digit dipotong ke 16 digit sesuai aturan form');
        nip = nip.slice(0, 16);
      } else if (nip.length > 0 && nip.length !== 16) {
        errors.push(`NIP harus 16 digit (terbaca ${nip.length})`);
      } else if (nip.length === 0) {
        nip = '0000000000000000';
        warnings.push('NIP kosong — diisi 0000000000000000 (non-ASN)');
      }

      if (!sekolah) errors.push('Nama sekolah wajib diisi');

      const kecNorm = normalizeKecamatan(kecRaw);
      if (!kecRaw) {
        warnings.push('Kecamatan kosong — default Oebobo');
      } else if (!kecNorm.matched) {
        warnings.push(`Kecamatan "${kecRaw}" tidak dikenal — default Oebobo`);
      }

      const empNorm = normalizeEmployment(statusRaw);
      if (!statusRaw) {
        warnings.push('Status kepegawaian kosong — default Honor');
      } else if (!empNorm.matched) {
        warnings.push(`Status "${statusRaw}" tidak dikenal — default Honor`);
      }

      if (!email) {
        if (nuptk) {
          email = `${nuptk}@guru.silaru-kupang.id`;
          warnings.push('Email kosong — dibuat otomatis dari NUPTK');
        } else {
          errors.push('Email wajib diisi');
        }
      } else if (!email.includes('@')) {
        errors.push('Format email tidak valid');
      }

      if (nuptk && seenNuptkInFile.has(nuptk)) {
        errors.push('NUPTK duplikat di dalam file import');
      }
      if (nuptk) seenNuptkInFile.add(nuptk);

      const existing =
        (nuptk ? existingByNuptk.get(nuptk) : undefined) ||
        (email ? existingByEmail.get(email) : undefined);

      const password =
        passRaw.length >= 8
          ? passRaw
          : defaultPassword.length >= 8
            ? defaultPassword
            : '';
      if (passRaw && passRaw.length < 8) {
        warnings.push(
          'Password kolom <8 karakter — guru akan melakukan aktivasi mandiri'
        );
      }

      const status: ParsedTeacherRow['status'] =
        errors.length > 0 ? 'error' : existing ? 'duplicate' : 'valid';

      return {
        rowNumber,
        nama,
        nip,
        nuptk,
        nrg,
        noSerdik,
        noHp,
        email,
        sekolah,
        kecamatan: kecNorm.value,
        statusKepegawaian: empNorm.value,
        password,
        status,
        existingAccountId: existing?.id,
        errors,
        warnings,
      };
    });

    return { rows: parsed };
  } catch {
    return {
      rows: [],
      error:
        'Gagal membaca file. Pastikan formatnya adalah .xlsx, .xls, atau .csv yang valid.',
    };
  }
}

export function downloadTeacherImportTemplate() {
  const sampleRows = [
    {
      'Nama Lengkap': 'I Gusti Ngurah Agung Putra, S.Pd.H',
      NIP: '1988061220140310',
      NUPTK: '3944766667130215',
      NRG: '181560442198',
      'No Serdik': '1018156004421',
      'No HP WA': '081238901122',
      Email: 'agung.putra@guru.kupang.id',
      Sekolah: 'SMAN 4 Kupang',
      Kecamatan: 'Oebobo',
      'Status Kepegawaian': 'PNS',
      'Password Awal': '',
    },
    {
      'Nama Lengkap': 'Ni Putu Eka Wahyuni, S.Pd.H',
      NIP: '1994021920232120',
      NUPTK: '1551772673230089',
      NRG: '231560883214',
      'No Serdik': '1023156008832',
      'No HP WA': '085239004455',
      Email: 'eka.wahyuni@guru.kupang.id',
      Sekolah: 'SDN Oebobo 1 Kupang',
      Kecamatan: 'Oebobo',
      'Status Kepegawaian': 'PPPK',
      'Password Awal': '',
    },
  ];

  const ws = XLSX.utils.json_to_sheet(sampleRows);
  // Ensure text cell types for NIP / NUPTK / NRG so Excel doesn't convert to scientific notation
  ['B2', 'C2', 'D2', 'E2', 'F2', 'B3', 'C3', 'D3', 'E3', 'F3'].forEach((ref) => {
    if (ws[ref]) {
      ws[ref].t = 's';
      ws[ref].z = '@';
    }
  });
  ws['!cols'] = [
    { wch: 34 },
    { wch: 20 },
    { wch: 20 },
    { wch: 16 },
    { wch: 18 },
    { wch: 16 },
    { wch: 28 },
    { wch: 26 },
    { wch: 15 },
    { wch: 18 },
    { wch: 15 },
  ];

  const guideRows = [
    { Kolom: 'Nama Lengkap', Keterangan: 'Wajib diisi. Nama lengkap guru beserta gelar.' },
    { Kolom: 'NIP', Keterangan: '16 digit angka (format Teks di Excel agar tidak berubah ke notasi E+15). Kosongkan jika non-ASN.' },
    { Kolom: 'NUPTK', Keterangan: 'Wajib diisi, tepat 16 digit angka unik per guru.' },
    { Kolom: 'NRG', Keterangan: 'Nomor Registrasi Guru (opsional saat import, dapat dilengkapi guru).' },
    { Kolom: 'No Serdik', Keterangan: 'Nomor Sertifikat Pendidik.' },
    { Kolom: 'No HP WA', Keterangan: 'Nomor WhatsApp aktif guru (contoh: 0812xxxxxxxx).' },
    { Kolom: 'Email', Keterangan: 'Email aktif guru untuk login. Jika kosong dibuat otomatis dari NUPTK.' },
    { Kolom: 'Sekolah', Keterangan: 'Wajib diisi. Nama satuan pendidikan SD/SMP/SMA/SMK di Kota Kupang.' },
    {
      Kolom: 'Kecamatan',
      Keterangan: `Pilihan valid: ${KECAMATAN_LIST.join(', ')}`,
    },
    {
      Kolom: 'Status Kepegawaian',
      Keterangan: `Pilihan valid: ${EMPLOYMENT_STATUS_LIST.join(', ')}`,
    },
    {
      Kolom: 'Password Awal',
      Keterangan: 'Opsional (min. 8 karakter). Jika kosong, guru mengaktivasi akun sendiri memakai NUPTK + NIP/Email.',
    },
  ];
  const wsGuide = XLSX.utils.json_to_sheet(guideRows);
  wsGuide['!cols'] = [{ wch: 22 }, { wch: 76 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data Guru');
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Petunjuk');
  XLSX.writeFile(wb, 'Template_Import_Data_Guru_SiLARU_Kupang.xlsx');
}

export function exportTeacherAccountsToExcel(
  accounts: TeacherAccount[],
  submissions: TeacherSubmission[]
) {
  const rows = accounts.map((a, idx) => {
    const reports = submissions.filter((s) => s.nuptk === a.nuptk);
    const latest = reports.sort(
      (x, y) =>
        new Date(y.tanggalKirim).getTime() - new Date(x.tanggalKirim).getTime()
    )[0];
    return {
      No: idx + 1,
      'Nama Lengkap': a.nama,
      NIP: a.nip,
      NUPTK: a.nuptk,
      NRG: a.nrg || '-',
      'No Serdik': a.noSerdik || '-',
      'No HP WA': a.noHp || '-',
      Email: a.email,
      Sekolah: a.sekolah,
      Kecamatan: a.kecamatan,
      'Status Kepegawaian': a.statusKepegawaian,
      'Jumlah Laporan': reports.length,
      'Status Laporan Terakhir': latest ? latest.statusAkhir : 'belum_kumpul',
    };
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 32 },
    { wch: 20 },
    { wch: 20 },
    { wch: 15 },
    { wch: 16 },
    { wch: 16 },
    { wch: 28 },
    { wch: 28 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 20 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Master Data Guru');
  XLSX.writeFile(wb, 'Master_Data_Guru_SiLARU_Kota_Kupang.xlsx');
}

export function downloadFullBackupJson(payload: Omit<FullBackupPayload, 'version' | 'exportedAt' | 'app'>) {
  const full: FullBackupPayload = {
    version: '2.0',
    exportedAt: new Date().toISOString(),
    app: 'SILARU_KOTA_KUPANG',
    ...payload,
  };
  const blob = new Blob([JSON.stringify(full, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateTag = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `Backup_Database_SiLARU_Kupang_${dateTag}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function parseFullBackupJson(
  file: File
): Promise<{ data?: FullBackupPayload; error?: string }> {
  try {
    const text = await file.text();
    const parsed = JSON.parse(text) as Partial<FullBackupPayload>;
    if (
      (parsed.app !== 'SILARU_KOTA_KUPANG' &&
        parsed.app !== 'BIMDU_KOTA_KUPANG') ||
      !Array.isArray(parsed.submissions) ||
      !Array.isArray(parsed.teacherAccounts) ||
      !Array.isArray(parsed.announcements) ||
      !parsed.settings
    ) {
      return {
        error:
          'Format file backup tidak valid. Gunakan file JSON hasil Backup Database Si LARU Kota Kupang.',
      };
    }
    return { data: parsed as FullBackupPayload };
  } catch {
    return { error: 'File JSON rusak atau tidak dapat dibaca.' };
  }
}
