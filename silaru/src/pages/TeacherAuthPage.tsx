import {
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useState } from 'react';
import { TeacherAccount, ToastType } from '../types/bindu';
import {
  activateTeacherAccount,
  ApiError,
  loginTeacher,
} from '../utils/api';
import { BrandLogo } from '../components/BrandLogo';

interface TeacherAuthPageProps {
  onLoginSuccess: (token: string, account: TeacherAccount) => void;
  onToast: (type: ToastType, title: string, message?: string) => void;
}

export function TeacherAuthPage({
  onLoginSuccess,
  onToast,
}: TeacherAuthPageProps) {
  const [mode, setMode] = useState<'login' | 'activate'>('login');

  // Login state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  // Activate registered account state
  const [nuptk, setNuptk] = useState('');
  const [verifyValue, setVerifyValue] = useState('');
  const [actPass, setActPass] = useState('');
  const [actPassConfirm, setActPassConfirm] = useState('');
  const [showActPass, setShowActPass] = useState(false);
  const [touchedAct, setTouchedAct] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      onToast(
        'error',
        'Data login belum lengkap',
        'Masukkan NUPTK atau Email serta password akun Anda.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await loginTeacher(identifier.trim(), password);
      onToast('success', 'Berhasil masuk', `Selamat datang, ${res.account.nama}.`);
      onLoginSuccess(res.token, res.account);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Gagal menghubungi server autentikasi Si LARU.';
      onToast('error', 'Login guru gagal', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouchedAct(true);

    if (nuptk.length !== 16 || !verifyValue.trim() || actPass.length < 8) {
      onToast(
        'error',
        'Data aktivasi belum valid',
        'Pastikan NUPTK 16 digit, NIP/Email verifikasi diisi, dan password baru minimal 8 karakter.'
      );
      return;
    }

    if (actPass !== actPassConfirm) {
      onToast(
        'error',
        'Konfirmasi password tidak cocok',
        'Samakan password baru dan ulangi password.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await activateTeacherAccount({
        nuptk,
        verifyValue: verifyValue.trim(),
        password: actPass,
      });
      onToast(
        'success',
        'Akun guru berhasil diaktivasi',
        `Selamat datang, ${res.account.nama}.`
      );
      onLoginSuccess(res.token, res.account);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Aktivasi akun gagal diproses oleh server.';
      onToast('error', 'Aktivasi akun gagal', msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-12 sm:py-16 animate-fade-up">
      <div className="card-surface p-6 sm:p-9">
        <div className="flex flex-col items-center text-center mb-6">
          <BrandLogo size="lg" />
          <h1 className="font-display text-2xl font-bold text-[#0A2A5E] mt-4">
            Login Guru Si LARU
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Aplikasi Pelaporan Guru Kota Kupang · Bimas Hindu Kemenag
          </p>
        </div>

        {/* Security Notice */}
        <div className="mb-6 rounded-xl bg-[#F6F8FB] border border-slate-200 px-4 py-3 flex items-start gap-2.5 text-xs text-slate-600">
          <ShieldCheck className="w-4 h-4 text-[#0A2A5E] shrink-0 mt-0.5" />
          <span>
            Khusus guru yang identitasnya sudah terdaftar di database Si LARU Kemenag Kota Kupang. Setiap guru wajib menggunakan akun dan password pribadinya masing-masing.
          </span>
        </div>

        {/* Segmented Tabs */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F1F4F9] mb-6">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'login'
                ? 'bg-white text-[#0A2A5E] shadow-sm'
                : 'text-slate-600 hover:text-[#0A2A5E]'
            }`}
          >
            Masuk Akun Guru
          </button>
          <button
            type="button"
            onClick={() => setMode('activate')}
            className={`py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'activate'
                ? 'bg-white text-[#0A2A5E] shadow-sm'
                : 'text-slate-600 hover:text-[#0A2A5E]'
            }`}
          >
            Aktivasi Akun Terdaftar
          </button>
        </div>

        {mode === 'login' ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="guru-id"
                className="block text-xs font-semibold text-[#0A2A5E] mb-1.5"
              >
                NUPTK (16 digit) atau Email Terdaftar
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="guru-id"
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Masukkan NUPTK atau Email Anda"
                  className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0A2A5E] focus:ring-2 focus:ring-[#0A2A5E]/15"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="guru-pass"
                className="block text-xs font-semibold text-[#0A2A5E] mb-1.5"
              >
                Password Pribadi
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="guru-pass"
                  type={showPass ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password akun Anda"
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

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0A2A5E] hover:bg-[#153E82] disabled:opacity-60 px-5 py-3 text-sm font-bold text-white transition-colors cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LogIn className="w-4 h-4" />
              )}
              Masuk Portal Guru
            </button>

            <div className="pt-2 text-center text-xs text-slate-500">
              Baru pertama kali masuk setelah didaftarkan Admin?{' '}
              <button
                type="button"
                onClick={() => setMode('activate')}
                className="font-semibold text-[#0A2A5E] hover:text-[#9A7A14] underline underline-offset-2 cursor-pointer"
              >
                Aktivasi Akun Terdaftar
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleActivate} className="space-y-4">
            <div className="rounded-xl bg-[#FEF8E2] border border-[#E5CA72] p-3.5 text-xs text-[#4A3A08]">
              Cocokkan <strong>NUPTK (16 digit)</strong> beserta{' '}
              <strong>NIP (16 digit)</strong> atau <strong>Email</strong> yang sudah didaftarkan oleh Admin Si LARU untuk membuat password pribadi Anda.
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <label
                  htmlFor="act-nuptk"
                  className="font-semibold text-[#0A2A5E]"
                >
                  NUPTK Terdaftar (16 digit){' '}
                  <span className="text-red-600">*</span>
                </label>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {nuptk.length}/16
                </span>
              </div>
              <input
                id="act-nuptk"
                type="text"
                inputMode="numeric"
                maxLength={16}
                required
                value={nuptk}
                onChange={(e) =>
                  setNuptk(e.target.value.replace(/\D/g, '').slice(0, 16))
                }
                placeholder="Masukkan 16 digit NUPTK"
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono tabular-nums ${
                  touchedAct && nuptk.length < 16
                    ? 'border-red-400 bg-red-50/40'
                    : 'border-slate-300'
                }`}
              />
              {touchedAct && nuptk.length < 16 && (
                <p className="text-[11px] text-red-600 mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> Wajib 16 digit NUPTK
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="act-verify"
                className="block text-xs font-semibold text-[#0A2A5E] mb-1.5"
              >
                Verifikasi NIP (16 digit) atau Email Terdaftar{' '}
                <span className="text-red-600">*</span>
              </label>
              <input
                id="act-verify"
                type="text"
                required
                value={verifyValue}
                onChange={(e) => setVerifyValue(e.target.value)}
                placeholder="Masukkan NIP 16 digit atau Email terdaftar"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="act-pass"
                  className="block text-xs font-semibold text-[#0A2A5E] mb-1.5"
                >
                  Password Baru (min. 8){' '}
                  <span className="text-red-600">*</span>
                </label>
                <div className="relative">
                  <input
                    id="act-pass"
                    type={showActPass ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={actPass}
                    onChange={(e) => setActPass(e.target.value)}
                    placeholder="Minimal 8 karakter"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-9 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowActPass((p) => !p)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label={showActPass ? 'Sembunyikan' : 'Lihat'}
                  >
                    {showActPass ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
              <div>
                <label
                  htmlFor="act-pass-confirm"
                  className="block text-xs font-semibold text-[#0A2A5E] mb-1.5"
                >
                  Ulangi Password <span className="text-red-600">*</span>
                </label>
                <input
                  id="act-pass-confirm"
                  type={showActPass ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={actPassConfirm}
                  onChange={(e) => setActPassConfirm(e.target.value)}
                  placeholder="Ketik ulang password"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#C9A227] hover:bg-[#B8921E] disabled:opacity-60 px-5 py-3 text-sm font-bold text-[#0A2A5E] transition-colors cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <KeyRound className="w-4 h-4" />
              )}
              Aktivasi &amp; Masuk Portal Guru
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
