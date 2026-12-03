// Pure helpers for the /admin session token — no Next.js request APIs, so both
// Proxy (src/proxy.ts) and server code can use them.
//
// Token format: "<issuedAtMs>.<expiresAtMs>.<hmac-sha256(issuedAtMs.expiresAtMs)>". It holds no
// user data — just proof that whoever holds it logged in with ADMIN_PASSWORD before it expired.
// `issuedAt` lets logout revoke every session issued before it (see admin-session.ts).
// Changing ADMIN_SESSION_SECRET also logs out every session.

import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { config } from '../config';

export const ADMIN_COOKIE = 'admin_session';

let warned = false;

/**
 * Admin is enabled only when both env vars are set and strong enough:
 * the secret must be ≥ 32 chars and the password ≥ config.admin.minPasswordLength.
 */
function secrets(): { password: string; secret: string } | null {
  const password = process.env.ADMIN_PASSWORD;
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!password || !secret) return null;
  const weak =
    secret.length < 32
      ? 'ADMIN_SESSION_SECRET is shorter than 32 characters'
      : password.length < config.admin.minPasswordLength
        ? `ADMIN_PASSWORD is shorter than ${config.admin.minPasswordLength} characters`
        : null;
  if (weak) {
    if (!warned) console.error(`[admin] /admin is disabled: ${weak}. See .env.example.`);
    warned = true;
    return null;
  }
  return { password, secret };
}

const sign = (value: string, secret: string) =>
  createHmac('sha256', secret).update(value).digest('base64url');

/** Constant-time string compare (hash first so lengths always match). */
function safeEqual(a: string, b: string): boolean {
  return timingSafeEqual(
    createHash('sha256').update(a).digest(),
    createHash('sha256').update(b).digest(),
  );
}

export const isAdminEnabled = () => secrets() !== null;

export function checkPassword(candidate: string): boolean {
  const s = secrets();
  return s !== null && safeEqual(candidate, s.password);
}

/** A fresh token issued now that expires at `expiresAt`. */
export function issueToken(expiresAt: number, issuedAt = Date.now()): string {
  const s = secrets();
  if (!s) throw new Error('Admin is not configured.');
  const payload = `${issuedAt}.${expiresAt}`;
  return `${payload}.${sign(payload, s.secret)}`;
}

/** The token's issue time if it was signed by us and hasn't expired, otherwise null. */
export function readToken(token: string | undefined): { issuedAt: number } | null {
  const s = secrets();
  if (!s || !token) return null;
  const [issuedAt, expiresAt, signature, extra] = token.split('.');
  if (!issuedAt || !expiresAt || !signature || extra !== undefined) return null;
  if (!safeEqual(signature, sign(`${issuedAt}.${expiresAt}`, s.secret))) return null;
  if (!(Number(expiresAt) > Date.now())) return null;
  return { issuedAt: Number(issuedAt) };
}

/** True if `token` was issued by us and hasn't expired. (Revocation is checked in admin-session.ts.) */
export const verifyToken = (token: string | undefined) => readToken(token) !== null;
