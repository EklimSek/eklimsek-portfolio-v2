# Projects

## Portfolio RAG Chatbot

Eklim built this portfolio website with an AI assistant that answers questions about Eklim's background using Retrieval-Augmented Generation (RAG).

- Stack: Next.js, TypeScript, Vercel AI SDK, Google Gemini (LLM and embeddings), Supabase Postgres with pgvector, Upstash Redis for rate limiting.
- How it works: Markdown content is split into chunks, embedded into vectors and stored in pgvector. Each question is embedded, the most similar chunks are retrieved, and the LLM answers only from those chunks, citing its sources.
- Production safeguards: per-visitor and global rate limits, input validation, output token caps, an automatic fallback LLM provider, and a strict grounded prompt to reduce hallucinations.
- Bilingual: the site and chatbot support both English and Khmer. Visitors can ask in Khmer and get answers in Khmer, generated from the English content.
- Designed to be provider-agnostic, so a self-hosted local model (via Ollama) can be swapped in later.
- Code: github.com/EklimSek/eklimsek-portfolio-v2
