import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FilePlus2,
  FileText,
  Loader2,
  LogOut,
  Pencil,
  Save,
  UserCheck,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  AppSettings,
  EmploymentStatus,
  Kecamatan,
  TeacherAccount,
  TeacherSubmission,
  ToastType,
} from '../types/bindu';
import {
  EMPLOYMENT_STATUS_LIST,
  KECAMATAN_LIST,
  SCHOOL_GROUPS,
} from '../data/constants';
import { countTabAUploaded, countTabBUploaded } from '../data/seed';
import { formatDateID } from '../utils/storage';
import { FinalStatusBadge } from '../components/StatusBadge';

export interface TeacherProfileUpdatePayload {
  nama: string;
  nip: string;
  nrg: string;
  noSerdik: string;
  noHp: string;
  email: string;
  sekolah: string;
  kecamatan: Kecamatan;
  statusKepegawaian: EmploymentStatus;
  currentPassword?: string;
  newPassword?: string;
}

interface TeacherDashboardPageProps {
  account: TeacherAccount;
  submissions: TeacherSubmission[];
  settings: AppSettings;
  onStartNewReport: (reuseLatestTabA: boolean) => void;
  onOpenReportStatus: (nuptk: string, noReg: string) => void;
  onUpdateProfile: (payload: TeacherProfileUpdatePayload) => Promise<boolean>;
  onLogout: () => void;
  onToast: (type: ToastType, title: string, message?: string) => void;
}

