import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { AstroCookies } from 'astro';
import {
  DEFAULT_ADMIN_EMAIL,
  DEFAULT_ADMIN_PASSWORD,
  getDb,
  getSessionSecretPath,
  hashPassword,
  isDemoMode,
  verifyPassword
} from './db';

const COOKIE_NAME = 'aurelia_admin_session';
export const PERSISTENT_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const SHORT_SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const SLIDING_REFRESH_THRESHOLD_MS = 15 * 24 * 60 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 8;

interface RateEntry {
  attempts: number;
  resetAt: number;
}

const loginRateMap = new Map<string, RateEntry>();

export interface AdminSessionPayload {
  adminId: number;
  email: string;
  exp: number;
  remember?: boolean;
}

let cachedSessionSecret: string | null = null;

function getSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  if (cachedSessionSecret) return cachedSessionSecret;

  if (isDemoMode()) {
    const demoSeed = `gallery-demo-session:${
      process.env.VERCEL_PROJECT_ID || process.env.VERCEL_URL || 'local-demo'
    }:${process.env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD}`;
    cachedSessionSecret = crypto.createHash('sha256').update(demoSeed).digest('hex');
    return cachedSessionSecret;
  }

  const secretFilePath = getSessionSecretPath();
  try {
    const fileSecret = fs.readFileSync(secretFilePath, 'utf8').trim();
    if (fileSecret.length >= 32) {
      cachedSessionSecret = fileSecret;
      return fileSecret;
    }
  } catch {
    // Not yet created on disk
  }

  let secretValue = '';
  try {
    const db = getDb();
    const row = db
      .prepare('SELECT value FROM system_config WHERE key = ?')
      .get('session_secret') as { value?: string } | undefined;
    if (row?.value && row.value.length >= 32) {
      secretValue = row.value;
    }
  } catch {
    // Ignore DB fallback failures and generate fresh secret
  }

  if (!secretValue) {
    secretValue = crypto.randomBytes(32).toString('hex');
  }

  try {
    fs.mkdirSync(path.dirname(secretFilePath), { recursive: true });
    fs.writeFileSync(secretFilePath, secretValue, { encoding: 'utf8', mode: 0o600 });
  } catch {
    // Safe ignore if filesystem restricts mode/write
  }

  cachedSessionSecret = secretValue;
  return secretValue;
}

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest('base64url');
}

export function createSessionToken(adminId: number, email: string, remember = true): string {
  const ttlMs = remember ? PERSISTENT_SESSION_TTL_MS : SHORT_SESSION_TTL_MS;
  const payload: AdminSessionPayload = {
    adminId,
    email,
    exp: Date.now() + ttlMs,
    remember
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function verifySessionToken(token: string | undefined): AdminSessionPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return null;

  const expectedSig = signPayload(payloadB64);
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as AdminSessionPayload;
    if (!decoded || typeof decoded.adminId !== 'number' || typeof decoded.email !== 'string') {
      return null;
    }
    if (decoded.exp < Date.now()) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function getAdminSession(cookies: AstroCookies): AdminSessionPayload | null {
  const token = cookies.get(COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function getAndRefreshAdminSession(
  cookies: AstroCookies,
  request: Request
): AdminSessionPayload | null {
  const session = getAdminSession(cookies);
  if (!session) return null;

  if (session.remember !== false && session.exp - Date.now() < SLIDING_REFRESH_THRESHOLD_MS) {
    const refreshed = createSessionToken(session.adminId, session.email, true);
    setSessionCookie(cookies, request, refreshed, true);
  }
  return session;
}

export function setSessionCookie(
  cookies: AstroCookies,
  request: Request,
  token: string,
  remember = true
): void {
  const url = new URL(request.url);
  const isHttps =
    url.protocol === 'https:' ||
    request.headers.get('x-forwarded-proto')?.toLowerCase() === 'https';

  const ttlMs = remember ? PERSISTENT_SESSION_TTL_MS : SHORT_SESSION_TTL_MS;

  cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    path: '/',
    maxAge: Math.floor(ttlMs / 1000)
  });
}

export function clearSessionCookie(cookies: AstroCookies): void {
  cookies.delete(COOKIE_NAME, { path: '/' });
}

export function requireAdmin(
  cookies: AstroCookies
): { session: AdminSessionPayload } | { errorResponse: Response } {
  const session = getAdminSession(cookies);
  if (!session) {
    return {
      errorResponse: new Response(JSON.stringify({ error: 'Authentication required' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      })
    };
  }
  return { session };
}

export function checkLoginRateLimit(ip: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const key = ip || 'local';
  const entry = loginRateMap.get(key);
  if (!entry || entry.resetAt <= now) {
    return { allowed: true };
  }
  if (entry.attempts >= RATE_LIMIT_MAX_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((entry.resetAt - now) / 1000)
    };
  }
  return { allowed: true };
}

export function recordLoginFailure(ip: string): void {
  const now = Date.now();
  const key = ip || 'local';
  const entry = loginRateMap.get(key);
  if (!entry || entry.resetAt <= now) {
    loginRateMap.set(key, { attempts: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
  } else {
    entry.attempts += 1;
  }
}

export function clearLoginRateLimit(ip: string): void {
  loginRateMap.delete(ip || 'local');
}

export function authenticateAdmin(
  email: string,
  password: string
): { id: number; email: string } | null {
  const db = getDb();
  const normalized = email.trim().toLowerCase();
  const row = db
    .prepare('SELECT id, email, password_hash, salt FROM admin_users WHERE email = ?')
    .get(normalized) as
    | { id: number; email: string; password_hash: string; salt: string }
    | undefined;

  if (!row) return null;
  if (!verifyPassword(password, row.password_hash, row.salt)) return null;
  return { id: row.id, email: row.email };
}

export function updateAdminPassword(
  adminId: number,
  currentPassword: string,
  newPassword: string
): { ok: boolean; error?: string } {
  if (newPassword.length < 8) {
    return { ok: false, error: 'New password must be at least 8 characters long.' };
  }
  const db = getDb();
  const row = db
    .prepare('SELECT id, password_hash, salt FROM admin_users WHERE id = ?')
    .get(adminId) as { id: number; password_hash: string; salt: string } | undefined;

  if (!row) {
    return { ok: false, error: 'Admin account not found.' };
  }
  if (!verifyPassword(currentPassword, row.password_hash, row.salt)) {
    return { ok: false, error: 'Current password is incorrect.' };
  }

  const { hash, salt } = hashPassword(newPassword);
  db.prepare(
    'UPDATE admin_users SET password_hash = ?, salt = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
  ).run(hash, salt, adminId);

  return { ok: true };
}

export function isUsingDefaultCredentials(): boolean {
  if (process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD !== DEFAULT_ADMIN_PASSWORD) {
    return false;
  }
  const db = getDb();
  const row = db
    .prepare('SELECT email, password_hash, salt FROM admin_users WHERE email = ?')
    .get(DEFAULT_ADMIN_EMAIL) as
    | { email: string; password_hash: string; salt: string }
    | undefined;

  if (!row) return false;
  return verifyPassword(DEFAULT_ADMIN_PASSWORD, row.password_hash, row.salt);
}
