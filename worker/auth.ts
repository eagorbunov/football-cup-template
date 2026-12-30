import type { Context, MiddlewareHandler } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import type { Env } from './env';

const SESSION_TTL_SECONDS = 60 * 60 * 12;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 10;
const RATE_LIMIT_COOLDOWN_MS = 5 * 60 * 1000;
const MIN_FAIL_DELAY_MS = 300;

function isSecureRequest(c: Context<{ Bindings: Env }>): boolean {
  const url = new URL(c.req.url);
  return url.protocol === 'https:' || c.env.ENVIRONMENT === 'production';
}

export function getSessionCookieName(c: Context<{ Bindings: Env }>): string {
  return isSecureRequest(c) ? '__Host-coach_session' : 'coach_session';
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function verifyCoachPassword(
  candidatePassword: string,
  storedHash: string
): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') return false;

  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 10_000 || iterations > 100_000) return false;

  let salt: Uint8Array;
  let expected: Uint8Array;
  try {
    salt = base64ToBytes(parts[2]);
    expected = base64ToBytes(parts[3]);
  } catch {
    return false;
  }

  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(candidatePassword),
    'PBKDF2',
    false,
    ['deriveBits']
  );

  const derivedBits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    keyMaterial,
    expected.length * 8
  );

  return constantTimeEqual(new Uint8Array(derivedBits), expected);
}

export async function getPasswordFingerprint(env: Env): Promise<string> {
  const secret = env.SESSION_SECRET ?? '';
  const pwdHash = env.COACH_PASSWORD_HASH ?? '';
  return (await hmacSha256Hex(secret, `pwd:${pwdHash}`)).slice(0, 32);
}

export function getClientIp(c: Context<{ Bindings: Env }>): string {
  return (
    c.req.header('CF-Connecting-IP') ??
    c.req.header('X-Forwarded-For')?.split(',')[0]?.trim() ??
    'local-dev'
  );
}

export async function checkRateLimit(
  c: Context<{ Bindings: Env }>
): Promise<{ allowed: true; ipHash: string } | { allowed: false; retryAfterSeconds: number }> {
  const secret = c.env.SESSION_SECRET ?? 'fallback-secret';
  const ipHash = await hmacSha256Hex(secret, `ip:${getClientIp(c)}`);
  const now = Date.now();

  const row = await c.env.DB.prepare(
    'SELECT failed_attempts, window_started_at, blocked_until FROM auth_rate_limits WHERE ip_hash = ?'
  )
    .bind(ipHash)
    .first<{ failed_attempts: number; window_started_at: string; blocked_until: string | null }>();

  if (row?.blocked_until) {
    const blockedUntilMs = Date.parse(row.blocked_until);
    if (blockedUntilMs > now) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((blockedUntilMs - now) / 1000)),
      };
    }
  }

  return { allowed: true, ipHash };
}

export async function recordFailedLogin(db: D1Database, ipHash: string): Promise<void> {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const row = await db
    .prepare('SELECT failed_attempts, window_started_at FROM auth_rate_limits WHERE ip_hash = ?')
    .bind(ipHash)
    .first<{ failed_attempts: number; window_started_at: string }>();

  let nextAttempts = 1;
  let windowStart = nowIso;

  if (row && nowMs - Date.parse(row.window_started_at) < RATE_LIMIT_WINDOW_MS) {
    nextAttempts = row.failed_attempts + 1;
    windowStart = row.window_started_at;
  }

  const blockedUntil =
    nextAttempts >= RATE_LIMIT_MAX_ATTEMPTS
      ? new Date(nowMs + RATE_LIMIT_COOLDOWN_MS).toISOString()
      : null;

  await db
    .prepare(
      `INSERT INTO auth_rate_limits (ip_hash, failed_attempts, window_started_at, blocked_until)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(ip_hash) DO UPDATE SET
         failed_attempts = excluded.failed_attempts,
         window_started_at = excluded.window_started_at,
         blocked_until = excluded.blocked_until`
    )
    .bind(ipHash, nextAttempts, windowStart, blockedUntil)
    .run();

  await new Promise((resolve) => setTimeout(resolve, MIN_FAIL_DELAY_MS));
}

export async function clearFailedLogins(db: D1Database, ipHash: string): Promise<void> {
  await db.prepare('DELETE FROM auth_rate_limits WHERE ip_hash = ?').bind(ipHash).run();
}

export async function createCoachSession(c: Context<{ Bindings: Env }>): Promise<void> {
  const secret = c.env.SESSION_SECRET!;
  const randomBytes = new Uint8Array(32);
  crypto.getRandomValues(randomBytes);
  const rawToken = bytesToBase64Url(randomBytes);
  const tokenHash = await hmacSha256Hex(secret, `sess:${rawToken}`);
  const pwdFingerprint = await getPasswordFingerprint(c.env);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_SECONDS * 1000);

  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now.toISOString()),
    c.env.DB.prepare(
      'INSERT INTO sessions (token_hash, password_fingerprint, created_at, expires_at) VALUES (?, ?, ?, ?)'
    ).bind(tokenHash, pwdFingerprint, now.toISOString(), expiresAt.toISOString()),
  ]);

  setCookie(c, getSessionCookieName(c), rawToken, {
    httpOnly: true,
    secure: isSecureRequest(c),
    sameSite: 'Lax',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function destroyCoachSession(c: Context<{ Bindings: Env }>): Promise<void> {
  const cookieName = getSessionCookieName(c);
  const rawToken = getCookie(c, cookieName);
  if (rawToken && c.env.SESSION_SECRET) {
    const tokenHash = await hmacSha256Hex(c.env.SESSION_SECRET, `sess:${rawToken}`);
    await c.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
  }
  deleteCookie(c, cookieName, {
    path: '/',
    secure: isSecureRequest(c),
    httpOnly: true,
    sameSite: 'Lax',
  });
}

export async function isAuthenticatedCoach(c: Context<{ Bindings: Env }>): Promise<boolean> {
  if (!c.env.SESSION_SECRET || !c.env.COACH_PASSWORD_HASH) return false;
  const cookieName = getSessionCookieName(c);
  const rawToken = getCookie(c, cookieName);
  if (!rawToken) return false;

  const tokenHash = await hmacSha256Hex(c.env.SESSION_SECRET, `sess:${rawToken}`);
  const pwdFingerprint = await getPasswordFingerprint(c.env);
  const nowIso = new Date().toISOString();

  const row = await c.env.DB.prepare(
    'SELECT password_fingerprint, expires_at FROM sessions WHERE token_hash = ?'
  )
    .bind(tokenHash)
    .first<{ password_fingerprint: string; expires_at: string }>();

  if (!row) return false;
  if (row.expires_at <= nowIso || row.password_fingerprint !== pwdFingerprint) {
    await c.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
    return false;
  }

  return true;
}

export const requireCsrfHeader: MiddlewareHandler<{ Bindings: Env }> = async (c, next) => {
  const method = c.req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return next();

  if (c.req.header('X-Requested-With') !== 'fetch') {
    return c.json({ error: 'Invalid request (CSRF protection).' }, 403);
  }

  const origin = c.req.header('Origin');
  if (origin && origin !== new URL(c.req.url).origin) {
    return c.json({ error: 'Origin not allowed.' }, 403);
  }

  return next();
};

export const requireCoachAuth: MiddlewareHandler<{ Bindings: Env }> = async (c, next) => {
  const ok = await isAuthenticatedCoach(c);
  if (!ok) {
    return c.json({ error: 'Coach authentication required.' }, 401);
  }
  return next();
};
