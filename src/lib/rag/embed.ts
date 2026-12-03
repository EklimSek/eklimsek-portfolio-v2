import { embed, embedMany } from 'ai';
import { config } from '../config';
import { getEmbeddingModel } from '../ai/models';

// Gemini embeddings are tuned differently for "stored documents" vs "search queries".
const googleOptions = (taskType: 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY') => ({
  google: { outputDimensionality: config.embedding.dimensions, taskType },
});

export async function embedQuery(text: string): Promise<number[]> {
  const { embedding } = await embed({
    model: getEmbeddingModel(),
    value: text,
    providerOptions: googleOptions('RETRIEVAL_QUERY'),
    maxRetries: 1,
  });
  return embedding;
}

export async function embedDocuments(texts: string[]): Promise<number[][]> {
  const { embeddings } = await embedMany({
    model: getEmbeddingModel(),
    values: texts,
    providerOptions: googleOptions('RETRIEVAL_DOCUMENT'),
    maxParallelCalls: 2,
  });
  return embeddings;
}
