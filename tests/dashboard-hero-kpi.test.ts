import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { computeViewportScale } from '../src/lib/viewportScale';

const ROOT = process.cwd();

describe('Dashboard Element 1: Hero Header & G2 KPI Cards Suite', () => {
  const files = [
    'src/lib/viewportScale.ts',
    'src/components/GlobalHeader.tsx',
    'src/components/header/ExpandableSearchPill.tsx',
    'src/components/header/JourneyStatusPopover.tsx',
    'src/components/header/floating-top-bar.css',
    'src/components/ui/streak-badge.tsx',
    'src/components/ui/liquid-glass-logo-reveal.tsx',
    'src/components/ui/glass-logo-sdf.ts',
    'src/components/ui/glass-logo-timeline.ts',
    'src/components/ui/glass-logo-shader.ts',
    'src/components/ui/glass-logo-glsl.ts',
    'src/components/ui/glass-logo-engine.ts',
    'src/components/DashboardTab.tsx',
    'src/components/dashboard/DashboardOverviewHero.tsx',
    'src/components/dashboard/DashboardKpiGrid.tsx',
    'src/components/dashboard/dashboard-hero-kpi.css',
    'src/components/dashboard/corbel-revenue-chart.css',
    'src/components/dashboard/CorbelCount.tsx',
    'src/components/dashboard/CorbelRevenueTooltip.tsx',
    'src/components/dashboard/RevenueComparisonChart.tsx',
    'src/components/dashboard/RevenueChartHeader.tsx',
    'src/components/dashboard/RevenueChartEmptyState.tsx',
    'src/components/dashboard/RevenueScrubberColumns.tsx',
    'src/components/dashboard/RevenueComparisonTable.tsx',
    'src/components/dashboard/DashboardRecentInvoices.tsx',
    'src/components/ui/number-animation.tsx',
    'src/components/ui/number-animation.css',
  ];

  it('1. Keeps all Element 1 modules under AGENTS.md <= 300 line limit', () => {
    for (const rel of files) {
      const full = path.join(ROOT, rel);
      assert.ok(fs.existsSync(full), `Expected ${rel} to exist`);
      const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/).length;
      assert.ok(lines <= 300, `${rel} is ${lines} lines; must remain <= 300`);
    }
  });

  it('2. Applies G2 superellipse curves, zero borders, DM Serif Display hero, Inter sub, and Allo inside/numerals', () => {
    const css = fs.readFileSync(path.join(ROOT, 'src/components/dashboard/dashboard-hero-kpi.css'), 'utf8');
    assert.ok(css.includes('corner-shape: superellipse(1.5)'), 'Must use G2 superellipse curvature');
    assert.ok(css.includes('border: 0'), 'Cards and pills must avoid borders');
    assert.ok(css.includes('"DM Serif Display"'), 'Hero heading must use DM Serif Display');
    assert.ok(css.includes('"Inter"'), 'Subheading must use Inter');
    assert.ok(css.includes('"Allo"') && css.includes('"ROND" 35'), 'Inside labels and numerals must use Allo font');
    assert.ok(css.includes('#111111'), 'Hero card and primary pill must match landing monochrome ink');
  });

  it('3. Minimal DashboardOverviewHero removes redundant chrome and KPI grid integrates Digits + ArrowUpRight', () => {
    const hero = fs.readFileSync(path.join(ROOT, 'src/components/dashboard/DashboardOverviewHero.tsx'), 'utf8');
    const kpi = fs.readFileSync(path.join(ROOT, 'src/components/dashboard/DashboardKpiGrid.tsx'), 'utf8');
    const num = fs.readFileSync(path.join(ROOT, 'src/components/ui/number-animation.tsx'), 'utf8');

    assert.ok(hero.includes('sr-only') && !hero.includes('Export CSV') && !hero.includes('Import'), 'Hero strips heading chrome and Export/Import buttons');
    assert.ok(kpi.includes('<Digits') && kpi.includes('ArrowUpRight'), 'KPI grid must use ObsidianUI Digits and Fernly arrow action');
    assert.ok(num.includes('AnimatePresence') && num.includes('LANDING'), 'NumberAnimation must use slot-reel physics');
  });

  it('4. Element 2 Chart & Recent Invoices adopt borderless G2 cards, hatched empty bars, DM Serif headings, and Allo body/figures', () => {
    const css = fs.readFileSync(path.join(ROOT, 'src/components/dashboard/dashboard-hero-kpi.css'), 'utf8');
    const chartEmpty = fs.readFileSync(path.join(ROOT, 'src/components/dashboard/RevenueChartEmptyState.tsx'), 'utf8');
    const recent = fs.readFileSync(path.join(ROOT, 'src/components/dashboard/DashboardRecentInvoices.tsx'), 'utf8');

    assert.ok(css.includes('.cf-dash-surface-card') && css.includes('.cf-dash-hatch'), 'CSS defines borderless G2 surface card and hatched bars');
    assert.ok(chartEmpty.includes('cf-dash-hatch') && chartEmpty.includes('cf-dash-hero-title'), 'Chart empty state uses hatched bars and hero heading');
    assert.ok(recent.includes('cf-dash-surface-card') && recent.includes('cf-dash-allo-num'), 'Recent Invoices uses G2 card and Allo numerals');
  });

  it('5. Corbel Revenue chart renders gliding solid lens, hatched bars, average line, odometer ticks, and G2 tooltip', () => {
    const css = fs.readFileSync(path.join(ROOT, 'src/components/dashboard/corbel-revenue-chart.css'), 'utf8');
    const chart = fs.readFileSync(path.join(ROOT, 'src/components/dashboard/RevenueComparisonChart.tsx'), 'utf8');
    const cols = fs.readFileSync(path.join(ROOT, 'src/components/dashboard/RevenueScrubberColumns.tsx'), 'utf8');
    const tip = fs.readFileSync(path.join(ROOT, 'src/components/dashboard/CorbelRevenueTooltip.tsx'), 'utf8');
    const header = fs.readFileSync(path.join(ROOT, 'src/components/dashboard/RevenueChartHeader.tsx'), 'utf8');

    assert.ok(css.includes('.cf-cb-lens') && css.includes('.cf-cb-tip') && css.includes('superellipse(1.5)'), 'Corbel lens and G2 tooltip styles defined');
    assert.ok(chart.includes('<CorbelCount') && chart.includes('cf-cb-avg-line') && chart.includes('useReducedMotion'), 'Chart renders animated odometer ticks, average line, and reduced-motion guard');
    assert.ok(cols.includes('cf-cb-lens') && cols.includes('cf-cb-hatch') && cols.includes('gridTemplateColumns'), 'Columns render dynamic grid, hatched bars, and gliding lens');
    assert.ok(tip.includes('cf-cb-tip') && tip.includes('edgeShift'), 'Floating dark tooltip dynamically prevents edge clipping');
    assert.ok(chart.includes('useState(false)') && cols.includes('showTooltip && activePoint'), 'Tooltip preview must stay hidden until hovering a bar');
    assert.ok(header.includes('cf-cb-seg') && header.includes('cf-dash-hero-title'), 'Header pairs DM Serif Display title with sliding segmented series toggle');
  });

  it('6. Floating header uses Liquid Glass CrestFlow logo, expandable Search pill, Trophy StreakBadge, Bell, and Issue Invoice G2 bubbles', () => {
    const header = fs.readFileSync(path.join(ROOT, 'src/components/GlobalHeader.tsx'), 'utf8');
    const searchPill = fs.readFileSync(path.join(ROOT, 'src/components/header/ExpandableSearchPill.tsx'), 'utf8');
    const streak = fs.readFileSync(path.join(ROOT, 'src/components/header/JourneyStatusPopover.tsx'), 'utf8');
    const topCss = fs.readFileSync(path.join(ROOT, 'src/components/header/floating-top-bar.css'), 'utf8');

    assert.ok(header.includes('bg-transparent') && !header.includes('sticky top-0') && !header.includes('border-b border-border-default'), 'Header must float transparently without sticky lock or bottom border strip');
    assert.ok(header.includes('<Logo') && header.includes('<BrandWordmark') && header.includes('cf-top-logo-pill') && header.includes('CrestFlow') && header.includes('ExpandableSearchPill') && header.includes('NotificationBellPopover'), 'Header integrates CrestFlow Logo lockup inside a floating G2 cf-top-logo-pill alongside Search pill and Bell');
    assert.ok(header.includes('Issue Invoice') && header.includes('handleIssueInvoice'), 'Header renders floating Issue Invoice G2 pill');
    assert.ok(searchPill.includes('isExpanded') && searchPill.includes('useReducedMotion'), 'Search pill expands smoothly with reduced-motion support');
    assert.ok(streak.includes('StreakBadge') && streak.includes('cf-top-bubble'), 'Streak badge uses Trophy StreakBadge and G2 floating bubble styling');
    assert.ok(header.includes('w-full max-w-7xl') && header.includes('justify-end'), 'Header aligns floating action controls flush with dashboard bubble grid');
    assert.ok(topCss.includes('corner-shape: superellipse(1.5)') && topCss.includes('border: 0'), 'Floating top controls use borderless G2 superellipse curvature');

    const shell = fs.readFileSync(path.join(ROOT, 'src/components/layout/WorkspaceShell.tsx'), 'utf8');
    const hook = fs.readFileSync(path.join(ROOT, 'src/hooks/useGsapScrollSmoother.ts'), 'utf8');
    assert.ok(shell.includes('useGsapScrollSmoother') && shell.includes('id="smooth-wrapper"') && shell.includes('id="smooth-content"'), 'WorkspaceShell uses GSAP ScrollSmoother across entire workspace');
    assert.ok(hook.includes('ScrollSmoother.create') && hook.includes('ResizeObserver') && hook.includes('prefers-reduced-motion: reduce'), 'GSAP ScrollSmoother hook syncs dynamic heights and respects reduced-motion');
  });

  it('7. Dynamic JS viewportScale scales desktop root zoom proportionally without altering mobile screens', () => {
    const mobile = computeViewportScale(390, 844);
    assert.strictEqual(mobile.isScaled, false);
    assert.strictEqual(mobile.scale, 1);

    const laptop = computeViewportScale(1280, 720);
    assert.strictEqual(laptop.isScaled, true);
    assert.ok(laptop.scale >= 0.86 && laptop.scale <= 1.0);

    const fhd = computeViewportScale(1920, 1080);
    assert.strictEqual(fhd.isScaled, true);
    assert.ok(fhd.scale > 1.25 && fhd.rootFontPx > 20);

    const qhd = computeViewportScale(2560, 1440);
    assert.ok(qhd.scale > 1.65 && qhd.scale <= 1.85);

    const headerSrc = fs.readFileSync(path.join(ROOT, 'src/components/GlobalHeader.tsx'), 'utf8');
    assert.ok(headerSrc.includes('useViewportScale('), 'Workspace header must activate useViewportScale');
  });
});
