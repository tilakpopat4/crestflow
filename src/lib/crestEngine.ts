/**
 * crestEngine — Automatic Portfolio Assembly, Skill-Icon Resolution & Preview Optimization Engine.
 * Connects a creator's dashboard profile, board clients, sample works, skills, and quotes
 * directly to the live portfolio renderer (VideoPortfolioLayout & future category layouts).
 */

import type { Client } from '../types';
import type {
  PortfolioCategorySlug,
  PortfolioClientEntry,
  PortfolioWorkItem,
  PublicPortfolioProfile,
} from '../types/portfolio';
import {
  SKILL_ICON_REGISTRY,
  resolveSkillIcon,
  type SkillIconDefinition,
} from './skillIcons';
import { resolvePortfolioCategory } from '../components/portfolio/variants/portfolioCategoryResolver';
import { buildPreviousClientsFromWorks, type HeroClientCard } from '../components/ui/hero-clients-swiper';
import { resolveCardThumbnailCandidates } from '../components/portfolio/portfolioMediaHelpers';
import { warmPortfolioVideoBuffers } from '../components/portfolio/portfolioFrameCache';

export const DEFAULT_HERO_HASHTAGS = [
  '#Innovator',
  '#Storyteller',
  '#Filmmaker',
  '#VisualCraft',
  '#Editor',
] as const;

export interface ResolvedEngineSkill {
  id: string;
  label: string;
  src?: string;
  bg?: string;
  fullBleed?: boolean;
  matched: boolean;
  source: 'thesvg' | 'skill-icons' | 'fallback';
}

export type HeroRightMode =
  | {
      mode: 'clients';
      source: 'custom' | 'works' | 'board';
      clients: HeroClientCard[];
      hashtags: string[];
    }
  | {
      mode: 'quote';
      quote: string;
      author: string;
    };

export interface SkillCatalogSuggestion {
  label: string;
  src: string;
  bg?: string;
  fullBleed?: boolean;
  source: 'thesvg' | 'skill-icons';
}

const FIRST_CLIENT_HASHTAG = '#PreviousWork';
const SKILL_ICONS_BACKUP_FILES = new Set(['ableton.svg']);

function inferIconSource(def: SkillIconDefinition): 'thesvg' | 'skill-icons' {
  const filename = def.src.split('?')[0].split('/').pop() || '';
  return SKILL_ICONS_BACKUP_FILES.has(filename) ? 'skill-icons' : 'thesvg';
}

