import {
  createUIMessageStreamResponse,
  streamText,
  toUIMessageStream,
  type TextStreamPart,
  type ToolSet,
} from 'ai';
import { after } from 'next/server';
import { getChatModel } from '@/lib/ai/models';
import { chatBodySchema, conversationKey, toModelMessages } from '@/lib/chat-input';
import { config } from '@/lib/config';
import { signAnswer } from '@/lib/history-signature';
import { buildInstructions, isKhmer } from '@/lib/prompt';
import { clientIp, getRateLimiter } from '@/lib/rate-limit';
import { retrieve } from '@/lib/rag/retrieve';
import { parseCitations } from '@/lib/sources';
import {
  recordTrace,
  toTraceChunks,
  waitForOutcome,
  type GenerationOutcome,
} from '@/lib/traces/record';
import type { ChatMetadata } from '@/lib/chat-types';

export const maxDuration = 30; // seconds (Vercel function limit)

const json = (status: number, error: string, headers?: HeadersInit) =>
  Response.json({ error }, { status, headers });

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** The request body as text, or null if it's bigger than config.input.maxBodyBytes. */
async function readBody(req: Request): Promise<string | null> {
  const declared = Number(req.headers.get('content-length'));
  if (declared > config.input.maxBodyBytes) return null; // reject without reading it
  const text = await req.text(); // no/false content-length: still check what actually arrived
  return Buffer.byteLength(text) > config.input.maxBodyBytes ? null : text;
}

export async function POST(req: Request) {
  const ip = clientIp(req);

  // 1. Rate limit before doing any paid work.
  let limit;
  try {
    limit = await getRateLimiter().limit('chat', ip);
  } catch (error) {
    // Misconfigured limiter (e.g. no Upstash in production): refuse rather than run unprotected.
    console.error('[chat] rate limiter unavailable:', errorText(error));
    return json(503, 'The assistant is temporarily unavailable. Please try again later.');
  }
  if (!limit.ok) {
    return json(429, 'Too many messages. Please try again a bit later.', {
      'Retry-After': String(limit.retryAfterSeconds),
    });
  }

  // 2. Validate input: bounded body, bounded messages, only text, only signed past answers.
  const raw = await readBody(req);
  if (raw === null) return json(413, 'Request too large.');
  let body: unknown = null;
  try {
    body = JSON.parse(raw);
  } catch {}
  const parsed = chatBodySchema.safeParse(body);
  if (!parsed.success) {
    const tooLong = parsed.error.issues.find((i) => i.message.startsWith('Message too long'));
    return json(400, tooLong?.message ?? 'Invalid request.');
  }

  const messages = toModelMessages(parsed.data, config.chat.historyMessages);

  const last = messages.at(-1);
  if (!last || last.role !== 'user') return json(400, 'Last message must be from the user.');

  const question = typeof last.content === 'string' ? last.content : '';
  const lang = isKhmer(question) ? 'km' : 'en';
  const startedAt = Date.now();

  // 3. Retrieve. Include the previous user turn so follow-ups ("what stack did it use?") still match.
  const userTurns = messages.filter((m) => m.role === 'user').slice(-2);
  const query = userTurns.map((m) => m.content).join('\n');

  // Fields shared by this request's trace (saved for the /admin panel).
  const traceBase = {
    conversation_id: conversationKey(parsed.data.id, ip),
    question,
    retrieval_query: query,
    lang,
  } as const;

  let chunks;
  try {
    chunks = await retrieve(query);
  } catch (error) {
    console.error('[chat] retrieval error:', error);
    after(() =>
      recordTrace({
        ...traceBase,
        chunks: [],
        answer: null,
        model: null,
        used_fallback: false,
        finish_reason: null,
        latency_ms: Date.now() - startedAt,
        input_tokens: null,
        output_tokens: null,
        error: `retrieval: ${errorText(error)}`,
      }),
    );
    return json(503, 'The assistant is temporarily unavailable. Please try again later.');
  }

  // 4. Generate a grounded answer, streamed back to the browser.
  //    `settle` captures how generation ended, so the trace can be saved afterwards.
  let fallbackModel: string | null = null;
  let settle!: (outcome: GenerationOutcome) => void;
  const outcome = new Promise<GenerationOutcome>((resolve) => (settle = resolve));

  const result = streamText({
    model: getChatModel((m) => (fallbackModel = `${m.provider}/${m.modelId}`)),
    instructions: buildInstructions(chunks, lang === 'km' ? 'Khmer' : undefined),
    messages,
    maxOutputTokens: config.chat.maxOutputTokens,
    temperature: config.chat.temperature,
    timeout: config.chat.timeoutMs,
    maxRetries: 1,
    onEnd: (event) =>
      settle({
        ok: true,
        text: event.text,
        model: event.response.modelId,
        finishReason: event.finishReason,
        inputTokens: event.totalUsage.inputTokens ?? null,
        outputTokens: event.totalUsage.outputTokens ?? null,
      }),
    onError: ({ error }) => {
      console.error('[chat] generation error:', error);
      settle({ ok: false, error: errorText(error) });
    },
    onAbort: () => settle({ ok: false, error: 'aborted' }),
  });

  // 5. After the response is sent, save a trace of this answer. Never blocks or breaks the chat.
  after(async () => {
    const end = await waitForOutcome(outcome, config.chat.timeoutMs + 5_000);
    const citedIds = end.ok ? parseCitations(end.text).ids : [];
    await recordTrace({
      ...traceBase,
      chunks: toTraceChunks(chunks, citedIds),
      answer: end.ok ? parseCitations(end.text).clean : null,
      model: fallbackModel ?? (end.ok ? end.model : null),
      used_fallback: fallbackModel !== null,
      finish_reason: end.ok ? end.finishReason : null,
      latency_ms: Date.now() - startedAt,
      input_tokens: end.ok ? end.inputTokens : null,
      output_tokens: end.ok ? end.outputTokens : null,
      error: end.ok ? null : end.error,
    });
  });

  // Ids match the <doc id="…"> numbers in the prompt, so the UI can show only the ones the model cites.
  const candidates: ChatMetadata['candidates'] = chunks.map((c, i) => ({
    id: i + 1,
    section: c.section,
    source: c.source,
  }));

  // Collect the answer text as it streams, so it can be signed when it finishes.
  let answerText = '';
  const collect = new TransformStream<TextStreamPart<ToolSet>, TextStreamPart<ToolSet>>({
    transform(part, controller) {
      if (part.type === 'text-delta') answerText += part.text;
      controller.enqueue(part);
    },
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream.pipeThrough(collect),
      // On start: the retrieved candidates (the UI shows only the ones the answer cites).
      // On finish: a signature, so this answer is trusted when the browser sends it back as history.
      messageMetadata: ({ part }): ChatMetadata | undefined => {
        if (part.type === 'start') return { candidates };
        if (part.type === 'finish') {
          const sig = signAnswer(answerText);
          return sig ? { candidates, sig } : undefined;
        }
        return undefined;
      },
      onError: () => 'Sorry, something went wrong generating the answer. Please try again.',
    }),
  });
}
