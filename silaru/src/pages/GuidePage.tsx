import {
  CheckSquare,
  ChevronDown,
  ClipboardCheck,
  Copy,
  FileDown,
  FileSearch,
  FolderUp,
  LogIn,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  SearchCheck,
  Send,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useState } from 'react';
import { AppSettings, ToastType } from '../types/bindu';
import { GUIDE_DESK_IMAGE_URL, LEGAL_BASIS_TEXT } from '../data/constants';

interface GuidePageProps {
  settings: AppSettings;
  onToast: (type: ToastType, title: string, message?: string) => void;
}

const TEACHER_STEPS = [
  {
    num: '1',
    icon: UserPlus,
    title: 'Isi Data Identitas Guru',
    desc: 'Buka menu Kirim Laporan, lengkapi Nama, NIP 16 digit, NUPTK 16 digit, NRG, No. Sertifikat Pendidik, kontak WA/Email, sekolah, kecamatan, serta periode laporan.',
  },
  {
    num: '2',
    icon: FolderUp,
    title: 'Unggah 5 Berkas Tab A',
    desc: 'Siapkan berkas awal tahun/semester (A1–A5) format PDF atau JPG maksimal 5 MB per berkas. Pastikan seluruh dokumen terbaca jelas dan dilegalisir sesuai ketentuan.',
  },
  {
    num: '3',
    icon: CheckSquare,
    title: 'Pilih Bulan & Unggah Tab B',
    desc: 'Pada Tab B, pilih bulan laporan lalu unggah 7 berkas pencairan rutin (B1–B7), termasuk SKBK bertanda tangan dan e-Statement BRImo PDF.',
  },
  {
    num: '4',
    icon: FileSearch,
    title: 'Periksa Progres & Pratinjau',
    desc: 'Pastikan indikator Tab A menunjukkan 5/5 LENGKAP dan Tab B bulan berjalan 7/7 LENGKAP. Gunakan tombol Lihat File untuk mengecek ulang dokumen.',
  },
  {
    num: '5',
    icon: Send,
    title: 'Konfirmasi & Kirim Laporan',
    desc: 'Centang pernyataan keaslian data pada Langkah 3, lalu klik KIRIM LAPORAN. Simpan Nomor Registrasi (contoh: SILARU/2026/TW4/001) yang tampil.',
  },
  {
    num: '6',
    icon: SearchCheck,
    title: 'Pantau Status & Perbaikan',
    desc: 'Gunakan menu Cek Status dengan NUPTK dan Nomor Registrasi. Jika ada berkas ditolak, cukup unggah ulang berkas yang ditolak saja.',
  },
];

const ADMIN_STEPS = [
  {
    num: '1',
    icon: LogIn,
    title: 'Masuk Dashboard Admin',
    desc: 'Klik Login Admin di pojok kanan atas menggunakan akun resmi verifikator Bimbingan Masyarakat Hindu Kemenag Kota Kupang.',
  },
  {
    num: '2',
    icon: ClipboardCheck,
    title: 'Pantau Antrean & Notifikasi',
    desc: 'Cek ikon lonceng notifikasi untuk melihat laporan guru yang baru masuk hari ini, atau filter tabel berdasarkan kecamatan, sekolah, dan status.',
  },
  {
    num: '3',
    icon: FileSearch,
    title: 'Verifikasi Per Berkas',
    desc: 'Buka detail guru, klik Lihat File pada setiap dokumen Tab A (5 berkas) dan Tab B (7 berkas), lalu tandai Valid atau Tidak Valid.',
  },
  {
    num: '4',
    icon: MessageSquare,
    title: 'Beri Alasan & Simpan Keputusan',
    desc: 'Jika ada 1 saja berkas Tidak Valid, wajib tuliskan alasan penolakan yang jelas. Klik Simpan Verifikasi untuk mencatat riwayat audit.',
  },
  {
    num: '5',
    icon: FileDown,
    title: 'Ekspor Rekap & Reminder WA',
    desc: 'Unduh rekapitulasi resmi ke Excel (.xlsx), PDF, atau arsip berkas ZIP. Kirim pengingat WhatsApp ke guru yang belum mengumpulkan.',
  },
];

