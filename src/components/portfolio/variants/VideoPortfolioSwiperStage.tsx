import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import type { Swiper as SwiperInstance } from 'swiper';
import { A11y } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/a11y';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import type {
  PortfolioClientEntry,
  PortfolioTestimonial,
  PortfolioWorkItem,
  PublicPortfolioProfile,
} from '../../../types/portfolio';
import type { ResolvedEngineSkill, ResolvedEngineSocialLink } from '../../../lib/crestEngine';
import type { HeroClientCard, HeroClientScrollHandle } from '../../ui/hero-clients-swiper';
import { HeroPageFlip } from '../../ui/hero-page-flip';
import { AvatarStack } from '../../ui/avatar-stack';
import { HeroClientsSwiper } from '../../ui/hero-clients-swiper';
import {
  SwiperVideoCoverflow,
  type SwiperVideoItem,
  type VideoCoverflowScrollHandle,
} from '../../ui/swiper-video-coverflow';
import {
  EdgeBlurCarousel,
  type EdgeBlurCarouselImage,
  type EdgeBlurScrollHandle,
} from '../../ui/edge-blur-carousel';
import { VideoPortfolioFooter } from './VideoPortfolioFooter';

type SceneId = 'hero' | 'videos' | 'images' | 'footer';

interface SceneDescriptor {
  id: SceneId;
  label: string;
}

export interface VideoPortfolioSwiperStageProps {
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
  modalOpen: boolean;
  bgTopRightRef: React.RefObject<HTMLDivElement | null>;
  bgBottomLeftRef: React.RefObject<HTMLDivElement | null>;
  onWarmWork: (item: SwiperVideoItem) => void;
  onOrientationDetected: (id: string, isPortrait: boolean) => void;
  onOpenWork: (item: SwiperVideoItem) => void;
  onOpenHire: (trigger?: HTMLElement | null) => void;
  /** Optional dashboard board clients passed through for typing clarity / future use */
  boardClients?: PortfolioClientEntry[];
}

const EASE_OUT_CSS = 'cubic-bezier(0.22, 1, 0.36, 1)';
const EASE_OUT_MOTION: [number, number, number, number] = [0.22, 1, 0.36, 1];
const SCENE_DURATION_MS = 960;
const HERO_IDLE_AUTO_SCROLL_MS = 9000;

/**
 * Full-viewport (100dvh/100svh) multi-scene Swiper.js stage:
 * ALL 4 scenes transition vertically DOWN -> TOP (ease-out 960ms) and gate progress
 * strictly so scrolling ANYWHERE on a scene walks through that scene's showcase first:
 *   Scene 1 (Hero): Portrait L->R, Identity T->D, Clients strip L->R -> #YouAreNext
 *   Scene 2 (Video Showcase): Customizable heading + finite 3D coverflow (1/N -> N/N)
 *   Scene 3 (Image Showcase): Customizable heading + finite WebGL gallery (1/N -> N/N)
 *   Scene 4 (Torn-Paper Footer): Slides D->T over peeking bottom of Scene 3
 */
