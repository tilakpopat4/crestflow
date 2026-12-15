import * as THREE from 'three';
import { createMotionState } from './motionController.js';
import { createTrainScene, resizeTrainScene, disposeTrainScene } from './sceneSetup.js';
import {
  ensureStripStyles,
  isWebGLAvailable,
  createLoaderOverlay,
  createPlainProgressBar,
} from './fallbackUi.js';

/**
 * Reusable bottom-fixed monochrome Three.js steam train onboarding progress controller.
 */
export class SteamTrainProgress {
  constructor(options = {}) {
    this.totalSteps = Math.max(1, Number(options.totalSteps) || 4);
    this.container = options.container || document.body;
    this.onFinished = typeof options.onFinished === 'function' ? options.onFinished : null;
    this.onStepChange = typeof options.onStepChange === 'function' ? options.onStepChange : null;
    this.dashboardElement = options.dashboardElement || null;
    this.onDashboardReady = typeof options.onDashboardReady === 'function' ? options.onDashboardReady : null;

    this.motion = createMotionState(this.totalSteps);
    this.destroyed = false;
    this.runToken = 0;
    this.rafId = null;
    this.lastTime = 0;
    this.finishStarted = false;
    this.dashboardSettled = false;
    this.dashboardPromise = null;

    this.stripEl = null;
    this.loaderEl = null;
    this.fallbackBar = null;
    this.gfx = null;
    this.resizeObserver = null;
    this.chimneyVec = new THREE.Vector3();

    this._onTick = this._onTick.bind(this);
    this._onResize = this._onResize.bind(this);
    this._onVisibility = this._onVisibility.bind(this);

    ensureStripStyles();
    this._mountOverlay();
  }

  _isSimpleMode() {
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return reduced || !isWebGLAvailable();
  }

  _mountOverlay() {
    this.stripEl = document.createElement('div');
    this.stripEl.className = 'st-progress-strip';
    this.container.appendChild(this.stripEl);

    if (this._isSimpleMode()) {
      this.fallbackBar = createPlainProgressBar(this.totalSteps);
      this.stripEl.appendChild(this.fallbackBar.element);
      this.fallbackBar.setProgress(this.motion.state.currentStep);
      return;
    }

    this.gfx = createTrainScene(this.totalSteps, this.stripEl);
    this._bindEvents();
    this._onResize();
    const originX = this.gfx.track.getStationX(0);
    this.motion.resetAt(originX);
    this.gfx.train.root.position.x = originX;
    this.gfx.train.updateKinematics(0, 0);
    this.gfx.track.setActiveStep(0);
    this._renderFrame();
    this._startLoop();
  }

  _bindEvents() {
    window.addEventListener('resize', this._onResize);
    document.addEventListener('visibilitychange', this._onVisibility);
    if (typeof ResizeObserver !== 'undefined' && this.stripEl) {
      this.resizeObserver = new ResizeObserver(this._onResize);
      this.resizeObserver.observe(this.stripEl);
    }
  }

  _unbindEvents() {
    window.removeEventListener('resize', this._onResize);
    document.removeEventListener('visibilitychange', this._onVisibility);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
  }

  _onResize() {
    if (!this.gfx || !this.stripEl) return;
    resizeTrainScene(this.gfx, this.stripEl, this.motion, this.totalSteps);
    this._renderFrame();
  }

  _onVisibility() {
    if (document.hidden) this._stopLoop();
    else if (this.gfx && !this.destroyed && this.motion.state.exitPhase !== 'done') this._startLoop();
  }

