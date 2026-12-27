import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response, type NextFunction } from 'express';
import dotenv from 'dotenv';

dotenv.config();

const PORT = 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const INITIAL_ADMIN_USERNAME = 'dkswlsdn';
const INITIAL_ADMIN_SALT = '7f3a9c12e4b801d65f2a89c4e1b073d2';
const INITIAL_ADMIN_HASH =
  '1b3b36a015307ccb976c5e67cbb219afdfb585b392daeeea0e0162a445f9da92b7f8434a949f8f00be7c552f63eeb287e68e7ce0c91a271960cdd823d0f3a03b';

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

interface SessionPayload {
  username: string;
  name: string;
  role: 'superadmin' | 'admin' | 'staff';
  exp: number;
}

interface AuthenticatedRequest extends Request {
  session?: SessionPayload;
}

function signSessionToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed || typeof parsed.username !== 'string' || typeof parsed.exp !== 'number') {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function verifyPasswordScrypt(password: string, salt: string, expectedHexHash: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHexHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function stripZeroWidth(value: string): string {
  return value.replace(/[\u200B-\u200D\uFEFF]/g, '');
}

function verifyAdminPassword(password: string): boolean {
  const cleanPw = stripZeroWidth(password);
  const candidates = cleanPw === cleanPw.trim() ? [cleanPw] : [cleanPw, cleanPw.trim()];
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode && envPasscode.length > 0) {
    const b = Buffer.from(envPasscode, 'utf8');
    return candidates.some((candidate) => {
      const a = Buffer.from(candidate, 'utf8');
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    });
  }
  return candidates.some((candidate) =>
    verifyPasswordScrypt(candidate, INITIAL_ADMIN_SALT, INITIAL_ADMIN_HASH),
  );
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: '인증이 필요합니다.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ error: '세션이 만료되었거나 유효하지 않습니다.' });
    return;
  }
  req.session = session;
  next();
}

function requireSuperAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (req.session?.role !== 'superadmin') {
      res.status(403).json({ error: '슈퍼 관리자 권한이 필요합니다.' });
      return;
    }
    next();
  });
}

function sanitizeExtension(fileName: string): string {
  const ext = path.extname(fileName).toLowerCase();
  if (/^\.[a-z0-9]{1,8}$/.test(ext)) {
    return ext;
  }
  return '.bin';
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/auth/admin-login', (req: Request, res: Response) => {
    const { username, password } = req.body ?? {};
    if (typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: '아이디와 비밀번호를 입력해 주세요.' });
      return;
    }
    const normalizedUsername = stripZeroWidth(username).trim().toLowerCase();
    if (normalizedUsername !== INITIAL_ADMIN_USERNAME || !verifyAdminPassword(password)) {
      res.status(401).json({ error: '관리자 아이디 또는 비밀번호가 일치하지 않습니다.' });
      return;
    }
    const payload: SessionPayload = {
      username: INITIAL_ADMIN_USERNAME,
      name: '안진우 (슈퍼 관리자)',
      role: 'superadmin',
      exp: Date.now() + 1000 * 60 * 60 * 12,
    };
    const token = signSessionToken(payload);
    res.json({
      token,
      user: {
        username: payload.username,
        name: payload.name,
        role: payload.role,
      },
    });
  });

  app.post('/api/auth/staff-verify', (req: Request, res: Response) => {
    const { username, name, password, passwordHash, salt, role } = req.body ?? {};
    if (
      typeof username !== 'string' ||
      typeof name !== 'string' ||
      typeof password !== 'string' ||
      typeof passwordHash !== 'string' ||
      typeof salt !== 'string'
    ) {
      res.status(400).json({ error: '올바른 로그인 정보가 아닙니다.' });
      return;
    }
    const cleanPw = stripZeroWidth(password);
    const valid =
      verifyPasswordScrypt(cleanPw, salt, passwordHash) ||
      (cleanPw !== cleanPw.trim() && verifyPasswordScrypt(cleanPw.trim(), salt, passwordHash));
    if (!valid) {
      res.status(401).json({ error: '직원 아이디 또는 비밀번호가 일치하지 않습니다.' });
      return;
    }
    const assignedRole: 'admin' | 'staff' = role === 'admin' ? 'admin' : 'staff';
    const payload: SessionPayload = {
      username: stripZeroWidth(username).trim(),
      name: name.trim(),
      role: assignedRole,
      exp: Date.now() + 1000 * 60 * 60 * 12,
    };
    const token = signSessionToken(payload);
    res.json({
      token,
      user: {
        username: payload.username,
        name: payload.name,
        role: payload.role,
      },
    });
  });

  app.post('/api/auth/hash-password', requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const { password } = req.body ?? {};
    const cleanPw = typeof password === 'string' ? stripZeroWidth(password) : '';
    if (!cleanPw || cleanPw.length < 4 || cleanPw.length > 100) {
      res.status(400).json({ error: '비밀번호는 4자 이상 100자 이하로 입력해 주세요.' });
      return;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = crypto.scryptSync(cleanPw, salt, 64).toString('hex');
    res.json({ salt, passwordHash });
  });

  app.get('/api/auth/session', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({
      user: {
        username: req.session?.username,
        name: req.session?.name,
        role: req.session?.role,
      },
    });
  });

  app.post('/api/chat/upload', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const { fileName, mimeType, base64Data } = req.body ?? {};
    if (
      typeof fileName !== 'string' ||
      typeof base64Data !== 'string' ||
      fileName.trim().length === 0 ||
      base64Data.length === 0
    ) {
      res.status(400).json({ error: '유효한 파일 데이터가 필요합니다.' });
      return;
    }

    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.length === 0 || buffer.length > 8 * 1024 * 1024) {
      res.status(400).json({ error: '파일 크기는 최대 8MB까지 첨부할 수 있습니다.' });
      return;
    }

    const ext = sanitizeExtension(fileName);
    const storedName = `${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, storedName);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: '잘못된 파일 경로입니다.' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);
    const safeMime =
      typeof mimeType === 'string' && mimeType.length > 0 && mimeType.length <= 120
        ? mimeType
        : 'application/octet-stream';

    res.json({
      fileName: fileName.trim().slice(0, 200),
      fileUrl: `/api/chat/files/${storedName}`,
      fileSize: buffer.length,
      fileMimeType: safeMime,
    });
  });

  app.get('/api/chat/files/:storedName', (req: Request, res: Response) => {
    const storedName = String(req.params.storedName || '');
    if (!/^[a-zA-Z0-9_\-\.]+$/.test(storedName)) {
      res.status(400).json({ error: '잘못된 파일 요청입니다.' });
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, storedName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: '파일을 찾을 수 없습니다.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(storedName)}"`);
    res.sendFile(resolved);
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
