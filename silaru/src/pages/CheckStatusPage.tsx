import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  FileCheck2,
  Loader2,
  Search,
  Send,
  Upload,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  MonthKey,
  PreviewFilePayload,
  TeacherAccount,
  TeacherSubmission,
  ToastType,
  UploadedDoc,
} from '../types/bindu';
import { MONTH_SHORT, MONTHS, TAB_A_DOCS, TAB_B_DOCS } from '../data/constants';
import { countTabAUploaded, countTabBUploaded } from '../data/seed';
import {
  finalStatusLabel,
  formatDateID,
  formatFileSize,
  readFileAsDataUrl,
  validateUploadFile,
} from '../utils/storage';
import { DocStatusBadge, FinalStatusBadge } from '../components/StatusBadge';

interface ReplacementFilePayload {
  fileName: string;
  fileSize: number;
  fileType: string;
  dataUrl: string | null;
}

interface CheckStatusPageProps {
  loggedInTeacher: TeacherAccount;
  submissions: TeacherSubmission[];
  initialQuery?: { nuptk: string; noReg: string } | null;
  onResubmitDocuments: (
    submissionId: string,
    replacements: Record<string, ReplacementFilePayload>
  ) => Promise<boolean>;
  onBackToDashboard: () => void;
  onPreviewFile: (payload: PreviewFilePayload) => void;
  onToast: (type: ToastType, title: string, message?: string) => void;
}

