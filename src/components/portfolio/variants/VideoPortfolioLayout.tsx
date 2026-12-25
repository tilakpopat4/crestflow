import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Play, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { PublicPortfolioResponse, PortfolioWorkItem, PortfolioClientEntry } from '../../../types/portfolio';
import type { VariantExtraData } from './devPortfolioSamples';
import {
  warmVideoProviderConnection,
  withAutoplay,
} from '../portfolioMediaHelpers';
import { crestEngine } from '../../../lib/crestEngine';
import { resolveEmailAvatarUrl } from '../../../shared/avatarUtils';
import { IntroLoader, shouldShowIntro } from '../../../test-landing/IntroLoader';
import '../../../test-landing/intro-loader.css';
import type { SwiperVideoItem } from '../../ui/swiper-video-coverflow';
import type { EdgeBlurCarouselImage } from '../../ui/edge-blur-carousel';
import { EnvelopeHireForm } from '../../ui/envelope-send';
import { VideoPlayer } from '../../ui/video-player';
import { VideoPortfolioSwiperStage } from './VideoPortfolioSwiperStage';
import { VideoPortfolioMobileLayout } from './VideoPortfolioMobileLayout';
import { siteConfig } from '../../../config/site';
import './portfolio-variants.css';

const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)';

function useIsDesktopStage(): boolean {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(DESKTOP_MEDIA_QUERY).matches : true,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia(DESKTOP_MEDIA_QUERY);
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isDesktop;
}

interface VideoPortfolioLayoutProps {
  data: PublicPortfolioResponse;
  extra: VariantExtraData;
  /** Optional dashboard board clients passed in as fallback if no featured/work clients exist */
  boardClients?: PortfolioClientEntry[];
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  /** When true (local dev sandbox), simulates inquiry submission instead of calling the live API */
  mockSubmit?: boolean;
}

const STOCK_PROFILE_IMAGE =
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=900&q=85';

const STOCK_REEL_POSTERS = [
  'https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?auto=format&fit=crop&w=1000&q=85',
  'https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?auto=format&fit=crop&w=1000&q=85',
  'https://images.unsplash.com/photo-1518173946687-a4c8892bbd9f?auto=format&fit=crop&w=1000&q=85',
  'https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=1000&q=85',
  'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1000&q=85',
];

const STOCK_SAMPLE_VIDEOS = [
  siteConfig.introVideoDesktopMp4,
  siteConfig.heroVideo.mp4,
];

function isDirectVideoFile(url?: string): boolean {
  if (!url) return false;
  return /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(url);
}

const STOCK_GALLERY_IMAGES: EdgeBlurCarouselImage[] = [
  {
    src: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1000&q=85',
    alt: 'Kala Roasters — steam and brass espresso macro frame',
  },
  {
    src: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=1000&q=85',
    alt: 'Apex Form — sprint training high-contrast keyframe',
  },
  {
    src: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1000&q=85',
    alt: 'Crest OS — hardware rim light studio study',
  },
  {
    src: 'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=1000&q=85',
    alt: 'Mumbai Night Run — wet asphalt cityscape frame',
  },
  {
    src: 'https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=1000&q=85',
    alt: 'Director monitor on set — anamorphic lens grade',
  },
  {
    src: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1000&q=85',
    alt: 'Desert road dolly shot — warm Kodak 2383 LUT',
  },
];

/**
 * Video & Motion portfolio layout:
 * Full-viewport (100dvh/100svh) multi-scene Swiper.js stage driven by VideoPortfolioSwiperStage:
 * 1. Hero (HeroPageFlip, DM Serif Display identity, finite #PreviousWork -> #YouAreNext strip)
 * 2. Video Showcase (customizable heading + finite 3D coverflow)
 * 3. Image Showcase (customizable heading + finite WebGL EdgeBlurCarousel)
 * 4. Torn-paper editorial footer (#43413F ash slate, slides down-to-top over Scene 3)
 * Plus blurred portals for the Video Cut Player and EnvelopeHireForm inquiry modal.
 */
