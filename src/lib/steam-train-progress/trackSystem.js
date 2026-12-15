import * as THREE from 'three';
import { PALETTE, createMaterialFactory } from './palette.js';

const RAIL_GAUGE_HALF = 0.34;
const MAX_SLEEPERS = 96;

/**
 * Builds monochrome rails, evenly spaced sleepers, and architectural step stations.
 * Dynamically adapts track length and station spacing on resize so the train
 * always starts clear on the left and lands cleanly on every station mark.
 */
export function createTrackSystem(totalSteps) {
  const group = new THREE.Group();
  group.name = 'RailwayTrack';

  const mats = createMaterialFactory();
  const railTopMat = mats.create(PALETTE.lightGray, { roughness: 0.45, metalness: 0.45 });
  const railWebMat = mats.create(PALETTE.darkGray, { roughness: 0.7, metalness: 0.25 });
  const sleeperMat = mats.create(PALETTE.charcoal, { roughness: 0.85, metalness: 0.1 });
  const ballastMat = mats.create(PALETTE.darkGray, { opacity: 0.28, transparent: true, roughness: 0.95 });
  const postMat = mats.create(PALETTE.darkGray, { roughness: 0.72, metalness: 0.2 });
  const capMat = mats.create(PALETTE.charcoal, { roughness: 0.65, metalness: 0.25 });
  const lampIdleMat = mats.create(PALETTE.midGray, { roughness: 0.55, metalness: 0.15 });

  // Parallel left/right rails (top flush at y = 0.0 so wheel bottoms touch without gap).
  const baseSpan = 48;
  const railTopGeo = new THREE.BoxGeometry(1, 0.036, 0.055);
  const railWebGeo = new THREE.BoxGeometry(1, 0.058, 0.034);
  const ballastGeo = new THREE.BoxGeometry(1, 0.02, 1.06);

  const ballast = new THREE.Mesh(ballastGeo, ballastMat);
  ballast.position.set(0, -0.168, 0);
  ballast.scale.x = baseSpan;
  group.add(ballast);

  const railMeshes = [];
  for (const zSide of [-RAIL_GAUGE_HALF, RAIL_GAUGE_HALF]) {
    const top = new THREE.Mesh(railTopGeo, railTopMat);
    top.position.set(0, -0.018, zSide);
    top.scale.x = baseSpan;
    const web = new THREE.Mesh(railWebGeo, railWebMat);
    web.position.set(0, -0.064, zSide);
    web.scale.x = baseSpan;
    group.add(top, web);
    railMeshes.push(top, web);
  }

  // Pre-allocated sleeper pool for crisp even spacing at any viewport width.
  const sleeperGeo = new THREE.BoxGeometry(0.14, 0.068, 0.98);
  const sleepers = [];
  for (let i = 0; i < MAX_SLEEPERS; i += 1) {
    const tie = new THREE.Mesh(sleeperGeo, sleeperMat);
    tie.position.set(0, -0.126, 0);
    group.add(tie);
    sleepers.push(tie);
  }

  // Station marker pylons for step 0 (origin) through step N.
  const stationCount = totalSteps + 1;
  const postGeo = new THREE.CylinderGeometry(0.03, 0.036, 1.48, 10);
  const armGeo = new THREE.BoxGeometry(0.24, 0.035, 0.05);
  const plinthGeo = new THREE.BoxGeometry(0.22, 0.08, 0.22);
  const lampGeo = new THREE.SphereGeometry(0.085, 14, 12);

  const stations = [];
  const stationPositions = new Array(stationCount).fill(0);

  for (let i = 0; i < stationCount; i += 1) {
    const stGroup = new THREE.Group();
    stGroup.position.set(0, 0, -0.68);

    const plinth = new THREE.Mesh(plinthGeo, capMat);
    plinth.position.y = -0.12;
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.y = 0.62;
    const arm = new THREE.Mesh(armGeo, capMat);
    arm.position.set(0.07, 1.33, 0);

    // Per-station active lamp material so reached beacons illuminate crisp white.
    const lampMat = mats.create(PALETTE.midGray, { basic: true, opacity: i === 0 ? 1 : 0.7 });
    const lamp = new THREE.Mesh(lampGeo, lampMat);
    lamp.position.set(0.16, 1.33, 0);

    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.03, 12),
      lampIdleMat,
    );
    ring.position.set(0.16, 1.38, 0);

    stGroup.add(plinth, post, arm, lamp, ring);
    group.add(stGroup);
    stations.push({ group: stGroup, lampMat });
  }

  function updateLayout(worldWidth) {
    const halfW = worldWidth * 0.5;
    const span = worldWidth + 14;
    ballast.scale.x = span;
    for (let i = 0; i < railMeshes.length; i += 1) {
      railMeshes[i].scale.x = span;
    }

    // Evenly place sleepers across the visible rail span.
    const sleeperSpacing = Math.max(0.46, span / (MAX_SLEEPERS - 4));
    const startTieX = -span * 0.5;
    for (let i = 0; i < MAX_SLEEPERS; i += 1) {
      const tx = startTieX + i * sleeperSpacing;
      sleepers[i].position.x = tx;
      sleepers[i].visible = tx <= span * 0.5;
    }

    // Keep carriage tail (~4.55u behind loco) and cowcatcher (~1.75u ahead) inside screen.
    const usableLeft = -halfW + Math.min(5.2, Math.max(4.75, worldWidth * 0.25));
    const usableRight = halfW - Math.min(2.6, Math.max(2.0, worldWidth * 0.12));
    const routeSpan = Math.max(2.0, usableRight - usableLeft);

    for (let i = 0; i < stationCount; i += 1) {
      const x = usableLeft + (routeSpan * i) / Math.max(1, totalSteps);
      stationPositions[i] = x;
      stations[i].group.position.x = x;
    }
  }

  function setActiveStep(activeStep) {
    for (let i = 0; i < stations.length; i += 1) {
      const reached = i <= activeStep;
      const mat = stations[i].lampMat;
      mat.color.setHex(reached ? PALETTE.white : PALETTE.midGray);
      mat.userData.baseOpacity = reached ? 1.0 : 0.55;
    }
  }

  function getStationX(step) {
    const idx = Math.max(0, Math.min(stationPositions.length - 1, step));
    return stationPositions[idx];
  }

  function setFade(alpha) {
    mats.setGroupOpacity(alpha);
  }

  return {
    group,
    updateLayout,
    setActiveStep,
    getStationX,
    setFade,
    dispose: mats.dispose,
  };
}
