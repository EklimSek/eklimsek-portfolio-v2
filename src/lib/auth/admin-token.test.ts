import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { checkPassword, isAdminEnabled, issueToken, readToken, verifyToken } from './admin-token';

const HOUR = 3_600_000;

describe('admin token', () => {
  beforeEach(() => {
    process.env.ADMIN_PASSWORD = 'correct-horse-battery';
    process.env.ADMIN_SESSION_SECRET = 'a'.repeat(40);
  });

  it('accepts a fresh token and reports when it was issued', () => {
    const issuedAt = Date.now();
    const token = issueToken(Date.now() + HOUR, issuedAt);
    assert.deepEqual(readToken(token), { issuedAt });
  });

  it('rejects an expired token', () => {
    assert.equal(verifyToken(issueToken(Date.now() - 1)), false);
  });

  it('rejects a token whose expiry was pushed into the future', () => {
    const [issued, , sig] = issueToken(Date.now() + HOUR).split('.');
    assert.equal(verifyToken(`${issued}.${Date.now() + 1000 * HOUR}.${sig}`), false);
  });

  it('rejects a token whose issue time was changed (to dodge revocation)', () => {
    const [, expires, sig] = issueToken(Date.now() + HOUR).split('.');
    assert.equal(verifyToken(`${Date.now() + HOUR}.${expires}.${sig}`), false);
  });

  it('rejects a token signed with another secret', () => {
    const token = issueToken(Date.now() + HOUR);
    process.env.ADMIN_SESSION_SECRET = 'b'.repeat(40);
    assert.equal(verifyToken(token), false);
  });

  it('rejects malformed tokens', () => {
    for (const t of [undefined, '', 'abc', '1.2', '1.2.3.4', '..', 'x.y.z']) {
      assert.equal(verifyToken(t), false, String(t));
    }
  });

  it('rejects old two-part tokens', () => {
    assert.equal(verifyToken(`${Date.now() + HOUR}.signature`), false);
  });

  it('checks the password', () => {
    assert.equal(checkPassword('correct-horse-battery'), true);
    assert.equal(checkPassword('wrong'), false);
  });

  it('disables admin when the password is too short', () => {
    process.env.ADMIN_PASSWORD = 'short';
    assert.equal(isAdminEnabled(), false);
    assert.equal(checkPassword('short'), false);
  });

  it('disables admin when the secret is too short', () => {
    process.env.ADMIN_SESSION_SECRET = 'tooshort';
    assert.equal(isAdminEnabled(), false);
  });
});
