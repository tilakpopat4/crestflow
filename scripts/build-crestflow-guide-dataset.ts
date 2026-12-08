import fs from 'node:fs';
import path from 'node:path';
import { expandChunk, GuideTrainingRecord } from './training/types';
import { CHUNKS_01_NAV_AUTH } from './training/chunks-01-navigation-auth';
import { CHUNKS_02_DASHBOARD } from './training/chunks-02-dashboard';
import { CHUNKS_03_CLIENTS } from './training/chunks-03-clients';
import { CHUNKS_04_WORKLOG_DRIVE } from './training/chunks-04-worklog-drive';
import { CHUNKS_05_INVOICES_BUILD } from './training/chunks-05-invoices-build';
import { CHUNKS_06_INVOICES_SHARE } from './training/chunks-06-invoices-share';
import { CHUNKS_07_GST_REVIEWS } from './training/chunks-07-gst-reviews';
import { CHUNKS_08_PORTFOLIO_SETUP } from './training/chunks-08-portfolio-setup';
import { CHUNKS_09_PORTFOLIO_PROFILE } from './training/chunks-09-portfolio-profile';
import { CHUNKS_10_BILLING_PLANS } from './training/chunks-10-billing-plans';

const ALL_CHUNKS = [
  ...CHUNKS_01_NAV_AUTH,
  ...CHUNKS_02_DASHBOARD,
  ...CHUNKS_03_CLIENTS,
  ...CHUNKS_04_WORKLOG_DRIVE,
  ...CHUNKS_05_INVOICES_BUILD,
  ...CHUNKS_06_INVOICES_SHARE,
  ...CHUNKS_07_GST_REVIEWS,
  ...CHUNKS_08_PORTFOLIO_SETUP,
  ...CHUNKS_09_PORTFOLIO_PROFILE,
  ...CHUNKS_10_BILLING_PLANS,
];

/**
 * Generates /docs/crestflow-guide-training.jsonl from verified UI-grounded chunks.
 */
function buildDataset(): void {
  const records: GuideTrainingRecord[] = ALL_CHUNKS.flatMap((chunk) => expandChunk(chunk));
  const outPath = path.resolve(process.cwd(), 'docs', 'crestflow-guide-training.jsonl');
  const jsonl = records.map((rec) => JSON.stringify(rec)).join('\n') + '\n';
  fs.writeFileSync(outPath, jsonl, 'utf8');
  console.log(`Wrote ${records.length} records (${ALL_CHUNKS.length} chunks x 12) to ${outPath}`);
}

buildDataset();
