import gsap from 'gsap';
import { GSAP_PALETTE } from './svgStyles.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function el(tag, attrs = {}, parent = null) {
  const n = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  if (parent) parent.appendChild(n);
  return n;
}

/**
 * Registers soft monochrome lighting gradients and SVG Gaussian glow filters in <defs>
 * using only the approved 6-shade palette (#000000 - #FFFFFF) with wide filter margins
 * so beams and halos fade seamlessly with zero edge clipping.
 */
export function createSvgLightDefs(defs) {
  const outerBeam = el('linearGradient', { id: 'gs-beam-outer-grad', x1: '0%', y1: '50%', x2: '100%', y2: '50%' }, defs);
  el('stop', { offset: '0%', 'stop-color': GSAP_PALETTE.white, 'stop-opacity': '0.78' }, outerBeam);
  el('stop', { offset: '22%', 'stop-color': GSAP_PALETTE.lightGray, 'stop-opacity': '0.36' }, outerBeam);
  el('stop', { offset: '58%', 'stop-color': GSAP_PALETTE.midGray, 'stop-opacity': '0.12' }, outerBeam);
  el('stop', { offset: '86%', 'stop-color': GSAP_PALETTE.lightGray, 'stop-opacity': '0.03' }, outerBeam);
  el('stop', { offset: '100%', 'stop-color': GSAP_PALETTE.white, 'stop-opacity': '0' }, outerBeam);

  const innerBeam = el('linearGradient', { id: 'gs-beam-core-grad', x1: '0%', y1: '50%', x2: '100%', y2: '50%' }, defs);
  el('stop', { offset: '0%', 'stop-color': GSAP_PALETTE.white, 'stop-opacity': '0.92' }, innerBeam);
  el('stop', { offset: '34%', 'stop-color': GSAP_PALETTE.white, 'stop-opacity': '0.42' }, innerBeam);
  el('stop', { offset: '75%', 'stop-color': GSAP_PALETTE.lightGray, 'stop-opacity': '0.08' }, innerBeam);
  el('stop', { offset: '100%', 'stop-color': GSAP_PALETTE.white, 'stop-opacity': '0' }, innerBeam);

  const lensHalo = el('radialGradient', { id: 'gs-lens-halo-grad', cx: '50%', cy: '50%', r: '50%' }, defs);
  el('stop', { offset: '0%', 'stop-color': GSAP_PALETTE.white, 'stop-opacity': '0.95' }, lensHalo);
  el('stop', { offset: '36%', 'stop-color': GSAP_PALETTE.lightGray, 'stop-opacity': '0.48' }, lensHalo);
  el('stop', { offset: '74%', 'stop-color': GSAP_PALETTE.lightGray, 'stop-opacity': '0.14' }, lensHalo);
  el('stop', { offset: '100%', 'stop-color': GSAP_PALETTE.white, 'stop-opacity': '0' }, lensHalo);

  const railSpill = el('radialGradient', { id: 'gs-rail-spill-grad', cx: '38%', cy: '50%', r: '62%' }, defs);
  el('stop', { offset: '0%', 'stop-color': GSAP_PALETTE.midGray, 'stop-opacity': '0.32' }, railSpill);
  el('stop', { offset: '55%', 'stop-color': GSAP_PALETTE.lightGray, 'stop-opacity': '0.14' }, railSpill);
  el('stop', { offset: '100%', 'stop-color': GSAP_PALETTE.white, 'stop-opacity': '0' }, railSpill);

  const stationGlow = el('radialGradient', { id: 'gs-station-glow-grad', cx: '50%', cy: '50%', r: '50%' }, defs);
  el('stop', { offset: '0%', 'stop-color': GSAP_PALETTE.midGray, 'stop-opacity': '0.46' }, stationGlow);
  el('stop', { offset: '55%', 'stop-color': GSAP_PALETTE.lightGray, 'stop-opacity': '0.2' }, stationGlow);
  el('stop', { offset: '100%', 'stop-color': GSAP_PALETTE.white, 'stop-opacity': '0' }, stationGlow);

  const windowGlow = el('radialGradient', { id: 'gs-window-glow-grad', cx: '50%', cy: '50%', r: '50%' }, defs);
  el('stop', { offset: '0%', 'stop-color': GSAP_PALETTE.white, 'stop-opacity': '0.9' }, windowGlow);
  el('stop', { offset: '62%', 'stop-color': GSAP_PALETTE.lightGray, 'stop-opacity': '0.26' }, windowGlow);
  el('stop', { offset: '100%', 'stop-color': GSAP_PALETTE.white, 'stop-opacity': '0' }, windowGlow);

  const softBlur = el('filter', {
    id: 'gs-light-blur', x: '-45%', y: '-90%', width: '210%', height: '280%',
    'color-interpolation-filters': 'sRGB',
  }, defs);
  el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: '3.4' }, softBlur);

  const beaconBlur = el('filter', {
    id: 'gs-beacon-blur', x: '-80%', y: '-80%', width: '260%', height: '260%',
    'color-interpolation-filters': 'sRGB',
  }, defs);
  el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: '2.2' }, beaconBlur);
}

