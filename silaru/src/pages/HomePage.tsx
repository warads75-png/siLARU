import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  Megaphone,
  ShieldCheck,
  UploadCloud,
  Users,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Announcement,
  AppSettings,
  PageRoute,
  TeacherSubmission,
} from '../types/bindu';
import { HERO_IMAGE_URL, LEGAL_BASIS_TEXT } from '../data/constants';
import { computeLiveDistrictStats } from '../data/seed';
import { formatDateID } from '../utils/storage';
import { BrandLogo } from '../components/BrandLogo';

interface PublicHomeStats {
  totalGuru: number;
  sudahKumpul: number;
  belumKumpul: number;
  tidakLengkap: number;
  percentage: number;
}

interface HomePageProps {
  publicStats?: PublicHomeStats;
  submissions?: TeacherSubmission[];
  announcements: Announcement[];
  settings: AppSettings;
  isAdminLoggedIn: boolean;
  isTeacherLoggedIn: boolean;
  onNavigate: (route: PageRoute) => void;
}

interface CountdownState {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  expired: boolean;
}

function getCountdown(targetISO: string): CountdownState {
  const target = new Date(targetISO).getTime();
  const now = Date.now();
  const diff = target - now;
  if (Number.isNaN(target) || diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds, expired: false };
}

function formatNumID(n: number): string {
  return n.toLocaleString('id-ID');
}

