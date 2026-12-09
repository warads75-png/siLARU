
import type {
  EmploymentStatus,
  Kecamatan,
  PeriodKey,
} from '../types/bindu';

// ==========================================
// KONFIGURASI APLIKASI SILARU KOTA KUPANG
// ==========================================

// Batas maksimal upload berkas: 5 MB
export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

// Dasar hukum
export const LEGAL_BASIS_TEXT =
  'Ketentuan peraturan perundang-undangan yang berlaku terkait Guru dan Tunjangan Profesi Guru';

// Gambar utama halaman beranda
export const HERO_IMAGE_URL = '';

// Daftar sekolah
export const ALL_SCHOOLS: string[] = [];

// Status kepegawaian
export const EMPLOYMENT_STATUS_LIST: EmploymentStatus[] = [
  'PNS',
  'PPPK',
  'GTY',
  'GTT',
  'Honor',
];

// Daftar kecamatan
export const KECAMATAN_LIST: Kecamatan[] = [
  'Oebobo',
  'Kelapa Lima',
  'Maulafa',
  'Alak',
  'Sikumana',
  'Kota Lama',
  'Kota Raja',
  'Tarus',
];

// Daftar periode
export const PERIOD_LIST: PeriodKey[] = [
  'TW 1',
  'TW 2',
  'TW 3',
  'TW 4',
];

// Data dasar grafik kecamatan
export const KECAMATAN_BASE_CHART: Record<
  Kecamatan,
  {
    sudah: number;
    belum: number;
    tidakLengkap: number;
  }
> = {
  Oebobo: { sudah: 0, belum: 0, tidakLengkap: 0 },
  'Kelapa Lima': { sudah: 0, belum: 0, tidakLengkap: 0 },
  Maulafa: { sudah: 0, belum: 0, tidakLengkap: 0 },
  Alak: { sudah: 0, belum: 0, tidakLengkap: 0 },
  Sikumana: { sudah: 0, belum: 0, tidakLengkap: 0 },
  'Kota Lama': { sudah: 0, belum: 0, tidakLengkap: 0 },
  'Kota Raja': { sudah: 0, belum: 0, tidakLengkap: 0 },
  Tarus: { sudah: 0, belum: 0, tidakLengkap: 0 },
};

// Data tren mingguan awal
export const WEEKLY_TREND_DATA = [
  { minggu: 'Minggu 1', terkumpul: 0, terverifikasi: 0 },
  { minggu: 'Minggu 2', terkumpul: 0, terverifikasi: 0 },
  { minggu: 'Minggu 3', terkumpul: 0, terverifikasi: 0 },
  { minggu: 'Minggu 4', terkumpul: 0, terverifikasi: 0 },
];
