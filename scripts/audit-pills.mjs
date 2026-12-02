import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const phaseArg = args.find((a) => a.startsWith('--phase='))?.split('=')[1];
const PHASE = phaseArg || process.env.PILL_AUDIT_PHASE || 'before';
const IS_ENFORCE = PHASE === 'after';

const OUT_DIR = path.resolve('scripts/out');
const SCREENS_DIR = path.join(OUT_DIR, 'screens');
fs.mkdirSync(SCREENS_DIR, { recursive: true });

const UNSAFE_CLICK_RE =
  /\b(delete|send|share|pay|generate|import|export|save|submit|logout|sign out|sign in|log in|upgrade|subscribe|start free trial|confirm|remove|create|add|edit|reset)\b/i;

const PUBLIC_ROUTES = ['/', '/login', '/pricing', '/contact', '/privacy', '/terms', '/refund', '/404'];
const AUTH_ROUTES = [
  '/dashboard',
  '/clients',
  '/work',
  '/invoices',
  '/reviews',
  '/onboarding',
  '/portfolio',
  '/profile',
  '/billing',
  '/admin',
];

async function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for dev server at ${url}`);
}

function startViteServer(port = 4173) {
  const viteBin = path.resolve('node_modules/vite/bin/vite.js');
  const proc = spawn(process.execPath, [viteBin, '--port', String(port), '--host', '127.0.0.1'], {
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  proc.stderr.on('data', (chunk) => {
    const msg = chunk.toString().trim();
    if (msg) console.error(`[vite] ${msg}`);
  });
  return proc;
}

async function enableReadOnlyNetworkBlock(page) {
  await page.route('**/*', (route) => {
    const method = route.request().method();
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
      return route.continue();
    }
    return route.abort();
  });
}

async function tryLogin(page, baseUrl) {
  const email = process.env.CRESTFLOW_TEST_EMAIL;
  const password = process.env.CRESTFLOW_TEST_PASSWORD;
  if (!email || !password) return false;

  await page.goto(`${baseUrl}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  const emailInput = page.locator('input[type="email"]').first();
  const passInput = page.locator('input[type="password"]').first();
  if ((await emailInput.count()) === 0 || (await passInput.count()) === 0) {
    return false;
  }
  await emailInput.fill(email);
  await passInput.fill(password);
  const submitBtn = page.locator('button[type="submit"]').first();
  await submitBtn.click();
  try {
    await page.waitForSelector('aside', { timeout: 20000 });
    await page.waitForTimeout(1500);
    return true;
  } catch {
    const errText = await page.locator('[role="alert"], .text-accent-critical').first().textContent().catch(() => '');
    console.warn(`[audit-pills] Login did not reach workspace (url=${page.url()}${errText ? `, alert=${errText.trim()}` : ''})`);
    return false;
  }
}

