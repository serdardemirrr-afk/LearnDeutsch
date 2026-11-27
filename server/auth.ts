// UC-04 | KR-07, KR-08, KR-13, KR-14: Admin oturum yonetimi, scrypt dogrulama, HttpOnly cookie & CSRF korumasi

import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { getAdminConfig, saveAdminConfigOnce } from './db.ts';

const SESSION_COOKIE_NAME = 'grq_admin_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24; // 24 saat

// Oturum imzalama anahtari: env varsa kullanilir, yoksa bellekte uretilir
const SESSION_SIGNING_KEY =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function timingSafeEqualString(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function isEnvAdminConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0);
}

export function isFirstRunSetupRequired(): boolean {
  if (isEnvAdminConfigured()) return false;
  return getAdminConfig() === null;
}

export function getDefaultAdminUsername(): string {
  return (process.env.ADMIN_USERNAME || 'admin').trim() || 'admin';
}

export function claimFirstRunAdmin(username: string, password: string): boolean {
  if (isEnvAdminConfigured()) return false;
  const cleanUser = username.trim();
  const passwordHash = hashPassword(password);
  return saveAdminConfigOnce(cleanUser, passwordHash);
}

export function verifyAdminCredentials(username: string, password: string): boolean {
  const cleanUser = username.trim();
  if (!cleanUser || !password) return false;

  // Ortam degiskeni tanimliysa her zaman onceliklidir
  const envPass = process.env.ADMIN_PASSWORD;
  if (envPass && envPass.trim().length > 0) {
    const envUser = getDefaultAdminUsername();
    return timingSafeEqualString(cleanUser, envUser) && timingSafeEqualString(password, envPass);
  }

  const stored = getAdminConfig();
  if (!stored) return false;
  return timingSafeEqualString(cleanUser, stored.username) && verifyPasswordHash(password, stored.password_hash);
}

interface SessionPayload {
  username: string;
  exp: number;
}

function signSessionToken(payload: SessionPayload): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SIGNING_KEY).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  if (!data || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', SESSION_SIGNING_KEY).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.username || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    result[key] = decodeURIComponent(val);
  }
  return result;
}

function isRequestHttps(req: Request): boolean {
  const forwardedProto = req.get('x-forwarded-proto');
  if (forwardedProto) {
    return forwardedProto.split(',')[0].trim().toLowerCase() === 'https';
  }
  return req.secure;
}

export function setAdminSessionCookie(req: Request, res: Response, username: string): void {
  const token = signSessionToken({
    username,
    exp: Date.now() + SESSION_TTL_SECONDS * 1000,
  });

  const https = isRequestHttps(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${SESSION_TTL_SECONDS}`,
    'HttpOnly',
    https ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (https) {
    parts.push('Secure', 'Partitioned');
  }

  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearAdminSessionCookie(req: Request, res: Response): void {
  const https = isRequestHttps(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
    https ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (https) {
    parts.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function getAuthenticatedAdmin(req: Request): SessionPayload | null {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return null;
  return verifySessionToken(token);
}

export function requireCsrfHeader(req: Request, res: Response, next: NextFunction): void {
  const xRequestedWith = req.get('x-requested-with');
  if (xRequestedWith !== 'XMLHttpRequest') {
    res.status(403).json({ error: 'Güvenlik doğrulaması başarısız (geçersiz istek başlığı).' });
    return;
  }

  const origin = req.get('origin');
  if (origin) {
    try {
      const originHost = new URL(origin).host;
      const expectedHost = req.get('x-forwarded-host')?.split(',')[0].trim() || req.get('host');
      if (expectedHost && originHost !== expectedHost) {
        res.status(403).json({ error: 'Güvenlik doğrulaması başarısız (köken uyuşmazlığı).' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'Güvenlik doğrulaması başarısız.' });
      return;
    }
  }

  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const session = getAuthenticatedAdmin(req);
  if (!session) {
    res.status(401).json({ error: 'Bu işlem için admin oturumu gereklidir.' });
    return;
  }
  (req as Request & { adminUser?: string }).adminUser = session.username;
  next();
}
