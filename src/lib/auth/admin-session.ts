// Owner-only login for /admin: reads and writes the session cookie.
// Server-side only (next/headers). Token signing lives in ./admin-token.

import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { cache } from 'react';
import { config } from '../config';
import { getRedis } from '../redis';
import { ADMIN_COOKIE, issueToken, readToken } from './admin-token';

export { checkPassword, isAdminEnabled } from './admin-token';

/**
 * Logging out stores "sessions issued before this moment are invalid" in Redis, so a copied or
 * stolen cookie stops working everywhere — not just in the browser that clicked "Log out".
 * Without Redis (local dev) logout only deletes this browser's cookie.
 */
const REVOKED_BEFORE_KEY = 'admin:revoked-before';

async function revokedBefore(): Promise<number> {
  const redis = getRedis();
  if (!redis) return 0;
  return Number(await redis.get<number>(REVOKED_BEFORE_KEY)) || 0;
}

/** Set the session cookie. Call only from a Server Action / Route Handler. */
export async function createAdminSession(): Promise<void> {
  const expiresAt = Date.now() + config.admin.sessionDays * 86_400_000;
  (await cookies()).set(ADMIN_COOKIE, issueToken(expiresAt), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    expires: new Date(expiresAt),
  });
}

/** Log out this browser and revoke every other session issued until now. */
export async function deleteAdminSession(): Promise<void> {
  const redis = getRedis();
  if (redis) {
    // Keep the marker as long as the longest possible session, then let it expire.
    await redis.set(REVOKED_BEFORE_KEY, Date.now(), { ex: config.admin.sessionDays * 86_400 });
  }
  (await cookies()).delete(ADMIN_COOKIE);
}

/** True if the request carries a valid, unexpired, unrevoked admin cookie. Memoized per request. */
export const isAdmin = cache(async (): Promise<boolean> => {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  await connection(); // the expiry check reads the clock, which must happen at request time
  const session = readToken(token);
  if (!session) return false;
  return session.issuedAt > (await revokedBefore());
});

/** Guard for every admin page and data function: non-admins get a 404. */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) notFound();
}
