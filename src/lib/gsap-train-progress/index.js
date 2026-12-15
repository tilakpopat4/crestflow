import gsap from 'gsap';
import { createSvgTrainScene, resizeSvgSceneKeepStation } from './svgScene.js';
import { createSvgSmokeSystem } from './svgSmoke.js';
import {
  ensureGsapStripStyles, createReducedMotionBar, mountPendingLoader, fadeInDashboardEl,
  initSvgScenePosition, buildExitTimeline, syncTrainVisuals, resetSvgSceneVisuals,
} from './svgStyles.js';

/**
 * Reusable GSAP + Inline SVG monochrome onboarding steam train progress controller.
 */
export class GsapTrainProgress {
  constructor(options = {}) {
    this.totalSteps = Math.max(1, Number(options.totalSteps) || 4);
    this.startAtFirstStation = Boolean(options.startAtFirstStation);
    this.enterFromLeft = Boolean(options.enterFromLeft);
    this.stationMaxIdx = this.startAtFirstStation ? Math.max(0, this.totalSteps - 1) : this.totalSteps;
    this.container = options.container || document.body;
    this.onFinished = typeof options.onFinished === 'function' ? options.onFinished : null;
    this.onStepChange = typeof options.onStepChange === 'function' ? options.onStepChange : null;
    this.dashboardElement = options.dashboardElement || null;
    this.onDashboardReady = typeof options.onDashboardReady === 'function' ? options.onDashboardReady : null;

    this.reducedMotion = false;
    this.destroyed = false;
    this.runToken = 0;
    this.proxy = { x: 0, speed: 0 };
    this.prevX = 0;
    this.stripEl = this.scene = this.smoke = this.reducedUi = this.loaderHandle = null;
    this.mm = this.stepTl = this.exitTl = this.dashTl = this.resizeObserver = null;
    this._smokeLastMs = 0;
    this._resetRunState();

    this._onTickSmoke = this._onTickSmoke.bind(this);
    this._onResize = this._onResize.bind(this);
    this._onVisibility = this._onVisibility.bind(this);

    ensureGsapStripStyles();
    this._mount();
  }

  _resetRunState() {
    this.targetStep = 0;
    this.arrivedStep = 0;
    this.exitStarted = false;
    this.exited = false;
    this.dashboardSettled = false;
    this.dashboardPromise = null;
  }

  _clearTransientUi() {
    this.loaderHandle?.cleanup();
    this.loaderHandle = null;
    this.dashTl?.kill();
    this.dashTl = null;
  }

  _mount() {
    this.stripEl = document.createElement('div');
    this.stripEl.className = 'gs-train-strip';
    this.container.appendChild(this.stripEl);
    this.mm = gsap.matchMedia();
    this.mm.add('(prefers-reduced-motion: reduce)', () => {
      this.reducedMotion = true;
      this._mountReducedMode();
      return () => { this.reducedUi = null; if (this.stripEl) this.stripEl.innerHTML = ''; };
    });
    this.mm.add('(prefers-reduced-motion: no-preference)', () => {
      this.reducedMotion = false;
      this._mountSvgMode();
      return () => this._teardownSvgMode();
    });
    document.addEventListener('visibilitychange', this._onVisibility);
  }

  _mountReducedMode() {
    this.reducedUi = createReducedMotionBar(this.totalSteps);
    if (this.stripEl) this.stripEl.innerHTML = '';
    this.stripEl.appendChild(this.reducedUi.wrap);
    gsap.set(this.reducedUi.fill, { scaleX: this.targetStep / this.totalSteps });
    gsap.set(this.stripEl, { opacity: 1 });
  }

