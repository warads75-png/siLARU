import type {
  AdminAuthStatus,
  Announcement,
  AppSettings,
  EmploymentStatus,
  Kecamatan,
  MonthKey,
  PeriodKey,
  TeacherAccount,
  TeacherSubmission,
  UploadedDoc,
} from '../types/bindu';
import type { FullBackupPayload, ParsedTeacherRow } from './teacherImport';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function apiRequest<T>(
  url: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }

  const res = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  let data: unknown = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!res.ok) {
    const errMsg =
      typeof (data as { error?: unknown })?.error === 'string'
        ? (data as { error: string }).error
        : `Permintaan gagal (${res.status})`;
    throw new ApiError(errMsg, res.status);
  }

  return data as T;
}

export interface PublicHomeResponse {
  stats: {
    totalGuru: number;
    sudahKumpul: number;
    belumKumpul: number;
    tidakLengkap: number;
    percentage: number;
  };
  announcements: Announcement[];
  settings: AppSettings;
}

export function fetchPublicHome(): Promise<PublicHomeResponse> {
  return apiRequest<PublicHomeResponse>('/api/public/home');
}

export function fetchAdminAuthStatus(): Promise<AdminAuthStatus> {
  return apiRequest<AdminAuthStatus>('/api/auth/admin/status');
}

export function setupFirstAdmin(
  email: string,
  password: string
): Promise<{ token: string; role: 'admin'; email: string }> {
  return apiRequest('/api/auth/admin/setup', {
    method: 'POST',
    body: { email, password },
  });
}

export function loginAdmin(
  email: string,
  password: string
): Promise<{ token: string; role: 'admin'; email: string }> {
  return apiRequest('/api/auth/admin/login', {
    method: 'POST',
    body: { email, password },
  });
}

export function loginTeacher(
  identifier: string,
  password: string
): Promise<{ token: string; role: 'teacher'; account: TeacherAccount }> {
  return apiRequest('/api/auth/teacher/login', {
    method: 'POST',
    body: { identifier, password },
  });
}

export function activateTeacherAccount(payload: {
  nuptk: string;
  verifyValue: string;
  password: string;
}): Promise<{ token: string; role: 'teacher'; account: TeacherAccount }> {
  return apiRequest('/api/auth/teacher/activate', {
    method: 'POST',
    body: payload,
  });
}

// ===== TEACHER AUTHENTICATED =====
export function fetchTeacherPortalData(
  token: string
): Promise<{ account: TeacherAccount; submissions: TeacherSubmission[] }> {
  return apiRequest('/api/teacher/me', { token });
}

export function updateTeacherProfile(
  token: string,
  payload: {
    nama: string;
    nip: string;
    nrg: string;
    noSerdik: string;
    noHp: string;
    email: string;
    sekolah: string;
    kecamatan: Kecamatan;
    statusKepegawaian: EmploymentStatus;
    currentPassword?: string;
    newPassword?: string;
  }
): Promise<{ account: TeacherAccount }> {
  return apiRequest('/api/teacher/profile', {
    method: 'PATCH',
    token,
    body: payload,
  });
}

export function submitTeacherReport(
  token: string,
  payload: {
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
): Promise<{ submission: TeacherSubmission }> {
  return apiRequest('/api/teacher/submissions', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function resubmitTeacherDocs(
  token: string,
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
): Promise<{ submission: TeacherSubmission }> {
  return apiRequest(`/api/teacher/submissions/${submissionId}/resubmit`, {
    method: 'POST',
    token,
    body: { replacements },
  });
}

// ===== ADMIN AUTHENTICATED =====
export function fetchAdminOverview(token: string): Promise<{
  teacherAccounts: TeacherAccount[];
  submissions: TeacherSubmission[];
  announcements: Announcement[];
  settings: AppSettings;
}> {
  return apiRequest('/api/admin/overview', { token });
}

export function adminCreateTeacher(
  token: string,
  payload: {
    nama: string;
    nip: string;
    nuptk: string;
    nrg: string;
    noSerdik: string;
    noHp: string;
    email: string;
    sekolah: string;
    kecamatan: Kecamatan;
    statusKepegawaian: EmploymentStatus;
    password?: string;
    isActive?: boolean;
  }
): Promise<{ account: TeacherAccount }> {
  return apiRequest('/api/admin/teachers', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function adminImportTeachers(
  token: string,
  rows: ParsedTeacherRow[],
  options: { duplicateMode: 'skip' | 'update'; createTrackingRows: boolean }
): Promise<{
  summary: {
    addedCount: number;
    updatedCount: number;
    skippedCount: number;
    createdTrackingCount: number;
  };
  teacherAccounts: TeacherAccount[];
  submissions: TeacherSubmission[];
}> {
  return apiRequest('/api/admin/teachers/import', {
    method: 'POST',
    token,
    body: {
      rows,
      duplicateMode: options.duplicateMode,
      createTrackingRows: options.createTrackingRows,
    },
  });
}

export function adminUpdateTeacherAccount(
  token: string,
  accountId: string,
  payload: {
    isActive?: boolean;
    newPassword?: string;
    clearPassword?: boolean;
  }
): Promise<{ account: TeacherAccount }> {
  return apiRequest(`/api/admin/teachers/${accountId}`, {
    method: 'PATCH',
    token,
    body: payload,
  });
}

export function adminDeleteTeacher(
  token: string,
  accountId: string
): Promise<{ ok: boolean }> {
  return apiRequest(`/api/admin/teachers/${accountId}`, {
    method: 'DELETE',
    token,
  });
}

export function adminVerifySubmission(
  token: string,
  submissionId: string,
  payload: {
    tabA: Record<string, UploadedDoc>;
    tabB: Record<MonthKey, Record<string, UploadedDoc>>;
    catatanAdmin: string;
    verifikator: string;
  }
): Promise<{ submission: TeacherSubmission }> {
  return apiRequest(`/api/admin/submissions/${submissionId}/verify`, {
    method: 'PUT',
    token,
    body: payload,
  });
}

export function adminUpdateAnnouncements(
  token: string,
  announcements: Announcement[]
): Promise<{ announcements: Announcement[] }> {
  return apiRequest('/api/admin/announcements', {
    method: 'PUT',
    token,
    body: { announcements },
  });
}

export function adminUpdateSettings(
  token: string,
  settings: AppSettings
): Promise<{ settings: AppSettings }> {
  return apiRequest('/api/admin/settings', {
    method: 'PUT',
    token,
    body: { settings },
  });
}

export function adminRestoreBackup(
  token: string,
  payload: FullBackupPayload
): Promise<{
  teacherAccounts: TeacherAccount[];
  submissions: TeacherSubmission[];
  announcements: Announcement[];
  settings: AppSettings;
}> {
  return apiRequest('/api/admin/backup/restore', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function adminResetDemo(token: string): Promise<{
  teacherAccounts: TeacherAccount[];
  submissions: TeacherSubmission[];
  announcements: Announcement[];
  settings: AppSettings;
}> {
  return apiRequest('/api/admin/reset-demo', {
    method: 'POST',
    token,
  });
}
