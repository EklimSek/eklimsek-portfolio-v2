import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { config } from './config';
import { getRateLimiter, ipFromHeaders } from './rate-limit';

const headers = (h: Record<string, string>) => new Headers(h);

describe('ipFromHeaders', () => {
  it('uses the LAST x-forwarded-for entry (the one our proxy added)', () => {
    // The visitor typed "6.6.6.6"; the proxy appended the address it really saw.
    assert.equal(ipFromHeaders(headers({ 'x-forwarded-for': '6.6.6.6, 203.0.113.9' })), '203.0.113.9');
  });

  it('handles a single entry (Vercel)', () => {
    assert.equal(ipFromHeaders(headers({ 'x-forwarded-for': '203.0.113.9' })), '203.0.113.9');
  });

  it('falls back to x-real-ip, then "unknown"', () => {
    assert.equal(ipFromHeaders(headers({ 'x-real-ip': '198.51.100.1' })), '198.51.100.1');
    assert.equal(ipFromHeaders(headers({})), 'unknown');
  });
});

describe('getRateLimiter', () => {
  // Runs before any limiter is created (the limiter is cached once made).
  it('refuses to use the in-memory limiter in production', () => {
    const env = process.env as Record<string, string | undefined>;
    const saved = env.NODE_ENV;
    env.NODE_ENV = 'production';
    try {
      assert.throws(() => getRateLimiter(), /Rate limiting is not configured/);
    } finally {
      env.NODE_ENV = saved;
    }
  });

  it('login attempts have their own budget and do not use up the chat budget', async () => {
    const limiter = getRateLimiter(); // dev → in-memory
    const ip = '192.0.2.50';
    for (let i = 0; i < config.rateLimit.loginPerMinute; i++) {
      assert.equal((await limiter.limit('login', ip)).ok, true);
    }
    assert.equal((await limiter.limit('login', ip)).ok, false, 'login is now limited');
    assert.equal((await limiter.limit('chat', ip)).ok, true, 'chat still works');
  });

  it('limits chat per IP per minute', async () => {
    const limiter = getRateLimiter();
    const ip = '192.0.2.60';
    for (let i = 0; i < config.rateLimit.perMinute; i++) {
      assert.equal((await limiter.limit('chat', ip)).ok, true);
    }
    const blocked = await limiter.limit('chat', ip);
    assert.equal(blocked.ok, false);
    assert.ok(blocked.retryAfterSeconds > 0);
  });
});