  _mountSvgMode() {
    this.reducedUi = null;
    if (this.stripEl) this.stripEl.innerHTML = '';
    this.scene = createSvgTrainScene(this.totalSteps, { startAtFirstStation: this.startAtFirstStation });
    this.stripEl.appendChild(this.scene.svg);
    this.smoke = createSvgSmokeSystem(this.scene.smokeLayer);
    this._onResize();
    const startIdx = Math.min(this.stationMaxIdx, this.arrivedStep);
    const init = initSvgScenePosition(this.scene, this.smoke, this.proxy, startIdx, this.enterFromLeft, () => this._syncTrainFromProxy());
    this.stepTl = init.tl;
    this.prevX = init.prevX;

    window.addEventListener('resize', this._onResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this._onResize);
      this.resizeObserver.observe(this.stripEl);
    }
    this._smokeLastMs = performance.now();
    gsap.ticker.add(this._onTickSmoke);
  }

  _teardownSvgMode() {
    window.removeEventListener('resize', this._onResize);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    gsap.ticker.remove(this._onTickSmoke);
    this._clearTimelines();
    this.scene?.lights?.kill();
    this.scene?.svg?.parentNode?.removeChild(this.scene.svg);
    this.scene = this.smoke = null;
  }

  _onResize() {
    if (!this.scene || !this.stripEl || this.exitStarted) return;
    const stationIdx = Math.min(this.stationMaxIdx, this.arrivedStep);
    this.prevX = resizeSvgSceneKeepStation(
      this.scene, this.stripEl, this.proxy, stationIdx, this.stationMaxIdx, Boolean(this.stepTl?.isActive()),
    );
  }

  _onVisibility() {
    const paused = document.hidden;
    if (!paused) this._smokeLastMs = performance.now();
    this.scene?.lights?.setPaused(paused);
    [this.stepTl, this.exitTl, this.loaderHandle?.tl].forEach((tl) => (paused ? tl?.pause() : tl?.resume()));
  }

  _onTickSmoke() {
    if (!this.scene || !this.smoke || document.hidden || this.destroyed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this._smokeLastMs) / 1000));
    this._smokeLastMs = now;
    if (!this.stepTl?.isActive() && !this.exitStarted && this.proxy.speed > 0.004) {
      this.proxy.speed *= Math.exp(-5.5 * dt);
      if (this.proxy.speed < 0.004) this.proxy.speed = 0;
      this.scene.updateKinematics(this.proxy.x, this.proxy.speed);
    }
    const c = this.scene.getChimneyCoords(this.proxy.x);
    this.smoke.update(dt, c.x, c.y, this.proxy.speed);
  }

  _syncTrainFromProxy() { if (this.scene) this.prevX = syncTrainVisuals(this.scene, this.proxy, this.prevX); }

  _startDashboardPromise() {
    if (this.dashboardPromise) return;
    const token = this.runToken;
    this.dashboardSettled = false;
    this.dashboardPromise = Promise.resolve()
      .then(() => this.onFinished?.())
      .finally(() => { if (token === this.runToken) this.dashboardSettled = true; });
  }

  _beginExitSequence() {
    if (!this.scene || this.exitStarted) return;
    this.exitStarted = true;
    this._startDashboardPromise();
    this.exitTl = buildExitTimeline(
      this.scene, this.smoke, this.proxy, () => this._syncTrainFromProxy(), () => this._finishAfterExit(),
    );
  }

  async _finishAfterExit() {
    const token = this.runToken;
    if (!this.dashboardSettled && this.dashboardPromise) {
      this.loaderHandle = mountPendingLoader();
      await this.dashboardPromise;
      if (token !== this.runToken || this.destroyed) return;
    }
    this.loaderHandle?.cleanup();
    this.loaderHandle = null;
    this.exited = true;
    this._killAndRemoveSvg();
    this.dashTl?.kill();
    this.dashTl = fadeInDashboardEl(this.dashboardElement);
    this.onDashboardReady?.();
  }

  _clearTimelines() {
    if (this.stepTl) { this.stepTl.kill(); this.stepTl = null; }
    if (this.exitTl) { this.exitTl.kill(); this.exitTl = null; }
  }

  _killAndRemoveSvg() {
    this._clearTimelines();
    this.mm?.revert();
    this.mm = null;
    this.stripEl?.parentNode?.removeChild(this.stripEl);
    this.stripEl = null;
  }

  _enqueueStationTween(stationIdx, duration, onArrived) {
    if (!this.stepTl || !this.stepTl.isActive()) {
      this.stepTl?.kill();
      this.stepTl = gsap.timeline({ onUpdate: () => this._syncTrainFromProxy() });
    }
    this.stepTl.to(this.proxy, {
      x: this.scene.getStationX(stationIdx),
      duration,
      ease: 'sine.inOut',
      onComplete: () => {
        this.scene?.setActiveStep(stationIdx);
        onArrived();
      },
    });
  }

  /** Advances onboarding to the next station or triggers the <2s completion sequence. */
  completeStep() {
    if (this.destroyed || this.exitStarted || this.exited || this.targetStep >= this.totalSteps) return this.targetStep;
    this.targetStep += 1;
    const stepNum = this.targetStep;
    this.onStepChange?.(stepNum, this.totalSteps);

    if (this.reducedMotion && this.reducedUi) {
      this.arrivedStep = stepNum;
      gsap.to(this.reducedUi.fill, { scaleX: stepNum / this.totalSteps, duration: 0.2, ease: 'power2.out' });
      if (stepNum >= this.totalSteps) {
        this.exitStarted = true;
        this._startDashboardPromise();
        this.exitTl = gsap.to(this.stripEl, { opacity: 0, duration: 0.26, ease: 'power2.out', onComplete: () => this._finishAfterExit() });
      }
      return stepNum;
    }

    if (!this.scene) return stepNum;
    if (this.startAtFirstStation && stepNum >= this.totalSteps) {
      this.arrivedStep = stepNum;
      if (this.stepTl?.isActive()) this.stepTl.call(() => !this.exitStarted && this._beginExitSequence());
      else this._beginExitSequence();
      return stepNum;
    }
    const targetStation = Math.min(this.stationMaxIdx, stepNum);
    this._enqueueStationTween(targetStation, 1.85, () => {
      this.arrivedStep = Math.max(this.arrivedStep, stepNum);
      if (this.arrivedStep >= this.totalSteps && !this.exitStarted) this._beginExitSequence();
    });
    const pending = Math.max(1, this.targetStep - this.arrivedStep);
    this.stepTl.timeScale(Math.min(1.75, 1 + (pending - 1) * 0.25));
    return stepNum;
  }

  /** Smoothly moves backward or forward cleanly to a specific 0-based station index. */
  goToStep(completedSteps) {
    if (this.destroyed || this.exitStarted || this.exited) return;
    const clamped = Math.max(0, Math.min(this.stationMaxIdx, completedSteps));
    this.targetStep = clamped;
    this.onStepChange?.(clamped, this.totalSteps);
    if (this.reducedMotion && this.reducedUi) {
      this.arrivedStep = clamped;
      gsap.to(this.reducedUi.fill, { scaleX: clamped / this.totalSteps, duration: 0.2, ease: 'power2.out' });
      return;
    }
    if (!this.scene) return;
    this._clearTimelines();
    this._enqueueStationTween(clamped, 1.55, () => { this.arrivedStep = clamped; });
  }

  /** Resets progress back to station 0, remounting cleanly if already finished. */
  reset() {
    if (this.destroyed) return;
    this.runToken += 1;
    this._resetRunState();
    this._clearTransientUi();
    if (this.dashboardElement) { this.dashboardElement.hidden = true; gsap.set(this.dashboardElement, { opacity: 0 }); }
    this._clearTimelines();

    if (!this.stripEl || !this.mm) this._mount();
    else if (this.reducedMotion && this.reducedUi) {
      gsap.set(this.stripEl, { opacity: 1 });
      gsap.set(this.reducedUi.fill, { scaleX: 0 });
    } else if (this.scene) {
      resetSvgSceneVisuals(this.scene, this.smoke, this.proxy);
      const init = initSvgScenePosition(this.scene, this.smoke, this.proxy, 0, this.enterFromLeft, () => this._syncTrainFromProxy());
      this.stepTl = init.tl;
      this.prevX = init.prevX;
    }
    this.onStepChange?.(0, this.totalSteps);
  }

  /** Kills all GSAP tweens, timelines, tickers, and matchMedia listeners and removes the SVG. */
  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.runToken += 1;
    document.removeEventListener('visibilitychange', this._onVisibility);
    this._clearTransientUi();
    this._killAndRemoveSvg();
  }
}

export function createGsapTrainProgress(options) {
  return new GsapTrainProgress(options);
}
