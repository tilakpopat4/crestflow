import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { classifyLinkTarget, parseSafePublicUrl } from '../src/shared/linkPreview';

describe('Link Preview URL Validation & Classification', () => {
  it('blocks private, loopback, metadata, and non-http(s) URLs (SSRF protection)', () => {
    const blocked = [
      'http://localhost:3000/secret',
      'http://127.0.0.1:8080',
      'http://169.254.169.254/latest/meta-data/',
      'http://10.0.0.1/admin',
      'http://192.168.1.1',
      'http://172.16.0.10',
      'http://[::1]/',
      'file:///etc/passwd',
      'javascript:alert(1)',
    ];
    for (const u of blocked) {
      assert.equal(parseSafePublicUrl(u), null, `Expected SSRF block for ${u}`);
    }
  });

  it('classifies websites, PDFs, Google Docs/Sheets/Slides, Figma, images, and videos cleanly', () => {
    assert.equal(classifyLinkTarget('https://example.com/landing').kind, 'website');
    assert.equal(classifyLinkTarget('https://acme.com/brief.pdf').kind, 'pdf');
    assert.equal(
      classifyLinkTarget('https://docs.google.com/document/d/abc123_XYZ/edit').embedUrl,
      'https://docs.google.com/document/d/abc123_XYZ/preview',
    );
    assert.equal(classifyLinkTarget('https://docs.google.com/spreadsheets/d/sheet123/edit').kind, 'sheet');
    assert.equal(classifyLinkTarget('https://docs.google.com/presentation/d/deck123/edit').kind, 'slide');
    assert.equal(classifyLinkTarget('https://www.figma.com/file/xyz/Design-System').kind, 'design');
    assert.equal(classifyLinkTarget('https://cdn.example.com/hero.webp').kind, 'image');
    assert.equal(classifyLinkTarget('https://youtu.be/dQw4w9WgXcQ').kind, 'video');
  });
});
