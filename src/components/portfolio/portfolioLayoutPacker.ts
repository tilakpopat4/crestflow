import { PortfolioWorkItem } from '../../types/portfolio';

export type WorkLayoutBlock =
  | {
      kind: 'bento';
      landscapes: [PortfolioWorkItem, PortfolioWorkItem];
      portrait: PortfolioWorkItem;
      portraitSide: 'left' | 'right';
    }
  | {
      kind: 'landscape_row';
      items: PortfolioWorkItem[];
    }
  | {
      kind: 'portrait_row';
      items: PortfolioWorkItem[];
    };

/**
 * Packs landscape (16:9) and portrait (9:16) portfolio items into zero-gap editorial rows.
 * Pairs 2 stacked landscapes (3 cols) with 1 tall portrait (2 cols) for a balanced 1.5x ratio.
 */
export function packPortfolioWorks(items: PortfolioWorkItem[]): WorkLayoutBlock[] {
  const landscapes = items.filter((w) => !w.isPortrait);
  const portraits = items.filter((w) => w.isPortrait);
  const blocks: WorkLayoutBlock[] = [];

  let li = 0;
  let pi = 0;
  let bentoIndex = 0;

  while (landscapes.length - li >= 2 && portraits.length - pi >= 1) {
    const remainingLandscapes = landscapes.length - li;
    const remainingPortraits = portraits.length - pi;
    // Lead with a clean 2-up landscape row when there are extra landscape pairs
    if (remainingLandscapes >= remainingPortraits * 2 + 2) {
      blocks.push({ kind: 'landscape_row', items: [landscapes[li], landscapes[li + 1]] });
      li += 2;
      continue;
    }

    blocks.push({
      kind: 'bento',
      landscapes: [landscapes[li], landscapes[li + 1]],
      portrait: portraits[pi],
      portraitSide: bentoIndex % 2 === 0 ? 'right' : 'left',
    });
    li += 2;
    pi += 1;
    bentoIndex += 1;
  }

  while (li < landscapes.length) {
    const pair = landscapes.slice(li, li + 2);
    blocks.push({ kind: 'landscape_row', items: pair });
    li += pair.length;
  }

  while (pi < portraits.length) {
    const row = portraits.slice(pi, pi + 3);
    blocks.push({ kind: 'portrait_row', items: row });
    pi += row.length;
  }

  return blocks;
}
