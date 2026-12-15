import * as THREE from 'three';
import { PALETTE, createMaterialFactory } from './palette.js';
import {
  SMALL_WHEEL_RADIUS,
  createSpokedWheel,
  createCoalTender,
  createPassengerCarriage,
} from './rollingStock.js';

const R_LARGE = 0.36;
const CRANK_RADIUS = 0.16;
const FRONT_DRIVE_X = 0.08;
const REAR_DRIVE_X = -0.72;
const CROSSHEAD_BASE_X = 1.02;
const MAIN_ROD_LEN = CROSSHEAD_BASE_X - FRONT_DRIVE_X;
const TRACK_Z = 0.34;

/**
 * Builds the 3D monochrome vintage steam locomotive coupled to coal tender and passenger
 * carriage using Three.js primitives only, with true wheel-distance and crank-rod kinematics.
 */
export function createSteamTrainModel() {
  const root = new THREE.Group();
  root.name = 'VintageSteamTrain';

  const mats = createMaterialFactory();
  const bodyDark = mats.create(PALETTE.charcoal, { roughness: 0.68, metalness: 0.22 });
  const bodyBlack = mats.create(PALETTE.black, { roughness: 0.85, metalness: 0.1 });
  const bodyMid = mats.create(PALETTE.darkGray, { roughness: 0.62, metalness: 0.28 });
  const trimBright = mats.create(PALETTE.lightGray, { roughness: 0.42, metalness: 0.45 });
  const glowWhite = mats.create(PALETTE.white, { basic: true });
  const lightConeMat = mats.create(PALETTE.white, { basic: true, transparent: true, opacity: 0.13, depthWrite: false });
  const windowGlass = mats.create(PALETTE.white, { roughness: 0.25, metalness: 0.1, opacity: 0.9, transparent: true });

  const locoBody = new THREE.Group();
  root.add(locoBody);

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.16, 0.72), bodyDark);
  chassis.position.set(0.06, 0.36, 0);
  const runningBoard = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.045, 0.82), trimBright);
  runningBoard.position.set(0.06, 0.46, 0);
  const frontBuffer = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.86), bodyBlack);
  frontBuffer.position.set(1.38, 0.38, 0);
  locoBody.add(chassis, runningBoard, frontBuffer);

  // Horizontal round boiler, highlight bands, and smokebox door.
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 1.56, 24), bodyDark);
  boiler.rotation.z = Math.PI * 0.5;
  boiler.position.set(0.32, 0.86, 0);
  locoBody.add(boiler);

  for (const bx of [-0.18, 0.32, 0.82]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.382, 0.382, 0.036, 24), trimBright);
    band.rotation.z = Math.PI * 0.5;
    band.position.set(bx, 0.86, 0);
    locoBody.add(band);
  }

  const smokeboxDoor = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), bodyMid);
  smokeboxDoor.rotation.z = -Math.PI * 0.5;
  smokeboxDoor.position.set(1.06, 0.86, 0);
  const doorWheel = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.015, 8, 14), glowWhite);
  doorWheel.rotation.y = Math.PI * 0.5;
  doorWheel.position.set(1.22, 0.86, 0);
  locoBody.add(smokeboxDoor, doorWheel);

  // Tall flared chimney with tip marker used for particle emissions.
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.13, 0.62, 16), bodyBlack);
  stack.position.set(0.88, 1.46, 0);
  const stackCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.115, 0.15, 16), bodyMid);
  stackCrown.position.set(0.88, 1.81, 0);
  const stackRim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.02, 8, 18), trimBright);
  stackRim.rotation.x = Math.PI * 0.5;
  stackRim.position.set(0.88, 1.88, 0);
  const chimneyTip = new THREE.Object3D();
  chimneyTip.position.set(0.88, 1.92, 0);
  locoBody.add(stack, stackCrown, stackRim, chimneyTip);

  // Steam and sand domes atop boiler.
  const steamDomeBase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.24, 16), bodyMid);
  steamDomeBase.position.set(0.24, 1.28, 0);
  const steamDomeCap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), trimBright);
  steamDomeCap.position.set(0.24, 1.39, 0);
  const sandDome = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.18, 14), bodyMid);
  sandDome.position.set(-0.2, 1.25, 0);
  locoBody.add(steamDomeBase, steamDomeCap, sandDome);

  // Vintage enclosed cab with trimmed window and overhanging roof.
  const cabBody = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.96, 0.84), bodyDark);
  cabBody.position.set(-0.82, 0.98, 0);
  const cabWindow = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.86), windowGlass);
  cabWindow.position.set(-0.82, 1.18, 0);
  const cabFrame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.845), trimBright);
  cabFrame.position.set(-0.82, 1.18, 0);
  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.08, 0.94), bodyMid);
  cabRoof.position.set(-0.84, 1.5, 0);
  const cabRoofTrim = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.025, 0.96), glowWhite);
  cabRoofTrim.position.set(-0.84, 1.545, 0);
  locoBody.add(cabBody, cabFrame, cabWindow, cabRoof, cabRoofTrim);

  // Slanted 3D cowcatcher grille.
  const cowcatcher = new THREE.Group();
  cowcatcher.position.set(1.44, 0.14, 0);
  const cowBase = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.045, 0.76), bodyMid);
  cowBase.position.set(0.09, -0.04, 0);
  cowcatcher.add(cowBase);
  for (let i = -3; i <= 3; i += 1) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.36, 0.032), i % 2 === 0 ? trimBright : bodyMid);
    slat.position.set(0.11, 0.1, i * 0.1);
    slat.rotation.z = 0.62;
    cowcatcher.add(slat);
  }
  locoBody.add(cowcatcher);

  // White front headlamp and volumetric cone beam.
  const lampHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.2, 14), bodyMid);
  lampHousing.rotation.z = Math.PI * 0.5;
  lampHousing.position.set(1.16, 1.24, 0);
  const lampLens = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.03, 14), glowWhite);
  lampLens.rotation.z = Math.PI * 0.5;
  lampLens.position.set(1.26, 1.24, 0);
  const beamCone = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.65, 18, 1, true), lightConeMat);
  beamCone.rotation.z = Math.PI * 0.5;
  beamCone.position.set(2.09, 1.24, 0);
  locoBody.add(lampHousing, lampLens, beamCone);

  const crossheads = [];
  const largeWheels = [];
  const smallWheels = [];
  const couplingRods = [];
  const mainRods = [];

  for (const side of [-1, 1]) {
    const zWheel = side * TRACK_Z;
    const zRod = side * (TRACK_Z + 0.065);
    const zCyl = side * (TRACK_Z + 0.12);

    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.42, 14), bodyMid);
    cyl.rotation.z = Math.PI * 0.5;
    cyl.position.set(1.06, R_LARGE, zCyl);
    const ch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.07), trimBright);
    ch.position.set(CROSSHEAD_BASE_X, R_LARGE, zCyl + side * 0.04);
    locoBody.add(cyl);
    root.add(ch);
    crossheads.push(ch);

    const wFrontDrive = createSpokedWheel(R_LARGE, 8, mats, true);
    wFrontDrive.position.set(FRONT_DRIVE_X, R_LARGE, zWheel);
    const wRearDrive = createSpokedWheel(R_LARGE, 8, mats, true);
    wRearDrive.position.set(REAR_DRIVE_X, R_LARGE, zWheel);
    root.add(wFrontDrive, wRearDrive);
    largeWheels.push(wFrontDrive, wRearDrive);

    const couplingRod = new THREE.Mesh(new THREE.BoxGeometry(FRONT_DRIVE_X - REAR_DRIVE_X + 0.12, 0.055, 0.036), trimBright);
    couplingRod.position.set((FRONT_DRIVE_X + REAR_DRIVE_X) * 0.5, R_LARGE, zRod);
    root.add(couplingRod);
    couplingRods.push({ mesh: couplingRod, baseX: (FRONT_DRIVE_X + REAR_DRIVE_X) * 0.5, baseY: R_LARGE });

    const mainRod = new THREE.Mesh(new THREE.BoxGeometry(MAIN_ROD_LEN, 0.048, 0.032), glowWhite);
    mainRod.position.set(FRONT_DRIVE_X, R_LARGE, zRod + side * 0.03);
    root.add(mainRod);
    mainRods.push({ mesh: mainRod });

    for (const px of [1.18, 0.72]) {
      const pilot = createSpokedWheel(SMALL_WHEEL_RADIUS, 6, mats, false);
      pilot.position.set(px, SMALL_WHEEL_RADIUS, zWheel);
      root.add(pilot);
      smallWheels.push(pilot);
    }
  }

  const tenderGroup = createCoalTender(mats, smallWheels);
  const carriageGroup = createPassengerCarriage(mats, smallWheels);
  root.add(tenderGroup, carriageGroup);

  const worldTip = new THREE.Vector3();

  /** Rotates spoked wheels strictly to distance travelled and aligns piston/coupling rods. */
  function updateKinematics(distanceTravelled, normalizedSpeed) {
    const thetaLarge = -distanceTravelled / R_LARGE;
    const thetaSmall = -distanceTravelled / SMALL_WHEEL_RADIUS;

    for (let i = 0; i < largeWheels.length; i += 1) largeWheels[i].rotation.z = thetaLarge;
    for (let i = 0; i < smallWheels.length; i += 1) smallWheels[i].rotation.z = thetaSmall;

    const pinOffsetX = CRANK_RADIUS * Math.cos(thetaLarge);
    const pinOffsetY = CRANK_RADIUS * Math.sin(thetaLarge);
    const pinX = FRONT_DRIVE_X + pinOffsetX;
    const pinY = R_LARGE + pinOffsetY;

    for (let i = 0; i < couplingRods.length; i += 1) {
      couplingRods[i].mesh.position.x = couplingRods[i].baseX + pinOffsetX;
      couplingRods[i].mesh.position.y = couplingRods[i].baseY + pinOffsetY;
    }

    const crossX = pinX + Math.sqrt(Math.max(0.05, MAIN_ROD_LEN * MAIN_ROD_LEN - pinOffsetY * pinOffsetY));
    for (let i = 0; i < crossheads.length; i += 1) crossheads[i].position.x = crossX;

    const rodAngle = Math.atan2(R_LARGE - pinY, crossX - pinX);
    const midX = (pinX + crossX) * 0.5;
    const midY = (pinY + R_LARGE) * 0.5;
    for (let i = 0; i < mainRods.length; i += 1) {
      mainRods[i].mesh.position.x = midX;
      mainRods[i].mesh.position.y = midY;
      mainRods[i].mesh.rotation.z = rodAngle;
    }

    const bounceAmp = Math.min(1, normalizedSpeed) * 0.018;
    const wave = Math.abs(Math.sin(thetaLarge * 2));
    locoBody.position.y = wave * bounceAmp;
    tenderGroup.position.y = Math.abs(Math.cos(thetaLarge * 2)) * bounceAmp * 0.6;
    carriageGroup.position.y = wave * bounceAmp * 0.5;
  }

  function getChimneyWorldPosition(out = worldTip) {
    root.updateMatrixWorld(true);
    return chimneyTip.getWorldPosition(out);
  }

  return {
    root,
    updateKinematics,
    getChimneyWorldPosition,
    setFade: mats.setGroupOpacity,
    dispose: mats.dispose,
  };
}
