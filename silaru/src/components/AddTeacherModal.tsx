import { AlertCircle, UserPlus, X } from 'lucide-react';
import { useState } from 'react';
import {
  EmploymentStatus,
  Kecamatan,
  TeacherAccount,
  ToastType,
} from '../types/bindu';
import {
  EMPLOYMENT_STATUS_LIST,
  KECAMATAN_LIST,
  SCHOOL_GROUPS,
} from '../data/constants';

interface AddTeacherModalProps {
  open: boolean;
  onClose: () => void;
  existingAccounts: TeacherAccount[];
  onAdd: (account: TeacherAccount) => void;
  onToast: (type: ToastType, title: string, message?: string) => void;
}

export function AddTeacherModal({
  open,
  onClose,
  existingAccounts,
  onAdd,
  onToast,
}: AddTeacherModalProps) {
  const [nama, setNama] = useState('');
  const [nip, setNip] = useState('');
  const [nuptk, setNuptk] = useState('');
  const [nrg, setNrg] = useState('');
  const [noSerdik, setNoSerdik] = useState('');
  const [noHp, setNoHp] = useState('');
  const [email, setEmail] = useState('');
  const [sekolah, setSekolah] = useState('');
  const [kecamatan, setKecamatan] = useState<Kecamatan | ''>('');
  const [statusKepegawaian, setStatusKepegawaian] = useState<
    EmploymentStatus | ''
  >('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState(false);

  if (!open) return null;

  const reset = () => {
    setNama('');
    setNip('');
    setNuptk('');
    setNrg('');
    setNoSerdik('');
    setNoHp('');
    setEmail('');
    setSekolah('');
    setKecamatan('');
    setStatusKepegawaian('');
    setPassword('');
    setTouched(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    const cleanNip = nip.length === 0 ? '0000000000000000' : nip;
    const cleanPass = password.trim();
    if (
      !nama.trim() ||
      nuptk.length !== 16 ||
      (nip.length > 0 && nip.length !== 16) ||
      !sekolah ||
      !kecamatan ||
      !statusKepegawaian ||
      (cleanPass.length > 0 && cleanPass.length < 8)
    ) {
      onToast(
        'error',
        'Lengkapi data guru dengan benar',
        'NUPTK wajib 16 digit, sekolah/kecamatan dipilih, dan password awal (jika diisi) minimal 8 karakter.'
      );
      return;
    }

    const finalEmail =
      email.trim().toLowerCase() || `${nuptk}@guru.silaru-kupang.id`;

    const dup = existingAccounts.some(
      (a) => a.nuptk === nuptk || a.email.toLowerCase() === finalEmail
    );
    if (dup) {
      onToast(
        'warning',
        'Guru sudah terdaftar',
        'NUPTK atau Email tersebut sudah ada di Master Data Guru.'
      );
      return;
    }

    const newAcc: TeacherAccount = {
      id: `acc-${Date.now()}`,
      nama: nama.trim(),
      nip: cleanNip,
      nuptk,
      nrg: nrg.trim(),
      noSerdik: noSerdik.trim(),
      noHp: noHp.trim(),
      email: finalEmail,
      sekolah,
      kecamatan: kecamatan as Kecamatan,
      statusKepegawaian: statusKepegawaian as EmploymentStatus,
      isActive: true,
      hasPassword: Boolean(cleanPass),
      password: cleanPass || undefined,
      createdAt: new Date().toISOString(),
    };

    onAdd(newAcc);
    reset();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#071E45]/70 backdrop-blur-[2px] p-4"
      onClick={() => {
        reset();
        onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Tambah Data Guru Manual"
    >
      <div
        className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-[16px] bg-white shadow-2xl border border-slate-200 overflow-hidden animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 px-6 py-4 bg-[#0A2A5E] text-white">
          <div className="flex items-center gap-2.5">
            <UserPlus className="w-5 h-5 text-[#F0D573]" />
            <h3 className="font-display text-sm sm:text-base font-bold">
              Tambah Data Guru Baru
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              reset();
              onClose();
            }}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#0A2A5E] mb-1">
              Nama Lengkap &amp; Gelar <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Contoh: I Made Wira Pratama, S.Pd.H"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <label className="font-semibold text-[#0A2A5E]">
                  NUPTK (16 digit) <span className="text-red-600">*</span>
                </label>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {nuptk.length}/16
                </span>
              </div>
              <input
                type="text"
                inputMode="numeric"
                maxLength={16}
                value={nuptk}
                onChange={(e) =>
                  setNuptk(e.target.value.replace(/\D/g, '').slice(0, 16))
                }
                placeholder="16 digit angka"
                className={`w-full rounded-xl border px-3 py-2 text-sm font-mono tabular-nums ${
                  touched && nuptk.length !== 16
                    ? 'border-red-400 bg-red-50/40'
                    : 'border-slate-300'
                }`}
              />
              {touched && nuptk.length !== 16 && (
                <p className="text-[11px] text-red-600 mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> Wajib 16 digit
                </p>
              )}
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <label className="font-semibold text-[#0A2A5E]">
                  NIP (16 digit / opsional non-ASN)
                </label>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {nip.length}/16
                </span>
              </div>
              <input
                type="text"
                inputMode="numeric"
                maxLength={16}
                value={nip}
                onChange={(e) =>
                  setNip(e.target.value.replace(/\D/g, '').slice(0, 16))
                }
                placeholder="Kosongkan jika non-ASN"
                className={`w-full rounded-xl border px-3 py-2 text-sm font-mono tabular-nums ${
                  touched && nip.length > 0 && nip.length !== 16
                    ? 'border-red-400 bg-red-50/40'
                    : 'border-slate-300'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#0A2A5E] mb-1">
                NRG
              </label>
              <input
                type="text"
                value={nrg}
                onChange={(e) => setNrg(e.target.value.replace(/\D/g, ''))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0A2A5E] mb-1">
                No. Serdik
              </label>
              <input
                type="text"
                value={noSerdik}
                onChange={(e) => setNoSerdik(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0A2A5E] mb-1">
              Nama Sekolah <span className="text-red-600">*</span>
            </label>
            <select
              required
              value={sekolah}
              onChange={(e) => setSekolah(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">-- Pilih Sekolah --</option>
              {SCHOOL_GROUPS.map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.schools.map((sc) => (
                    <option key={sc} value={sc}>
                      {sc}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#0A2A5E] mb-1">
                Kecamatan <span className="text-red-600">*</span>
              </label>
              <select
                required
                value={kecamatan}
                onChange={(e) => setKecamatan(e.target.value as Kecamatan | '')}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">-- Pilih --</option>
                {KECAMATAN_LIST.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0A2A5E] mb-1">
                Status Kepegawaian <span className="text-red-600">*</span>
              </label>
              <select
                required
                value={statusKepegawaian}
                onChange={(e) =>
                  setStatusKepegawaian(e.target.value as EmploymentStatus | '')
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">-- Pilih --</option>
                {EMPLOYMENT_STATUS_LIST.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#0A2A5E] mb-1">
                No. HP / WA
              </label>
              <input
                type="tel"
                value={noHp}
                onChange={(e) => setNoHp(e.target.value)}
                placeholder="0812xxxxxxxx"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0A2A5E] mb-1">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Otomatis jika kosong"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0A2A5E] mb-1">
                Password Awal (Opsional)
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 8 karakter atau kosongkan"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => {
                reset();
                onClose();
              }}
              className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#0A2A5E] hover:bg-[#153E82] px-5 py-2 text-xs font-bold text-white cursor-pointer"
            >
              Simpan Data Guru
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
