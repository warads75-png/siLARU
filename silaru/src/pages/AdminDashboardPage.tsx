import {
  AlertTriangle,
  Archive,
  ArrowUpDown,
  Bell,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  KeyRound,
  LayoutDashboard,
  Loader2,
  LogOut,
  Megaphone,
  MessageCircle,
  Percent,
  Pin,
  Plus,
  Power,
  RotateCcw,
  Save,
  Search,
  Settings,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AdminTab,
  Announcement,
  AppSettings,
  EmploymentStatus,
  FinalStatus,
  PeriodKey,
  PreviewFilePayload,
  TeacherAccount,
  TeacherSubmission,
  ToastType,
} from '../types/bindu';
import {
  ALL_SCHOOLS,
  EMPLOYMENT_STATUS_LIST,
  KECAMATAN_BASE_CHART,
  KECAMATAN_LIST,
  PERIOD_LIST,
  WEEKLY_TREND_DATA,
} from '../data/constants';
import {
  computeLiveDistrictStats,
  countTabAUploaded,
  countTabBUploaded,
} from '../data/seed';
import {
  downloadAllDocumentsZip,
  exportSubmissionsToExcel,
  exportSubmissionsToPdf,
} from '../utils/exports';
import {
  downloadFullBackupJson,
  downloadTeacherImportTemplate,
  exportTeacherAccountsToExcel,
  FullBackupPayload,
  ParsedTeacherRow,
  parseFullBackupJson,
} from '../utils/teacherImport';
import {
  formatDateID,
  getTodayDemoISODate,
  isSameDay,
} from '../utils/storage';
import { FinalStatusBadge } from '../components/StatusBadge';
import { ReminderWaModal } from '../components/ReminderWaModal';
import { ImportTeachersModal } from '../components/ImportTeachersModal';
import { AddTeacherModal } from '../components/AddTeacherModal';
import { AdminVerifyDetailPage } from './AdminVerifyDetailPage';

interface AdminDashboardPageProps {
  adminEmail: string;
  teacherAccounts: TeacherAccount[];
  submissions: TeacherSubmission[];
  announcements: Announcement[];
  settings: AppSettings;
  onUpdateSubmission: (updated: TeacherSubmission) => void | Promise<void>;
  onUpdateAnnouncements: (next: Announcement[]) => void | Promise<void>;
  onUpdateSettings: (next: AppSettings) => void | Promise<void>;
  onImportTeachers: (
    rows: ParsedTeacherRow[],
    options: { duplicateMode: 'skip' | 'update'; createTrackingRows: boolean }
  ) => void | Promise<void>;
  onAddTeacher: (account: TeacherAccount) => void | Promise<void>;
  onToggleTeacherActive: (
    accountId: string,
    nextActive: boolean
  ) => void | Promise<void>;
  onSetTeacherPassword: (
    accountId: string,
    payload: { newPassword?: string; clearPassword?: boolean }
  ) => Promise<boolean>;
  onDeleteTeacher: (accountId: string) => void | Promise<void>;
  onRestoreBackup: (data: FullBackupPayload) => void | Promise<void>;
  onResetDemoData: () => void | Promise<void>;
  onLogout: () => void;
  onPreviewFile: (payload: PreviewFilePayload) => void;
  onToast: (type: ToastType, title: string, message?: string) => void;
}

const SIDEBAR_ITEMS: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'data-guru', label: 'Data Guru', icon: Users },
  { id: 'verifikasi', label: 'Verifikasi', icon: ClipboardCheck },
  { id: 'rekap', label: 'Rekap Laporan', icon: FileSpreadsheet },
  { id: 'pengumuman', label: 'Pengumuman', icon: Megaphone },
  { id: 'pengaturan', label: 'Pengaturan', icon: Settings },
];

const PAGE_SIZE = 10;

