import { config } from '../config';
import { getSupabase } from '../supabase';
import { embedQuery } from './embed';

export interface RetrievedChunk {
  id: number;
  source: string;
  section: string;
  content: string;
  similarity: number;
}

/** Embed the question and return the most similar chunks from Supabase. */
export async function retrieve(query: string): Promise<RetrievedChunk[]> {
  const embedding = await embedQuery(query);
  const { data, error } = await getSupabase().rpc('match_chunks', {
    query_embedding: embedding,
    match_count: config.retrieval.topK,
    min_similarity: config.retrieval.minSimilarity,
  });
  if (error) throw new Error(`Vector search failed: ${error.message}`);
  return (data ?? []) as RetrievedChunk[];
}
