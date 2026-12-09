import { X } from 'lucide-react';
import { useState } from 'react';
import { AppSettings, PageRoute } from '../types/bindu';
import { LEGAL_BASIS_TEXT } from '../data/constants';
import { BrandLogo } from './BrandLogo';

interface FooterProps {
  settings: AppSettings;
  onNavigate: (route: PageRoute) => void;
}

export function Footer({ settings, onNavigate }: FooterProps) {
  const [modal, setModal] = useState<'privacy' | 'help' | null>(null);

  return (
    <>
      <footer className="bg-[#0A2A5E] text-white border-t border-white/10 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-7 border-b border-white/12">
            <div className="flex items-start sm:items-center gap-3.5">
              <BrandLogo size="md" />
              <div>
                <p className="font-display font-bold text-base tracking-tight text-white">
                  Si LARU — Aplikasi Pelaporan Guru Kota Kupang
                </p>
                <p className="text-xs text-white/75 mt-0.5">
                  Bimbingan Masyarakat Hindu · Kantor Kementerian Agama Kota Kupang, NTT
                </p>
                <p className="text-[11px] text-white/55 mt-1">
                  Dasar Hukum: {LEGAL_BASIS_TEXT}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-white/80">
              <button
                type="button"
                onClick={() => onNavigate('beranda')}
                className="hover:text-[#F0D573] transition-colors cursor-pointer"
              >
                Beranda
              </button>
              <button
                type="button"
                onClick={() => onNavigate('kirim-laporan')}
                className="hover:text-[#F0D573] transition-colors cursor-pointer"
              >
                Kirim Laporan
              </button>
              <button
                type="button"
                onClick={() => onNavigate('cek-status')}
                className="hover:text-[#F0D573] transition-colors cursor-pointer"
              >
                Cek Status
              </button>
              <button
                type="button"
                onClick={() => onNavigate('panduan')}
                className="hover:text-[#F0D573] transition-colors cursor-pointer"
              >
                Panduan
              </button>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-white/65">
            <p>
              © 2026 Si LARU — Aplikasi Pelaporan Guru Kota Kupang. Bimbingan Masyarakat Hindu, Kementerian Agama Kota Kupang. Hak cipta dilindungi.
            </p>
            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={() => setModal('privacy')}
                className="hover:text-white underline-offset-4 hover:underline transition-colors cursor-pointer"
              >
                Kebijakan Privasi
              </button>
              <button
                type="button"
                onClick={() => setModal('help')}
                className="hover:text-white underline-offset-4 hover:underline transition-colors cursor-pointer"
              >
                Bantuan
              </button>
            </div>
          </div>
        </div>
      </footer>

      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#071E45]/65 p-4"
          onClick={() => setModal(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-lg rounded-[16px] bg-white p-6 shadow-2xl border border-slate-200 animate-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-200">
              <h3 className="font-display text-base font-bold text-[#0A2A5E]">
                {modal === 'privacy'
                  ? 'Kebijakan Privasi Si LARU Kota Kupang'
                  : 'Pusat Bantuan Si LARU Kota Kupang'}
              </h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modal === 'privacy' ? (
              <div className="mt-4 space-y-3 text-sm text-slate-600 leading-relaxed">
                <p>
                  Seluruh data identitas guru (Nama, NIP, NUPTK, NRG, Nomor Sertifikat Pendidik) serta dokumen pendukung sertifikasi hanya digunakan untuk keperluan verifikasi dan rekapitulasi Tunjangan Profesi Guru (TPG) di lingkungan Bimbingan Masyarakat Hindu, Kantor Kementerian Agama Kota Kupang.
                </p>
                <p>
                  Seluruh data akun guru dan arsip dokumen tersimpan pada server terintegrasi Si LARU Kota Kupang dengan pembatasan akses berbasis akun masing-masing guru dan Administrator resmi.
                </p>
                <p>
                  Guru hanya dapat melihat dan mengubah data serta laporan miliknya sendiri. Pengelolaan master akun dan verifikasi berkas dilakukan oleh Administrator Bimas Hindu Kemenag Kota Kupang.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-3 text-sm text-slate-600 leading-relaxed">
                <p>
                  Mengalami kendala saat mengunggah berkas PDF/JPG atau mengecek status verifikasi? Hubungi tim Admin Si LARU (Bimbingan Masyarakat Hindu) Kemenag Kota Kupang pada jam kerja (Senin–Jumat, 08.00–16.00 WITA):
                </p>
                <div className="rounded-xl bg-[#F6F8FB] border border-slate-200 p-4 space-y-1.5 text-xs">
                  <p>
                    <span className="font-semibold text-[#0A2A5E]">WhatsApp:</span>{' '}
                    <span className="font-mono">{settings.kontakWA}</span>
                  </p>
                  <p>
                    <span className="font-semibold text-[#0A2A5E]">Email:</span>{' '}
                    <span className="font-mono">{settings.kontakEmail}</span>
                  </p>
                  <p>
                    <span className="font-semibold text-[#0A2A5E]">Alamat:</span>{' '}
                    {settings.alamatDinas}
                  </p>
                </div>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setModal(null);
                      onNavigate('panduan');
                    }}
                    className="rounded-lg bg-[#0A2A5E] hover:bg-[#153E82] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    Buka Halaman Panduan Lengkap
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
