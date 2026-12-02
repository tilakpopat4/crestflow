import fs from 'node:fs';
import path from 'node:path';

const EXCLUDED = [
  'src/lib/invoiceRenderer.ts',
  'src/lib/gstPdfTemplate.ts',
  'src/lib/pdfColorEngine.ts',
  'emailTemplate',
];

function collectFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (fs.statSync(full).isDirectory()) {
      if (entry === 'node_modules' || entry === 'dist') continue;
      collectFiles(full, out);
    } else {
      const norm = full.replace(/\\/g, '/');
      if (EXCLUDED.some((ex) => norm.includes(ex))) continue;
      if (/\.(tsx?|jsx?|css)$/.test(norm)) out.push(norm);
    }
  }
  return out;
}

const PILL_CONTEXT_RE =
  /rounded-full|role=["']tab["']|aria-selected|aria-pressed|aria-current|data-state=["'](?:active|on)["']|data-active|\.active\b|\.selected\b|\.current\b|\b(?:isActive|isSelected|activeTab|activeFilter|activeCategory|activePreset|statusFilter|STATUS_STYLE_MAP|buttonVariants)\b|(?:filter|view)\s*===|inline-flex\s+rounded-lg\s+bg-bg-surface|<button\b|<Button\b/;

// Ignore spinners, tiny dots, progress tracks, chart tooltips, pricing cards, and rectangular inputs
const IGNORE_LINE_RE =
  /animate-spin|rounded-full\s+(?:w-[12]\s+h-[12]|size-[12])|(?:h-(?:1\.5|2)\s+rounded-full|rounded-full\s+h-(?:1\.5|2))|w-44\s+rounded-lg|best-value-glow|border-input-border-error|type=["'](?:text|email|password|number|url|tel|search|date)["']/;

// Match forbidden border / ring / outline / shadow tokens (allowing border-0, border-none, border-t/b/r/l dividers)
const FORBIDDEN_TOKEN_RE =
  /(?<![a-zA-Z0-9_-])(?!(?:border-0|border-none|border-collapse|border-spacing|border-t\b|border-b\b|border-r\b|border-l\b))(?:border(?:-[a-zA-Z0-9_-]+)?|ring(?:-[a-zA-Z0-9_-]+)?|outline(?:-[a-zA-Z0-9_-]+)?|shadow(?:-[a-zA-Z0-9_-]+)?)\b/g;

const files = collectFiles('src');
const violations = [];

for (const file of files) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) continue;
    if (IGNORE_LINE_RE.test(line)) continue;

    // Look at a 3-line window around pill context so multi-line className ternaries are caught
    const windowText = [lines[i - 1] || '', line, lines[i + 1] || ''].join(' ');
    const isDirectPillLine = PILL_CONTEXT_RE.test(line);
    const isInTernaryPill =
      PILL_CONTEXT_RE.test(windowText) &&
      (/\?\s*['"`]/.test(windowText) || /:\s*['"`]/.test(windowText)) &&
      /['"`][^'"`]*\b(?:bg-|text-|font-)/.test(line);
    const isStatusStyleEntry =
      file.endsWith('StatusBadge.tsx') && /container:\s*['"`]/.test(line);

    if (!isDirectPillLine && !isInTernaryPill && !isStatusStyleEntry) continue;

    // Skip non-pill container divs (e.g. a table wrapper or card that happens to sit near isActive)
    if (/^<(?:table|thead|tbody|tr|td|th|input|select|textarea|form)\b/.test(trimmed)) continue;

    // Strip valid :focus-visible keyboard rings before checking forbidden border/ring/outline/shadow tokens
    const scanLine = line.replace(/\bfocus-visible:(?:outline|ring)(?:-[a-zA-Z0-9_-]+)?/g, '');

    const hits = [];
    for (const m of scanLine.matchAll(FORBIDDEN_TOKEN_RE)) {
      const tok = m[0];
      // Allow CSS property names inside comments or JS identifiers like borderColor prop names
      if (tok === 'outline' && scanLine.includes('outline-none') === false && !scanLine.includes('outline:')) {
        // Check if it's a class token
        if (!new RegExp(`['"\`\\s]${tok}(?:['"\`\\s]|$)`).test(scanLine)) continue;
      }
      hits.push(tok);
    }

    if (hits.length > 0) {
      violations.push({
        file,
        line: i + 1,
        tokens: [...new Set(hits)],
        snippet: trimmed.slice(0, 110),
      });
    }
  }
}

if (violations.length > 0) {
  console.error(`check:pills FAILED with ${violations.length} violation(s):`);
  if (process.argv.includes('--summary')) {
    const byFile = {};
    for (const v of violations) {
      byFile[v.file] = (byFile[v.file] || 0) + 1;
    }
    Object.entries(byFile)
      .sort((a, b) => b[1] - a[1])
      .forEach(([f, n]) => console.error(`  ${n}\t${f}`));
  } else {
    violations.slice(0, 80).forEach((v) => {
      console.error(`  - ${v.file}:${v.line} [${v.tokens.join(', ')}] ${v.snippet}`);
    });
    if (violations.length > 80) {
      console.error(`  ... and ${violations.length - 80} more.`);
    }
  }
  process.exit(1);
}

console.log(`check:pills PASSED (${files.length} files scanned, 0 violations).`);