function titleCaseSkill(raw: string): string {
  return raw
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/**
 * Resolves a list of free-text skill/tool names into crisp local SVG icons from
 * `glincker/thesvg` (primary) and `tandpfun/skill-icons` (backup).
 */
export function resolveEngineSkills(
  skills: string[],
  fallbackSkills: string[] = [],
): ResolvedEngineSkill[] {
  const sourceList = skills.length > 0 ? skills : fallbackSkills;
  const seen = new Set<string>();
  const out: ResolvedEngineSkill[] = [];

  for (const raw of sourceList) {
    const label = raw.trim();
    if (!label) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const matched = resolveSkillIcon(label);
    out.push({
      id: key.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `skill-${out.length}`,
      label,
      src: matched?.src,
      bg: matched?.bg,
      fullBleed: matched?.fullBleed,
      matched: Boolean(matched),
      source: matched ? inferIconSource(matched) : 'fallback',
    });
  }

  return out;
}

/**
 * Searches the local `thesvg` / `skill-icons` registry to power live skill autocomplete
 * and instant icon matching inside the dashboard portfolio editor.
 */
export function searchSkillCatalog(query: string, limit = 10): SkillCatalogSuggestion[] {
  const q = query.trim().toLowerCase();
  const matches: SkillCatalogSuggestion[] = [];

  for (const def of SKILL_ICON_REGISTRY) {
    const primaryLabel = titleCaseSkill(def.aliases[0] || '');
    if (!primaryLabel) continue;
    const isMatch =
      !q ||
      def.aliases.some((alias) => alias.includes(q)) ||
      primaryLabel.toLowerCase().includes(q);
    if (!isMatch) continue;
    matches.push({
      label: primaryLabel,
      src: def.src,
      bg: def.bg,
      fullBleed: def.fullBleed,
      source: inferIconSource(def),
    });
    if (matches.length >= limit) break;
  }

  return matches;
}

/**
 * Converts user-selected or dashboard-board clients into HeroClientCard slots.
 */
function buildCardsFromClientEntries(
  entries: PortfolioClientEntry[],
  middleHashtags: string[],
): HeroClientCard[] {
  return entries
    .filter((entry) => entry.name.trim().length > 0)
    .map((entry, idx) => {
      const name = entry.name.trim();
      const hashtag =
        idx === 0
          ? FIRST_CLIENT_HASHTAG
          : middleHashtags[(idx - 1) % middleHashtags.length] || '#Creator';
      return {
        id: entry.id || `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${idx}`,
        name,
        subtitle: entry.subtitle?.trim() || 'Client Project',
        workSummary: entry.workSummary?.trim() || 'Creative Production',
        initial: name.charAt(0).toUpperCase(),
        hashtag,
      };
    });
}

/**
 * Converts dashboard board `Client` records directly into `PortfolioClientEntry` items.
 */
export function mapBoardClientsToPortfolioClients(boardClients: Client[]): PortfolioClientEntry[] {
  return boardClients
    .filter((c) => c.name?.trim())
    .slice(0, 12)
    .map((c) => ({
      id: c.id,
      name: c.name.trim(),
      subtitle: c.clientFrom ? `Since ${c.clientFrom}` : 'Client',
      workSummary: c.workExperience?.trim() || 'Dashboard Client',
    }));
}

/**
 * Resolves the hero right-side showcase automatically:
 * 1. Explicit `profile.featuredClients` entered by the user
 * 2. Deduplicated previous clients inferred from `works` (`clientLabel` / titles)
 * 3. Optional `boardClients` pulled straight from the user's dashboard board
 * 4. If NONE exist, returns `{ mode: 'quote' }` so the creator's quote fills the space
 *    cleanly while keeping the portrait photo size consistent on phone and desktop.
 */
export function resolveHeroRightMode(params: {
  profile: PublicPortfolioProfile;
  works: PortfolioWorkItem[];
  boardClients?: PortfolioClientEntry[];
}): HeroRightMode {
  const { profile, works, boardClients = [] } = params;
  const customHashtags = (profile.hashtags || [])
    .map((tag) => tag.trim())
    .filter(Boolean);
  const middleHashtags = customHashtags.length > 0 ? customHashtags : [...DEFAULT_HERO_HASHTAGS];

  const customClients = (profile.featuredClients || []).filter((c) => c.name?.trim());
  if (customClients.length > 0) {
    return {
      mode: 'clients',
      source: 'custom',
      clients: buildCardsFromClientEntries(customClients, middleHashtags),
      hashtags: middleHashtags,
    };
  }

  const workClients = buildPreviousClientsFromWorks(works, middleHashtags);
  if (workClients.length > 0) {
    return {
      mode: 'clients',
      source: 'works',
      clients: workClients,
      hashtags: middleHashtags,
    };
  }

  const fallbackBoard = boardClients.filter((c) => c.name?.trim());
  if (fallbackBoard.length > 0) {
    return {
      mode: 'clients',
      source: 'board',
      clients: buildCardsFromClientEntries(fallbackBoard, middleHashtags),
      hashtags: middleHashtags,
    };
  }

  const quote =
    profile.heroQuote?.trim() ||
    profile.headline?.trim() ||
    'Every frame is a decision. How you tell the story is everything.';
  const author =
    profile.heroQuoteAuthor?.trim() ||
    (profile.heroQuote?.trim() ? profile.name : profile.name);

  return {
    mode: 'quote',
    quote,
    author,
  };
}

/**
 * Resolves which CrestFlow portfolio layout engine renders a user's public portfolio.
 */
export function resolveCrestEngineLayout(profile: Pick<PublicPortfolioProfile, 'portfolioCategory' | 'jobTitle'>): PortfolioCategorySlug {
  if (profile.portfolioCategory) return profile.portfolioCategory;
  return resolvePortfolioCategory(profile.jobTitle);
}

/**
 * Splits published works into video items and image items and provides optimized poster tiers.
 */
export function partitionPortfolioWorks(works: PortfolioWorkItem[]): {
  videoWorks: PortfolioWorkItem[];
  imageWorks: PortfolioWorkItem[];
} {
  const videoWorks: PortfolioWorkItem[] = [];
  const imageWorks: PortfolioWorkItem[] = [];
  for (const work of works) {
    if (work.mediaType === 'image') {
      imageWorks.push(work);
    } else if ((work.mediaType as string) !== 'link') {
      videoWorks.push(work);
    }
  }
  return { videoWorks, imageWorks };
}

/**
 * Returns primary & fallback poster URLs using the portfolio optimization pipeline.
 * Supports inline uploaded `data:image/...` URLs seamlessly without rewriting them.
 */
export function resolveOptimizedWorkPoster(
  rawUrl: string,
  preferSharp = true,
): [string, string] {
  if (!rawUrl) return ['', ''];
  if (rawUrl.startsWith('data:image/')) return [rawUrl, ''];
  return resolveCardThumbnailCandidates(rawUrl, preferSharp);
}

/**
 * Unified export namespace for crestEngine.
 */
export const crestEngine = {
  resolveSkills: resolveEngineSkills,
  searchSkills: searchSkillCatalog,
  resolveHeroRightMode,
  mapBoardClients: mapBoardClientsToPortfolioClients,
  resolveLayout: resolveCrestEngineLayout,
  partitionWorks: partitionPortfolioWorks,
  resolvePoster: resolveOptimizedWorkPoster,
  warmBuffers: warmPortfolioVideoBuffers,
} as const;