  _startLoop() {
    if (this.rafId !== null || document.hidden || !this.gfx) return;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this._onTick);
  }

  _stopLoop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _onTick(now) {
    if (this.destroyed || !this.gfx || document.hidden) {
      this.rafId = null;
      return;
    }

    const dt = Math.min(0.05, Math.max(0.0001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    const { track, train, smoke } = this.gfx;

    const normalizedSpeed = this.motion.advance(dt, {
      onStationArrived: (step) => track.setActiveStep(step),
      onExitBegin: () => this._triggerDashboardPromise(),
      onStartFade: () => smoke.setSpawning(false),
      onFadeProgress: (alpha) => {
        smoke.setFade(alpha);
        track.setFade(alpha);
        train.setFade(alpha);
      },
      onExitComplete: () => this._finalizeAfterExit(),
    });

    train.root.position.x = this.motion.state.currentX;
    train.updateKinematics(this.motion.state.distanceTravelled, normalizedSpeed);
    smoke.update(dt, train.getChimneyWorldPosition(this.chimneyVec), normalizedSpeed);
    this._renderFrame();

    if (this.motion.state.exitPhase !== 'done') this.rafId = requestAnimationFrame(this._onTick);
    else this.rafId = null;
  }

  _renderFrame() {
    if (this.gfx?.renderer && this.gfx.scene && this.gfx.camera) {
      this.gfx.renderer.render(this.gfx.scene, this.gfx.camera);
    }
  }

  _triggerDashboardPromise() {
    if (this.finishStarted) return;
    this.finishStarted = true;
    const token = this.runToken;
    this.dashboardSettled = false;
    this.dashboardPromise = Promise.resolve()
      .then(() => this.onFinished?.())
      .finally(() => { if (token === this.runToken) this.dashboardSettled = true; });
  }

  _removeLoader() {
    if (this.loaderEl && this.loaderEl.parentNode) {
      this.loaderEl.parentNode.removeChild(this.loaderEl);
    }
    this.loaderEl = null;
  }

  async _finalizeAfterExit() {
    const token = this.runToken;
    this._stopLoop();

    if (!this.dashboardSettled && this.dashboardPromise) {
      this.loaderEl = createLoaderOverlay();
      document.body.appendChild(this.loaderEl);
      requestAnimationFrame(() => {
        if (this.loaderEl) this.loaderEl.style.opacity = '1';
      });
      await this.dashboardPromise;
      if (token !== this.runToken || this.destroyed) return;
    }

    this._removeLoader();
    this._cleanupWebGLAndStrip();
    this._revealDashboard();
  }

  _revealDashboard() {
    if (this.dashboardElement) {
      this.dashboardElement.hidden = false;
      this.dashboardElement.style.opacity = '0';
      this.dashboardElement.style.transition = 'opacity 320ms ease';
      requestAnimationFrame(() => { if (this.dashboardElement) this.dashboardElement.style.opacity = '1'; });
    }
    this.onDashboardReady?.();
  }

  _cleanupWebGLAndStrip() {
    this._stopLoop();
    this._unbindEvents();
    disposeTrainScene(this.gfx);
    this.gfx = null;
    if (this.stripEl && this.stripEl.parentNode) this.stripEl.parentNode.removeChild(this.stripEl);
    this.stripEl = null;
    this.fallbackBar = null;
  }

  /** Completes one step, smoothly gliding to the next station or starting the exit on final step. */
  completeStep() {
    const { state } = this.motion;
    if (this.destroyed || state.exitPhase !== 'idle' || state.currentStep >= this.totalSteps) {
      return state.currentStep;
    }

    if (this.fallbackBar) {
      state.currentStep += 1;
      if (this.onStepChange) this.onStepChange(state.currentStep, this.totalSteps);
      this.fallbackBar.setProgress(state.currentStep);
      if (state.currentStep >= this.totalSteps) {
        state.exitPhase = 'fade';
        this._triggerDashboardPromise();
        if (this.stripEl) this.stripEl.style.opacity = '0';
        const token = this.runToken;
        setTimeout(() => {
          if (token === this.runToken && !this.destroyed) {
            state.exitPhase = 'done';
            this._finalizeAfterExit();
          }
        }, 280);
      }
      return state.currentStep;
    }

    const nextStep = this.motion.queueNextStep(this.gfx.track.getStationX(state.currentStep + 1));
    if (this.onStepChange) this.onStepChange(nextStep, this.totalSteps);
    return nextStep;
  }

  /** Resets progress back to station 0 (remounts canvas cleanly if already finished). */
  reset() {
    if (this.destroyed) return;
    this.runToken += 1;
    this.finishStarted = false;
    this.dashboardSettled = false;
    this.dashboardPromise = null;

    this._removeLoader();
    if (this.dashboardElement) {
      this.dashboardElement.hidden = true;
      this.dashboardElement.style.opacity = '0';
    }

    if (!this.stripEl) {
      this.motion.resetAt(0);
      this._mountOverlay();
    } else if (this.fallbackBar) {
      this.motion.resetAt(0);
      this.stripEl.style.opacity = '1';
      this.fallbackBar.setProgress(0);
    } else if (this.gfx) {
      const originX = this.gfx.track.getStationX(0);
      this.motion.resetAt(originX);
      this.gfx.track.setFade(1);
      this.gfx.train.setFade(1);
      this.gfx.smoke.reset();
      this.gfx.track.setActiveStep(0);
      this.gfx.train.root.position.x = originX;
      this.gfx.train.updateKinematics(0, 0);
      this._renderFrame();
      this._startLoop();
    }
    if (this.onStepChange) this.onStepChange(0, this.totalSteps);
  }

  /** Disposes all Three.js resources, removes event listeners, and clears DOM overlays. */
  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.runToken += 1;
    this._removeLoader();
    this._cleanupWebGLAndStrip();
  }
}

export function createSteamTrainProgress(options) {
  return new SteamTrainProgress(options);
}