export function TeacherDashboardPage({
  account,
  submissions,
  settings,
  onStartNewReport,
  onOpenReportStatus,
  onUpdateProfile,
  onLogout,
  onToast,
}: TeacherDashboardPageProps) {
  const [editingProfile, setEditingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const [nama, setNama] = useState(account.nama);
  const [nip, setNip] = useState(
    account.nip === '0000000000000000' ? '' : account.nip
  );
  const [nrg, setNrg] = useState(account.nrg || '');
  const [noSerdik, setNoSerdik] = useState(account.noSerdik || '');
  const [noHp, setNoHp] = useState(account.noHp || '');
  const [email, setEmail] = useState(account.email || '');
  const [sekolah, setSekolah] = useState(account.sekolah);
  const [kecamatan, setKecamatan] = useState<Kecamatan>(account.kecamatan);
  const [statusKepegawaian, setStatusKepegawaian] = useState<EmploymentStatus>(
    account.statusKepegawaian
  );
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    setNama(account.nama);
    setNip(account.nip === '0000000000000000' ? '' : account.nip);
    setNrg(account.nrg || '');
    setNoSerdik(account.noSerdik || '');
    setNoHp(account.noHp || '');
    setEmail(account.email || '');
    setSekolah(account.sekolah);
    setKecamatan(account.kecamatan);
    setStatusKepegawaian(account.statusKepegawaian);
  }, [account]);

  const myReports = [...submissions].sort(
    (a, b) =>
      new Date(b.tanggalKirim).getTime() - new Date(a.tanggalKirim).getTime()
  );

  const approvedCount = myReports.filter(
    (r) => r.statusAkhir === 'disetujui'
  ).length;
  const waitingCount = myReports.filter(
    (r) => r.statusAkhir === 'menunggu'
  ).length;
  const rejectedReports = myReports.filter((r) => r.statusAkhir === 'ditolak');
  const latestWithFullTabA = myReports.find(
    (r) => countTabAUploaded(r.tabA) === 5
  );

  const profileIncomplete =
    !account.nrg?.trim() || !account.noSerdik?.trim() || !account.noHp?.trim();

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNip = nip.replace(/\D/g, '');
    if (cleanNip.length > 0 && cleanNip.length !== 16) {
      onToast(
        'error',
        'NIP tidak valid',
        'NIP harus tepat 16 digit angka (atau kosongkan jika non-ASN).'
      );
      return;
    }
    if (newPassword && newPassword.length < 8) {
      onToast(
        'error',
        'Password baru terlalu pendek',
        'Password baru minimal 8 karakter.'
      );
      return;
    }
    if (newPassword && !currentPassword) {
      onToast(
        'error',
        'Password lama wajib diisi',
        'Masukkan password Anda saat ini untuk mengganti password.'
      );
      return;
    }

    setSavingProfile(true);
    const ok = await onUpdateProfile({
      nama: nama.trim(),
      nip: cleanNip,
      nrg: nrg.trim(),
      noSerdik: noSerdik.trim(),
      noHp: noHp.trim(),
      email: email.trim().toLowerCase(),
      sekolah,
      kecamatan,
      statusKepegawaian,
      currentPassword: newPassword ? currentPassword : undefined,
      newPassword: newPassword || undefined,
    });
    setSavingProfile(false);
    if (ok) {
      setCurrentPassword('');
      setNewPassword('');
      setEditingProfile(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-6 animate-fade-up">
      {/* Header Profile Card */}
      <div className="card-surface p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="w-13 h-13 rounded-2xl bg-[#0A2A5E] text-[#F0D573] flex items-center justify-center shrink-0">
            <UserCheck className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#9A7A14]">
              Portal Guru Si LARU · {settings.periodeAktif} {settings.tahunAktif}
            </p>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0A2A5E] mt-0.5">
              {account.nama}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              {account.sekolah} · Kec. {account.kecamatan} ·{' '}
              {account.statusKepegawaian}
            </p>
            <p className="font-mono text-[11px] text-slate-500 mt-1 tabular-nums">
              NUPTK: {account.nuptk} · NIP:{' '}
              {account.nip === '0000000000000000' ? 'Non-NIP' : account.nip}
              {account.nrg ? ` · NRG: ${account.nrg}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setEditingProfile((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#0A2A5E] cursor-pointer whitespace-nowrap"
          >
            {editingProfile ? (
              <X className="w-4 h-4" />
            ) : (
              <Pencil className="w-4 h-4" />
            )}
            {editingProfile ? 'Tutup Profil' : 'Lengkapi Profil'}
          </button>
          <button
            type="button"
            onClick={() => onStartNewReport(Boolean(latestWithFullTabA))}
            className="inline-flex items-center gap-2 rounded-xl bg-[#C9A227] hover:bg-[#B8921E] px-5 py-2.5 text-xs sm:text-sm font-bold text-[#0A2A5E] transition-colors cursor-pointer whitespace-nowrap"
          >
            <FilePlus2 className="w-4 h-4" />
            {latestWithFullTabA
              ? 'Kirim Laporan (Tab A Tersimpan)'
              : 'Kirim Laporan TPG'}
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            Keluar
          </button>
        </div>
      </div>

      {/* Incomplete profile prompt */}
      {profileIncomplete && !editingProfile && (
        <div className="rounded-[16px] bg-[#FEF8E2] border border-[#E5CA72] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-[#4A3A08]">
            <strong className="text-[#0A2A5E]">Identitas guru belum lengkap:</strong>{' '}
            Mohon lengkapi NRG, Nomor Sertifikat Pendidik, dan Nomor HP/WA aktif Anda agar verifikasi TPG berjalan lancar.
          </p>
          <button
            type="button"
            onClick={() => setEditingProfile(true)}
            className="rounded-xl bg-[#0A2A5E] hover:bg-[#153E82] px-4 py-2 text-xs font-bold text-white cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            Lengkapi Sekarang
          </button>
        </div>
      )}

      {/* Profile & Identity Editor */}
      {editingProfile && (
        <form
          onSubmit={handleSaveProfile}
          className="card-surface p-6 sm:p-7 space-y-5 animate-fade-up"
        >
          <div className="pb-4 border-b border-slate-100 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#0A2A5E]">
                Profil &amp; Identitas Guru
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Perbarui identitas resmi Anda. NUPTK terkunci sesuai data registrasi Kemenag Kota Kupang.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#0A2A5E] mb-1">
                NUPTK (Terkunci)
              </label>
              <input
                type="text"
                value={account.nuptk}
                disabled
                className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm font-mono text-slate-600 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0A2A5E] mb-1">
                Nama Lengkap &amp; Gelar <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                required
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0A2A5E] mb-1">
                NIP (16 digit, kosongkan jika Non-ASN)
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={16}
                value={nip}
                onChange={(e) =>
                  setNip(e.target.value.replace(/\D/g, '').slice(0, 16))
                }
                placeholder="16 digit angka"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0A2A5E] mb-1">
                NRG (Nomor Registrasi Guru)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={nrg}
                onChange={(e) => setNrg(e.target.value.replace(/\D/g, ''))}
                placeholder="Masukkan NRG"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0A2A5E] mb-1">
                No. Sertifikat Pendidik
              </label>
              <input
                type="text"
                value={noSerdik}
                onChange={(e) => setNoSerdik(e.target.value)}
                placeholder="Nomor Serdik"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0A2A5E] mb-1">
                No. HP / WhatsApp Aktif
              </label>
              <input
                type="tel"
                value={noHp}
                onChange={(e) => setNoHp(e.target.value)}
                placeholder="0812xxxxxxxx"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0A2A5E] mb-1">
                Email Aktif <span className="text-red-600">*</span>
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0A2A5E] mb-1">
                Nama Sekolah <span className="text-red-600">*</span>
              </label>
              <select
                required
                value={sekolah}
                onChange={(e) => setSekolah(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              >
                {SCHOOL_GROUPS.map((g) => (
                  <optgroup key={g.label} label={g.label}>
                    {g.schools.map((sc) => (
                      <option key={sc} value={sc}>
                        {sc}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0A2A5E] mb-1">
                Kecamatan <span className="text-red-600">*</span>
              </label>
              <select
                required
                value={kecamatan}
                onChange={(e) => setKecamatan(e.target.value as Kecamatan)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              >
                {KECAMATAN_LIST.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0A2A5E] mb-1">
                Status Kepegawaian <span className="text-red-600">*</span>
              </label>
              <select
                required
                value={statusKepegawaian}
                onChange={(e) =>
                  setStatusKepegawaian(e.target.value as EmploymentStatus)
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              >
                {EMPLOYMENT_STATUS_LIST.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <p className="text-xs font-semibold text-[#0A2A5E] mb-3">
              Ubah Password Pribadi (Opsional — isi jika ingin mengganti password)
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Password Saat Ini
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Kosongkan jika tidak mengubah password"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Password Baru (min. 8 karakter)
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setEditingProfile(false)}
              className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0A2A5E] hover:bg-[#153E82] disabled:opacity-60 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
            >
              {savingProfile ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              Simpan Profil
            </button>
          </div>
        </form>
      )}

      {/* Action Alert for Rejected Reports */}
      {rejectedReports.length > 0 && (
        <div className="rounded-[16px] bg-red-50 border border-red-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-display text-sm font-bold text-red-900">
                Ada {rejectedReports.length} laporan yang memerlukan perbaikan berkas
              </p>
              <p className="text-xs text-red-800 mt-0.5">
                {rejectedReports[0].catatanAdmin ||
                  'Unggah ulang hanya berkas yang ditandai tidak valid oleh Admin.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onOpenReportStatus(
                rejectedReports[0].nuptk,
                rejectedReports[0].noRegistrasi
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 px-4 py-2.5 text-xs font-bold text-white cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            Perbaiki Berkas
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 4 Mini Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Total Laporan</span>
            <FileText className="w-4 h-4 text-[#0A2A5E]" />
          </div>
          <p className="font-display text-2xl font-bold text-[#0A2A5E] tabular-nums mt-2">
            {myReports.length}
          </p>
        </div>
        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-emerald-700">
            <span className="text-xs font-medium">Disetujui</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="font-display text-2xl font-bold text-emerald-700 tabular-nums mt-2">
            {approvedCount}
          </p>
        </div>
        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-amber-700">
            <span className="text-xs font-medium">Menunggu</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="font-display text-2xl font-bold text-amber-700 tabular-nums mt-2">
            {waitingCount}
          </p>
        </div>
        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-red-700">
            <span className="text-xs font-medium">Perlu Perbaikan</span>
            <AlertTriangle className="w-4 h-4 text-red-600" />
          </div>
          <p className="font-display text-2xl font-bold text-red-700 tabular-nums mt-2">
            {rejectedReports.length}
          </p>
        </div>
      </div>

      {/* Submission History List */}
      <div className="card-surface overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-[#0A2A5E]">
              Riwayat Laporan TPG Saya
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {latestWithFullTabA
                ? 'Tab A (5/5) Anda sudah tersimpan dan dapat dipakai ulang untuk laporan bulan berikutnya.'
                : 'Belum ada Tab A lengkap tersimpan. Lengkapi saat mengirim laporan pertama Anda.'}
            </p>
          </div>
        </div>

        {myReports.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-display text-sm font-bold text-[#0A2A5E]">
              Belum ada laporan terkirim
            </p>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Identitas Anda akan terisi otomatis saat menekan tombol Kirim Laporan TPG.
            </p>
            <button
              type="button"
              onClick={() => onStartNewReport(false)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#0A2A5E] hover:bg-[#153E82] px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
            >
              <FilePlus2 className="w-4 h-4" />
              Kirim Laporan Pertama
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {myReports.map((r) => {
              const aCnt = countTabAUploaded(r.tabA);
              const bCnt = countTabBUploaded(r.tabB[r.bulanLaporan]);
              return (
                <div
                  key={r.id}
                  className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-[#0A2A5E]">
                        {r.noRegistrasi}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span className="font-semibold text-slate-700">
                        {r.periode} {r.tahun} ({r.bulanLaporan})
                      </span>
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-500 tabular-nums">
                        {formatDateID(r.tanggalKirim, true)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1.5 tabular-nums">
                      Tab A:{' '}
                      <strong
                        className={
                          aCnt === 5 ? 'text-emerald-700' : 'text-red-700'
                        }
                      >
                        {aCnt}/5
                      </strong>{' '}
                      · Tab B ({r.bulanLaporan}):{' '}
                      <strong
                        className={
                          bCnt === 7 ? 'text-emerald-700' : 'text-red-700'
                        }
                      >
                        {bCnt}/7
                      </strong>
                    </p>
                    {r.catatanAdmin && (
                      <p className="text-xs text-slate-500 mt-1">
                        Catatan Admin: {r.catatanAdmin}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <FinalStatusBadge status={r.statusAkhir} />
                    <button
                      type="button"
                      onClick={() => onOpenReportStatus(r.nuptk, r.noRegistrasi)}
                      className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        r.statusAkhir === 'ditolak'
                          ? 'bg-red-600 hover:bg-red-700 text-white'
                          : 'border border-slate-300 bg-white hover:bg-slate-50 text-[#0A2A5E]'
                      }`}
                    >
                      {r.statusAkhir === 'ditolak'
                        ? 'Perbaiki & Upload Ulang'
                        : 'Lihat Detail'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
