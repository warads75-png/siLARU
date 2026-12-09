import { ArrowUp } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  Announcement,
  AppSettings,
  PageRoute,
  PreviewFilePayload,
  TeacherAccount,
  TeacherSubmission,
  ToastItem,
  ToastType,
  UploadedDoc,
} from './types/bindu';
import { countTabAUploaded, INITIAL_SETTINGS } from './data/seed';
import {
  adminCreateTeacher,
  adminDeleteTeacher,
  adminImportTeachers,
  adminResetDemo,
  adminRestoreBackup,
  adminUpdateAnnouncements,
  adminUpdateSettings,
  adminUpdateTeacherAccount,
  adminVerifySubmission,
  ApiError,
  fetchAdminOverview,
  fetchPublicHome,
  fetchTeacherPortalData,
  PublicHomeResponse,
  resubmitTeacherDocs,
  submitTeacherReport,
  updateTeacherProfile,
} from './utils/api';
import { clearDraft } from './utils/storage';
import { FullBackupPayload, ParsedTeacherRow } from './utils/teacherImport';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { ToastContainer } from './components/ToastContainer';
import { FilePreviewModal } from './components/FilePreviewModal';
import { SkeletonLoader } from './components/SkeletonLoader';
import { HomePage } from './pages/HomePage';
import { SubmitReportPage, SubmitReportPayload } from './pages/SubmitReportPage';
import { CheckStatusPage } from './pages/CheckStatusPage';
import { GuidePage } from './pages/GuidePage';
import { TeacherAuthPage } from './pages/TeacherAuthPage';
import {
  TeacherDashboardPage,
  TeacherProfileUpdatePayload,
} from './pages/TeacherDashboardPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

const DEFAULT_PUBLIC_STATS: PublicHomeResponse['stats'] = {
  totalGuru: 0,
  sudahKumpul: 0,
  belumKumpul: 0,
  tidakLengkap: 0,
  percentage: 0,
};