export function CheckStatusPage({
  loggedInTeacher,
  submissions,
  initialQuery,
  onResubmitDocuments,
  onBackToDashboard,
  onPreviewFile,
  onToast,
}: CheckStatusPageProps) {
  const [noReg, setNoReg] = useState(
    initialQuery?.noReg ?? submissions[0]?.noRegistrasi ?? ''
  );
  const [searched, setSearched] = useState(
    Boolean(initialQuery) || submissions.length > 0
  );
  const [activeId, setActiveId] = useState<string | null>(() => {
    if (initialQuery) {
      const m = submissions.find(
        (s) =>
          s.noRegistrasi.trim().toLowerCase() ===
          initialQuery.noReg.trim().toLowerCase()
      );
      if (m) return m.id;
    }
    return submissions[0]?.id ?? null;
  });
  const [pendingReuploads, setPendingReuploads] = useState<
    Record<string, ReplacementFilePayload>
  >({});
  const [submittingFixes, setSubmittingFixes] = useState(false);

  useEffect(() => {
    if (initialQuery) {
      setNoReg(initialQuery.noReg);
      const match = submissions.find(
        (s) =>
          s.noRegistrasi.trim().toLowerCase() ===
          initialQuery.noReg.trim().toLowerCase()
      );
      setActiveId(match?.id ?? null);
      setSearched(true);
      setPendingReuploads({});
    } else if (!activeId && submissions.length > 0) {
      setNoReg(submissions[0].noRegistrasi);
      setActiveId(submissions[0].id);
      setSearched(true);
    }
  }, [initialQuery, submissions, activeId]);

  const found = activeId
    ? submissions.find((s) => s.id === activeId) ?? null
    : null;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanReg = noReg.trim().toLowerCase();
    if (!cleanReg) {
      onToast(
        'warning',
        'Nomor registrasi kosong',
        'Masukkan Nomor Registrasi laporan Anda.'
      );
      return;
    }
    const match = submissions.find(
      (s) => s.noRegistrasi.trim().toLowerCase() === cleanReg
    );
    setActiveId(match?.id ?? null);
    setSearched(true);
    setPendingReuploads({});
    if (!match) {
      onToast(
        'error',
        'Laporan tidak ditemukan',
        'Nomor registrasi tidak cocok dengan laporan milik akun Anda.'
      );
    }
  };

  const selectOwnReport = (sample: TeacherSubmission) => {
    setNoReg(sample.noRegistrasi);
    setActiveId(sample.id);
    setSearched(true);
    setPendingReuploads({});
  };

  const handleReuploadFile = async (key: string, file: File | undefined) => {
    if (!file) return;
    const check = validateUploadFile(file);
    if (!check.ok) {
      onToast('error', 'Berkas tidak valid', check.error);
      return;
    }
    const dataUrl = await readFileAsDataUrl(file);
    setPendingReuploads((prev) => ({
      ...prev,
      [key]: {
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type || 'application/pdf',
        dataUrl,
      },
    }));
    onToast(
      'success',
      'Berkas perbaikan siap dikirim',
      `${file.name} berhasil dipilih.`
    );
  };

  // Rejected items list for the found submission
  const rejectedItems: {
    key: string;
    tab: 'A' | 'B';
    month?: MonthKey;
    code: string;
    title: string;
    doc: UploadedDoc;
  }[] = [];

  if (found) {
    for (const def of TAB_A_DOCS) {
      const d = found.tabA[def.code];
      if (d?.status === 'tidak_valid') {
        rejectedItems.push({
          key: `A:${def.code}`,
          tab: 'A',
          code: def.code,
          title: def.title,
          doc: d,
        });
      }
    }
    const activeMonthDocs = found.tabB[found.bulanLaporan];
    if (activeMonthDocs) {
      for (const def of TAB_B_DOCS) {
        const d = activeMonthDocs[def.code];
        if (d?.status === 'tidak_valid') {
          rejectedItems.push({
            key: `B:${found.bulanLaporan}:${def.code}`,
            tab: 'B',
            month: found.bulanLaporan,
            code: def.code,
            title: def.title,
            doc: d,
          });
        }
      }
    }
  }

  const allRejectedReplaced =
    rejectedItems.length > 0 &&
    rejectedItems.every((item) => Boolean(pendingReuploads[item.key]));

  const handleSubmitFixes = async () => {
    if (!found || rejectedItems.length === 0) return;
    if (!allRejectedReplaced) {
      onToast(
        'warning',
        'Unggah semua berkas yang ditolak',
        'Harap pilih berkas pengganti untuk setiap item yang ditolak terlebih dahulu.'
      );
      return;
    }

    setSubmittingFixes(true);
    const ok = await onResubmitDocuments(found.id, pendingReuploads);
    setSubmittingFixes(false);
    if (ok) {
      setPendingReuploads({});
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 animate-fade-up">
      <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#9A7A14]">
            Status Laporan Milik Pribadi · {loggedInTeacher.nama}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0A2A5E] mt-1">
            Status Verifikasi &amp; Perbaikan Berkas
          </h1>
          <p className="text-sm text-slate-600 mt-2 max-w-2xl">
            Pantau hasil verifikasi Tab A dan Tab B laporan Anda, lihat catatan Admin, serta unggah ulang dokumen apabila ada perbaikan yang diminta.
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToDashboard}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2.5 text-xs font-semibold text-[#0A2A5E] cursor-pointer self-start sm:self-auto"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Portal Guru
        </button>
      </div>

      {/* Search Card (Scoped strictly to authenticated teacher's reports) */}
      <form onSubmit={handleSearch} className="card-surface p-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-5">
            <label
              htmlFor="cek-nuptk"
              className="block text-xs font-semibold text-[#0A2A5E] mb-1.5"
            >
              NUPTK Akun Anda (Terkunci)
            </label>
            <input
              id="cek-nuptk"
              type="text"
              value={loggedInTeacher.nuptk}
              disabled
              className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-600 cursor-not-allowed"
            />
          </div>
          <div className="md:col-span-5">
            <label
              htmlFor="cek-noreg"
              className="block text-xs font-semibold text-[#0A2A5E] mb-1.5"
            >
              Nomor Registrasi Si LARU
            </label>
            <input
              id="cek-noreg"
              type="text"
              value={noReg}
              onChange={(e) => setNoReg(e.target.value)}
              placeholder="Contoh: SILARU/2026/TW4/002"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:border-[#0A2A5E] focus:ring-2 focus:ring-[#0A2A5E]/15"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0A2A5E] hover:bg-[#153E82] px-4 py-2.5 text-sm font-semibold text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <Search className="w-4 h-4" />
              Cari
            </button>
          </div>
        </div>

        {/* Own reports quick selector */}
        {submissions.length > 0 && (
          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500">Laporan TPG Saya:</span>
            {submissions.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => selectOwnReport(s)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  found?.id === s.id
                    ? 'bg-[#0A2A5E] border-[#0A2A5E] text-white'
                    : 'bg-[#F6F8FB] hover:bg-[#EAEFF7] border-slate-200 text-[#0A2A5E]'
                }`}
              >
                {s.noRegistrasi} ({finalStatusLabel(s.statusAkhir)})
              </button>
            ))}
          </div>
        )}
      </form>

      {/* Result area */}
      {searched && !found && (
        <div className="card-surface p-10 mt-6 text-center">
          <p className="font-display text-base font-bold text-[#0A2A5E]">
            {submissions.length === 0
              ? 'Anda Belum Memiliki Laporan TPG'
              : 'Nomor Registrasi Tidak Cocok'}
          </p>
          <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
            {submissions.length === 0
              ? 'Silakan kirim laporan TPG pertama Anda melalui menu Kirim Laporan.'
              : 'Pastikan Nomor Registrasi yang dimasukkan berasal dari riwayat laporan milik Anda sendiri.'}
          </p>
        </div>
      )}

      {found && (
        <div className="mt-6 space-y-6 animate-fade-up">
          {/* Summary Header Card */}
          <div className="card-surface p-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-100">
              <div>
                <p className="font-mono text-xs font-semibold text-[#9A7A14]">
                  {found.noRegistrasi}
                </p>
                <h2 className="font-display text-xl font-bold text-[#0A2A5E] mt-1">
                  {found.nama}
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  {found.sekolah} · Kec. {found.kecamatan} ·{' '}
                  {found.statusKepegawaian}
                </p>
              </div>
              <div className="sm:text-right">
                <p className="text-[11px] text-slate-500 mb-1">Status Akhir</p>
                <FinalStatusBadge status={found.statusAkhir} />
                <p className="text-[11px] text-slate-500 mt-1.5 tabular-nums">
                  Diperbarui: {formatDateID(found.tanggalKirim, true)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-5">
              <div className="rounded-xl bg-[#F6F8FB] border border-slate-200/80 p-4">
                <p className="text-xs text-slate-500">Status Tab A (Awal Tahun)</p>
                <p className="font-display text-lg font-bold text-[#0A2A5E] tabular-nums mt-1">
                  {countTabAUploaded(found.tabA)}/5{' '}
                  <span
                    className={`text-xs font-semibold ${
                      countTabAUploaded(found.tabA) === 5
                        ? 'text-emerald-700'
                        : 'text-red-700'
                    }`}
                  >
                    {countTabAUploaded(found.tabA) === 5
                      ? 'Lengkap'
                      : 'Belum Lengkap'}
                  </span>
                </p>
              </div>

              <div className="rounded-xl bg-[#F6F8FB] border border-slate-200/80 p-4">
                <p className="text-xs text-slate-500">
                  Status Tab B ({found.bulanLaporan})
                </p>
                <p className="font-display text-lg font-bold text-[#0A2A5E] tabular-nums mt-1">
                  {countTabBUploaded(found.tabB[found.bulanLaporan])}/7{' '}
                  <span
                    className={`text-xs font-semibold ${
                      countTabBUploaded(found.tabB[found.bulanLaporan]) === 7
                        ? 'text-emerald-700'
                        : 'text-red-700'
                    }`}
                  >
                    {countTabBUploaded(found.tabB[found.bulanLaporan]) === 7
                      ? 'Lengkap'
                      : 'Belum Lengkap'}
                  </span>
                </p>
              </div>

              <div className="rounded-xl bg-[#F6F8FB] border border-slate-200/80 p-4">
                <p className="text-xs text-slate-500">Periode &amp; NUPTK</p>
                <p className="font-display text-sm font-bold text-[#0A2A5E] mt-1">
                  {found.periode} Tahun {found.tahun}
                </p>
                <p className="font-mono text-xs text-slate-500 tabular-nums mt-0.5">
                  NUPTK: {found.nuptk}
                </p>
              </div>
            </div>

            {found.catatanAdmin && (
              <div
                className={`mt-5 rounded-xl p-4 border text-sm ${
                  found.statusAkhir === 'ditolak'
                    ? 'bg-red-50 border-red-200 text-red-900'
                    : found.statusAkhir === 'disetujui'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                <p className="text-xs font-semibold mb-1">
                  Catatan Verifikator Admin:
                </p>
                <p>{found.catatanAdmin}</p>
              </div>
            )}
          </div>

          {/* TARGETED RE-UPLOAD SECTION WHEN REJECTED */}
          {found.statusAkhir === 'ditolak' && rejectedItems.length > 0 && (
            <div className="card-surface p-6 border-red-200 bg-red-50/40">
              <div className="flex items-start gap-3 pb-4 border-b border-red-200/70">
                <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-display text-base font-bold text-red-900">
                    Daftar Berkas Ditolak — Unggah Ulang Berkas Ini Saja
                  </h3>
                  <p className="text-xs text-red-800/85 mt-0.5">
                    Anda tidak perlu mengunggah ulang semua berkas. Cukup perbaiki dan unggah ulang {rejectedItems.length} berkas berikut sesuai catatan Admin.
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-3.5">
                {rejectedItems.map((item) => {
                  const replacement = pendingReuploads[item.key];
                  return (
                    <div
                      key={item.key}
                      className="rounded-xl bg-white border border-red-200 p-4 sm:p-5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 text-xs text-slate-500">
                            <span className="font-mono font-bold text-[#0A2A5E]">
                              {item.code}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {item.tab === 'A'
                                ? 'Tab A (Awal Tahun)'
                                : `Tab B (${item.month})`}
                            </span>
                          </div>
                          <p className="font-display font-bold text-sm text-[#0A2A5E] mt-0.5">
                            {item.title}
                          </p>
                          <p className="text-xs text-red-700 mt-2 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                            <strong>Alasan Penolakan:</strong>{' '}
                            {item.doc.rejectionReason ||
                              'Berkas tidak sesuai ketentuan.'}
                          </p>
                        </div>
                        <DocStatusBadge status={item.doc.status} />
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                        <div className="text-xs text-slate-500 min-w-0">
                          {replacement ? (
                            <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
                              <FileCheck2 className="w-4 h-4 shrink-0" />
                              Pengganti: {replacement.fileName} (
                              {formatFileSize(replacement.fileSize)})
                            </span>
                          ) : (
                            <span className="font-mono truncate block">
                              Berkas lama: {item.doc.fileName}
                            </span>
                          )}
                        </div>

                        <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A2A5E] hover:bg-[#153E82] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer transition-colors whitespace-nowrap">
                          <Upload className="w-3.5 h-3.5" />
                          Upload Ulang Berkas Ini
                          <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png"
                            className="sr-only"
                            onChange={(e) => {
                              handleReuploadFile(item.key, e.target.files?.[0]);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-slate-600 tabular-nums">
                  Berkas perbaikan dipilih:{' '}
                  <strong>
                    {
                      rejectedItems.filter((i) =>
                        Boolean(pendingReuploads[i.key])
                      ).length
                    }
                    /{rejectedItems.length}
                  </strong>
                </p>
                <button
                  type="button"
                  disabled={!allRejectedReplaced || submittingFixes}
                  onClick={handleSubmitFixes}
                  className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white transition-all whitespace-nowrap ${
                    allRejectedReplaced && !submittingFixes
                      ? 'bg-emerald-600 hover:bg-emerald-700 cursor-pointer shadow-sm'
                      : 'bg-slate-300 cursor-not-allowed'
                  }`}
                >
                  {submittingFixes ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  Kirim Perbaikan Berkas
                </button>
              </div>
            </div>
          )}

          {/* 12-MONTH STATUS MATRIX (TAB B) */}
          <div className="card-surface p-6">
            <h3 className="font-display text-base font-bold text-[#0A2A5E]">
              Status Tab B per Bulan (Tahun {found.tahun})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Ringkasan kelengkapan 7 berkas rutin bulanan Januari – Desember
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5 mt-4">
              {MONTHS.map((m) => {
                const count = countTabBUploaded(found.tabB[m]);
                const hasRejected = TAB_B_DOCS.some(
                  (d) => found.tabB[m]?.[d.code]?.status === 'tidak_valid'
                );
                const isComplete = count === 7 && !hasRejected;
                const isActive = m === found.bulanLaporan;
                return (
                  <div
                    key={m}
                    className={`rounded-xl border p-3 text-center ${
                      hasRejected
                        ? 'bg-red-50 border-red-200'
                        : isComplete
                          ? 'bg-emerald-50 border-emerald-200'
                          : count > 0
                            ? 'bg-amber-50 border-amber-200'
                            : 'bg-slate-50 border-slate-200'
                    } ${isActive ? 'ring-2 ring-[#0A2A5E]/30' : ''}`}
                  >
                    <p className="text-xs font-bold text-[#0A2A5E]">
                      {MONTH_SHORT[m]}
                    </p>
                    <p
                      className={`font-mono text-xs font-semibold tabular-nums mt-1 ${
                        hasRejected
                          ? 'text-red-700'
                          : isComplete
                            ? 'text-emerald-700'
                            : count > 0
                              ? 'text-amber-700'
                              : 'text-slate-400'
                      }`}
                    >
                      {count}/7
                    </p>
                    <p className="text-[10px] text-slate-600 mt-0.5">
                      {hasRejected
                        ? 'Ditolak'
                        : isComplete
                          ? 'Lengkap'
                          : count > 0
                            ? 'Sebagian'
                            : 'Belum'}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* DETAILED CHECKLIST VIEW (READ-ONLY PREVIEW) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card-surface p-6">
              <h3 className="font-display text-sm font-bold text-[#0A2A5E] pb-3 border-b border-slate-100">
                Rincian Berkas Tab A (5 Berkas)
              </h3>
              <ul className="divide-y divide-slate-100 mt-2">
                {TAB_A_DOCS.map((def) => {
                  const doc = found.tabA[def.code];
                  return (
                    <li
                      key={def.code}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#0A2A5E] truncate">
                          {def.code}. {def.title}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono truncate">
                          {doc?.fileName ?? 'Belum diunggah'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {doc?.fileName && (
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
                                ownerName: found.nama,
                                ownerSchool: found.sekolah,
                                ownerNuptk: found.nuptk,
                                ownerRegNo: found.noRegistrasi,
                                uploadedAt: doc.uploadedAt,
                                status: doc.status,
                              })
                            }
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                            aria-label={`Lihat file ${def.code}`}
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        )}
                        <DocStatusBadge status={doc?.status ?? 'belum'} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="card-surface p-6">
              <h3 className="font-display text-sm font-bold text-[#0A2A5E] pb-3 border-b border-slate-100">
                Rincian Berkas Tab B — {found.bulanLaporan} (7 Berkas)
              </h3>
              <ul className="divide-y divide-slate-100 mt-2">
                {TAB_B_DOCS.map((def) => {
                  const doc = found.tabB[found.bulanLaporan]?.[def.code];
                  return (
                    <li
                      key={def.code}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#0A2A5E] truncate">
                          {def.code}. {def.title}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono truncate">
                          {doc?.fileName ?? 'Belum diunggah'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {doc?.fileName && (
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
                                ownerName: found.nama,
                                ownerSchool: found.sekolah,
                                ownerNuptk: found.nuptk,
                                ownerRegNo: found.noRegistrasi,
                                monthLabel: found.bulanLaporan,
                                uploadedAt: doc.uploadedAt,
                                status: doc.status,
                              })
                            }
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                            aria-label={`Lihat file ${def.code}`}
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        )}
                        <DocStatusBadge status={doc?.status ?? 'belum'} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          {/* Verification History */}
          {found.riwayat.length > 0 && (
            <div className="card-surface p-6">
              <h3 className="font-display text-sm font-bold text-[#0A2A5E] mb-3">
                Riwayat Status &amp; Verifikasi
              </h3>
              <ol className="space-y-3">
                {[...found.riwayat].reverse().map((log) => (
                  <li
                    key={log.id}
                    className="flex items-start gap-3 text-xs pb-3 border-b border-slate-100 last:border-0 last:pb-0"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#0A2A5E] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-[#0A2A5E]">
                        {log.verifikator}{' '}
                        <span className="font-normal text-slate-400">·</span>{' '}
                        <span className="font-normal text-slate-500 tabular-nums">
                          {formatDateID(log.tanggal, true)}
                        </span>
                      </p>
                      <p className="text-slate-600 mt-0.5">{log.catatan}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
