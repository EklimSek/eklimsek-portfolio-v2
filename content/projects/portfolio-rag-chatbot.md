---
# The file name (portfolio-rag-chatbot) is the project's id: the page anchor #project-portfolio-rag-chatbot.
order: 1
year: "2026"
name:
  en: "Portfolio RAG chatbot"
  km: "ជំនួយការ RAG សម្រាប់ផលប័ត្រ"
summary:
  en: "The assistant at the top of this page. It searches my resume with vector search and answers only from what it finds, with sources, in English or Khmer."
  km: "ជំនួយការនៅផ្នែកខាងលើនៃទំព័រនេះ។ វាស្វែងរកប្រវត្តិរូបរបស់ខ្ញុំដោយប្រើ vector search ហើយឆ្លើយតែពីអ្វីដែលវារកឃើញ ព្រមទាំងបង្ហាញប្រភព ជាភាសាអង់គ្លេស ឬខ្មែរ។"
stack: [Next.js, TypeScript, Gemini, pgvector, Upstash]
code: https://github.com/EklimSek/eklimsek-portfolio-v2
demo: null
---
# Projects

## Portfolio RAG Chatbot

Eklim built this portfolio website with an AI assistant that answers questions about Eklim's background using Retrieval-Augmented Generation (RAG).

- Stack: {{stack}}.
- Details: the Vercel AI SDK, Google Gemini for both the LLM and the embeddings, Supabase Postgres with pgvector for vector search, and Upstash Redis for rate limiting.
- How it works: Markdown content is split into chunks, embedded into vectors and stored in pgvector. Each question is embedded, the most similar chunks are retrieved, and the LLM answers only from those chunks, citing its sources.
- Production safeguards: per-visitor and global rate limits, input validation, output token caps, an automatic fallback LLM provider, and a strict grounded prompt to reduce hallucinations.
- Bilingual: the site and chatbot support both English and Khmer. Visitors can ask in Khmer and get answers in Khmer, generated from the English content.
- Designed to be provider-agnostic, so a self-hosted local model (via Ollama) can be swapped in later.
- Code: {{code}}
