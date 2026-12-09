import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { TeacherAccount, ToastType } from '../types/bindu';
import {
  downloadTeacherImportTemplate,
  ParsedTeacherRow,
  parseTeacherImportFile,
} from '../utils/teacherImport';

interface ImportTeachersModalProps {
  open: boolean;
  onClose: () => void;
  existingAccounts: TeacherAccount[];
  onConfirmImport: (
    rows: ParsedTeacherRow[],
    options: {
      duplicateMode: 'skip' | 'update';
      createTrackingRows: boolean;
    }
  ) => void;
  onToast: (type: ToastType, title: string, message?: string) => void;
}

export function ImportTeachersModal({
  open,
  onClose,
  existingAccounts,
  onConfirmImport,
  onToast,
}: ImportTeachersModalProps) {
  const [fileName, setFileName] = useState<string | null>(null);
  const [rows, setRows] = useState<ParsedTeacherRow[]>([]);
  const [duplicateMode, setDuplicateMode] = useState<'skip' | 'update'>(
    'update'
  );
  const [createTrackingRows, setCreateTrackingRows] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const validRows = rows.filter((r) => r.status === 'valid');
  const duplicateRows = rows.filter((r) => r.status === 'duplicate');
  const errorRows = rows.filter((r) => r.status === 'error');
  const importableCount =
    validRows.length + (duplicateMode === 'update' ? duplicateRows.length : 0);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!['xlsx', 'xls', 'csv'].includes(ext)) {
      onToast(
        'error',
        'Format file tidak didukung',
        'Unggah file Excel (.xlsx / .xls) atau .csv.'
      );
      return;
    }
    setLoading(true);
    const result = await parseTeacherImportFile(file, existingAccounts, '');
    setLoading(false);

    if (result.error) {
      onToast('error', 'Gagal membaca file', result.error);
      return;
    }
    setFileName(file.name);
    setRows(result.rows);
    onToast(
      'info',
      'File berhasil dibaca',
      `${result.rows.length} baris ditemukan. Periksa pratinjau sebelum import.`
    );
  };

  const resetModal = () => {
    setFileName(null);
    setRows([]);
    setCreateTrackingRows(false);
  };

  const handleClose = () => {
    resetModal();
    onClose();
  };

  const handleConfirm = () => {
    if (importableCount === 0) {
      onToast(
        'warning',
        'Tidak ada data valid untuk di-import',
        'Perbaiki baris bermasalah atau aktifkan pembaruan data duplikat.'
      );
      return;
    }
    onConfirmImport(rows, { duplicateMode, createTrackingRows });
    resetModal();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#071E45]/70 backdrop-blur-[2px] p-4"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="Import Data Guru Excel / CSV"
    >
      <div
        className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-[16px] bg-white shadow-2xl border border-slate-200 overflow-hidden animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 bg-[#0A2A5E] text-white">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#C9A227]/20 border border-[#C9A227]/50 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5 text-[#F0D573]" />
            </div>
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold">
                Import Massal Data Guru (Excel / CSV)
              </h3>
              <p className="text-xs text-white/75">
                Guru yang di-import otomatis terdaftar dan langsung bisa login di Portal Guru
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Top toolbar: template + default password */}
          <div className="rounded-xl bg-[#FEF8E2] border border-[#E5CA72] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold text-[#0A2A5E]">
                Belum punya format Excel yang sesuai?
              </p>
              <p className="text-xs text-[#4A3A08] mt-0.5">
                Unduh template resmi (sudah termasuk format kolom teks NIP/NUPTK 16 digit &amp; lembar petunjuk).
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                downloadTeacherImportTemplate();
                onToast(
                  'success',
                  'Template Excel diunduh',
                  'Template_Import_Data_Guru_SiLARU_Kupang.xlsx'
                );
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0A2A5E] hover:bg-[#153E82] px-4 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Download Template Excel (.xlsx)
            </button>
          </div>

          {rows.length === 0 ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs text-slate-600">
                Setiap guru yang di-import akan terdaftar dengan status akun <strong>Aktif</strong>. Jika kolom <code className="font-mono">Password Awal</code> (min. 8 karakter) dikosongkan, guru dapat melakukan aktivasi mandiri menggunakan <strong>NUPTK + NIP/Email</strong> pada halaman Login Guru.
              </div>

              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  handleFile(e.dataTransfer.files?.[0]);
                }}
                className={`block rounded-2xl border-2 border-dashed p-10 text-center transition-colors cursor-pointer ${
                  isDragging
                    ? 'border-[#C9A227] bg-[#FEF8E2]/50'
                    : 'border-slate-300 bg-[#F6F8FB] hover:border-[#0A2A5E]/60'
                }`}
              >
                <div className="w-12 h-12 rounded-xl bg-[#0A2A5E] text-[#F0D573] flex items-center justify-center mx-auto">
                  <Upload className="w-6 h-6" />
                </div>
                <p className="font-display text-sm font-bold text-[#0A2A5E] mt-4">
                  {loading
                    ? 'Membaca & memvalidasi file...'
                    : 'Klik untuk pilih file atau seret file ke sini'}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Mendukung format <strong>.xlsx</strong>, <strong>.xls</strong>, dan{' '}
                  <strong>.csv</strong> (kolom: Nama Lengkap, NIP, NUPTK, NRG, No Serdik, No HP WA, Email, Sekolah, Kecamatan, Status Kepegawaian)
                </p>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="sr-only"
                  onChange={(e) => {
                    handleFile(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          ) : (
            <div className="space-y-4">
              {/* File name & re-upload */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs">
                  <span className="text-slate-500">File aktif: </span>
                  <span className="font-mono font-semibold text-[#0A2A5E]">
                    {fileName}
                  </span>{' '}
                  <span className="text-slate-400">({rows.length} baris)</span>
                </div>
                <button
                  type="button"
                  onClick={resetModal}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Pilih File Lain
                </button>
              </div>

              {/* 3 Summary counters */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 flex items-center justify-between">
                  <span className="text-xs font-medium text-emerald-800">
                    Siap Import (Baru)
                  </span>
                  <span className="font-mono text-xl font-bold text-emerald-700 tabular-nums">
                    {validRows.length}
                  </span>
                </div>
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 flex items-center justify-between">
                  <span className="text-xs font-medium text-amber-900">
                    Sudah Terdaftar (Duplikat)
                  </span>
                  <span className="font-mono text-xl font-bold text-amber-800 tabular-nums">
                    {duplicateRows.length}
                  </span>
                </div>
                <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 flex items-center justify-between">
                  <span className="text-xs font-medium text-red-900">
                    Bermasalah (Dilewati)
                  </span>
                  <span className="font-mono text-xl font-bold text-red-700 tabular-nums">
                    {errorRows.length}
                  </span>
                </div>
              </div>

              {/* Options */}
              <div className="rounded-xl bg-[#F6F8FB] border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="font-semibold text-[#0A2A5E]">
                    Jika NUPTK/Email sudah ada:
                  </span>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="dupMode"
                      checked={duplicateMode === 'update'}
                      onChange={() => setDuplicateMode('update')}
                      className="accent-[#0A2A5E]"
                    />
                    Perbarui data guru
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="dupMode"
                      checked={duplicateMode === 'skip'}
                      onChange={() => setDuplicateMode('skip')}
                      className="accent-[#0A2A5E]"
                    />
                    Lewati duplikat
                  </label>
                </div>

                <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
                  <input
                    type="checkbox"
                    checked={createTrackingRows}
                    onChange={(e) => setCreateTrackingRows(e.target.checked)}
                    className="w-4 h-4 accent-[#0A2A5E]"
                  />
                  Juga tambahkan ke Tabel Rekap TPG (status Belum Lengkap)
                </label>
              </div>

              {/* Preview Table */}
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="overflow-x-auto max-h-72">
                  <table className="w-full text-left border-collapse text-xs min-w-[820px]">
                    <thead className="sticky top-0 bg-[#F6F8FB] border-b border-slate-200 text-[11px] font-semibold text-[#0A2A5E]">
                      <tr>
                        <th className="py-2.5 px-3 w-12 text-center">Baris</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3">Nama Guru</th>
                        <th className="py-2.5 px-3">NUPTK</th>
                        <th className="py-2.5 px-3">NIP</th>
                        <th className="py-2.5 px-3">Sekolah</th>
                        <th className="py-2.5 px-3">Kecamatan</th>
                        <th className="py-2.5 px-3">Keterangan Validasi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rows.map((r) => (
                        <tr
                          key={r.rowNumber}
                          className={
                            r.status === 'error'
                              ? 'bg-red-50/40'
                              : r.status === 'duplicate'
                                ? 'bg-amber-50/35'
                                : 'bg-white'
                          }
                        >
                          <td className="py-2.5 px-3 text-center font-mono text-slate-500 tabular-nums">
                            {r.rowNumber}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {r.status === 'valid' ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Baru
                              </span>
                            ) : r.status === 'duplicate' ? (
                              <span className="inline-flex items-center gap-1 text-amber-800 font-semibold">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                {duplicateMode === 'update'
                                  ? 'Update'
                                  : 'Lewati'}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-red-700 font-semibold">
                                <AlertCircle className="w-3.5 h-3.5" />
                                Error
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-800">
                            {r.nama || '—'}
                            <span className="block text-[10px] font-normal text-slate-500">
                              {r.statusKepegawaian} · {r.email}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] tabular-nums">
                            {r.nuptk || '—'}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] tabular-nums">
                            {r.nip || '—'}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700">
                            {r.sekolah || '—'}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                            {r.kecamatan}
                          </td>
                          <td className="py-2.5 px-3 text-[11px]">
                            {r.errors.length > 0 ? (
                              <span className="text-red-700 font-medium">
                                {r.errors.join('; ')}
                              </span>
                            ) : r.warnings.length > 0 ? (
                              <span className="text-amber-800">
                                {r.warnings.join('; ')}
                              </span>
                            ) : r.status === 'duplicate' ? (
                              <span className="text-slate-600">
                                Akun sudah ada di Master Guru
                              </span>
                            ) : (
                              <span className="text-emerald-700">Siap di-import</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-[#F6F8FB] flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-600 tabular-nums">
            {rows.length > 0
              ? `${importableCount} data guru akan disimpan${errorRows.length > 0 ? ` (${errorRows.length} baris error dilewati)` : ''}.`
              : 'Unggah file Excel atau CSV untuk memulai validasi.'}
          </p>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={importableCount === 0}
              onClick={handleConfirm}
              className={`inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold text-white transition-colors ${
                importableCount > 0
                  ? 'bg-emerald-600 hover:bg-emerald-700 cursor-pointer shadow-sm'
                  : 'bg-slate-300 cursor-not-allowed'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              Import {importableCount} Data Guru
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
