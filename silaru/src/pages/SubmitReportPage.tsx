import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  FileCheck2,
  FileText,
  Home,
  Scale,
  Search,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  AppSettings,
  DocDefinition,
  EmploymentStatus,
  Kecamatan,
  MonthKey,
  PageRoute,
  PeriodKey,
  PreviewFilePayload,
  TeacherAccount,
  TeacherProfile,
  TeacherSubmission,
  ToastType,
  UploadedDoc,
} from '../types/bindu';
import {
  EMPLOYMENT_STATUS_LIST,
  KECAMATAN_LIST,
  LEGAL_BASIS_TEXT,
  MONTH_SHORT,
  MONTHS,
  PERIOD_LIST,
  SCHOOL_GROUPS,
  TAB_A_DOCS,
  TAB_B_DOCS,
} from '../data/constants';
import {
  countTabAUploaded,
  countTabBUploaded,
  createEmptyTabA,
  createEmptyTabBAll,
} from '../data/seed';
import {
  clearDraft,
  formatFileSize,
  loadDraft,
  readFileAsDataUrl,
  saveDraft,
  validateUploadFile,
} from '../utils/storage';
import { DocStatusBadge } from '../components/StatusBadge';

export interface SubmitReportPayload {
  nama: string;
  nip: string;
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
  tabA: Record<string, UploadedDoc>;
  tabB: Record<MonthKey, Record<string, UploadedDoc>>;
}

interface SubmitReportPageProps {
  settings: AppSettings;
  loggedInTeacher: TeacherAccount;
  prefillTabA?: Record<string, UploadedDoc> | null;
  onSubmitReport: (
    payload: SubmitReportPayload
  ) => Promise<TeacherSubmission | null>;
  onNavigate: (route: PageRoute) => void;
  onGoCheckStatus: (nuptk: string, noReg: string) => void;
  onPreviewFile: (payload: PreviewFilePayload) => void;
  onToast: (type: ToastType, title: string, message?: string) => void;
}

function getDefaultProfile(settings: AppSettings): TeacherProfile {
  return {
    nama: '',
    nip: '',
    nuptk: '',
    nrg: '',
    noSerdik: '',
    noHp: '',
    email: '',
    sekolah: '',
    kecamatan: '',
    statusKepegawaian: '',
    periode: settings.periodeAktif,
    tahun: settings.tahunAktif,
    bulanLaporan: 'Desember',
  };
}

