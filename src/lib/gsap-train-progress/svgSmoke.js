import gsap from 'gsap';
import { GSAP_PALETTE } from './svgStyles.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const POOL_SIZE = 42;

function svgNode(tag, attrs, parent) {
  const n = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  if (parent) parent.appendChild(n);
  return n;
}

/**
 * Fixed-pool billowing multi-lobe cloud puff system for CrestFlow's GSAP SVG train.
 * Uses a seamless double-pass union silhouette inside each puff <g> and animates only
 * GSAP transforms (x, y, scale, rotation) and opacity.
 */
export function createSvgSmokeSystem(smokeLayer) {
  const pool = [];
  let cursor = 0;
  let emitAcc = 0;
  let pulseIndex = 0;
  let spawning = true;
  let globalOpacity = 1;

  const lobes = [
    { cx: 0, cy: 0, r: 5.8 },
    { cx: 4.1, cy: -2.0, r: 4.4 },
    { cx: -3.8, cy: 1.9, r: 4.1 },
  ];

  for (let i = 0; i < POOL_SIZE; i += 1) {
    const isBright = i % 4 !== 0;
    const g = svgNode('g', {}, smokeLayer);

    // Pass 1: outer monochrome rim strokes behind fills so internal seams vanish cleanly.
    for (let j = 0; j < lobes.length; j += 1) {
      const l = lobes[j];
      svgNode('circle', {
        cx: l.cx, cy: l.cy, r: l.r,
        fill: GSAP_PALETTE.lightGray,
        stroke: GSAP_PALETTE.lightGray,
        'stroke-width': 1.8,
      }, g);
    }
    // Pass 2: inner bright monochrome cloud fills + soft underside shading lobe.
    const innerFill = isBright ? GSAP_PALETTE.white : GSAP_PALETTE.lightGray;
    for (let j = 0; j < lobes.length; j += 1) {
      const l = lobes[j];
      svgNode('circle', { cx: l.cx, cy: l.cy, r: l.r - 0.35, fill: innerFill }, g);
    }
    if (isBright) {
      svgNode('circle', { cx: -1.4, cy: 1.8, r: 3.4, fill: GSAP_PALETTE.lightGray, opacity: 0.22 }, g);
    }

    gsap.set(g, { x: -999, y: -999, scale: 0.25, rotation: 0, opacity: 0, transformOrigin: '50% 50%' });

    pool.push({
      el: g,
      active: false,
      age: 0,
      lifetime: 1.6,
      x: 0,
      y: 0,
      vx: -30,
      vy: -55,
      rot: 0,
      vRot: 20,
      swirlPhase: 0,
      swirlAmp: 10,
      startScale: 0.28,
      endScale: 2.1,
      baseOpacity: isBright ? 0.88 : 0.42,
    });
  }

  function spawn(x, y, speedFactor) {
    const p = pool[cursor];
    cursor = (cursor + 1) % POOL_SIZE;
    pulseIndex += 1;

    const moving = speedFactor > 0.12;
    const chugBoost = moving && pulseIndex % 3 === 0 ? 1.18 : 0.94;

    p.active = true;
    p.age = 0;
    p.lifetime = moving ? 1.65 + Math.random() * 0.45 : 2.0 + Math.random() * 0.55;
    p.x = x + (Math.random() - 0.5) * 3;
    p.y = y - 1;
    p.vx = -(11 + speedFactor * 48 + Math.random() * 14) * chugBoost;
    p.vy = -(24 + speedFactor * 8 + Math.random() * 7) * chugBoost;
    p.rot = Math.random() * 360;
    p.vRot = (Math.random() > 0.5 ? 1 : -1) * (14 + Math.random() * 22);
    p.swirlPhase = Math.random() * Math.PI * 2;
    p.swirlAmp = 5 + Math.random() * 6;
    p.startScale = (0.24 + Math.random() * 0.08) * chugBoost;
    p.endScale = (1.5 + speedFactor * 0.72 + Math.random() * 0.36) * chugBoost;

    gsap.set(p.el, {
      x: p.x,
      y: p.y,
      scale: p.startScale,
      rotation: p.rot,
      opacity: 0.14 * globalOpacity,
    });
  }

  function update(dt, chimneyX, chimneyY, normalizedSpeed) {
    const speedNorm = Math.max(0, Math.min(2.5, normalizedSpeed));
    if (spawning) {
      const rate = 2.6 + Math.min(1, speedNorm) * 18 + Math.max(0, speedNorm - 1) * 7;
      emitAcc += dt * rate;
      let count = 0;
      while (emitAcc >= 1 && count < 3) {
        emitAcc -= 1;
        spawn(chimneyX, chimneyY, speedNorm);
        count += 1;
      }
    }

    for (let i = 0; i < POOL_SIZE; i += 1) {
      const p = pool[i];
      if (!p.active) continue;

      p.age += dt;
      const t = p.age / p.lifetime;
      if (t >= 1) {
        p.active = false;
        gsap.set(p.el, { opacity: 0 });
        continue;
      }

      // Gentle upward buoyancy plateaus smoothly inside the strip before feathering out.
      const jetDecay = Math.exp(-2.85 * p.age);
      const trailRamp = Math.min(1, t / 0.22);
      const swirl = Math.sin(p.age * 4.2 + p.swirlPhase) * p.swirlAmp;
      p.x += (p.vx * trailRamp * (1 - t * 0.28) + swirl * 0.3) * dt;
      p.y += (p.vy * jetDecay + swirl * 0.28) * dt;
      p.rot += p.vRot * dt;

      const scale = p.startScale + (p.endScale - p.startScale) * Math.pow(t, 0.56);
      const fadeIn = Math.min(1, t / 0.09);
      const fadeOut = Math.pow(1 - t, 1.75);
      const topFeather = Math.max(0, Math.min(1, (p.y + 6) / 24));

      gsap.set(p.el, {
        x: p.x,
        y: p.y,
        scale,
        rotation: p.rot,
        opacity: p.baseOpacity * fadeIn * fadeOut * topFeather * globalOpacity,
      });
    }
  }

  function setSpawning(enabled) { spawning = Boolean(enabled); }
  function setGlobalOpacity(alpha) { globalOpacity = Math.max(0, Math.min(1, alpha)); }

  function reset() {
    spawning = true;
    globalOpacity = 1;
    emitAcc = 0;
    pulseIndex = 0;
    for (let i = 0; i < POOL_SIZE; i += 1) {
      pool[i].active = false;
      gsap.set(pool[i].el, { opacity: 0, x: -999, y: -999, scale: 0.25 });
    }
  }

  return { update, setSpawning, setGlobalOpacity, reset };
}
