import { siteConfig } from '../config/site';

export type IntroDeviceVariant = 'desktop' | 'mobile-portrait';

export interface IntroDeviceEnvironment {
  innerWidth: number;
  innerHeight: number;
  maxTouchPoints: number;
  userAgent: string;
  userAgentDataMobile?: boolean;
  matchMedia?: (query: string) => { matches: boolean };
}

const MOBILE_OR_TABLET_UA_RE =
  /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|Tablet/i;

/**
 * Reads the live browser environment safely (with SSR guards) for intro device classification.
 */
function readBrowserEnvironment(): IntroDeviceEnvironment {
  if (typeof window === 'undefined') {
    return {
      innerWidth: 1440,
      innerHeight: 900,
      maxTouchPoints: 0,
      userAgent: '',
    };
  }
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const uaData = (nav as Navigator & { userAgentData?: { mobile?: boolean } } | undefined)
    ?.userAgentData;

  return {
    innerWidth: window.innerWidth || 0,
    innerHeight: window.innerHeight || 0,
    maxTouchPoints: nav?.maxTouchPoints ?? 0,
    userAgent: nav?.userAgent || '',
    userAgentDataMobile: typeof uaData?.mobile === 'boolean' ? uaData.mobile : undefined,
    matchMedia:
      typeof window.matchMedia === 'function'
        ? (query: string) => window.matchMedia(query)
        : undefined,
  };
}

/**
 * Classifies whether the current device should play the portrait mobile/tablet loader
 * or the desktop/laptop loader:
 * - Portrait touch phones & tablets (including iPadOS Macintosh UA) => 'mobile-portrait'
 * - Laptops, desktops (even in narrow tall windows or touchscreen laptops with trackpad),
 *   and any landscape screen => 'desktop'
 */
export function resolveIntroDeviceVariant(
  overrides?: Partial<IntroDeviceEnvironment>
): IntroDeviceVariant {
  const env: IntroDeviceEnvironment = {
    ...readBrowserEnvironment(),
    ...overrides,
  };

  const queryMatches = (query: string): boolean => {
    try {
      return Boolean(env.matchMedia?.(query).matches);
    } catch {
      return false;
    }
  };

  const hasDims = env.innerWidth > 0 && env.innerHeight > 0;
  const isPortrait = hasDims
    ? env.innerHeight > env.innerWidth
    : queryMatches('(orientation: portrait)');

  if (!isPortrait) {
    return 'desktop';
  }

  const isMobileUa =
    env.userAgentDataMobile === true || MOBILE_OR_TABLET_UA_RE.test(env.userAgent);
  const isIpadDesktopUa = /Macintosh/i.test(env.userAgent) && env.maxTouchPoints > 1;
  const hasCoarsePrimary = queryMatches('(pointer: coarse)');
  const hasNoHover = queryMatches('(hover: none)');
  const hasFineHoverDesktop =
    queryMatches('(pointer: fine)') && queryMatches('(hover: hover)');

  // Laptops and desktops (including touchscreen laptops with mouse/trackpad) always stay desktop.
  if (hasFineHoverDesktop && !isMobileUa && !isIpadDesktopUa) {
    return 'desktop';
  }

  if (hasCoarsePrimary || hasNoHover || isMobileUa || isIpadDesktopUa) {
    return 'mobile-portrait';
  }

  const shortEdge = hasDims ? Math.min(env.innerWidth, env.innerHeight) : 0;
  if (env.maxTouchPoints > 0 && shortEdge > 0 && shortEdge <= 1024) {
    return 'mobile-portrait';
  }

  return 'desktop';
}

/**
 * Selects the exact UploadThing intro loader MP4 URL for the resolved device variant.
 */
export function resolveIntroVideoSrc(overrides?: Partial<IntroDeviceEnvironment>): string {
  return resolveIntroDeviceVariant(overrides) === 'mobile-portrait'
    ? siteConfig.introVideoMobilePortraitMp4
    : siteConfig.introVideoDesktopMp4;
}
