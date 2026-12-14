/**
 * Cloudflare D1 + Vectorize batch seeding and Layer 2 RAG retrieval helpers for crestflow-bot-worker.
 */

import {
  EMBEDDING_MODEL,
  resolveCrestFlowTabLabel,
  type KbChunk,
} from '../../src/shared/crestflowGuideRag';
import type { BotWorkerEnv } from './types';

/**
 * Generates 1024-dim embeddings via Cloudflare Workers AI @cf/baai/bge-m3.
 */
export async function embedTexts(env: BotWorkerEnv, texts: string[]): Promise<number[][]> {
  const res = (await env.AI.run(EMBEDDING_MODEL, { text: texts })) as {
    data?: number[][];
  };
  if (!Array.isArray(res?.data) || res.data.length !== texts.length) {
    throw new Error('Failed to generate @cf/baai/bge-m3 embeddings.');
  }
  return res.data;
}

/**
 * Upserts a validated batch of <=25 knowledge chunks into Vectorize and Cloudflare D1.
 */
export async function seedKnowledgeBatch(env: BotWorkerEnv, chunks: KbChunk[]): Promise<number> {
  const textsToEmbed = chunks.map((c) => `${c.text} Keywords: ${c.hinglish_keywords || ''}`.trim());
  const vectors = await embedTexts(env, textsToEmbed);

  await env.VECTORIZE.upsert(
    chunks.map((chunk, idx) => ({
      id: String(chunk.id),
      values: vectors[idx],
      metadata: {
        page: String(chunk.page || 'Dashboard'),
        priority_rank: Number(chunk.priority_rank || 3),
      },
    }))
  );

  const stmt = env.DB.prepare(
    `INSERT OR REPLACE INTO kb_chunks
     (id, doc_type, feature, page, priority, priority_rank, hinglish_keywords, text)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const batch = chunks.map((chunk) =>
    stmt.bind(
      String(chunk.id),
      String(chunk.doc_type || 'how_to_guide'),
      String(chunk.feature || 'general'),
      String(chunk.page || 'Dashboard'),
      String(chunk.priority || 'support'),
      Number(chunk.priority_rank || 3),
      String(chunk.hinglish_keywords || ''),
      String(chunk.text || '')
    )
  );
  await env.DB.batch(batch);
  return chunks.length;
}

/**
 * Queries Vectorize topK matches + D1 chunk rows + activeTab ui_dictionary row, returning top cosine score.
 */
export async function retrieveFromVectorizeAndD1(
  env: BotWorkerEnv,
  latestQuery: string,
  activeTab: string
): Promise<{ chunks: KbChunk[]; uiDictionary: KbChunk | null; topScore: number }> {
  const canonicalTab = resolveCrestFlowTabLabel(activeTab);
  const queryToEmbed = latestQuery.trim().length < 15 ? `${canonicalTab}: ${latestQuery}` : latestQuery;
  const [queryVector] = await embedTexts(env, [queryToEmbed]);
  const vectorRes = await env.VECTORIZE.query(queryVector, {
    topK: 5,
    returnMetadata: 'all',
  });

  const matches = vectorRes.matches || [];
  const topScore = matches.reduce((max, m) => Math.max(max, Number(m.score) || 0), 0);
  const ids = matches.map((m) => m.id).filter(Boolean);
  let matchedChunks: KbChunk[] = [];

  if (ids.length > 0) {
    const placeholders = ids.map(() => '?').join(', ');
    const queryRes = await env.DB.prepare(
      `SELECT id, doc_type, feature, page, priority, priority_rank, hinglish_keywords, text
       FROM kb_chunks WHERE id IN (${placeholders}) ORDER BY priority_rank ASC`
    )
      .bind(...ids)
      .all<KbChunk>();
    matchedChunks = queryRes.results || [];
  }

  const uiDictionary = await env.DB.prepare(
    `SELECT id, doc_type, feature, page, priority, priority_rank, hinglish_keywords, text
     FROM kb_chunks WHERE doc_type = 'ui_dictionary' AND page = ? LIMIT 1`
  )
    .bind(canonicalTab)
    .first<KbChunk>();

  matchedChunks.sort((a, b) => Number(a.priority_rank) - Number(b.priority_rank));
  return { chunks: matchedChunks, uiDictionary, topScore };
}
