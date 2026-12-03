import { createGoogle } from '@ai-sdk/google';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import { wrapLanguageModel, type LanguageModelMiddleware } from 'ai';
import { config, requireEnv } from '../config';

// The current (v4) language-model interface, as returned by provider factories.
type ChatModel = ReturnType<ReturnType<typeof createGoogle>>;

const google = () =>
  createGoogle({ apiKey: requireEnv('GOOGLE_GENERATIVE_AI_API_KEY') });

function geminiChat(): ChatModel {
  return google()(process.env.GEMINI_CHAT_MODEL || 'gemini-3.5-flash-lite');
}

function groqChat(): ChatModel | null {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;
  const groq = createOpenAICompatible({
    name: 'groq',
    apiKey,
    baseURL: 'https://api.groq.com/openai/v1',
  });
  return groq(process.env.GROQ_CHAT_MODEL || 'qwen/qwen3.8-27b');
}

/** Local self-hosted model via Ollama's OpenAI-compatible API (future use). */
function ollamaChat(): ChatModel {
  const ollama = createOpenAICompatible({
    name: 'ollama',
    baseURL: process.env.OLLAMA_BASE_URL || 'http://localhost:11434/v1',
  });
  return ollama(process.env.OLLAMA_CHAT_MODEL || 'qwen3:4b');
}

/**
 * Middleware: if the primary model fails to START a response
 * (rate limit, outage, bad model id…), retry the same request on the fallback.
 */
function fallbackMiddleware(
  fallback: ChatModel,
  onFallback?: (model: { provider: string; modelId: string }) => void,
): LanguageModelMiddleware {
  return {
    specificationVersion: 'v4',
    wrapStream: async ({ doStream, params }) => {
      try {
        return await doStream();
      } catch (error) {
        console.warn(
          `[llm] primary model failed, using fallback ${fallback.provider}/${fallback.modelId}:`,
          error instanceof Error ? error.message : error,
        );
        onFallback?.({ provider: fallback.provider, modelId: fallback.modelId });
        return fallback.doStream(params);
      }
    },
  };
}

/**
 * The chat model used by /api/chat, chosen by CHAT_PROVIDER, with fallback.
 * `onFallback` is called if this request had to switch to the fallback model.
 */
export function getChatModel(
  onFallback?: (model: { provider: string; modelId: string }) => void,
): ChatModel {
  const provider = process.env.CHAT_PROVIDER || 'gemini';
  const primary =
    provider === 'groq'
      ? groqChat()
      : provider === 'ollama'
        ? ollamaChat()
        : geminiChat();
  if (!primary) throw new Error(`CHAT_PROVIDER=${provider} is not configured.`);

  // Fallback: Groq if primary isn't Groq, otherwise Gemini.
  const fallback = provider === 'groq' ? geminiChat() : groqChat();
  if (!fallback) return primary;
  return wrapLanguageModel({
    model: primary,
    middleware: fallbackMiddleware(fallback, onFallback),
  });
}

/**
 * Embedding model. NO fallback on purpose: documents and questions must be
 * embedded by the same model, or similarity scores become meaningless.
 */
export function getEmbeddingModel() {
  return google().embedding(config.embedding.model);
}
