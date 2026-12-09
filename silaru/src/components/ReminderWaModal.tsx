import { Check, Copy, MessageCircle, X } from 'lucide-react';
import { useState } from 'react';
import { AppSettings, TeacherSubmission, ToastType } from '../types/bindu';
import { finalStatusLabel } from '../utils/storage';

interface ReminderWaModalProps {
  open: boolean;
  onClose: () => void;
  submissions: TeacherSubmission[];
  settings: AppSettings;
  onToast: (type: ToastType, title: string, message?: string) => void;
}

export function ReminderWaModal({
  open,
  onClose,
  submissions,
  settings,
  onToast,
}: ReminderWaModalProps) {
  const [template, setTemplate] = useState(settings.templateReminderWA);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!open) return null;

  const targetTeachers = submissions.filter(
    (s) => s.statusAkhir === 'belum_lengkap' || s.statusAkhir === 'ditolak'
  );

  const buildPersonalMessage = (t: TeacherSubmission) =>
    template
      .replace(/\{NAMA\}/g, t.nama)
      .replace(/\{SEKOLAH\}/g, t.sekolah)
      .replace(/\{PERIODE\}/g, settings.periodeAktif)
      .replace(/\{TAHUN\}/g, settings.tahunAktif)
      .replace(/\{BATAS\}/g, settings.batasKumpulLabel)
      .replace(/\{STATUS\}/g, finalStatusLabel(t.statusAkhir));

  const copyText = (id: string, text: string, label: string) => {
    navigator.clipboard?.writeText(text).then(
      () => {
        setCopiedId(id);
        onToast('success', `${label} disalin`, 'Siap ditempel ke WhatsApp.');
        setTimeout(() => setCopiedId(null), 1800);
      },
      () => onToast('warning', 'Gagal menyalin otomatis', 'Salin manual teks pada kotak.')
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#071E45]/70 backdrop-blur-[2px] p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Kirim Reminder WA"
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-[16px] bg-white shadow-2xl border border-slate-200 overflow-hidden animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 px-6 py-4 bg-[#0A2A5E] text-white">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center">
              <MessageCircle className="w-4.5 h-4.5 text-emerald-300" />
            </div>
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold">
                Kirim Reminder WA — Guru Belum Kumpul / Perlu Perbaikan
              </h3>
              <p className="text-xs text-white/75">
                {targetTeachers.length} guru terdeteksi dalam daftar prioritas pengingat
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-[#0A2A5E]">
                Template Pesan WhatsApp (dapat diubah)
              </label>
              <button
                type="button"
                onClick={() =>
                  copyText('template', template, 'Template pesan WA')
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                {copiedId === 'template' ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedId === 'template' ? 'Tersalin' : 'Copy Template'}
              </button>
            </div>
            <textarea
              rows={6}
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 p-3.5 text-xs leading-relaxed text-slate-800 focus:border-[#0A2A5E] focus:ring-2 focus:ring-[#0A2A5E]/15"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Variabel otomatis:{' '}
              <code className="font-mono bg-slate-100 px-1 rounded">{'{NAMA}'}</code>{' '}
              <code className="font-mono bg-slate-100 px-1 rounded">{'{SEKOLAH}'}</code>{' '}
              <code className="font-mono bg-slate-100 px-1 rounded">{'{PERIODE}'}</code>{' '}
              <code className="font-mono bg-slate-100 px-1 rounded">{'{TAHUN}'}</code>{' '}
              <code className="font-mono bg-slate-100 px-1 rounded">{'{BATAS}'}</code>{' '}
              <code className="font-mono bg-slate-100 px-1 rounded">{'{STATUS}'}</code>
            </p>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-display text-sm font-bold text-[#0A2A5E]">
                Daftar Guru Prioritas Pengingat ({targetTeachers.length})
              </h4>
              {targetTeachers.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const numbers = targetTeachers.map((t) => `${t.nama} (${t.noHp})`).join('\n');
                    copyText('all-nums', numbers, 'Daftar nomor WA');
                  }}
                  className="text-xs font-semibold text-[#0A2A5E] hover:underline cursor-pointer"
                >
                  Salin Semua Nomor WA
                </button>
              )}
            </div>

            {targetTeachers.length === 0 ? (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-xs text-emerald-800">
                Semua guru pada tabel data telah mengumpulkan berkas tanpa status ditolak atau belum lengkap.
              </div>
            ) : (
              <div className="space-y-2.5">
                {targetTeachers.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl border border-slate-200 bg-[#F6F8FB] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0A2A5E] truncate">
                        {t.nama}
                      </p>
                      <p className="text-[11px] text-slate-600 truncate">
                        {t.sekolah} · Kec. {t.kecamatan} ·{' '}
                        <span className="font-mono">{t.noHp}</span>
                      </p>
                      <p className="text-[11px] text-red-700 font-medium mt-0.5">
                        Status: {finalStatusLabel(t.statusAkhir)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          t.id,
                          buildPersonalMessage(t),
                          `Pesan untuk ${t.nama}`
                        )
                      }
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      {copiedId === t.id ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedId === t.id ? 'Pesan Disalin' : 'Salin Pesan'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
