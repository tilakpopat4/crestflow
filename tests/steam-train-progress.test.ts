import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { PALETTE, CSS_PALETTE } from '../src/lib/steam-train-progress/palette.js';
import { createMotionState } from '../src/lib/steam-train-progress/motionController.js';

const ROOT = process.cwd();
const ALLOWED_HEX = new Set(['#000000', '#1A1A1A', '#404040', '#808080', '#BFBFBF', '#FFFFFF']);

describe('SteamTrainProgress Three.js Onboarding Module', () => {
  it('enforces the exact 6-shade monochrome palette and <=300-line file rule', () => {
    assert.deepEqual(Object.values(CSS_PALETTE), [...ALLOWED_HEX]);
    assert.deepEqual(Object.values(PALETTE), [0x000000, 0x1a1a1a, 0x404040, 0x808080, 0xbfbfbf, 0xffffff]);

    const pkgDirs = [
      path.join(ROOT, 'src', 'lib', 'steam-train-progress'),
      path.join(ROOT, 'src', 'lib', 'gsap-train-progress'),
    ];
    const htmlFiles = ['train-demo.html', 'gsap-train-demo.html', 'train-compare.html'];
    const targets = [...htmlFiles.map((f) => path.join(ROOT, f))];

    for (const dir of pkgDirs) {
      const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js'));
      assert.ok(files.length >= 4);
      for (const file of files) targets.push(path.join(dir, file));
    }

    for (const fullPath of targets) {
      const label = path.relative(ROOT, fullPath);
      const text = fs.readFileSync(fullPath, 'utf8');
      const lines = text.split(/\r?\n/).length;
      assert.ok(lines <= 300, `${label} exceeds 300 lines (${lines})`);

      const hexMatches = text.match(/#[0-9A-Fa-f]{6}\b/g) || [];
      for (const hex of hexMatches) {
        assert.ok(ALLOWED_HEX.has(hex.toUpperCase()), `Disallowed color ${hex} in ${label}`);
      }
    }
  });

  it('completes a single step smoothly in ~1.2s without overshoot or backward jumps', () => {
    const motion = createMotionState(4);
    motion.resetAt(-6);
    motion.queueNextStep(-2);

    let arrivedStep = 0;
    const positions = [];
    for (let i = 0; i < 75; i += 1) {
      motion.advance(1 / 60, {
        onStationArrived: (s) => { arrivedStep = s; },
        onExitBegin: () => {},
        onStartFade: () => {},
        onFadeProgress: () => {},
        onExitComplete: () => {},
      });
      positions.push(motion.state.currentX);
    }

    assert.equal(arrivedStep, 1);
    assert.equal(motion.state.currentX, -2);
    assert.ok(Math.abs(motion.state.distanceTravelled - 4) < 0.01);
    for (let i = 1; i < positions.length; i += 1) {
      assert.ok(positions[i] >= positions[i - 1] - 1e-9, 'Train moved backwards during step travel');
    }
  });

  it('blends rapid repeated step triggers monotonically without glitching and exits under 2s', () => {
    const motion = createMotionState(4);
    motion.resetAt(-6);

    motion.queueNextStep(-2);
    for (let i = 0; i < 15; i += 1) {
      motion.advance(1 / 60, {
        onStationArrived: () => {},
        onExitBegin: () => {},
        onStartFade: () => {},
        onFadeProgress: () => {},
        onExitComplete: () => {},
      });
    }
    const midX = motion.state.currentX;
    assert.ok(midX > -6 && midX < -2);

    // Rapid repeated clicks while still in flight
    motion.queueNextStep(2);
    motion.queueNextStep(6);
    motion.queueNextStep(10);

    let prevX = motion.state.currentX;
    let exitBegan = false;
    let exitCompleted = false;
    let exitElapsedTime = 0;

    for (let i = 0; i < 240; i += 1) {
      const dt = 1 / 60;
      if (exitBegan && !exitCompleted) exitElapsedTime += dt;
      motion.advance(dt, {
        onStationArrived: () => {},
        onExitBegin: () => { exitBegan = true; },
        onStartFade: () => {},
        onFadeProgress: () => {},
        onExitComplete: () => { exitCompleted = true; },
      });
      assert.ok(motion.state.currentX >= prevX - 1e-9, 'Rapid clicks caused backwards glitch');
      prevX = motion.state.currentX;
      if (exitCompleted) break;
    }

    assert.equal(exitBegan, true);
    assert.equal(exitCompleted, true);
    assert.ok(exitElapsedTime < 2.0, `Exit exceeded 2s budget (${exitElapsedTime.toFixed(2)}s)`);
    assert.ok(motion.state.currentX > 12, 'Train must clear right screen boundary before fade finishes');
  });

  it('keeps train aligned on its station across window resizes', () => {
    const motion = createMotionState(4);
    motion.resetAt(-4);
    motion.queueNextStep(0);
    for (let i = 0; i < 80; i += 1) {
      motion.advance(1 / 60, {
        onStationArrived: () => {},
        onExitBegin: () => {},
        onStartFade: () => {},
        onFadeProgress: () => {},
        onExitComplete: () => {},
      });
    }
    assert.equal(motion.state.currentX, 0);

    motion.remapOnResize(-4, 12, -2, 6, 0, 16);
    assert.equal(motion.state.currentX, 0);
    assert.equal(motion.state.worldWidth, 16);
  });
});
