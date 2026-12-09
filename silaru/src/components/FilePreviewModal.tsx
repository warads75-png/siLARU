import { Download, FileText, ShieldCheck, X } from 'lucide-react';
import { useEffect } from 'react';
import { PreviewFilePayload } from '../types/bindu';
import { LEGAL_BASIS_TEXT } from '../data/constants';
import { formatDateID, formatFileSize } from '../utils/storage';
import { DocStatusBadge } from './StatusBadge';
import { BrandLogo } from './BrandLogo';

interface FilePreviewModalProps {
  file: PreviewFilePayload | null;
  onClose: () => void;
}

export function FilePreviewModal({ file, onClose }: FilePreviewModalProps) {
  useEffect(() => {
    if (!file) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [file, onClose]);

  if (!file) return null;

  const isImage =
    Boolean(file.dataUrl) &&
    (file.fileType?.startsWith('image/') ||
      /\.(png|jpe?g|webp)$/i.test(file.fileName));
  const isPdf =
    Boolean(file.dataUrl) &&
    (file.fileType === 'application/pdf' || /\.pdf$/i.test(file.fileName));

  const handleDownload = () => {
    if (file.dataUrl) {
      const a = document.createElement('a');
      a.href = file.dataUrl;
      a.download = file.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }
    const text = [
      'LEMBAR PRATINJAU BERKAS — Si LARU (APLIKASI PELAPORAN GURU KOTA KUPANG)',
      'Bimbingan Masyarakat Hindu · Kantor Kementerian Agama Kota Kupang, NTT',
      `Dasar: ${LEGAL_BASIS_TEXT}`,
      '--------------------------------------------------',
      `Kode Berkas : ${file.code} — ${file.title}`,
      file.monthLabel ? `Bulan       : ${file.monthLabel}` : '',
      `Nama File   : ${file.fileName}`,
      `Ukuran      : ${formatFileSize(file.fileSize)}`,
      file.ownerName ? `Nama Guru   : ${file.ownerName}` : '',
      file.ownerNuptk ? `NUPTK       : ${file.ownerNuptk}` : '',
      file.ownerSchool ? `Sekolah     : ${file.ownerSchool}` : '',
      file.ownerRegNo ? `No Reg      : ${file.ownerRegNo}` : '',
      file.uploadedAt ? `Diunggah    : ${formatDateID(file.uploadedAt, true)}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${file.fileName}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#071E45]/70 backdrop-blur-[2px] p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Pratinjau ${file.fileName}`}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-[16px] bg-white shadow-2xl border border-slate-200 overflow-hidden animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 bg-[#0A2A5E] text-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#C9A227]/20 border border-[#C9A227]/40 flex items-center justify-center shrink-0">
              <FileText className="w-4.5 h-4.5 text-[#E5C760]" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate">
                {file.code}. {file.title}
                {file.monthLabel ? ` — ${file.monthLabel}` : ''}
              </p>
              <p className="text-xs text-white/75 truncate font-mono">
                {file.fileName} · {formatFileSize(file.fileSize)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-medium text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
              aria-label="Tutup pratinjau"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Viewer body */}
        <div className="flex-1 overflow-y-auto bg-[#EEF2F7] p-5">
          {isImage && file.dataUrl ? (
            <div className="bg-white rounded-xl p-3 border border-slate-200 flex items-center justify-center">
              <img
                src={file.dataUrl}
                alt={file.fileName}
                referrerPolicy="no-referrer"
                className="max-h-[64vh] w-auto object-contain rounded-lg"
              />
            </div>
          ) : isPdf && file.dataUrl ? (
            <div className="bg-white rounded-xl overflow-hidden border border-slate-200 h-[65vh]">
              <iframe
                src={file.dataUrl}
                title={file.fileName}
                className="w-full h-full border-0"
              />
            </div>
          ) : (
            /* Authentic facsimile sheet for seeded demo files or >1.5MB local files */
            <div className="max-w-xl mx-auto bg-white rounded-xl border border-slate-300 shadow-sm p-7 sm:p-9 text-[#0F1E36]">
              <div className="flex items-start justify-between gap-4 pb-5 border-b-2 border-[#0A2A5E]">
                <div className="flex items-center gap-3">
                  <BrandLogo size="sm" />
                  <div>
                    <p className="text-[11px] font-semibold tracking-wide text-[#0A2A5E]">
                      KEMENTERIAN AGAMA REPUBLIK INDONESIA
                    </p>
                    <p className="text-sm font-bold text-[#0A2A5E] mt-0.5">
                      KANTOR KEMENTERIAN AGAMA KOTA KUPANG
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Si LARU — Aplikasi Pelaporan Guru Kota Kupang · Bimas Hindu, NTT
                    </p>
                  </div>
                </div>
                {file.status && <DocStatusBadge status={file.status} />}
              </div>

              <div className="mt-6 text-center">
                <p className="text-xs font-medium text-slate-500">
                  ARSIP DIGITAL BERKAS SERTIFIKASI GURU (TPG)
                </p>
                <h3 className="text-lg font-bold text-[#0A2A5E] mt-1">
                  {file.code}. {file.title}
                </h3>
                {file.monthLabel && (
                  <p className="text-xs font-semibold text-[#9A7A14] mt-1">
                    Periode Bulan: {file.monthLabel} 2026
                  </p>
                )}
              </div>

              <div className="mt-6 rounded-lg bg-[#F6F8FB] border border-slate-200 p-4 space-y-2.5 text-xs">
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">Nama Berkas</span>
                  <span className="font-mono font-medium text-slate-800 text-right break-all">
                    {file.fileName}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">Ukuran File</span>
                  <span className="font-mono tabular-nums text-slate-800">
                    {formatFileSize(file.fileSize)}
                  </span>
                </div>
                {file.ownerName && (
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Nama Pendidik</span>
                    <span className="font-semibold text-slate-800 text-right">
                      {file.ownerName}
                    </span>
                  </div>
                )}
                {file.ownerNuptk && (
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">NUPTK</span>
                    <span className="font-mono tabular-nums text-slate-800">
                      {file.ownerNuptk}
                    </span>
                  </div>
                )}
                {file.ownerSchool && (
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Satuan Pendidikan</span>
                    <span className="text-slate-800 text-right">
                      {file.ownerSchool}
                    </span>
                  </div>
                )}
                {file.ownerRegNo && (
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Nomor Registrasi</span>
                    <span className="font-mono text-[#0A2A5E] font-semibold">
                      {file.ownerRegNo}
                    </span>
                  </div>
                )}
                {file.uploadedAt && (
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Waktu Unggah</span>
                    <span className="tabular-nums text-slate-800">
                      {formatDateID(file.uploadedAt, true)}
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-6 space-y-2.5">
                <div className="h-2.5 bg-slate-100 rounded w-full" />
                <div className="h-2.5 bg-slate-100 rounded w-11/12" />
                <div className="h-2.5 bg-slate-100 rounded w-10/12" />
                <div className="h-2.5 bg-slate-100 rounded w-9/12" />
              </div>

              <div className="mt-7 pt-4 border-t border-slate-200 flex items-center justify-between gap-4 text-[11px] text-slate-500">
                <div className="flex items-center gap-1.5 text-emerald-700 font-medium">
                  <ShieldCheck className="w-4 h-4" />
                  Terdaftar pada sistem Si LARU Kota Kupang
                </div>
                <span className="text-right">
                  Dasar: Kepdirjen No. 4 Tahun 2026
                </span>
              </div>
              <p className="mt-3 text-[11px] text-slate-500 bg-amber-50 border border-amber-200/80 rounded-lg px-3 py-2">
                Catatan: Untuk data contoh demo atau berkas berukuran &gt;1,5 MB, pratinjau ditampilkan sebagai lembar metadata arsip. Unggah file PDF/JPG baru (&le;1,5 MB) untuk melihat pratinjau visual asli secara langsung.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
