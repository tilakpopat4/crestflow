import { test, describe } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

describe('Landing & SignIn Normal Background Suite', () => {
  test('1. SignInScreen uses normal Section 9 obsidian grid & radial glow background with no <video> or <iframe>', () => {
    const signInSource = fs.readFileSync(path.join(process.cwd(), 'src/components/auth/SignInScreen.tsx'), 'utf-8');

    assert.ok(!signInSource.includes('<video'), 'SignInScreen must NOT render a background <video>');
    assert.ok(!signInSource.includes('<iframe'), 'SignInScreen must NOT contain any <iframe>');
    assert.ok(!signInSource.includes('youtube.com'), 'SignInScreen must NOT contain any YouTube URLs or embeds');
    assert.ok(signInSource.includes('bg-bg-app'), 'Must render semantic bg-bg-app canvas');
  });
});