export default function App() {
  const [route, setRoute] = useState<PageRoute>('beranda');
  const [isTransitioning, setIsTransitioning] = useState(false);

  // Public homepage state (no PII)
  const [publicStats, setPublicStats] = useState<PublicHomeResponse['stats']>(
    DEFAULT_PUBLIC_STATS
  );
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [settings, setSettings] = useState<AppSettings>(INITIAL_SETTINGS);

  // In-memory authenticated sessions only (no localStorage/sessionStorage tokens)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authRole, setAuthRole] = useState<'admin' | 'teacher' | null>(null);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);

  // Authenticated Teacher state (strictly own profile + own reports)
  const [activeTeacher, setActiveTeacher] = useState<TeacherAccount | null>(
    null
  );
  const [mySubmissions, setMySubmissions] = useState<TeacherSubmission[]>([]);
  const [pendingTeacherRoute, setPendingTeacherRoute] =
    useState<PageRoute | null>(null);

  // Authenticated Admin state
  const [adminAccounts, setAdminAccounts] = useState<TeacherAccount[]>([]);
  const [adminSubmissions, setAdminSubmissions] = useState<TeacherSubmission[]>(
    []
  );

  // Report submission helpers
  const [prefillTabA, setPrefillTabA] = useState<Record<
    string,
    UploadedDoc
  > | null>(null);
  const [submitFormKey, setSubmitFormKey] = useState(0);
  const [checkQuery, setCheckQuery] = useState<{
    nuptk: string;
    noReg: string;
  } | null>(null);

  const [previewFile, setPreviewFile] = useState<PreviewFilePayload | null>(
    null
  );
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [showBackTop, setShowBackTop] = useState(false);

  const isAdminLoggedIn = authRole === 'admin' && Boolean(authToken && adminEmail);
  const isTeacherLoggedIn =
    authRole === 'teacher' && Boolean(authToken && activeTeacher);

  const pushToast = useCallback(
    (type: ToastType, title: string, message?: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshPublicHome = useCallback(async () => {
    try {
      const data = await fetchPublicHome();
      setPublicStats(data.stats);
      setAnnouncements(data.announcements);
      setSettings((prev) => ({ ...prev, ...data.settings }));
    } catch {
      // Keep existing state if public fetch fails transiently
    }
  }, []);

  useEffect(() => {
    void refreshPublicHome();
  }, [refreshPublicHome]);

  useEffect(() => {
    const onScroll = () => setShowBackTop(window.scrollY > 320);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const transitionToRoute = useCallback(
    (target: PageRoute) => {
      if (target === route) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      setIsTransitioning(true);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      window.setTimeout(() => {
        setRoute(target);
        setIsTransitioning(false);
      }, 140);
    },
    [route]
  );

  const navigate = useCallback(
    (target: PageRoute) => {
      // Enforce strict role boundaries
      if (
        (target === 'dashboard-guru' ||
          target === 'kirim-laporan' ||
          target === 'cek-status') &&
        !isTeacherLoggedIn
      ) {
        setPendingTeacherRoute(target);
        pushToast(
          'info',
          'Login Guru Diperlukan',
          'Silakan masuk menggunakan akun guru terdaftar Anda terlebih dahulu.'
        );
        transitionToRoute('login-guru');
        return;
      }

      if (target === 'admin' && isTeacherLoggedIn) {
        pushToast(
          'error',
          'Akses Ditolak',
          'Akun guru tidak diperbolehkan mengakses Dashboard Admin.'
        );
        transitionToRoute('dashboard-guru');
        return;
      }

      if (target === 'admin' && !isAdminLoggedIn) {
        transitionToRoute('login-admin');
        return;
      }

      if (target === 'login-guru' && isTeacherLoggedIn) {
        transitionToRoute('dashboard-guru');
        return;
      }

      if (target === 'login-admin' && isAdminLoggedIn) {
        transitionToRoute('admin');
        return;
      }

      transitionToRoute(target);
    },
    [isTeacherLoggedIn, isAdminLoggedIn, pushToast, transitionToRoute]
  );

  const handleSessionError = useCallback(
    (err: unknown, fallbackTitle: string) => {
      if (err instanceof ApiError) {
        if (err.status === 401 || (err.status === 403 && authRole === 'teacher')) {
          if (authRole === 'teacher') {
            setAuthToken(null);
            setAuthRole(null);
            setActiveTeacher(null);
            setMySubmissions([]);
            setPrefillTabA(null);
            transitionToRoute('login-guru');
          } else if (authRole === 'admin') {
            setAuthToken(null);
            setAuthRole(null);
            setAdminEmail(null);
            setAdminAccounts([]);
            setAdminSubmissions([]);
            transitionToRoute('login-admin');
          }
        }
        pushToast('error', fallbackTitle, err.message);
        return;
      }
      pushToast(
        'error',
        fallbackTitle,
        'Terjadi gangguan koneksi ke server Si LARU.'
      );
    },
    [authRole, pushToast, transitionToRoute]
  );

  // ===== AUTH HANDLERS =====
  const handleAdminLoginSuccess = async (token: string, email: string) => {
    setAuthToken(token);
    setAuthRole('admin');
    setAdminEmail(email);
    setActiveTeacher(null);
    setMySubmissions([]);
    setPendingTeacherRoute(null);
    try {
      const overview = await fetchAdminOverview(token);
      setAdminAccounts(overview.teacherAccounts);
      setAdminSubmissions(overview.submissions);
      setAnnouncements(overview.announcements);
      setSettings(overview.settings);
      transitionToRoute('admin');
    } catch (err) {
      handleSessionError(err, 'Gagal memuat data Dashboard Admin');
    }
  };

  const handleAdminLogout = () => {
    setAuthToken(null);
    setAuthRole(null);
    setAdminEmail(null);
    setAdminAccounts([]);
    setAdminSubmissions([]);
    void refreshPublicHome();
    pushToast('info', 'Anda telah keluar dari sesi Admin');
    if (route === 'admin') {
      transitionToRoute('beranda');
    }
  };

  const handleTeacherLoginSuccess = async (
    token: string,
    account: TeacherAccount
  ) => {
    setAuthToken(token);
    setAuthRole('teacher');
    setAdminEmail(null);
    setAdminAccounts([]);
    setAdminSubmissions([]);
    setActiveTeacher(account);

    try {
      const portal = await fetchTeacherPortalData(token);
      setActiveTeacher(portal.account);
      setMySubmissions(portal.submissions);
      const nextTarget =
        pendingTeacherRoute &&
        (pendingTeacherRoute === 'kirim-laporan' ||
          pendingTeacherRoute === 'cek-status' ||
          pendingTeacherRoute === 'dashboard-guru')
          ? pendingTeacherRoute
          : 'dashboard-guru';
      setPendingTeacherRoute(null);
      transitionToRoute(nextTarget);
    } catch (err) {
      handleSessionError(err, 'Gagal memuat Portal Guru');
    }
  };

  const handleTeacherLogout = () => {
    setAuthToken(null);
    setAuthRole(null);
    setActiveTeacher(null);
    setMySubmissions([]);
    setPrefillTabA(null);
    setCheckQuery(null);
    setPendingTeacherRoute(null);
    void refreshPublicHome();
    pushToast('info', 'Anda telah keluar dari Portal Guru');
    if (
      route === 'dashboard-guru' ||
      route === 'kirim-laporan' ||
      route === 'cek-status'
    ) {
      transitionToRoute('beranda');
    }
  };

  // ===== TEACHER SELF-SERVICE HANDLERS =====
  const handleTeacherUpdateProfile = async (
    payload: TeacherProfileUpdatePayload
  ): Promise<boolean> => {
    if (!authToken || !isTeacherLoggedIn) return false;
    try {
      const res = await updateTeacherProfile(authToken, payload);
      setActiveTeacher(res.account);
      const portal = await fetchTeacherPortalData(authToken);
      setActiveTeacher(portal.account);
      setMySubmissions(portal.submissions);
      pushToast(
        'success',
        'Profil guru diperbarui',
        'Identitas Anda berhasil disimpan di database Si LARU.'
      );
      return true;
    } catch (err) {
      handleSessionError(err, 'Gagal memperbarui profil');
      return false;
    }
  };

  const handleStartNewReportFromTeacher = (reuseLatestTabA: boolean) => {
    if (!activeTeacher) return;
    clearDraft(activeTeacher.nuptk);
    if (reuseLatestTabA) {
      const latest = [...mySubmissions]
        .sort(
          (a, b) =>
            new Date(b.tanggalKirim).getTime() -
            new Date(a.tanggalKirim).getTime()
        )
        .find((s) => countTabAUploaded(s.tabA) === 5);
      setPrefillTabA(latest ? latest.tabA : null);
      if (latest) {
        pushToast(
          'info',
          'Tab A dimuat ulang otomatis',
          '5/5 berkas Tab A sebelumnya siap dipakai. Cukup lengkapi Tab B bulan baru.'
        );
      }
    } else {
      setPrefillTabA(null);
    }
    setSubmitFormKey((k) => k + 1);
    transitionToRoute('kirim-laporan');
  };

  const handleSubmitTeacherReport = async (
    payload: SubmitReportPayload
  ): Promise<TeacherSubmission | null> => {
    if (!authToken || !isTeacherLoggedIn) return null;
    try {
      const res = await submitTeacherReport(authToken, payload);
      setMySubmissions((prev) => [res.submission, ...prev]);
      setPrefillTabA(null);
      void refreshPublicHome();
      return res.submission;
    } catch (err) {
      handleSessionError(err, 'Gagal mengirim laporan TPG');
      return null;
    }
  };

  const handleResubmitTeacherDocs = async (
    submissionId: string,
    replacements: Record<
      string,
      {
        fileName: string;
        fileSize: number;
        fileType: string;
        dataUrl: string | null;
      }
    >
  ): Promise<boolean> => {
    if (!authToken || !isTeacherLoggedIn) return false;
    try {
      const res = await resubmitTeacherDocs(authToken, submissionId, replacements);
      setMySubmissions((prev) =>
        prev.map((s) => (s.id === res.submission.id ? res.submission : s))
      );
      void refreshPublicHome();
      pushToast(
        'success',
        'Perbaikan berkas berhasil dikirim',
        'Status laporan Anda kini kembali menjadi Menunggu Verifikasi Admin.'
      );
      return true;
    } catch (err) {
      handleSessionError(err, 'Gagal mengirim perbaikan berkas');
      return false;
    }
  };

  const handleGoCheckStatus = (nuptk: string, noReg: string) => {
    setCheckQuery({ nuptk, noReg });
    navigate('cek-status');
  };

  // ===== ADMIN MANAGEMENT HANDLERS =====
  const handleAdminVerifySubmission = async (updated: TeacherSubmission) => {
    if (!authToken || !isAdminLoggedIn) return;
    try {
      const lastVerifikator =
        updated.riwayat[updated.riwayat.length - 1]?.verifikator ||
        settings.namaVerifikatorDefault;
      const res = await adminVerifySubmission(authToken, updated.id, {
        tabA: updated.tabA,
        tabB: updated.tabB,
        catatanAdmin: updated.catatanAdmin,
        verifikator: lastVerifikator,
      });
      setAdminSubmissions((prev) =>
        prev.map((s) => (s.id === res.submission.id ? res.submission : s))
      );
      void refreshPublicHome();
    } catch (err) {
      handleSessionError(err, 'Gagal menyimpan verifikasi');
    }
  };

  const handleAdminUpdateAnnouncements = async (next: Announcement[]) => {
    if (!authToken || !isAdminLoggedIn) return;
    try {
      const res = await adminUpdateAnnouncements(authToken, next);
      setAnnouncements(res.announcements);
    } catch (err) {
      handleSessionError(err, 'Gagal memperbarui pengumuman');
    }
  };

  const handleAdminUpdateSettings = async (next: AppSettings) => {
    if (!authToken || !isAdminLoggedIn) return;
    try {
      const res = await adminUpdateSettings(authToken, next);
      setSettings(res.settings);
    } catch (err) {
      handleSessionError(err, 'Gagal memperbarui pengaturan');
    }
  };

  const handleAdminImportTeachers = async (
    rows: ParsedTeacherRow[],
    options: { duplicateMode: 'skip' | 'update'; createTrackingRows: boolean }
  ) => {
    if (!authToken || !isAdminLoggedIn) return;
    try {
      const res = await adminImportTeachers(authToken, rows, options);
      setAdminAccounts(res.teacherAccounts);
      setAdminSubmissions(res.submissions);
      void refreshPublicHome();

      const parts: string[] = [];
      if (res.summary.addedCount > 0)
        parts.push(`${res.summary.addedCount} guru baru ditambahkan`);
      if (res.summary.updatedCount > 0)
        parts.push(`${res.summary.updatedCount} data diperbarui`);
      if (res.summary.skippedCount > 0)
        parts.push(`${res.summary.skippedCount} dilewati`);
      if (res.summary.createdTrackingCount > 0) {
        parts.push(
          `${res.summary.createdTrackingCount} baris tracking ${settings.periodeAktif} dibuat`
        );
      }

      pushToast(
        'success',
        'Import data guru selesai',
        parts.join(' · ') || 'Tidak ada perubahan data.'
      );
    } catch (err) {
      handleSessionError(err, 'Gagal mengimport data guru');
    }
  };

  const handleAdminAddTeacher = async (account: TeacherAccount) => {
    if (!authToken || !isAdminLoggedIn) return;
    try {
      const res = await adminCreateTeacher(authToken, {
        nama: account.nama,
        nip: account.nip,
        nuptk: account.nuptk,
        nrg: account.nrg,
        noSerdik: account.noSerdik,
        noHp: account.noHp,
        email: account.email,
        sekolah: account.sekolah,
        kecamatan: account.kecamatan,
        statusKepegawaian: account.statusKepegawaian,
        password: account.password,
        isActive: account.isActive,
      });
      setAdminAccounts((prev) => [res.account, ...prev]);
      pushToast(
        'success',
        'Akun guru ditambahkan',
        `${res.account.nama} kini terdaftar di Master Data Guru.`
      );
    } catch (err) {
      handleSessionError(err, 'Gagal menambahkan akun guru');
    }
  };

  const handleAdminToggleTeacherActive = async (
    accountId: string,
    nextActive: boolean
  ) => {
    if (!authToken || !isAdminLoggedIn) return;
    try {
      const res = await adminUpdateTeacherAccount(authToken, accountId, {
        isActive: nextActive,
      });
      setAdminAccounts((prev) =>
        prev.map((a) => (a.id === res.account.id ? res.account : a))
      );
      pushToast(
        nextActive ? 'success' : 'warning',
        nextActive ? 'Akun guru diaktifkan' : 'Akun guru dinonaktifkan',
        nextActive
          ? `${res.account.nama} kini dapat masuk kembali ke Portal Guru.`
          : `${res.account.nama} tidak dapat login hingga diaktifkan kembali.`
      );
    } catch (err) {
      handleSessionError(err, 'Gagal mengubah status akun guru');
    }
  };

  const handleAdminSetTeacherPassword = async (
    accountId: string,
    payload: { newPassword?: string; clearPassword?: boolean }
  ): Promise<boolean> => {
    if (!authToken || !isAdminLoggedIn) return false;
    try {
      const res = await adminUpdateTeacherAccount(authToken, accountId, payload);
      setAdminAccounts((prev) =>
        prev.map((a) => (a.id === res.account.id ? res.account : a))
      );
      pushToast(
        'info',
        payload.clearPassword
          ? 'Aktivasi akun direset'
          : 'Password sementara disimpan',
        payload.clearPassword
          ? `${res.account.nama} perlu mengaktivasi ulang akun via NUPTK & NIP/Email.`
          : `Password baru untuk ${res.account.nama} berhasil ditetapkan.`
      );
      return true;
    } catch (err) {
      handleSessionError(err, 'Gagal mengatur password guru');
      return false;
    }
  };

  const handleAdminDeleteTeacher = async (accountId: string) => {
    if (!authToken || !isAdminLoggedIn) return;
    const target = adminAccounts.find((a) => a.id === accountId);
    try {
      await adminDeleteTeacher(authToken, accountId);
      setAdminAccounts((prev) => prev.filter((a) => a.id !== accountId));
      pushToast(
        'info',
        'Akun guru dihapus',
        target ? `${target.nama} dihapus dari Master Data Guru.` : undefined
      );
    } catch (err) {
      handleSessionError(err, 'Gagal menghapus akun guru');
    }
  };

  const handleAdminRestoreBackup = async (data: FullBackupPayload) => {
    if (!authToken || !isAdminLoggedIn) return;
    try {
      const res = await adminRestoreBackup(authToken, data);
      setAdminAccounts(res.teacherAccounts);
      setAdminSubmissions(res.submissions);
      setAnnouncements(res.announcements);
      setSettings(res.settings);
      void refreshPublicHome();
      pushToast(
        'success',
        'Database berhasil di-restore',
        `${res.teacherAccounts.length} akun guru & ${res.submissions.length} laporan TPG dimuat ulang.`
      );
    } catch (err) {
      handleSessionError(err, 'Gagal me-restore database');
    }
  };

  const handleAdminResetDemo = async () => {
    if (!authToken || !isAdminLoggedIn) return;
    try {
      const res = await adminResetDemo(authToken);
      setAdminAccounts(res.teacherAccounts);
      setAdminSubmissions(res.submissions);
      setAnnouncements(res.announcements);
      setSettings(res.settings);
      void refreshPublicHome();
      pushToast(
        'success',
        'Data demo berhasil direset',
        'Data guru contoh, laporan TPG, pengumuman, dan pengaturan dikembalikan ke kondisi awal.'
      );
    } catch (err) {
      handleSessionError(err, 'Gagal mereset data demo');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] text-[#0F1E36]">
      <Header
        activeRoute={route}
        isAdminLoggedIn={isAdminLoggedIn}
        isTeacherLoggedIn={isTeacherLoggedIn}
        onNavigate={navigate}
        onLogoutAdmin={handleAdminLogout}
        onLogoutTeacher={handleTeacherLogout}
      />

      <main className="flex-1">
        {isTransitioning ? (
          <SkeletonLoader />
        ) : route === 'beranda' ? (
          <HomePage
            publicStats={publicStats}
            announcements={announcements}
            settings={settings}
            isAdminLoggedIn={isAdminLoggedIn}
            isTeacherLoggedIn={isTeacherLoggedIn}
            onNavigate={navigate}
          />
        ) : route === 'kirim-laporan' ? (
          isTeacherLoggedIn && activeTeacher ? (
            <SubmitReportPage
              key={submitFormKey}
              settings={settings}
              loggedInTeacher={activeTeacher}
              prefillTabA={prefillTabA}
              onSubmitReport={handleSubmitTeacherReport}
              onNavigate={navigate}
              onGoCheckStatus={handleGoCheckStatus}
              onPreviewFile={setPreviewFile}
              onToast={pushToast}
            />
          ) : (
            <TeacherAuthPage
              onLoginSuccess={handleTeacherLoginSuccess}
              onToast={pushToast}
            />
          )
        ) : route === 'cek-status' ? (
          isTeacherLoggedIn && activeTeacher ? (
            <CheckStatusPage
              loggedInTeacher={activeTeacher}
              submissions={mySubmissions}
              initialQuery={checkQuery}
              onResubmitDocuments={handleResubmitTeacherDocs}
              onBackToDashboard={() => navigate('dashboard-guru')}
              onPreviewFile={setPreviewFile}
              onToast={pushToast}
            />
          ) : (
            <TeacherAuthPage
              onLoginSuccess={handleTeacherLoginSuccess}
              onToast={pushToast}
            />
          )
        ) : route === 'panduan' ? (
          <GuidePage settings={settings} onToast={pushToast} />
        ) : route === 'login-guru' ? (
          isTeacherLoggedIn && activeTeacher ? (
            <TeacherDashboardPage
              account={activeTeacher}
              submissions={mySubmissions}
              settings={settings}
              onStartNewReport={handleStartNewReportFromTeacher}
              onOpenReportStatus={handleGoCheckStatus}
              onUpdateProfile={handleTeacherUpdateProfile}
              onLogout={handleTeacherLogout}
              onToast={pushToast}
            />
          ) : (
            <TeacherAuthPage
              onLoginSuccess={handleTeacherLoginSuccess}
              onToast={pushToast}
            />
          )
        ) : route === 'dashboard-guru' ? (
          isTeacherLoggedIn && activeTeacher ? (
            <TeacherDashboardPage
              account={activeTeacher}
              submissions={mySubmissions}
              settings={settings}
              onStartNewReport={handleStartNewReportFromTeacher}
              onOpenReportStatus={handleGoCheckStatus}
              onUpdateProfile={handleTeacherUpdateProfile}
              onLogout={handleTeacherLogout}
              onToast={pushToast}
            />
          ) : (
            <TeacherAuthPage
              onLoginSuccess={handleTeacherLoginSuccess}
              onToast={pushToast}
            />
          )
        ) : route === 'login-admin' ? (
          isAdminLoggedIn && adminEmail ? (
            <AdminDashboardPage
              adminEmail={adminEmail}
              teacherAccounts={adminAccounts}
              submissions={adminSubmissions}
              announcements={announcements}
              settings={settings}
              onUpdateSubmission={handleAdminVerifySubmission}
              onUpdateAnnouncements={handleAdminUpdateAnnouncements}
              onUpdateSettings={handleAdminUpdateSettings}
              onImportTeachers={handleAdminImportTeachers}
              onAddTeacher={handleAdminAddTeacher}
              onToggleTeacherActive={handleAdminToggleTeacherActive}
              onSetTeacherPassword={handleAdminSetTeacherPassword}
              onDeleteTeacher={handleAdminDeleteTeacher}
              onRestoreBackup={handleAdminRestoreBackup}
              onResetDemoData={handleAdminResetDemo}
              onLogout={handleAdminLogout}
              onPreviewFile={setPreviewFile}
              onToast={pushToast}
            />
          ) : (
            <AdminLoginPage
              onSuccess={handleAdminLoginSuccess}
              onToast={pushToast}
            />
          )
        ) : isAdminLoggedIn && adminEmail ? (
          <AdminDashboardPage
            adminEmail={adminEmail}
            teacherAccounts={adminAccounts}
            submissions={adminSubmissions}
            announcements={announcements}
            settings={settings}
            onUpdateSubmission={handleAdminVerifySubmission}
            onUpdateAnnouncements={handleAdminUpdateAnnouncements}
            onUpdateSettings={handleAdminUpdateSettings}
            onImportTeachers={handleAdminImportTeachers}
            onAddTeacher={handleAdminAddTeacher}
            onToggleTeacherActive={handleAdminToggleTeacherActive}
            onSetTeacherPassword={handleAdminSetTeacherPassword}
            onDeleteTeacher={handleAdminDeleteTeacher}
            onRestoreBackup={handleAdminRestoreBackup}
            onResetDemoData={handleAdminResetDemo}
            onLogout={handleAdminLogout}
            onPreviewFile={setPreviewFile}
            onToast={pushToast}
          />
        ) : (
          <AdminLoginPage
            onSuccess={handleAdminLoginSuccess}
            onToast={pushToast}
          />
        )}
      </main>

      <Footer settings={settings} onNavigate={navigate} />

      {/* Back to top floating button */}
      {showBackTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-5 left-5 z-40 w-11 h-11 rounded-full bg-[#0A2A5E] hover:bg-[#153E82] text-[#F0D573] shadow-lg border border-white/15 flex items-center justify-center transition-all hover:-translate-y-0.5 cursor-pointer"
          aria-label="Kembali ke atas"
          title="Kembali ke atas"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      )}

      {/* Global File Preview Modal */}
      <FilePreviewModal
        file={previewFile}
        onClose={() => setPreviewFile(null)}
      />

      {/* Global Toast Notifications */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
