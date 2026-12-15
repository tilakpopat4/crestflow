import * as THREE from 'three';

/** Strictly black, white, and gray palette permitted across the train, smoke, lights, and UI. */
export const PALETTE = Object.freeze({
  black: 0x000000,
  charcoal: 0x1a1a1a,
  darkGray: 0x404040,
  midGray: 0x808080,
  lightGray: 0xbfbfbf,
  white: 0xffffff,
});

export const CSS_PALETTE = Object.freeze({
  black: '#000000',
  charcoal: '#1A1A1A',
  darkGray: '#404040',
  midGray: '#808080',
  lightGray: '#BFBFBF',
  white: '#FFFFFF',
});

/**
 * Tracks created Three.js materials inside a logical layer (train vs track)
 * so fade-outs multiply base opacities cleanly without losing individual alpha levels.
 */
export function createMaterialFactory() {
  const tracked = [];

  function create(color, opts = {}) {
    const baseOpacity = opts.opacity ?? 1;
    const initialTransparent = Boolean(opts.transparent ?? baseOpacity < 1);
    const MatCtor = opts.basic ? THREE.MeshBasicMaterial : THREE.MeshStandardMaterial;
    const mat = new MatCtor({
      color,
      transparent: initialTransparent,
      opacity: baseOpacity,
      roughness: opts.basic ? undefined : (opts.roughness ?? 0.72),
      metalness: opts.basic ? undefined : (opts.metalness ?? 0.22),
      side: opts.side ?? THREE.FrontSide,
      depthWrite: opts.depthWrite ?? true,
    });
    mat.userData.baseOpacity = baseOpacity;
    mat.userData.keepTransparent = initialTransparent;
    tracked.push(mat);
    return mat;
  }

  function setGroupOpacity(alpha) {
    const clamped = Math.max(0, Math.min(1, alpha));
    for (let i = 0; i < tracked.length; i += 1) {
      const mat = tracked[i];
      const base = mat.userData.baseOpacity ?? 1;
      const next = base * clamped;
      if (next < 1 && !mat.transparent) {
        mat.transparent = true;
        mat.needsUpdate = true;
      } else if (next >= 1 && base >= 1 && mat.transparent && !mat.userData.keepTransparent) {
        mat.transparent = false;
        mat.needsUpdate = true;
      }
      mat.opacity = next;
    }
  }

  function dispose() {
    tracked.length = 0;
  }

  return { create, setGroupOpacity, dispose };
}

/**
 * Disposes every unique Three.js geometry and material in a root graph
 * and tears down the WebGL renderer cleanly.
 */
export function disposeThreeResources(root, renderer) {
  const geometries = new Set();
  const materials = new Set();

  if (root) {
    root.traverse((node) => {
      if (node.geometry && typeof node.geometry.dispose === 'function') {
        geometries.add(node.geometry);
      }
      if (node.material) {
        const list = Array.isArray(node.material) ? node.material : [node.material];
        for (let i = 0; i < list.length; i += 1) {
          if (list[i] && typeof list[i].dispose === 'function') {
            materials.add(list[i]);
          }
        }
      }
    });
    root.clear();
  }

  geometries.forEach((geom) => geom.dispose());
  materials.forEach((mat) => mat.dispose());

  if (renderer) {
    const canvas = renderer.domElement;
    if (canvas && canvas.parentNode) {
      canvas.parentNode.removeChild(canvas);
    }
    renderer.dispose();
  }
}