const FAQS = [
  {
    q: 'Apa itu TPG?',
    a: 'Tunjangan Profesi Guru (TPG) adalah tunjangan yang diberikan kepada guru yang telah memiliki Sertifikat Pendidik dan Nomor Registrasi Guru (NRG) yang valid serta memenuhi beban kerja dan persyaratan administrasi sesuai peraturan perundang-undangan.',
  },
  {
    q: 'Berkas apa saja yang wajib dikumpulkan?',
    a: `Berdasarkan ${LEGAL_BASIS_TEXT}, berkas terbagi dua: Tab A (5 berkas dikumpulkan 1× di awal tahun/semester atau saat ada perubahan data: A1–A5) dan Tab B (7 berkas rutin wajib setiap bulan: B1–B7). Format yang diterima adalah PDF, JPG, atau PNG dengan ukuran maksimal 5 MB per berkas.`,
  },
  {
    q: 'Bagaimana jika berkas saya ditolak oleh Admin?',
    a: 'Anda tidak perlu mengisi formulir dari awal atau mengunggah ulang seluruh 12 berkas. Buka menu Cek Status, masukkan NUPTK dan Nomor Registrasi, baca alasan penolakan dari Admin pada berkas yang ditandai merah, lalu klik tombol Upload Ulang Berkas Ini dan kirim perbaikan.',
  },
  {
    q: 'Bagaimana cara upload BRImo e-Statement (Bukti Transaksi Masuk SPAN - B7)?',
    a: 'Buka aplikasi BRImo di ponsel Anda → pilih menu Mutasi → pilih tab e-Statement / Buat e-Statement → pilih rentang bulan yang dilaporkan → pilih Type Document: PDF → ketuk Buat e-Statement → setelah selesai, unduh file PDF tersebut dan unggah langsung pada kartu B7. Jangan mengunggah tangkapan layar (screenshot).',
  },
  {
    q: 'Apakah saya harus mengunggah ulang Tab A setiap bulan?',
    a: 'Tidak. Berkas Tab A (A1 Validitas Data, A2 Sertifikat & Ijazah, A3 SK Kepegawaian, A4 Data Pembayaran, A5 Khusus SKMT) cukup dikumpulkan sekali di awal tahun atau semester, kecuali terdapat perubahan data seperti kenaikan pangkat, KGB baru, atau pergantian rekening aktif.',
  },
];

