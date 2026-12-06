import { PortfolioServiceItem, PortfolioWorkItem } from '../types/portfolio';

export interface PortfolioServiceTab {
  key: string;
  label: string;
  startingPriceInr?: number;
  works: PortfolioWorkItem[];
}

/**
 * Normalizes a service or category name for reliable case-insensitive matching.
 */
export function normalizeServiceKey(label: string | undefined | null): string {
  return String(label || '').trim().toLowerCase();
}

/**
 * Builds ordered, non-empty service tabs for the public portfolio.
 * Follows the freelancer's listed services order, hides services with zero samples,
 * and appends any legacy unmatched categories at the end so existing works stay visible.
 */
export function buildPortfolioServiceTabs(
  services: PortfolioServiceItem[],
  works: PortfolioWorkItem[],
): PortfolioServiceTab[] {
  const sortedWorks = [...works].sort((a, b) => a.order - b.order);
  const matchedWorkIds = new Set<string>();
  const tabs: PortfolioServiceTab[] = [];
  const seenServiceKeys = new Set<string>();

  for (const svc of services) {
    const label = svc.name?.trim();
    if (!label) continue;
    const key = normalizeServiceKey(label);
    if (seenServiceKeys.has(key)) continue;
    seenServiceKeys.add(key);

    const matchingWorks = sortedWorks.filter((w) => {
      if (matchedWorkIds.has(w.id)) return false;
      return normalizeServiceKey(w.category) === key;
    });

    if (matchingWorks.length === 0) continue;

    for (const w of matchingWorks) matchedWorkIds.add(w.id);
    tabs.push({
      key,
      label,
      startingPriceInr: svc.startingPriceInr,
      works: matchingWorks,
    });
  }

  const fallbackGroups = new Map<string, PortfolioServiceTab>();
  for (const work of sortedWorks) {
    if (matchedWorkIds.has(work.id)) continue;
    const label = work.category?.trim() || 'Other Work';
    const key = normalizeServiceKey(label) || 'other-work';
    const existing = fallbackGroups.get(key);
    if (existing) {
      existing.works.push(work);
    } else {
      fallbackGroups.set(key, { key, label, works: [work] });
    }
  }

  return [...tabs, ...fallbackGroups.values()];
}

/**
 * Returns deduplicated service names for the editor dropdown, preserving an
 * existing work's legacy category while editing so it is never silently lost.
 */
export function getAvailableServiceOptions(
  services: PortfolioServiceItem[],
  currentValue?: string,
): string[] {
  const options: string[] = [];
  const seen = new Set<string>();

  for (const svc of services) {
    const label = svc.name?.trim();
    if (!label) continue;
    const key = normalizeServiceKey(label);
    if (seen.has(key)) continue;
    seen.add(key);
    options.push(label);
  }

  const trimmedCurrent = currentValue?.trim();
  if (trimmedCurrent && !seen.has(normalizeServiceKey(trimmedCurrent))) {
    options.push(trimmedCurrent);
  }

  return options;
}
