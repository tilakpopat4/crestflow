import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Globe,
  Play,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { PublicPortfolioResponse, PortfolioWorkItem, PortfolioClientEntry } from '../../../types/portfolio';
import type { VariantExtraData } from './devPortfolioSamples';
import {
  warmVideoProviderConnection,
  withAutoplay,
} from '../portfolioMediaHelpers';
import { crestEngine } from '../../../lib/crestEngine';
import { isCustomUploadedPhoto, resolveEmailAvatarUrl } from '../../../shared/avatarUtils';
import { IntroLoader, shouldShowIntro } from '../../../test-landing/IntroLoader';
import '../../../test-landing/intro-loader.css';
import { HeroPageFlip } from '../../ui/hero-page-flip';
import {
  SwiperVideoCoverflow,
  type SwiperVideoItem,
} from '../../ui/swiper-video-coverflow';
import { EdgeBlurCarousel, type EdgeBlurCarouselImage } from '../../ui/edge-blur-carousel';
import { EnvelopeHireForm } from '../../ui/envelope-send';
import { AvatarStack } from '../../ui/avatar-stack';
import { VideoPlayer } from '../../ui/video-player';
import { AnimatedTestimonials } from '../../ui/animated-testimonials';
import { HeroClientsSwiper } from '../../ui/hero-clients-swiper';
import { siteConfig } from '../../../config/site';
import './portfolio-variants.css';

gsap.registerPlugin(ScrollTrigger);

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
 * 1. Compact ProfileHoverCard (left) + Name / About / Skills / Scrollable Clients & Hashtags Swiper (right)
 * 2. Centered GlassyCarousel (Videos) <-> EdgeBlurCarousel (Images) directly beneath hero
 * 3. Bottom split row: AnimatedTestimonials (left) + EnvelopeHireForm (right)
 */
