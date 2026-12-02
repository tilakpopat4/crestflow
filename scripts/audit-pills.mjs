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

async function collectBorderViolations(page, routePath, viewportName) {
  const result = await page.evaluate(() => {
    const violations = [];
    const pendingDecision = [];
    const all = Array.from(document.querySelectorAll('*'));
    let checkedCount = 0;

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

    const isFormControl = (el) => {
      const tag = el.tagName.toLowerCase();
      const cls = typeof el.className === 'string' ? el.className : '';
      return (
        ['input', 'textarea', 'select'].includes(tag) ||
        el.getAttribute('role') === 'combobox' ||
        (cls.includes('bg-input-bg') && cls.includes('border-input-border'))
      );
    };

    const isOuterCardOrModal = (el) => {
      const tag = el.tagName.toLowerCase();
      if (['button', 'a', 'span'].includes(tag)) return false;
      if (el.getAttribute('role') === 'dialog') return true;
      const cls = typeof el.className === 'string' ? el.className : '';
      const rect = el.getBoundingClientRect();
      const hasCardRadius = /\brounded-(?:lg|xl|2xl|t-xl)\b/.test(cls);
      const isLargeContainer = rect.width >= 200 && rect.height >= 44;
      const hasInnerStructure = el.querySelector('h1,h2,h3,h4,table,form,p,span') !== null;
      return hasCardRadius && isLargeContainer && hasInnerStructure && !el.closest('button, a');
    };

    const isListOrTableDivider = (el, style) => {
      const tag = el.tagName.toLowerCase();
      if (tag === 'hr') return true;
      const cls = typeof el.className === 'string' ? el.className : '';
      if (tag === 'span' && cls.includes('h-0.5') && cls.includes('border-t')) return true;
      const topW = parseFloat(style.borderTopWidth) || 0;
      const rightW = parseFloat(style.borderRightWidth) || 0;
      const bottomW = parseFloat(style.borderBottomWidth) || 0;
      const leftW = parseFloat(style.borderLeftWidth) || 0;
      const hasOnlyTopOrBottom = (topW > 0 || bottomW > 0) && rightW === 0 && leftW === 0;
      const hasOnlySideDivider = (leftW > 0 || rightW > 0) && topW === 0 && bottomW === 0;
      if (!hasOnlyTopOrBottom && !hasOnlySideDivider) return false;
      if (['tr', 'thead', 'tbody', 'li', 'aside', 'header', 'footer', 'nav'].includes(tag)) return true;
      const parent = el.parentElement;
      if (parent && parent.children.length > 1) return true;
      return false;
    };

    const inspectElement = (el, stateName) => {
      const style = window.getComputedStyle(el);
      const sides = ['Top', 'Right', 'Bottom', 'Left'];
      const issues = [];

      for (const s of sides) {
        const bw = parseFloat(style[`border${s}Width`]) || 0;
        const bs = style[`border${s}Style`];
        if (bw > 0 && bs && bs !== 'none') {
          issues.push({ prop: `border-${s.toLowerCase()}`, val: `${style[`border${s}Width`]} ${bs} ${style[`border${s}Color`]}` });
        }
      }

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

      return { style, issues };
    };

    for (const el of all) {
      const tag = el.tagName.toLowerCase();
      if (['html', 'body', 'svg', 'path', 'circle', 'rect', 'line', 'polyline', 'polygon', 'kbd'].includes(tag)) continue;
      if (!isVisible(el)) continue;
      checkedCount++;

      const { style, issues } = inspectElement(el, 'default');
      if (issues.length === 0) continue;

      if (isFormControl(el)) {
        pendingDecision.push({
          category: 'input',
          selector: makeSelector(el),
          label: (el.getAttribute('placeholder') || el.getAttribute('aria-label') || tag).slice(0, 40),
        });
        continue;
      }

      if (isListOrTableDivider(el, style)) continue;

      if (isOuterCardOrModal(el)) {
        pendingDecision.push({
          category: el.getAttribute('role') === 'dialog' ? 'modal' : 'card',
          selector: makeSelector(el),
          label: (el.querySelector('h1,h2,h3,h4')?.textContent || '(container)').replace(/\s+/g, ' ').trim().slice(0, 40),
        });
        continue;
      }

      const selector = makeSelector(el);
      const label = (el.textContent || el.getAttribute('aria-label') || el.getAttribute('alt') || '').replace(/\s+/g, ' ').trim().slice(0, 45) || '(no label)';
      for (const iss of issues) {
        violations.push({
          state: 'default',
          selector,
          label,
          property: iss.prop,
          value: iss.val,
        });
      }
    }

    return { checkedCount, violations, pendingDecision };
  });

  const violations = result.violations.map((v) => ({
    route: routePath,
    viewport: viewportName,
    ...v,
  }));

  // Hover checks on interactive buttons/pills/tabs
  const interactiveLocators = page.locator('button, a, [role="tab"], [role="switch"]');
  const count = Math.min(await interactiveLocators.count(), 30);
  for (let i = 0; i < count; i++) {
    const loc = interactiveLocators.nth(i);
    if (!(await loc.isVisible().catch(() => false))) continue;
    const text = ((await loc.textContent().catch(() => '')) || (await loc.getAttribute('aria-label').catch(() => '')) || '').replace(/\s+/g, ' ').trim();
    if (UNSAFE_CLICK_RE.test(text)) continue;

    try {
      await loc.hover({ timeout: 800 });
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
          selector: text || 'interactive-el',
          label: text.slice(0, 45) || '(no label)',
          property: iss.prop,
          value: iss.val,
        });
      }
    } catch {
      // ignore
    }
  }

  return {
    checkedCount: result.checkedCount,
    violations,
    pendingDecision: result.pendingDecision.map((p) => ({ route: routePath, viewport: viewportName, ...p })),
  };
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
    const allPending = [];
    let totalChecked = 0;

    for (const viewport of [
      { name: '1280px', width: 1280, height: 800 },
      { name: '375px', width: 375, height: 812 },
    ]) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      for (const routePath of routesToAudit) {
        await page.goto(`${baseUrl}${routePath}`, { waitUntil: 'domcontentloaded' }).catch(() => {});
        await page.waitForTimeout(1000);
        const { checkedCount, violations, pendingDecision } = await collectBorderViolations(page, routePath, viewport.name);
        totalChecked += checkedCount;
        allViolations.push(...violations);
        allPending.push(...pendingDecision);

        if (viewport.name === '1280px') {
          if (routePath === '/') {
            await page.screenshot({ path: path.join(SCREENS_DIR, `landing-${PHASE}.png`), fullPage: false });
          } else if (routePath === '/pricing') {
            await page.screenshot({ path: path.join(SCREENS_DIR, `pricing-${PHASE}.png`), fullPage: false });
          } else if (routePath === '/clients') {
            await page.screenshot({ path: path.join(SCREENS_DIR, `clients-${PHASE}.png`), fullPage: false });
          } else if (routePath === '/invoices') {
            await page.screenshot({ path: path.join(SCREENS_DIR, `invoices-${PHASE}.png`), fullPage: false });
          } else if (routePath === '/onboarding') {
            await page.screenshot({ path: path.join(SCREENS_DIR, `onboarding-${PHASE}.png`), fullPage: false });
          } else if (routePath === '/dashboard') {
            await page.screenshot({ path: path.join(SCREENS_DIR, `dashboard-${PHASE}.png`), fullPage: false });
          }
        }
      }
    }

    const report = {
      phase: PHASE,
      authenticated,
      routesAudited: routesToAudit,
      notCoveredRoutes,
      totalChecked,
      violationCount: allViolations.length,
      violations: allViolations,
      pendingDecisionCount: allPending.length,
      pendingDecision: allPending,
    };

    const outJson = path.join(OUT_DIR, `pill-audit-${PHASE}.json`);
    fs.writeFileSync(outJson, JSON.stringify(report, null, 2), 'utf8');

    console.log(`\n=== STRICT BORDER RUNTIME AUDIT (${PHASE.toUpperCase()}) ===`);
    console.log(`Authenticated: ${authenticated ? 'YES' : 'NO (CRESTFLOW_TEST_EMAIL / CRESTFLOW_TEST_PASSWORD not set or login gated)'}`);
    console.log(`Routes audited: ${routesToAudit.join(', ')}`);
    if (notCoveredRoutes.length > 0) {
      console.log(`Routes NOT covered (behind login): ${notCoveredRoutes.join(', ')}`);
    }
    console.log(`Total elements checked: ${totalChecked}`);
    console.log(`Violations found: ${allViolations.length}`);
    console.log(`Pending decision (outer cards/modals/inputs): ${allPending.length}`);
    if (allViolations.length > 0) {
      console.table(
        allViolations.slice(0, 80).map((v) => ({
          route: v.route,
          vp: v.viewport,
          state: v.state,
          selector: v.selector.slice(0, 36),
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