export function HomePage({
  publicStats,
  submissions,
  announcements,
  settings,
  isAdminLoggedIn,
  isTeacherLoggedIn,
  onNavigate,
}: HomePageProps) {
  const [countdown, setCountdown] = useState<CountdownState>(() =>
    getCountdown(settings.batasKumpulISO)
  );
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  useEffect(() => {
    setCountdown(getCountdown(settings.batasKumpulISO));
    const timer = window.setInterval(() => {
      setCountdown(getCountdown(settings.batasKumpulISO));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [settings.batasKumpulISO]);

  const stats = publicStats ?? computeLiveDistrictStats(submissions ?? []);
  const pctFormatted = stats.percentage.toFixed(1).replace('.', ',');

  const sortedAnnouncements = [...announcements].sort((a, b) => {
    if (a.pinned && !b.pinned) return -1;
    if (!a.pinned && b.pinned) return 1;
    return b.tanggal.localeCompare(a.tanggal);
  });

  return (
    <div className="animate-fade-up">
      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-[#0A2A5E] text-white">
        {!heroImgFailed && (
          <img
            src={HERO_IMAGE_URL}
            alt="Pura di Kota Kupang, Nusa Tenggara Timur"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-[center_26%]"
          />
        )}
        {/* Measured navy transparent overlay scrim: strong contrast on left text, clear Pura architecture on right */}
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#071E45]/94 via-[#0A2A5E]/78 to-[#0A2A5E]/32"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#071E45]/82 via-transparent to-[#071E45]/30"
          aria-hidden="true"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-24 lg:py-28">
          <div className="max-w-3xl">
            <div className="flex items-center gap-3.5 mb-4">
              <BrandLogo size="md" />
              <p className="text-xs sm:text-[13px] font-medium text-[#F0D573] tracking-wide leading-snug">
                Bimbingan Masyarakat Hindu · Kantor Kementerian Agama Kota Kupang, NTT
              </p>
            </div>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[58px] font-extrabold tracking-tight text-white leading-[1.06] [text-wrap:balance]">
              Si LARU
            </h1>
            <p className="mt-2 font-display text-xl sm:text-2xl font-semibold text-[#F0D573] tracking-tight">
              Aplikasi Pelaporan Guru Kota Kupang
            </p>
            <p className="mt-4 text-base sm:text-lg text-white/90 leading-relaxed max-w-2xl">
              Kumpul, Verifikasi, dan Rekap Laporan Sertifikasi Guru TPG dalam 1 Sistem — Cepat, Rapi, Akuntabel.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() =>
                  onNavigate(isTeacherLoggedIn ? 'dashboard-guru' : 'login-guru')
                }
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#C9A227] hover:bg-[#B8921E] px-6 py-3.5 text-sm font-bold text-[#0A2A5E] shadow-[0_6px_20px_rgba(201,162,39,0.35)] transition-all hover:-translate-y-0.5 whitespace-nowrap cursor-pointer"
              >
                <Users className="w-4 h-4" />
                {isTeacherLoggedIn ? 'Dashboard Guru' : 'Login Guru'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onNavigate(isAdminLoggedIn ? 'admin' : 'login-admin')
                }
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white hover:bg-slate-100 px-6 py-3.5 text-sm font-semibold text-[#0A2A5E] shadow-sm transition-all hover:-translate-y-0.5 whitespace-nowrap cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-[#0A2A5E]" />
                {isAdminLoggedIn ? 'Dashboard Admin' : 'Login Admin'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('panduan')}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/50 hover:border-white hover:bg-white/10 px-6 py-3.5 text-sm font-semibold text-white transition-all whitespace-nowrap cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                Lihat Panduan
              </button>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-white/80">
              <button
                type="button"
                onClick={() =>
                  onNavigate(isTeacherLoggedIn ? 'kirim-laporan' : 'login-guru')
                }
                className="font-semibold text-[#F0D573] hover:text-white underline underline-offset-4 transition-colors cursor-pointer"
              >
                {isTeacherLoggedIn
                  ? 'Kirim Laporan TPG Sekarang →'
                  : 'Aktivasi Akun Guru Terdaftar →'}
              </button>
              <span aria-hidden="true" className="hidden sm:inline text-white/35">
                ·
              </span>
              <span>Dasar hukum: {LEGAL_BASIS_TEXT}</span>
            </div>
          </div>
        </div>
      </section>

      {/* LIVE STATS STRIP (4 CARDS + PROGRESS BAR) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-10 relative z-10">
        <div className="card-surface p-5 sm:p-7">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-5 border-b border-slate-100">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0A2A5E]">
                Statistik Pengumpulan Laporan TPG
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Data se-Kota Kupang · Periode {settings.periodeAktif} Tahun{' '}
                {settings.tahunAktif}
              </p>
            </div>
            <p className="text-xs font-semibold text-[#0A2A5E] tabular-nums">
              {pctFormatted}% Sudah Kumpul ({formatNumID(stats.sudahKumpul)} dari{' '}
              {formatNumID(stats.totalGuru)} guru)
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-5">
            <div className="rounded-xl bg-[#F6F8FB] border border-slate-200/80 p-5">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">Total Guru</span>
                <Users className="w-4.5 h-4.5 text-[#0A2A5E]" />
              </div>
              <p className="font-display text-3xl font-bold text-[#0A2A5E] tabular-nums mt-2.5">
                {formatNumID(stats.totalGuru)}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                SD, SMP, SMA &amp; SMK terdaftar
              </p>
            </div>

            <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 p-5">
              <div className="flex items-center justify-between text-emerald-800">
                <span className="text-xs font-medium">Sudah Kumpul</span>
                <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600" />
              </div>
              <p className="font-display text-3xl font-bold text-emerald-800 tabular-nums mt-2.5">
                {formatNumID(stats.sudahKumpul)}
              </p>
              <p className="text-xs text-emerald-700 mt-1 tabular-nums">
                {pctFormatted}% dari total penerima TPG
              </p>
            </div>

            <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 p-5">
              <div className="flex items-center justify-between text-amber-900">
                <span className="text-xs font-medium">Belum Kumpul</span>
                <Clock className="w-4.5 h-4.5 text-amber-600" />
              </div>
              <p className="font-display text-3xl font-bold text-amber-900 tabular-nums mt-2.5">
                {formatNumID(stats.belumKumpul)}
              </p>
              <p className="text-xs text-amber-800/85 mt-1 tabular-nums">
                {((stats.belumKumpul / stats.totalGuru) * 100)
                  .toFixed(1)
                  .replace('.', ',')}
                % menunggu pengiriman
              </p>
            </div>

            <div className="rounded-xl bg-red-50/70 border border-red-200/80 p-5">
              <div className="flex items-center justify-between text-red-900">
                <span className="text-xs font-medium">
                  Berkas Tidak Lengkap
                </span>
                <AlertTriangle className="w-4.5 h-4.5 text-red-600" />
              </div>
              <p className="font-display text-3xl font-bold text-red-800 tabular-nums mt-2.5">
                {formatNumID(stats.tidakLengkap)}
              </p>
              <p className="text-xs text-red-700/90 mt-1 tabular-nums">
                Perlu perbaikan / lengkapi ulang
              </p>
            </div>
          </div>

          {/* Progress bar */}
          <div className="mt-6">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-semibold text-[#0A2A5E]">
                Progres Pengumpulan Kota Kupang
              </span>
              <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                {pctFormatted}% Sudah Kumpul
              </span>
            </div>
            <div className="w-full h-3.5 rounded-full bg-slate-100 overflow-hidden border border-slate-200">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#0A2A5E] via-[#15428A] to-[#C9A227] transition-all duration-500"
                style={{ width: `${Math.min(100, stats.percentage)}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* ACTIVE PERIOD COUNTDOWN CARD */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        <div className="rounded-[16px] bg-[#FEF8E2] border border-[#E5CA72] p-6 sm:p-7 shadow-[0_2px_12px_rgba(201,162,39,0.09)]">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-[#C9A227] text-[#0A2A5E] flex items-center justify-center shrink-0">
                <CalendarClock className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#8A6A08]">
                  Informasi Periode Aktif
                </p>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0A2A5E] mt-0.5">
                  Periode Aktif {settings.periodeAktif} Tahun{' '}
                  {settings.tahunAktif}
                </h2>
                <p className="text-sm text-[#4A3A08] mt-1">
                  Batas Kumpul:{' '}
                  <strong className="font-semibold text-[#0A2A5E]">
                    {settings.batasKumpulLabel}
                  </strong>
                </p>
              </div>
            </div>

            <div className="shrink-0">
              <p className="text-xs font-semibold text-[#8A6A08] mb-2 lg:text-right">
                {countdown.expired
                  ? 'Batas waktu pengumpulan telah berakhir'
                  : 'Sisa Waktu Pengumpulan (WITA)'}
              </p>
              <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
                {[
                  { label: 'Hari', val: countdown.days },
                  { label: 'Jam', val: countdown.hours },
                  { label: 'Menit', val: countdown.minutes },
                  { label: 'Detik', val: countdown.seconds },
                ].map((unit) => (
                  <div
                    key={unit.label}
                    className="min-w-[66px] sm:min-w-[74px] rounded-xl bg-white border border-[#E5CA72] px-3 py-2.5 text-center"
                  >
                    <span className="block font-mono text-xl sm:text-2xl font-bold text-[#0A2A5E] tabular-nums leading-none">
                      {String(unit.val).padStart(2, '0')}
                    </span>
                    <span className="block text-[11px] font-medium text-slate-600 mt-1">
                      {unit.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ALUR 3 LANGKAH */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
          <div>
            <p className="text-xs font-semibold text-[#9A7A14]">
              Mekanisme Pelaporan
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A2A5E] mt-1">
              Alur 3 Langkah Pelaporan TPG
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('cek-status')}
            className="text-sm font-semibold text-[#0A2A5E] hover:text-[#9A7A14] inline-flex items-center gap-1.5 transition-colors cursor-pointer self-start sm:self-auto"
          >
            Sudah kirim? Cek status berkas
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              step: '01',
              icon: UploadCloud,
              title: 'Guru Upload Berkas',
              desc: 'Lengkapi identitas guru, unggah 5 berkas Tab A (awal tahun/semester) dan 7 berkas Tab B (bulanan) berformat PDF/JPG maksimal 5 MB per berkas.',
            },
            {
              step: '02',
              icon: ClipboardCheck,
              title: 'Admin Verifikasi Per Berkas',
              desc: 'Tim verifikator Bimbingan Masyarakat Hindu Kemenag Kota Kupang memeriksa setiap dokumen satu per satu. Jika ada yang ditolak, guru cukup mengunggah ulang berkas terkait.',
            },
            {
              step: '03',
              icon: FileSpreadsheet,
              title: 'Rekap Otomatis ke Kemenag',
              desc: 'Laporan yang telah disetujui langsung terekap otomatis per kecamatan dan sekolah, siap diekspor ke Excel (.xlsx), PDF, maupun arsip ZIP.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="card-surface p-6 sm:p-7 flex flex-col justify-between hover:border-[#C9A227]/70 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div className="w-12 h-12 rounded-xl bg-[#0A2A5E] text-[#F0D573] flex items-center justify-center">
                      <Icon className="w-5.5 h-5.5" />
                    </div>
                    <span className="font-display text-2xl font-bold text-slate-200 tabular-nums">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#0A2A5E]">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed mt-2.5">
                    {item.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* PENGUMUMAN DARI ADMIN */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-14 mb-16">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0A2A5E]/8 text-[#0A2A5E] flex items-center justify-center">
              <Megaphone className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-[#0A2A5E]">
                Pengumuman Resmi Admin
              </h2>
              <p className="text-xs text-slate-500">
                Informasi terbaru seputar jadwal dan ketentuan pelaporan TPG Kota Kupang
              </p>
            </div>
          </div>
        </div>

        {sortedAnnouncements.length === 0 ? (
          <div className="card-surface p-8 text-center text-sm text-slate-500">
            Belum ada pengumuman aktif saat ini.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {sortedAnnouncements.map((ann) => (
              <article
                key={ann.id}
                className={`card-surface p-6 flex flex-col justify-between ${
                  ann.pinned ? 'bg-[#FDFBF4] border-[#E5CA72]' : ''
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span
                      className={`font-semibold ${
                        ann.kategori === 'Penting'
                          ? 'text-red-700'
                          : ann.kategori === 'Jadwal'
                            ? 'text-[#9A7A14]'
                            : 'text-[#0A2A5E]'
                      }`}
                    >
                      {ann.kategori}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {formatDateID(ann.tanggal)}
                    </span>
                    {ann.pinned && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#9A7A14]">
                          Disematkan
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display text-base font-bold text-[#0A2A5E] mt-2.5 leading-snug">
                    {ann.judul}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed mt-2.5">
                    {ann.isi}
                  </p>
                </div>
                <p className="text-[11px] text-slate-400 mt-5 pt-3 border-t border-slate-100">
                  {ann.penulis}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
