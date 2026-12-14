/**
 * Local Node batch uploader for crestflow_layer2_rag_ready.json (255 chunks).
 * Sends chunks in batches of 25 (11 requests total) to POST /admin/seed so the
 * Cloudflare Free Plan Worker stays comfortably within its 10ms CPU cap.
 *
 * Usage:
 *   WORKER_URL=https://crestflow-bot-worker.<subdomain>.workers.dev \
 *   ADMIN_SEED_SECRET=<your-secret> \
 *   node crestflow-bot-worker/scripts/seed.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BATCH_SIZE = 25;

async function main() {
  const workerUrl = (process.env.WORKER_URL || process.env.VITE_CHATBOT_WORKER_URL || '')
    .trim()
    .replace(/\/$/, '');
  const seedSecret = (process.env.ADMIN_SEED_SECRET || '').trim();

  if (!workerUrl || !seedSecret) {
    console.error('Set WORKER_URL and ADMIN_SEED_SECRET environment variables before running seed.mjs.');
    process.exit(1);
  }

  const candidatePaths = [
    path.resolve(__dirname, '../../data/crestflow_layer2_rag_ready.json'),
    path.resolve(__dirname, '../crestflow_layer2_rag_ready.json'),
  ];
  const datasetPath = candidatePaths.find((p) => fs.existsSync(p));
  if (!datasetPath) {
    console.error('Could not find crestflow_layer2_rag_ready.json.');
    process.exit(1);
  }

  const chunks = JSON.parse(fs.readFileSync(datasetPath, 'utf-8'));
  if (!Array.isArray(chunks) || chunks.length === 0) {
    console.error('Dataset JSON is empty or invalid.');
    process.exit(1);
  }

  const totalBatches = Math.ceil(chunks.length / BATCH_SIZE);
  console.log(`Seeding ${chunks.length} chunks in ${totalBatches} batches of ${BATCH_SIZE} to ${workerUrl}/admin/seed`);

  for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
    const batch = chunks.slice(i, i + BATCH_SIZE);
    const batchNo = Math.floor(i / BATCH_SIZE) + 1;

    const res = await fetch(`${workerUrl}/admin/seed`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-seed-secret': seedSecret,
      },
      body: JSON.stringify({ chunks: batch }),
    });

    const text = await res.text();
    if (!res.ok) {
      console.error(`Batch ${batchNo}/${totalBatches} failed (${res.status}): ${text}`);
      process.exit(1);
    }

    console.log(`Batch ${batchNo}/${totalBatches} uploaded (${batch.length} chunks): ${text}`);
  }

  console.log('All Layer 2 RAG chunks seeded successfully.');
}

main().catch((err) => {
  console.error('Seeder error:', err);
  process.exit(1);
});
