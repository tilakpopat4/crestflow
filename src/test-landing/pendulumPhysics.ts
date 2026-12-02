import gsap from 'gsap';

export interface PendulumParams {
  w: number;
  floorY: number;
  originX: number;
  originY: number;
  rectWidth: number;
  rectHeight: number;
  anchorX: number;
  anchorY: number;
  initialTiltDeg: number;
  stringLength: number;
}

export interface PendulumBundle {
  floorY: number;
  w: number;
  bodyHeight: number;
  dragging: boolean;
  dragX: number;
  dragY: number;
  vx: number;
  vy: number;
  destroy: () => void;
}

/**
 * Runs a GSAP-ticker-synchronized damped spring-pendulum simulation so the letter
 * drops smoothly on hover, catches softly on the SVG cord without violent shock,
 * swings naturally, and settles upright-readable at ~26deg instead of flipping upside down.
 */
export function startPendulumLoop(
  params: PendulumParams,
  letterEl: HTMLElement,
  stringPathRef: { current: SVGPathElement | null },
  knotPinRef: { current: SVGGElement | null }
): PendulumBundle {
  const {
    w,
    floorY,
    originX,
    originY,
    rectWidth,
    rectHeight,
    anchorX,
    anchorY,
    initialTiltDeg,
    stringLength,
  } = params;

  const bodyWidth = Math.max(24, rectWidth * 0.86);
  const bodyHeight = Math.max(28, rectHeight * 0.78);
  const maxSafeLength = Math.max(72, Math.min(stringLength, floorY - anchorY - bodyHeight * 0.9));

  // Top-left serif corner attachment yields a natural ~26deg hang angle with zero gap.
  const attachX = -bodyWidth * 0.28;
  const attachY = -bodyHeight * 0.31;
  const targetHangRad = (26 * Math.PI) / 180;

  let x = originX + rectWidth / 2;
  let y = originY + rectHeight / 2;
  let vx = 42;
  let vy = 15;
  let angle = (initialTiltDeg * Math.PI) / 180;
  let omega = 0.35;

  const bundle: PendulumBundle = {
    floorY,
    w,
    bodyHeight,
    dragging: false,
    dragX: x,
    dragY: y,
    vx: 0,
    vy: 0,
    destroy: () => {
      gsap.ticker.remove(onTick);
    },
  };

  const GRAVITY = 1950;
  const CORD_STIFFNESS = 185;
  const CORD_DAMPING = 14;
  const AIR_DRAG = 0.988;
  const SUBSTEPS = 4;

  const stepPhysics = (dtSub: number) => {
    if (bundle.dragging) {
      const prevX = x;
      const prevY = y;
      x += (bundle.dragX - x) * Math.min(1, dtSub * 28);
      y += (bundle.dragY - y) * Math.min(1, dtSub * 28);
      vx = (x - prevX) / Math.max(dtSub, 0.001);
      vy = (y - prevY) / Math.max(dtSub, 0.001);
      // Tilt slightly into drag velocity while keeping letter readable
      const targetDragAngle = targetHangRad + Math.max(-0.45, Math.min(0.45, -vx * 0.00055));
      omega += (targetDragAngle - angle) * 42 * dtSub;
      omega *= 0.9;
      angle += omega * dtSub;
      return;
    }

    // Current world position of the top-left knot on the letter
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const knotX = x + attachX * cos - attachY * sin;
    const knotY = y + attachX * sin + attachY * cos;

    const dx = knotX - anchorX;
    const dy = knotY - anchorY;
    const dist = Math.hypot(dx, dy) || 0.0001;

    let ax = 0;
    let ay = GRAVITY;

    // Soft elastic cord tension once distance exceeds rest length
    if (dist > maxSafeLength) {
      const nx = dx / dist;
      const ny = dy / dist;
      const stretch = dist - maxSafeLength;
      const vAlongCord = vx * nx + vy * ny;
      const tension = Math.max(0, stretch * CORD_STIFFNESS + vAlongCord * CORD_DAMPING);
      ax -= nx * tension;
      ay -= ny * tension;

      // Hard position cap so the cord never over-stretches on huge flicks
      if (stretch > 18) {
        const pull = stretch - 18;
        x -= nx * pull;
        y -= ny * pull;
      }
    }

    vx = (vx + ax * dtSub) * Math.pow(AIR_DRAG, dtSub * 60);
    vy = (vy + ay * dtSub) * Math.pow(AIR_DRAG, dtSub * 60);
    x += vx * dtSub;
    y += vy * dtSub;

    // Gentle side/floor boundary clamp
    const minX = 16 + bodyWidth / 2;
    const maxX = bundle.w - 16 - bodyWidth / 2;
    const maxY = bundle.floorY - bodyHeight / 2;
    if (x < minX) {
      x = minX;
      vx = Math.abs(vx) * 0.4;
    } else if (x > maxX) {
      x = maxX;
      vx = -Math.abs(vx) * 0.4;
    }
    if (y > maxY) {
      y = maxY;
      if (vy > 0) vy = -vy * 0.25;
    }

    // Compound-pendulum angular restoring spring: tilts naturally with swing, settles at ~26deg
    const swingTilt = Math.max(-0.5, Math.min(0.5, -vx * 0.00075));
    const desiredAngle = targetHangRad + swingTilt;
    const angularAccel = (desiredAngle - angle) * 26 - omega * 4.2;
    omega += angularAccel * dtSub;
    angle += omega * dtSub;
  };

  const onTick = (_time: number, deltaMs: number) => {
    const dt = Math.min(0.032, Math.max(0.001, deltaMs / 1000));
    const dtSub = dt / SUBSTEPS;
    for (let i = 0; i < SUBSTEPS; i += 1) {
      stepPhysics(dtSub);
    }

    const tx = x - originX - rectWidth / 2;
    const ty = y - originY - rectHeight / 2;
    letterEl.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotate(${angle.toFixed(4)}rad)`;

    const stringPathEl = stringPathRef.current;
    const knotPinEl = knotPinRef.current;
    if (stringPathEl) {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const knotX = x + attachX * cos - attachY * sin;
      const knotY = y + attachX * sin + attachY * cos;

      const sx = anchorX - originX;
      const sy = anchorY - originY;
      // String ties cleanly from the bottom of the pin eyelet (sy + 5.8)
      const tieY = sy + 5.8;
      const ex = knotX - originX;
      const ey = knotY - originY;
      const dist = Math.hypot(ex - sx, ey - tieY);
      const slack = Math.max(0, maxSafeLength - dist);
      const sag = Math.min(24, slack * 0.4);
      const mx = (sx + ex) / 2;
      const my = (tieY + ey) / 2 + sag;

      stringPathEl.setAttribute(
        'd',
        `M ${sx.toFixed(1)} ${tieY.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`
      );
      if (knotPinEl) {
        knotPinEl.setAttribute('transform', `translate(${sx.toFixed(1)}, ${sy.toFixed(1)})`);
      }
    }
  };

  gsap.ticker.add(onTick);
  return bundle;
}
