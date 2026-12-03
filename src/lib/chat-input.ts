// Validates what the browser sends to /api/chat and turns it into model messages.
// Kept separate from the route so it can be unit-tested without a server.

import { createHash } from 'node:crypto';
import type { ModelMessage } from 'ai';
import { z } from 'zod';
import { config } from './config';
import { verifyAnswer } from './history-signature';

const { maxMessageChars, maxAssistantChars, maxMessages } = config.input;

const textPart = z.object({ type: z.literal('text'), text: z.string() });

// Other part types (e.g. 'step-start') are allowed but ignored, and their payload is stripped.
const otherPart = z.object({ type: z.string().max(40).refine((t) => t !== 'text') }).strip();

const textOf = (parts: { type: string; text?: string }[]) =>
  parts.map((p) => (p.type === 'text' ? (p.text ?? '') : '')).join('');

/** The message's total text (all text parts together) must fit `max`. */
const fits = (max: number) => (m: { parts: { type: string; text?: string }[] }) =>
  textOf(m.parts).length <= max;

const userMessage = z
  .object({
    role: z.literal('user'),
    parts: z.array(z.union([textPart, otherPart])).max(5),
  })
  .refine(fits(maxMessageChars), { message: `Message too long (max ${maxMessageChars} characters).` });

const assistantMessage = z
  .object({
    role: z.literal('assistant'),
    parts: z.array(z.union([textPart, otherPart])).max(20),
    // `sig` is added by the server when the answer finished (see history-signature.ts).
    metadata: z.object({ sig: z.string().max(100).optional() }).loose().optional(),
  })
  .refine(fits(maxAssistantChars));

export const chatBodySchema = z.object({
  // Random chat id that useChat sends with every request; groups turns in the admin panel.
  id: z.string().regex(/^[\w-]{1,100}$/).optional(),
  messages: z.array(z.union([userMessage, assistantMessage])).min(1).max(maxMessages),
});

export type ChatBody = z.infer<typeof chatBodySchema>;

/**
 * Model messages from a validated body. Assistant turns are kept only if their signature proves
 * this server wrote them; a forged or edited answer is dropped, not passed to the model.
 */
export function toModelMessages(body: ChatBody, historyMessages: number): ModelMessage[] {
  return body.messages
    .flatMap((m): ModelMessage[] => {
      const content = textOf(m.parts);
      if (!content.trim()) return [];
      if (m.role === 'user') return [{ role: 'user', content }];
      return verifyAnswer(content, m.metadata?.sig) ? [{ role: 'assistant', content }] : [];
    })
    .slice(-historyMessages);
}

/**
 * Conversation id stored in traces: a hash of the browser's chat id + the visitor's IP.
 * Someone who learns another visitor's chat id still can't add turns to that conversation
 * in /admin unless they also share the IP. The raw id and IP are never stored.
 */
export function conversationKey(chatId: string | undefined, ip: string): string {
  if (!chatId) return crypto.randomUUID();
  return createHash('sha256').update(`${ip}\n${chatId}`).digest('hex').slice(0, 32);
}
