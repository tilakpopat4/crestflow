import fs from 'node:fs';
import path from 'node:path';

const ALLOWED_HEX = new Set([
  '#0F0F0F',
  '#121212',
  '#212121',
  '#616161',
  '#AAAAAA',
  '#E3E3E3',
  '#F1F1F1',
  '#E1002D',
]);

const ROOTS = ['src', 'index.html', 'public'];
const EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.css', '.html', '.svg', '.json']);
const EXCLUDED = [
  'src/lib/invoiceRenderer.ts',
  'src/lib/gstPdfTemplate.ts',
  'src/lib/pdfColorEngine.ts',
  'emailTemplate',
];

const TW_FORBIDDEN_COLOR_NAMES = [
  'slate', 'gray', 'zinc', 'neutral', 'stone',
  'red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal',
  'cyan', 'sky', 'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose',
  'white', 'black',
  // Legacy non-semantic tokens
  'canvas', 'surface-900', 'surface-800', 'surface-700', 'surface-600', 'surface-500', 'surface-400', 'surface-300',
  'accent-hover', 'gold', 'mint', 'amber-status', 'rose-status', 'brand', 'brand-glow', 'text-muted',
];

const TW_COLOR_PREFIXES = 'bg|text|border|ring|fill|stroke|from|via|to|divide|placeholder|decoration|accent|outline';
const TW_FORBIDDEN_RE = new RegExp(
  `\\b(?:${TW_COLOR_PREFIXES})-(?:${TW_FORBIDDEN_COLOR_NAMES.join('|')})(?:-[0-9]{2,3})?(?:/[0-9]{1,3})?\\b`,
  'g'
);

const OPACITY_CLASS_RE = new RegExp(
  `\\b(?:${TW_COLOR_PREFIXES})-[a-zA-Z0-9_\\[\\]#-]+/[0-9]{1,3}\\b|\\bopacity-[0-9]{1,3}\\b|opacity\\s*:\\s*0?\\.[0-9]+`,
  'g'
);

const HEX_RE = /(?:^|[\s:'",(\[])(#[0-9a-fA-F]{3,8})\b/g;
const FUNC_COLOR_RE = /\b(?:rgba?|hsla?|oklch|oklab|color-mix)\s*\(/gi;
const GRADIENT_RE = /(?:linear|radial|conic)-gradient\(|bg-(?:gradient|linear|radial|conic)-to-[trbl]{1,2}/gi;
const SHADOW_RE = /\b(?:box-shadow|drop-shadow|shadow-(?:sm|md|lg|xl|2xl|inner|none)|shadow-\[[^\]]+\]|shadow(?=\s|"|'|`|$))/g;
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu;

function normalizeHex(raw) {
  const up = raw.toUpperCase();
  if (up.length === 4) {
    return `#${up[1]}${up[1]}${up[2]}${up[2]}${up[3]}${up[3]}`;
  }
  return up;
}

function collectFiles(target, out = []) {
  if (!fs.existsSync(target)) return out;
  const stat = fs.statSync(target);
  if (stat.isDirectory()) {
    for (const entry of fs.readdirSync(target)) {
      if (entry === 'node_modules' || entry === 'dist') continue;
      collectFiles(path.join(target, entry), out);
    }
  } else {
    const norm = target.replace(/\\/g, '/');
    if (EXCLUDED.some((ex) => norm.includes(ex))) return out;
    if (EXTS.has(path.extname(norm).toLowerCase())) out.push(norm);
  }
  return out;
}

const files = ROOTS.flatMap((r) => collectFiles(r));
const violations = [];

for (const file of files) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, idx) => {
    const lineNo = idx + 1;
    const isComment = line.trim().startsWith('//') || line.trim().startsWith('/*') || line.trim().startsWith('*');

    // 1. Disallowed hex colors
    for (const m of line.matchAll(HEX_RE)) {
      const hex = m[1];
      if (line.includes(`href="${hex}"`) || line.includes(`url(${hex})`)) continue;
      const norm = normalizeHex(hex);
      if (!ALLOWED_HEX.has(norm)) {
        violations.push(`${file}:${lineNo} disallowed hex ${hex}`);
      }
    }

    // 2. rgb/rgba/hsl/hsla/oklch
    for (const m of line.matchAll(FUNC_COLOR_RE)) {
      violations.push(`${file}:${lineNo} disallowed color function "${m[0].trim()}"`);
    }

    // 3. Gradients
    for (const m of line.matchAll(GRADIENT_RE)) {
      violations.push(`${file}:${lineNo} disallowed gradient "${m[0]}"`);
    }

    // 4. Shadows (except autofill inset rule in src/index.css)
    for (const m of line.matchAll(SHADOW_RE)) {
      if (file === 'src/index.css' && line.includes('0 0 0 1000px var(--input-bg) inset')) continue;
      if (isComment) continue;
      violations.push(`${file}:${lineNo} disallowed shadow "${m[0]}"`);
    }

    // 5. Tailwind default / legacy color classes
    for (const m of line.matchAll(TW_FORBIDDEN_RE)) {
      violations.push(`${file}:${lineNo} disallowed Tailwind color class "${m[0]}"`);
    }

    // 6. Opacity-based color utilities
    for (const m of line.matchAll(OPACITY_CLASS_RE)) {
      if (isComment) continue;
      violations.push(`${file}:${lineNo} disallowed opacity/alpha "${m[0]}"`);
    }

    // 7. Color emoji
    for (const m of line.matchAll(EMOJI_RE)) {
      violations.push(`${file}:${lineNo} disallowed emoji "${m[0]}"`);
    }
  });
}

if (violations.length > 0) {
  console.error(`check:colors FAILED with ${violations.length} violation(s):`);
  if (process.argv.includes('--summary')) {
    const byFile = {};
    for (const v of violations) {
      const f = v.split(':')[0];
      byFile[f] = (byFile[f] || 0) + 1;
    }
    Object.entries(byFile)
      .sort((a, b) => b[1] - a[1])
      .forEach(([f, n]) => console.error(`  ${n}\t${f}`));
  } else {
    violations.slice(0, 60).forEach((v) => console.error(`  - ${v}`));
    if (violations.length > 60) {
      console.error(`  ... and ${violations.length - 60} more.`);
    }
  }
  process.exit(1);
}

console.log(`check:colors PASSED (${files.length} files scanned, 0 violations).`);
