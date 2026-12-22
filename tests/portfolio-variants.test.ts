import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PORTFOLIO_VARIANT_OPTIONS,
  resolvePortfolioCategory,
  resolveVariantFromSlug,
} from '../src/components/portfolio/variants/portfolioCategoryResolver';
import { DEV_PORTFOLIO_BUNDLES } from '../src/components/portfolio/variants/devPortfolioSamples';

describe('Category Portfolio Test Pages Suite', () => {
  it('defines distinct portfolio options for all 5 onboarding categories', () => {
    assert.equal(PORTFOLIO_VARIANT_OPTIONS.length, 5);
    const slugs = PORTFOLIO_VARIANT_OPTIONS.map((opt) => opt.slug);
    assert.deepEqual(slugs, ['video', 'design', 'code', 'studio', 'other']);
  });

  it('resolves slugs and role titles to the right category', () => {
    assert.equal(resolvePortfolioCategory('Video Editor'), 'video');
    assert.equal(resolvePortfolioCategory('UI/UX Designer'), 'design');
    assert.equal(resolvePortfolioCategory('Full-Stack Web Developer'), 'code');
    assert.equal(resolvePortfolioCategory('Brand Strategy & Copy'), 'studio');
    assert.equal(resolvePortfolioCategory('Creative Technologist'), 'unicorn');

    assert.equal(resolveVariantFromSlug('video').categoryId, 'video');
    assert.equal(resolveVariantFromSlug('design').categoryId, 'design');
    assert.equal(resolveVariantFromSlug('code').categoryId, 'code');
    assert.equal(resolveVariantFromSlug('studio').categoryId, 'studio');
    assert.equal(resolveVariantFromSlug('other').categoryId, 'unicorn');
    assert.equal(resolveVariantFromSlug('unicorn').slug, 'other');
  });

  it('provides sample bundles with works, hero KPIs, and packages for every category', () => {
    for (const opt of PORTFOLIO_VARIANT_OPTIONS) {
      const bundle = DEV_PORTFOLIO_BUNDLES[opt.categoryId];
      assert.ok(bundle, `Missing bundle for ${opt.categoryId}`);
      assert.ok(bundle.response.profile.name.length > 0);
      assert.ok(bundle.response.works.length >= 3, `Expected >=3 works for ${opt.categoryId}`);
      assert.equal(bundle.extra.heroKpis.length, 3);
      assert.equal(bundle.extra.packages.length, 3);
    }
  });
});
