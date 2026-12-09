import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();

test('all web, PWA, link preview, Electron, and Android icon assets exist with exact target dimensions', async () => {
  const expectedPngs: Array<[string, number]> = [
    ['public/favicon-16x16.png', 16],
    ['public/favicon-32x32.png', 32],
    ['public/favicon-48x48.png', 48],
    ['public/favicon.png', 64],
    ['public/favicon-96x96.png', 96],
    ['public/apple-touch-icon.png', 180],
    ['public/icon-192.png', 192],
    ['public/icon-512.png', 512],
    ['public/app_logo_icon.png', 512],
    ['build/icon.png', 512],
    ['android/app/src/main/res/mipmap-mdpi/ic_launcher.png', 48],
    ['android/app/src/main/res/mipmap-mdpi/ic_launcher_round.png', 48],
    ['android/app/src/main/res/mipmap-mdpi/ic_launcher_foreground.png', 108],
    ['android/app/src/main/res/mipmap-hdpi/ic_launcher.png', 72],
    ['android/app/src/main/res/mipmap-hdpi/ic_launcher_round.png', 72],
    ['android/app/src/main/res/mipmap-hdpi/ic_launcher_foreground.png', 162],
    ['android/app/src/main/res/mipmap-xhdpi/ic_launcher.png', 96],
    ['android/app/src/main/res/mipmap-xhdpi/ic_launcher_round.png', 96],
    ['android/app/src/main/res/mipmap-xhdpi/ic_launcher_foreground.png', 216],
    ['android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png', 144],
    ['android/app/src/main/res/mipmap-xxhdpi/ic_launcher_round.png', 144],
    ['android/app/src/main/res/mipmap-xxhdpi/ic_launcher_foreground.png', 324],
    ['android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png', 192],
    ['android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png', 192],
    ['android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png', 432],
  ];

  for (const [relPath, size] of expectedPngs) {
    const absPath = path.join(ROOT, relPath);
    assert.ok(fs.existsSync(absPath), `Missing icon file: ${relPath}`);
    const meta = await sharp(absPath).metadata();
    assert.equal(meta.width, size, `${relPath} width expected ${size}`);
    assert.equal(meta.height, size, `${relPath} height expected ${size}`);
  }

  for (const icoPath of ['public/favicon.ico', 'build/icon.ico']) {
    const buf = fs.readFileSync(path.join(ROOT, icoPath));
    // ICO magic header: 00 00 01 00
    assert.equal(buf[0], 0);
    assert.equal(buf[1], 0);
    assert.equal(buf[2], 1);
    assert.equal(buf[3], 0);
    const frameCount = buf.readUInt16LE(4);
    assert.ok(frameCount >= 4, `${icoPath} must embed multiple resolutions (found ${frameCount})`);
  }
});

test('vector icons and preview logo apply subtle professional corner rounding on #1F1F1F CrestFlow mark', async () => {
  for (const relPath of ['public/favicon.svg', 'public/icon.svg']) {
    const svg = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
    assert.ok(svg.includes('fill="#1F1F1F"'), `${relPath} must use #1F1F1F dark background`);
    assert.ok(svg.includes('rx="180"'), `${relPath} must have subtle rounded corners`);
    assert.ok(svg.includes('fill="#FFFFFF"'), `${relPath} must render white CrestFlow mark`);
    assert.ok(!svg.includes('<circle cx="500"'), `${relPath} must not contain legacy clapperboard icon`);
    assert.ok(!svg.includes('stroke:#616161'), `${relPath} must not contain legacy rounded border frame`);
  }

  const raw = await sharp(path.join(ROOT, 'public/app_logo_icon.png')).raw().toBuffer({ resolveWithObject: true });
  assert.equal(raw.data[3], 0, 'Preview logo outer corner must be transparent for clean rounded edges');
  const centerIdx = (Math.floor(raw.info.height / 2) * raw.info.width + Math.floor(raw.info.width / 2)) * raw.info.channels;
  assert.equal(raw.data[centerIdx + 3], 255, 'Preview logo center must be opaque');
});

test('index.html, manifest, service worker, and Android background use updated icon cache version and #1F1F1F', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(!indexHtml.includes('20261118'), 'index.html must not keep stale 20261118 icon cache version');
  assert.ok(indexHtml.includes('/favicon.svg?v=20261209-2'));
  assert.ok(indexHtml.includes('/favicon.ico?v=20261209-2'));
  assert.ok(indexHtml.includes('/apple-touch-icon.png?v=20261209-2'));
  assert.ok(indexHtml.includes('https://crestflow.space/app_logo_icon.png?v=20261209-2'));

  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/manifest.json'), 'utf8'));
  assert.equal(manifest.background_color, '#1f1f1f');
  assert.ok(manifest.icons.every((icon: { src: string }) => icon.src.includes('v=20261209-2')));

  const sw = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
  assert.ok(sw.includes("CACHE_NAME = 'crestflow-pwa-v4'"));

  const androidBg = fs.readFileSync(
    path.join(ROOT, 'android/app/src/main/res/values/ic_launcher_background.xml'),
    'utf8',
  );
  assert.ok(androidBg.includes('#1F1F1F'));
});
