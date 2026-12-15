import * as THREE from 'three';
import { PALETTE } from './palette.js';

const POOL_SIZE = 56;
const PUFF_SHADES = [PALETTE.white, PALETTE.lightGray, PALETTE.midGray];

/**
 * Fixed-pool Three.js geometry puff emitter for soft round monochrome steam clouds.
 * Puffs rise from the chimney tip, drift backward opposite train travel, grow, and fade.
 */
export function createSmokeSystem() {
  const group = new THREE.Group();
  group.name = 'SteamSmokePool';

  const sharedGeo = new THREE.SphereGeometry(0.16, 12, 10);
  const pool = [];
  let spawnCursor = 0;
  let emitAccumulator = 0;
  let globalOpacity = 1;
  let spawningEnabled = true;

  for (let i = 0; i < POOL_SIZE; i += 1) {
    const baseOpacity = i % 3 === 0 ? 0.62 : 0.48;
    const mat = new THREE.MeshStandardMaterial({
      color: PUFF_SHADES[i % PUFF_SHADES.length],
      transparent: true,
      opacity: 0,
      roughness: 0.95,
      metalness: 0.0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(sharedGeo, mat);
    mesh.visible = false;
    group.add(mesh);

    pool.push({
      mesh,
      active: false,
      age: 0,
      lifetime: 1.5,
      vx: -0.5,
      vy: 1.0,
      vz: 0,
      startScale: 0.35,
      endScale: 2.2,
      baseOpacity,
    });
  }

  function spawnPuff(origin, speedFactor) {
    const p = pool[spawnCursor];
    spawnCursor = (spawnCursor + 1) % POOL_SIZE;

    const jitterX = (Math.random() - 0.5) * 0.09;
    const jitterZ = (Math.random() - 0.5) * 0.1;

    p.active = true;
    p.age = 0;
    p.lifetime = speedFactor > 0.25 ? 1.15 + Math.random() * 0.45 : 1.5 + Math.random() * 0.5;
    p.vx = -(0.45 + speedFactor * 1.45 + Math.random() * 0.35);
    p.vy = 0.72 + speedFactor * 0.48 + Math.random() * 0.28;
    p.vz = (Math.random() - 0.5) * 0.14;
    p.startScale = 0.32 + Math.random() * 0.14;
    p.endScale = 1.65 + speedFactor * 0.85 + Math.random() * 0.4;

    p.mesh.position.set(origin.x + jitterX, origin.y, origin.z + jitterZ);
    p.mesh.scale.setScalar(p.startScale);
    p.mesh.visible = globalOpacity > 0.01;
    p.mesh.material.opacity = p.baseOpacity * globalOpacity;
  }

  /** Advances active puffs using frame delta time and emits idle/moving puffs from chimneyWorldPos. */
  function update(dt, chimneyWorldPos, normalizedSpeed) {
    const moveNorm = Math.max(0, Math.min(2.5, normalizedSpeed));

    if (spawningEnabled) {
      // Light wisps (~3/sec) at idle; dense plume (up to ~24/sec) while accelerating.
      const rate = 2.8 + Math.min(1, moveNorm) * 18 + Math.max(0, moveNorm - 1) * 8;
      emitAccumulator += dt * rate;
      let spawned = 0;
      while (emitAccumulator >= 1 && spawned < 3) {
        emitAccumulator -= 1;
        spawnPuff(chimneyWorldPos, moveNorm);
        spawned += 1;
      }
    }

    for (let i = 0; i < POOL_SIZE; i += 1) {
      const p = pool[i];
      if (!p.active) continue;

      p.age += dt;
      const t = p.age / p.lifetime;
      if (t >= 1) {
        p.active = false;
        p.mesh.visible = false;
        p.mesh.material.opacity = 0;
        continue;
      }

      // Gently slow horizontal drift as puff expands and rises.
      p.mesh.position.x += p.vx * (1 - t * 0.45) * dt;
      p.mesh.position.y += p.vy * (1 - t * 0.22) * dt;
      p.mesh.position.z += p.vz * dt;

      const scale = p.startScale + (p.endScale - p.startScale) * Math.pow(t, 0.72);
      p.mesh.scale.setScalar(scale);

      const fadeIn = Math.min(1, t / 0.12);
      const fadeOut = Math.pow(1 - t, 1.45);
      p.mesh.material.opacity = p.baseOpacity * fadeIn * fadeOut * globalOpacity;
      p.mesh.visible = globalOpacity > 0.01;
    }
  }

  function setFade(alpha) {
    globalOpacity = Math.max(0, Math.min(1, alpha));
  }

  function setSpawning(enabled) {
    spawningEnabled = Boolean(enabled);
  }

  function reset() {
    globalOpacity = 1;
    spawningEnabled = true;
    emitAccumulator = 0;
    for (let i = 0; i < POOL_SIZE; i += 1) {
      const p = pool[i];
      p.active = false;
      p.mesh.visible = false;
      p.mesh.material.opacity = 0;
    }
  }

  return { group, update, setFade, setSpawning, reset };
}
