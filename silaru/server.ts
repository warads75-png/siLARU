import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import type { Request, Response, NextFunction } from 'express';
import type {
  Announcement,
  AppSettings,
  DocStatus,
  EmploymentStatus,
  FinalStatus,
  Kecamatan,
  MonthKey,
  PeriodKey,
  TeacherSubmission,
  UploadedDoc,
} from './src/types/bindu.ts';
import {
  ADMIN_DEFAULT_EMAIL,
  EMPLOYMENT_STATUS_LIST,
  KECAMATAN_LIST,
  MONTHS,
  PERIOD_LIST,
  TAB_A_DOCS,
  TAB_B_DOCS,
} from './src/data/constants.ts';
import {
  computeLiveDistrictStats,
  createEmptyTabA,
  createEmptyTabBAll,
} from './src/data/seed.ts';
import {
  checkRateLimit,
  hashPassword,
  signAuthToken,
  verifyAuthToken,
  verifyPassword,
  verifySecretString,
} from './server/auth.ts';
import type { AuthTokenPayload } from './server/auth.ts';
import {
  generateServerRegistrationNumber,
  loadDb,
  resetDbToSeed,
  sanitizeTeacherAccount,
  saveDb,
} from './server/store.ts';
import type { StoredTeacherAccount } from './server/store.ts';

interface AuthenticatedRequest extends Request {
  auth?: AuthTokenPayload;
  teacherRecord?: StoredTeacherAccount;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

function isValidDataUrl(dataUrl: unknown): dataUrl is string | null {
  if (dataUrl === null || dataUrl === undefined) return true;
  if (typeof dataUrl !== 'string') return false;
  if (dataUrl.length > 8 * 1024 * 1024) return false;
  return (
    dataUrl.startsWith('data:application/pdf;base64,') ||
    dataUrl.startsWith('data:image/jpeg;base64,') ||
    dataUrl.startsWith('data:image/jpg;base64,') ||
    dataUrl.startsWith('data:image/png;base64,')
  );
}

function sanitizeUploadedDoc(
  raw: UploadedDoc | undefined,
  code: string,
  forcePendingStatus: boolean
): UploadedDoc {
  if (!raw || typeof raw !== 'object') {
    return {
      code,
      checked: false,
      fileName: null,
      fileSize: null,
      fileType: null,
      dataUrl: null,
      uploadedAt: null,
      status: 'belum',
      rejectionReason: '',
    };
  }
  const hasFile = typeof raw.fileName === 'string' && raw.fileName.trim().length > 0;
  const safeDataUrl = isValidDataUrl(raw.dataUrl) ? raw.dataUrl : null;
  let status: DocStatus = 'belum';
  if (hasFile) {
    if (forcePendingStatus) {
      status = 'menunggu';
    } else if (
      raw.status === 'valid' ||
      raw.status === 'tidak_valid' ||
      raw.status === 'menunggu'
    ) {
      status = raw.status;
    } else {
      status = 'menunggu';
    }
  }
  return {
    code,
    checked: Boolean(raw.checked && hasFile),
    fileName: hasFile ? raw.fileName!.trim().slice(0, 200) : null,
    fileSize:
      hasFile && typeof raw.fileSize === 'number' && raw.fileSize >= 0
        ? raw.fileSize
        : null,
    fileType:
      hasFile && typeof raw.fileType === 'string'
        ? raw.fileType.slice(0, 120)
        : null,
    dataUrl: hasFile ? safeDataUrl : null,
    uploadedAt:
      hasFile && typeof raw.uploadedAt === 'string'
        ? raw.uploadedAt
        : hasFile
          ? new Date().toISOString()
          : null,
    status,
    rejectionReason:
      status === 'tidak_valid' && typeof raw.rejectionReason === 'string'
        ? raw.rejectionReason.trim().slice(0, 500)
        : '',
  };
}

function sanitizeTabA(
  rawTabA: Record<string, UploadedDoc> | undefined,
  forcePendingStatus: boolean
): Record<string, UploadedDoc> {
  const base = createEmptyTabA();
  for (const def of TAB_A_DOCS) {
    base[def.code] = sanitizeUploadedDoc(
      rawTabA?.[def.code],
      def.code,
      forcePendingStatus
    );
  }
  return base;
}

function sanitizeTabB(
  rawTabB: Record<MonthKey, Record<string, UploadedDoc>> | undefined,
  forcePendingStatus: boolean
): Record<MonthKey, Record<string, UploadedDoc>> {
  const base = createEmptyTabBAll();
  for (const m of MONTHS) {
    for (const def of TAB_B_DOCS) {
      base[m][def.code] = sanitizeUploadedDoc(
        rawTabB?.[m]?.[def.code],
        def.code,
        forcePendingStatus
      );
    }
  }
  return base;
}

function isValidKecamatan(v: unknown): v is Kecamatan {
  return typeof v === 'string' && KECAMATAN_LIST.includes(v as Kecamatan);
}

function isValidEmployment(v: unknown): v is EmploymentStatus {
  return (
    typeof v === 'string' &&
    EMPLOYMENT_STATUS_LIST.includes(v as EmploymentStatus)
  );
}

function isValidPeriod(v: unknown): v is PeriodKey {
  return typeof v === 'string' && PERIOD_LIST.includes(v as PeriodKey);
}

function isValidMonth(v: unknown): v is MonthKey {
  return typeof v === 'string' && MONTHS.includes(v as MonthKey);
}

function authenticate(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Sesi autentikasi tidak ditemukan. Silakan login terlebih dahulu.',
    });
    return;
  }
  const token = authHeader.slice(7).trim();
  const payload = verifyAuthToken(token);
  if (!payload) {
    res.status(401).json({
      error: 'Token sesi tidak valid atau sudah kedaluwarsa. Silakan login ulang.',
    });
    return;
  }

  const db = loadDb();
  if (payload.role === 'teacher') {
    const account = db.teacherAccounts.find((a) => a.id === payload.sub);
    if (!account) {
      res.status(401).json({ error: 'Akun guru tidak ditemukan di database.' });
      return;
    }
    if (!account.isActive) {
      res.status(403).json({
        error:
          'Akun Anda telah dinonaktifkan oleh Admin Si LARU. Hubungi Admin untuk pengaktifan kembali.',
      });
      return;
    }
    if (account.tokenVersion !== payload.tokenVersion) {
      res.status(401).json({
        error: 'Sesi guru telah dicabut atau password diperbarui. Silakan login ulang.',
      });
      return;
    }
    req.teacherRecord = account;
  }

  req.auth = payload;
  next();
}

