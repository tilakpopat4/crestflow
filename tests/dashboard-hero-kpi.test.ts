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
});
