import { Ratelimit } from '@upstash/ratelimit';
import { config } from './config';
import { getRedis } from './redis';

export interface LimitResult {
  ok: boolean;
  retryAfterSeconds: number;
}

/** Each policy has its own counters, so admin login attempts never use up the chat's budget. */
export type LimitPolicy = 'chat' | 'login';

interface Rule {
  tokens: number;
  windowMs: number;
  /** 'ip' = one counter per visitor IP, 'global' = one counter for the whole site. */
  scope: 'ip' | 'global';
}

const MIN = 60_000;
const DAY = 86_400_000;

const POLICIES: Record<LimitPolicy, Rule[]> = {
  chat: [
    { tokens: config.rateLimit.perMinute, windowMs: MIN, scope: 'ip' },
    { tokens: config.rateLimit.perDay, windowMs: DAY, scope: 'ip' },
    { tokens: config.rateLimit.globalPerDay, windowMs: DAY, scope: 'global' },
  ],
  login: [
    { tokens: config.rateLimit.loginPerMinute, windowMs: MIN, scope: 'ip' },
    { tokens: config.rateLimit.loginPerDay, windowMs: DAY, scope: 'ip' },
  ],
};

interface Limiter {
  limit(policy: LimitPolicy, ip: string): Promise<LimitResult>;
}

const keyFor = (policy: LimitPolicy, rule: Rule, i: number, ip: string) =>
  `${policy}:${i}:${rule.scope === 'ip' ? ip : 'all'}`;

// --- Production: Upstash Redis (shared across all serverless instances) ----
function upstashLimiter(): Limiter {
  const redis = getRedis()!;
  const limiters = new Map<string, Ratelimit>();
  const limiterFor = (policy: LimitPolicy, rule: Rule, i: number) => {
    const name = `rl:${policy}:${i}`;
    let l = limiters.get(name);
    if (!l) {
      l = new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(rule.tokens, `${rule.windowMs} ms`),
        prefix: name,
      });
      limiters.set(name, l);
    }
    return l;
  };

  return {
    async limit(policy, ip) {
      for (const [i, rule] of POLICIES[policy].entries()) {
        const r = await limiterFor(policy, rule, i).limit(rule.scope === 'ip' ? ip : 'all');
        if (!r.success) {
          return { ok: false, retryAfterSeconds: Math.ceil((r.reset - Date.now()) / 1000) };
        }
      }
      return { ok: true, retryAfterSeconds: 0 };
    },
  };
}

// --- Local dev fallback: in-memory fixed windows (resets on server restart) --
function memoryLimiter(): Limiter {
  const hits = new Map<string, { count: number; resetAt: number }>();
  const check = (key: string, max: number, windowMs: number) => {
    const now = Date.now();
    const entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return 0;
    }
    if (entry.count >= max) return Math.ceil((entry.resetAt - now) / 1000);
    entry.count++;
    return 0;
  };
  return {
    async limit(policy, ip) {
      for (const [i, rule] of POLICIES[policy].entries()) {
        const wait = check(keyFor(policy, rule, i, ip), rule.tokens, rule.windowMs);
        if (wait > 0) return { ok: false, retryAfterSeconds: wait };
      }
      return { ok: true, retryAfterSeconds: 0 };
    },
  };
}

let limiter: Limiter | null = null;

/**
 * Upstash when configured. Otherwise the in-memory limiter — but NOT in production:
 * serverless instances don't share memory, so in-memory limits there barely limit anything.
 * Failing loudly beats running with a rate limit that silently doesn't work.
 * (Set RATE_LIMIT_ALLOW_MEMORY=true to allow it anyway, e.g. for `next start` on your own PC.)
 */
export function getRateLimiter(): Limiter {
  if (limiter) return limiter;
  if (getRedis()) return (limiter = upstashLimiter());
  if (process.env.NODE_ENV === 'production' && process.env.RATE_LIMIT_ALLOW_MEMORY !== 'true') {
    throw new Error(
      'Rate limiting is not configured: set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN ' +
        '(or RATE_LIMIT_ALLOW_MEMORY=true for local testing only). See .env.example.',
    );
  }
  return (limiter = memoryLimiter());
}

/**
 * Visitor IP from proxy headers (works with a Request's headers or next/headers).
 *
 * Uses the LAST x-forwarded-for entry: each proxy appends the address it saw, so the last one
 * was added by the proxy in front of this app and can't be chosen by the visitor. The first
 * entry can be anything the visitor typed. (On Vercel the header holds a single, verified IP.)
 */
export function ipFromHeaders(headers: Pick<Headers, 'get'>): string {
  const forwarded = headers.get('x-forwarded-for')?.split(',').at(-1)?.trim();
  return forwarded || headers.get('x-real-ip')?.trim() || 'unknown';
}

export function clientIp(req: Request): string {
  return ipFromHeaders(req.headers);
}