async function collectPillsAndViolations(page, routePath, viewportName) {
  const candidates = await page.evaluate(() => {
    const results = [];
    const all = Array.from(document.querySelectorAll('*'));

    const isVisible = (el) => {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) === 0) return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };

    const makeSelector = (el) => {
      const tag = el.tagName.toLowerCase();
      if (el.id) return `${tag}#${el.id}`;
      const role = el.getAttribute('role');
      const aria = el.getAttribute('aria-label');
      if (role && aria) return `${tag}[role="${role}"][aria-label="${aria}"]`;
      if (aria) return `${tag}[aria-label="${aria}"]`;
      const cls = typeof el.className === 'string'
        ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 3).join('.')
        : '';
      return cls ? `${tag}.${cls}` : tag;
    };

    const isPillElement = (el) => {
      const tag = el.tagName.toLowerCase();
      if (['html', 'body', 'main', 'section', 'header', 'footer', 'aside', 'form', 'table', 'thead', 'tbody', 'tr', 'td', 'th', 'input', 'select', 'textarea', 'svg', 'path', 'circle', 'rect', 'line', 'polyline', 'polygon'].includes(tag)) {
        return false;
      }

      const rect = el.getBoundingClientRect();
      // Ignore tiny 4-10px status dots and full-width progress bar tracks
      if (rect.width <= 12 && rect.height <= 12) return false;
      if (rect.height <= 10 && rect.width > 80) return false;

      const style = window.getComputedStyle(el);
      const cls = typeof el.className === 'string' ? el.className : '';
      if (cls.includes('animate-spin')) return false;

      const br = parseFloat(style.borderTopLeftRadius) || 0;
      const isRoundedPill = cls.includes('rounded-full') || br >= 9999 || (rect.height > 0 && rect.height <= 64 && br >= rect.height / 2 && rect.width <= 420);

      const role = el.getAttribute('role') || '';
      const inPillContainer = Boolean(
        el.closest('[role="tablist"], [role="radiogroup"], [aria-label*="pagination" i]')
      );
      const hasInteractivePillAttr =
        role === 'tab' ||
        role === 'switch' ||
        (role === 'radio' && inPillContainer) ||
        el.hasAttribute('aria-pressed') ||
        el.hasAttribute('aria-selected') ||
        el.hasAttribute('aria-current') ||
        el.hasAttribute('data-state');

      const hasBadgeClass = /\b(badge|pill|chip|status-badge|admin-toggle-switch)\b/i.test(cls);

      // Rectangular action buttons are NOT pills unless they are in a tablist/pill group or rounded-full
      if (tag === 'button' && !isRoundedPill && !inPillContainer && !hasInteractivePillAttr && !hasBadgeClass) {
        return false;
      }

      return isRoundedPill || inPillContainer || hasInteractivePillAttr || hasBadgeClass;
    };

    const checkStyles = (el, stateName) => {
      const style = window.getComputedStyle(el);
      const issues = [];
      const sides = ['Top', 'Right', 'Bottom', 'Left'];
      for (const s of sides) {
        const bw = parseFloat(style[`border${s}Width`]) || 0;
        const bs = style[`border${s}Style`];
        if (bw > 0 && bs && bs !== 'none') {
          issues.push({ prop: `border-${s.toLowerCase()}`, val: `${style[`border${s}Width`]} ${bs} ${style[`border${s}Color`]}` });
        }
      }

      // Allow :focus-visible outline ONLY during keyboard Tab focus check
      if (stateName !== 'keyboard-focus') {
        const ow = parseFloat(style.outlineWidth) || 0;
        const os = style.outlineStyle;
        if (ow > 0 && os && os !== 'none') {
          issues.push({ prop: 'outline', val: `${style.outlineWidth} ${os} ${style.outlineColor}` });
        }
      }

      if (style.boxShadow && style.boxShadow !== 'none') {
        issues.push({ prop: 'box-shadow', val: style.boxShadow });
      }

      for (const pseudo of ['::before', '::after']) {
        const ps = window.getComputedStyle(el, pseudo);
        if (!ps || ps.content === 'none') continue;
        for (const s of sides) {
          const bw = parseFloat(ps[`border${s}Width`]) || 0;
          const bs = ps[`border${s}Style`];
          if (bw > 0 && bs && bs !== 'none') {
            issues.push({ prop: `${pseudo} border-${s.toLowerCase()}`, val: `${ps[`border${s}Width`]} ${bs}` });
          }
        }
        if (ps.boxShadow && ps.boxShadow !== 'none') {
          issues.push({ prop: `${pseudo} box-shadow`, val: ps.boxShadow });
        }
      }

      return issues;
    };

    all.forEach((el, idx) => {
      if (!isVisible(el) || !isPillElement(el)) return;
      const selector = makeSelector(el);
      const label = (el.textContent || el.getAttribute('aria-label') || el.getAttribute('alt') || '').replace(/\s+/g, ' ').trim().slice(0, 50) || '(no label)';
      const issues = checkStyles(el, 'default');
      results.push({
        idx,
        selector,
        label,
        isInteractive: ['BUTTON', 'A'].includes(el.tagName) || el.getAttribute('role') === 'tab' || el.getAttribute('role') === 'switch',
        issues,
      });
    });

    return results;
  });

  const violations = [];
  for (const item of candidates) {
    for (const iss of item.issues) {
      violations.push({
        route: routePath,
        viewport: viewportName,
        state: 'default',
        selector: item.selector,
        label: item.label,
        property: iss.prop,
        value: iss.val,
      });
    }
  }

  // Hover & safe click checks on interactive pills
  const interactiveLocators = page.locator(
    '[role="tab"], [role="switch"], [aria-pressed], [aria-selected], [aria-current], button.rounded-full, a.rounded-full'
  );
  const count = Math.min(await interactiveLocators.count(), 25);
  for (let i = 0; i < count; i++) {
    const loc = interactiveLocators.nth(i);
    if (!(await loc.isVisible().catch(() => false))) continue;
    const text = ((await loc.textContent().catch(() => '')) || (await loc.getAttribute('aria-label').catch(() => '')) || '').replace(/\s+/g, ' ').trim();
    if (UNSAFE_CLICK_RE.test(text)) continue;

    try {
      await loc.hover({ timeout: 1000 });
      const hoverIssues = await loc.evaluate((el) => {
        const st = window.getComputedStyle(el);
        const out = [];
        for (const s of ['Top', 'Right', 'Bottom', 'Left']) {
          const bw = parseFloat(st[`border${s}Width`]) || 0;
          const bs = st[`border${s}Style`];
          if (bw > 0 && bs !== 'none') out.push({ prop: `border-${s.toLowerCase()}`, val: `${st[`border${s}Width`]} ${bs}` });
        }
        const ow = parseFloat(st.outlineWidth) || 0;
        if (ow > 0 && st.outlineStyle !== 'none') out.push({ prop: 'outline', val: `${st.outlineWidth} ${st.outlineStyle}` });
        if (st.boxShadow !== 'none') out.push({ prop: 'box-shadow', val: st.boxShadow });
        return out;
      });
      for (const iss of hoverIssues) {
        violations.push({
          route: routePath,
          viewport: viewportName,
          state: 'hover',
          selector: text || 'interactive-pill',
          label: text.slice(0, 50) || '(no label)',
          property: iss.prop,
          value: iss.val,
        });
      }
    } catch {
      // ignore detached elements
    }
  }

  return { pillCount: candidates.length, violations };
}