export const VideoPortfolioLayout: React.FC<VideoPortfolioLayoutProps> = ({
  data,
  extra,
  boardClients,
  mockSubmit = false,
}) => {
  const { profile, works, testimonials } = data;
  const reduced = useReducedMotion();
  const isDesktopStage = useIsDesktopStage();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const bgTopRightRef = useRef<HTMLDivElement | null>(null);
  const bgBottomLeftRef = useRef<HTMLDivElement | null>(null);
  // Video portfolio is locked to the dark obsidian studio-grain theme (no light/dark toggle).
  const isDark = true;

  const { videoWorks, imageWorks: rawImageWorks } = useMemo(
    () => crestEngine.partitionWorks(works),
    [works],
  );

  const resolvedSkills = useMemo(
    () => crestEngine.resolveSkills(profile.skills, extra.stackOrTools),
    [profile.skills, extra.stackOrTools],
  );

  const resolvedSocialLinks = useMemo(
    () => crestEngine.resolveSocialLinks(profile.socialLinks),
    [profile.socialLinks],
  );

  const effectiveBoardClients = boardClients ?? data.boardClients;

  const heroRight = useMemo(
    () => crestEngine.resolveHeroRightMode({ profile, works, boardClients: effectiveBoardClients }),
    [profile, works, effectiveBoardClients],
  );

  const [selectedWork, setSelectedWork] = useState<PortfolioWorkItem | null>(null);
  const [hireModalOpen, setHireModalOpen] = useState(false);
  const hireTriggerRef = useRef<HTMLElement | null>(null);
  const [detectedPortraits, setDetectedPortraits] = useState<Record<string, boolean>>({});
  const [introActive, setIntroActive] = useState(() =>
    shouldShowIntro('cf-vid-portfolio-intro-v1'),
  );

  const clientAvatarUrls = useMemo(
    () =>
      heroRight.mode === 'clients'
        ? heroRight.clients.map((c) => c.avatarUrl).filter((u): u is string => Boolean(u))
        : [],
    [heroRight],
  );

  const openHireModal = (trigger?: HTMLElement | null) => {
    hireTriggerRef.current = trigger ?? (document.activeElement as HTMLElement | null);
    setHireModalOpen(true);
  };

  const closeHireModal = () => {
    setHireModalOpen(false);
    requestAnimationFrame(() => hireTriggerRef.current?.focus());
  };

  // Also kick off warm-up on mount if IntroLoader is skipped on repeat visits.
  useEffect(() => {
    void crestEngine.warmBuffers(
      works,
      profile.photoURL || STOCK_PROFILE_IMAGE,
      3200,
      clientAvatarUrls,
    );
  }, [works, profile.photoURL, clientAvatarUrls]);

  useEffect(() => {
    if (!selectedWork && !hireModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (hireModalOpen) closeHireModal();
      else if (selectedWork) setSelectedWork(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedWork, hireModalOpen]);

  const selectedPoster = useMemo(() => {
    if (!selectedWork) return '';
    if (selectedWork.thumbnailUrl) {
      const [primary] = crestEngine.resolvePoster(selectedWork.thumbnailUrl, true);
      return primary;
    }
    const idx = works.findIndex((w) => w.id === selectedWork.id);
    return STOCK_REEL_POSTERS[(idx >= 0 ? idx : 0) % STOCK_REEL_POSTERS.length];
  }, [selectedWork, works]);

  const selectedDirectVideoUrl = useMemo(() => {
    if (!selectedWork) return '';
    if (isDirectVideoFile(selectedWork.mediaUrl)) return selectedWork.mediaUrl;
    if (mockSubmit && !selectedWork.embedUrl) {
      const idx = works.findIndex((w) => w.id === selectedWork.id);
      return STOCK_SAMPLE_VIDEOS[(idx >= 0 ? idx : 0) % STOCK_SAMPLE_VIDEOS.length];
    }
    return '';
  }, [selectedWork, works, mockSubmit]);

  const coverflowItems: SwiperVideoItem[] = useMemo(
    () =>
      videoWorks.map((work, idx) => {
        const rawThumb = work.thumbnailUrl || STOCK_REEL_POSTERS[idx % STOCK_REEL_POSTERS.length];
        const [primary, fallback] = crestEngine.resolvePoster(rawThumb, true);
        return {
          id: work.id,
          title: work.title,
          subtitle: `${work.category} · ${work.year}`,
          image: primary,
          fallbackImage: fallback || undefined,
          isPortrait: detectedPortraits[work.id] ?? work.isPortrait,
          hasTrailer: work.mediaType === 'youtube' && Boolean(work.mediaUrl),
        };
      }),
    [videoWorks, detectedPortraits],
  );

  const imageGalleryItems: EdgeBlurCarouselImage[] = useMemo(() => {
    const imageWorks = rawImageWorks
      .filter((w) => Boolean(w.thumbnailUrl || w.mediaUrl))
      .map((w) => {
        const [primary] = crestEngine.resolvePoster(w.thumbnailUrl || w.mediaUrl, false);
        return { src: primary, alt: w.title };
      });
    // Any uploaded image goes straight into the Photos section.
    if (imageWorks.length > 0) return imageWorks;
    const userThumbs = works
      .filter((w) => Boolean(w.thumbnailUrl))
      .map((w) => {
        const [primary] = crestEngine.resolvePoster(w.thumbnailUrl, false);
        return { src: primary, alt: w.title };
      });
    return userThumbs.length >= 3 ? userThumbs : STOCK_GALLERY_IMAGES;
  }, [rawImageWorks, works]);

  const enrichedTestimonials = useMemo(
    () =>
      testimonials.map((item) => {
        const normName = item.clientName?.trim().toLowerCase().replace(/[^a-z0-9]+/g, '');
        const matchedClient = effectiveBoardClients?.find(
          (bc) => bc.name?.trim().toLowerCase().replace(/[^a-z0-9]+/g, '') === normName,
        );
        return {
          ...item,
          clientPhotoUrl:
            item.clientPhotoUrl ||
            (matchedClient
              ? resolveEmailAvatarUrl(matchedClient.email, matchedClient.avatarUrl)
              : undefined),
        };
      }),
    [testimonials, effectiveBoardClients],
  );

  const rawProfileImage = profile.photoURL || STOCK_PROFILE_IMAGE;
  // Upgrade low-resolution Google profile URLs (e.g. =s96-c, =s320-c) to crisp Retina =s1200-c.
  const profileImage = /googleusercontent\.com/.test(rawProfileImage)
    ? rawProfileImage.replace(/=s\d+(-c)?$/, '=s1200-c')
    : rawProfileImage;

  return (
    <div
      ref={rootRef}
      className={
        isDesktopStage
          ? 'cf-vid-root cf-vid-dark cf-vid-locked relative isolate w-full overflow-hidden flex flex-col'
          : 'cf-vid-root cf-vid-dark relative isolate min-h-[100svh] w-full px-4 sm:px-6 py-5 sm:py-6'
      }
      style={isDesktopStage ? { height: 'var(--cf-vid-stage-h, 100dvh)' } : undefined}
    >
      {/* Reuse the existing CrestFlow MP4 IntroLoader as a buffer while warming fonts, backdrops, and 3 frames/video */}
      <IntroLoader
        cacheKey="cf-vid-portfolio-intro-v1"
        backdropColor="#FFFFFF"
        warmAssets={(maxWaitMs) => crestEngine.warmBuffers(works, profileImage, maxWaitMs, clientAvatarUrls)}
        onPartStart={() => setIntroActive(false)}
        onComplete={() => setIntroActive(false)}
      />
      {/* Fixed 4K dual studio-light + procedural micro-grain backdrop */}
      <div className="cf-vid-studio-stage" aria-hidden="true">
        <div
          ref={bgTopRightRef}
          className="cf-vid-studio-layer cf-vid-studio-top"
        />
        <div
          ref={bgBottomLeftRef}
          className="cf-vid-studio-layer cf-vid-studio-bottom"
        />
        <div className="cf-vid-studio-grain" />
      </div>

      {isDesktopStage ? (
        /* Web & laptop (>= 1024px): full-viewport 4-scene Swiper.js presentation */
        <VideoPortfolioSwiperStage
          profile={profile}
          profileImage={profileImage}
          works={works}
          resolvedSkills={resolvedSkills}
          resolvedSocialLinks={resolvedSocialLinks}
          heroRight={heroRight}
          coverflowItems={coverflowItems}
          imageGalleryItems={imageGalleryItems}
          testimonials={enrichedTestimonials}
          introActive={introActive}
          modalOpen={Boolean(selectedWork || hireModalOpen)}
          bgTopRightRef={bgTopRightRef}
          bgBottomLeftRef={bgBottomLeftRef}
          onWarmWork={(item) => {
            const match = works.find((w) => w.id === item.id);
            if (match?.embedUrl) warmVideoProviderConnection(match.embedUrl);
          }}
          onOrientationDetected={(id, isPortrait) =>
            setDetectedPortraits((prev) =>
              prev[id] === isPortrait ? prev : { ...prev, [id]: isPortrait },
            )
          }
          onOpenWork={(item) => {
            const match = works.find((w) => w.id === item.id);
            if (match) setSelectedWork(match);
          }}
          onOpenHire={openHireModal}
          boardClients={effectiveBoardClients}
        />
      ) : (
        /* Phones & tablets (< 1024px): scrollable origin/MASTER vertical portfolio layout */
        <VideoPortfolioMobileLayout
          profile={profile}
          profileImage={profileImage}
          works={works}
          resolvedSkills={resolvedSkills}
          resolvedSocialLinks={resolvedSocialLinks}
          heroRight={heroRight}
          coverflowItems={coverflowItems}
          imageGalleryItems={imageGalleryItems}
          testimonials={enrichedTestimonials}
          introActive={introActive}
          turnstileSiteKey={data.turnstileSiteKey}
          mockSubmit={mockSubmit}
          onWarmWork={(item) => {
            const match = works.find((w) => w.id === item.id);
            if (match?.embedUrl) warmVideoProviderConnection(match.embedUrl);
          }}
          onOrientationDetected={(id, isPortrait) =>
            setDetectedPortraits((prev) =>
              prev[id] === isPortrait ? prev : { ...prev, [id]: isPortrait },
            )
          }
          onOpenWork={(item) => {
            const match = works.find((w) => w.id === item.id);
            if (match) setSelectedWork(match);
          }}
        />
      )}

      {/* Seamless full-viewport blurred Cut Preview Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {selectedWork && (
              <motion.div
                key="vid-preview-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, pointerEvents: 'none' }}
                transition={{ duration: reduced ? 0.1 : 0.18, ease: [0.22, 1, 0.36, 1] }}
                onClick={() => setSelectedWork(null)}
                style={{
                  position: 'fixed',
                  inset: 0,
                  zIndex: 100,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '1.25rem',
                  backdropFilter: 'blur(12px)',
                  WebkitBackdropFilter: 'blur(12px)',
                  backgroundColor: isDark ? 'rgba(11, 11, 14, 0.68)' : 'rgba(17, 17, 17, 0.44)',
                }}
              >
                <motion.div
                  key={selectedWork.id}
                  role="dialog"
                  aria-modal="true"
                  aria-label={selectedWork.title}
                  initial={
                    reduced
                      ? { opacity: 0 }
                      : { opacity: 0, transform: 'translate3d(0, 12px, 0) scale(0.96)' }
                  }
                  animate={{
                    opacity: 1,
                    transform: 'translate3d(0, 0, 0) scale(1)',
                  }}
                  exit={
                    reduced
                      ? { opacity: 0 }
                      : { opacity: 0, transform: 'translate3d(0, 8px, 0) scale(0.96)' }
                  }
                  transition={
                    reduced
                      ? { duration: 0.1 }
                      : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
                  }
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    fontFamily: '"Allo", "Inter", system-ui, -apple-system, sans-serif',
                    fontVariationSettings: '"ROND" 88',
                    borderRadius: '24px',
                    backgroundColor: '#0B0B0E',
                    boxShadow: '0 34px 90px -20px rgba(0, 0, 0, 0.58)',
                  } as React.CSSProperties}
                  className={
                    selectedWork && (detectedPortraits[selectedWork.id] ?? selectedWork.isPortrait)
                      ? 'relative max-w-[380px] sm:max-w-[420px] w-full aspect-[9/16] max-h-[82dvh] overflow-hidden'
                      : 'relative max-w-4xl w-full aspect-video max-h-[82dvh] overflow-hidden'
                  }
                >
                  {selectedDirectVideoUrl ? (
                    <VideoPlayer
                      src={selectedDirectVideoUrl}
                      poster={selectedPoster}
                      size="full"
                      className="h-full w-full rounded-none"
                      playsInline
                    />
                  ) : selectedWork.embedUrl ? (
                    <iframe
                      src={withAutoplay(selectedWork.embedUrl)}
                      title={selectedWork.title}
                      className="w-full h-full border-0 block"
                      allow="autoplay; encrypted-media; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <>
                      {selectedPoster && (
                        <img
                          src={selectedPoster}
                          alt={selectedWork.title}
                          referrerPolicy="no-referrer"
                          draggable={false}
                          className={`absolute inset-0 h-full w-full ${
                            selectedWork.mediaType === 'image' ? 'object-contain' : 'object-cover'
                          }`}
                        />
                      )}
                      {selectedWork.mediaType !== 'image' && (
                        <div className="relative z-10 w-full h-full flex items-center justify-center">
                          <span
                            style={{
                              backgroundColor: 'rgba(11, 11, 14, 0.36)',
                              border: '1px solid rgba(255, 255, 255, 0.30)',
                              backdropFilter: 'blur(8px)',
                              WebkitBackdropFilter: 'blur(8px)',
                            }}
                            className="w-16 h-16 rounded-full text-[#F7F7F8] inline-flex items-center justify-center"
                          >
                            <Play size={24} className="ml-0.5 fill-current" aria-hidden="true" />
                          </span>
                        </div>
                      )}
                    </>
                  )}
                </motion.div>

                {/* Single circular close button floating cleanly outside the video frame */}
                <button
                  type="button"
                  aria-label="Close video preview"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedWork(null);
                  }}
                  style={{
                    position: 'fixed',
                    top: 'calc(env(safe-area-inset-top, 0px) + 12px)',
                    right: 'calc(env(safe-area-inset-right, 0px) + 12px)',
                    zIndex: 110,
                    borderRadius: '9999px',
                    backgroundColor: 'rgba(11, 11, 14, 0.72)',
                    color: '#F7F7F8',
                    backdropFilter: 'blur(12px)',
                    WebkitBackdropFilter: 'blur(12px)',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    overflow: 'hidden',
                  }}
                  className="w-11 h-11 inline-flex items-center justify-center cursor-pointer touch-manipulation select-none transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] [@media(hover:hover)_and_(pointer:fine)]:hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F7F7F8]"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}

      {/* Seamless full-viewport blurred Work With Me Modal (mirrors video preview modal) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {hireModalOpen && (
              <motion.div
                key="vid-hire-backdrop"
                className="cf-vid-modal-scope"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, pointerEvents: 'none' }}
                transition={{ duration: reduced ? 0.1 : 0.18, ease: [0.22, 1, 0.36, 1] }}
                onClick={closeHireModal}
                style={{
                  position: 'fixed',
                  inset: 0,
                  zIndex: 100,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '1.25rem',
                  backdropFilter: 'blur(12px)',
                  WebkitBackdropFilter: 'blur(12px)',
                  backgroundColor: 'rgba(11, 11, 14, 0.72)',
                }}
              >
                <motion.div
                  key="vid-hire-dialog"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="vid-hire-modal-title"
                  initial={
                    reduced
                      ? { opacity: 0 }
                      : { opacity: 0, transform: 'translate3d(0, 14px, 0) scale(0.96)' }
                  }
                  animate={{ opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' }}
                  exit={
                    reduced
                      ? { opacity: 0 }
                      : { opacity: 0, transform: 'translate3d(0, 8px, 0) scale(0.96)' }
                  }
                  transition={
                    reduced
                      ? { duration: 0.1 }
                      : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
                  }
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    fontFamily: '"Allo", "Inter", system-ui, -apple-system, sans-serif',
                    fontVariationSettings: '"ROND" 88',
                    borderRadius: '24px',
                    backgroundColor: '#0B0B0E',
                    border: '1px solid rgba(255, 255, 255, 0.09)',
                    boxShadow: '0 34px 90px -20px rgba(0, 0, 0, 0.68)',
                  } as React.CSSProperties}
                  className="relative w-full max-w-[680px] max-h-[90dvh] overflow-y-auto p-4 sm:p-6 flex flex-col gap-3.5"
                >
                  <div className="flex items-baseline justify-between gap-4 px-1">
                    <h2
                      id="vid-hire-modal-title"
                      className="text-base sm:text-lg font-bold tracking-[-0.02em] text-[#F7F7F8]"
                    >
                      Work with {profile.name}
                    </h2>
                    <span className="text-[11px] font-medium text-[#A1A1AA] shrink-0">
                      Replies {profile.responseTimeText || 'within 24 hours'}
                    </span>
                  </div>

                  <EnvelopeHireForm
                    username={profile.username}
                    creatorName={profile.name}
                    replyWindow={profile.responseTimeText || 'within 24 hours'}
                    services={profile.services}
                    dark={isDark}
                    mockSubmit={mockSubmit}
                  />
                </motion.div>

                {/* Single circular close button matching the video cut preview modal */}
                <button
                  type="button"
                  aria-label="Close project inquiry form"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeHireModal();
                  }}
                  style={{
                    position: 'fixed',
                    top: 'calc(env(safe-area-inset-top, 0px) + 12px)',
                    right: 'calc(env(safe-area-inset-right, 0px) + 12px)',
                    zIndex: 110,
                    borderRadius: '9999px',
                    backgroundColor: 'rgba(11, 11, 14, 0.72)',
                    color: '#F7F7F8',
                    backdropFilter: 'blur(12px)',
                    WebkitBackdropFilter: 'blur(12px)',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    overflow: 'hidden',
                  }}
                  className="w-11 h-11 inline-flex items-center justify-center cursor-pointer touch-manipulation select-none transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] [@media(hover:hover)_and_(pointer:fine)]:hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F7F7F8]"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
};

export default VideoPortfolioLayout;
