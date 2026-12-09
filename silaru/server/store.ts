import fs from 'node:fs';
import path from 'node:path';
import type {
  Announcement,
  AppSettings,
  EmploymentStatus,
  Kecamatan,
  PeriodKey,
  TeacherAccount,
  TeacherSubmission,
} from '../src/types/bindu.ts';
import {
  buildSeedTeacherRecords,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_SETTINGS,
  INITIAL_SUBMISSIONS,
} from '../src/data/seed.ts';

export interface StoredTeacherAccount {
  id: string;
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
  isActive: boolean;
  passwordHash: string | null;
  tokenVersion: number;
  activatedAt: string | null;
  createdAt: string;
}

export interface AdminCredential {
  email: string;
  passwordHash: string;
  claimedAt: string;
}

export interface ServerDatabase {
  adminCredential: AdminCredential | null;
  teacherAccounts: StoredTeacherAccount[];
  submissions: TeacherSubmission[];
  announcements: Announcement[];
  settings: AppSettings;
}

const DB_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DB_DIR, 'silaru-db.json');

function ensureSafeDbPath(targetPath: string) {
  if (!targetPath.startsWith(DB_DIR + path.sep)) {
    throw new Error('Invalid database path');
  }
}

function createInitialDb(existingAdmin: AdminCredential | null = null): ServerDatabase {
  const teacherAccounts: StoredTeacherAccount[] = buildSeedTeacherRecords().map(
    (t) => ({
      id: t.id,
      nama: t.nama,
      nip: t.nip,
      nuptk: t.nuptk,
      nrg: t.nrg,
      noSerdik: t.noSerdik,
      noHp: t.noHp,
      email: t.email,
      sekolah: t.sekolah,
      kecamatan: t.kecamatan,
      statusKepegawaian: t.statusKepegawaian,
      isActive: true,
      passwordHash: null,
      tokenVersion: 1,
      activatedAt: null,
      createdAt: t.createdAt,
    })
  );

  const submissions: TeacherSubmission[] = JSON.parse(
    JSON.stringify(INITIAL_SUBMISSIONS)
  ).map((s: TeacherSubmission) => ({
    ...s,
    teacherId: s.teacherId || `acc-${s.nuptk}`,
  }));

  return {
    adminCredential: existingAdmin,
    teacherAccounts,
    submissions,
    announcements: JSON.parse(JSON.stringify(INITIAL_ANNOUNCEMENTS)),
    settings: JSON.parse(JSON.stringify(INITIAL_SETTINGS)),
  };
}

let memoryDb: ServerDatabase | null = null;

export function loadDb(): ServerDatabase {
  if (memoryDb) return memoryDb;
  ensureSafeDbPath(DB_FILE);
  try {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true });
    }
    if (!fs.existsSync(DB_FILE)) {
      const initial = createInitialDb();
      saveDb(initial);
      memoryDb = initial;
      return initial;
    }
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ServerDatabase>;
    const initial = createInitialDb(parsed.adminCredential ?? null);
    memoryDb = {
      adminCredential: parsed.adminCredential ?? null,
      teacherAccounts: Array.isArray(parsed.teacherAccounts)
        ? parsed.teacherAccounts.map((a) => ({
            ...a,
            isActive: typeof a.isActive === 'boolean' ? a.isActive : true,
            passwordHash: a.passwordHash ?? null,
            tokenVersion: typeof a.tokenVersion === 'number' ? a.tokenVersion : 1,
            activatedAt: a.activatedAt ?? null,
          }))
        : initial.teacherAccounts,
      submissions: Array.isArray(parsed.submissions)
        ? parsed.submissions
        : initial.submissions,
      announcements: Array.isArray(parsed.announcements)
        ? parsed.announcements
        : initial.announcements,
      settings: parsed.settings
        ? { ...initial.settings, ...parsed.settings }
        : initial.settings,
    };
    return memoryDb;
  } catch {
    const initial = createInitialDb();
    memoryDb = initial;
    return initial;
  }
}

export function saveDb(db: ServerDatabase): void {
  ensureSafeDbPath(DB_FILE);
  memoryDb = db;
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  const tmpFile = path.resolve(DB_DIR, `silaru-db.${process.pid}.tmp`);
  ensureSafeDbPath(tmpFile);
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function resetDbToSeed(): ServerDatabase {
  const current = loadDb();
  const next = createInitialDb(current.adminCredential);
  saveDb(next);
  return next;
}

export function sanitizeTeacherAccount(acc: StoredTeacherAccount): TeacherAccount {
  return {
    id: acc.id,
    nama: acc.nama,
    nip: acc.nip,
    nuptk: acc.nuptk,
    nrg: acc.nrg,
    noSerdik: acc.noSerdik,
    noHp: acc.noHp,
    email: acc.email,
    sekolah: acc.sekolah,
    kecamatan: acc.kecamatan,
    statusKepegawaian: acc.statusKepegawaian,
    isActive: acc.isActive,
    hasPassword: Boolean(acc.passwordHash),
    activatedAt: acc.activatedAt,
    createdAt: acc.createdAt,
  };
}

export function generateServerRegistrationNumber(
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
