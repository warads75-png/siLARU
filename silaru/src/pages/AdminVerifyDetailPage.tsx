import {
  AlertTriangle,
  ArrowLeft,
  CheckCheck,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  History,
  Save,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import {
  AppSettings,
  DocDefinition,
  DocStatus,
  FinalStatus,
  MonthKey,
  PreviewFilePayload,
  TeacherSubmission,
  ToastType,
  UploadedDoc,
} from '../types/bindu';
import { MONTHS, TAB_A_DOCS, TAB_B_DOCS } from '../data/constants';
import { countTabBUploaded } from '../data/seed';
import {
  finalStatusLabel,
  formatDateID,
  formatFileSize,
} from '../utils/storage';
import { DocStatusBadge, FinalStatusBadge } from '../components/StatusBadge';

interface AdminVerifyDetailPageProps {
  submission: TeacherSubmission;
  settings: AppSettings;
  onBack: () => void;
  onSaveVerification: (updated: TeacherSubmission) => void;
  onPreviewFile: (payload: PreviewFilePayload) => void;
  onToast: (type: ToastType, title: string, message?: string) => void;
}

export function AdminVerifyDetailPage({
  submission,
  settings,
  onBack,
  onSaveVerification,
  onPreviewFile,
  onToast,
}: AdminVerifyDetailPageProps) {
  const [tabA, setTabA] = useState<Record<string, UploadedDoc>>(() =>
    JSON.parse(JSON.stringify(submission.tabA))
  );
  const [tabB, setTabB] = useState<Record<MonthKey, Record<string, UploadedDoc>>>(
    () => JSON.parse(JSON.stringify(submission.tabB))
  );
  const [viewMonth, setViewMonth] = useState<MonthKey>(submission.bulanLaporan);
  const [verifikator, setVerifikator] = useState<string>(
    settings.namaVerifikatorDefault
  );
  const [catatanAdmin, setCatatanAdmin] = useState<string>(
    submission.catatanAdmin
  );

  const setDocStatusA = (code: string, status: DocStatus) => {
    setTabA((prev) => ({
      ...prev,
      [code]: {
        ...prev[code],
        status,
        rejectionReason: status === 'tidak_valid' ? prev[code].rejectionReason : '',
      },
    }));
  };

  const setDocReasonA = (code: string, reason: string) => {
    setTabA((prev) => ({
      ...prev,
      [code]: { ...prev[code], rejectionReason: reason },
    }));
  };

  const setDocStatusB = (code: string, status: DocStatus) => {
    setTabB((prev) => ({
      ...prev,
      [viewMonth]: {
        ...prev[viewMonth],
        [code]: {
          ...prev[viewMonth][code],
          status,
          rejectionReason:
            status === 'tidak_valid' ? prev[viewMonth][code].rejectionReason : '',
        },
      },
    }));
  };

  const setDocReasonB = (code: string, reason: string) => {
    setTabB((prev) => ({
      ...prev,
      [viewMonth]: {
        ...prev[viewMonth],
        [code]: { ...prev[viewMonth][code], rejectionReason: reason },
      },
    }));
  };

  const markAllValid = () => {
    const nextA = { ...tabA };
    for (const def of TAB_A_DOCS) {
      if (nextA[def.code]?.fileName) {
        nextA[def.code] = { ...nextA[def.code], status: 'valid', rejectionReason: '' };
      }
    }
    const nextBMonth = { ...tabB[viewMonth] };
    for (const def of TAB_B_DOCS) {
      if (nextBMonth[def.code]?.fileName) {
        nextBMonth[def.code] = {
          ...nextBMonth[def.code],
          status: 'valid',
          rejectionReason: '',
        };
      }
    }
    setTabA(nextA);
    setTabB((prev) => ({ ...prev, [viewMonth]: nextBMonth }));
    onToast(
      'info',
      'Semua berkas terunggah ditandai Valid',
      'Klik Simpan Verifikasi untuk menyimpan keputusan.'
    );
  };

  // Compute live verification tally for Tab A (5) + active report month Tab B (7)
  const reportMonthDocs = tabB[submission.bulanLaporan];
  const all12Docs = [
    ...TAB_A_DOCS.map((d) => ({ def: d, doc: tabA[d.code], group: 'Tab A' })),
    ...TAB_B_DOCS.map((d) => ({
      def: d,
      doc: reportMonthDocs[d.code],
      group: `Tab B (${submission.bulanLaporan})`,
    })),
  ];

  const validCount = all12Docs.filter((x) => x.doc?.status === 'valid').length;
  const invalidItems = all12Docs.filter((x) => x.doc?.status === 'tidak_valid');
  const invalidCount = invalidItems.length;
  const missingCount = all12Docs.filter((x) => !x.doc?.fileName).length;
  const pendingCount = 12 - validCount - invalidCount - missingCount;

  // Automatic final decision
  let autoDecision: FinalStatus = 'menunggu';
  if (invalidCount > 0) {
    autoDecision = 'ditolak';
  } else if (validCount === 12) {
    autoDecision = 'disetujui';
  } else if (missingCount > 0) {
    autoDecision = 'belum_lengkap';
  } else {
    autoDecision = 'menunggu';
  }

  const missingReasons = invalidItems.filter(
    (x) => !x.doc?.rejectionReason?.trim()
  );

  const handleSave = () => {
    if (invalidCount > 0 && missingReasons.length > 0) {
      onToast(
        'error',
        'Alasan penolakan wajib diisi',
        `Isi alasan penolakan untuk berkas: ${missingReasons.map((m) => m.def.code).join(', ')}.`
      );
      return;
    }

    const nowISO = new Date().toISOString();
    const summaryNote =
      catatanAdmin.trim() ||
      (autoDecision === 'disetujui'
        ? 'Seluruh 12 berkas diverifikasi lengkap dan valid.'
        : autoDecision === 'ditolak'
          ? `Ditolak: ${invalidItems.map((i) => i.def.code).join(', ')} tidak valid.`
          : 'Verifikasi parsial disimpan.');

    const updated: TeacherSubmission = {
      ...submission,
      tabA,
      tabB,
      statusAkhir: autoDecision,
      catatanAdmin: summaryNote,
      riwayat: [
        ...submission.riwayat,
        {
          id: `log-ver-${Date.now()}`,
          verifikator: verifikator.trim() || settings.namaVerifikatorDefault,
          tanggal: nowISO,
          keputusan: autoDecision,
          catatan: summaryNote,
        },
      ],
    };

    onSaveVerification(updated);
    onToast(
      autoDecision === 'disetujui'
        ? 'success'
        : autoDecision === 'ditolak'
          ? 'warning'
          : 'info',
      'Hasil verifikasi tersimpan',
      `Status ${submission.nama} diperbarui menjadi ${finalStatusLabel(autoDecision)}.`
    );
  };

  const renderVerifyCard = (
    def: DocDefinition,
    doc: UploadedDoc,
    onStatus: (st: DocStatus) => void,
    onReason: (txt: string) => void,
    monthLabel?: string
  ) => {
    const hasFile = Boolean(doc?.fileName);
    const isValid = doc?.status === 'valid';
    const isInvalid = doc?.status === 'tidak_valid';

    return (
      <div
        key={`${def.code}-${monthLabel ?? 'A'}`}
        className={`rounded-xl border p-4 transition-colors bg-white ${
          isInvalid
            ? 'border-red-300 bg-red-50/25'
            : isValid
              ? 'border-emerald-300 bg-emerald-50/20'
              : 'border-slate-200'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-[#0A2A5E] bg-slate-100 px-2 py-0.5 rounded">
                {def.code}
              </span>
              <h4 className="font-display text-sm font-bold text-[#0A2A5E]">
                {def.title}
              </h4>
            </div>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              {def.description}
            </p>
            <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-500">
              <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              {hasFile ? (
                <span className="font-mono truncate">
                  {doc.fileName} · {formatFileSize(doc.fileSize)}
                </span>
              ) : (
                <span className="text-red-600 font-medium">
                  Belum diunggah oleh guru
                </span>
              )}
            </div>
          </div>
          <DocStatusBadge status={doc?.status ?? 'belum'} />
        </div>

        <div className="mt-3.5 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            {hasFile && (
              <button
                type="button"
                onClick={() =>
                  onPreviewFile({
                    code: def.code,
                    title: def.title,
                    fileName: doc.fileName!,
                    fileSize: doc.fileSize,
                    fileType: doc.fileType,
                    dataUrl: doc.dataUrl,
                    ownerName: submission.nama,
                    ownerSchool: submission.sekolah,
                    ownerNuptk: submission.nuptk,
                    ownerRegNo: submission.noRegistrasi,
                    monthLabel,
                    uploadedAt: doc.uploadedAt,
                    status: doc.status,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-[#0A2A5E] cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Lihat File
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!hasFile}
              onClick={() => onStatus('valid')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                !hasFile
                  ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                  : isValid
                    ? 'bg-emerald-600 text-white shadow-sm cursor-pointer'
                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 cursor-pointer'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Valid
            </button>
            <button
              type="button"
              onClick={() => onStatus('tidak_valid')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                isInvalid
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'bg-red-50 text-red-800 border border-red-200 hover:bg-red-100'
              }`}
            >
              <XCircle className="w-3.5 h-3.5" />
              Tidak Valid
            </button>
          </div>
        </div>

        {isInvalid && (
          <div className="mt-3">
            <label className="block text-[11px] font-semibold text-red-800 mb-1">
              Alasan Penolakan ({def.code}) <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              value={doc.rejectionReason}
              onChange={(e) => onReason(e.target.value)}
              placeholder="Tuliskan alasan spesifik agar guru dapat memperbaiki berkas..."
              className={`w-full rounded-lg border px-3 py-2 text-xs bg-white focus:ring-2 ${
                !doc.rejectionReason.trim()
                  ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                  : 'border-slate-300 focus:border-[#0A2A5E] focus:ring-[#0A2A5E]/15'
              }`}
            />
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Top breadcrumb bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-[#0A2A5E] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Daftar
          </button>
          <div>
            <p className="text-xs text-slate-500 font-mono">
              {submission.noRegistrasi}
            </p>
            <h2 className="font-display text-lg font-bold text-[#0A2A5E]">
              Verifikasi Detail Berkas Guru
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={markAllValid}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-4 py-2 text-xs font-bold text-emerald-800 cursor-pointer transition-colors"
        >
          <CheckCheck className="w-4 h-4" />
          Tandai Semua Terunggah Valid
        </button>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: COMPLETE TEACHER DATA + HISTORY */}
        <div className="xl:col-span-4 space-y-5 xl:sticky xl:top-24">
          <div className="card-surface p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h3 className="font-display text-base font-bold text-[#0A2A5E]">
                  {submission.nama}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {submission.sekolah}
                </p>
              </div>
              <FinalStatusBadge status={submission.statusAkhir} />
            </div>

            <dl className="mt-4 space-y-3 text-xs">
              {[
                { label: 'No. Registrasi', val: submission.noRegistrasi, mono: true },
                { label: 'NIP', val: submission.nip, mono: true },
                { label: 'NUPTK', val: submission.nuptk, mono: true },
                { label: 'NRG', val: submission.nrg, mono: true },
                { label: 'No. Serdik', val: submission.noSerdik, mono: true },
                { label: 'Kecamatan', val: submission.kecamatan },
                { label: 'Kepegawaian', val: submission.statusKepegawaian },
                {
                  label: 'Periode / Bulan',
                  val: `${submission.periode} ${submission.tahun} (${submission.bulanLaporan})`,
                },
                { label: 'No. HP / WA', val: submission.noHp, mono: true },
                { label: 'Email', val: submission.email, mono: true },
                {
                  label: 'Tanggal Kirim',
                  val: formatDateID(submission.tanggalKirim, true),
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-start justify-between gap-3"
                >
                  <dt className="text-slate-500 shrink-0">{row.label}</dt>
                  <dd
                    className={`text-right text-slate-800 font-medium break-all ${
                      row.mono ? 'font-mono tabular-nums' : ''
                    }`}
                  >
                    {row.val}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Riwayat Verifikasi */}
          <div className="card-surface p-5 sm:p-6">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <History className="w-4 h-4 text-[#0A2A5E]" />
              <h3 className="font-display text-sm font-bold text-[#0A2A5E]">
                Riwayat Verifikasi
              </h3>
            </div>
            <ol className="mt-3 space-y-3">
              {[...submission.riwayat].reverse().map((log) => (
                <li
                  key={log.id}
                  className="text-xs pb-3 border-b border-slate-100 last:border-0 last:pb-0"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#0A2A5E]">
                      {log.verifikator}
                    </span>
                    <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                      {formatDateID(log.tanggal, true)}
                    </span>
                  </div>
                  <p className="text-slate-600 mt-1 leading-relaxed">
                    {log.catatan}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* RIGHT COLUMN: TAB A (5) + TAB B (7) + REKAP VERIFIKASI */}
        <div className="xl:col-span-8 space-y-6">
          {/* Tab A */}
          <div className="card-surface p-5 sm:p-6">
            <div className="pb-4 border-b border-slate-100 flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-[#0A2A5E]">
                  Tab A — Berkas Awal Tahun / Semester (5 Berkas)
                </h3>
                <p className="text-xs text-slate-500">
                  Periksa kejelasan scan, legalisir, dan kesesuaian data SIMPATIKA.
                </p>
              </div>
              <span className="font-mono text-xs font-bold text-[#0A2A5E] tabular-nums">
                {TAB_A_DOCS.filter((d) => tabA[d.code]?.status === 'valid').length}/5 Valid
              </span>
            </div>
            <div className="mt-4 space-y-3">
              {TAB_A_DOCS.map((def) =>
                renderVerifyCard(
                  def,
                  tabA[def.code],
                  (st) => setDocStatusA(def.code, st),
                  (txt) => setDocReasonA(def.code, txt)
                )
              )}
            </div>
          </div>

          {/* Tab B */}
          <div className="card-surface p-5 sm:p-6">
            <div className="pb-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#0A2A5E]">
                  Tab B — Berkas Pencairan Rutin Bulanan (7 Berkas)
                </h3>
                <p className="text-xs text-slate-500">
                  Bulan laporan utama:{' '}
                  <strong className="text-[#0A2A5E]">
                    {submission.bulanLaporan}
                  </strong>
                </p>
              </div>
              <select
                aria-label="Pilih bulan Tab B untuk diverifikasi"
                value={viewMonth}
                onChange={(e) => setViewMonth(e.target.value as MonthKey)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0A2A5E]"
              >
                {MONTHS.map((m) => (
                  <option key={m} value={m}>
                    {m} ({countTabBUploaded(tabB[m])}/7 berkas)
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-4 space-y-3">
              {TAB_B_DOCS.map((def) =>
                renderVerifyCard(
                  def,
                  tabB[viewMonth][def.code],
                  (st) => setDocStatusB(def.code, st),
                  (txt) => setDocReasonB(def.code, txt),
                  viewMonth
                )
              )}
            </div>
          </div>

          {/* REKAP VERIFIKASI & KEPUTUSAN OTOMATIS */}
          <div className="card-surface p-6 bg-[#FDFEFF]">
            <h3 className="font-display text-base font-bold text-[#0A2A5E] pb-3 border-b border-slate-100">
              Rekap Verifikasi &amp; Keputusan Akhir Otomatis
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-center">
                <span className="text-[11px] font-medium text-emerald-800 block">
                  Jumlah Valid
                </span>
                <span className="font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                  {validCount}
                </span>
              </div>
              <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-center">
                <span className="text-[11px] font-medium text-red-800 block">
                  Tidak Valid
                </span>
                <span className="font-mono text-2xl font-bold text-red-700 tabular-nums">
                  {invalidCount}
                </span>
              </div>
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-center">
                <span className="text-[11px] font-medium text-amber-800 block">
                  Menunggu
                </span>
                <span className="font-mono text-2xl font-bold text-amber-700 tabular-nums">
                  {pendingCount}
                </span>
              </div>
              <div className="rounded-xl bg-slate-100 border border-slate-200 p-3.5 text-center">
                <span className="text-[11px] font-medium text-slate-600 block">
                  Belum Upload
                </span>
                <span className="font-mono text-2xl font-bold text-slate-700 tabular-nums">
                  {missingCount}
                </span>
              </div>
            </div>

            {/* Automatic Decision Banner */}
            <div
              className={`mt-4 rounded-xl border p-4 flex items-start gap-3 text-sm ${
                autoDecision === 'disetujui'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : autoDecision === 'ditolak'
                    ? 'bg-red-50 border-red-200 text-red-900'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              {autoDecision === 'disetujui' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : autoDecision === 'ditolak' ? (
                <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              ) : (
                <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="font-display font-bold text-xs sm:text-sm">
                  Keputusan Otomatis: {finalStatusLabel(autoDecision).toUpperCase()}
                </p>
                <p className="text-xs mt-0.5 opacity-90">
                  {autoDecision === 'disetujui'
                    ? 'Seluruh 12 berkas (Tab A + Tab B) telah dinyatakan Valid. Tombol Setujui & Simpan aktif.'
                    : autoDecision === 'ditolak'
                      ? `Terdapat ${invalidCount} berkas Tidak Valid (${invalidItems.map((i) => i.def.code).join(', ')}). Wajib isi alasan penolakan pada setiap berkas terkait.`
                      : 'Masih ada berkas yang belum diperiksa atau belum diunggah. Anda tetap dapat menyimpan progres sementara.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-[#0A2A5E] mb-1.5">
                  Nama Verifikator
                </label>
                <input
                  type="text"
                  value={verifikator}
                  onChange={(e) => setVerifikator(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0A2A5E]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0A2A5E] mb-1.5">
                  Catatan Umum Verifikasi
                </label>
                <input
                  type="text"
                  value={catatanAdmin}
                  onChange={(e) => setCatatanAdmin(e.target.value)}
                  placeholder="Contoh: Disetujui untuk pencairan TW 4 / Mohon perbaiki SKBK"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0A2A5E]"
                />
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={onBack}
                className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-5 py-2.5 text-sm font-semibold text-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={invalidCount > 0 && missingReasons.length > 0}
                className={`inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold text-white transition-colors ${
                  invalidCount > 0 && missingReasons.length > 0
                    ? 'bg-red-400 cursor-not-allowed'
                    : autoDecision === 'disetujui'
                      ? 'bg-emerald-600 hover:bg-emerald-700 cursor-pointer shadow-sm'
                      : autoDecision === 'ditolak'
                        ? 'bg-red-600 hover:bg-red-700 cursor-pointer shadow-sm'
                        : 'bg-[#0A2A5E] hover:bg-[#153E82] cursor-pointer shadow-sm'
                }`}
              >
                <Save className="w-4 h-4" />
                {autoDecision === 'disetujui'
                  ? 'Setujui & Simpan Verifikasi'
                  : autoDecision === 'ditolak'
                    ? 'Simpan Status Ditolak'
                    : 'Simpan Verifikasi'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
