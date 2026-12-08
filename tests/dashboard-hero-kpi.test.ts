import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

describe('Dashboard Element 1: Hero Header & G2 KPI Cards Suite', () => {
  const files = [
    'src/components/DashboardTab.tsx',
    'src/components/dashboard/DashboardOverviewHero.tsx',
    'src/components/dashboard/DashboardKpiGrid.tsx',
    'src/components/dashboard/dashboard-hero-kpi.css',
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

  it('3. Integrates Fernly RiseHeading + ArrowUpRight triggers and ObsidianUI slot-reel Digits animation', () => {
    const hero = fs.readFileSync(path.join(ROOT, 'src/components/dashboard/DashboardOverviewHero.tsx'), 'utf8');
    const kpi = fs.readFileSync(path.join(ROOT, 'src/components/dashboard/DashboardKpiGrid.tsx'), 'utf8');
    const num = fs.readFileSync(path.join(ROOT, 'src/components/ui/number-animation.tsx'), 'utf8');

    assert.ok(hero.includes('RiseHeading') && hero.includes('useReducedMotion'), 'Hero must animate heading safely');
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

  it('5. Minimalist Revenue chart strips extra footer/toggle chrome and animates on click', () => {
    const chart = fs.readFileSync(path.join(ROOT, 'src/components/dashboard/RevenueComparisonChart.tsx'), 'utf8');
    const header = fs.readFileSync(path.join(ROOT, 'src/components/dashboard/RevenueChartHeader.tsx'), 'utf8');

    assert.ok(!chart.includes('View table') && !chart.includes('Net of refunds'), 'Redundant chart footer chrome removed');
    assert.ok(!chart.includes('formatCompact('), 'Y-axis currency tick labels removed to match Fernly minimal bars');
    assert.ok(!header.includes('Series shown'), 'Redundant toggle buttons removed from header');
    assert.ok(chart.includes('handleBarClick') && chart.includes('handleReplay'), 'Bars and header animate on click');
  });
});
