import gsap from 'gsap';
import { GSAP_PALETTE } from './svgStyles.js';
import { createSvgLightDefs, attachSvgTrainLights } from './svgLights.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const VIEW_H = 180;
const RAIL_TOP_Y = 150;
const R_LARGE = 18;
const R_SMALL = 10.5;
const CRANK_R = 8;
const FRONT_DRIVE_X = 6;
const REAR_DRIVE_X = -34;
const CROSSHEAD_BASE_X = 52;
const MAIN_ROD_LEN = CROSSHEAD_BASE_X - FRONT_DRIVE_X;
const CHIMNEY_OFFSET_X = 44;
const CHIMNEY_OFFSET_Y = 58;
const MAX_SLEEPERS = 88;

function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (parent) parent.appendChild(node);
  return node;
}

function buildSpokedWheel(cx, cy, radius, spokes, parent, isDrive) {
  const g = el('g', {}, parent);
  el('circle', { cx, cy, r: radius, fill: GSAP_PALETTE.white, stroke: GSAP_PALETTE.charcoal, 'stroke-width': isDrive ? 2.4 : 1.9 }, g);
  el('circle', { cx, cy, r: radius - 3, fill: GSAP_PALETTE.white, stroke: GSAP_PALETTE.lightGray, 'stroke-width': 1 }, g);

  for (let i = 0; i < spokes / 2; i += 1) {
    const a = (i / (spokes / 2)) * Math.PI;
    const dx = Math.cos(a) * (radius - 2.6);
    const dy = Math.sin(a) * (radius - 2.6);
    el('line', {
      x1: cx - dx, y1: cy - dy, x2: cx + dx, y2: cy + dy,
      stroke: isDrive ? GSAP_PALETTE.charcoal : GSAP_PALETTE.darkGray,
      'stroke-width': isDrive ? 1.55 : 1.25,
      'stroke-linecap': 'round',
    }, g);
  }
  el('circle', { cx, cy, r: radius * 0.25, fill: GSAP_PALETTE.charcoal, stroke: GSAP_PALETTE.white, 'stroke-width': 0.9 }, g);
  return { node: g, cx, cy };
}

/**
 * Builds CrestFlow editorial monoline inline SVG track, G2 capsule station beacons,
 * smoke layer, and high-contrast light-filled vintage steam train without distortion.
 */
