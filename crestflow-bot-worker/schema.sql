CREATE TABLE IF NOT EXISTS kb_chunks (
  id TEXT PRIMARY KEY,
  doc_type TEXT NOT NULL,
  feature TEXT NOT NULL,
  page TEXT NOT NULL,
  priority TEXT NOT NULL,
  priority_rank INTEGER NOT NULL,
  hinglish_keywords TEXT NOT NULL DEFAULT '',
  text TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_kb_chunks_page_doctype ON kb_chunks(page, doc_type);
CREATE INDEX IF NOT EXISTS idx_kb_chunks_priority_rank ON kb_chunks(priority_rank);