/**
 * GSAP SVG Lighting controller driving the locomotive volumetric headlamp cone,
 * lens star-glint, steel-rail light spill, cab/carriage window illumination, and
 * smoothly animated station beacon pulses without Canvas or WebGL.
 */
export function attachSvgTrainLights({ locoBody, windowGlowNodes = [], stations = [] }) {
  const rig = el('g', { class: 'gs-headlamp-rig' }, locoBody);

  // Volumetric dual-layer headlamp beam originating smoothly at headlamp lens (66, 85.5).
  const outerBeam = el('polygon', {
    points: '65,85 268,46 268,136 65,88',
    fill: 'url(#gs-beam-outer-grad)',
    filter: 'url(#gs-light-blur)',
    opacity: '0.88',
  }, rig);

  const innerBeam = el('polygon', {
    points: '65.5,85.5 212,72 212,102 65.5,87',
    fill: 'url(#gs-beam-core-grad)',
    opacity: '0.78',
  }, rig);

  // Subtle light wash kissing the steel rail ahead of the cowcatcher.
  const railSpill = el('ellipse', {
    cx: 152, cy: 149.5, rx: 64, ry: 3.6,
    fill: 'url(#gs-rail-spill-grad)',
    filter: 'url(#gs-light-blur)',
    opacity: '0.75',
  }, rig);

  // Lens halo + crisp 4-point star glint anchored at headlamp glass.
  const lensFlare = el('g', { class: 'gs-lens-flare' }, rig);
  el('circle', {
    cx: 66.5, cy: 85.5, r: 13.5,
    fill: 'url(#gs-lens-halo-grad)',
    filter: 'url(#gs-beacon-blur)',
  }, lensFlare);
  el('line', { x1: 58, y1: 85.5, x2: 75, y2: 85.5, stroke: GSAP_PALETTE.white, 'stroke-width': 1.1, 'stroke-linecap': 'round', opacity: 0.72 }, lensFlare);
  el('line', { x1: 66.5, y1: 77.5, x2: 66.5, y2: 93.5, stroke: GSAP_PALETTE.white, 'stroke-width': 1.1, 'stroke-linecap': 'round', opacity: 0.65 }, lensFlare);

  // Gentle glowing under-boiler / firebox ambient wash near the cab base.
  const fireboxGlow = el('ellipse', {
    cx: -18, cy: 123, rx: 18, ry: 6,
    fill: 'url(#gs-station-glow-grad)',
    filter: 'url(#gs-beacon-blur)',
    opacity: '0.45',
  }, locoBody);

  gsap.set([outerBeam, innerBeam], { transformOrigin: '65.5px 86px' });
  gsap.set(lensFlare, { transformOrigin: '66.5px 85.5px' });
  gsap.set(railSpill, { transformOrigin: '95px 149.5px' });

  const ambientTl = gsap.timeline({ repeat: -1, yoyo: true });
  ambientTl
    .to(lensFlare, { scale: 1.18, opacity: 0.96, duration: 1.9, ease: 'sine.inOut' }, 0)
    .to(outerBeam, { scaleY: 1.06, duration: 2.3, ease: 'sine.inOut' }, 0)
    .to(fireboxGlow, { opacity: 0.72, scaleX: 1.12, duration: 1.7, ease: 'sine.inOut' }, 0);

  if (windowGlowNodes.length) {
    ambientTl.to(windowGlowNodes, { opacity: 0.85, duration: 2.1, stagger: 0.14, ease: 'sine.inOut' }, 0);
  }

  let pulseTl = null;
  let activeStepIdx = 0;

  function setActiveStep(step) {
    activeStepIdx = step;
    pulseTl?.kill();
    pulseTl = null;

    for (let i = 0; i < stations.length; i += 1) {
      const st = stations[i];
      const reached = i <= step;
      const isCurrent = i === step;

      gsap.to(st.halo, {
        attr: { fill: 'url(#gs-station-glow-grad)' },
        scale: isCurrent ? 1.32 : reached ? 1.08 : 0.86,
        opacity: isCurrent ? 0.88 : reached ? 0.42 : 0.18,
        duration: 0.65,
        ease: 'power2.out',
        transformOrigin: '0px 89px',
        overwrite: 'auto',
      });
      gsap.to(st.pill, {
        attr: {
          fill: reached ? GSAP_PALETTE.charcoal : GSAP_PALETTE.white,
          stroke: reached ? GSAP_PALETTE.charcoal : GSAP_PALETTE.midGray,
        },
        duration: 0.45,
        ease: 'power2.out',
        overwrite: 'auto',
      });
      gsap.to(st.dot, {
        attr: { fill: reached ? GSAP_PALETTE.white : GSAP_PALETTE.midGray },
        scale: isCurrent ? 1.18 : 1,
        duration: 0.45,
        ease: 'power2.out',
        transformOrigin: '0px 89px',
        overwrite: 'auto',
      });
    }

    const active = stations[step];
    if (active) {
      pulseTl = gsap.timeline({ repeat: -1, yoyo: true });
      pulseTl.to(active.halo, {
        scale: 1.56,
        opacity: 0.56,
        duration: 1.5,
        ease: 'sine.inOut',
        transformOrigin: '0px 89px',
      });
    }
  }

  /** Modulates volumetric beam stretch and softly pre-illuminates stations inside the light cone. */
  function update(normalizedSpeed, trainX, stationPositions = []) {
    const s = Math.max(0, Math.min(2.2, normalizedSpeed));
    const stretch = 1 + Math.min(0.28, s * 0.16);
    gsap.set(outerBeam, { scaleX: stretch, opacity: 0.82 + Math.min(0.18, s * 0.12) });
    gsap.set(innerBeam, { scaleX: 1 + Math.min(0.24, s * 0.14), opacity: 0.72 + Math.min(0.26, s * 0.16) });
    gsap.set(railSpill, { scaleX: stretch, opacity: 0.65 + Math.min(0.3, s * 0.18) });

    const lensX = trainX + 66;
    for (let i = activeStepIdx + 1; i < stations.length; i += 1) {
      const dist = (stationPositions[i] ?? -9999) - lensX;
      const inBeam = dist > -12 && dist < 215 ? Math.max(0, 1 - Math.abs(dist - 95) / 135) : 0;
      const targetOp = 0.18 + inBeam * 0.46;
      const targetScale = 0.86 + inBeam * 0.34;
      gsap.set(stations[i].halo, { opacity: targetOp, scale: targetScale, transformOrigin: '0px 89px' });
    }
  }

  function setPaused(paused) {
    if (paused) {
      ambientTl.pause();
      pulseTl?.pause();
    } else {
      ambientTl.resume();
      pulseTl?.resume();
    }
  }

  function reset() {
    update(0, 0, []);
    setActiveStep(0);
  }

  function kill() {
    ambientTl.kill();
    pulseTl?.kill();
    pulseTl = null;
    for (let i = 0; i < stations.length; i += 1) {
      gsap.killTweensOf([stations[i].halo, stations[i].pill, stations[i].dot]);
    }
    gsap.killTweensOf([outerBeam, innerBeam, railSpill, lensFlare, fireboxGlow, ...windowGlowNodes]);
  }

  return { rig, setActiveStep, update, setPaused, reset, kill };
}
