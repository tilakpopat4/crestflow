import gsap from 'gsap';

export const GSAP_PALETTE = Object.freeze({
  black: '#000000',
  charcoal: '#1A1A1A',
  darkGray: '#404040',
  midGray: '#808080',
  lightGray: '#BFBFBF',
  white: '#FFFFFF',
});

const STYLE_ID = 'gs-train-monochrome-styles';

/** Injects CrestFlow Allo Round + G2 superellipse styles for the bottom strip, reduced bar, and loader. */
export function ensureGsapStripStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;

  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .gs-train-strip {
      position: fixed;
      left: 0;
      right: 0;
      bottom: 0;
      width: 100%;
      height: 180px;
      pointer-events: none;
      z-index: 9998;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      overflow: visible;
      background: transparent;
      opacity: 1;
    }
    .gs-train-strip svg {
      display: block;
      width: 100%;
      height: 100%;
      overflow: visible;
      pointer-events: none;
      background: transparent;
    }
    .gs-reduced-wrap {
      pointer-events: none;
      width: min(520px, calc(100% - 48px));
      margin-bottom: 30px;
      background: ${GSAP_PALETTE.white};
      border: 0;
      border-radius: 26px;
      corner-shape: superellipse(2);
      padding: 12px 16px;
      box-sizing: border-box;
      box-shadow:
        inset 0 1px 0 0 rgba(255, 255, 255, 0.94),
        0 4px 12px -2px rgba(26, 26, 26, 0.06),
        0 16px 32px -10px rgba(26, 26, 26, 0.12);
      opacity: 1;
    }
    .gs-reduced-track {
      width: 100%;
      height: 8px;
      border-radius: 9999px;
      background: rgba(26, 26, 26, 0.08);
      overflow: hidden;
    }
    .gs-reduced-fill {
      width: 100%;
      height: 100%;
      border-radius: 9999px;
      background: ${GSAP_PALETTE.charcoal};
      transform-origin: left center;
      transform: scaleX(0);
    }
    .gs-loader-overlay {
      position: fixed;
      left: 50%;
      bottom: 48px;
      transform: translateX(-50%);
      pointer-events: none;
      z-index: 10000;
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 10px 18px;
      background: ${GSAP_PALETTE.white};
      color: ${GSAP_PALETTE.charcoal};
      border: 0;
      border-radius: 9999px;
      box-shadow:
        inset 0 1px 0 0 rgba(255, 255, 255, 0.94),
        0 4px 12px -2px rgba(26, 26, 26, 0.06),
        0 18px 36px -12px rgba(26, 26, 26, 0.14);
      font-family: "Allo", system-ui, -apple-system, sans-serif;
      font-variation-settings: "ROND" 100;
      font-size: 13px;
      font-weight: 600;
      letter-spacing: -0.01em;
      opacity: 0;
    }
    .gs-loader-dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: ${GSAP_PALETTE.charcoal};
      opacity: 0.35;
    }
    @media (max-width: 767px) {
      .gs-train-strip { height: 130px; }
      .gs-reduced-wrap { margin-bottom: 18px; }
    }
  `;
  document.head.appendChild(style);
}

/** Creates a CrestFlow floating G2 pill loader shown while a dashboard Promise is pending. */
export function createGsapLoaderOverlay() {
  const el = document.createElement('div');
  el.className = 'gs-loader-overlay';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');

  const dot = document.createElement('span');
  dot.className = 'gs-loader-dot';
  const text = document.createElement('span');
  text.textContent = 'Loading workspace';
  el.append(dot, text);
  return { el, dot };
}

/** Creates a CrestFlow G2 monochrome pill bar for reduced-motion mode. */
export function createReducedMotionBar(totalSteps) {
  const wrap = document.createElement('div');
  wrap.className = 'gs-reduced-wrap';
  wrap.setAttribute('role', 'progressbar');
  wrap.setAttribute('aria-valuemin', '0');
  wrap.setAttribute('aria-valuemax', String(totalSteps));
  wrap.setAttribute('aria-valuenow', '0');

  const track = document.createElement('div');
  track.className = 'gs-reduced-track';
  const fill = document.createElement('div');
  fill.className = 'gs-reduced-fill';
  track.appendChild(fill);
  wrap.appendChild(track);
  return { wrap, fill };
}

/** Displays loader pill while Promise finishes and returns cleanup handle. */
export function mountPendingLoader() {
  const { el, dot } = createGsapLoaderOverlay();
  document.body.appendChild(el);
  const tl = gsap.timeline()
    .to(el, { opacity: 1, duration: 0.18, ease: 'power1.out' })
    .to(dot, { opacity: 1, duration: 0.45, repeat: -1, yoyo: true, ease: 'sine.inOut' });
  return {
    tl,
    cleanup() {
      tl.kill();
      if (el.parentNode) el.parentNode.removeChild(el);
    },
  };
}

/** Fades in dashboard container smoothly via GSAP transform + opacity transition. */
export function fadeInDashboardEl(dashboardElement) {
  if (!dashboardElement) return null;
  dashboardElement.hidden = false;
  return gsap.fromTo(
    dashboardElement,
    { opacity: 0, y: 10 },
    { opacity: 1, y: 0, duration: 0.55, ease: 'power2.out' },
  );
}

/** Rolls train slowly into view from off-screen left until resting cleanly at targetIdx. */
export function buildEntryTimeline(scene, smoke, proxy, targetIdx, onSync) {
  const targetX = scene.getStationX(targetIdx);
  const entryX = Math.min(-115, targetX - 380);
  proxy.x = entryX;
  proxy.speed = 0;
  gsap.set([scene.smokeLayer, scene.trainRoot], { opacity: 1 });
  gsap.set(scene.trainRoot, { x: entryX });
  gsap.fromTo(scene.trackLayer, { opacity: 0 }, { opacity: 1, duration: 0.48, ease: 'power2.out' });
  scene.updateKinematics(entryX, 0);
  smoke?.reset();
  return gsap.timeline({ onUpdate: onSync }).to(proxy, {
    x: targetX,
    duration: 2.2,
    ease: 'power2.out',
    onComplete: () => scene.setActiveStep(targetIdx),
  });
}

/** Places the train cleanly at startIdx or rolls it in smoothly from off-screen left. */
export function initSvgScenePosition(scene, smoke, proxy, startIdx, enterFromLeft, onSync) {
  if (enterFromLeft && startIdx === 0) {
    const tl = buildEntryTimeline(scene, smoke, proxy, 0, onSync);
    return { tl, prevX: proxy.x };
  }
  const startX = scene.getStationX(startIdx);
  proxy.x = startX;
  gsap.set(scene.trainRoot, { x: startX, opacity: 1 });
  scene.updateKinematics(startX, 0);
  scene.setActiveStep(startIdx);
  return { tl: null, prevX: startX };
}

/** Runs the <2s pause, gentle power3.in exit off-screen right, and overlapped track/smoke dissolve. */
export function buildExitTimeline(scene, smoke, proxy, onSync, onDone) {
  const exitX = scene.getViewWidth() + 340;
  return gsap.timeline({ onComplete: onDone })
    .to({}, { duration: 0.18 })
    .to(proxy, { x: exitX, duration: 1.38, ease: 'power3.in', onUpdate: onSync })
    .call(() => smoke?.setSpawning(false), [], '-=0.36')
    .to(
      [scene.smokeLayer, scene.trackLayer, scene.trainRoot],
      {
        opacity: 0,
        duration: 0.58,
        ease: 'power2.inOut',
        onUpdate: () => smoke?.setGlobalOpacity(Number(gsap.getProperty(scene.smokeLayer, 'opacity'))),
      },
      '-=0.36',
    );
}

/** Syncs train translation, wheel/rod kinematics, and smoothed velocity from GSAP proxy. */
export function syncTrainVisuals(scene, proxy, prevX) {
  const dx = Math.abs(proxy.x - prevX);
  const dt = Math.max(0.008, gsap.ticker.deltaRatio(60) / 60);
  const targetSpeed = Math.min(2.2, dx / dt / 170);
  proxy.speed += (targetSpeed - proxy.speed) * 0.14;
  gsap.set(scene.trainRoot, { x: proxy.x });
  scene.updateKinematics(proxy.x, proxy.speed);
  return proxy.x;
}

/** Restores SVG track, train, lights, and smoke layers back to station 0. */
export function resetSvgSceneVisuals(scene, smoke, proxy) {
  const originX = scene.getStationX(0);
  proxy.x = originX;
  proxy.speed = 0;
  gsap.set([scene.trackLayer, scene.smokeLayer, scene.trainRoot], { opacity: 1 });
  gsap.set(scene.trainRoot, { x: originX });
  scene.updateKinematics(originX, 0);
  scene.lights?.reset();
  scene.setActiveStep(0);
  smoke?.reset();
  return originX;
}
