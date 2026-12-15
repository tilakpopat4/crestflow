const STEP_DURATION = 1.2;
const EXIT_PAUSE_DUR = 0.16;
const EXIT_ACCEL_DUR = 0.98;
const EXIT_FADE_DUR = 0.4;

/** Evaluates monotonic cubic Hermite spline blending velocity v0 smoothly to rest (v1 = 0). */
function evalHermite(p0, v0, p1, duration, t) {
  const delta = p1 - p0;
  const m0 = Math.max(0, Math.min(v0 * duration, 2.1 * Math.max(0, delta)));
  const t2 = t * t;
  const t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const pos = h00 * p0 + h10 * m0 + h01 * p1;

  const dh00 = 6 * t2 - 6 * t;
  const dh10 = 3 * t2 - 4 * t + 1;
  const dh01 = -6 * t2 + 6 * t;
  const vel = (dh00 * p0 + dh10 * m0 + dh01 * p1) / duration;
  return { pos, vel };
}

/**
 * Encapsulates delta-time step easing, C1 rapid-click blending, and the <2s completion
 * exit sequence cleanly separate from Three.js scene lifecycle code.
 */
export function createMotionState(totalSteps) {
  const state = {
    currentStep: 0,
    worldWidth: 24,
    currentX: 0,
    currentVel: 0,
    distanceTravelled: 0,
    travelStartX: 0,
    travelStartVel: 0,
    travelEndX: 0,
    travelElapsed: 0,
    isTravelling: false,
    exitPhase: 'idle',
    exitElapsed: 0,
    exitStartX: 0,
    exitDistance: 0,
  };

  function resetAt(originX) {
    state.currentStep = 0;
    state.currentX = originX;
    state.currentVel = 0;
    state.distanceTravelled = 0;
    state.travelStartX = originX;
    state.travelStartVel = 0;
    state.travelEndX = originX;
    state.travelElapsed = 0;
    state.isTravelling = false;
    state.exitPhase = 'idle';
    state.exitElapsed = 0;
  }

  function queueNextStep(targetX) {
    state.currentStep += 1;
    state.travelStartX = state.currentX;
    state.travelStartVel = state.isTravelling ? state.currentVel : 0;
    state.travelEndX = targetX;
    state.travelElapsed = 0;
    state.isTravelling = true;
    return state.currentStep;
  }

  function remapOnResize(oldOrigin, oldEnd, newOrigin, newEnd, nextTargetX, newWorldWidth) {
    state.worldWidth = newWorldWidth;
    if (state.exitPhase !== 'idle') return;
    const oldSpan = Math.max(0.001, oldEnd - oldOrigin);
    const ratio = (state.currentX - oldOrigin) / oldSpan;
    const nextSpan = newEnd - newOrigin;
    if (state.isTravelling) {
      state.currentX = newOrigin + ratio * nextSpan;
      state.travelStartX = state.currentX;
      state.travelEndX = nextTargetX;
    } else {
      state.currentX = nextTargetX;
    }
  }

  function advance(dt, callbacks) {
    let normalizedSpeed = 0;

    if (state.isTravelling) {
      state.travelElapsed += dt;
      const t = Math.min(1, state.travelElapsed / STEP_DURATION);
      const { pos, vel } = evalHermite(
        state.travelStartX,
        state.travelStartVel,
        state.travelEndX,
        STEP_DURATION,
        t,
      );
      const dx = Math.max(0, pos - state.currentX);
      state.currentX = pos;
      state.currentVel = vel;
      state.distanceTravelled += dx;
      normalizedSpeed = Math.min(1.4, vel / 3.5);

      if (t >= 1) {
        state.isTravelling = false;
        state.currentX = state.travelEndX;
        state.currentVel = 0;
        callbacks.onStationArrived(state.currentStep);
        if (state.currentStep >= totalSteps && state.exitPhase === 'idle') {
          state.exitPhase = 'pause';
          state.exitElapsed = 0;
          callbacks.onExitBegin();
        }
      }
    } else if (state.exitPhase === 'pause') {
      state.exitElapsed += dt;
      if (state.exitElapsed >= EXIT_PAUSE_DUR) {
        state.exitPhase = 'depart';
        state.exitElapsed = 0;
        state.exitStartX = state.currentX;
        state.exitDistance = state.worldWidth * 0.5 + 5.8 - state.exitStartX;
      }
    } else if (state.exitPhase === 'depart') {
      state.exitElapsed += dt;
      const t = Math.min(1, state.exitElapsed / EXIT_ACCEL_DUR);
      const nextX = state.exitStartX + state.exitDistance * (t * t * t);
      state.distanceTravelled += Math.max(0, nextX - state.currentX);
      state.currentX = nextX;
      normalizedSpeed = 0.6 + t * 1.9;
      if (t >= 1) {
        state.exitPhase = 'fade';
        state.exitElapsed = 0;
        callbacks.onStartFade();
      }
    } else if (state.exitPhase === 'fade') {
      state.exitElapsed += dt;
      const t = Math.min(1, state.exitElapsed / EXIT_FADE_DUR);
      callbacks.onFadeProgress(1 - t);
      if (t >= 1) {
        state.exitPhase = 'done';
        callbacks.onExitComplete();
      }
    }

    return normalizedSpeed;
  }

  return { state, resetAt, queueNextStep, remapOnResize, advance };
}
