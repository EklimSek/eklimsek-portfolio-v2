---
order: 3
year: null
name:
  en: "Course-material QA assistant (RAG)"
  km: "ជំនួយការសំណួរ-ចម្លើយលើឯកសារមុខវិជ្ជា (RAG)"
summary:
  en: "A team NLP project where students ask questions about course documents. It uses hybrid BGE + BM25 search with a reranker, and a small Qwen model fine-tuned with QLoRA writes the answer."
  km: "គម្រោង NLP ជាក្រុម ដែលនិស្សិតអាចសួរសំណួរអំពីឯកសារមុខវិជ្ជា។ វាប្រើការស្វែងរកចម្រុះ BGE + BM25 ជាមួយ reranker ហើយម៉ូដែល Qwen តូចមួយដែលបាន fine-tune ដោយ QLoRA ជាអ្នកសរសេរចម្លើយ។"
stack: [Python, PyTorch, Qwen2.5-1.5B, QLoRA, BGE, BM25, Jupyter]
code: https://github.com/EklimSek/course_material_rag
demo: null
---
# Projects

## Course-Material QA Assistant (RAG)

A retrieval-augmented question-answering assistant for course documents, built as the final project for ITM 454 (Natural Language Processing) at AUPP by a team of four: Eklim Sek, Phlyna Keo, Vireakyuth Ren and Chanvistar Chheoun. A student asks a question about a course document, such as "What's the late policy?", and the system retrieves the relevant chunks and a small local LLM writes the answer.

- Stage 1: dense retrieval with BGE-small, taking the top 5 chunks.
- Stage 2: hybrid search that merges BGE and BM25 results with reciprocal rank fusion, then reranks them with bge-reranker-base.
- Stage 3: QLoRA fine-tuning of Qwen2.5-1.5B on SyllabusQA training prompts (4-bit, LoRA rank 16, 2 epochs), the only trained part of the system.
- Evaluation: on the SyllabusQA test set (1,103 questions), the full system reached ROUGE-L 0.410 and BERTScore 0.681. On 250 of the team's own questions over 22 AUPP documents, it reached ROUGE-L 0.593 against a 0.462 baseline.
- Demo: Jupyter notebooks that answer questions about an uploaded PDF or document.
- Stack: {{stack}}.
- Code: {{code}}
