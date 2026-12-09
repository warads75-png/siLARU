import {
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { ADMIN_DEFAULT_EMAIL } from '../data/constants';
import { AdminAuthStatus, ToastType } from '../types/bindu';
import {
  ApiError,
  fetchAdminAuthStatus,
  loginAdmin,
  setupFirstAdmin,
} from '../utils/api';
import { BrandLogo } from '../components/BrandLogo';

interface AdminLoginPageProps {
  onSuccess: (token: string, email: string) => void;
  onToast: (type: ToastType, title: string, message?: string) => void;
}

export function AdminLoginPage({ onSuccess, onToast }: AdminLoginPageProps) {
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);

  const [email, setEmail] = useState(ADMIN_DEFAULT_EMAIL);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    fetchAdminAuthStatus()
      .then((status) => {
        if (active) setAuthStatus(status);
      })
      .catch(() => {
        if (active) {
          setAuthStatus({ needsSetup: false, envPasscodeConfigured: false });
        }
      })
      .finally(() => {
        if (active) setLoadingStatus(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = email.trim().toLowerCase();
    if (!normalized || !normalized.includes('@')) {
      onToast('error', 'Email tidak valid', 'Masukkan alamat email admin yang valid.');
      return;
    }

    if (authStatus?.needsSetup) {
      if (password.length < 8) {
        onToast(
          'error',
          'Password terlalu pendek',
          'Password administrator minimal 8 karakter.'
        );
        return;
      }
      if (password !== confirmPassword) {
        onToast(
          'error',
          'Konfirmasi password tidak cocok',
          'Pastikan password dan ulangi password sama persis.'
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = authStatus?.needsSetup
        ? await setupFirstAdmin(normalized, password)
        : await loginAdmin(normalized, password);

      onToast(
        'success',
        authStatus?.needsSetup ? 'Admin pertama berhasil dibuat' : 'Login berhasil',
        'Selamat datang di Dashboard Admin Si LARU Kota Kupang.'
      );
      onSuccess(res.token, res.email);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Tidak dapat menghubungi server autentikasi Si LARU.';
      onToast(
        'error',
        authStatus?.needsSetup ? 'Aktivasi admin gagal' : 'Login gagal',
        msg
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16 sm:py-20 animate-fade-up">
      <div className="card-surface p-7 sm:p-9">
        <div className="flex flex-col items-center text-center mb-7">
          <BrandLogo size="lg" />
          <h1 className="font-display text-2xl font-bold text-[#0A2A5E] mt-4">
            {authStatus?.needsSetup
              ? 'Aktivasi Admin Pertama'
              : 'Login Admin Si LARU'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Aplikasi Pelaporan Guru Kota Kupang · Bimas Hindu Kemenag
          </p>
        </div>

        {loadingStatus ? (
          <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-[#0A2A5E]" />
            <span>Memeriksa status autentikasi server...</span>
          </div>
        ) : (
          <>
            {authStatus?.needsSetup && (
              <div className="mb-5 rounded-xl bg-[#FEF8E2] border border-[#E5CA72] p-3.5 text-xs text-[#4A3A08] flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#9A7A14] shrink-0 mt-0.5" />
                <span>
                  Belum ada administrator aktif. Tetapkan email dan password (min. 8 karakter) untuk mengklaim akses Admin utama.
                </span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-email"
                  className="block text-xs font-semibold text-[#0A2A5E] mb-1.5"
                >
                  Email Administrator
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@silaru-kupang.go.id"
                    className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0A2A5E] focus:ring-2 focus:ring-[#0A2A5E]/15"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-semibold text-[#0A2A5E] mb-1.5"
                >
                  {authStatus?.needsSetup
                    ? 'Password Baru (min. 8 karakter)'
                    : 'Password / Passcode Admin'}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-password"
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={authStatus?.needsSetup ? 8 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password admin"
                    className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-10 py-2.5 text-sm text-slate-900 focus:border-[#0A2A5E] focus:ring-2 focus:ring-[#0A2A5E]/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label={showPass ? 'Sembunyikan password' : 'Lihat password'}
                  >
                    {showPass ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {authStatus?.needsSetup && (
                <div>
                  <label
                    htmlFor="admin-password-confirm"
                    className="block text-xs font-semibold text-[#0A2A5E] mb-1.5"
                  >
                    Ulangi Password Admin
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="admin-password-confirm"
                      type={showPass ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Ulangi password baru"
                      className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0A2A5E] focus:ring-2 focus:ring-[#0A2A5E]/15"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0A2A5E] hover:bg-[#153E82] disabled:opacity-60 px-5 py-3 text-sm font-bold text-white transition-colors cursor-pointer mt-2"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <LogIn className="w-4 h-4" />
                )}
                {authStatus?.needsSetup
                  ? 'Aktifkan Admin & Masuk Dashboard'
                  : 'Masuk Dashboard Admin'}
              </button>
            </form>

            <div className="mt-6 rounded-xl bg-[#F6F8FB] border border-slate-200 p-3.5 text-[11px] text-slate-600 leading-relaxed">
              Akses Dashboard Admin dilindungi verifikasi server. Halaman ini khusus untuk petugas verifikator dan pengelola data Si LARU Bimas Hindu Kemenag Kota Kupang.
            </div>
          </>
        )}
      </div>
    </div>
  );
}