export const VideoPortfolioSwiperStage: React.FC<VideoPortfolioSwiperStageProps> = ({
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
  modalOpen,
  bgTopRightRef,
  bgBottomLeftRef,
  onWarmWork,
  onOrientationDetected,
  onOpenWork,
  onOpenHire,
}) => {
  const reduced = useReducedMotion();
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const swiperRef = useRef<SwiperInstance | null>(null);
  const footerScrollRef = useRef<HTMLDivElement | null>(null);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [videoSeen, setVideoSeen] = useState(() => ({
    seen: coverflowItems.length > 0 ? 1 : 0,
    total: coverflowItems.length,
  }));
  const [imageSeen, setImageSeen] = useState(() => ({
    seen: imageGalleryItems.length > 0 ? 1 : 0,
    total: imageGalleryItems.length,
  }));
  const lastNavAtRef = useRef(0);
  const lastTransformedIdxRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const userEngagedHeroRef = useRef(false);
  const autoScrolledHeroRef = useRef(false);
  const touchStartRef = useRef<{ x: number; y: number; inCarousel: boolean } | null>(null);
  const heroClientsControlRef = useRef<HeroClientScrollHandle | null>(null);
  const videoControlRef = useRef<VideoCoverflowScrollHandle | null>(null);
  const imageControlRef = useRef<EdgeBlurScrollHandle | null>(null);

  const scenes: SceneDescriptor[] = useMemo(() => {
    const list: SceneDescriptor[] = [{ id: 'hero', label: 'Profile' }];
    if (coverflowItems.length > 0) list.push({ id: 'videos', label: 'Video Showcase' });
    if (imageGalleryItems.length > 0) list.push({ id: 'images', label: 'Image Showcase' });
    list.push({ id: 'footer', label: 'Contact & Reviews' });
    return list;
  }, [coverflowItems.length, imageGalleryItems.length]);

  const activeSceneId = scenes[Math.min(activeSlideIdx, scenes.length - 1)]?.id ?? 'hero';
  const activeSceneIdRef = useRef<SceneId>(activeSceneId);
  activeSceneIdRef.current = activeSceneId;
  const heroClientsModeRef = useRef(heroRight.mode === 'clients');
  heroClientsModeRef.current = heroRight.mode === 'clients';
  const footerIdx = scenes.length - 1;
  const reducedRef = useRef(Boolean(reduced));
  reducedRef.current = Boolean(reduced);
  const footerIdxRef = useRef(footerIdx);
  footerIdxRef.current = footerIdx;
  const modalOpenRef = useRef(modalOpen);
  modalOpenRef.current = modalOpen;

  const videoTitle = profile.videoShowcaseTitle?.trim() || 'Video Showcase';
  const videoSubtitle =
    profile.videoShowcaseSubtitle?.trim() || 'Selected reels, commercials, and long-form cuts.';
  const imageTitle = profile.imageShowcaseTitle?.trim() || 'Image Showcase';
  const imageSubtitle =
    profile.imageShowcaseSubtitle?.trim() || 'Posters, keyframes, and visual studies.';

  /**
   * Authoritative GPU-only per-scene transform driver keyed directly off `targetIdx`:
   * ALL 4 scenes transition vertically DOWN -> TOP (new scene rises from below).
   * - Footer (node 12:602) slides down-to-top OVER peeking bottom of Scene 3.
   */
  const applySceneTransforms = useCallback(
    (swiper: SwiperInstance, targetIdx = swiper.activeIndex) => {
      const isReduced = reducedRef.current;
      const fIdx = footerIdxRef.current;
      const slides = swiper.slides;
      const clampedTarget = Math.max(0, Math.min(fIdx, targetIdx));
      lastTransformedIdxRef.current = clampedTarget;

      for (let i = 0; i < slides.length; i++) {
        const el = slides[i] as HTMLElement;
        const p = clampedTarget - i; // 0 = active, < 0 = ahead (below), > 0 = behind (above)

        if (isReduced) {
          const isAct = i === clampedTarget;
          el.style.transform = 'translate3d(0, 0, 0)';
          el.style.opacity = isAct ? '1' : '0';
          el.style.zIndex = String(isAct ? 30 : 10);
          el.style.pointerEvents = isAct ? 'auto' : 'none';
          el.style.visibility = 'visible';
          continue;
        }

        if (i === fIdx) {
          // Scene 4 (Torn-Paper Footer): glides down-to-top cleanly above the showcase behind it.
          const isAct = clampedTarget === fIdx;
          el.style.transform = isAct ? 'translate3d(0, 0%, 0)' : 'translate3d(0, 100%, 0)';
          el.style.opacity = '1';
          el.style.zIndex = '40';
          el.style.pointerEvents = isAct ? 'auto' : 'none';
          el.style.visibility = 'visible';
          continue;
        }

        if (i === fIdx - 1 && clampedTarget === fIdx) {
          // Scene directly behind the torn-paper footer stays visible right above the #ECEAE5 ridge.
          el.style.transform = 'translate3d(0, -12%, 0)';
          el.style.opacity = '0.96';
          el.style.zIndex = '15';
          el.style.pointerEvents = 'none';
          el.style.visibility = 'visible';
          continue;
        }

        if (p === 0) {
          // Active Hero / Videos / Images slide — crisp at origin, full pointer access.
          el.style.transform = 'translate3d(0, 0%, 0)';
          el.style.opacity = '1';
          el.style.zIndex = String(20 + i);
          el.style.pointerEvents = 'auto';
          el.style.visibility = 'visible';
        } else if (p < 0) {
          // Upcoming scene waits below viewport and rises DOWN -> TOP.
          el.style.transform = 'translate3d(0, 100%, 0)';
          el.style.opacity = '1';
          el.style.zIndex = String(20 + i);
          el.style.pointerEvents = 'none';
          el.style.visibility = 'visible';
        } else {
          // Past scene lifts gently upward and fades as the next scene rises from below.
          el.style.transform = 'translate3d(0, -14%, 0)';
          el.style.opacity = '0';
          el.style.zIndex = String(10 + i);
          el.style.pointerEvents = 'none';
          el.style.visibility = 'visible';
        }
      }

      // Sync fixed dual studio-light backdrop crossfade directly on GPU opacity (zero React re-renders).
      const progress = fIdx > 0 ? Math.max(0, Math.min(1, clampedTarget / fIdx)) : 0;
      if (bgTopRightRef.current) {
        bgTopRightRef.current.style.opacity = (isReduced ? 1 : 1 - progress).toFixed(3);
      }
      if (bgBottomLeftRef.current) {
        bgBottomLeftRef.current.style.opacity = (isReduced ? 0.35 : progress).toFixed(3);
      }
    },
    [bgTopRightRef, bgBottomLeftRef],
  );

  /** Hides settled offscreen slides and clears temporary will-change hints to free GPU layers. */
  const hideOffscreenSlides = useCallback((swiper: SwiperInstance, targetIdx = swiper.activeIndex) => {
    const fIdx = footerIdxRef.current;
    const clampedTarget = Math.max(0, Math.min(fIdx, targetIdx));
    const slides = swiper.slides;
    for (let i = 0; i < slides.length; i++) {
      const el = slides[i] as HTMLElement;
      const keepVisible = i === clampedTarget || (clampedTarget === fIdx && i === fIdx - 1);
      el.style.visibility = keepVisible ? 'visible' : 'hidden';
      el.style.willChange = 'auto';
    }
  }, []);

  const scheduleHideSettled = useCallback(
    (swiper: SwiperInstance, targetIdx: number, durationMs: number) => {
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = window.setTimeout(() => {
        hideOffscreenSlides(swiper, targetIdx);
        settleTimerRef.current = null;
      }, durationMs + 50);
    },
    [hideOffscreenSlides],
  );

  const applySceneTransition = useCallback(
    (swiper: SwiperInstance, durationMs: number) => {
      const effectiveMs = reducedRef.current ? Math.min(durationMs, 140) : durationMs;
      const timing = effectiveMs > 0 ? EASE_OUT_CSS : '';
      const slides = swiper.slides;
      for (let i = 0; i < slides.length; i++) {
        const el = slides[i] as HTMLElement;
        el.style.willChange = effectiveMs > 0 ? 'transform, opacity' : 'auto';
        el.style.transitionProperty = 'transform, opacity';
        el.style.transitionDuration = `${effectiveMs}ms`;
        el.style.transitionTimingFunction = timing;
      }
      const bgLayers = [bgTopRightRef.current, bgBottomLeftRef.current];
      for (const layer of bgLayers) {
        if (!layer) continue;
        layer.style.transitionProperty = 'opacity';
        layer.style.transitionDuration = `${effectiveMs}ms`;
        layer.style.transitionTimingFunction = timing;
      }
    },
    [bgTopRightRef, bgBottomLeftRef],
  );

  const goToScene = useCallback(
    (index: number, fromWheel = false) => {
      const swiper = swiperRef.current;
      const clamped = Math.max(0, Math.min(scenes.length - 1, index));
      if (!swiper || clamped === swiper.activeIndex) return;
      const now = performance.now();
      // Only guard rapid wheel momentum bounces; explicit keys/buttons/reversals interrupt smoothly mid-flight.
      if (fromWheel && now - lastNavAtRef.current < 260) return;
      lastNavAtRef.current = now;
      const dur = reducedRef.current ? 140 : SCENE_DURATION_MS;
      applySceneTransition(swiper, dur);
      applySceneTransforms(swiper, clamped);
      setActiveSlideIdx(clamped);
      swiper.slideTo(clamped, dur);
      scheduleHideSettled(swiper, clamped, dur);
    },
    [scenes.length, applySceneTransition, applySceneTransforms, scheduleHideSettled],
  );

  const goNextScene = useCallback((fromWheel = false) => {
    const swiper = swiperRef.current;
    if (!swiper) return;
    goToScene(swiper.activeIndex + 1, fromWheel);
  }, [goToScene]);

  const goPrevScene = useCallback((fromWheel = false) => {
    const swiper = swiperRef.current;
    if (!swiper) return;
    goToScene(swiper.activeIndex - 1, fromWheel);
  }, [goToScene]);

  const getActiveControl = useCallback(() => {
    const id = activeSceneIdRef.current;
    if (id === 'hero') return heroClientsModeRef.current ? heroClientsControlRef.current : null;
    if (id === 'videos') return videoControlRef.current;
    if (id === 'images') return imageControlRef.current;
    return null;
  }, []);

  const handleSceneAdvanceButton = useCallback(() => {
    const ctrl = getActiveControl();
    if (ctrl && !ctrl.canExit('next')) {
      ctrl.step(1);
      return;
    }
    goNextScene();
  }, [getActiveControl, goNextScene]);

  // Re-sync transforms whenever reduced-motion toggles or scene count shifts.
  useEffect(() => {
    const swiper = swiperRef.current;
    if (!swiper) return;
    swiper.update();
    applySceneTransforms(swiper, swiper.activeIndex);
    hideOffscreenSlides(swiper, swiper.activeIndex);
  }, [scenes.length, reduced, applySceneTransforms, hideOffscreenSlides]);

  useEffect(
    () => () => {
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
    },
    [],
  );

  // Viewport-wide wheel & keyboard gating (locks completely while any modal is open):
  // Scrolling ANYWHERE on a scene (name, photo, empty backdrop, or carousel) walks through
  // that scene's showcase first and unlocks the next scene only after reaching its end.
  useEffect(() => {
    const container = stageContainerRef.current;
    if (!container) return;

    let wheelAccum = 0;
    let wheelResetTimer = 0;

    const onWheel = (e: WheelEvent) => {
      if (modalOpenRef.current) return;
      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);
      const rawDelta = absX > absY ? e.deltaX : e.deltaY;
      if (Math.abs(rawDelta) < 1) return;

      // Wait briefly while a scene transition is actively sliding in so one momentum burst never skips a whole scene.
      if (performance.now() - lastNavAtRef.current < 480) {
        e.preventDefault();
        wheelAccum = 0;
        return;
      }

      const ctrl = getActiveControl();
      if (ctrl) {
        e.preventDefault();
        const result = ctrl.consumeWheel(rawDelta);
        if (result === 'next') {
          wheelAccum = 0;
          goNextScene(true);
        } else if (result === 'prev') {
          wheelAccum = 0;
          goPrevScene(true);
        }
        return;
      }

      // Non-gated scenes (Hero quote-only fallback or Footer): ignore horizontal-dominant swipes.
      if (absY < absX || absY < 4) return;

      const fScroll = footerScrollRef.current;
      if (swiperRef.current?.activeIndex === footerIdxRef.current && fScroll) {
        const canScrollUp = fScroll.scrollTop > 2;
        const canScrollDown = fScroll.scrollTop + fScroll.clientHeight < fScroll.scrollHeight - 2;
        if ((e.deltaY < 0 && canScrollUp) || (e.deltaY > 0 && canScrollDown)) {
          return;
        }
      }

      e.preventDefault();
      if (Math.sign(wheelAccum) !== 0 && Math.sign(wheelAccum) !== Math.sign(e.deltaY)) {
        wheelAccum = 0;
      }
      wheelAccum += e.deltaY;
      window.clearTimeout(wheelResetTimer);
      wheelResetTimer = window.setTimeout(() => {
        wheelAccum = 0;
      }, 180);

      if (wheelAccum >= 72) {
        wheelAccum = 0;
        goNextScene(true);
      } else if (wheelAccum <= -72) {
        wheelAccum = 0;
        goPrevScene(true);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (modalOpenRef.current) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const ctrl = getActiveControl();
      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        if (ctrl && !ctrl.canExit('next')) ctrl.step(1);
        else goNextScene();
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        if (ctrl && !ctrl.canExit('prev')) ctrl.step(-1);
        else goPrevScene();
      } else if (e.key === 'Home') {
        e.preventDefault();
        goToScene(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        if (ctrl && !ctrl.canExit('next')) ctrl.step(1);
        else goToScene(footerIdxRef.current);
      }
    };

    container.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(wheelResetTimer);
      container.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [getActiveControl, goNextScene, goPrevScene, goToScene]);

  // Mobile vertical touch gesture handler (never hijacks horizontal drags inside carousels or pageflip).
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (modalOpenRef.current || e.touches.length !== 1) return;
    const t = e.touches[0];
    const target = e.target as HTMLElement | null;
    const inCarousel = Boolean(
      target?.closest('.cf-vid-clients-stage, .cf-ring-stage, .cf-hero-pageflip, [data-edge-blur-root="true"]'),
    );
    touchStartRef.current = { x: t.clientX, y: t.clientY, inCarousel };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || modalOpenRef.current || e.changedTouches.length !== 1) return;

    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    // Require a clear vertical flick — inside carousels require stricter vertical intent.
    const minY = start.inCarousel ? 72 : 48;
    const ratio = start.inCarousel ? 1.85 : 1.35;
    if (absY < minY || absY < absX * ratio) return;

    // On footer with inner scroll overflow, respect scroll position before closing footer.
    const fScroll = footerScrollRef.current;
    if (swiperRef.current?.activeIndex === footerIdxRef.current && fScroll) {
      if (dy > 0 && fScroll.scrollTop > 2) return;
      if (dy < 0 && fScroll.scrollTop + fScroll.clientHeight < fScroll.scrollHeight - 2) return;
    }

    const ctrl = getActiveControl();
    if (dy < 0) {
      if (ctrl && !ctrl.canExit('next')) ctrl.step(1);
      else goNextScene();
    } else {
      if (ctrl && !ctrl.canExit('prev')) ctrl.step(-1);
      else goPrevScene();
    }
  };

  const handleVideoProgress = useCallback((seen: number, total: number) => {
    setVideoSeen((prev) => (prev.seen === seen && prev.total === total ? prev : { seen, total }));
  }, []);

  const handleImageProgress = useCallback((seen: number, total: number) => {
    setImageSeen((prev) => (prev.seen === seen && prev.total === total ? prev : { seen, total }));
  }, []);

  const nextAfterVideosLabel =
    imageGalleryItems.length > 0 ? imageTitle : 'Contact';

  // Scene 1 mounts cleanly once the intro loader finishes (or immediately under reduced motion).
  const heroReady = !introActive || Boolean(reduced);

  // Gently auto-advance from Scene 1 to Scene 2 only if the visitor stays completely idle.
  // Any wheel/touch/click/key permanently cancels auto-scroll; mouse movement resets the timer.
  useEffect(() => {
    if (
      activeSceneId !== 'hero' ||
      !heroReady ||
      modalOpen ||
      reduced ||
      scenes.length < 2 ||
      userEngagedHeroRef.current ||
      autoScrolledHeroRef.current
    ) {
      return;
    }

    let timer = 0;

    const clearTimer = () => {
      if (timer) {
        window.clearTimeout(timer);
        timer = 0;
      }
    };

    const armTimer = () => {
      clearTimer();
      if (
        userEngagedHeroRef.current ||
        autoScrolledHeroRef.current ||
        document.hidden ||
        activeSceneIdRef.current !== 'hero' ||
        modalOpenRef.current
      ) {
        return;
      }
      timer = window.setTimeout(() => {
        if (
          userEngagedHeroRef.current ||
          autoScrolledHeroRef.current ||
          document.hidden ||
          activeSceneIdRef.current !== 'hero' ||
          modalOpenRef.current
        ) {
          return;
        }
        autoScrolledHeroRef.current = true;
        goNextScene(false);
      }, HERO_IDLE_AUTO_SCROLL_MS);
    };

    const markActive = () => {
      userEngagedHeroRef.current = true;
      clearTimer();
    };

    const onVisibility = () => {
      if (document.hidden) clearTimer();
      else armTimer();
    };

    armTimer();
    window.addEventListener('wheel', markActive, { passive: true });
    window.addEventListener('touchstart', markActive, { passive: true });
    window.addEventListener('pointerdown', markActive, { passive: true });
    window.addEventListener('keydown', markActive);
    window.addEventListener('pointermove', armTimer, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearTimer();
      window.removeEventListener('wheel', markActive);
      window.removeEventListener('touchstart', markActive);
      window.removeEventListener('pointerdown', markActive);
      window.removeEventListener('keydown', markActive);
      window.removeEventListener('pointermove', armTimer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [activeSceneId, heroReady, modalOpen, reduced, scenes.length, goNextScene]);

  return (
    <div
      ref={stageContainerRef}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="cf-vid-stage relative z-10 w-full overflow-hidden"
    >
      <Swiper
        modules={[A11y]}
        slidesPerView={1}
        speed={reduced ? 140 : SCENE_DURATION_MS}
        virtualTranslate
        allowTouchMove={false}
        simulateTouch={false}
        touchStartPreventDefault={false}
        resistanceRatio={0}
        a11y={{
          containerMessage: 'Portfolio showcase scenes',
          containerRoleDescriptionMessage: 'presentation',
        }}
        onSwiper={(s) => {
          swiperRef.current = s;
          applySceneTransition(s, 0);
          applySceneTransforms(s, s.activeIndex);
          hideOffscreenSlides(s, s.activeIndex);
        }}
        onSlideChange={(s) => {
          setActiveSlideIdx(s.activeIndex);
          // Avoid duplicate inline transform writes when `goToScene` already applied `s.activeIndex`.
          if (lastTransformedIdxRef.current !== s.activeIndex) {
            applySceneTransforms(s, s.activeIndex);
          }
        }}
        onResize={(s) => {
          applySceneTransforms(s, s.activeIndex);
          hideOffscreenSlides(s, s.activeIndex);
        }}
        className="cf-vid-master-swiper h-full w-full"
      >
        {scenes.map((scene, idx) => {
          const isActive = idx === activeSlideIdx;
          const isFooter = scene.id === 'footer';

          return (
            <SwiperSlide
              key={scene.id}
              data-scene-id={scene.id}
              aria-hidden={!isActive ? true : undefined}
              inert={!isActive ? true : undefined}
              className="cf-vid-master-slide"
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
              }}
            >
              {scene.id === 'hero' && (
                <section
                  aria-label="Profile and About"
                  className="cf-vid-main-pad relative h-full w-full px-4 sm:px-6 lg:px-8 pt-5 pb-14 sm:pt-6 sm:pb-14 flex items-center overflow-y-auto md:overflow-hidden"
                >
                  <div className="w-full grid grid-cols-1 lg:grid-cols-[minmax(320px,38%)_minmax(0,1fr)] xl:grid-cols-[minmax(360px,440px)_minmax(0,1fr)] gap-5 sm:gap-8 lg:gap-12 items-stretch my-auto">
                    {/* FigJam image 1: HeroPageFlip enters left -> right (ease-out) */}
                    <motion.div
                      initial={
                        reduced
                          ? { opacity: 1, transform: 'translate3d(0, 0, 0)' }
                          : { opacity: 0, transform: 'translate3d(-64px, 0, 0)' }
                      }
                      animate={
                        heroReady
                          ? { opacity: 1, transform: 'translate3d(0, 0, 0)' }
                          : { opacity: 0, transform: 'translate3d(-64px, 0, 0)' }
                      }
                      transition={{ duration: reduced ? 0.12 : 0.56, ease: EASE_OUT_MOTION }}
                      className="flex items-stretch -ml-4 sm:-ml-6 lg:-ml-8"
                    >
                      <HeroPageFlip
                        name={profile.name}
                        image={profileImage}
                        dark
                        active={!introActive}
                        swayActive={activeSceneId === 'hero' && !introActive && !modalOpen}
                        className="h-[268px] sm:h-[380px] lg:h-[min(74svh,560px)] lg:min-h-[460px]"
                      />
                    </motion.div>

                    <div className="min-w-0 flex flex-col justify-between gap-4 sm:gap-6 py-1 sm:py-3 lg:py-4">
                      {/* FigJam image 2: Identity block enters top -> down (ease-out); socials stay footer-only */}
                      <motion.div
                        initial={
                          reduced
                            ? { opacity: 1, transform: 'translate3d(0, 0, 0)' }
                            : { opacity: 0, transform: 'translate3d(0, -48px, 0)' }
                        }
                        animate={
                          heroReady
                            ? { opacity: 1, transform: 'translate3d(0, 0, 0)' }
                            : { opacity: 0, transform: 'translate3d(0, -48px, 0)' }
                        }
                        transition={{
                          duration: reduced ? 0.12 : 0.54,
                          delay: reduced ? 0 : 0.07,
                          ease: EASE_OUT_MOTION,
                        }}
                        className="space-y-3 sm:space-y-5 min-w-0"
                      >
                        <div className="space-y-1.5 min-w-0">
                          <h1 className="cf-vid-name text-[38px] sm:text-6xl lg:text-[64px] xl:text-[74px] leading-[1.03]">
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
                          <p className="cf-vid-sub text-[14px] sm:text-[17px] leading-relaxed max-w-2xl whitespace-pre-line line-clamp-4 sm:line-clamp-none">
                            {profile.bio || profile.aboutText}
                          </p>
                        )}

                        <div className="pt-0.5 flex flex-wrap items-center gap-3.5">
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
                        </div>
                      </motion.div>

                      {/* FigJam image 3: Previous clients & hashtags enters left -> right (ease-out) */}
                      <motion.div
                        initial={
                          reduced
                            ? { opacity: 1, transform: 'translate3d(0, 0, 0)' }
                            : { opacity: 0, transform: 'translate3d(-40px, 0, 0)' }
                        }
                        animate={
                          heroReady
                            ? { opacity: 1, transform: 'translate3d(0, 0, 0)' }
                            : { opacity: 0, transform: 'translate3d(-40px, 0, 0)' }
                        }
                        transition={{
                          duration: reduced ? 0.12 : 0.56,
                          delay: reduced ? 0 : 0.14,
                          ease: EASE_OUT_MOTION,
                        }}
                        className="min-w-0"
                      >
                        {heroRight.mode === 'clients' ? (
                          <HeroClientsSwiper
                            works={works}
                            clients={heroRight.clients}
                            hashtags={heroRight.hashtags}
                            onWorkWithMe={() => onOpenHire()}
                            onAdvancePastCta={() => goNextScene(true)}
                            controlRef={heroClientsControlRef}
                            paused={introActive || modalOpen}
                            activeScene={activeSceneId === 'hero'}
                          />
                        ) : (
                          <div className="cf-vid-inner-bubble flex flex-col justify-between gap-4 px-5 py-5 sm:px-7 sm:py-6 min-h-[156px] sm:min-h-[192px]">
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
                                onClick={(e) => onOpenHire(e.currentTarget)}
                                className="cf-vid-next-btn inline-flex items-center gap-2 h-[34px] px-4 rounded-full text-xs font-semibold cursor-pointer"
                              >
                                <span className="cf-vid-next-label">Work with me</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </motion.div>
                    </div>
                  </div>

                  {/* Subtle center-bottom scroll cue (clicking jumps smoothly to Scene 2) */}
                  {scenes.length > 1 && (
                    <motion.div
                      initial={
                        reduced
                          ? { opacity: 1 }
                          : { opacity: 0, transform: 'translate3d(-50%, 8px, 0)' }
                      }
                      animate={
                        heroReady && activeSceneId === 'hero'
                          ? { opacity: 1, transform: 'translate3d(-50%, 0, 0)' }
                          : { opacity: 0, transform: 'translate3d(-50%, 8px, 0)' }
                      }
                      transition={{
                        duration: reduced ? 0.12 : 0.45,
                        delay: reduced ? 0 : 0.65,
                        ease: EASE_OUT_MOTION,
                      }}
                      className="pointer-events-none absolute bottom-4 sm:bottom-5 left-1/2 z-30"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          userEngagedHeroRef.current = true;
                          goNextScene(false);
                        }}
                        className="cf-scroll-cue pointer-events-auto inline-flex items-center gap-2 rounded-full border border-transparent px-3.5 py-1.5 text-[11px] font-medium tracking-[0.06em] cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F7F7F8]"
                      >
                        <span
                          aria-hidden="true"
                          className="relative inline-flex h-[18px] w-[11px] items-start justify-center rounded-full border border-current/45 pt-[3px]"
                        >
                          <span className="cf-scroll-cue-dot h-[3.5px] w-[2px] rounded-full bg-current" />
                        </span>
                        <span>Scroll to see more</span>
                        <ChevronDown
                          size={12}
                          strokeWidth={2}
                          aria-hidden="true"
                          className="cf-scroll-cue-chevron -ml-0.5"
                        />
                      </button>
                    </motion.div>
                  )}
                </section>
              )}

              {scene.id === 'videos' && (
                <section
                  id="video-work-section"
                  aria-label={videoTitle}
                  className="cf-vid-main-pad h-full w-full px-4 sm:px-6 lg:px-8 pt-10 pb-8 sm:pt-8 sm:pb-8 flex flex-col justify-center gap-4 sm:gap-5"
                >
                  <header className="w-full flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 px-1 sm:px-2">
                    <div className="min-w-0 space-y-1">
                      <h2 className="cf-vid-heading text-[26px] sm:text-[34px] lg:text-[40px] leading-[1.06] text-[#F7F7F8]">
                        {videoTitle}
                      </h2>
                      <p
                        className="cf-vid-sub text-[13px] sm:text-[15px] leading-snug max-w-xl"
                        style={{ color: 'var(--cf-vid-subtle)' }}
                      >
                        {videoSubtitle}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className="cf-vid-mono text-[11px] uppercase tracking-[0.08em]"
                        style={{ color: 'var(--cf-vid-subtle)' }}
                      >
                        {videoSeen.seen} / {videoSeen.total}
                      </span>
                      <button
                        type="button"
                        onClick={handleSceneAdvanceButton}
                        className="cf-vid-pill inline-flex items-center gap-1.5 min-h-[34px] px-3.5 text-[11.5px] font-semibold cursor-pointer"
                      >
                        <span>
                          {coverflowItems.length > 0 && videoSeen.seen < videoSeen.total
                            ? 'Next'
                            : nextAfterVideosLabel}
                        </span>
                        <ArrowRight size={13} aria-hidden="true" />
                      </button>
                    </div>
                  </header>

                  <div className="w-full min-h-0">
                    <SwiperVideoCoverflow
                      key="swiper-videos"
                      kind="video"
                      items={coverflowItems}
                      initialIndex={0}
                      finite
                      dark
                      paused={introActive || modalOpen}
                      activeScene={activeSceneId === 'videos'}
                      label="Video and reel showcase carousel"
                      onWarm={onWarmWork}
                      onOrientationDetected={onOrientationDetected}
                      onOpen={onOpenWork}
                      onReachedStart={() => goPrevScene(true)}
                      onReachedEnd={() => goNextScene(true)}
                      onProgressChange={handleVideoProgress}
                      controlRef={videoControlRef}
                    />
                  </div>
                </section>
              )}

              {scene.id === 'images' && (
                <section
                  id="image-work-section"
                  aria-label={imageTitle}
                  className="cf-vid-main-pad h-full w-full px-4 sm:px-6 lg:px-8 pt-10 pb-8 sm:pt-8 sm:pb-8 flex flex-col justify-center gap-4 sm:gap-5"
                >
                  <header className="w-full flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 px-1 sm:px-2">
                    <div className="min-w-0 space-y-1">
                      <h2 className="cf-vid-heading text-[26px] sm:text-[34px] lg:text-[40px] leading-[1.06] text-[#F7F7F8]">
                        {imageTitle}
                      </h2>
                      <p
                        className="cf-vid-sub text-[13px] sm:text-[15px] leading-snug max-w-xl"
                        style={{ color: 'var(--cf-vid-subtle)' }}
                      >
                        {imageSubtitle}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className="cf-vid-mono text-[11px] uppercase tracking-[0.08em]"
                        style={{ color: 'var(--cf-vid-subtle)' }}
                      >
                        {imageSeen.seen} / {imageSeen.total}
                      </span>
                      <button
                        type="button"
                        onClick={handleSceneAdvanceButton}
                        className="cf-vid-pill inline-flex items-center gap-1.5 min-h-[34px] px-3.5 text-[11.5px] font-semibold cursor-pointer"
                      >
                        <span>
                          {imageGalleryItems.length > 0 && imageSeen.seen < imageSeen.total
                            ? 'Next'
                            : 'Contact'}
                        </span>
                        <ArrowRight size={13} aria-hidden="true" />
                      </button>
                    </div>
                  </header>

                  <div className="w-full min-h-0" data-edge-blur-root="true">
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
                      loop={false}
                      autoplay={false}
                      duration={1.75}
                      pauseOnHover
                      arrows
                      dots
                      wheelToHorizontal
                      dark
                      activeScene={activeSceneId === 'images' && !introActive && !modalOpen}
                      onReachedStart={() => goPrevScene(true)}
                      onAllSeen={() => goNextScene(true)}
                      onProgressChange={handleImageProgress}
                      controlRef={imageControlRef}
                      label="Image showcase gallery"
                    />
                  </div>
                </section>
              )}

              {isFooter && (
                <div
                  ref={footerScrollRef}
                  className="h-full w-full flex flex-col justify-end overflow-y-auto overscroll-contain bg-transparent"
                >
                  <VideoPortfolioFooter
                    name={profile.name}
                    username={profile.username}
                    location={profile.location}
                    responseTimeText={profile.responseTimeText}
                    socialLinks={resolvedSocialLinks}
                    testimonials={testimonials}
                    activeScene={activeSceneId === 'footer'}
                    onOpenHire={onOpenHire}
                    onScrollToTop={() => goToScene(0)}
                  />
                </div>
              )}
            </SwiperSlide>
          );
        })}
      </Swiper>
    </div>
  );
};

export default VideoPortfolioSwiperStage;