export function createSvgTrainScene(totalSteps, options = {}) {
  const startAtFirstStation = Boolean(options.startAtFirstStation);
  const svg = el('svg', {
    viewBox: `0 0 1200 ${VIEW_H}`,
    preserveAspectRatio: 'xMidYMid meet',
    'shape-rendering': 'geometricPrecision',
    'aria-hidden': 'true',
  });

  // Clean monochrome gradient & soft light filter definitions.
  const defs = el('defs', {}, svg);
  createSvgLightDefs(defs);
  const bodyShade = el('linearGradient', { id: 'gs-cf-shade', x1: '0', y1: '0', x2: '0', y2: '1' }, defs);
  el('stop', { offset: '0%', 'stop-color': GSAP_PALETTE.white }, bodyShade);
  el('stop', { offset: '72%', 'stop-color': GSAP_PALETTE.white }, bodyShade);
  el('stop', { offset: '100%', 'stop-color': GSAP_PALETTE.lightGray, 'stop-opacity': '0.35' }, bodyShade);

  // Clean minimalist railway track + architectural capsule station beacons.
  const trackLayer = el('g', { class: 'gs-track-layer' }, svg);
  const sleepers = [];
  for (let i = 0; i < MAX_SLEEPERS; i += 1) {
    sleepers.push(el('rect', { x: 0, y: RAIL_TOP_Y + 3.5, width: 7, height: 3, rx: 1, fill: GSAP_PALETTE.lightGray }, trackLayer));
  }
  const railBack = el('rect', { x: -80, y: RAIL_TOP_Y + 2, width: 1600, height: 1.5, fill: GSAP_PALETTE.lightGray }, trackLayer);
  const railFront = el('rect', { x: -80, y: RAIL_TOP_Y, width: 1600, height: 2.2, rx: 1, fill: GSAP_PALETTE.charcoal }, trackLayer);

  const stationCount = startAtFirstStation ? totalSteps : totalSteps + 1;
  const stations = [];
  const stationPositions = new Array(stationCount).fill(0);
  for (let i = 0; i < stationCount; i += 1) {
    const stG = el('g', {}, trackLayer);
    el('rect', { x: -7, y: RAIL_TOP_Y - 1, width: 14, height: 3, rx: 1.5, fill: GSAP_PALETTE.charcoal }, stG);
    el('line', { x1: 0, y1: 96, x2: 0, y2: RAIL_TOP_Y, stroke: GSAP_PALETTE.lightGray, 'stroke-width': 1.6, 'stroke-linecap': 'round' }, stG);
    const isInitiallyActive = i === 0;
    const halo = el('circle', {
      cx: 0, cy: 89, r: 13.5,
      fill: 'url(#gs-station-glow-grad)',
      filter: 'url(#gs-beacon-blur)',
      opacity: isInitiallyActive ? 0.85 : 0.18,
    }, stG);
    const pill = el('rect', {
      x: -6, y: 83, width: 12, height: 12, rx: 4.5,
      fill: isInitiallyActive ? GSAP_PALETTE.charcoal : GSAP_PALETTE.white,
      stroke: isInitiallyActive ? GSAP_PALETTE.charcoal : GSAP_PALETTE.midGray,
      'stroke-width': 1.6,
    }, stG);
    const dot = el('circle', { cx: 0, cy: 89, r: 2.2, fill: isInitiallyActive ? GSAP_PALETTE.white : GSAP_PALETTE.midGray }, stG);
    stations.push({ group: stG, halo, pill, dot });
  }

  const smokeLayer = el('g', { class: 'gs-smoke-layer' }, svg);
  const trainRoot = el('g', { class: 'gs-train-root' }, svg);
  const carGroup = el('g', {}, trainRoot);
  const tenderGroup = el('g', {}, trainRoot);
  const locoBody = el('g', {}, trainRoot);
  const smallWheels = [];
  const largeWheels = [];
  const windowGlowNodes = [];

  // CrestFlow monoline passenger carriage (rounded G2 silhouette + crisp illuminated panes + offset roof).
  el('rect', { x: -222, y: 127, width: 86, height: 6, rx: 2, fill: GSAP_PALETTE.charcoal }, carGroup);
  el('rect', { x: -138, y: 123, width: 18, height: 3.5, rx: 1.5, fill: GSAP_PALETTE.midGray }, carGroup);
  el('rect', { x: -218, y: 89, width: 78, height: 39, rx: 4, fill: 'url(#gs-cf-shade)', stroke: GSAP_PALETTE.charcoal, 'stroke-width': 1.8 }, carGroup);
  el('path', { d: 'M-221 89 Q-179 76 -137 89 Z', fill: GSAP_PALETTE.charcoal, stroke: GSAP_PALETTE.charcoal, 'stroke-width': 1.5 }, carGroup);
  for (const wx of [-203, -184, -165]) {
    windowGlowNodes.push(el('ellipse', { cx: wx + 6.5, cy: 105.5, rx: 10, ry: 11.5, fill: 'url(#gs-window-glow-grad)', opacity: 0.45 }, carGroup));
    el('rect', { x: wx, y: 97, width: 13, height: 17, rx: 3, fill: GSAP_PALETTE.white, stroke: GSAP_PALETTE.charcoal, 'stroke-width': 1.5 }, carGroup);
  }
  for (const cx of [-205, -153]) smallWheels.push(buildSpokedWheel(cx, RAIL_TOP_Y - R_SMALL, R_SMALL, 6, trainRoot, false));

  // Coal tender behind cab.
  el('path', { d: 'M-126 96 L-118 87 L-106 91 L-95 85 L-84 91 L-75 89 L-70 96 Z', fill: GSAP_PALETTE.charcoal }, tenderGroup);
  el('rect', { x: -130, y: 127, width: 65, height: 6, rx: 2, fill: GSAP_PALETTE.charcoal }, tenderGroup);
  el('rect', { x: -67, y: 123, width: 16, height: 3.5, rx: 1.5, fill: GSAP_PALETTE.midGray }, tenderGroup);
  el('rect', { x: -128, y: 95, width: 61, height: 33, rx: 3.5, fill: 'url(#gs-cf-shade)', stroke: GSAP_PALETTE.charcoal, 'stroke-width': 1.8 }, tenderGroup);
  el('rect', { x: -130, y: 93, width: 65, height: 3.8, rx: 1.8, fill: GSAP_PALETTE.charcoal }, tenderGroup);
  for (const tx of [-114, -81]) smallWheels.push(buildSpokedWheel(tx, RAIL_TOP_Y - R_SMALL, R_SMALL, 6, trainRoot, false));

  // Locomotive frame, cowcatcher, headlamp & light beam.
  el('rect', { x: -58, y: 123, width: 128, height: 8, rx: 2, fill: GSAP_PALETTE.charcoal }, locoBody);
  el('rect', { x: -60, y: 119.5, width: 134, height: 3.2, rx: 1.5, fill: GSAP_PALETTE.white, stroke: GSAP_PALETTE.charcoal, 'stroke-width': 1.2 }, locoBody);
  el('polygon', { points: '70,122 92,145 70,145', fill: GSAP_PALETTE.white, stroke: GSAP_PALETTE.charcoal, 'stroke-width': 1.7, 'stroke-linejoin': 'round' }, locoBody);
  for (const sx of [74, 79]) {
    el('line', { x1: 71, y1: 127 + (sx - 74) * 0.4, x2: sx + 7, y2: 144, stroke: GSAP_PALETTE.darkGray, 'stroke-width': 1.4 }, locoBody);
  }
  el('rect', { x: 55, y: 80, width: 10, height: 11, rx: 2, fill: GSAP_PALETTE.charcoal }, locoBody);
  el('rect', { x: 64.5, y: 82, width: 2.5, height: 7, rx: 1, fill: GSAP_PALETTE.white }, locoBody);

  // Light crisp boiler + dark bands + smokebox + domes + flared chimney + vintage cab.
  el('rect', { x: -24, y: 86, width: 82, height: 34, rx: 5, fill: 'url(#gs-cf-shade)', stroke: GSAP_PALETTE.charcoal, 'stroke-width': 1.9 }, locoBody);
  el('ellipse', { cx: 58, cy: 103, rx: 5.5, ry: 17, fill: GSAP_PALETTE.darkGray, stroke: GSAP_PALETTE.charcoal, 'stroke-width': 1.6 }, locoBody);
  for (const bx of [-4, 18, 40]) {
    el('line', { x1: bx, y1: 86, x2: bx, y2: 120, stroke: GSAP_PALETTE.charcoal, 'stroke-width': 1.8 }, locoBody);
  }
  el('polygon', { points: '39,86 49,86 48,60 52,56 36,56 40,60', fill: GSAP_PALETTE.charcoal }, locoBody);
  el('rect', { x: 35, y: 54.5, width: 18, height: 3.2, rx: 1.5, fill: GSAP_PALETTE.white, stroke: GSAP_PALETTE.charcoal, 'stroke-width': 1.3 }, locoBody);
  el('path', { d: 'M6 86 V74 Q14 66 22 74 V86 Z', fill: GSAP_PALETTE.white, stroke: GSAP_PALETTE.charcoal, 'stroke-width': 1.7 }, locoBody);
  el('path', { d: 'M-15 86 V78 Q-9 72 -3 78 V86 Z', fill: GSAP_PALETTE.lightGray, stroke: GSAP_PALETTE.charcoal, 'stroke-width': 1.6 }, locoBody);

  el('rect', { x: -58, y: 74, width: 40, height: 46, rx: 3, fill: 'url(#gs-cf-shade)', stroke: GSAP_PALETTE.charcoal, 'stroke-width': 1.8 }, locoBody);
  windowGlowNodes.push(el('ellipse', { cx: -38.5, cy: 91, rx: 14, ry: 12, fill: 'url(#gs-window-glow-grad)', opacity: 0.45 }, locoBody));
  el('rect', { x: -49, y: 82, width: 21, height: 18, rx: 3.5, fill: GSAP_PALETTE.white, stroke: GSAP_PALETTE.charcoal, 'stroke-width': 1.6 }, locoBody);
  el('path', { d: 'M-64 74 Q-38 64 -14 74 Z', fill: GSAP_PALETTE.charcoal }, locoBody);

  const lights = attachSvgTrainLights({ locoBody, windowGlowNodes, stations });

  // Spoked drive & pilot wheels, cylinder block, crosshead & connecting rods.
  largeWheels.push(buildSpokedWheel(REAR_DRIVE_X, RAIL_TOP_Y - R_LARGE, R_LARGE, 8, trainRoot, true));
  largeWheels.push(buildSpokedWheel(FRONT_DRIVE_X, RAIL_TOP_Y - R_LARGE, R_LARGE, 8, trainRoot, true));
  for (const px of [34, 57]) smallWheels.push(buildSpokedWheel(px, RAIL_TOP_Y - R_SMALL, R_SMALL, 6, trainRoot, false));

  el('rect', { x: 42, y: 124, width: 22, height: 14, rx: 3, fill: GSAP_PALETTE.white, stroke: GSAP_PALETTE.charcoal, 'stroke-width': 1.7 }, locoBody);
  const couplingRod = el('rect', { x: REAR_DRIVE_X - 4, y: RAIL_TOP_Y - R_LARGE - 2.4, width: FRONT_DRIVE_X - REAR_DRIVE_X + 8, height: 4.8, rx: 2.4, fill: GSAP_PALETTE.white, stroke: GSAP_PALETTE.charcoal, 'stroke-width': 1.2 }, trainRoot);
  const crosshead = el('rect', { x: CROSSHEAD_BASE_X - 4, y: RAIL_TOP_Y - R_LARGE - 3.2, width: 8, height: 6.4, rx: 2, fill: GSAP_PALETTE.charcoal }, trainRoot);
  const mainRod = el('rect', { x: FRONT_DRIVE_X, y: RAIL_TOP_Y - R_LARGE - 2, width: MAIN_ROD_LEN, height: 4, rx: 2, fill: GSAP_PALETTE.white, stroke: GSAP_PALETTE.charcoal, 'stroke-width': 1.2 }, trainRoot);

  let viewWidth = 1200;

  function updateLayout(widthPx, heightPx) {
    const aspect = Math.max(1.2, widthPx / Math.max(80, heightPx));
    viewWidth = Math.max(540, Math.round(VIEW_H * aspect));
    svg.setAttribute('viewBox', `0 0 ${viewWidth} ${VIEW_H}`);

    const trackW = viewWidth + 160;
    railBack.setAttribute('width', String(trackW));
    railFront.setAttribute('width', String(trackW));
    const spacing = Math.max(18, trackW / (MAX_SLEEPERS - 4));
    for (let i = 0; i < MAX_SLEEPERS; i += 1) sleepers[i].setAttribute('x', (-80 + i * spacing).toFixed(1));

    const leftBound = Math.max(236, viewWidth * 0.2);
    const rightBound = viewWidth - Math.max(95, viewWidth * 0.1);
    const span = Math.max(180, rightBound - leftBound);
    for (let i = 0; i < stationCount; i += 1) {
      const sx = leftBound + (span * i) / Math.max(1, stationCount - 1);
      stationPositions[i] = sx;
      gsap.set(stations[i].group, { x: sx });
    }
  }

  function updateKinematics(trainX, normalizedSpeed) {
    const thetaLarge = trainX / R_LARGE;
    const degLarge = (thetaLarge * 180) / Math.PI;
    const degSmall = ((trainX / R_SMALL) * 180) / Math.PI;

    for (let i = 0; i < largeWheels.length; i += 1) {
      gsap.set(largeWheels[i].node, { rotation: degLarge, svgOrigin: `${largeWheels[i].cx} ${largeWheels[i].cy}` });
    }
    for (let i = 0; i < smallWheels.length; i += 1) {
      gsap.set(smallWheels[i].node, { rotation: degSmall, svgOrigin: `${smallWheels[i].cx} ${smallWheels[i].cy}` });
    }

    const pinDx = CRANK_R * Math.cos(thetaLarge);
    const pinDy = CRANK_R * Math.sin(thetaLarge);
    gsap.set(couplingRod, { x: pinDx, y: pinDy });

    const frontPinX = FRONT_DRIVE_X + pinDx;
    const crossX = frontPinX + Math.sqrt(Math.max(4, MAIN_ROD_LEN * MAIN_ROD_LEN - pinDy * pinDy));
    gsap.set(crosshead, { x: crossX - CROSSHEAD_BASE_X });

    const rodAngleDeg = (Math.atan2(-pinDy, crossX - frontPinX) * 180) / Math.PI;
    gsap.set(mainRod, { x: pinDx, y: pinDy, rotation: rodAngleDeg, svgOrigin: `${FRONT_DRIVE_X} ${RAIL_TOP_Y - R_LARGE}` });

    const amp = Math.min(1, normalizedSpeed) * 1.15;
    const bounce = Math.abs(Math.sin(thetaLarge * 2));
    gsap.set(locoBody, { y: -bounce * amp });
    gsap.set(tenderGroup, { y: -Math.abs(Math.cos(thetaLarge * 2)) * amp * 0.65 });
    gsap.set(carGroup, { y: -bounce * amp * 0.5 });
    lights.update(normalizedSpeed, trainX, stationPositions);
  }

  function setActiveStep(step) {
    lights.setActiveStep(step);
  }

  return {
    svg,
    trackLayer,
    smokeLayer,
    trainRoot,
    lights,
    getStationX: (step) => stationPositions[Math.max(0, Math.min(stationCount - 1, step))],
    getViewWidth: () => viewWidth,
    getChimneyCoords: (trainX) => ({ x: trainX + CHIMNEY_OFFSET_X, y: CHIMNEY_OFFSET_Y }),
    updateLayout,
    updateKinematics,
    setActiveStep,
  };
}

/** Recomputes viewBox and remaps active train X cleanly on resize without distorting geometry. */
export function resizeSvgSceneKeepStation(scene, stripEl, proxy, stationIndex, stationMaxIndex, isActive) {
  const width = Math.max(260, stripEl.clientWidth || window.innerWidth);
  const height = Math.max(100, stripEl.clientHeight || 180);
  const prevStart = scene.getStationX(0);
  const prevSpan = Math.max(1, scene.getStationX(stationMaxIndex) - prevStart);
  const progress = (proxy.x - prevStart) / prevSpan;

  scene.updateLayout(width, height);
  const nextStart = scene.getStationX(0);
  const nextSpan = scene.getStationX(stationMaxIndex) - nextStart;
  proxy.x = isActive ? nextStart + progress * nextSpan : scene.getStationX(stationIndex);
  gsap.set(scene.trainRoot, { x: proxy.x });
  scene.updateKinematics(proxy.x, 0);
  return proxy.x;
}
