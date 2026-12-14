/**
 * Site configuration for CrestFlow marketing & landing assets.
 *
 * PASTE YOUR UPLOADTHING VIDEO URLS HERE (or supply via environment variables):
 * - webm: Paste your WebM URL below or set VITE_HERO_VIDEO_WEBM
 * - mp4:  Paste your MP4 URL below or set VITE_HERO_VIDEO_MP4
 */
export interface HeroVideoConfig {
  webm: string;
  mp4: string;
  poster: string;
}

export interface SiteConfig {
  heroVideo: HeroVideoConfig;
  introVideoMp4: string;
  introVideoDesktopMp4: string;
  introVideoMobilePortraitMp4: string;
}

const INTRO_VIDEO_DESKTOP_MP4 =
  (import.meta as any).env?.VITE_INTRO_VIDEO_DESKTOP_MP4 ||
  (import.meta as any).env?.VITE_INTRO_VIDEO_MP4 ||
  'https://n0ohengfxq.ufs.sh/f/5eQObb6EGfZUBFok8FHIWHiLpbyM8ClU6v3uhVrX7gn1oD9O';

const INTRO_VIDEO_MOBILE_PORTRAIT_MP4 =
  (import.meta as any).env?.VITE_INTRO_VIDEO_MOBILE_PORTRAIT_MP4 ||
  'https://n0ohengfxq.ufs.sh/f/5eQObb6EGfZUm3HUh1oQIngbNaCZ7hW4ic96rfdpYJOK8RyM';

export const siteConfig: SiteConfig = {
  heroVideo: {
    webm: (import.meta as any).env?.VITE_HERO_VIDEO_WEBM || 'https://REPLACE_ME/hero-v1.webm',
    mp4:
      (import.meta as any).env?.VITE_HERO_VIDEO_MP4 ||
      'https://n0ohengfxq.ufs.sh/f/5eQObb6EGfZURJzJcIAi9haOpYM4NLEoy2zs3KJtPI1DB6xn',
    poster: '/hero-v1-poster.jpg',
  },
  introVideoMp4: INTRO_VIDEO_DESKTOP_MP4,
  introVideoDesktopMp4: INTRO_VIDEO_DESKTOP_MP4,
  introVideoMobilePortraitMp4: INTRO_VIDEO_MOBILE_PORTRAIT_MP4,
};
