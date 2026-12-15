import * as THREE from 'three';
import { PALETTE, disposeThreeResources } from './palette.js';
import { createSmokeSystem } from './smokeSystem.js';
import { createTrackSystem } from './trackSystem.js';
import { createSteamTrainModel } from './trainModel.js';

const BASE_VIEW_HEIGHT = 3.85;

/**
 * Initializes the transparent Three.js WebGL scene, slightly tilted OrthographicCamera,
 * pure white lights, railway track, vintage steam train, and fixed-pool smoke emitter.
 */
export function createTrainScene(totalSteps, stripEl) {
  const scene = new THREE.Scene();

  const camera = new THREE.OrthographicCamera(-12, 12, 1.9, -1.9, 0.1, 80);
  camera.position.set(1.15, 2.25, 22);
  camera.lookAt(0, 1.38, 0);

  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(PALETTE.black, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  stripEl.appendChild(renderer.domElement);

  const ambient = new THREE.AmbientLight(PALETTE.white, 0.9);
  const keyLight = new THREE.DirectionalLight(PALETTE.white, 1.35);
  keyLight.position.set(5, 10, 12);
  const rimLight = new THREE.DirectionalLight(PALETTE.white, 0.72);
  rimLight.position.set(-7, 6, -9);
  scene.add(ambient, keyLight, rimLight);

  const track = createTrackSystem(totalSteps);
  const train = createSteamTrainModel();
  const smoke = createSmokeSystem();
  scene.add(track.group, train.root, smoke.group);

  return { scene, camera, renderer, track, train, smoke };
}

/**
 * Recomputes camera frustum, track length, and station positions on resize
 * so the train remains aligned with its current station across viewports.
 */
export function resizeTrainScene(ctx, stripEl, motion, totalSteps) {
  const { renderer, camera, track, train } = ctx;
  if (!renderer || !camera || !stripEl || !track) return;

  const width = Math.max(240, stripEl.clientWidth || window.innerWidth);
  const height = Math.max(100, stripEl.clientHeight || 180);
  const aspect = width / height;

  const minWorldWidth = 17.4;
  const viewHeight = Math.max(BASE_VIEW_HEIGHT, minWorldWidth / Math.max(1.2, aspect));
  const worldWidth = viewHeight * aspect;

  const oldOrigin = track.getStationX(0);
  const oldEnd = track.getStationX(totalSteps);

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);

  camera.left = -worldWidth * 0.5;
  camera.right = worldWidth * 0.5;
  camera.top = viewHeight * 0.52;
  camera.bottom = -viewHeight * 0.48;
  camera.updateProjectionMatrix();

  track.updateLayout(worldWidth);
  const { currentStep } = motion.state;
  motion.remapOnResize(
    oldOrigin,
    oldEnd,
    track.getStationX(0),
    track.getStationX(totalSteps),
    track.getStationX(currentStep),
    worldWidth,
  );
  train.root.position.x = motion.state.currentX;
}

/** Disposes track/train material tracking plus all geometries, materials, and renderer. */
export function disposeTrainScene(ctx) {
  if (!ctx) return;
  if (ctx.track) ctx.track.dispose();
  if (ctx.train) ctx.train.dispose();
  disposeThreeResources(ctx.scene, ctx.renderer);
}