export function AdminDashboardPage({
  adminEmail,
  teacherAccounts,
  submissions,
  announcements,
  settings,
  onUpdateSubmission,
  onUpdateAnnouncements,
  onUpdateSettings,
  onImportTeachers,
  onAddTeacher,
  onToggleTeacherActive,
  onSetTeacherPassword,
  onDeleteTeacher,
  onRestoreBackup,
  onResetDemoData,
  onLogout,
  onPreviewFile,
  onToast,
}: AdminDashboardPageProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [waOpen, setWaOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [addTeacherOpen, setAddTeacherOpen] = useState(false);
  const [zipLoading, setZipLoading] = useState(false);

  // Data Guru Sub-tab & Master Account Filters
  const [dataGuruSubTab, setDataGuruSubTab] = useState<'master' | 'laporan'>(
    'master'
  );
  const [masterSearch, setMasterSearch] = useState('');
  const [masterKec, setMasterKec] = useState('');
  const [masterStatus, setMasterStatus] = useState<EmploymentStatus | ''>('');
  const [masterPage, setMasterPage] = useState(1);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [passwordModalTarget, setPasswordModalTarget] =
    useState<TeacherAccount | null>(null);
  const [tempPasswordInput, setTempPasswordInput] = useState('');
  const [savingPasswordModal, setSavingPasswordModal] = useState(false);

  // Backup / Restore state
  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingBackup, setPendingBackup] = useState<FullBackupPayload | null>(
    null
  );

  // Table Filters
  const [search, setSearch] = useState('');
  const [filterKec, setFilterKec] = useState('');
  const [filterSekolah, setFilterSekolah] = useState('');
  const [filterPeriode, setFilterPeriode] = useState('');
  const [filterStatus, setFilterStatus] = useState<FinalStatus | ''>('');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [page, setPage] = useState(1);

  // Announcement form state
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annCat, setAnnCat] = useState<Announcement['kategori']>('Penting');
  const [annPinned, setAnnPinned] = useState(false);

  // Settings form state
  const [settingsDraft, setSettingsDraft] = useState<AppSettings>(settings);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  // Filtered Master Teacher Accounts
  const filteredMasterAccounts = useMemo(() => {
    const q = masterSearch.trim().toLowerCase();
    return teacherAccounts.filter((acc) => {
      if (masterKec && acc.kecamatan !== masterKec) return false;
      if (masterStatus && acc.statusKepegawaian !== masterStatus) return false;
      if (q) {
        const hay = `${acc.nama} ${acc.nuptk} ${acc.nip} ${acc.sekolah} ${acc.email} ${acc.nrg}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [teacherAccounts, masterSearch, masterKec, masterStatus]);

  const masterTotalPages = Math.max(
    1,
    Math.ceil(filteredMasterAccounts.length / PAGE_SIZE)
  );
  const safeMasterPage = Math.min(masterPage, masterTotalPages);
  const paginatedMasterAccounts = useMemo(() => {
    const start = (safeMasterPage - 1) * PAGE_SIZE;
    return filteredMasterAccounts.slice(start, start + PAGE_SIZE);
  }, [filteredMasterAccounts, safeMasterPage]);

  const handleExportMasterExcel = () => {
    exportTeacherAccountsToExcel(filteredMasterAccounts, submissions);
    onToast(
      'success',
      'Master Data Guru berhasil diunduh',
      `${filteredMasterAccounts.length} akun guru diekspor ke Excel (.xlsx).`
    );
  };

  const handleDownloadTemplate = () => {
    downloadTeacherImportTemplate();
    onToast(
      'info',
      'Template Excel diunduh',
      'Isi sheet "Data Guru" lalu unggah kembali melalui tombol Import Excel / CSV.'
    );
  };

  const handleBackupJson = () => {
    downloadFullBackupJson({
      teacherAccounts,
      submissions,
      announcements,
      settings,
    });
    onToast(
      'success',
      'Backup database berhasil diunduh',
      `${teacherAccounts.length} akun guru & ${submissions.length} laporan tersimpan dalam file JSON.`
    );
  };

  const handleRestoreFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const res = await parseFullBackupJson(file);
    if (res.error || !res.data) {
      onToast('error', 'Gagal membaca file backup', res.error);
      return;
    }
    setPendingBackup(res.data);
  };

  const selectedSubmission = selectedId
    ? submissions.find((s) => s.id === selectedId) ?? null
    : null;

  // Today's submissions for notification bell
  const todayStr = getTodayDemoISODate();
  const todaySubmissions = useMemo(
    () =>
      submissions.filter(
        (s) =>
          isSameDay(s.tanggalKirim, todayStr) ||
          isSameDay(s.tanggalKirim, '2026-12-06')
      ),
    [submissions, todayStr]
  );

  // Live District Stats
  const stats = useMemo(
    () => computeLiveDistrictStats(submissions),
    [submissions]
  );

  // Charts data combining baseline + live user additions
  const barChartData = useMemo(() => {
    const newSubs = submissions.filter((s) => !s.isSeeded);
    return KECAMATAN_LIST.map((kec) => {
      const base = KECAMATAN_BASE_CHART[kec];
      const added = newSubs.filter((s) => s.kecamatan === kec).length;
      return {
        kecamatan: kec,
        Sudah: base.sudah + added,
        Belum: Math.max(0, base.belum - added),
        TidakLengkap: base.tidakLengkap,
      };
    });
  }, [submissions]);

  const donutChartData = useMemo(() => {
    const approved = submissions.filter((s) => s.statusAkhir === 'disetujui').length;
    const waiting = submissions.filter((s) => s.statusAkhir === 'menunggu').length;
    const rejected = submissions.filter((s) => s.statusAkhir === 'ditolak').length;
    const incomplete = submissions.filter(
      (s) => s.statusAkhir === 'belum_lengkap'
    ).length;
    return [
      { name: 'Disetujui', value: approved, color: '#16A34A' },
      { name: 'Menunggu', value: waiting, color: '#C9A227' },
      { name: 'Ditolak', value: rejected, color: '#DC2626' },
      { name: 'Belum Lengkap', value: incomplete, color: '#64748B' },
    ];
  }, [submissions]);

  const trendData = useMemo(() => {
    const newCount = submissions.filter((s) => !s.isSeeded).length;
    const newlyApproved = submissions.filter(
      (s) => !s.isSeeded && s.statusAkhir === 'disetujui'
    ).length;
    return WEEKLY_TREND_DATA.map((pt, i) =>
      i === WEEKLY_TREND_DATA.length - 1
        ? {
            ...pt,
            terkumpul: pt.terkumpul + newCount,
            terverifikasi: pt.terverifikasi + newlyApproved,
          }
        : pt
    );
  }, [submissions]);

  // Available schools in current dataset + full list
  const schoolFilterOptions = useMemo(() => {
    const set = new Set<string>(submissions.map((s) => s.sekolah));
    ALL_SCHOOLS.forEach((sc) => set.add(sc));
    return Array.from(set).sort();
  }, [submissions]);

  // Filtered & sorted rows
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = submissions.filter((s) => {
      if (activeTab === 'verifikasi' && !filterStatus) {
        // Show pending & rejected first inside Verifikasi queue unless user picks specific status
      }
      if (q) {
        const hit =
          s.nama.toLowerCase().includes(q) ||
          s.nuptk.includes(q) ||
          s.nip.includes(q) ||
          s.sekolah.toLowerCase().includes(q) ||
          s.noRegistrasi.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (filterKec && s.kecamatan !== filterKec) return false;
      if (filterSekolah && s.sekolah !== filterSekolah) return false;
      if (filterPeriode && s.periode !== filterPeriode) return false;
      if (filterStatus && s.statusAkhir !== filterStatus) return false;
      return true;
    });

    list.sort((a, b) => {
      if (activeTab === 'verifikasi' && !filterStatus) {
        const priority: Record<FinalStatus, number> = {
          menunggu: 0,
          ditolak: 1,
          belum_lengkap: 2,
          disetujui: 3,
        };
        if (priority[a.statusAkhir] !== priority[b.statusAkhir]) {
          return priority[a.statusAkhir] - priority[b.statusAkhir];
        }
      }
      const ta = new Date(a.tanggalKirim).getTime();
      const tb = new Date(b.tanggalKirim).getTime();
      return sortOrder === 'desc' ? tb - ta : ta - tb;
    });

    return list;
  }, [
    submissions,
    search,
    filterKec,
    filterSekolah,
    filterPeriode,
    filterStatus,
    sortOrder,
    activeTab,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = filteredRows.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const resetFilters = () => {
    setSearch('');
    setFilterKec('');
    setFilterSekolah('');
    setFilterPeriode('');
    setFilterStatus('');
    setPage(1);
  };

  // Global export handlers
  const handleExportExcel = () => {
    exportSubmissionsToExcel(filteredRows, settings);
    onToast(
      'success',
      'Export Excel berhasil',
      `${filteredRows.length} data guru diekspor ke file .xlsx.`
    );
  };

  const handleExportPdf = () => {
    exportSubmissionsToPdf(filteredRows, settings);
    onToast(
      'success',
      'Export PDF berhasil',
      `Rekap ${filteredRows.length} guru berhasil diunduh.`
    );
  };

  const handleDownloadZip = async () => {
    setZipLoading(true);
    try {
      const count = await downloadAllDocumentsZip(filteredRows, settings);
      onToast(
        'success',
        'Arsip ZIP siap diunduh',
        `${count} berkas dari ${filteredRows.length} guru berhasil dikemas.`
      );
    } catch {
      onToast(
        'error',
        'Gagal membuat ZIP',
        'Terjadi kesalahan saat mengemas berkas.'
      );
    } finally {
      setZipLoading(false);
    }
  };

  // Announcement CRUD
  const handleAddAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annBody.trim()) {
      onToast('warning', 'Lengkapi judul dan isi pengumuman');
      return;
    }
    const next: Announcement = {
      id: `ann-${Date.now()}`,
      judul: annTitle.trim(),
      isi: annBody.trim(),
      kategori: annCat,
      pinned: annPinned,
      tanggal: getTodayDemoISODate(),
      penulis: settings.namaVerifikatorDefault,
    };
    onUpdateAnnouncements([next, ...announcements]);
    setAnnTitle('');
    setAnnBody('');
    setAnnPinned(false);
    onToast(
      'success',
      'Pengumuman dipublikasikan',
      'Kini tampil di halaman Beranda.'
    );
  };

  const togglePinAnn = (id: string) => {
    onUpdateAnnouncements(
      announcements.map((a) => (a.id === id ? { ...a, pinned: !a.pinned } : a))
    );
  };

  const deleteAnn = (id: string) => {
    onUpdateAnnouncements(announcements.filter((a) => a.id !== id));
    onToast('info', 'Pengumuman dihapus');
  };

  // Save settings
  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings(settingsDraft);
    onToast(
      'success',
      'Pengaturan disimpan',
      'Periode aktif, batas waktu, dan informasi kontak telah diperbarui.'
    );
  };

  // Reusable Teacher Table Component
  const renderTeacherTable = (title: string, subtitle: string) => (
    <div className="card-surface overflow-hidden">
      {/* Header + Global Action Buttons */}
      <div className="p-5 sm:p-6 border-b border-slate-100 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base sm:text-lg font-bold text-[#0A2A5E]">
              {title}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#0A2A5E]/25 bg-white hover:bg-[#0A2A5E]/5 px-3.5 py-2 text-xs font-semibold text-[#0A2A5E] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Import Data Guru
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Export Excel (.xlsx)
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A2A5E] hover:bg-[#153E82] px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              Export PDF Rekap
            </button>
            <button
              type="button"
              disabled={zipLoading}
              onClick={handleDownloadZip}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-[#0A2A5E] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {zipLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Archive className="w-3.5 h-3.5" />
              )}
              Download Semua Berkas ZIP
            </button>
            <button
              type="button"
              onClick={() => setWaOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#C9A227] hover:bg-[#B8921E] px-3.5 py-2 text-xs font-bold text-[#0A2A5E] transition-colors whitespace-nowrap cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Kirim Reminder WA
            </button>
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 pt-2">
          <div className="lg:col-span-3 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari Nama / NUPTK / Sekolah..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-xs focus:border-[#0A2A5E]"
            />
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label="Filter Kecamatan"
              value={filterKec}
              onChange={(e) => {
                setFilterKec(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-[#0A2A5E]"
            >
              <option value="">Semua Kecamatan</option>
              {KECAMATAN_LIST.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label="Filter Sekolah"
              value={filterSekolah}
              onChange={(e) => {
                setFilterSekolah(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-[#0A2A5E]"
            >
              <option value="">Semua Sekolah</option>
              {schoolFilterOptions.map((sc) => (
                <option key={sc} value={sc}>
                  {sc}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-1">
            <select
              aria-label="Filter Periode"
              value={filterPeriode}
              onChange={(e) => {
                setFilterPeriode(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs focus:border-[#0A2A5E]"
            >
              <option value="">Periode</option>
              {PERIOD_LIST.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label="Filter Status"
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value as FinalStatus | '');
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-[#0A2A5E]"
            >
              <option value="">Semua Status</option>
              <option value="menunggu">Menunggu Verifikasi</option>
              <option value="disetujui">Disetujui</option>
              <option value="ditolak">Ditolak</option>
              <option value="belum_lengkap">Belum Lengkap</option>
            </select>
          </div>

          <div className="lg:col-span-2 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))
              }
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              {sortOrder === 'desc' ? 'Terbaru' : 'Terlama'}
            </button>
            {(search ||
              filterKec ||
              filterSekolah ||
              filterPeriode ||
              filterStatus) && (
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 px-2.5 py-2 text-xs font-medium text-slate-600 cursor-pointer"
                title="Reset filter"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Responsive Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[1160px]">
          <thead>
            <tr className="bg-[#F6F8FB] border-b border-slate-200 text-[11px] font-semibold text-[#0A2A5E]">
              <th className="py-3 px-3 text-center w-10">No</th>
              <th className="py-3 px-3">No Registrasi</th>
              <th className="py-3 px-3">Nama Guru</th>
              <th className="py-3 px-3">NIP</th>
              <th className="py-3 px-3">NUPTK</th>
              <th className="py-3 px-3">Sekolah</th>
              <th className="py-3 px-3">Kecamatan</th>
              <th className="py-3 px-3">Periode</th>
              <th className="py-3 px-3">Tanggal Kirim</th>
              <th className="py-3 px-3 text-center">Status A</th>
              <th className="py-3 px-3 text-center">Status B</th>
              <th className="py-3 px-3">Status Akhir</th>
              <th className="py-3 px-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {paginatedRows.length === 0 ? (
              <tr>
                <td
                  colSpan={13}
                  className="py-12 px-4 text-center text-slate-500"
                >
                  Tidak ada data guru yang sesuai dengan filter pencarian.
                </td>
              </tr>
            ) : (
              paginatedRows.map((row, idx) => {
                const aCnt = countTabAUploaded(row.tabA);
                const bCnt = countTabBUploaded(row.tabB[row.bulanLaporan]);
                const rowNum = (safePage - 1) * PAGE_SIZE + idx + 1;
                return (
                  <tr
                    key={row.id}
                    className="hover:bg-[#F8FAFD] transition-colors"
                  >
                    <td className="py-3 px-3 text-center text-slate-500 tabular-nums">
                      {rowNum}
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px] font-semibold text-[#0A2A5E] whitespace-nowrap">
                      {row.noRegistrasi}
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-900">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(row.id);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="text-left hover:text-[#0A2A5E] hover:underline underline-offset-2 cursor-pointer"
                      >
                        {row.nama}
                      </button>
                      <span className="block text-[10px] font-normal text-slate-400">
                        {row.statusKepegawaian}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px] text-slate-600 tabular-nums whitespace-nowrap">
                      {row.nip}
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px] text-slate-600 tabular-nums whitespace-nowrap">
                      {row.nuptk}
                    </td>
                    <td className="py-3 px-3 text-slate-700">{row.sekolah}</td>
                    <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                      {row.kecamatan}
                    </td>
                    <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                      <span className="font-medium">
                        {row.periode} {row.tahun}
                      </span>
                      <span className="block text-[10px] text-slate-400">
                        {row.bulanLaporan}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDateID(row.tanggalKirim)}
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <span
                        className={`font-mono text-[11px] font-semibold tabular-nums ${
                          aCnt === 5 ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {aCnt === 5 ? 'Lengkap' : 'Belum'} ({aCnt}/5)
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <span
                        className={`font-mono text-[11px] font-semibold tabular-nums ${
                          bCnt === 7 ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {bCnt === 7 ? 'Lengkap' : 'Belum'} ({bCnt}/7)
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <FinalStatusBadge status={row.statusAkhir} />
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(row.id);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="rounded-lg bg-[#0A2A5E] hover:bg-[#153E82] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors cursor-pointer"
                      >
                        Verifikasi
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="px-5 py-3.5 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
        <p className="tabular-nums">
          Menampilkan{' '}
          <strong>
            {filteredRows.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
            {Math.min(safePage * PAGE_SIZE, filteredRows.length)}
          </strong>{' '}
          dari <strong>{filteredRows.length}</strong> data guru (10 per halaman)
        </p>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-medium disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Sebelumnya
          </button>
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPage(p)}
              className={`w-8 h-8 rounded-lg text-xs font-semibold tabular-nums cursor-pointer ${
                p === safePage
                  ? 'bg-[#0A2A5E] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {p}
            </button>
          ))}
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-medium disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
          >
            Berikutnya
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* SIDEBAR ADMIN */}
        <aside className="w-full lg:w-[248px] shrink-0 lg:sticky lg:top-[88px]">
          <div className="card-surface p-3.5">
            <div className="px-3 py-2.5 border-b border-slate-100 mb-2 hidden lg:block">
              <p className="text-[11px] font-semibold text-[#9A7A14]">
                Panel Verifikator
              </p>
              <p className="text-xs font-mono text-[#0A2A5E] font-semibold truncate mt-0.5">
                {adminEmail}
              </p>
            </div>

            <nav
              className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0"
              aria-label="Menu Sidebar Admin"
            >
              {SIDEBAR_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id && !selectedSubmission;
                const badgeCount =
                  item.id === 'verifikasi'
                    ? submissions.filter((s) => s.statusAkhir === 'menunggu')
                        .length
                    : 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(null);
                      setActiveTab(item.id);
                    }}
                    className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#0A2A5E] text-white font-semibold'
                        : 'text-slate-600 hover:bg-[#F2F5FA] hover:text-[#0A2A5E]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-[#F0D573]' : 'text-slate-400'
                        }`}
                      />
                      {item.label}
                    </span>
                    {badgeCount > 0 && (
                      <span
                        className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-md tabular-nums ${
                          active
                            ? 'bg-[#C9A227] text-[#0A2A5E]'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="hidden lg:block mt-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={onLogout}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-medium text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Keluar Sesi Admin
              </button>
            </div>
          </div>
        </aside>

        {/* MAIN ADMIN VIEWPORT */}
        <div className="flex-1 min-w-0 w-full space-y-6">
          {/* Top Context Bar + Notification Bell */}
          <div className="card-surface px-5 py-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs text-slate-500">
                Admin ·{' '}
                {selectedSubmission
                  ? `Verifikasi / ${selectedSubmission.noRegistrasi}`
                  : SIDEBAR_ITEMS.find((i) => i.id === activeTab)?.label}
              </p>
              <h1 className="font-display text-lg sm:text-xl font-bold text-[#0A2A5E] truncate">
                {selectedSubmission
                  ? selectedSubmission.nama
                  : activeTab === 'dashboard'
                    ? 'Dashboard Monitoring TPG Kota Kupang'
                    : SIDEBAR_ITEMS.find((i) => i.id === activeTab)?.label}
              </h1>
            </div>

            <div className="flex items-center gap-3 shrink-0 relative">
              <span className="hidden sm:inline text-xs font-medium text-slate-500">
                {settings.periodeAktif} · {settings.tahunAktif}
              </span>
              {/* Live Notification Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  className="relative w-10 h-10 rounded-xl border border-slate-200 bg-[#F6F8FB] hover:bg-[#EAEFF7] flex items-center justify-center text-[#0A2A5E] transition-colors cursor-pointer"
                  aria-label={`Notifikasi: ${todaySubmissions.length} guru baru kirim hari ini`}
                >
                  <Bell className="w-4.5 h-4.5" />
                  {todaySubmissions.length > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[19px] h-[19px] px-1 rounded-full bg-red-600 text-white text-[10px] font-mono font-bold flex items-center justify-center tabular-nums">
                      {todaySubmissions.length}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white border border-slate-200 shadow-2xl z-30 overflow-hidden animate-fade-up">
                    <div className="px-4 py-3 bg-[#0A2A5E] text-white flex items-center justify-between">
                      <span className="text-xs font-bold">
                        Laporan Masuk Hari Ini ({todaySubmissions.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-[11px] text-white/75 hover:text-white cursor-pointer"
                      >
                        Tutup
                      </button>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                      {todaySubmissions.length === 0 ? (
                        <p className="p-4 text-xs text-slate-500 text-center">
                          Belum ada laporan baru hari ini.
                        </p>
                      ) : (
                        todaySubmissions.map((s) => (
                          <div
                            key={s.id}
                            className="p-3.5 hover:bg-slate-50 flex items-start justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#0A2A5E] truncate">
                                {s.nama}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate">
                                {s.sekolah} · Kec. {s.kecamatan}
                              </p>
                              <p className="text-[10px] font-mono text-slate-400 mt-0.5">
                                {s.noRegistrasi} ·{' '}
                                {formatDateID(s.tanggalKirim, true)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setNotifOpen(false);
                                setSelectedId(s.id);
                              }}
                              className="rounded-lg bg-[#0A2A5E] hover:bg-[#153E82] px-2.5 py-1.5 text-[11px] font-semibold text-white shrink-0 cursor-pointer"
                            >
                              Periksa
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* DETAIL VERIFICATION PAGE */}
          {selectedSubmission ? (
            <AdminVerifyDetailPage
              submission={selectedSubmission}
              settings={settings}
              onBack={() => setSelectedId(null)}
              onSaveVerification={(updated) => {
                onUpdateSubmission(updated);
                setSelectedId(null);
              }}
              onPreviewFile={onPreviewFile}
              onToast={onToast}
            />
          ) : (
            <>
              {/* ===== TAB: DASHBOARD ===== */}
              {activeTab === 'dashboard' && (
                <div className="space-y-6 animate-fade-up">
                  {/* 5 KPI Cards */}
                  <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
                    {[
                      {
                        label: 'Total Guru',
                        value: stats.totalGuru.toLocaleString('id-ID'),
                        sub: 'Penerima TPG aktif',
                        icon: Users,
                        tone: 'text-[#0A2A5E]',
                      },
                      {
                        label: 'Sudah Kumpul',
                        value: stats.sudahKumpul.toLocaleString('id-ID'),
                        sub: 'Laporan diterima',
                        icon: CheckCircle2,
                        tone: 'text-emerald-700',
                      },
                      {
                        label: 'Belum Kumpul',
                        value: stats.belumKumpul.toLocaleString('id-ID'),
                        sub: 'Menunggu pengiriman',
                        icon: Clock,
                        tone: 'text-amber-700',
                      },
                      {
                        label: 'Tidak Lengkap',
                        value: stats.tidakLengkap.toLocaleString('id-ID'),
                        sub: 'Ditolak / parsial',
                        icon: AlertTriangle,
                        tone: 'text-red-700',
                      },
                      {
                        label: 'Kepatuhan',
                        value: `${stats.percentage.toFixed(1).replace('.', ',')}%`,
                        sub: `Target ${settings.periodeAktif} ${settings.tahunAktif}`,
                        icon: Percent,
                        tone: 'text-[#9A7A14]',
                      },
                    ].map((kpi) => {
                      const Icon = kpi.icon;
                      return (
                        <div key={kpi.label} className="card-surface p-4 sm:p-5">
                          <div className="flex items-center justify-between text-slate-500">
                            <span className="text-xs font-medium">
                              {kpi.label}
                            </span>
                            <Icon className={`w-4 h-4 ${kpi.tone}`} />
                          </div>
                          <p
                            className={`font-display text-2xl sm:text-[26px] font-bold tabular-nums mt-2 ${kpi.tone}`}
                          >
                            {kpi.value}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {kpi.sub}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {/* 3 Charts */}
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                    {/* Bar Chart per Kecamatan */}
                    <div className="xl:col-span-7 card-surface p-5">
                      <h3 className="font-display text-sm font-bold text-[#0A2A5E]">
                        Pengumpulan Laporan per Kecamatan
                      </h3>
                      <p className="text-xs text-slate-500 mb-4">
                        Perbandingan guru sudah kumpul, belum kumpul, dan berkas tidak lengkap
                      </p>
                      <div className="h-[280px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={barChartData}
                            margin={{ top: 4, right: 8, left: -16, bottom: 20 }}
                          >
                            <CartesianGrid
                              strokeDasharray="3 3"
                              stroke="#E5E9F0"
                              vertical={false}
                            />
                            <XAxis
                              dataKey="kecamatan"
                              tick={{ fontSize: 11, fill: '#475569' }}
                              interval={0}
                              angle={-22}
                              textAnchor="end"
                            />
                            <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                            <Tooltip
                              contentStyle={{
                                borderRadius: 10,
                                border: '1px solid #E2E8F0',
                                fontSize: 12,
                              }}
                            />
                            <Legend
                              wrapperStyle={{ fontSize: 11, paddingTop: 10 }}
                            />
                            <Bar
                              dataKey="Sudah"
                              name="Sudah Kumpul"
                              fill="#0A2A5E"
                              radius={[4, 4, 0, 0]}
                            />
                            <Bar
                              dataKey="Belum"
                              name="Belum Kumpul"
                              fill="#C9A227"
                              radius={[4, 4, 0, 0]}
                            />
                            <Bar
                              dataKey="TidakLengkap"
                              name="Tidak Lengkap"
                              fill="#DC2626"
                              radius={[4, 4, 0, 0]}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    {/* Donut Chart Status Berkas */}
                    <div className="xl:col-span-5 card-surface p-5">
                      <h3 className="font-display text-sm font-bold text-[#0A2A5E]">
                        Status Berkas Masuk (Sampel Aktif)
                      </h3>
                      <p className="text-xs text-slate-500 mb-4">
                        Distribusi {submissions.length} laporan pada tabel verifikasi live
                      </p>
                      <div className="h-[280px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={donutChartData}
                              dataKey="value"
                              nameKey="name"
                              cx="50%"
                              cy="46%"
                              innerRadius={58}
                              outerRadius={88}
                              paddingAngle={3}
                            >
                              {donutChartData.map((entry) => (
                                <Cell key={entry.name} fill={entry.color} />
                              ))}
                            </Pie>
                            <Tooltip
                              contentStyle={{
                                borderRadius: 10,
                                border: '1px solid #E2E8F0',
                                fontSize: 12,
                              }}
                            />
                            <Legend wrapperStyle={{ fontSize: 11 }} />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>

                  {/* Line Chart Tren Pengumpulan per Minggu */}
                  <div className="card-surface p-5">
                    <h3 className="font-display text-sm font-bold text-[#0A2A5E]">
                      Tren Pengumpulan &amp; Verifikasi per Minggu ({settings.periodeAktif} {settings.tahunAktif})
                    </h3>
                    <p className="text-xs text-slate-500 mb-4">
                      Akumulasi laporan terkumpul dibanding laporan selesai diverifikasi
                    </p>
                    <div className="h-[240px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                          data={trendData}
                          margin={{ top: 8, right: 16, left: -12, bottom: 4 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#E5E9F0"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="minggu"
                            tick={{ fontSize: 11, fill: '#475569' }}
                          />
                          <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                          <Tooltip
                            contentStyle={{
                              borderRadius: 10,
                              border: '1px solid #E2E8F0',
                              fontSize: 12,
                            }}
                          />
                          <Legend wrapperStyle={{ fontSize: 11 }} />
                          <Line
                            type="monotone"
                            dataKey="terkumpul"
                            name="Total Terkumpul"
                            stroke="#0A2A5E"
                            strokeWidth={2.5}
                            dot={{ r: 3.5, fill: '#0A2A5E' }}
                          />
                          <Line
                            type="monotone"
                            dataKey="terverifikasi"
                            name="Selesai Diverifikasi"
                            stroke="#C9A227"
                            strokeWidth={2.5}
                            dot={{ r: 3.5, fill: '#C9A227' }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Main Table inside Dashboard */}
                  {renderTeacherTable(
                    'Tabel Rekap Laporan Guru',
                    'Klik nama guru atau tombol Verifikasi untuk membuka detail pemeriksaan 12 berkas.'
                  )}
                </div>
              )}

              {/* ===== TAB: DATA GURU ===== */}
              {activeTab === 'data-guru' && (
                <div className="space-y-4 animate-fade-up">
                  {/* Segmented Toggle */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="inline-flex items-center rounded-xl bg-white border border-slate-200 p-1 shadow-xs self-start">
                      <button
                        type="button"
                        onClick={() => setDataGuruSubTab('master')}
                        className={`rounded-lg px-4 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          dataGuruSubTab === 'master'
                            ? 'bg-[#0A2A5E] text-white'
                            : 'text-slate-600 hover:text-[#0A2A5E]'
                        }`}
                      >
                        Master Akun Guru ({teacherAccounts.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setDataGuruSubTab('laporan')}
                        className={`rounded-lg px-4 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          dataGuruSubTab === 'laporan'
                            ? 'bg-[#0A2A5E] text-white'
                            : 'text-slate-600 hover:text-[#0A2A5E]'
                        }`}
                      >
                        Laporan TPG Masuk ({submissions.length})
                      </button>
                    </div>
                    <p className="text-xs text-slate-500">
                      Guru yang diimport langsung dapat login di{' '}
                      <span className="font-semibold text-[#0A2A5E]">
                        Portal Guru
                      </span>{' '}
                      memakai NUPTK atau Email.
                    </p>
                  </div>

                  {dataGuruSubTab === 'master' ? (
                    <div className="card-surface overflow-hidden">
                      {/* Header + Action Buttons */}
                      <div className="p-5 sm:p-6 border-b border-slate-100 space-y-4">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                          <div>
                            <h3 className="font-display text-base sm:text-lg font-bold text-[#0A2A5E]">
                              Master Data &amp; Akun Guru (TPG)
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5">
                              Kelola akun guru terdaftar, aktifkan/nonaktifkan akses login, atur ulang password, import Excel/CSV, dan ekspor direktori guru.
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setImportOpen(true)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#C9A227] hover:bg-[#B8921E] px-3.5 py-2 text-xs font-bold text-[#0A2A5E] transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <Upload className="w-3.5 h-3.5" />
                              Import Excel / CSV
                            </button>
                            <button
                              type="button"
                              onClick={handleDownloadTemplate}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-[#0A2A5E] transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Download Template
                            </button>
                            <button
                              type="button"
                              onClick={() => setAddTeacherOpen(true)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A2A5E] hover:bg-[#153E82] px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <UserPlus className="w-3.5 h-3.5" />
                              Tambah Guru
                            </button>
                            <button
                              type="button"
                              onClick={handleExportMasterExcel}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <FileSpreadsheet className="w-3.5 h-3.5" />
                              Export Master (.xlsx)
                            </button>
                          </div>
                        </div>

                        {/* Search & Filters */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 pt-1">
                          <div className="lg:col-span-6 relative">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="text"
                              value={masterSearch}
                              onChange={(e) => {
                                setMasterSearch(e.target.value);
                                setMasterPage(1);
                              }}
                              placeholder="Cari nama guru, NUPTK, NIP, sekolah, atau email..."
                              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 py-2 text-xs text-[#0F1E36] focus:bg-white focus:border-[#0A2A5E] focus:outline-none"
                            />
                          </div>
                          <div className="lg:col-span-3">
                            <select
                              value={masterKec}
                              onChange={(e) => {
                                setMasterKec(e.target.value);
                                setMasterPage(1);
                              }}
                              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#0F1E36] focus:border-[#0A2A5E] focus:outline-none"
                            >
                              <option value="">Semua Kecamatan</option>
                              {KECAMATAN_LIST.map((k) => (
                                <option key={k} value={k}>
                                  {k}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="lg:col-span-2">
                            <select
                              value={masterStatus}
                              onChange={(e) => {
                                setMasterStatus(
                                  e.target.value as EmploymentStatus | ''
                                );
                                setMasterPage(1);
                              }}
                              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#0F1E36] focus:border-[#0A2A5E] focus:outline-none"
                            >
                              <option value="">Semua Status</option>
                              {EMPLOYMENT_STATUS_LIST.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="lg:col-span-1">
                            <button
                              type="button"
                              onClick={() => {
                                setMasterSearch('');
                                setMasterKec('');
                                setMasterStatus('');
                                setMasterPage(1);
                              }}
                              disabled={
                                !masterSearch && !masterKec && !masterStatus
                              }
                              className="w-full rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 px-2 py-2 text-xs font-medium text-slate-600 cursor-pointer"
                            >
                              Reset
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Table */}
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse min-w-[960px]">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                              <th className="py-3 px-4 w-12">No</th>
                              <th className="py-3 px-4">Nama Guru</th>
                              <th className="py-3 px-4">NIP / NUPTK</th>
                              <th className="py-3 px-4">Sekolah</th>
                              <th className="py-3 px-4">Kecamatan</th>
                              <th className="py-3 px-4">Status</th>
                              <th className="py-3 px-4">Kontak / Email</th>
                              <th className="py-3 px-4">Status Akun</th>
                              <th className="py-3 px-4">Laporan TPG</th>
                              <th className="py-3 px-4 text-right">Aksi</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-xs">
                            {paginatedMasterAccounts.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={10}
                                  className="py-12 px-4 text-center text-slate-500"
                                >
                                  Tidak ada akun guru yang sesuai dengan filter.
                                  Gunakan tombol{' '}
                                  <button
                                    type="button"
                                    onClick={() => setImportOpen(true)}
                                    className="font-semibold text-[#0A2A5E] underline cursor-pointer"
                                  >
                                    Import Excel / CSV
                                  </button>{' '}
                                  untuk menambahkan data guru.
                                </td>
                              </tr>
                            ) : (
                              paginatedMasterAccounts.map((acc, idx) => {
                                const rowNo =
                                  (safeMasterPage - 1) * PAGE_SIZE + idx + 1;
                                const teacherReports = submissions
                                  .filter(
                                    (s) =>
                                      s.teacherId === acc.id ||
                                      s.nuptk === acc.nuptk
                                  )
                                  .sort(
                                    (a, b) =>
                                      new Date(b.tanggalKirim).getTime() -
                                      new Date(a.tanggalKirim).getTime()
                                  );
                                const latestReport = teacherReports[0];
                                return (
                                  <tr
                                    key={acc.id}
                                    className={`transition-colors ${
                                      acc.isActive
                                        ? 'hover:bg-slate-50/80'
                                        : 'bg-red-50/35 hover:bg-red-50/60'
                                    }`}
                                  >
                                    <td className="py-3.5 px-4 text-slate-500 tabular-nums">
                                      {rowNo}
                                    </td>
                                    <td className="py-3.5 px-4">
                                      <p className="font-semibold text-[#0A2A5E]">
                                        {acc.nama}
                                      </p>
                                      {(acc.nrg || acc.noSerdik) && (
                                        <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                                          {acc.nrg ? `NRG: ${acc.nrg}` : ''}
                                          {acc.nrg && acc.noSerdik ? ' · ' : ''}
                                          {acc.noSerdik
                                            ? `Serdik: ${acc.noSerdik}`
                                            : ''}
                                        </p>
                                      )}
                                    </td>
                                    <td className="py-3.5 px-4 font-mono text-[11px] tabular-nums">
                                      <div className="text-[#0F1E36] font-medium">
                                        {acc.nuptk}
                                      </div>
                                      <div className="text-slate-400">
                                        {acc.nip === '0000000000000000'
                                          ? 'Non-NIP'
                                          : acc.nip}
                                      </div>
                                    </td>
                                    <td className="py-3.5 px-4 text-slate-700 font-medium">
                                      {acc.sekolah}
                                    </td>
                                    <td className="py-3.5 px-4 text-slate-600">
                                      {acc.kecamatan}
                                    </td>
                                    <td className="py-3.5 px-4">
                                      <span className="inline-block rounded-md bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11px] font-semibold text-[#0A2A5E]">
                                        {acc.statusKepegawaian}
                                      </span>
                                    </td>
                                    <td className="py-3.5 px-4">
                                      <div className="text-slate-700 font-mono text-[11px]">
                                        {acc.noHp || '-'}
                                      </div>
                                      <div className="text-slate-500 text-[11px] truncate max-w-[180px]">
                                        {acc.email}
                                      </div>
                                    </td>
                                    <td className="py-3.5 px-4 space-y-1">
                                      <span
                                        className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                                          acc.isActive
                                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                            : 'bg-red-50 border-red-200 text-red-700'
                                        }`}
                                      >
                                        {acc.isActive ? 'Aktif' : 'Nonaktif'}
                                      </span>
                                      <div>
                                        <span
                                          className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-medium ${
                                            acc.hasPassword
                                              ? 'bg-slate-50 border-slate-200 text-slate-600'
                                              : 'bg-amber-50 border-amber-200 text-amber-800'
                                          }`}
                                        >
                                          {acc.hasPassword
                                            ? 'Sudah Aktivasi'
                                            : 'Belum Aktivasi'}
                                        </span>
                                      </div>
                                    </td>
                                    <td className="py-3.5 px-4">
                                      {latestReport ? (
                                        <div className="space-y-1">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setSelectedId(latestReport.id)
                                            }
                                            className="cursor-pointer hover:opacity-85 transition-opacity"
                                            title="Buka detail verifikasi laporan terakhir"
                                          >
                                            <FinalStatusBadge
                                              status={latestReport.statusAkhir}
                                            />
                                          </button>
                                          <p className="text-[11px] text-slate-500 tabular-nums">
                                            {teacherReports.length} laporan (
                                            {latestReport.periode})
                                          </p>
                                        </div>
                                      ) : (
                                        <span className="text-[11px] font-medium text-slate-400">
                                          Belum kumpul
                                        </span>
                                      )}
                                    </td>
                                    <td className="py-3.5 px-4 text-right">
                                      {confirmDeleteId === acc.id ? (
                                        <div className="inline-flex items-center gap-1.5">
                                          <span className="text-[11px] font-semibold text-red-700">
                                            Yakin?
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              onDeleteTeacher(acc.id);
                                              setConfirmDeleteId(null);
                                            }}
                                            className="rounded-md bg-red-600 hover:bg-red-700 px-2 py-1 text-[11px] font-bold text-white cursor-pointer"
                                          >
                                            Ya
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setConfirmDeleteId(null)
                                            }
                                            className="rounded-md border border-slate-300 px-2 py-1 text-[11px] text-slate-600 cursor-pointer"
                                          >
                                            Batal
                                          </button>
                                        </div>
                                      ) : (
                                        <div className="inline-flex items-center gap-1.5">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              onToggleTeacherActive(
                                                acc.id,
                                                !acc.isActive
                                              )
                                            }
                                            title={
                                              acc.isActive
                                                ? 'Nonaktifkan akses login guru ini'
                                                : 'Aktifkan kembali akun guru ini'
                                            }
                                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
                                              acc.isActive
                                                ? 'border-amber-200 bg-amber-50/70 hover:bg-amber-100 text-amber-800'
                                                : 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                                            }`}
                                          >
                                            <Power className="w-3 h-3" />
                                            {acc.isActive
                                              ? 'Nonaktifkan'
                                              : 'Aktifkan'}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setPasswordModalTarget(acc);
                                              setTempPasswordInput('');
                                            }}
                                            title="Atur password sementara atau reset ke belum aktivasi"
                                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-[#0A2A5E] cursor-pointer"
                                          >
                                            <KeyRound className="w-3 h-3" />
                                            Atur PW
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setConfirmDeleteId(acc.id)
                                            }
                                            title="Hapus akun guru"
                                            className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-red-50/70 hover:bg-red-100 p-1.5 text-red-700 cursor-pointer"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>

                      {/* Pagination */}
                      <div className="px-5 py-3.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
                        <p className="tabular-nums">
                          Menampilkan{' '}
                          <span className="font-semibold text-[#0A2A5E]">
                            {filteredMasterAccounts.length === 0
                              ? 0
                              : (safeMasterPage - 1) * PAGE_SIZE + 1}
                            –
                            {Math.min(
                              safeMasterPage * PAGE_SIZE,
                              filteredMasterAccounts.length
                            )}
                          </span>{' '}
                          dari{' '}
                          <span className="font-semibold text-[#0A2A5E]">
                            {filteredMasterAccounts.length}
                          </span>{' '}
                          akun guru
                        </p>
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={safeMasterPage <= 1}
                            onClick={() =>
                              setMasterPage((p) => Math.max(1, p - 1))
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 px-2.5 py-1.5 text-xs font-medium text-[#0A2A5E] cursor-pointer"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                            Prev
                          </button>
                          <span className="px-2 font-mono text-xs tabular-nums text-[#0A2A5E]">
                            {safeMasterPage} / {masterTotalPages}
                          </span>
                          <button
                            type="button"
                            disabled={safeMasterPage >= masterTotalPages}
                            onClick={() =>
                              setMasterPage((p) =>
                                Math.min(masterTotalPages, p + 1)
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 px-2.5 py-1.5 text-xs font-medium text-[#0A2A5E] cursor-pointer"
                          >
                            Next
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    renderTeacherTable(
                      'Direktori Laporan Sertifikasi (TPG)',
                      'Kelola, cari, saring, verifikasi, dan ekspor laporan TPG yang telah dikirim guru.'
                    )
                  )}
                </div>
              )}

              {/* ===== TAB: VERIFIKASI ===== */}
              {activeTab === 'verifikasi' && (
                <div className="space-y-4 animate-fade-up">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="card-surface p-4 bg-amber-50/60 border-amber-200">
                      <p className="text-xs font-medium text-amber-900">
                        Antrean Menunggu Verifikasi
                      </p>
                      <p className="font-display text-2xl font-bold text-amber-900 tabular-nums mt-1">
                        {
                          submissions.filter((s) => s.statusAkhir === 'menunggu')
                            .length
                        }{' '}
                        guru
                      </p>
                    </div>
                    <div className="card-surface p-4 bg-red-50/60 border-red-200">
                      <p className="text-xs font-medium text-red-900">
                        Menunggu Perbaikan (Ditolak)
                      </p>
                      <p className="font-display text-2xl font-bold text-red-800 tabular-nums mt-1">
                        {
                          submissions.filter((s) => s.statusAkhir === 'ditolak')
                            .length
                        }{' '}
                        guru
                      </p>
                    </div>
                    <div className="card-surface p-4 bg-emerald-50/60 border-emerald-200">
                      <p className="text-xs font-medium text-emerald-900">
                        Sudah Disetujui
                      </p>
                      <p className="font-display text-2xl font-bold text-emerald-800 tabular-nums mt-1">
                        {
                          submissions.filter((s) => s.statusAkhir === 'disetujui')
                            .length
                        }{' '}
                        guru
                      </p>
                    </div>
                  </div>
                  {renderTeacherTable(
                    'Antrean Verifikasi Berkas Guru',
                    'Diurutkan otomatis: Menunggu Verifikasi → Ditolak → Belum Lengkap → Disetujui.'
                  )}
                </div>
              )}

              {/* ===== TAB: REKAP LAPORAN ===== */}
              {activeTab === 'rekap' && (
                <div className="space-y-6 animate-fade-up">
                  <div className="card-surface overflow-hidden">
                    <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h3 className="font-display text-base font-bold text-[#0A2A5E]">
                          Rekapitulasi Kepatuhan per Kecamatan
                        </h3>
                        <p className="text-xs text-slate-500">
                          Periode {settings.periodeAktif} Tahun{' '}
                          {settings.tahunAktif} — Kota Kupang
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleExportExcel}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5" />
                          Export Excel
                        </button>
                        <button
                          type="button"
                          onClick={handleExportPdf}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A2A5E] hover:bg-[#153E82] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          Export PDF
                        </button>
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#F6F8FB] border-b border-slate-200 text-[#0A2A5E] font-semibold">
                            <th className="py-3 px-4">Kecamatan</th>
                            <th className="py-3 px-4 text-right">Total Guru</th>
                            <th className="py-3 px-4 text-right">
                              Sudah Kumpul
                            </th>
                            <th className="py-3 px-4 text-right">
                              Belum Kumpul
                            </th>
                            <th className="py-3 px-4 text-right">
                              Tidak Lengkap
                            </th>
                            <th className="py-3 px-4 w-52">Persentase</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {barChartData.map((row) => {
                            const total =
                              row.Sudah + row.Belum + row.TidakLengkap;
                            const pct =
                              total > 0 ? (row.Sudah / total) * 100 : 0;
                            return (
                              <tr
                                key={row.kecamatan}
                                className="hover:bg-slate-50"
                              >
                                <td className="py-3 px-4 font-semibold text-[#0A2A5E]">
                                  Kec. {row.kecamatan}
                                </td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums">
                                  {total}
                                </td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                                  {row.Sudah}
                                </td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                                  {row.Belum}
                                </td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums text-red-700">
                                  {row.TidakLengkap}
                                </td>
                                <td className="py-3 px-4">
                                  <div className="flex items-center gap-2">
                                    <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                                      <div
                                        className="h-full rounded-full bg-[#0A2A5E]"
                                        style={{ width: `${pct}%` }}
                                      />
                                    </div>
                                    <span className="font-mono text-[11px] font-semibold tabular-nums w-12 text-right">
                                      {pct.toFixed(1).replace('.', ',')}%
                                    </span>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                  {renderTeacherTable(
                    'Rincian Rekap Individu Guru',
                    'Gunakan filter untuk menyiapkan ekspor laporan per kecamatan atau sekolah.'
                  )}
                </div>
              )}

              {/* ===== TAB: PENGUMUMAN ===== */}
              {activeTab === 'pengumuman' && (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 animate-fade-up">
                  <form
                    onSubmit={handleAddAnnouncement}
                    className="xl:col-span-5 card-surface p-6 space-y-4 self-start"
                  >
                    <h3 className="font-display text-base font-bold text-[#0A2A5E]">
                      Buat Pengumuman Baru
                    </h3>
                    <div>
                      <label className="block text-xs font-semibold text-[#0A2A5E] mb-1.5">
                        Judul Pengumuman
                      </label>
                      <input
                        type="text"
                        required
                        value={annTitle}
                        onChange={(e) => setAnnTitle(e.target.value)}
                        placeholder="Contoh: Perpanjangan Unggah SKBK TW 4"
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0A2A5E]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0A2A5E] mb-1.5">
                        Kategori
                      </label>
                      <select
                        value={annCat}
                        onChange={(e) =>
                          setAnnCat(e.target.value as Announcement['kategori'])
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
                      >
                        <option value="Penting">Penting</option>
                        <option value="Jadwal">Jadwal</option>
                        <option value="Panduan">Panduan</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0A2A5E] mb-1.5">
                        Isi Pengumuman
                      </label>
                      <textarea
                        rows={4}
                        required
                        value={annBody}
                        onChange={(e) => setAnnBody(e.target.value)}
                        placeholder="Tuliskan informasi lengkap untuk guru se-Kota Kupang..."
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0A2A5E]"
                      />
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={annPinned}
                        onChange={(e) => setAnnPinned(e.target.checked)}
                        className="w-4 h-4 accent-[#0A2A5E]"
                      />
                      Sematkan di urutan paling atas Beranda
                    </label>
                    <button
                      type="submit"
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0A2A5E] hover:bg-[#153E82] px-4 py-2.5 text-sm font-bold text-white cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Publikasikan Pengumuman
                    </button>
                  </form>

                  <div className="xl:col-span-7 space-y-3.5">
                    {announcements.map((a) => (
                      <div
                        key={a.id}
                        className={`card-surface p-5 ${
                          a.pinned ? 'border-[#E5CA72] bg-[#FDFBF4]' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2 text-xs text-slate-500">
                              <span className="font-semibold text-[#0A2A5E]">
                                {a.kategori}
                              </span>
                              <span>·</span>
                              <span className="tabular-nums">
                                {formatDateID(a.tanggal)}
                              </span>
                              {a.pinned && (
                                <>
                                  <span>·</span>
                                  <span className="text-[#9A7A14] font-semibold">
                                    Disematkan
                                  </span>
                                </>
                              )}
                            </div>
                            <h4 className="font-display text-sm sm:text-base font-bold text-[#0A2A5E] mt-1">
                              {a.judul}
                            </h4>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => togglePinAnn(a.id)}
                              className={`p-2 rounded-lg border text-xs cursor-pointer ${
                                a.pinned
                                  ? 'bg-[#FEF8E2] border-[#E5CA72] text-[#9A7A14]'
                                  : 'bg-white border-slate-200 text-slate-400 hover:text-[#0A2A5E]'
                              }`}
                              title={a.pinned ? 'Lepas sematan' : 'Sematkan'}
                            >
                              <Pin className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteAnn(a.id)}
                              className="p-2 rounded-lg border border-slate-200 bg-white text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                              title="Hapus pengumuman"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                          {a.isi}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ===== TAB: PENGATURAN ===== */}
              {activeTab === 'pengaturan' && (
                <div className="space-y-6 animate-fade-up max-w-3xl">
                  <form
                    onSubmit={handleSaveSettings}
                    className="card-surface p-6 sm:p-8 space-y-6"
                  >
                  <div className="pb-4 border-b border-slate-100">
                    <h3 className="font-display text-base font-bold text-[#0A2A5E]">
                      Pengaturan Periode Aktif &amp; Informasi Sistem
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Perubahan langsung tersimpan ke server Si LARU dan memperbarui halaman Beranda serta Panduan.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#0A2A5E] mb-1.5">
                        Periode Aktif
                      </label>
                      <select
                        value={settingsDraft.periodeAktif}
                        onChange={(e) =>
                          setSettingsDraft((s) => ({
                            ...s,
                            periodeAktif: e.target.value as PeriodKey,
                          }))
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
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
                        Tahun Aktif
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.tahunAktif}
                        onChange={(e) =>
                          setSettingsDraft((s) => ({
                            ...s,
                            tahunAktif: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0A2A5E] mb-1.5">
                        Label Batas Kumpul (WITA)
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.batasKumpulLabel}
                        onChange={(e) =>
                          setSettingsDraft((s) => ({
                            ...s,
                            batasKumpulLabel: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0A2A5E] mb-1.5">
                        Target Countdown (ISO WITA)
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.batasKumpulISO}
                        onChange={(e) =>
                          setSettingsDraft((s) => ({
                            ...s,
                            batasKumpulISO: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0A2A5E] mb-1.5">
                        WhatsApp Admin Si LARU
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.kontakWA}
                        onChange={(e) =>
                          setSettingsDraft((s) => ({
                            ...s,
                            kontakWA: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0A2A5E] mb-1.5">
                        Email Resmi
                      </label>
                      <input
                        type="email"
                        value={settingsDraft.kontakEmail}
                        onChange={(e) =>
                          setSettingsDraft((s) => ({
                            ...s,
                            kontakEmail: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-[#0A2A5E] mb-1.5">
                        Alamat Kantor Kementerian Agama
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.alamatDinas}
                        onChange={(e) =>
                          setSettingsDraft((s) => ({
                            ...s,
                            alamatDinas: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-[#0A2A5E] mb-1.5">
                        Nama Koordinator Verifikator Default
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.namaVerifikatorDefault}
                        onChange={(e) =>
                          setSettingsDraft((s) => ({
                            ...s,
                            namaVerifikatorDefault: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                      />
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    {!confirmReset ? (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 px-4 py-2.5 text-xs font-semibold text-red-700 cursor-pointer self-start"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset Data Demo Awal
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-red-700">
                          Yakin reset semua data?
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onResetDemoData();
                            setConfirmReset(false);
                          }}
                          className="rounded-lg bg-red-600 hover:bg-red-700 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                        >
                          Ya, Reset
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-600 cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    )}

                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0A2A5E] hover:bg-[#153E82] px-6 py-2.5 text-sm font-bold text-white cursor-pointer"
                    >
                      <Save className="w-4 h-4" />
                      Simpan Pengaturan
                    </button>
                  </div>
                  </form>

                  {/* Backup & Restore Database (JSON) */}
                  <div className="card-surface p-6 sm:p-8 space-y-5">
                    <div className="pb-4 border-b border-slate-100 flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#0A2A5E]/8 text-[#0A2A5E] flex items-center justify-center shrink-0">
                        <Database className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-display text-base font-bold text-[#0A2A5E]">
                          Backup &amp; Restore Database (JSON)
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                          Unduh salinan lengkap database Si LARU dalam format JSON untuk keperluan arsip dinas atau pemulihan data kapan saja.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-center">
                        <p className="font-display text-xl font-bold text-[#0A2A5E] tabular-nums">
                          {teacherAccounts.length}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Master Akun Guru
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-center">
                        <p className="font-display text-xl font-bold text-[#0A2A5E] tabular-nums">
                          {submissions.length}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Laporan TPG
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-center">
                        <p className="font-display text-xl font-bold text-[#0A2A5E] tabular-nums">
                          {announcements.length}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Pengumuman
                        </p>
                      </div>
                    </div>

                    <input
                      ref={restoreInputRef}
                      type="file"
                      accept=".json,application/json"
                      onChange={handleRestoreFileChange}
                      className="hidden"
                    />

                    {pendingBackup ? (
                      <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3">
                        <p className="text-xs font-bold text-amber-950">
                          Konfirmasi Restore Database
                        </p>
                        <p className="text-xs text-amber-900 leading-relaxed">
                          File backup bertanggal{' '}
                          <span className="font-semibold">
                            {formatDateID(pendingBackup.exportedAt)}
                          </span>{' '}
                          berisi{' '}
                          <span className="font-semibold tabular-nums">
                            {pendingBackup.teacherAccounts.length} akun guru
                          </span>
                          ,{' '}
                          <span className="font-semibold tabular-nums">
                            {pendingBackup.submissions.length} laporan TPG
                          </span>
                          , dan{' '}
                          <span className="font-semibold tabular-nums">
                            {pendingBackup.announcements.length} pengumuman
                          </span>
                          . Data lokal saat ini akan digantikan oleh file ini.
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onRestoreBackup(pendingBackup);
                              setSettingsDraft(pendingBackup.settings);
                              setPendingBackup(null);
                            }}
                            className="rounded-lg bg-[#0A2A5E] hover:bg-[#153E82] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                          >
                            Ya, Terapkan Restore
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingBackup(null)}
                            className="rounded-lg border border-amber-300 bg-white hover:bg-amber-100/50 px-4 py-2 text-xs font-semibold text-amber-900 cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={handleBackupJson}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#0A2A5E] hover:bg-[#153E82] px-5 py-2.5 text-xs font-bold text-white transition-colors cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                          Download Backup (.json)
                        </button>
                        <button
                          type="button"
                          onClick={() => restoreInputRef.current?.click()}
                          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-5 py-2.5 text-xs font-semibold text-[#0A2A5E] transition-colors cursor-pointer"
                        >
                          <Upload className="w-4 h-4" />
                          Restore dari Backup (.json)
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* WhatsApp Reminder Modal */}
      <ReminderWaModal
        open={waOpen}
        onClose={() => setWaOpen(false)}
        submissions={submissions}
        settings={settings}
        onToast={onToast}
      />

      {/* Import Teachers Excel / CSV Modal */}
      <ImportTeachersModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        existingAccounts={teacherAccounts}
        onConfirmImport={(rows, options) => {
          onImportTeachers(rows, options);
          setImportOpen(false);
          setActiveTab('data-guru');
          setDataGuruSubTab('master');
          setMasterPage(1);
        }}
        onToast={onToast}
      />

      {/* Manual Add Teacher Modal */}
      <AddTeacherModal
        open={addTeacherOpen}
        onClose={() => setAddTeacherOpen(false)}
        existingAccounts={teacherAccounts}
        onAdd={(account) => {
          onAddTeacher(account);
          setAddTeacherOpen(false);
          setActiveTab('data-guru');
          setDataGuruSubTab('master');
          setMasterPage(1);
        }}
        onToast={onToast}
      />

      {/* Manage Teacher Password / Reset Activation Modal */}
      {passwordModalTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#071E45]/65 p-4"
          onClick={() => setPasswordModalTarget(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md rounded-[16px] bg-white p-6 shadow-2xl border border-slate-200 animate-fade-up space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-display text-base font-bold text-[#0A2A5E]">
                  Kelola Password Akun Guru
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {passwordModalTarget.nama} · NUPTK {passwordModalTarget.nuptk}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPasswordModalTarget(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (tempPasswordInput.length < 8) {
                  onToast(
                    'error',
                    'Password minimal 8 karakter',
                    'Masukkan password sementara minimal 8 karakter.'
                  );
                  return;
                }
                setSavingPasswordModal(true);
                const ok = await onSetTeacherPassword(passwordModalTarget.id, {
                  newPassword: tempPasswordInput,
                });
                setSavingPasswordModal(false);
                if (ok) {
                  setPasswordModalTarget(null);
                  setTempPasswordInput('');
                }
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-semibold text-[#0A2A5E] mb-1">
                  Tetapkan Password Sementara (min. 8 karakter)
                </label>
                <input
                  type="text"
                  minLength={8}
                  value={tempPasswordInput}
                  onChange={(e) => setTempPasswordInput(e.target.value)}
                  placeholder="Contoh: SilaruKupang2026"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono"
                />
              </div>
              <button
                type="submit"
                disabled={savingPasswordModal}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0A2A5E] hover:bg-[#153E82] disabled:opacity-60 px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
              >
                {savingPasswordModal ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <KeyRound className="w-4 h-4" />
                )}
                Simpan Password Sementara
              </button>
            </form>

            <div className="pt-3 border-t border-slate-100 space-y-2">
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Atau kosongkan password agar guru mengaktivasi ulang akunnya sendiri menggunakan NUPTK dan NIP/Email terdaftar:
              </p>
              <button
                type="button"
                disabled={savingPasswordModal}
                onClick={async () => {
                  setSavingPasswordModal(true);
                  const ok = await onSetTeacherPassword(
                    passwordModalTarget.id,
                    { clearPassword: true }
                  );
                  setSavingPasswordModal(false);
                  if (ok) {
                    setPasswordModalTarget(null);
                    setTempPasswordInput('');
                  }
                }}
                className="w-full rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 px-4 py-2 text-xs font-semibold text-amber-900 cursor-pointer"
              >
                Reset ke Status Belum Aktivasi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
