function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function linearize(c) {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map(linearize);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fg, bg) {
  const l1 = luminance(fg);
  const l2 = luminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

const P = {
  black900: '#0F0F0F',
  black800: '#121212',
  gray800: '#212121',
  gray600: '#616161',
  gray400: '#AAAAAA',
  gray200: '#E3E3E3',
  gray100: '#F1F1F1',
  red: '#E1002D',
};

const PAIRS = [
  { name: 'Primary text on app bg', fg: P.gray100, bg: P.black900, min: 4.5 },
  { name: 'Primary text on surface', fg: P.gray100, bg: P.black800, min: 4.5 },
  { name: 'Primary text on raised card/modal', fg: P.gray100, bg: P.gray800, min: 4.5 },
  { name: 'Secondary text on app bg', fg: P.gray400, bg: P.black900, min: 4.5 },
  { name: 'Secondary text on surface', fg: P.gray400, bg: P.black800, min: 4.5 },
  { name: 'Secondary text on raised card', fg: P.gray400, bg: P.gray800, min: 4.5 },
  { name: 'Primary button / active pill / Paid badge', fg: P.black900, bg: P.gray100, min: 4.5 },
  { name: 'Primary button hover', fg: P.black900, bg: P.gray200, min: 4.5 },
  { name: 'Draft badge / Avatar / Secondary hover', fg: P.gray100, bg: P.gray600, min: 4.5 },
  { name: 'Disabled button text on raised', fg: P.gray400, bg: P.gray800, min: 4.5 },
  { name: 'Critical button / Overdue badge (bold >=15px)', fg: P.gray100, bg: P.red, min: 3.0 },
  { name: 'Critical red text/icon on app bg (large/bold/icon)', fg: P.red, bg: P.black900, min: 3.0 },
  { name: 'Critical red text/icon on surface (large/bold/icon)', fg: P.red, bg: P.black800, min: 3.0 },
  { name: 'Input/divider border on app bg (UI 3:1)', fg: P.gray600, bg: P.black900, min: 3.0 },
  { name: 'Input border on surface #121212 (UI 3:1)', fg: P.gray600, bg: P.black800, min: 3.0 },
  { name: 'Focus ring on app/surface/raised', fg: P.gray100, bg: P.gray800, min: 3.0 },
];

let failed = 0;
console.log('WCAG Contrast Report (CrestFlow Dark Palette):');
for (const pair of PAIRS) {
  const ratio = contrastRatio(pair.fg, pair.bg);
  const ok = ratio >= pair.min;
  if (!ok) failed++;
  console.log(
    `  ${ok ? 'PASS' : 'FAIL'} | ${ratio.toFixed(2)}:1 (min ${pair.min}:1) | ${pair.fg} on ${pair.bg} | ${pair.name}`
  );
}

if (failed > 0) {
  console.error(`\ncheck:contrast FAILED (${failed} pair(s) below threshold).`);
  process.exit(1);
}
console.log(`\ncheck:contrast PASSED (${PAIRS.length}/${PAIRS.length} pairs meet WCAG AA).`);
