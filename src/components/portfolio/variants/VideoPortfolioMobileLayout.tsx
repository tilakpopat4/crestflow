import React, { useState } from 'react';
import { Globe } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type {
  PortfolioTestimonial,
  PortfolioWorkItem,
  PublicPortfolioProfile,
} from '../../../types/portfolio';
import type { ResolvedEngineSkill, ResolvedEngineSocialLink } from '../../../lib/crestEngine';
import { HeroPageFlip } from '../../ui/hero-page-flip';
import { AvatarStack } from '../../ui/avatar-stack';
import { HeroClientsSwiper, type HeroClientCard } from '../../ui/hero-clients-swiper';
import {
  SwiperVideoCoverflow,
  type SwiperVideoItem,
} from '../../ui/swiper-video-coverflow';
import {
  EdgeBlurCarousel,
  type EdgeBlurCarouselImage,
} from '../../ui/edge-blur-carousel';
import { AnimatedTestimonials } from '../../ui/animated-testimonials';
import { EnvelopeHireForm } from '../../ui/envelope-send';

export interface VideoPortfolioMobileLayoutProps {
  profile: PublicPortfolioProfile;
  profileImage: string;
  works: PortfolioWorkItem[];
  resolvedSkills: ResolvedEngineSkill[];
  resolvedSocialLinks: ResolvedEngineSocialLink[];
  heroRight:
    | { mode: 'clients'; clients: HeroClientCard[]; hashtags: string[] }
    | { mode: 'quote'; quote: string; author: string };
  coverflowItems: SwiperVideoItem[];
  imageGalleryItems: EdgeBlurCarouselImage[];
  testimonials: PortfolioTestimonial[];
  introActive: boolean;
  turnstileSiteKey?: string;
  mockSubmit?: boolean;
  onWarmWork: (item: SwiperVideoItem) => void;
  onOrientationDetected: (id: string, isPortrait: boolean) => void;
  onOpenWork: (item: SwiperVideoItem) => void;
}

/**
 * Scrollable vertical Video & Motion portfolio layout used on phones and tablets (< 1024px)
 * so touch scrolling flows naturally through Hero -> Videos/Photos toggle -> Testimonials -> Hire form,
 * keeping the locked 4-scene vertical Swiper stage strictly for web/laptop (>= 1024px).
 */
export const VideoPortfolioMobileLayout: React.FC<VideoPortfolioMobileLayoutProps> = ({
  profile,
  profileImage,
  works,
  resolvedSkills,
  resolvedSocialLinks,
  heroRight,
  coverflowItems,
  imageGalleryItems,
  testimonials,
  introActive,
  turnstileSiteKey,
  mockSubmit = false,
  onWarmWork,
  onOrientationDetected,
  onOpenWork,
}) => {
  const reduced = useReducedMotion();
  const [carouselMode, setCarouselMode] = useState<'video' | 'image'>('video');

  const scrollToHire = () => {
    document
      .getElementById('video-hire')
      ?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  };

  return (
    <div className="relative z-10 w-full space-y-7 sm:space-y-9">
      {/* 1. Hero: Centered Portrait (with optimized diagonal curl + ribbon), Name, Bio, Skills + Socials, Clients Strip */}
      <section aria-label="Profile and About" className="py-2 sm:py-4">
        <div className="w-full grid grid-cols-1 gap-5 sm:gap-7 items-stretch">
          <div className="flex items-stretch justify-center">
            <HeroPageFlip
              name={profile.name}
              image={profileImage}
              dark
              active={!introActive}
              swayActive={!introActive}
              className="max-w-[300px] sm:max-w-[360px] h-[370px] sm:h-[440px]"
            />
          </div>

          <motion.div
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
            className="min-w-0 flex flex-col justify-between gap-6 py-1 sm:py-3"
          >
            <div className="space-y-4 sm:space-y-5 min-w-0">
              <div className="space-y-1.5 min-w-0">
                <h1 className="cf-vid-name text-[38px] sm:text-5xl md:text-6xl leading-[1.03]">
                  {profile.name}
                </h1>
                <p
                  className="text-xs sm:text-sm font-medium"
                  style={{ color: 'var(--cf-vid-subtle)' }}
                >
                  {[profile.jobTitle, profile.location].filter(Boolean).join('  ·  ')}
                </p>
              </div>

              {(profile.bio || profile.aboutText) && (
                <p className="cf-vid-sub text-[15px] sm:text-[17px] leading-relaxed max-w-2xl whitespace-pre-line">
                  {profile.bio || profile.aboutText}
                </p>
              )}

              <div className="pt-1 flex flex-wrap items-center gap-3.5">
                <AvatarStack
                  dark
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
                <blockquote className="cf-vid-quote text-lg sm:text-2xl leading-snug tracking-tight max-w-3xl">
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

      {/* 2. Videos / Photos pill toggle switching standalone SwiperVideoCoverflow <-> EdgeBlurCarousel */}
      <section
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
                key="swiper-videos-mobile"
                kind="video"
                items={coverflowItems}
                initialIndex={Math.floor(coverflowItems.length / 2)}
                dark
                paused={introActive}
                label="Video and reel showcase carousel"
                onWarm={onWarmWork}
                onOrientationDetected={onOrientationDetected}
                onOpen={onOpenWork}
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
                dark
                label="Image showcase gallery"
              />
            )}
          </motion.div>
        </AnimatePresence>
      </section>

      {/* 3. Testimonials + inline EnvelopeHireForm */}
      <section className="grid grid-cols-1 gap-6 items-stretch">
        <div className="flex flex-col">
          <AnimatedTestimonials
            testimonials={testimonials.map((item) => ({
              quote: item.feedbackText,
              name: item.clientName,
              designation: item.projectName || 'Client',
              src: item.clientPhotoUrl,
            }))}
            dark
            className="flex-1"
          />
        </div>

        <div id="video-hire" className="flex flex-col">
          <EnvelopeHireForm
            username={profile.username}
            creatorName={profile.name}
            replyWindow={profile.responseTimeText || 'within 4 hours'}
            services={profile.services}
            dark
            turnstileSiteKey={turnstileSiteKey}
            mockSubmit={mockSubmit}
            className="flex-1"
          />
        </div>
      </section>
    </div>
  );
};

export default VideoPortfolioMobileLayout;
