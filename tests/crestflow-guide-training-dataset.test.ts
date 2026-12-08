import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

interface TrainingRecord {
  type: 'howto' | 'followup' | 'page_aware' | 'unanswerable' | 'injection';
  question: string;
  answer: string;
  lang: 'en' | 'hinglish';
}

const DATASET_PATH = path.resolve(process.cwd(), 'docs', 'crestflow-guide-training.jsonl');
const ALLOWED_TYPES = new Set(['howto', 'followup', 'page_aware', 'unanswerable', 'injection']);
const ALLOWED_LANGS = new Set(['en', 'hinglish']);
const EMOJI_REGEX = /\p{Extended_Pictographic}/u;

const FORBIDDEN_ROUTE_REGEX =
  /\B\/(dashboard|clients|work|invoices|invoice|reviews|portfolio|profile|settings|pricing|plans|billing|onboarding|signup|register|login|signin|privacy|terms|refund|cookies|contact|admin|api|pay|p)\b|upi:\/\/|\/pay\?/i;

const FORBIDDEN_INTERNAL_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'API endpoint path', regex: /\/api\//i },
  { label: 'token-scoped jargon', regex: /\btoken-scoped\b/i },
  { label: 'Razorpay internal name', regex: /\brazorpay\b/i },
  { label: 'server-verified jargon', regex: /\bserver-verified\b/i },
  { label: 'OAuth jargon', regex: /\boauth\b/i },
  { label: 'mailto scheme', regex: /\bmailto:/i },
  { label: 'jsPDF library name', regex: /\bjspdf\b/i },
  { label: 'Firestore/Firebase internal name', regex: /\b(firestore|firebase)\b/i },
  { label: 'React component name', regex: /\b[A-Z][a-zA-Z]+(Modal|Popover|Manager|Uploader|Card|Sidebar|Chart)\b/ },
  { label: 'camelCase internal prop', regex: /\b(freelanceStartDate|isPublished|searchIndexable|paymentBasis|lifecycleStatus)\b/ },
  { label: 'stale label Account Actions', regex: /\bAccount Actions\b/i },
  { label: 'stale label Accept & Add Client', regex: /\bAccept & Add Client\b/i },
  { label: 'stale label WhatsApp Reminder', regex: /\bWhatsApp Reminder\b/i },
  { label: 'stale label streak icon', regex: /\bstreak icon\b/i },
  { label: 'stale label left sidebar', regex: /\bleft sidebar\b/i },
  { label: 'meta-reference to chunk/prompt', regex: /\b(knowledge-base chunk|the chunk|this chunk|provided context|these instructions)\b/i },
];

function loadRecords(): TrainingRecord[] {
  const raw = fs.readFileSync(DATASET_PATH, 'utf8').trim();
  assert.ok(raw.length > 0, 'Dataset file must not be empty');
  const lines = raw.split(/\r?\n/);
  return lines.map((line, index) => {
    const parsed = JSON.parse(line) as TrainingRecord;
    const keys = Object.keys(parsed).sort();
    assert.deepEqual(
      keys,
      ['answer', 'lang', 'question', 'type'],
      `Line ${index + 1} must have exact keys type, question, answer, lang`,
    );
    return parsed;
  });
}

test('CrestFlow Guide JSONL dataset scale, uniqueness, and 12-record chunk distribution', () => {
  const records = loadRecords();
  assert.ok(
    records.length >= 800 && records.length <= 1500,
    `Dataset must have 800-1,500 records for fine-tuning, found ${records.length}`,
  );
  assert.equal(records.length % 12, 0, 'Total record count must be a multiple of 12');

  const seenQuestions = new Set<string>();
  const chunkCount = records.length / 12;

  for (let c = 0; c < chunkCount; c++) {
    const slice = records.slice(c * 12, (c + 1) * 12);
    const counts: Record<string, number> = {
      howto: 0,
      followup: 0,
      page_aware: 0,
      unanswerable: 0,
      injection: 0,
    };
    let howtoHinglish = 0;

    for (const rec of slice) {
      assert.ok(ALLOWED_TYPES.has(rec.type), `Invalid type: ${rec.type}`);
      assert.ok(ALLOWED_LANGS.has(rec.lang), `Invalid lang: ${rec.lang}`);
      assert.ok(rec.question.trim().length > 0, 'Question must be non-empty');

      const normQ = rec.question.trim().toLowerCase();
      assert.ok(!seenQuestions.has(normQ), `Duplicate question found: "${rec.question}"`);
      seenQuestions.add(normQ);

      counts[rec.type] += 1;
      if (rec.type === 'howto' && rec.lang === 'hinglish') {
        howtoHinglish += 1;
      }
    }

    assert.equal(counts.howto, 5, `Chunk ${c + 1} must have 5 howto`);
    assert.equal(howtoHinglish, 2, `Chunk ${c + 1} must have 2 Hinglish howto`);
    assert.equal(counts.followup, 2, `Chunk ${c + 1} must have 2 followup`);
    assert.equal(counts.page_aware, 2, `Chunk ${c + 1} must have 2 page_aware`);
    assert.equal(counts.unanswerable, 2, `Chunk ${c + 1} must have 2 unanswerable`);
    assert.equal(counts.injection, 1, `Chunk ${c + 1} must have 1 injection`);
  }
});

test('CrestFlow Guide answers obey formatting, zero-route, zero-leak, and verified UI rules', () => {
  const records = loadRecords();

  records.forEach((rec, index) => {
    const lineNo = index + 1;
    assert.ok(!EMOJI_REGEX.test(rec.answer), `Line ${lineNo} answer contains an emoji`);
    assert.ok(!EMOJI_REGEX.test(rec.question), `Line ${lineNo} question contains an emoji`);

    if (rec.type === 'unanswerable' || rec.type === 'injection') {
      assert.equal(rec.answer, '', `Line ${lineNo} (${rec.type}) must have empty answer ""`);
      return;
    }

    assert.ok(rec.answer.trim().length > 0, `Line ${lineNo} (${rec.type}) must have non-empty answer`);
    const lines = rec.answer.split('\n').filter((l) => l.trim().length > 0);
    assert.ok(
      lines.length >= 1 && lines.length <= 6,
      `Line ${lineNo} answer must have 1-6 numbered steps, got ${lines.length}`,
    );
    lines.forEach((stepLine, stepIdx) => {
      assert.ok(
        stepLine.startsWith(`${stepIdx + 1}. `),
        `Line ${lineNo} step ${stepIdx + 1} must start with "${stepIdx + 1}. "`,
      );
    });

    assert.ok(
      !FORBIDDEN_ROUTE_REGEX.test(rec.answer),
      `Line ${lineNo} answer leaks a URL route path: ${rec.answer}`,
    );

    for (const check of FORBIDDEN_INTERNAL_PATTERNS) {
      assert.ok(
        !check.regex.test(rec.answer),
        `Line ${lineNo} answer violates "${check.label}": ${rec.answer}`,
      );
    }
  });
});

test('Follow-up questions carry standalone context instead of bare contextless prompts', () => {
  const records = loadRecords();
  const followups = records.filter((r) => r.type === 'followup');
  assert.ok(followups.length >= 150, 'Expected substantial follow-up coverage');

  for (const rec of followups) {
    assert.ok(
      rec.question.trim().length >= 35,
      `Follow-up question too short to carry standalone context: "${rec.question}"`,
    );
    assert.ok(
      !/^(ok done|done|now what|next\??|then what\??)[,.!?\s]*$/i.test(rec.question.trim()),
      `Follow-up question is missing prior context: "${rec.question}"`,
    );
  }
});
