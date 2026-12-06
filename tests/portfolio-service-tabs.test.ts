import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPortfolioServiceTabs,
  getAvailableServiceOptions,
} from '../src/shared/portfolioServiceTabs';
import { PortfolioServiceItem, PortfolioWorkItem } from '../src/types/portfolio';

const makeWork = (id: string, category: string, order: number): PortfolioWorkItem => ({
  id,
  userId: 'u1',
  title: `Work ${id}`,
  category,
  year: '2026',
  description: '',
  mediaType: 'youtube',
  mediaUrl: 'https://youtu.be/dQw4w9WgXcQ',
  embedUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  thumbnailUrl: 'https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
  isPortrait: false,
  featured: false,
  status: 'published',
  order,
  createdAt: 1,
  updatedAt: 1,
});

describe('Portfolio service-based tabs', () => {
  const services: PortfolioServiceItem[] = [
    { id: 's1', name: 'Reels Editing', startingPriceInr: 1500 },
    { id: 's2', name: 'Thumbnail Design', startingPriceInr: 500 },
    { id: 's3', name: 'YouTube Long-Form', startingPriceInr: 4000 },
  ];

  it('orders tabs to match the freelancer services and hides empty services', () => {
    const works = [
      makeWork('w1', 'YouTube Long-Form', 1),
      makeWork('w2', 'reels editing', 0),
      makeWork('w3', 'Reels Editing', 2),
    ];

    const tabs = buildPortfolioServiceTabs(services, works);
    assert.deepEqual(
      tabs.map((t) => ({ label: t.label, count: t.works.length })),
      [
        { label: 'Reels Editing', count: 2 },
        { label: 'YouTube Long-Form', count: 1 },
      ],
    );
    assert.deepEqual(
      tabs[0].works.map((w) => w.id),
      ['w2', 'w3'],
    );
  });

  it('appends legacy unmatched work categories so published samples are never hidden', () => {
    const works = [
      makeWork('w1', 'Legacy Motion', 0),
      makeWork('w2', 'Thumbnail Design', 1),
    ];

    const tabs = buildPortfolioServiceTabs(services, works);
    assert.deepEqual(
      tabs.map((t) => t.label),
      ['Thumbnail Design', 'Legacy Motion'],
    );
  });

  it('returns deduplicated service options and preserves an older category while editing', () => {
    const options = getAvailableServiceOptions(
      [
        { id: 's1', name: 'Reels Editing' },
        { id: 's2', name: 'reels editing' },
        { id: 's3', name: 'Motion Graphics' },
      ],
      'Old Category',
    );
    assert.deepEqual(options, ['Reels Editing', 'Motion Graphics', 'Old Category']);
  });
});
