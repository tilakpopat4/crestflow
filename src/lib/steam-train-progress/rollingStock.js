import * as THREE from 'three';
import { PALETTE } from './palette.js';

export const SMALL_WHEEL_RADIUS = 0.21;
const TRACK_Z = 0.34;

/** Builds a detailed monochrome spoked wheel with outer tire, inner rim, hub, and radial spokes. */
export function createSpokedWheel(radius, spokes, mats, isDrive) {
  const wheel = new THREE.Group();
  const tireMat = mats.create(PALETTE.lightGray, { roughness: 0.42, metalness: 0.5 });
  const bodyMat = mats.create(PALETTE.charcoal, { roughness: 0.72, metalness: 0.2 });
  const faceMat = mats.create(PALETTE.black, { roughness: 0.85, metalness: 0.1 });
  const trimMat = mats.create(PALETTE.midGray, { roughness: 0.55, metalness: 0.35 });
  const driveSpokeMat = mats.create(PALETTE.lightGray, { roughness: 0.5, metalness: 0.35 });

  const tire = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.025, 0.028, 10, 24), tireMat);
  wheel.add(tire);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius - 0.048, radius - 0.048, 0.04, 20), bodyMat);
  rim.rotation.x = Math.PI * 0.5;
  wheel.add(rim);

  const face = new THREE.Mesh(new THREE.CylinderGeometry(radius - 0.068, radius - 0.068, 0.044, 18), faceMat);
  face.rotation.x = Math.PI * 0.5;
  wheel.add(face);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.24, radius * 0.24, 0.07, 12), trimMat);
  hub.rotation.x = Math.PI * 0.5;
  wheel.add(hub);

  const spokeLen = (radius - 0.06) * 2;
  const spokeGeo = new THREE.BoxGeometry(radius * 0.09, spokeLen * 0.5, 0.052);
  for (let i = 0; i < spokes / 2; i += 1) {
    const spoke = new THREE.Mesh(spokeGeo, isDrive ? driveSpokeMat : trimMat);
    spoke.rotation.z = (i / (spokes / 2)) * Math.PI;
    spoke.scale.y = 2;
    wheel.add(spoke);
  }

  return wheel;
}

/** Builds the coal tender car coupled directly behind the locomotive cab. */
export function createCoalTender(mats, wheelCollector) {
  const darkMat = mats.create(PALETTE.charcoal, { roughness: 0.68, metalness: 0.22 });
  const blackMat = mats.create(PALETTE.black, { roughness: 0.85, metalness: 0.1 });
  const trimMat = mats.create(PALETTE.lightGray, { roughness: 0.42, metalness: 0.45 });
  const hitchMat = mats.create(PALETTE.midGray, { roughness: 0.5, metalness: 0.35 });

  const group = new THREE.Group();
  group.position.set(-2.06, 0, 0);

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.12, 0.76), blackMat);
  chassis.position.y = 0.3;
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.68, 0.78), darkMat);
  body.position.y = 0.68;
  const lip = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.05, 0.84), trimMat);
  lip.position.y = 1.03;
  const coal = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), blackMat);
  coal.scale.set(1.35, 0.42, 0.85);
  coal.position.set(0, 1.07, 0);
  const hitch = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.14), hitchMat);
  hitch.position.set(0.74, 0.36, 0);

  group.add(chassis, body, lip, coal, hitch);
  for (const side of [-1, 1]) {
    for (const tx of [-0.36, 0.36]) {
      const wheel = createSpokedWheel(SMALL_WHEEL_RADIUS, 6, mats, false);
      wheel.position.set(tx, SMALL_WHEEL_RADIUS, side * TRACK_Z);
      group.add(wheel);
      wheelCollector.push(wheel);
    }
  }
  return group;
}

/** Builds the vintage monochrome passenger carriage coupled behind the coal tender. */
export function createPassengerCarriage(mats, wheelCollector) {
  const darkMat = mats.create(PALETTE.charcoal, { roughness: 0.68, metalness: 0.22 });
  const blackMat = mats.create(PALETTE.black, { roughness: 0.85, metalness: 0.1 });
  const midMat = mats.create(PALETTE.darkGray, { roughness: 0.62, metalness: 0.28 });
  const trimMat = mats.create(PALETTE.lightGray, { roughness: 0.42, metalness: 0.45 });
  const hitchMat = mats.create(PALETTE.midGray, { roughness: 0.5, metalness: 0.35 });
  const glassMat = mats.create(PALETTE.white, { roughness: 0.25, metalness: 0.1, opacity: 0.9, transparent: true });

  const group = new THREE.Group();
  group.position.set(-3.66, 0, 0);

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.12, 0.78), blackMat);
  chassis.position.y = 0.3;
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.82, 0.82), midMat);
  body.position.y = 0.78;
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.72, 14, 1, false, 0, Math.PI), darkMat);
  roof.rotation.z = Math.PI * 0.5;
  roof.scale.set(0.34, 1, 1);
  roof.position.y = 1.19;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.035, 0.85), trimMat);
  trim.position.y = 1.18;
  const hitch = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.14), hitchMat);
  hitch.position.set(0.92, 0.36, 0);

  group.add(chassis, body, roof, trim, hitch);

  for (const wx of [-0.46, 0, 0.46]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.84), trimMat);
    frame.position.set(wx, 0.84, 0);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.85), glassMat);
    pane.position.set(wx, 0.84, 0);
    group.add(frame, pane);
  }
  for (const side of [-1, 1]) {
    for (const cx of [-0.56, 0.56]) {
      const wheel = createSpokedWheel(SMALL_WHEEL_RADIUS, 6, mats, false);
      wheel.position.set(cx, SMALL_WHEEL_RADIUS, side * TRACK_Z);
      group.add(wheel);
      wheelCollector.push(wheel);
    }
  }
  return group;
}