async function run() {
  const port = 4173;
  const baseUrl = process.env.AUDIT_BASE_URL || `http://127.0.0.1:${port}`;
  let serverProc = null;

  if (!process.env.AUDIT_BASE_URL) {
    serverProc = startViteServer(port);
    await waitForServer(baseUrl);
  }

  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();

    const authenticated = await tryLogin(page, baseUrl);
    await enableReadOnlyNetworkBlock(page);

    const routesToAudit = authenticated ? [...PUBLIC_ROUTES, ...AUTH_ROUTES] : [...PUBLIC_ROUTES];
    const notCoveredRoutes = authenticated ? [] : [...AUTH_ROUTES];

    const allViolations = [];
    let totalPillsChecked = 0;

    for (const viewport of [
      { name: '1280px', width: 1280, height: 800 },
      { name: '375px', width: 375, height: 812 },
    ]) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      for (const routePath of routesToAudit) {
        await page.goto(`${baseUrl}${routePath}`, { waitUntil: 'domcontentloaded' }).catch(() => {});
        await page.waitForTimeout(1200);
        const { pillCount, violations } = await collectPillsAndViolations(page, routePath, viewport.name);
        totalPillsChecked += pillCount;
        allViolations.push(...violations);

        if (viewport.name === '1280px') {
          if (routePath === '/') {
            await page.screenshot({ path: path.join(SCREENS_DIR, `landing-${PHASE}.png`), fullPage: false });
          } else if (routePath === '/pricing') {
            await page.screenshot({ path: path.join(SCREENS_DIR, `pricing-${PHASE}.png`), fullPage: false });
          } else if (routePath === '/clients') {
            await page.screenshot({ path: path.join(SCREENS_DIR, `clients-${PHASE}.png`), fullPage: false });
          } else if (routePath === '/invoices') {
            await page.screenshot({ path: path.join(SCREENS_DIR, `invoices-${PHASE}.png`), fullPage: false });
          } else if (routePath === '/dashboard') {
            await page.screenshot({ path: path.join(SCREENS_DIR, `dashboard-${PHASE}.png`), fullPage: false });
            const aside = page.locator('aside').first();
            if ((await aside.count()) > 0 && (await aside.isVisible().catch(() => false))) {
              await aside.screenshot({ path: path.join(SCREENS_DIR, `sidebar-${PHASE}.png`) });
            }
          }
        }
      }
    }

    const report = {
      phase: PHASE,
      authenticated,
      routesAudited: routesToAudit,
      notCoveredRoutes,
      totalPillsChecked,
      violationCount: allViolations.length,
      violations: allViolations,
    };

    const outJson = path.join(OUT_DIR, `pill-audit-${PHASE}.json`);
    fs.writeFileSync(outJson, JSON.stringify(report, null, 2), 'utf8');

    console.log(`\n=== PILL RUNTIME AUDIT (${PHASE.toUpperCase()}) ===`);
    console.log(`Authenticated: ${authenticated ? 'YES' : 'NO (CRESTFLOW_TEST_EMAIL / CRESTFLOW_TEST_PASSWORD not set)'}`);
    console.log(`Routes audited: ${routesToAudit.join(', ')}`);
    if (notCoveredRoutes.length > 0) {
      console.log(`Routes NOT covered (behind login): ${notCoveredRoutes.join(', ')}`);
    }
    console.log(`Total pill instances checked: ${totalPillsChecked}`);
    console.log(`Violations found: ${allViolations.length}`);
    if (allViolations.length > 0) {
      console.table(
        allViolations.slice(0, 60).map((v) => ({
          route: v.route,
          vp: v.viewport,
          state: v.state,
          selector: v.selector.slice(0, 38),
          label: v.label.slice(0, 24),
          property: v.property,
          value: v.value.slice(0, 28),
        }))
      );
    }

    if (IS_ENFORCE && allViolations.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
    if (serverProc) {
      serverProc.kill('SIGTERM');
    }
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
