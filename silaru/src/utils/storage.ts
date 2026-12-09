import {
  FinalStatus,
  MonthKey,
  PeriodKey,
  TeacherProfile,
  TeacherSubmission,
  UploadedDoc,
} from '../types/bindu';
import { MAX_FILE_SIZE_BYTES } from '../data/constants';

const KEYS = {
  DRAFT_PREFIX: 'silaru_kupang_report_draft_v3_',
  LEGACY_KEYS: [
    'bimdu_kupang_submissions_v2',
    'bimdu_kupang_announcements_v2',
    'bimdu_kupang_settings_v2',
    'bimdu_kupang_admin_auth_v2',
    'bimdu_kupang_teacher_accounts_v2',
    'bimdu_kupang_teacher_auth_v2',
    'bimdu_kupang_report_draft_v2',
  ],
};

// Clear any legacy localStorage auth/data entries once on load so auth stays server-side in memory
try {
  for (const legacyKey of KEYS.LEGACY_KEYS) {
    localStorage.removeItem(legacyKey);
  }
} catch {
  // Ignore
}

export interface ReportDraft {
  step: 1 | 2 | 3;
  profile: TeacherProfile;
  tabA: Record<string, UploadedDoc>;
  tabB: Record<MonthKey, Record<string, UploadedDoc>>;
  activeMonth: MonthKey;
  statementChecked: boolean;
}

function getDraftKey(nuptk?: string): string {
  return `${KEYS.DRAFT_PREFIX}${nuptk || 'default'}`;
}

export function loadDraft(nuptk?: string): ReportDraft | null {
  try {
    const raw = localStorage.getItem(getDraftKey(nuptk));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveDraft(draft: ReportDraft, nuptk?: string) {
  const key = getDraftKey(nuptk);
  try {
    localStorage.setItem(key, JSON.stringify(draft));
  } catch {
    try {
      const compactA: Record<string, UploadedDoc> = {};
      for (const [k, v] of Object.entries(draft.tabA)) {
        compactA[k] = { ...v, dataUrl: null };
      }
      const compactB = {} as Record<MonthKey, Record<string, UploadedDoc>>;
      for (const [m, docs] of Object.entries(draft.tabB) as [
        MonthKey,
        Record<string, UploadedDoc>,
      ][]) {
        compactB[m] = {};
        for (const [k, v] of Object.entries(docs)) {
          compactB[m][k] = { ...v, dataUrl: null };
        }
      }
      localStorage.setItem(
        key,
        JSON.stringify({ ...draft, tabA: compactA, tabB: compactB })
      );
    } catch {
      // Ignore
    }
  }
}

export function clearDraft(nuptk?: string) {
  try {
    localStorage.removeItem(getDraftKey(nuptk));
  } catch {
    // Ignore
  }
}

export function generateRegistrationNumber(
  submissions: TeacherSubmission[],
  tahun: string,
  periode: PeriodKey
): string {
  const twCode = periode.replace(/\s+/g, '');
  const prefix = `SILARU/${tahun}/${twCode}/`;
  let maxSeq = 0;
  for (const s of submissions) {
    if (s.noRegistrasi.startsWith(prefix)) {
      const part = s.noRegistrasi.slice(prefix.length);
      const n = parseInt(part, 10);
      if (!Number.isNaN(n) && n > maxSeq) maxSeq = n;
    }
  }
  const next = String(maxSeq + 1).padStart(3, '0');
  return `${prefix}${next}`;
}

export function validateUploadFile(file: File): { ok: true } | { ok: false; error: string } {
  const allowedTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const allowedExt = ['pdf', 'jpg', 'jpeg', 'png'];

  if (!allowedTypes.includes(file.type) && !allowedExt.includes(ext)) {
    return {
      ok: false,
      error: 'Format berkas harus PDF, JPG, atau PNG.',
    };
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      ok: false,
      error: `Ukuran berkas melebihi batas maksimal 5 MB (${formatFileSize(file.size)}).`,
    };
  }
  return { ok: true };
}

export function readFileAsDataUrl(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    // Keep in-memory DataURL smoothly for files <= 1.5MB so preview stays snappy
    if (file.size > 1.5 * 1024 * 1024) {
      resolve(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

export function formatFileSize(bytes: number | null): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateID(iso: string, includeTime = false): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const dateStr = d.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    if (!includeTime) return dateStr;
    const timeStr = d.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    return `${dateStr}, ${timeStr} WITA`;
  } catch {
    return iso;
  }
}

export function isSameDay(isoA: string, isoB: string): boolean {
  return isoA.slice(0, 10) === isoB.slice(0, 10);
}

export function getTodayDemoISODate(): string {
  // Matches current local environment date smoothly
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function finalStatusLabel(status: TeacherSubmission['statusAkhir']): string {
  switch (status) {
    case 'disetujui':
      return 'Lengkap - Disetujui';
    case 'menunggu':
      return 'Menunggu Verifikasi';
    case 'ditolak':
      return 'Ditolak';
    case 'belum_lengkap':
      return 'Belum Lengkap';
  }
}
