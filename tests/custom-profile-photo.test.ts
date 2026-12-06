import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  decodeBase64ToBytes,
  isCustomUploadedPhoto,
  parseImageDataUrl,
  resolveUserAvatarUrl,
} from '../src/shared/avatarUtils';
import { injectPersonalizedOnboardingMeta } from '../worker/onboardingMeta';

const SAMPLE_JPEG_DATA_URL = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA==';
const GOOGLE_PHOTO_URL = 'https://lh3.googleusercontent.com/a/ACg8ocExample=s96-c';

test('resolveUserAvatarUrl prioritizes custom uploaded photo over Google mail photo and falls back cleanly', () => {
  assert.equal(resolveUserAvatarUrl(SAMPLE_JPEG_DATA_URL, GOOGLE_PHOTO_URL), SAMPLE_JPEG_DATA_URL);
  assert.equal(resolveUserAvatarUrl('', GOOGLE_PHOTO_URL), GOOGLE_PHOTO_URL);
  assert.equal(resolveUserAvatarUrl(undefined, GOOGLE_PHOTO_URL), GOOGLE_PHOTO_URL);
  assert.equal(resolveUserAvatarUrl('', ''), undefined);
});

test('isCustomUploadedPhoto and parseImageDataUrl distinguish uploaded data URLs from Google account URLs', () => {
  assert.equal(isCustomUploadedPhoto(SAMPLE_JPEG_DATA_URL), true);
  assert.equal(isCustomUploadedPhoto(GOOGLE_PHOTO_URL), false);
  assert.equal(isCustomUploadedPhoto('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='), false);

  const parsed = parseImageDataUrl(SAMPLE_JPEG_DATA_URL);
  assert.ok(parsed);
  assert.equal(parsed.mimeType, 'image/jpeg');
  assert.ok(decodeBase64ToBytes(parsed.base64).byteLength > 0);
});

test('injectPersonalizedOnboardingMeta uses custom avatar HTTPS endpoint when custom photo is uploaded', () => {
  const indexHtml = fs.readFileSync('index.html', 'utf8');
  const html = injectPersonalizedOnboardingMeta(
    indexHtml,
    {
      userId: 'u1',
      username: 'maya',
      name: 'Maya Ortiz',
      professionalTitle: 'Video Editor',
      headline: 'High-retention YouTube storytelling',
      photoURL: SAMPLE_JPEG_DATA_URL,
      isPublished: true,
      updatedAt: 1735000000000,
    },
    'https://crestflow.space/portfolio/abc123def4567890',
    'abc123def4567890',
  );

  const expectedAvatarUrl = 'https://crestflow.space/api/public/portfolio/abc123def4567890/avatar?v=1735000000000';
  assert.match(html, new RegExp(`<meta property="og:image" content="${expectedAvatarUrl.replace('?', '\\?')}" />`));
  assert.match(html, new RegExp(`<meta property="og:image:secure_url" content="${expectedAvatarUrl.replace('?', '\\?')}" />`));
  assert.match(html, /<meta property="og:image:type" content="image\/jpeg" \/>/);
  assert.match(html, /<meta property="og:image:width" content="400" \/>/);
  assert.match(html, /<meta property="og:image:height" content="400" \/>/);
  assert.match(html, new RegExp(`<meta name="twitter:image" content="${expectedAvatarUrl.replace('?', '\\?')}" />`));
});

test('injectPersonalizedOnboardingMeta falls back to CrestFlow brand icon when no custom picture is uploaded', () => {
  const indexHtml = fs.readFileSync('index.html', 'utf8');
  const htmlWithGooglePhotoOnly = injectPersonalizedOnboardingMeta(
    indexHtml,
    {
      userId: 'u1',
      username: 'maya',
      name: 'Maya Ortiz',
      photoURL: GOOGLE_PHOTO_URL,
      isPublished: true,
      updatedAt: 1735000000000,
    },
    'https://crestflow.space/portfolio/abc123def4567890',
    'abc123def4567890',
  );

  assert.match(htmlWithGooglePhotoOnly, /<meta property="og:image" content="https:\/\/crestflow\.space\/app_logo_icon\.png" \/>/);
  assert.match(htmlWithGooglePhotoOnly, /<meta property="og:image:type" content="image\/png" \/>/);
  assert.match(htmlWithGooglePhotoOnly, /<meta property="og:image:width" content="512" \/>/);
  assert.match(htmlWithGooglePhotoOnly, /<meta name="twitter:image" content="https:\/\/crestflow\.space\/app_logo_icon\.png" \/>/);
});

test('ProfileAvatarUploader does not permanently hide avatar behind an opaque overlay', () => {
  const uploaderSrc = fs.readFileSync('src/components/profile/ProfileAvatarUploader.tsx', 'utf8');
  assert.match(uploaderSrc, /opacity-0 group-hover:opacity-100/);
  assert.doesNotMatch(uploaderSrc, /text-accent-critical-critical/);
});

test('SidebarProfileFooter and GlobalHeader resolve custom profile photo before Google auth photo', () => {
  const sidebarSrc = fs.readFileSync('src/components/layout/SidebarProfileFooter.tsx', 'utf8');
  const headerSrc = fs.readFileSync('src/components/GlobalHeader.tsx', 'utf8');
  assert.match(sidebarSrc, /resolveUserAvatarUrl\(profile\?\.photoURL,\s*user\?\.photoURL\)/);
  assert.match(headerSrc, /resolveUserAvatarUrl\(profile\?\.photoURL,\s*user\?\.photoURL\)/);
});
