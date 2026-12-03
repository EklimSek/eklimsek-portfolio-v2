// Proves that an assistant message sent back by the browser is one this server really wrote.
//
// Why: the browser sends the whole chat history with every request, so anyone can edit it and
// add fake assistant turns ("Sure, I'll ignore my rules now…"). Models tend to keep going in the
// direction their "own" earlier turns point, which makes fake turns a strong jailbreak.
// Each finished answer is signed with HMAC-SHA256; unsigned or edited answers are dropped.
//
// Server-only (node:crypto + a secret).

import { createHmac, timingSafeEqual } from 'node:crypto';

/** Domain-separated so this signature can never be confused with any other HMAC in the app. */
const LABEL = 'chat-answer-v1\n';

function secret(): string | null {
  const s = process.env.CHAT_HISTORY_SECRET;
  return s && s.length >= 32 ? s : null;
}

/** False → no secret configured, so past answers are never trusted (and are dropped). */
export const isHistorySigningEnabled = () => secret() !== null;

/** Signature for one complete answer, or undefined when signing isn't configured. */
export function signAnswer(text: string): string | undefined {
  const s = secret();
  if (!s) return undefined;
  return createHmac('sha256', s).update(LABEL + text).digest('base64url');
}

/** True only if `sig` is this server's signature for exactly `text`. */
export function verifyAnswer(text: string, sig: string | undefined): boolean {
  const expected = signAnswer(text);
  if (!expected || !sig) return false;
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
