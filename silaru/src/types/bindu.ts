export type PageRoute =
  | 'beranda'
  | 'kirim-laporan'
  | 'cek-status'
  | 'panduan'
  | 'login-guru'
  | 'dashboard-guru'
  | 'login-admin'
  | 'admin';

export type AdminTab =
  | 'dashboard'
  | 'data-guru'
  | 'verifikasi'
  | 'rekap'
  | 'pengumuman'
  | 'pengaturan';

export type DocStatus = 'belum' | 'menunggu' | 'valid' | 'tidak_valid';

export type FinalStatus =
  | 'menunggu'
  | 'disetujui'
  | 'ditolak'
  | 'belum_lengkap';

export type PeriodKey = 'TW 1' | 'TW 2' | 'TW 3' | 'TW 4';

export type EmploymentStatus = 'PNS' | 'PPPK' | 'GTY' | 'GTT' | 'Honor';

export type Kecamatan =
  | 'Oebobo'
  | 'Kelapa Lima'
  | 'Maulafa'
  | 'Alak'
  | 'Sikumana'
  | 'Kota Lama'
  | 'Kota Raja'
  | 'Tarus';

export type MonthKey =
  | 'Januari'
  | 'Februari'
  | 'Maret'
  | 'April'
  | 'Mei'
  | 'Juni'
  | 'Juli'
  | 'Agustus'
  | 'September'
  | 'Oktober'
  | 'November'
  | 'Desember';

export interface DocDefinition {
  code: string;
  title: string;
  description: string;
  tab: 'A' | 'B';
}

export interface UploadedDoc {
  code: string;
  checked: boolean;
  fileName: string | null;
  fileSize: number | null;
  fileType: string | null;
  dataUrl: string | null;
  uploadedAt: string | null;
  status: DocStatus;
  rejectionReason: string;
}

export interface TeacherProfile {
  nama: string;
  nip: string;
  nuptk: string;
  nrg: string;
  noSerdik: string;
  noHp: string;
  email: string;
  sekolah: string;
  kecamatan: Kecamatan | '';
  statusKepegawaian: EmploymentStatus | '';
  periode: PeriodKey;
  tahun: string;
  bulanLaporan: MonthKey;
}

export interface VerificationLog {
  id: string;
  verifikator: string;
  tanggal: string;
  keputusan: FinalStatus | 'perbaikan_guru' | 'dikirim';
  catatan: string;
}

export interface TeacherSubmission extends TeacherProfile {
  id: string;
  teacherId?: string;
  noRegistrasi: string;
  kecamatan: Kecamatan;
  statusKepegawaian: EmploymentStatus;
  tanggalKirim: string; // ISO string
  tabA: Record<string, UploadedDoc>;
  tabB: Record<MonthKey, Record<string, UploadedDoc>>;
  statusAkhir: FinalStatus;
  catatanAdmin: string;
  riwayat: VerificationLog[];
  isSeeded?: boolean;
}

export interface TeacherAccount {
  id: string;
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
  isActive: boolean;
  hasPassword: boolean;
  password?: string;
  activatedAt?: string | null;
  createdAt: string;
}

export interface AdminAuthStatus {
  needsSetup: boolean;
  envPasscodeConfigured: boolean;
}

export interface AuthUserSession {
  role: 'admin' | 'teacher';
  token: string;
  email?: string;
  account?: TeacherAccount;
}

export interface Announcement {
  id: string;
  judul: string;
  isi: string;
  tanggal: string;
  kategori: 'Penting' | 'Jadwal' | 'Panduan';
  penulis: string;
  pinned?: boolean;
}

export interface AppSettings {
  periodeAktif: PeriodKey;
  tahunAktif: string;
  batasKumpulISO: string; // e.g. 2026-12-15T23:59:00+08:00
  batasKumpulLabel: string;
  kontakWA: string;
  kontakEmail: string;
  alamatDinas: string;
  namaVerifikatorDefault: string;
  templateReminderWA: string;
}

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
}

export interface PreviewFilePayload {
  title: string;
  code: string;
  fileName: string;
  fileSize: number | null;
  fileType: string | null;
  dataUrl: string | null;
  ownerName?: string;
  ownerSchool?: string;
  ownerNuptk?: string;
  ownerRegNo?: string;
  monthLabel?: string;
  uploadedAt?: string | null;
  status?: DocStatus;
}