export function GuidePage({ settings, onToast }: GuidePageProps) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const [imgFailed, setImgFailed] = useState(false);

  const handleCopy = (label: string, text: string) => {
    navigator.clipboard?.writeText(text).then(
      () => onToast('success', `${label} disalin`, text),
      () => onToast('info', label, text)
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 animate-fade-up">
      {/* Intro Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch mb-12">
        <div className="lg:col-span-7 flex flex-col justify-center">
          <p className="text-xs font-semibold text-[#9A7A14]">
            Dokumentasi &amp; Bantuan
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0A2A5E] mt-1.5 [text-wrap:balance]">
            Panduan Penggunaan Si LARU Kota Kupang
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed mt-3.5 max-w-2xl">
            Ikuti panduan langkah demi langkah berikut untuk memastikan laporan sertifikasi guru (TPG) Anda lengkap, sah, dan cepat diverifikasi oleh Bimbingan Masyarakat Hindu, Kantor Kementerian Agama Kota Kupang.
          </p>
          <p className="text-xs text-slate-500 mt-4 pt-4 border-t border-slate-200">
            <strong className="text-[#0A2A5E]">Dasar Hukum:</strong>{' '}
            {LEGAL_BASIS_TEXT}
          </p>
        </div>

        <div className="lg:col-span-5">
          <div className="relative rounded-[16px] overflow-hidden border border-slate-200 bg-[#0A2A5E] h-56 lg:h-full min-h-[220px]">
            {!imgFailed ? (
              <img
                src={GUIDE_DESK_IMAGE_URL}
                alt="Meja kerja verifikasi administrasi pendidikan Kota Kupang"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-6 text-white/80 text-sm">
                <UserCheck className="w-8 h-8 mr-2 text-[#C9A227]" />
                Layanan Verifikasi TPG Kota Kupang
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 6 Langkah Guru */}
      <section className="mb-14">
        <div className="mb-6">
          <p className="text-xs font-semibold text-[#9A7A14]">Untuk Guru</p>
          <h2 className="font-display text-2xl font-bold text-[#0A2A5E] mt-0.5">
            6 Langkah Cara Guru Kirim Laporan di Si LARU
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {TEACHER_STEPS.map((s) => {
            const Icon = s.icon;
            return (
              <div key={s.num} className="card-surface p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-11 h-11 rounded-xl bg-[#0A2A5E] text-[#F0D573] flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="font-display text-xl font-bold text-slate-200 tabular-nums">
                    0{s.num}
                  </span>
                </div>
                <h3 className="font-display text-base font-bold text-[#0A2A5E]">
                  {s.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed mt-2">
                  {s.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5 Langkah Admin */}
      <section className="mb-14">
        <div className="mb-6">
          <p className="text-xs font-semibold text-[#9A7A14]">
            Untuk Tim Verifikator
          </p>
          <h2 className="font-display text-2xl font-bold text-[#0A2A5E] mt-0.5">
            5 Langkah Cara Admin Verifikasi Laporan
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {ADMIN_STEPS.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.num}
                className="card-surface p-5 bg-white flex flex-col"
              >
                <div className="flex items-center justify-between mb-3.5">
                  <div className="w-10 h-10 rounded-xl bg-[#FEF8E2] border border-[#E5CA72] text-[#0A2A5E] flex items-center justify-center">
                    <Icon className="w-4.5 h-4.5" />
                  </div>
                  <span className="font-mono text-xs font-bold text-[#9A7A14]">
                    Langkah {s.num}
                  </span>
                </div>
                <h3 className="font-display text-sm font-bold text-[#0A2A5E]">
                  {s.title}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed mt-2">
                  {s.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* FAQ + Contact Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-7">
          <h2 className="font-display text-2xl font-bold text-[#0A2A5E] mb-5">
            Pertanyaan yang Sering Diajukan (FAQ)
          </h2>
          <div className="space-y-3">
            {FAQS.map((faq, idx) => {
              const isOpen = openIdx === idx;
              return (
                <div
                  key={faq.q}
                  className="card-surface overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setOpenIdx(isOpen ? null : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-slate-50/80 transition-colors"
                    aria-expanded={isOpen}
                  >
                    <span className="font-display text-sm font-semibold text-[#0A2A5E]">
                      {faq.q}
                    </span>
                    <ChevronDown
                      className={`w-4.5 h-4.5 text-slate-500 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#0A2A5E]' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-5 pt-1 text-sm text-slate-600 leading-relaxed border-t border-slate-100">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <aside className="lg:col-span-5">
          <div className="rounded-[16px] bg-[#0A2A5E] text-white p-6 sm:p-7 shadow-[0_6px_24px_rgba(10,42,94,0.16)]">
            <p className="text-xs font-semibold text-[#F0D573]">
              Layanan Helpdesk Resmi
            </p>
            <h2 className="font-display text-xl font-bold mt-1">
              Kontak Admin Si LARU Kota Kupang
            </h2>
            <p className="text-xs text-white/75 mt-2 leading-relaxed">
              Jam layanan verifikasi &amp; konsultasi: Senin – Jumat, pukul 08.00 – 16.00 WITA.
            </p>

            <div className="mt-6 space-y-4">
              <div className="rounded-xl bg-white/8 border border-white/15 p-4 flex items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <Phone className="w-4.5 h-4.5 text-[#F0D573] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-[11px] text-white/65">WhatsApp Admin</p>
                    <p className="font-mono text-sm font-semibold text-white truncate">
                      {settings.kontakWA}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('Nomor WhatsApp', settings.kontakWA)}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
                  aria-label="Salin nomor WhatsApp"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="rounded-xl bg-white/8 border border-white/15 p-4 flex items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <Mail className="w-4.5 h-4.5 text-[#F0D573] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-[11px] text-white/65">Email Resmi</p>
                    <p className="font-mono text-sm font-semibold text-white truncate">
                      {settings.kontakEmail}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('Email Resmi', settings.kontakEmail)}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
                  aria-label="Salin email resmi"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="rounded-xl bg-white/8 border border-white/15 p-4 flex items-start gap-3">
                <MapPin className="w-4.5 h-4.5 text-[#F0D573] shrink-0 mt-0.5" />
                <div>
                  <p className="text-[11px] text-white/65">Alamat Kantor</p>
                  <p className="text-sm text-white/95 leading-snug mt-0.5">
                    {settings.alamatDinas}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