export const VideoPortfolioLayout: React.FC<VideoPortfolioLayoutProps> = ({
  data,
  extra,
  boardClients,
  mockSubmit = false,
}) => {
  const { profile, works, testimonials } = data;
  const reduced = useReducedMotion();
  const rootRef = useRef<HTMLDivElement | null>(null);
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

  const heroRight = useMemo(
    () => crestEngine.resolveHeroRightMode({ profile, works, boardClients }),
    [profile, works, boardClients],
  );

  const [selectedWork, setSelectedWork] = useState<PortfolioWorkItem | null>(null);
  const [carouselMode, setCarouselMode] = useState<'video' | 'image'>('video');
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

  // Also kick off warm-up on mount if IntroLoader is skipped on repeat visits.
  useEffect(() => {
    void crestEngine.warmBuffers(
      works,
      profile.photoURL || STOCK_PROFILE_IMAGE,
      3200,
      clientAvatarUrls,
    );
  }, [works, profile.photoURL, clientAvatarUrls]);

  // GSAP ScrollTrigger choreography (following greensock/gsap-skills: scoped context, matchMedia, GPU-only props).
  useEffect(() => {
    const scope = rootRef.current;
    if (!scope) return;

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        // Cross-fade upper-right starting light into bottom-left beam across the full scroll range.
        gsap.to('[data-gsap="bg-top-right"]', {
          opacity: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: scope,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 0.8,
          },
        });

        gsap.to('[data-gsap="bg-bottom-left"]', {
          opacity: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: scope,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 0.8,
          },
        });

        gsap.fromTo(
          '[data-gsap="carousel-section"]',
          { y: 20, opacity: 0.9 },
          {
            y: 0,
            opacity: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: '[data-gsap="carousel-section"]',
              start: 'clamp(top 95%)',
              end: 'clamp(top 55%)',
              scrub: 0.6,
            },
          },
        );

        gsap.from('[data-gsap="bottom-card"]', {
          y: 28,
          opacity: 0,
          duration: 0.72,
          stagger: 0.12,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: '[data-gsap="bottom-row"]',
            start: 'top 88%',
            once: true,
          },
        });
      });

      mm.add('(prefers-reduced-motion: reduce)', () => {
        gsap.set('[data-gsap="bg-top-right"]', { opacity: 1 });
        gsap.set('[data-gsap="bg-bottom-left"]', { opacity: 0.35 });
        gsap.set('[data-gsap="carousel-section"], [data-gsap="bottom-card"]', {
          opacity: 1,
          y: 0,
          clearProps: 'transform',
        });
      });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  // Recalculate ScrollTrigger positions when switching between video and image carousels.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      ScrollTrigger.refresh();
    }, 280);
    return () => window.clearTimeout(timer);
  }, [carouselMode]);

  useEffect(() => {
    if (!selectedWork) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedWork(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedWork]);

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

  const scrollToHire = () => {
    document.getElementById('video-hire')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  };

  const rawProfileImage = profile.photoURL || STOCK_PROFILE_IMAGE;
  // Upgrade low-resolution Google profile URLs (e.g. =s96-c, =s320-c) to crisp Retina =s1200-c.
  const profileImage = /googleusercontent\.com/.test(rawProfileImage)
    ? rawProfileImage.replace(/=s\d+(-c)?$/, '=s1200-c')
    : rawProfileImage;

  return (
    <div
      ref={rootRef}
      className="cf-vid-root cf-vid-dark relative isolate min-h-[100dvh] w-full px-4 sm:px-6 lg:px-8 py-5 sm:py-6"
    >
      {/* Reuse the existing CrestFlow MP4 IntroLoader as a buffer while warming fonts, backdrops, and 3 frames/video */}
      <IntroLoader
        cacheKey="cf-vid-portfolio-intro-v1"
        backdropColor="#FFFFFF"
        warmAssets={(maxWaitMs) => crestEngine.warmBuffers(works, profileImage, maxWaitMs, clientAvatarUrls)}
        onPartStart={() => setIntroActive(false)}
        onComplete={() => setIntroActive(false)}
      />
      {/* Dual 4K dark studio lighting + procedural micro-grain backdrop */}
      <div className="cf-vid-studio-stage" aria-hidden="true">
        <div
          data-gsap="bg-top-right"
          className="cf-vid-studio-layer cf-vid-studio-top"
        />
        <div
          data-gsap="bg-bottom-left"
          className="cf-vid-studio-layer cf-vid-studio-bottom"
        />
        <div className="cf-vid-studio-grain" />
      </div>

      <div className="relative z-10 w-full space-y-7 sm:space-y-9 lg:space-y-11">
        {/* 1. Full-viewport hero: Portrait (left) + DM Serif Display Name / About / Skills / Clients Swiper (right) */}
        <section
          aria-label="Profile and About"
          className="lg:min-h-[calc(100svh-3rem)] lg:flex lg:items-center py-2 sm:py-4"
        >
          <div className="w-full grid grid-cols-1 lg:grid-cols-[minmax(320px,38%)_minmax(0,1fr)] xl:grid-cols-[minmax(360px,440px)_minmax(0,1fr)] gap-5 sm:gap-7 lg:gap-12 items-stretch">
            <div className="flex items-stretch justify-center lg:justify-start lg:-ml-8">
              <HeroPageFlip
                name={profile.name}
                image={profileImage}
                dark={isDark}
                active={!introActive}
                className="max-w-[300px] sm:max-w-[360px] lg:max-w-none h-[370px] sm:h-[440px] lg:h-[min(74svh,560px)] lg:min-h-[480px]"
              />
            </div>

            <motion.div
              initial={reduced ? { opacity: 1 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
              className="min-w-0 flex flex-col justify-between gap-6 py-1 sm:py-3 lg:py-4"
            >
              {/* Top group: Name, metadata, about, and skills */}
              <div className="space-y-4 sm:space-y-5 min-w-0">
                <div className="space-y-1.5 min-w-0">
                  <h1 className="cf-vid-name text-[38px] sm:text-5xl md:text-6xl lg:text-[64px] xl:text-[74px] leading-[1.03]">
                    {profile.name}
                  </h1>
                  <p
                    className="text-xs sm:text-sm font-medium"
                    style={{ color: 'var(--cf-vid-subtle)' }}
                  >
                    {[profile.jobTitle, profile.location]
                      .filter(Boolean)
                      .join('  ·  ')}
                  </p>
                </div>

                {/* Bio section (replaces headline; shown directly above the skill icons) */}
                {(profile.bio || profile.aboutText) && (
                  <p className="cf-vid-sub text-[15px] sm:text-[17px] leading-relaxed max-w-2xl whitespace-pre-line">
                    {profile.bio || profile.aboutText}
                  </p>
                )}

                {/* Skill set stack + compact official icon hyperlinks resolved via crestEngine */}
                <div className="pt-1 flex flex-wrap items-center gap-3.5">
                  <AvatarStack
                    dark={isDark}
                    items={resolvedSkills.map((skill) => ({
                      id: skill.id,
                      label: skill.label,
                      src: skill.src,
                      bg: skill.bg,
                      fullBleed: skill.fullBleed,
                    }))}
                    max={5}
                  />

                  {resolvedSocialLinks.length > 0 && (
                    <div
                      className="inline-flex items-center gap-1.5"
                      aria-label="Social and profile links"
                    >
                      {resolvedSocialLinks.map((link) => (
                        <a
                          key={link.id}
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={link.label}
                          title={link.label}
                          style={{
                            backgroundColor: link.bg || 'rgba(24, 24, 30, 0.72)',
                            color: '#F7F7F8',
                            boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.14)',
                          }}
                          className="w-8 h-8 rounded-full overflow-hidden inline-flex items-center justify-center shrink-0 touch-manipulation [-webkit-tap-highlight-color:transparent] transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] [@media(hover:hover)]:hover:scale-110 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F7F7F8]"
                        >
                          {link.src ? (
                            <img
                              src={link.src}
                              alt=""
                              className={
                                link.fullBleed
                                  ? 'w-full h-full object-cover'
                                  : 'w-4 h-4 object-contain'
                              }
                            />
                          ) : (
                            <Globe size={14} aria-hidden="true" />
                          )}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {heroRight.mode === 'clients' ? (
                <div className="min-w-0">
                  <HeroClientsSwiper
                    works={works}
                    clients={heroRight.clients}
                    hashtags={heroRight.hashtags}
                    onWorkWithMe={scrollToHire}
                    paused={introActive}
                  />
                </div>
              ) : (
                <div className="cf-vid-inner-bubble flex flex-col justify-between gap-4 px-5 py-5 sm:px-7 sm:py-6 min-h-[168px] sm:min-h-[196px]">
                  <blockquote className="cf-vid-quote text-lg sm:text-2xl lg:text-[26px] leading-snug tracking-tight max-w-3xl">
                    “{heroRight.quote}”
                  </blockquote>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span
                      className="text-xs sm:text-sm font-medium"
                      style={{ color: 'var(--cf-vid-subtle)' }}
                    >
                      — {heroRight.author}
                    </span>
                    <button
                      type="button"
                      onClick={scrollToHire}
                      className="cf-vid-next-btn inline-flex items-center gap-2 h-[34px] px-4 rounded-full text-xs font-semibold cursor-pointer"
                    >
                      <span className="cf-vid-next-label">Work with me</span>
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        </section>

        {/* 2. Swiper Video Coverflow (Videos) <-> EdgeBlurCarousel (Images) directly beneath hero */}
        <section
          data-gsap="carousel-section"
          aria-label="Portfolio work carousel"
          className="w-full space-y-3"
        >
          <div className="flex items-center justify-start">
            <div
              role="group"
              aria-label="Carousel media mode"
              className="cf-vid-inner-bubble p-1 inline-flex items-center gap-1"
            >
              {(['video', 'image'] as const).map((mode) => {
                const isActive = carouselMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setCarouselMode(mode)}
                    className={`relative min-h-[40px] sm:min-h-0 px-4 py-2 sm:py-1.5 rounded-full text-xs font-semibold inline-flex items-center justify-center cursor-pointer select-none touch-manipulation border-0 transition-colors ${
                      isActive
                        ? 'text-[var(--cf-vid-accent-fg)]'
                        : 'text-[var(--cf-vid-muted)] hover:text-[var(--cf-vid-ink)]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="vid-carousel-mode-pill"
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                        className="absolute inset-0 rounded-full"
                        style={{ backgroundColor: 'var(--cf-vid-accent)' }}
                      />
                    )}
                    <span className="relative z-10">
                      {mode === 'video' ? 'Videos' : 'Photos'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={carouselMode}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              className="w-full"
            >
              {carouselMode === 'video' ? (
                <SwiperVideoCoverflow
                  key="swiper-videos"
                  kind="video"
                  items={coverflowItems}
                  initialIndex={Math.floor(coverflowItems.length / 2)}
                  dark={isDark}
                  paused={introActive}
                  label="Video and reel showcase carousel"
                  onWarm={(item) => {
                    const match = works.find((w) => w.id === item.id);
                    if (match?.embedUrl) warmVideoProviderConnection(match.embedUrl);
                  }}
                  onOrientationDetected={(id, isPortrait) =>
                    setDetectedPortraits((prev) =>
                      prev[id] === isPortrait ? prev : { ...prev, [id]: isPortrait },
                    )
                  }
                  onOpen={(item) => {
                    const match = works.find((w) => w.id === item.id);
                    if (match) setSelectedWork(match);
                  }}
                />
              ) : (
                <EdgeBlurCarousel
                  images={imageGalleryItems}
                  visible={3}
                  mobileVisible={1.38}
                  gap={40}
                  ratio={0.82}
                  radius={20}
                  blur={18}
                  stretch={60}
                  smear={60}
                  rainbow={45}
                  wobble={22}
                  autoplay
                  pauseOnHover
                  arrows
                  dots
                  wheelToHorizontal
                  dark={isDark}
                  label="Image showcase gallery"
                />
              )}
            </motion.div>
          </AnimatePresence>
        </section>

        {/* 3. BOTTOM SPLIT ROW — Animated Testimonials (real reviews only, single initial) + EnvelopeHireForm */}
        <section
          data-gsap="bottom-row"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch"
        >
          <div data-gsap="bottom-card" className="lg:col-span-5 flex flex-col">
            <AnimatedTestimonials
              testimonials={testimonials.map((item) => {
                const normName = item.clientName?.trim().toLowerCase().replace(/[^a-z0-9]+/g, '');
                const matchedClient = boardClients?.find(
                  (bc) => bc.name?.trim().toLowerCase().replace(/[^a-z0-9]+/g, '') === normName,
                );
                return {
                  quote: item.feedbackText,
                  name: item.clientName,
                  designation: item.projectName || 'Client',
                  src:
                    item.clientPhotoUrl ||
                    (matchedClient ? resolveEmailAvatarUrl(matchedClient.email, matchedClient.avatarUrl) : undefined),
                };
              })}
              dark={isDark}
              className="flex-1"
            />
          </div>

          {/* EnvelopeSend + FloatingLabel synced with main Portfolio Requests dashboard */}
          <div id="video-hire" data-gsap="bottom-card" className="lg:col-span-7 flex flex-col">
            <EnvelopeHireForm
              username={profile.username}
              creatorName={profile.name}
              replyWindow={profile.responseTimeText || 'within 4 hours'}
              services={profile.services}
              dark={isDark}
              turnstileSiteKey={data.turnstileSiteKey}
              mockSubmit={mockSubmit}
              className="flex-1"
            />
          </div>
        </section>
      </div>

      {/* Seamless full-viewport blurred Cut Preview Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {selectedWork && (
              <motion.div
                key="vid-preview-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduced ? 0.1 : 0.2, ease: [0.23, 1, 0.32, 1] }}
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
                  pointerEvents: selectedWork ? 'auto' : 'none',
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
                      : { opacity: 0, scale: 0.95, y: 12 }
                  }
                  animate={{
                    opacity: 1,
                    scale: 1,
                    y: 0,
                  }}
                  exit={
                    reduced
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.96, y: 8 }
                  }
                  transition={
                    reduced
                      ? { duration: 0.1 }
                      : { type: 'spring', stiffness: 420, damping: 34, mass: 0.72 }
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
                <motion.button
                  type="button"
                  whileHover={reduced ? undefined : { scale: 1.08 }}
                  whileTap={reduced ? undefined : { scale: 0.94 }}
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
                  className="w-11 h-11 inline-flex items-center justify-center cursor-pointer touch-manipulation select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F7F7F8]"
                >
                  <X size={18} aria-hidden="true" />
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
};

export default VideoPortfolioLayout;