function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.auth || req.auth.role !== 'admin') {
    res.status(403).json({
      error: 'Akses ditolak. Halaman dan endpoint ini khusus Administrator Si LARU.',
    });
    return;
  }
  next();
}

function requireTeacher(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.auth || req.auth.role !== 'teacher' || !req.teacherRecord) {
    res.status(403).json({
      error: 'Akses ditolak. Endpoint ini khusus Guru Si LARU yang terautentikasi.',
    });
    return;
  }
  next();
}

function buildPublicSettings(s: AppSettings): AppSettings {
  return {
    ...s,
    templateReminderWA: '',
  };
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({ limit: '25mb' }));

  // Ensure initial DB exists on startup
  loadDb();

  // ===== PUBLIC ENDPOINTS (NO PII) =====
  app.get('/api/public/home', (_req, res) => {
    const db = loadDb();
    const stats = computeLiveDistrictStats(db.submissions);
    res.json({
      stats,
      announcements: db.announcements,
      settings: buildPublicSettings(db.settings),
    });
  });

  // ===== ADMIN AUTH =====
  app.get('/api/auth/admin/status', (_req, res) => {
    const db = loadDb();
    const envPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
    res.json({
      needsSetup: !envPasscode && !db.adminCredential,
      envPasscodeConfigured: Boolean(envPasscode),
    });
  });

  app.post('/api/auth/admin/setup', (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`admin-setup:${ip}`, 15)) {
      res.status(429).json({
        error: 'Terlalu banyak percobaan. Silakan tunggu beberapa menit.',
      });
      return;
    }

    const db = loadDb();
    const envPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
    if (envPasscode || db.adminCredential) {
      res.status(409).json({
        error: 'Akun Administrator sudah dikonfigurasi. Silakan login menggunakan kredensial Admin.',
      });
      return;
    }

    const emailRaw = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!emailRaw || !emailRaw.includes('@')) {
      res.status(400).json({ error: 'Format email admin tidak valid.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({
        error: 'Password admin minimal 8 karakter demi keamanan akun.',
      });
      return;
    }

    db.adminCredential = {
      email: emailRaw,
      passwordHash: hashPassword(password),
      claimedAt: new Date().toISOString(),
    };
    saveDb(db);

    const token = signAuthToken({
      sub: 'admin-root',
      role: 'admin',
      email: emailRaw,
      tokenVersion: 1,
    });
    res.status(201).json({
      token,
      role: 'admin',
      email: emailRaw,
    });
  });

  app.post('/api/auth/admin/login', (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`admin-login:${ip}`, 25)) {
      res.status(429).json({
        error: 'Terlalu banyak percobaan login. Silakan tunggu beberapa menit.',
      });
      return;
    }

    const emailRaw =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (!emailRaw || !password) {
      res.status(400).json({ error: 'Email dan password wajib diisi.' });
      return;
    }

    const db = loadDb();
    const envPasscode = process.env.ADMIN_PASSCODE?.trim() || '';

    if (envPasscode) {
      const allowedEmails = new Set([
        ADMIN_DEFAULT_EMAIL,
        ...(db.adminCredential?.email ? [db.adminCredential.email] : []),
      ]);
      const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
      if (envEmail) allowedEmails.add(envEmail);

      if (
        !allowedEmails.has(emailRaw) ||
        !verifySecretString(password, envPasscode)
      ) {
        res.status(401).json({ error: 'Email atau passcode admin tidak sesuai.' });
        return;
      }
      const token = signAuthToken({
        sub: 'admin-root',
        role: 'admin',
        email: emailRaw,
        tokenVersion: 1,
      });
      res.json({ token, role: 'admin', email: emailRaw });
      return;
    }

    if (!db.adminCredential) {
      res.status(403).json({
        error: 'Admin belum diaktivasi. Lengkapi Setup Admin Pertama terlebih dahulu.',
      });
      return;
    }

    if (
      db.adminCredential.email !== emailRaw ||
      !verifyPassword(password, db.adminCredential.passwordHash)
    ) {
      res.status(401).json({ error: 'Email atau password admin tidak sesuai.' });
      return;
    }

    const token = signAuthToken({
      sub: 'admin-root',
      role: 'admin',
      email: db.adminCredential.email,
      tokenVersion: 1,
    });
    res.json({ token, role: 'admin', email: db.adminCredential.email });
  });

  // ===== TEACHER AUTH =====
  app.post('/api/auth/teacher/login', (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`teacher-login:${ip}`, 30)) {
      res.status(429).json({
        error: 'Terlalu banyak percobaan login. Silakan tunggu beberapa menit.',
      });
      return;
    }

    const identifierRaw =
      typeof req.body?.identifier === 'string'
        ? req.body.identifier.trim().toLowerCase()
        : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (!identifierRaw || !password) {
      res.status(400).json({ error: 'NUPTK/Email dan password wajib diisi.' });
      return;
    }

    const db = loadDb();
    const digitsOnly = identifierRaw.replace(/\s+/g, '');
    const account = db.teacherAccounts.find(
      (a) =>
        a.nuptk === digitsOnly || a.email.toLowerCase() === identifierRaw
    );

    if (!account) {
      res.status(401).json({
        error: 'NUPTK/Email tidak terdaftar di database Si LARU atau password salah.',
      });
      return;
    }

    if (!account.isActive) {
      res.status(403).json({
        error:
          'Akun guru Anda sedang dinonaktifkan oleh Admin Si LARU. Hubungi Admin untuk pengaktifan.',
      });
      return;
    }

    if (!account.passwordHash) {
      res.status(403).json({
        error:
          'Akun guru Anda belum diaktivasi. Silakan buka tab "Aktivasi Akun" untuk membuat password pribadi.',
      });
      return;
    }

    if (!verifyPassword(password, account.passwordHash)) {
      res.status(401).json({
        error: 'NUPTK/Email tidak terdaftar atau password tidak sesuai.',
      });
      return;
    }

    const token = signAuthToken({
      sub: account.id,
      role: 'teacher',
      email: account.email,
      nuptk: account.nuptk,
      tokenVersion: account.tokenVersion,
    });

    res.json({
      token,
      role: 'teacher',
      account: sanitizeTeacherAccount(account),
    });
  });

  app.post('/api/auth/teacher/activate', (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`teacher-activate:${ip}`, 20)) {
      res.status(429).json({
        error: 'Terlalu banyak percobaan aktivasi. Silakan tunggu beberapa menit.',
      });
      return;
    }

    const nuptk =
      typeof req.body?.nuptk === 'string'
        ? req.body.nuptk.replace(/\D/g, '')
        : '';
    const verifyValueRaw =
      typeof req.body?.verifyValue === 'string'
        ? req.body.verifyValue.trim()
        : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (nuptk.length !== 16 || !verifyValueRaw || password.length < 8) {
      res.status(400).json({
        error:
          'NUPTK wajib 16 digit, NIP/Email verifikasi wajib diisi, dan password minimal 8 karakter.',
      });
      return;
    }

    const db = loadDb();
    const account = db.teacherAccounts.find((a) => a.nuptk === nuptk);
    if (!account) {
      res.status(404).json({
        error:
          'NUPTK Anda belum terdaftar dalam database Si LARU. Hubungi Admin Kemenag Kota Kupang untuk pendaftaran/import data guru.',
      });
      return;
    }

    if (!account.isActive) {
      res.status(403).json({
        error:
          'Akun Anda dinonaktifkan oleh Admin Si LARU. Hubungi Admin terlebih dahulu.',
      });
      return;
    }

    if (account.passwordHash) {
      res.status(409).json({
        error:
          'Akun ini sudah aktif dan memiliki password pribadi. Silakan login di tab Masuk, atau minta Admin mereset aktivasi jika lupa password.',
      });
      return;
    }

    const verifyDigits = verifyValueRaw.replace(/\D/g, '');
    const verifyEmail = verifyValueRaw.toLowerCase();
    const hasRealNip =
      account.nip && account.nip !== '0000000000000000' && account.nip.length === 16;

    const matchedNip = hasRealNip && verifyDigits === account.nip;
    const matchedEmail =
      verifyEmail.includes('@') && verifyEmail === account.email.toLowerCase();

    if (!matchedNip && !matchedEmail) {
      res.status(401).json({
        error:
          'Data verifikasi NIP atau Email tidak cocok dengan identitas terdaftar di Si LARU.',
      });
      return;
    }

    account.passwordHash = hashPassword(password);
    account.activatedAt = new Date().toISOString();
    saveDb(db);

    const token = signAuthToken({
      sub: account.id,
      role: 'teacher',
      email: account.email,
      nuptk: account.nuptk,
      tokenVersion: account.tokenVersion,
    });

    res.json({
      token,
      role: 'teacher',
      account: sanitizeTeacherAccount(account),
    });
  });

  // ===== CURRENT AUTH INFO =====
  app.get('/api/auth/me', authenticate, (req: AuthenticatedRequest, res) => {
    if (req.auth?.role === 'admin') {
      res.json({ role: 'admin', email: req.auth.email });
      return;
    }
    if (req.auth?.role === 'teacher' && req.teacherRecord) {
      res.json({
        role: 'teacher',
        account: sanitizeTeacherAccount(req.teacherRecord),
      });
      return;
    }
    res.status(401).json({ error: 'Sesi tidak valid.' });
  });

  // ===== TEACHER SELF-SERVICE ROUTES (STRICT OWNERSHIP) =====
  app.get(
    '/api/teacher/me',
    authenticate,
    requireTeacher,
    (req: AuthenticatedRequest, res) => {
      const db = loadDb();
      const account = req.teacherRecord!;
      const mySubmissions = db.submissions
        .filter(
          (s) => s.teacherId === account.id || s.nuptk === account.nuptk
        )
        .sort(
          (a, b) =>
            new Date(b.tanggalKirim).getTime() -
            new Date(a.tanggalKirim).getTime()
        );

      res.json({
        account: sanitizeTeacherAccount(account),
        submissions: mySubmissions,
      });
    }
  );

  app.patch(
    '/api/teacher/profile',
    authenticate,
    requireTeacher,
    (req: AuthenticatedRequest, res) => {
      const db = loadDb();
      const account = db.teacherAccounts.find(
        (a) => a.id === req.teacherRecord!.id
      );
      if (!account) {
        res.status(404).json({ error: 'Akun guru tidak ditemukan.' });
        return;
      }

      const nama =
        typeof req.body?.nama === 'string' ? req.body.nama.trim() : account.nama;
      const nipRaw =
        typeof req.body?.nip === 'string'
          ? req.body.nip.replace(/\D/g, '')
          : account.nip;
      const nip = nipRaw === '' ? '0000000000000000' : nipRaw;
      const nrg =
        typeof req.body?.nrg === 'string'
          ? req.body.nrg.replace(/\D/g, '')
          : account.nrg;
      const noSerdik =
        typeof req.body?.noSerdik === 'string'
          ? req.body.noSerdik.trim()
          : account.noSerdik;
      const noHp =
        typeof req.body?.noHp === 'string'
          ? req.body.noHp.trim()
          : account.noHp;
      const email =
        typeof req.body?.email === 'string'
          ? req.body.email.trim().toLowerCase()
          : account.email;
      const sekolah =
        typeof req.body?.sekolah === 'string'
          ? req.body.sekolah.trim()
          : account.sekolah;
      const kecamatan = req.body?.kecamatan ?? account.kecamatan;
      const statusKepegawaian =
        req.body?.statusKepegawaian ?? account.statusKepegawaian;

      if (!nama || nama.length < 3) {
        res.status(400).json({ error: 'Nama lengkap wajib diisi.' });
        return;
      }
      if (nip.length !== 16) {
        res.status(400).json({
          error: 'NIP harus 16 digit (atau kosongkan jika non-ASN).',
        });
        return;
      }
      if (!email.includes('@')) {
        res.status(400).json({ error: 'Format email tidak valid.' });
        return;
      }
      const emailTaken = db.teacherAccounts.some(
        (a) => a.id !== account.id && a.email.toLowerCase() === email
      );
      if (emailTaken) {
        res.status(409).json({
          error: 'Email tersebut sudah digunakan oleh akun guru lain.',
        });
        return;
      }
      if (!sekolah || !isValidKecamatan(kecamatan) || !isValidEmployment(statusKepegawaian)) {
        res.status(400).json({
          error: 'Sekolah, kecamatan, dan status kepegawaian wajib valid.',
        });
        return;
      }

      const currentPassword =
        typeof req.body?.currentPassword === 'string'
          ? req.body.currentPassword
          : '';
      const newPassword =
        typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

      if (newPassword) {
        if (newPassword.length < 8) {
          res.status(400).json({ error: 'Password baru minimal 8 karakter.' });
          return;
        }
        if (
          account.passwordHash &&
          !verifyPassword(currentPassword, account.passwordHash)
        ) {
          res.status(401).json({ error: 'Password lama tidak sesuai.' });
          return;
        }
        account.passwordHash = hashPassword(newPassword);
        account.activatedAt = account.activatedAt || new Date().toISOString();
      }

      account.nama = nama;
      account.nip = nip;
      account.nrg = nrg;
      account.noSerdik = noSerdik;
      account.noHp = noHp;
      account.email = email;
      account.sekolah = sekolah;
      account.kecamatan = kecamatan;
      account.statusKepegawaian = statusKepegawaian;

      // Sync editable identity on own non-finalized reports
      db.submissions = db.submissions.map((s) => {
        if (
          (s.teacherId === account.id || s.nuptk === account.nuptk) &&
          s.statusAkhir !== 'disetujui'
        ) {
          return {
            ...s,
            teacherId: account.id,
            nama,
            nip,
            nrg: nrg || '-',
            noSerdik: noSerdik || '-',
            noHp: noHp || '-',
            email,
            sekolah,
            kecamatan,
            statusKepegawaian,
          };
        }
        return s;
      });

      saveDb(db);
      res.json({ account: sanitizeTeacherAccount(account) });
    }
  );

  app.post(
    '/api/teacher/submissions',
    authenticate,
    requireTeacher,
    (req: AuthenticatedRequest, res) => {
      const db = loadDb();
      const account = req.teacherRecord!;
      const body = req.body ?? {};

      const periode = body.periode;
      const tahun = typeof body.tahun === 'string' ? body.tahun.trim() : db.settings.tahunAktif;
      const bulanLaporan = body.bulanLaporan;

      if (!isValidPeriod(periode) || !isValidMonth(bulanLaporan)) {
        res.status(400).json({ error: 'Periode atau bulan laporan tidak valid.' });
        return;
      }

      const nama =
        typeof body.nama === 'string' && body.nama.trim()
          ? body.nama.trim()
          : account.nama;
      const nipRaw =
        typeof body.nip === 'string' ? body.nip.replace(/\D/g, '') : account.nip;
      const nip = nipRaw.length === 16 ? nipRaw : account.nip;
      const nrg =
        typeof body.nrg === 'string' && body.nrg.trim()
          ? body.nrg.trim()
          : account.nrg || '-';
      const noSerdik =
        typeof body.noSerdik === 'string' && body.noSerdik.trim()
          ? body.noSerdik.trim()
          : account.noSerdik || '-';
      const noHp =
        typeof body.noHp === 'string' && body.noHp.trim()
          ? body.noHp.trim()
          : account.noHp || '-';
      const email =
        typeof body.email === 'string' && body.email.includes('@')
          ? body.email.trim().toLowerCase()
          : account.email;
      const sekolah =
        typeof body.sekolah === 'string' && body.sekolah.trim()
          ? body.sekolah.trim()
          : account.sekolah;
      const kecamatan = isValidKecamatan(body.kecamatan)
        ? body.kecamatan
        : account.kecamatan;
      const statusKepegawaian = isValidEmployment(body.statusKepegawaian)
        ? body.statusKepegawaian
        : account.statusKepegawaian;

      const tabA = sanitizeTabA(body.tabA, true);
      const tabB = sanitizeTabB(body.tabB, true);

      const tabAUploadCount = TAB_A_DOCS.filter((d) =>
        Boolean(tabA[d.code]?.fileName)
      ).length;
      const tabBUploadCount = TAB_B_DOCS.filter((d) =>
        Boolean(tabB[bulanLaporan]?.[d.code]?.fileName)
      ).length;

      if (tabAUploadCount < 5 || tabBUploadCount < 7) {
        res.status(400).json({
          error: `Berkas belum lengkap (Tab A ${tabAUploadCount}/5, Tab B ${bulanLaporan} ${tabBUploadCount}/7).`,
        });
        return;
      }

      const nowISO = new Date().toISOString();
      const noRegistrasi = generateServerRegistrationNumber(
        db.submissions,
        tahun,
        periode
      );

      const newSubmission: TeacherSubmission = {
        id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        teacherId: account.id,
        noRegistrasi,
        nama,
        nip,
        nuptk: account.nuptk, // Strictly enforced from authenticated account
        nrg,
        noSerdik,
        noHp,
        email,
        sekolah,
        kecamatan,
        statusKepegawaian,
        periode,
        tahun,
        bulanLaporan,
        tanggalKirim: nowISO,
        tabA,
        tabB,
        statusAkhir: 'menunggu', // Always server-controlled
        catatanAdmin: '',
        riwayat: [
          {
            id: `log-${Date.now()}`,
            verifikator: 'Sistem Si LARU',
            tanggal: nowISO,
            keputusan: 'dikirim',
            catatan: `Laporan dikirim oleh ${nama} (12 berkas — Periode ${periode} ${tahun}, Bulan ${bulanLaporan}).`,
          },
        ],
        isSeeded: false,
      };

      db.submissions.unshift(newSubmission);
      saveDb(db);
      res.status(201).json({ submission: newSubmission });
    }
  );

  app.post(
    '/api/teacher/submissions/:id/resubmit',
    authenticate,
    requireTeacher,
    (req: AuthenticatedRequest, res) => {
      const db = loadDb();
      const account = req.teacherRecord!;
      const idx = db.submissions.findIndex((s) => s.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Laporan tidak ditemukan.' });
        return;
      }

      const existing = db.submissions[idx];
      if (
        existing.teacherId !== account.id &&
        existing.nuptk !== account.nuptk
      ) {
        res.status(403).json({
          error:
            'Akses ditolak: Anda hanya diperbolehkan memperbaiki laporan milik Anda sendiri.',
        });
        return;
      }

      const replacements = req.body?.replacements as
        | Record<
            string,
            {
              fileName?: string;
              fileSize?: number;
              fileType?: string;
              dataUrl?: string | null;
            }
          >
        | undefined;

      if (!replacements || typeof replacements !== 'object') {
        res.status(400).json({ error: 'Berkas perbaikan wajib disertakan.' });
        return;
      }

      const nextTabA = { ...existing.tabA };
      const nextTabB = {
        ...existing.tabB,
        [existing.bulanLaporan]: { ...existing.tabB[existing.bulanLaporan] },
      };
      const replacedCodes: string[] = [];

      for (const def of TAB_A_DOCS) {
        const doc = nextTabA[def.code];
        if (doc?.status === 'tidak_valid') {
          const rep = replacements[`A:${def.code}`];
          if (!rep?.fileName || !isValidDataUrl(rep.dataUrl ?? null)) {
            res.status(400).json({
              error: `Berkas perbaikan untuk ${def.code} wajib diunggah dengan format valid.`,
            });
            return;
          }
          nextTabA[def.code] = {
            ...doc,
            checked: true,
            fileName: rep.fileName.trim().slice(0, 200),
            fileSize: typeof rep.fileSize === 'number' ? rep.fileSize : null,
            fileType:
              typeof rep.fileType === 'string'
                ? rep.fileType.slice(0, 120)
                : 'application/pdf',
            dataUrl: rep.dataUrl ?? null,
            uploadedAt: new Date().toISOString(),
            status: 'menunggu',
            rejectionReason: '',
          };
          replacedCodes.push(def.code);
        }
      }

      for (const def of TAB_B_DOCS) {
        const doc = nextTabB[existing.bulanLaporan]?.[def.code];
        if (doc?.status === 'tidak_valid') {
          const rep =
            replacements[`B:${existing.bulanLaporan}:${def.code}`];
          if (!rep?.fileName || !isValidDataUrl(rep.dataUrl ?? null)) {
            res.status(400).json({
              error: `Berkas perbaikan untuk ${def.code} (${existing.bulanLaporan}) wajib diunggah dengan format valid.`,
            });
            return;
          }
          nextTabB[existing.bulanLaporan][def.code] = {
            ...doc,
            checked: true,
            fileName: rep.fileName.trim().slice(0, 200),
            fileSize: typeof rep.fileSize === 'number' ? rep.fileSize : null,
            fileType:
              typeof rep.fileType === 'string'
                ? rep.fileType.slice(0, 120)
                : 'application/pdf',
            dataUrl: rep.dataUrl ?? null,
            uploadedAt: new Date().toISOString(),
            status: 'menunggu',
            rejectionReason: '',
          };
          replacedCodes.push(def.code);
        }
      }

      if (replacedCodes.length === 0) {
        res.status(400).json({
          error: 'Tidak ada berkas berstatus Tidak Valid yang perlu diperbaiki.',
        });
        return;
      }

      const nowISO = new Date().toISOString();
      const updated: TeacherSubmission = {
        ...existing,
        teacherId: account.id,
        tabA: nextTabA,
        tabB: nextTabB,
        statusAkhir: 'menunggu',
        tanggalKirim: nowISO,
        riwayat: [
          ...existing.riwayat,
          {
            id: `log-fix-${Date.now()}`,
            verifikator: `${account.nama} (Guru)`,
            tanggal: nowISO,
            keputusan: 'perbaikan_guru',
            catatan: `Mengunggah ulang berkas perbaikan: ${replacedCodes.join(', ')}. Menunggu verifikasi ulang admin.`,
          },
        ],
      };

      db.submissions[idx] = updated;
      saveDb(db);
      res.json({ submission: updated });
    }
  );

  // ===== ADMIN ROUTES (STRICT ROLE CHECK) =====
  app.get(
    '/api/admin/overview',
    authenticate,
    requireAdmin,
    (_req, res) => {
      const db = loadDb();
      res.json({
        teacherAccounts: db.teacherAccounts.map(sanitizeTeacherAccount),
        submissions: db.submissions,
        announcements: db.announcements,
        settings: db.settings,
      });
    }
  );

  app.post(
    '/api/admin/teachers',
    authenticate,
    requireAdmin,
    (req: AuthenticatedRequest, res) => {
      const db = loadDb();
      const body = req.body ?? {};
      const nama = typeof body.nama === 'string' ? body.nama.trim() : '';
      const nuptk =
        typeof body.nuptk === 'string' ? body.nuptk.replace(/\D/g, '') : '';
      const nipRaw =
        typeof body.nip === 'string' ? body.nip.replace(/\D/g, '') : '';
      const nip = nipRaw === '' ? '0000000000000000' : nipRaw;
      const nrg =
        typeof body.nrg === 'string' ? body.nrg.replace(/\D/g, '') : '';
      const noSerdik =
        typeof body.noSerdik === 'string' ? body.noSerdik.trim() : '';
      const noHp = typeof body.noHp === 'string' ? body.noHp.trim() : '';
      const emailInput =
        typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const email = emailInput || `${nuptk}@guru.silaru-kupang.id`;
      const sekolah =
        typeof body.sekolah === 'string' ? body.sekolah.trim() : '';
      const kecamatan = body.kecamatan;
      const statusKepegawaian = body.statusKepegawaian;
      const initialPassword =
        typeof body.password === 'string' ? body.password : '';
      const isActive =
        typeof body.isActive === 'boolean' ? body.isActive : true;

      if (
        !nama ||
        nuptk.length !== 16 ||
        nip.length !== 16 ||
        !email.includes('@') ||
        !sekolah ||
        !isValidKecamatan(kecamatan) ||
        !isValidEmployment(statusKepegawaian)
      ) {
        res.status(400).json({ error: 'Data guru tidak lengkap atau tidak valid.' });
        return;
      }

      if (initialPassword && initialPassword.length < 8) {
        res.status(400).json({
          error: 'Password awal (jika diisi) minimal 8 karakter.',
        });
        return;
      }

      const dup = db.teacherAccounts.some(
        (a) => a.nuptk === nuptk || a.email.toLowerCase() === email
      );
      if (dup) {
        res.status(409).json({
          error: 'NUPTK atau Email tersebut sudah terdaftar di Master Data Guru.',
        });
        return;
      }

      const now = new Date().toISOString();
      const created: StoredTeacherAccount = {
        id: `guru-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        nama,
        nip,
        nuptk,
        nrg,
        noSerdik,
        noHp,
        email,
        sekolah,
        kecamatan,
        statusKepegawaian,
        isActive,
        passwordHash: initialPassword ? hashPassword(initialPassword) : null,
        tokenVersion: 1,
        activatedAt: initialPassword ? now : null,
        createdAt: now,
      };

      db.teacherAccounts.unshift(created);
      saveDb(db);
      res.status(201).json({ account: sanitizeTeacherAccount(created) });
    }
  );

  app.post(
    '/api/admin/teachers/import',
    authenticate,
    requireAdmin,
    (req: AuthenticatedRequest, res) => {
      const db = loadDb();
      const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
      const duplicateMode =
        req.body?.duplicateMode === 'skip' ? 'skip' : 'update';
      const createTrackingRows = Boolean(req.body?.createTrackingRows);

      const now = new Date().toISOString();
      const affected: StoredTeacherAccount[] = [];
      let addedCount = 0;
      let updatedCount = 0;
      let skippedCount = 0;

      for (let idx = 0; idx < rows.length; idx++) {
        const r = rows[idx];
        if (!r || r.status === 'error') {
          skippedCount += 1;
          continue;
        }
        const nama = typeof r.nama === 'string' ? r.nama.trim() : '';
        const nuptk =
          typeof r.nuptk === 'string' ? r.nuptk.replace(/\D/g, '') : '';
        const nipRaw =
          typeof r.nip === 'string' ? r.nip.replace(/\D/g, '') : '';
        const nip = nipRaw.length === 16 ? nipRaw : '0000000000000000';
        const email =
          typeof r.email === 'string' && r.email.includes('@')
            ? r.email.trim().toLowerCase()
            : `${nuptk}@guru.silaru-kupang.id`;
        const sekolah = typeof r.sekolah === 'string' ? r.sekolah.trim() : '';
        const kecamatan = isValidKecamatan(r.kecamatan)
          ? r.kecamatan
          : 'Oebobo';
        const statusKepegawaian = isValidEmployment(r.statusKepegawaian)
          ? r.statusKepegawaian
          : 'Honor';
        const rowPassword =
          typeof r.password === 'string' && r.password.length >= 8
            ? r.password
            : '';

        if (!nama || nuptk.length !== 16 || !sekolah) {
          skippedCount += 1;
          continue;
        }

        const existingIdx = db.teacherAccounts.findIndex(
          (a) =>
            (r.existingAccountId && a.id === r.existingAccountId) ||
            a.nuptk === nuptk
        );

        if (existingIdx !== -1) {
          if (duplicateMode === 'skip') {
            skippedCount += 1;
            continue;
          }
          const prev = db.teacherAccounts[existingIdx];
          const updated: StoredTeacherAccount = {
            ...prev,
            nama,
            nip: nip || prev.nip,
            nrg: typeof r.nrg === 'string' && r.nrg ? r.nrg : prev.nrg,
            noSerdik:
              typeof r.noSerdik === 'string' && r.noSerdik
                ? r.noSerdik
                : prev.noSerdik,
            noHp: typeof r.noHp === 'string' && r.noHp ? r.noHp : prev.noHp,
            email: email || prev.email,
            sekolah,
            kecamatan,
            statusKepegawaian,
            passwordHash: rowPassword
              ? hashPassword(rowPassword)
              : prev.passwordHash,
            activatedAt: rowPassword ? now : prev.activatedAt,
          };
          db.teacherAccounts[existingIdx] = updated;
          affected.push(updated);
          updatedCount += 1;
          continue;
        }

        const created: StoredTeacherAccount = {
          id: `guru-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          nama,
          nip,
          nuptk,
          nrg: typeof r.nrg === 'string' ? r.nrg : '',
          noSerdik: typeof r.noSerdik === 'string' ? r.noSerdik : '',
          noHp: typeof r.noHp === 'string' ? r.noHp : '',
          email,
          sekolah,
          kecamatan,
          statusKepegawaian,
          isActive: true,
          passwordHash: rowPassword ? hashPassword(rowPassword) : null,
          tokenVersion: 1,
          activatedAt: rowPassword ? now : null,
          createdAt: now,
        };
        db.teacherAccounts.unshift(created);
        affected.push(created);
        addedCount += 1;
      }

      let createdTrackingCount = 0;
      if (createTrackingRows && affected.length > 0) {
        const defaultMonthMap: Record<PeriodKey, MonthKey> = {
          'TW 1': 'Maret',
          'TW 2': 'Juni',
          'TW 3': 'September',
          'TW 4': 'Desember',
        };
        const defaultMonth = defaultMonthMap[db.settings.periodeAktif];
        affected.forEach((acc, idx) => {
          const exists = db.submissions.some(
            (s) =>
              (s.teacherId === acc.id || s.nuptk === acc.nuptk) &&
              s.periode === db.settings.periodeAktif &&
              s.tahun === db.settings.tahunAktif
          );
          if (exists) return;
          const noRegistrasi = generateServerRegistrationNumber(
            db.submissions,
            db.settings.tahunAktif,
            db.settings.periodeAktif
          );
          const trackingRow: TeacherSubmission = {
            id: `sub-imp-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
            teacherId: acc.id,
            noRegistrasi,
            nama: acc.nama,
            nip: acc.nip,
            nuptk: acc.nuptk,
            nrg: acc.nrg || '-',
            noSerdik: acc.noSerdik || '-',
            noHp: acc.noHp || '-',
            email: acc.email,
            sekolah: acc.sekolah,
            kecamatan: acc.kecamatan,
            statusKepegawaian: acc.statusKepegawaian,
            periode: db.settings.periodeAktif,
            tahun: db.settings.tahunAktif,
            bulanLaporan: defaultMonth,
            tanggalKirim: now,
            tabA: createEmptyTabA(),
            tabB: createEmptyTabBAll(),
            statusAkhir: 'belum_lengkap',
            catatanAdmin:
              'Ditambahkan otomatis dari Import Data Guru oleh Admin. Menunggu guru mengunggah berkas Tab A & Tab B.',
            riwayat: [
              {
                id: `log-imp-${Date.now()}-${idx}`,
                verifikator:
                  req.auth?.email || db.settings.namaVerifikatorDefault,
                tanggal: now,
                keputusan: 'belum_lengkap',
                catatan:
                  'Data tracking TPG dibuat saat import master data guru.',
              },
            ],
          };
          db.submissions.unshift(trackingRow);
          createdTrackingCount += 1;
        });
      }

      saveDb(db);
      res.json({
        summary: {
          addedCount,
          updatedCount,
          skippedCount,
          createdTrackingCount,
        },
        teacherAccounts: db.teacherAccounts.map(sanitizeTeacherAccount),
        submissions: db.submissions,
      });
    }
  );

  app.patch(
    '/api/admin/teachers/:id',
    authenticate,
    requireAdmin,
    (req, res) => {
      const db = loadDb();
      const idx = db.teacherAccounts.findIndex((a) => a.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Akun guru tidak ditemukan.' });
        return;
      }

      const acc = db.teacherAccounts[idx];
      const body = req.body ?? {};

      if (typeof body.isActive === 'boolean') {
        acc.isActive = body.isActive;
        if (!body.isActive) {
          acc.tokenVersion += 1; // Immediately revoke active teacher tokens
        }
      }

      if (body.clearPassword === true) {
        acc.passwordHash = null;
        acc.activatedAt = null;
        acc.tokenVersion += 1;
      } else if (typeof body.newPassword === 'string' && body.newPassword.length > 0) {
        if (body.newPassword.length < 8) {
          res.status(400).json({ error: 'Password sementara minimal 8 karakter.' });
          return;
        }
        acc.passwordHash = hashPassword(body.newPassword);
        acc.activatedAt = new Date().toISOString();
        acc.tokenVersion += 1;
      }

      if (typeof body.nama === 'string' && body.nama.trim()) {
        acc.nama = body.nama.trim();
      }
      if (typeof body.sekolah === 'string' && body.sekolah.trim()) {
        acc.sekolah = body.sekolah.trim();
      }
      if (isValidKecamatan(body.kecamatan)) {
        acc.kecamatan = body.kecamatan;
      }
      if (isValidEmployment(body.statusKepegawaian)) {
        acc.statusKepegawaian = body.statusKepegawaian;
      }
      if (typeof body.noHp === 'string') acc.noHp = body.noHp.trim();
      if (typeof body.nrg === 'string') acc.nrg = body.nrg.trim();
      if (typeof body.noSerdik === 'string') acc.noSerdik = body.noSerdik.trim();

      db.teacherAccounts[idx] = acc;
      saveDb(db);
      res.json({ account: sanitizeTeacherAccount(acc) });
    }
  );

  app.delete(
    '/api/admin/teachers/:id',
    authenticate,
    requireAdmin,
    (req, res) => {
      const db = loadDb();
      const idx = db.teacherAccounts.findIndex((a) => a.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Akun guru tidak ditemukan.' });
        return;
      }
      db.teacherAccounts.splice(idx, 1);
      saveDb(db);
      res.json({ ok: true });
    }
  );

  app.put(
    '/api/admin/submissions/:id/verify',
    authenticate,
    requireAdmin,
    (req: AuthenticatedRequest, res) => {
      const db = loadDb();
      const idx = db.submissions.findIndex((s) => s.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Laporan tidak ditemukan.' });
        return;
      }

      const existing = db.submissions[idx];
      const nextTabA = sanitizeTabA(req.body?.tabA, false);
      const nextTabB = sanitizeTabB(req.body?.tabB, false);
      const catatanAdmin =
        typeof req.body?.catatanAdmin === 'string'
          ? req.body.catatanAdmin.trim()
          : '';
      const verifikator =
        typeof req.body?.verifikator === 'string' && req.body.verifikator.trim()
          ? req.body.verifikator.trim()
          : db.settings.namaVerifikatorDefault;

      const monthDocs = nextTabB[existing.bulanLaporan];
      const all12 = [
        ...TAB_A_DOCS.map((d) => ({ code: d.code, doc: nextTabA[d.code] })),
        ...TAB_B_DOCS.map((d) => ({ code: d.code, doc: monthDocs?.[d.code] })),
      ];

      const invalidItems = all12.filter((x) => x.doc?.status === 'tidak_valid');
      const missingReasons = invalidItems.filter(
        (x) => !x.doc?.rejectionReason?.trim()
      );
      if (invalidItems.length > 0 && missingReasons.length > 0) {
        res.status(400).json({
          error: `Alasan penolakan wajib diisi untuk berkas: ${missingReasons.map((m) => m.code).join(', ')}.`,
        });
        return;
      }

      const validCount = all12.filter((x) => x.doc?.status === 'valid').length;
      const missingCount = all12.filter((x) => !x.doc?.fileName).length;

      let statusAkhir: FinalStatus = 'menunggu';
      if (invalidItems.length > 0) {
        statusAkhir = 'ditolak';
      } else if (validCount === 12) {
        statusAkhir = 'disetujui';
      } else if (missingCount > 0) {
        statusAkhir = 'belum_lengkap';
      }

      const nowISO = new Date().toISOString();
      const summaryNote =
        catatanAdmin ||
        (statusAkhir === 'disetujui'
          ? 'Seluruh 12 berkas diverifikasi lengkap dan valid.'
          : statusAkhir === 'ditolak'
            ? `Ditolak: ${invalidItems.map((i) => i.code).join(', ')} tidak valid.`
            : 'Verifikasi parsial disimpan.');

      const updated: TeacherSubmission = {
        ...existing,
        tabA: nextTabA,
        tabB: nextTabB,
        statusAkhir,
        catatanAdmin: summaryNote,
        riwayat: [
          ...existing.riwayat,
          {
            id: `log-ver-${Date.now()}`,
            verifikator,
            tanggal: nowISO,
            keputusan: statusAkhir,
            catatan: summaryNote,
          },
        ],
      };

      db.submissions[idx] = updated;
      saveDb(db);
      res.json({ submission: updated });
    }
  );

  app.put(
    '/api/admin/announcements',
    authenticate,
    requireAdmin,
    (req, res) => {
      const db = loadDb();
      const items = Array.isArray(req.body?.announcements)
        ? (req.body.announcements as Announcement[])
        : null;
      if (!items) {
        res.status(400).json({ error: 'Format daftar pengumuman tidak valid.' });
        return;
      }
      db.announcements = items;
      saveDb(db);
      res.json({ announcements: db.announcements });
    }
  );

  app.put(
    '/api/admin/settings',
    authenticate,
    requireAdmin,
    (req, res) => {
      const db = loadDb();
      const next = req.body?.settings as Partial<AppSettings> | undefined;
      if (!next || typeof next !== 'object') {
        res.status(400).json({ error: 'Format pengaturan tidak valid.' });
        return;
      }
      db.settings = { ...db.settings, ...next };
      saveDb(db);
      res.json({ settings: db.settings });
    }
  );

  app.post(
    '/api/admin/backup/restore',
    authenticate,
    requireAdmin,
    (req, res) => {
      const db = loadDb();
      const payload = req.body;
      if (
        !payload ||
        (payload.app !== 'SILARU_KOTA_KUPANG' &&
          payload.app !== 'BIMDU_KOTA_KUPANG') ||
        !Array.isArray(payload.teacherAccounts) ||
        !Array.isArray(payload.submissions) ||
        !Array.isArray(payload.announcements) ||
        !payload.settings
      ) {
        res.status(400).json({ error: 'Format file backup JSON tidak valid.' });
        return;
      }

      const existingById = new Map(
        db.teacherAccounts.map((a) => [a.id, a])
      );
      db.teacherAccounts = payload.teacherAccounts.map(
        (a: {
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
          isActive?: boolean;
          password?: string;
          activatedAt?: string | null;
          createdAt: string;
        }) => {
          const prev = existingById.get(a.id);
          return {
            id: a.id,
            nama: a.nama,
            nip: a.nip,
            nuptk: a.nuptk,
            nrg: a.nrg || '',
            noSerdik: a.noSerdik || '',
            noHp: a.noHp || '',
            email: a.email,
            sekolah: a.sekolah,
            kecamatan: a.kecamatan,
            statusKepegawaian: a.statusKepegawaian,
            isActive: typeof a.isActive === 'boolean' ? a.isActive : true,
            passwordHash:
              typeof a.password === 'string' && a.password.length >= 8
                ? hashPassword(a.password)
                : prev?.passwordHash ?? null,
            tokenVersion: prev?.tokenVersion ?? 1,
            activatedAt: a.activatedAt ?? prev?.activatedAt ?? null,
            createdAt: a.createdAt || new Date().toISOString(),
          };
        }
      );
      db.submissions = payload.submissions;
      db.announcements = payload.announcements;
      db.settings = { ...db.settings, ...payload.settings };
      saveDb(db);

      res.json({
        teacherAccounts: db.teacherAccounts.map(sanitizeTeacherAccount),
        submissions: db.submissions,
        announcements: db.announcements,
        settings: db.settings,
      });
    }
  );

  app.post(
    '/api/admin/reset-demo',
    authenticate,
    requireAdmin,
    (_req, res) => {
      const db = resetDbToSeed();
      res.json({
        teacherAccounts: db.teacherAccounts.map(sanitizeTeacherAccount),
        submissions: db.submissions,
        announcements: db.announcements,
        settings: db.settings,
      });
    }
  );

  // Return JSON 404 for unknown /api/* routes
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  // ===== VITE / STATIC FRONTEND =====
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Si LARU server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Si LARU server:', err);
  process.exit(1);
});