export function SubmitReportPage({
  settings,
  loggedInTeacher,
  prefillTabA,
  onSubmitReport,
  onNavigate,
  onGoCheckStatus,
  onPreviewFile,
  onToast,
}: SubmitReportPageProps) {
  const teacherDraftKey = loggedInTeacher.nuptk;
  const saved = loadDraft(teacherDraftKey);

  const initialProfile: TeacherProfile = {
    nama: loggedInTeacher.nama,
    nip:
      loggedInTeacher.nip === '0000000000000000'
        ? saved?.profile?.nip ?? ''
        : loggedInTeacher.nip,
    nuptk: loggedInTeacher.nuptk,
    nrg: loggedInTeacher.nrg || saved?.profile?.nrg || '',
    noSerdik: loggedInTeacher.noSerdik || saved?.profile?.noSerdik || '',
    noHp: loggedInTeacher.noHp || saved?.profile?.noHp || '',
    email: loggedInTeacher.email,
    sekolah: loggedInTeacher.sekolah,
    kecamatan: loggedInTeacher.kecamatan,
    statusKepegawaian: loggedInTeacher.statusKepegawaian,
    periode: settings.periodeAktif,
    tahun: settings.tahunAktif,
    bulanLaporan: saved?.profile?.bulanLaporan ?? 'Desember',
  };

  const [step, setStep] = useState<1 | 2 | 3>(saved?.step ?? 1);
  const [profile, setProfile] = useState<TeacherProfile>(initialProfile);
  const [tabA, setTabA] = useState<Record<string, UploadedDoc>>(() => {
    if (prefillTabA) {
      const cloned: Record<string, UploadedDoc> = {};
      for (const [k, v] of Object.entries(prefillTabA)) {
        cloned[k] = {
          ...v,
          status: v.fileName ? 'menunggu' : 'belum',
          rejectionReason: '',
        };
      }
      return cloned;
    }
    return saved?.tabA ?? createEmptyTabA();
  });
  const [tabB, setTabB] = useState<Record<MonthKey, Record<string, UploadedDoc>>>(
    saved?.tabB ?? createEmptyTabBAll()
  );
  const [activeTab, setActiveTab] = useState<'A' | 'B'>('A');
  const [activeMonth, setActiveMonth] = useState<MonthKey>(
    saved?.activeMonth ?? saved?.profile?.bulanLaporan ?? 'Desember'
  );
  const [statementChecked, setStatementChecked] = useState<boolean>(
    saved?.statementChecked ?? false
  );
  const [touchedStep1, setTouchedStep1] = useState(false);
  const [submittedRecord, setSubmittedRecord] =
    useState<TeacherSubmission | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDisabledTip, setShowDisabledTip] = useState(false);

  // Auto-save draft scoped to logged-in teacher NUPTK
  useEffect(() => {
    if (submittedRecord) return;
    saveDraft(
      {
        step,
        profile,
        tabA,
        tabB,
        activeMonth,
        statementChecked,
      },
      teacherDraftKey
    );
  }, [
    step,
    profile,
    tabA,
    tabB,
    activeMonth,
    statementChecked,
    submittedRecord,
    teacherDraftKey,
  ]);

  const updateProfile = <K extends keyof TeacherProfile>(
    key: K,
    value: TeacherProfile[K]
  ) => {
    setProfile((prev) => ({ ...prev, [key]: value }));
    if (key === 'bulanLaporan') {
      setActiveMonth(value as MonthKey);
    }
  };

  // Real-time NIP / NUPTK validation
  const nipTooShort =
    (profile.nip.length > 0 || touchedStep1) && profile.nip.length < 16;
  const nuptkTooShort =
    (profile.nuptk.length > 0 || touchedStep1) && profile.nuptk.length < 16;

  const validateStep1 = (): boolean => {
    setTouchedStep1(true);
    const missing: string[] = [];
    if (!profile.nama.trim()) missing.push('Nama Lengkap');
    if (profile.nip.length !== 16) missing.push('NIP (harus 16 digit)');
    if (profile.nuptk.length !== 16) missing.push('NUPTK (harus 16 digit)');
    if (!profile.nrg.trim()) missing.push('NRG');
    if (!profile.noSerdik.trim()) missing.push('No. Sertifikat Pendidik');
    if (!profile.noHp.trim()) missing.push('No. HP / WA');
    if (!profile.email.trim() || !profile.email.includes('@'))
      missing.push('Email valid');
    if (!profile.sekolah) missing.push('Nama Sekolah');
    if (!profile.kecamatan) missing.push('Kecamatan');
    if (!profile.statusKepegawaian) missing.push('Status Kepegawaian');

    if (missing.length > 0) {
      onToast(
        'error',
        'Lengkapi Data Guru terlebih dahulu',
        `Periksa kolom: ${missing.slice(0, 4).join(', ')}${missing.length > 4 ? ` (+${missing.length - 4} lainnya)` : ''}.`
      );
      return false;
    }
    return true;
  };

  const handleGoStep = (target: 1 | 2 | 3) => {
    if (target > 1 && step === 1 && !validateStep1()) return;
    setStep(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Tab A file upload & checkbox handlers
  const handleUploadTabA = async (code: string, file: File | undefined) => {
    if (!file) return;
    const check = validateUploadFile(file);
    if (!check.ok) {
      onToast('error', `Gagal unggah ${code}`, check.error);
      return;
    }
    const dataUrl = await readFileAsDataUrl(file);
    setTabA((prev) => ({
      ...prev,
      [code]: {
        ...prev[code],
        checked: true,
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type || 'application/pdf',
        dataUrl,
        uploadedAt: new Date().toISOString(),
        status: 'menunggu',
        rejectionReason: '',
      },
    }));
    onToast('success', `Berkas ${code} terunggah`, file.name);
  };

  const handleToggleCheckTabA = (code: string) => {
    const cur = tabA[code];
    if (!cur.fileName) {
      onToast(
        'warning',
        'Unggah berkas terlebih dahulu',
        `Pilih file PDF/JPG untuk ${code} sebelum mencentang.`
      );
      return;
    }
    setTabA((prev) => ({
      ...prev,
      [code]: {
        ...prev[code],
        checked: !prev[code].checked,
        status: !prev[code].checked ? 'menunggu' : 'belum',
      },
    }));
  };

  const handleRemoveTabA = (code: string) => {
    setTabA((prev) => ({
      ...prev,
      [code]: {
        code,
        checked: false,
        fileName: null,
        fileSize: null,
        fileType: null,
        dataUrl: null,
        uploadedAt: null,
        status: 'belum',
        rejectionReason: '',
      },
    }));
  };

  // Tab B file upload & checkbox handlers (scoped to activeMonth)
  const handleUploadTabB = async (
    month: MonthKey,
    code: string,
    file: File | undefined
  ) => {
    if (!file) return;
    const check = validateUploadFile(file);
    if (!check.ok) {
      onToast('error', `Gagal unggah ${code}`, check.error);
      return;
    }
    const dataUrl = await readFileAsDataUrl(file);
    setTabB((prev) => ({
      ...prev,
      [month]: {
        ...prev[month],
        [code]: {
          ...prev[month][code],
          checked: true,
          fileName: file.name,
          fileSize: file.size,
          fileType: file.type || 'application/pdf',
          dataUrl,
          uploadedAt: new Date().toISOString(),
          status: 'menunggu',
          rejectionReason: '',
        },
      },
    }));
    onToast('success', `Berkas ${code} (${month}) terunggah`, file.name);
  };

  const handleToggleCheckTabB = (month: MonthKey, code: string) => {
    const cur = tabB[month]?.[code];
    if (!cur?.fileName) {
      onToast(
        'warning',
        'Unggah berkas terlebih dahulu',
        `Pilih file PDF/JPG untuk ${code} (${month}) sebelum mencentang.`
      );
      return;
    }
    setTabB((prev) => ({
      ...prev,
      [month]: {
        ...prev[month],
        [code]: {
          ...prev[month][code],
          checked: !prev[month][code].checked,
          status: !prev[month][code].checked ? 'menunggu' : 'belum',
        },
      },
    }));
  };

  const handleRemoveTabB = (month: MonthKey, code: string) => {
    setTabB((prev) => ({
      ...prev,
      [month]: {
        ...prev[month],
        [code]: {
          code,
          checked: false,
          fileName: null,
          fileSize: null,
          fileType: null,
          dataUrl: null,
          uploadedAt: null,
          status: 'belum',
          rejectionReason: '',
        },
      },
    }));
  };

  // Quick demo attachment helper
  const simulateFillTabA = () => {
    const now = new Date().toISOString();
    const slug = (profile.nama || 'GuruDemo')
      .replace(/[^a-zA-Z0-9]+/g, '')
      .slice(0, 14);
    const next: Record<string, UploadedDoc> = { ...tabA };
    TAB_A_DOCS.forEach((doc, idx) => {
      if (!next[doc.code].fileName) {
        next[doc.code] = {
          code: doc.code,
          checked: true,
          fileName: `${doc.code}_${doc.title.replace(/[^a-zA-Z0-9]+/g, '_')}_${slug}.pdf`,
          fileSize: 410000 + idx * 125000,
          fileType: 'application/pdf',
          dataUrl: null,
          uploadedAt: now,
          status: 'menunggu',
          rejectionReason: '',
        };
      } else {
        next[doc.code] = {
          ...next[doc.code],
          checked: true,
          status: 'menunggu',
        };
      }
    });
    setTabA(next);
    onToast(
      'success',
      'Tab A dilengkapi (mode demo)',
      '5/5 berkas awal tahun telah terlampir.'
    );
  };

  const simulateFillTabBMonth = (month: MonthKey) => {
    const now = new Date().toISOString();
    const slug = (profile.nama || 'GuruDemo')
      .replace(/[^a-zA-Z0-9]+/g, '')
      .slice(0, 14);
    const current = { ...tabB[month] };
    TAB_B_DOCS.forEach((doc, idx) => {
      if (!current[doc.code].fileName) {
        current[doc.code] = {
          code: doc.code,
          checked: true,
          fileName: `${doc.code}_${doc.title.replace(/[^a-zA-Z0-9]+/g, '_')}_${month}_${slug}.pdf`,
          fileSize: 345000 + idx * 96000,
          fileType: 'application/pdf',
          dataUrl: null,
          uploadedAt: now,
          status: 'menunggu',
          rejectionReason: '',
        };
      } else {
        current[doc.code] = {
          ...current[doc.code],
          checked: true,
          status: 'menunggu',
        };
      }
    });
    setTabB((prev) => ({ ...prev, [month]: current }));
    onToast(
      'success',
      `Tab B ${month} dilengkapi (mode demo)`,
      '7/7 berkas pencairan rutin telah terlampir.'
    );
  };

  const tabACount = countTabAUploaded(tabA);
  const tabAComplete = tabACount === TAB_A_DOCS.length;

  const activeMonthCount = countTabBUploaded(tabB[activeMonth]);
  const activeMonthComplete = activeMonthCount === TAB_B_DOCS.length;

  const reportMonth = profile.bulanLaporan;
  const reportMonthCount = countTabBUploaded(tabB[reportMonth]);
  const reportMonthComplete = reportMonthCount === TAB_B_DOCS.length;

  const checklistReady = tabAComplete && reportMonthComplete;
  const canSubmit = checklistReady && statementChecked;

  const handleFinalSubmit = async () => {
    if (!checklistReady) {
      setShowDisabledTip(true);
      onToast(
        'warning',
        'Lengkapi dulu ceklis',
        `Tab A (${tabACount}/5) dan Tab B ${reportMonth} (${reportMonthCount}/7) harus lengkap sebelum dikirim.`
      );
      return;
    }
    if (!statementChecked) {
      onToast(
        'warning',
        'Pernyataan belum dicentang',
        'Centang pernyataan keaslian data dan berkas terlebih dahulu.'
      );
      return;
    }
    if (!validateStep1()) {
      setStep(1);
      return;
    }

    setIsSubmitting(true);
    const created = await onSubmitReport({
      nama: profile.nama.trim(),
      nip: profile.nip,
      nrg: profile.nrg.trim(),
      noSerdik: profile.noSerdik.trim(),
      noHp: profile.noHp.trim(),
      email: profile.email.trim().toLowerCase(),
      sekolah: profile.sekolah,
      kecamatan: profile.kecamatan,
      statusKepegawaian: profile.statusKepegawaian,
      periode: profile.periode,
      tahun: profile.tahun,
      bulanLaporan: profile.bulanLaporan,
      tabA,
      tabB,
    });
    setIsSubmitting(false);

    if (created) {
      clearDraft(teacherDraftKey);
      setSubmittedRecord(created);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      onToast(
        'success',
        'Laporan berhasil dikirim',
        `Nomor Registrasi Anda: ${created.noRegistrasi}`
      );
    }
  };

  const resetForNew = () => {
    setSubmittedRecord(null);
    setStep(1);
    setProfile({
      ...getDefaultProfile(settings),
      nama: loggedInTeacher.nama,
      nip:
        loggedInTeacher.nip === '0000000000000000' ? '' : loggedInTeacher.nip,
      nuptk: loggedInTeacher.nuptk,
      nrg: loggedInTeacher.nrg || '',
      noSerdik: loggedInTeacher.noSerdik || '',
      noHp: loggedInTeacher.noHp || '',
      email: loggedInTeacher.email,
      sekolah: loggedInTeacher.sekolah,
      kecamatan: loggedInTeacher.kecamatan,
      statusKepegawaian: loggedInTeacher.statusKepegawaian,
    });
    setTabA(createEmptyTabA());
    setTabB(createEmptyTabBAll());
    setActiveMonth('Desember');
    setStatementChecked(false);
    setTouchedStep1(false);
    clearDraft(teacherDraftKey);
  };

  const renderDocCard = (
    def: DocDefinition,
    item: UploadedDoc,
    onUpload: (file: File | undefined) => void,
    onToggleCheck: () => void,
    onRemove: () => void,
    monthLabel?: string
  ) => {
    const hasFile = Boolean(item.fileName);
    return (
      <div
        key={`${def.code}-${monthLabel ?? 'A'}`}
        className={`rounded-[16px] border p-5 transition-colors bg-white ${
          item.checked && hasFile
            ? 'border-emerald-300/90 bg-emerald-50/20'
            : 'border-slate-200 hover:border-slate-300'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex items-start gap-3.5 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center font-mono text-xs font-bold shrink-0 ${
                item.checked && hasFile
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#0A2A5E] text-[#F0D573]'
              }`}
            >
              {def.code}
            </div>
            <div className="min-w-0">
              <h4 className="font-display text-sm sm:text-base font-bold text-[#0A2A5E] leading-snug">
                {def.title}
              </h4>
              <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed mt-1">
                {def.description}
              </p>
            </div>
          </div>
          <div className="shrink-0 self-start">
            <DocStatusBadge status={item.status} />
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3.5">
          {/* Checkbox + Uploaded file info */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 min-w-0">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0A2A5E] cursor-pointer select-none shrink-0">
              <input
                type="checkbox"
                checked={item.checked}
                onChange={onToggleCheck}
                className="w-4.5 h-4.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer accent-emerald-600"
              />
              Sudah Upload
            </label>

            {hasFile ? (
              <div className="inline-flex items-center gap-2 text-xs text-slate-700 bg-[#F6F8FB] border border-slate-200 rounded-lg px-2.5 py-1.5 min-w-0">
                <FileText className="w-3.5 h-3.5 text-[#0A2A5E] shrink-0" />
                <span className="font-mono truncate max-w-[220px] sm:max-w-[260px]">
                  {item.fileName}
                </span>
                <span className="text-slate-400 tabular-nums shrink-0">
                  ({formatFileSize(item.fileSize)})
                </span>
              </div>
            ) : (
              <span className="text-xs text-slate-400">
                PDF / JPG / PNG · Maks. 5 MB
              </span>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A2A5E] hover:bg-[#153E82] px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap">
              <Upload className="w-3.5 h-3.5" />
              {hasFile ? 'Ganti File' : 'Upload File'}
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                className="sr-only"
                onChange={(e) => {
                  onUpload(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>

            {hasFile && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onPreviewFile({
                      code: def.code,
                      title: def.title,
                      fileName: item.fileName!,
                      fileSize: item.fileSize,
                      fileType: item.fileType,
                      dataUrl: item.dataUrl,
                      ownerName: profile.nama || undefined,
                      ownerSchool: profile.sekolah || undefined,
                      ownerNuptk: profile.nuptk || undefined,
                      monthLabel,
                      uploadedAt: item.uploadedAt,
                      status: item.status,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0A2A5E] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Lihat File
                </button>
                <button
                  type="button"
                  onClick={onRemove}
                  className="p-2 rounded-lg border border-slate-200 hover:bg-red-50 hover:border-red-200 text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                  aria-label={`Hapus file ${def.code}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  // SUCCESS SCREEN AFTER SUBMISSION
  if (submittedRecord) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-14 animate-fade-up">
        <div className="card-surface p-8 sm:p-10 text-center">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <p className="text-xs font-semibold text-emerald-700 mt-4">
            Pengiriman Laporan Berhasil
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0A2A5E] mt-1">
            Laporan TPG Anda Telah Diterima
          </h1>
          <p className="text-sm text-slate-600 mt-2 max-w-md mx-auto">
            Simpan Nomor Registrasi di bawah ini untuk memantau hasil verifikasi dari Admin Si LARU (Aplikasi Pelaporan Guru Kota Kupang — Bimas Hindu Kemenag).
          </p>

          <div className="mt-7 rounded-2xl bg-[#F6F8FB] border border-slate-200 p-6">
            <p className="text-xs text-slate-500">Nomor Registrasi</p>
            <div className="flex items-center justify-center gap-2.5 mt-1.5">
              <span className="font-mono text-2xl sm:text-3xl font-bold text-[#0A2A5E] tracking-tight">
                {submittedRecord.noRegistrasi}
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(submittedRecord.noRegistrasi);
                  onToast(
                    'success',
                    'Nomor Registrasi disalin',
                    submittedRecord.noRegistrasi
                  );
                }}
                className="p-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-[#0A2A5E] cursor-pointer"
                aria-label="Salin nomor registrasi"
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-4 pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-left">
              <div>
                <span className="text-slate-500 block">Status Laporan</span>
                <span className="font-semibold text-amber-700">
                  Menunggu Verifikasi Admin
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Nama Guru</span>
                <span className="font-semibold text-[#0A2A5E]">
                  {submittedRecord.nama}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">NUPTK</span>
                <span className="font-mono tabular-nums text-slate-800">
                  {submittedRecord.nuptk}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Periode / Bulan</span>
                <span className="text-slate-800">
                  {submittedRecord.periode} {submittedRecord.tahun} ·{' '}
                  {submittedRecord.bulanLaporan}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() =>
                onGoCheckStatus(
                  submittedRecord.nuptk,
                  submittedRecord.noRegistrasi
                )
              }
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#0A2A5E] hover:bg-[#153E82] px-6 py-3 text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
              Cek Status
            </button>
            <button
              type="button"
              onClick={() => onNavigate('beranda')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-6 py-3 text-sm font-semibold text-[#0A2A5E] transition-colors cursor-pointer"
            >
              <Home className="w-4 h-4" />
              Kembali ke Beranda
            </button>
          </div>

          <button
            type="button"
            onClick={resetForNew}
            className="mt-4 text-xs font-medium text-slate-500 hover:text-[#0A2A5E] underline underline-offset-4 cursor-pointer"
          >
            Kirim laporan periode/bulan lainnya
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 animate-fade-up">
      {/* Page title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
        <div>
          <p className="text-xs font-semibold text-[#9A7A14]">
            Formulir Pelaporan Sertifikasi Guru (TPG)
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0A2A5E] mt-1">
            Kirim Laporan Berkas TPG
          </h1>
        </div>
        <p className="text-xs text-slate-500">
          Draf tersimpan otomatis di peramban
        </p>
      </div>

      {/* 3-Step Indicator */}
      <div className="card-surface p-4 sm:p-5 mb-7">
        <ol className="grid grid-cols-3 gap-2 sm:gap-4">
          {[
            { num: 1 as const, label: 'Data Guru', sub: 'Identitas & sekolah' },
            {
              num: 2 as const,
              label: 'Ceklis Berkas',
              sub: 'Tab A (5) & Tab B (7)',
            },
            {
              num: 3 as const,
              label: 'Konfirmasi',
              sub: 'Ringkasan & kirim',
            },
          ].map((item) => {
            const isActive = step === item.num;
            const isDone = step > item.num;
            return (
              <li key={item.num}>
                <button
                  type="button"
                  onClick={() => handleGoStep(item.num)}
                  className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#0A2A5E] text-white'
                      : isDone
                        ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                        : 'bg-[#F6F8FB] text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                      isActive
                        ? 'bg-[#C9A227] text-[#0A2A5E]'
                        : isDone
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {isDone ? <Check className="w-4 h-4" /> : item.num}
                  </span>
                  <div className="min-w-0">
                    <span className="block font-display text-xs sm:text-sm font-bold truncate">
                      Step {item.num}: {item.label}
                    </span>
                    <span
                      className={`hidden sm:block text-[11px] truncate ${
                        isActive
                          ? 'text-white/75'
                          : isDone
                            ? 'text-emerald-700'
                            : 'text-slate-400'
                      }`}
                    >
                      {item.sub}
                    </span>
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      {/* ==================== STEP 1: DATA GURU ==================== */}
      {step === 1 && (
        <div className="card-surface p-6 sm:p-8 animate-fade-up">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-100">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0A2A5E]">
                Step 1 — Data Identitas Guru
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Identitas terisi otomatis dari akun Anda. Semua kolom bertanda (<span className="text-red-600">*</span>) wajib dilengkapi sebelum lanjut.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('dashboard-guru')}
              className="self-start sm:self-auto rounded-lg bg-[#F6F8FB] hover:bg-slate-100 border border-slate-200 px-3.5 py-2 text-xs font-semibold text-[#0A2A5E] transition-colors cursor-pointer whitespace-nowrap"
            >
              Kembali ke Portal Guru
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-6">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#0A2A5E] mb-1.5">
                Nama Lengkap &amp; Gelar <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                value={profile.nama}
                onChange={(e) => updateProfile('nama', e.target.value)}
                placeholder="Contoh: Ni Made Ratna Sari, S.Pd.H"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0A2A5E] focus:ring-2 focus:ring-[#0A2A5E]/15"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[#0A2A5E]">
                  NIP (16 digit) <span className="text-red-600">*</span>
                </label>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    profile.nip.length === 16
                      ? 'text-emerald-700 font-semibold'
                      : nipTooShort
                        ? 'text-red-600 font-semibold'
                        : 'text-slate-400'
                  }`}
                >
                  {profile.nip.length}/16 digit
                </span>
              </div>
              <input
                type="text"
                inputMode="numeric"
                maxLength={16}
                value={profile.nip}
                onChange={(e) =>
                  updateProfile('nip', e.target.value.replace(/\D/g, '').slice(0, 16))
                }
                placeholder="Masukkan 16 digit angka NIP"
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono tabular-nums focus:ring-2 ${
                  nipTooShort
                    ? 'border-red-400 bg-red-50/40 focus:border-red-500 focus:ring-red-200'
                    : 'border-slate-300 focus:border-[#0A2A5E] focus:ring-[#0A2A5E]/15'
                }`}
              />
              {nipTooShort && (
                <p className="mt-1.5 text-xs font-medium text-red-600 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  Peringatan: NIP kurang dari 16 digit ({profile.nip.length}/16).
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[#0A2A5E]">
                  NUPTK (16 digit) <span className="text-red-600">*</span>
                </label>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    profile.nuptk.length === 16
                      ? 'text-emerald-700 font-semibold'
                      : nuptkTooShort
                        ? 'text-red-600 font-semibold'
                        : 'text-slate-400'
                  }`}
                >
                  {profile.nuptk.length}/16 digit
                </span>
              </div>
              <input
                type="text"
                inputMode="numeric"
                maxLength={16}
                value={profile.nuptk}
                readOnly
                className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-600 cursor-not-allowed"
              />
              {nuptkTooShort && (
                <p className="mt-1.5 text-xs font-medium text-red-600 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  Peringatan: NUPTK kurang dari 16 digit ({profile.nuptk.length}/16).
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0A2A5E] mb-1.5">
                NRG (Nomor Registrasi Guru){' '}
                <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={profile.nrg}
                onChange={(e) =>
                  updateProfile('nrg', e.target.value.replace(/\D/g, '').slice(0, 16))
                }
                placeholder="Contoh: 181560992310"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono tabular-nums focus:border-[#0A2A5E] focus:ring-2 focus:ring-[#0A2A5E]/15"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0A2A5E] mb-1.5">
                No. Sertifikat Pendidik <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                value={profile.noSerdik}
                onChange={(e) => updateProfile('noSerdik', e.target.value)}
                placeholder="Contoh: 1018156009923"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono tabular-nums focus:border-[#0A2A5E] focus:ring-2 focus:ring-[#0A2A5E]/15"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0A2A5E] mb-1.5">
                No. HP / WhatsApp Aktif <span className="text-red-600">*</span>
              </label>
              <input
                type="tel"
                value={profile.noHp}
                onChange={(e) =>
                  updateProfile('noHp', e.target.value.replace(/[^\d+-\s]/g, ''))
                }
                placeholder="Contoh: 081239551880"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono tabular-nums focus:border-[#0A2A5E] focus:ring-2 focus:ring-[#0A2A5E]/15"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0A2A5E] mb-1.5">
                Email Aktif <span className="text-red-600">*</span>
              </label>
              <input
                type="email"
                value={profile.email}
                onChange={(e) => updateProfile('email', e.target.value)}
                placeholder="nama@guru.kupang.id"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0A2A5E] focus:ring-2 focus:ring-[#0A2A5E]/15"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0A2A5E] mb-1.5">
                Nama Sekolah (SD/SMP/SMA/SMK se-Kota Kupang){' '}
                <span className="text-red-600">*</span>
              </label>
              <select
                value={profile.sekolah}
                onChange={(e) => updateProfile('sekolah', e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#0A2A5E] focus:ring-2 focus:ring-[#0A2A5E]/15"
              >
                <option value="">-- Pilih Sekolah --</option>
                {SCHOOL_GROUPS.map((group) => (
                  <optgroup key={group.label} label={group.label}>
                    {group.schools.map((school) => (
                      <option key={school} value={school}>
                        {school}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0A2A5E] mb-1.5">
                Kecamatan <span className="text-red-600">*</span>
              </label>
              <select
                value={profile.kecamatan}
                onChange={(e) =>
                  updateProfile('kecamatan', e.target.value as Kecamatan | '')
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#0A2A5E] focus:ring-2 focus:ring-[#0A2A5E]/15"
              >
                <option value="">-- Pilih Kecamatan --</option>
                {KECAMATAN_LIST.map((kec) => (
                  <option key={kec} value={kec}>
                    {kec}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0A2A5E] mb-1.5">
                Status Kepegawaian <span className="text-red-600">*</span>
              </label>
              <select
                value={profile.statusKepegawaian}
                onChange={(e) =>
                  updateProfile(
                    'statusKepegawaian',
                    e.target.value as EmploymentStatus | ''
                  )
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#0A2A5E] focus:ring-2 focus:ring-[#0A2A5E]/15"
              >
                <option value="">-- Pilih Status --</option>
                {EMPLOYMENT_STATUS_LIST.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#0A2A5E] mb-1.5">
                  Periode <span className="text-red-600">*</span>
                </label>
                <select
                  value={profile.periode}
                  onChange={(e) =>
                    updateProfile('periode', e.target.value as PeriodKey)
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2.5 text-sm focus:border-[#0A2A5E]"
                >
                  {PERIOD_LIST.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0A2A5E] mb-1.5">
                  Tahun <span className="text-red-600">*</span>
                </label>
                <select
                  value={profile.tahun}
                  onChange={(e) => updateProfile('tahun', e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2.5 text-sm font-mono tabular-nums focus:border-[#0A2A5E]"
                >
                  <option value="2026">2026</option>
                  <option value="2025">2025</option>
                  <option value="2027">2027</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0A2A5E] mb-1.5">
                  Bulan <span className="text-red-600">*</span>
                </label>
                <select
                  value={profile.bulanLaporan}
                  onChange={(e) =>
                    updateProfile('bulanLaporan', e.target.value as MonthKey)
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2.5 text-sm focus:border-[#0A2A5E]"
                >
                  {MONTHS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-5 border-t border-slate-100 flex justify-end">
            <button
              type="button"
              onClick={() => handleGoStep(2)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0A2A5E] hover:bg-[#153E82] px-6 py-3 text-sm font-bold text-white transition-colors cursor-pointer"
            >
              Lanjut ke Step 2: Ceklis Berkas
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ==================== STEP 2: CEKLIS KELENGKAPAN BERKAS ==================== */}
      {step === 2 && (
        <div className="space-y-6 animate-fade-up">
          {/* Legal basis notice */}
          <div className="rounded-[16px] bg-[#FEF8E2] border border-[#E5CA72] px-5 py-4 flex items-start gap-3">
            <Scale className="w-5 h-5 text-[#9A7A14] shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-[#3F3106]">
              <span className="font-bold text-[#0A2A5E]">Dasar Hukum: </span>
              {LEGAL_BASIS_TEXT}
            </div>
          </div>

          {/* 2 Large Clickable Tabs */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => setActiveTab('A')}
              className={`rounded-[16px] border p-5 text-left transition-all cursor-pointer ${
                activeTab === 'A'
                  ? 'bg-[#0A2A5E] text-white border-[#0A2A5E] shadow-[0_6px_20px_rgba(10,42,94,0.18)]'
                  : 'bg-white text-[#0A2A5E] border-slate-200 hover:border-[#0A2A5E]/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`font-display text-xs font-bold ${
                    activeTab === 'A' ? 'text-[#F0D573]' : 'text-[#9A7A14]'
                  }`}
                >
                  TAB A · 5 BERKAS
                </span>
                <span
                  className={`font-mono text-xs font-bold tabular-nums px-2 py-0.5 rounded-md ${
                    tabAComplete
                      ? activeTab === 'A'
                        ? 'bg-emerald-500/25 text-emerald-200'
                        : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : activeTab === 'A'
                        ? 'bg-white/15 text-white'
                        : 'bg-red-50 text-red-700 border border-red-200'
                  }`}
                >
                  {tabACount}/5 {tabAComplete ? 'Lengkap' : 'Belum'}
                </span>
              </div>
              <p className="font-display text-sm sm:text-base font-bold mt-2 leading-snug">
                Dikumpulkan 1× di Awal Tahun / Semester
              </p>
              <p
                className={`text-xs mt-1 ${
                  activeTab === 'A' ? 'text-white/75' : 'text-slate-500'
                }`}
              >
                Atau jika ada perubahan data kepegawaian / rekening
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('B')}
              className={`rounded-[16px] border p-5 text-left transition-all cursor-pointer ${
                activeTab === 'B'
                  ? 'bg-[#0A2A5E] text-white border-[#0A2A5E] shadow-[0_6px_20px_rgba(10,42,94,0.18)]'
                  : 'bg-white text-[#0A2A5E] border-slate-200 hover:border-[#0A2A5E]/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`font-display text-xs font-bold ${
                    activeTab === 'B' ? 'text-[#F0D573]' : 'text-[#9A7A14]'
                  }`}
                >
                  TAB B · 7 BERKAS / BULAN
                </span>
                <span
                  className={`font-mono text-xs font-bold tabular-nums px-2 py-0.5 rounded-md ${
                    reportMonthComplete
                      ? activeTab === 'B'
                        ? 'bg-emerald-500/25 text-emerald-200'
                        : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : activeTab === 'B'
                        ? 'bg-white/15 text-white'
                        : 'bg-red-50 text-red-700 border border-red-200'
                  }`}
                >
                  {MONTH_SHORT[reportMonth]}: {reportMonthCount}/7{' '}
                  {reportMonthComplete ? 'Lengkap' : 'Belum'}
                </span>
              </div>
              <p className="font-display text-sm sm:text-base font-bold mt-2 leading-snug">
                Berkas Pencairan Rutin Wajib Setiap Bulan
              </p>
              <p
                className={`text-xs mt-1 ${
                  activeTab === 'B' ? 'text-white/75' : 'text-slate-500'
                }`}
              >
                Pilih bulan laporan ({reportMonth}) untuk mengunggah 7 berkas
              </p>
            </button>
          </div>

          {/* TAB A CONTENT */}
          {activeTab === 'A' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0A2A5E]">
                    TAB A — Dikumpulkan 1× di Awal Tahun / Semester
                  </h2>
                  <p className="text-xs text-slate-500">
                    Unggah file PDF atau JPG/PNG maksimal 5 MB untuk setiap item (A1 – A5).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={simulateFillTabA}
                  className="self-start sm:self-auto rounded-lg bg-[#FEF8E2] hover:bg-[#F9EDBE] border border-[#E5CA72] px-3.5 py-2 text-xs font-semibold text-[#0A2A5E] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Simulasi Upload Tab A (Demo)
                </button>
              </div>

              <div className="space-y-3.5">
                {TAB_A_DOCS.map((def) =>
                  renderDocCard(
                    def,
                    tabA[def.code],
                    (f) => handleUploadTabA(def.code, f),
                    () => handleToggleCheckTabA(def.code),
                    () => handleRemoveTabA(def.code)
                  )
                )}
              </div>

              {/* Progress Bar Tab A */}
              <div className="card-surface p-5 sm:p-6">
                <div className="flex items-center justify-between gap-4 text-sm mb-2.5">
                  <span className="font-display font-bold text-[#0A2A5E]">
                    Progres Kelengkapan Tab A
                  </span>
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      tabAComplete ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {tabACount}/5 Berkas ({Math.round((tabACount / 5) * 100)}%)
                  </span>
                </div>
                <div className="w-full h-3.5 rounded-full bg-slate-100 border border-slate-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      tabAComplete ? 'bg-emerald-600' : 'bg-red-500'
                    }`}
                    style={{ width: `${(tabACount / 5) * 100}%` }}
                  />
                </div>

                {tabAComplete ? (
                  <div className="mt-4 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 text-emerald-800 text-xs sm:text-sm font-bold">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                      TAB A LENGKAP
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('B')}
                      className="text-xs font-bold text-emerald-800 hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      Buka Tab B
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="mt-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-center gap-2.5 text-red-800 text-xs sm:text-sm font-bold">
                    <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
                    TAB A BELUM LENGKAP - BELUM BISA LANJUT KE PENCAIRAN
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB B CONTENT */}
          {activeTab === 'B' && (
            <div className="space-y-4">
              {/* Month Picker Header */}
              <div className="card-surface p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#0A2A5E]/8 text-[#0A2A5E] flex items-center justify-center shrink-0">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-base sm:text-lg font-bold text-[#0A2A5E]">
                      TAB B — Berkas Pencairan Rutin Bulan {activeMonth}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Bulan laporan aktif Anda di Step 1:{' '}
                      <strong className="text-[#0A2A5E]">{reportMonth}</strong>. Pilih bulan untuk melihat atau melengkapi 7 berkas bulan tersebut.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <select
                    aria-label="Pilih bulan laporan Tab B"
                    value={activeMonth}
                    onChange={(e) => {
                      const m = e.target.value as MonthKey;
                      setActiveMonth(m);
                      updateProfile('bulanLaporan', m);
                    }}
                    className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-[#0A2A5E] focus:border-[#0A2A5E]"
                  >
                    {MONTHS.map((m) => (
                      <option key={m} value={m}>
                        {m} {profile.tahun} ({countTabBUploaded(tabB[m])}/7)
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => simulateFillTabBMonth(activeMonth)}
                    className="rounded-lg bg-[#FEF8E2] hover:bg-[#F9EDBE] border border-[#E5CA72] px-3.5 py-2 text-xs font-semibold text-[#0A2A5E] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Simulasi Upload {MONTH_SHORT[activeMonth]} (Demo)
                  </button>
                </div>
              </div>

              {/* 7 Vertical Cards for Selected Month */}
              <div className="space-y-3.5">
                {TAB_B_DOCS.map((def) =>
                  renderDocCard(
                    def,
                    tabB[activeMonth][def.code],
                    (f) => handleUploadTabB(activeMonth, def.code, f),
                    () => handleToggleCheckTabB(activeMonth, def.code),
                    () => handleRemoveTabB(activeMonth, def.code),
                    activeMonth
                  )
                )}
              </div>

              {/* Progress Bar for Selected Month + 12 Mini Month Bars */}
              <div className="card-surface p-5 sm:p-6 space-y-6">
                <div>
                  <div className="flex items-center justify-between gap-4 text-sm mb-2.5">
                    <span className="font-display font-bold text-[#0A2A5E]">
                      Progres Tab B — {activeMonth} {profile.tahun}
                    </span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        activeMonthComplete ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {activeMonth} {activeMonthCount}/7{' '}
                      {activeMonthComplete ? 'LENGKAP' : 'BELUM LENGKAP'}
                    </span>
                  </div>
                  <div className="w-full h-3.5 rounded-full bg-slate-100 border border-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        activeMonthComplete ? 'bg-emerald-600' : 'bg-red-500'
                      }`}
                      style={{ width: `${(activeMonthCount / 7) * 100}%` }}
                    />
                  </div>
                </div>

                {/* 12 Mini Progress Bars */}
                <div className="pt-4 border-t border-slate-100">
                  <p className="text-xs font-semibold text-[#0A2A5E] mb-3">
                    Rekap Progres 12 Bulan (Klik bulan untuk berpindah)
                  </p>
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                    {MONTHS.map((m) => {
                      const cnt = countTabBUploaded(tabB[m]);
                      const full = cnt === 7;
                      const isCur = m === activeMonth;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            setActiveMonth(m);
                            updateProfile('bulanLaporan', m);
                          }}
                          className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                            isCur
                              ? 'border-[#0A2A5E] bg-[#0A2A5E]/5 ring-2 ring-[#0A2A5E]/20'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-bold text-[#0A2A5E]">
                              {MONTH_SHORT[m]}
                            </span>
                            <span
                              className={`font-mono font-semibold tabular-nums ${
                                full
                                  ? 'text-emerald-700'
                                  : cnt > 0
                                    ? 'text-amber-700'
                                    : 'text-slate-400'
                              }`}
                            >
                              {cnt}/7
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-100 mt-2 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                full
                                  ? 'bg-emerald-600'
                                  : cnt > 0
                                    ? 'bg-amber-500'
                                    : 'bg-slate-200'
                              }`}
                              style={{ width: `${(cnt / 7) * 100}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 2 Navigation Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => handleGoStep(1)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-5 py-3 text-sm font-semibold text-[#0A2A5E] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Kembali ke Step 1
            </button>
            <button
              type="button"
              onClick={() => handleGoStep(3)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0A2A5E] hover:bg-[#153E82] px-6 py-3 text-sm font-bold text-white cursor-pointer"
            >
              Lanjut ke Step 3: Konfirmasi &amp; Kirim
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ==================== STEP 3: KONFIRMASI & KIRIM ==================== */}
      {step === 3 && (
        <div className="card-surface p-6 sm:p-8 animate-fade-up space-y-6">
          <div className="pb-5 border-b border-slate-100">
            <h2 className="font-display text-lg font-bold text-[#0A2A5E]">
              Step 3 — Ringkasan, Konfirmasi &amp; Kirim Laporan
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Periksa kembali seluruh identitas dan status kelengkapan berkas Anda sebelum mengirim.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-2xl bg-[#F6F8FB] border border-slate-200 p-5 text-sm">
            <div>
              <span className="text-xs text-slate-500 block">Nama Lengkap</span>
              <span className="font-semibold text-[#0A2A5E]">
                {profile.nama || '—'}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">
                Status Kepegawaian
              </span>
              <span className="font-semibold text-slate-800">
                {profile.statusKepegawaian || '—'}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">NIP</span>
              <span className="font-mono tabular-nums text-slate-800">
                {profile.nip || '—'}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">NUPTK</span>
              <span className="font-mono tabular-nums text-slate-800">
                {profile.nuptk || '—'}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Sekolah</span>
              <span className="font-medium text-slate-800">
                {profile.sekolah || '—'}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Kecamatan</span>
              <span className="font-medium text-slate-800">
                {profile.kecamatan || '—'}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">
                Periode &amp; Bulan Laporan
              </span>
              <span className="font-semibold text-[#0A2A5E]">
                {profile.periode} Tahun {profile.tahun} · {reportMonth}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Kontak</span>
              <span className="text-slate-800 text-xs font-mono">
                {profile.noHp} · {profile.email}
              </span>
            </div>
          </div>

          {/* 3 Summary Stat Boxes */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div
              className={`rounded-xl border p-4 ${
                tabAComplete
                  ? 'bg-emerald-50 border-emerald-200'
                  : 'bg-red-50 border-red-200'
              }`}
            >
              <p className="text-xs text-slate-600">Tab A (Awal Tahun)</p>
              <p
                className={`font-display text-lg font-bold tabular-nums mt-1 ${
                  tabAComplete ? 'text-emerald-800' : 'text-red-800'
                }`}
              >
                {tabACount}/5 {tabAComplete ? 'Lengkap' : 'Belum Lengkap'}
              </p>
            </div>
            <div
              className={`rounded-xl border p-4 ${
                reportMonthComplete
                  ? 'bg-emerald-50 border-emerald-200'
                  : 'bg-red-50 border-red-200'
              }`}
            >
              <p className="text-xs text-slate-600">
                Tab B Bulan Ini ({reportMonth})
              </p>
              <p
                className={`font-display text-lg font-bold tabular-nums mt-1 ${
                  reportMonthComplete ? 'text-emerald-800' : 'text-red-800'
                }`}
              >
                {reportMonthCount}/7{' '}
                {reportMonthComplete ? 'Lengkap' : 'Belum Lengkap'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#F6F8FB] p-4">
              <p className="text-xs text-slate-600">Total Berkas Terlampir</p>
              <p className="font-display text-lg font-bold text-[#0A2A5E] tabular-nums mt-1 flex items-center gap-1.5">
                <FileCheck2 className="w-5 h-5 text-[#C9A227]" />
                {tabACount + reportMonthCount} / 12 Berkas
              </p>
            </div>
          </div>

          {!checklistReady && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs sm:text-sm text-red-800">
                <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Ceklis belum lengkap.</strong> Pastikan Tab A (5/5) dan Tab B bulan {reportMonth} (7/7) sudah diunggah dan dicentang sebelum mengirim laporan.
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveTab(tabAComplete ? 'B' : 'A');
                  setStep(2);
                }}
                className="rounded-lg bg-red-700 hover:bg-red-800 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap cursor-pointer self-start sm:self-auto"
              >
                Lengkapi Berkas
              </button>
            </div>
          )}

          {/* Statement Checkbox */}
          <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 cursor-pointer hover:bg-slate-50 transition-colors">
            <input
              type="checkbox"
              checked={statementChecked}
              onChange={(e) => setStatementChecked(e.target.checked)}
              className="w-5 h-5 mt-0.5 rounded border-slate-300 accent-emerald-600 cursor-pointer shrink-0"
            />
            <span className="text-sm text-slate-700 leading-relaxed">
              Saya menyatakan data dan berkas yang saya kirim adalah benar dan asli sesuai dengan dokumen resmi yang berlaku, serta bersedia bertanggung jawab apabila di kemudian hari ditemukan ketidaksesuaian.
            </span>
          </label>

          {/* Actions + Disabled Tooltip */}
          <div className="pt-4 border-t border-slate-100 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => handleGoStep(2)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-5 py-3 text-sm font-semibold text-[#0A2A5E] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Kembali ke Step 2
            </button>

            <div
              className="relative inline-flex flex-col items-stretch sm:items-end"
              onMouseEnter={() => {
                if (!canSubmit) setShowDisabledTip(true);
              }}
              onMouseLeave={() => setShowDisabledTip(false)}
            >
              {!canSubmit && showDisabledTip && (
                <div
                  role="tooltip"
                  className="mb-2 sm:absolute sm:bottom-full sm:right-0 sm:mb-2 rounded-lg bg-[#071E45] text-white text-xs font-medium px-3 py-1.5 shadow-lg whitespace-nowrap"
                >
                  {!checklistReady
                    ? 'Lengkapi dulu ceklis'
                    : 'Centang pernyataan keaslian berkas'}
                </div>
              )}
              <button
                type="button"
                disabled={isSubmitting}
                aria-disabled={!canSubmit || isSubmitting}
                title={
                  !checklistReady
                    ? 'Lengkapi dulu ceklis'
                    : !statementChecked
                      ? 'Centang pernyataan keaslian data'
                      : 'Kirim Laporan TPG'
                }
                onClick={handleFinalSubmit}
                className={`inline-flex items-center justify-center gap-2.5 rounded-xl px-8 py-3.5 text-sm sm:text-base font-bold text-white transition-all whitespace-nowrap ${
                  canSubmit && !isSubmitting
                    ? 'bg-emerald-600 hover:bg-emerald-700 shadow-[0_6px_20px_rgba(22,163,74,0.28)] cursor-pointer'
                    : 'bg-emerald-600/45 cursor-not-allowed'
                }`}
              >
                <Send className="w-4.5 h-4.5" />
                {isSubmitting ? 'MENGIRIM...' : 'KIRIM LAPORAN'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
