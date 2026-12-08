import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

describe('Centered G2 Bubble Sidebar Suite', () => {
  it('1. Lives in shadcn /components/ui/ and obeys AGENTS.md <= 300 line limit', () => {
    const files = [
      'src/components/ui/bubble-dock-nav.tsx',
      'src/components/ui/use-dock-pill-motion.ts',
      'src/components/ui/bubble-dock-profile.tsx',
      'src/components/ui/bubble-dock-nav.css',
      'src/components/Sidebar.tsx',
    ];
    for (const rel of files) {
      const full = path.join(ROOT, rel);
      assert.ok(fs.existsSync(full), `${rel} must exist`);
      const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/).length;
      assert.ok(lines <= 300, `${rel} (${lines} lines) must remain <= 300 lines`);
    }
  });

  it('2. Floats centered with capsule background on dock only, no logo, G2 bubble curves, zero borders, and landing-page colors', () => {
    const css = fs.readFileSync(path.join(ROOT, 'src/components/ui/bubble-dock-nav.css'), 'utf8');
    const dock = fs.readFileSync(path.join(ROOT, 'src/components/ui/bubble-dock-nav.tsx'), 'utf8');
    const sidebar = fs.readFileSync(path.join(ROOT, 'src/components/Sidebar.tsx'), 'utf8');

    assert.match(dock, /fixed bottom-4 left-1\/2 -translate-x-1\/2/);
    assert.match(css, /\.cf-bubble-g2-dock[\s\S]*?background-color:\s*var\(--cf-dock-bg\)/);
    assert.match(css, /corner-shape:\s*superellipse/);
    assert.match(css, /corner-shape:\s*squircle/);
    assert.match(css, /border:\s*0/);
    assert.match(css, /#111111/);
    assert.equal(/\bLogo\b|BrandWordmark|BrandProLogo/.test(sidebar), false);
    assert.equal(/\bLogo\b/.test(dock), false);
  });

  it('3. Uses smooth continuous GPU hover spring, liquid clipPath active pill, and Radix Popover/Tooltip', () => {
    const dock = fs.readFileSync(path.join(ROOT, 'src/components/ui/bubble-dock-nav.tsx'), 'utf8');
    const motionHook = fs.readFileSync(path.join(ROOT, 'src/components/ui/use-dock-pill-motion.ts'), 'utf8');
    const profile = fs.readFileSync(path.join(ROOT, 'src/components/ui/bubble-dock-profile.tsx'), 'utf8');

    assert.match(motionHook, /HOVER_SPRING/);
    assert.match(motionHook, /useSpring\(rawHx,\s*HOVER_SPRING\)/);
    assert.match(dock, /clipPath/);
    assert.match(dock, /@radix-ui\/react-tooltip/);
    assert.match(profile, /@radix-ui\/react-popover/);
    assert.match(profile, /LAYER_SPRING/);
  });
});
