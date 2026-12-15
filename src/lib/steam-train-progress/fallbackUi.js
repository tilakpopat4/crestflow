import { CSS_PALETTE } from './palette.js';

const STYLE_ID = 'st-progress-monochrome-styles';

/** Injects scoped monochrome CSS once so bottom strip is 180px desktop / 130px mobile and click-through. */
export function ensureStripStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;

  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .st-progress-strip {
      position: fixed;
      left: 0;
      right: 0;
      bottom: 0;
      width: 100%;
      height: 180px;
      pointer-events: none;
      z-index: 9999;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      overflow: hidden;
      opacity: 1;
      transition: opacity 280ms ease;
    }
    .st-progress-strip canvas {
      display: block;
      width: 100% !important;
      height: 100% !important;
      pointer-events: none;
      background: transparent;
    }
    .st-fallback-wrap {
      pointer-events: none;
      width: min(540px, calc(100% - 48px));
      margin-bottom: 30px;
      background: ${CSS_PALETTE.white};
      border: 1px solid ${CSS_PALETTE.darkGray};
      padding: 10px 14px;
      box-sizing: border-box;
      transition: opacity 280ms ease;
    }
    .st-fallback-track {
      width: 100%;
      height: 8px;
      background: ${CSS_PALETTE.lightGray};
      overflow: hidden;
    }
    .st-fallback-fill {
      height: 100%;
      width: 0%;
      background: ${CSS_PALETTE.charcoal};
      transition: width 320ms ease;
    }
    .st-loader-overlay {
      position: fixed;
      left: 50%;
      bottom: 48px;
      transform: translateX(-50%);
      pointer-events: none;
      z-index: 10000;
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 8px 14px;
      background: ${CSS_PALETTE.white};
      color: ${CSS_PALETTE.darkGray};
      border: 1px solid ${CSS_PALETTE.lightGray};
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 12px;
      font-weight: 500;
      letter-spacing: 0.02em;
      opacity: 0;
      transition: opacity 180ms ease;
    }
    .st-loader-spinner {
      width: 12px;
      height: 12px;
      border: 2px solid ${CSS_PALETTE.lightGray};
      border-top-color: ${CSS_PALETTE.darkGray};
      border-radius: 50%;
      animation: st-spin 700ms linear infinite;
    }
    @keyframes st-spin {
      to { transform: rotate(360deg); }
    }
    @media (max-width: 767px) {
      .st-progress-strip {
        height: 130px;
      }
      .st-fallback-wrap {
        margin-bottom: 18px;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .st-fallback-fill {
        transition: none;
      }
      .st-loader-spinner {
        animation: none;
        border-top-color: ${CSS_PALETTE.charcoal};
      }
    }
  `;
  document.head.appendChild(style);
}

/** Tests WebGL support safely without throwing or leaking a live context. */
export function isWebGLAvailable() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
    return Boolean(gl && typeof gl.getParameter === 'function');
  } catch {
    return false;
  }
}

/** Builds a small grayscale spinner loader shown only while a dashboard Promise is pending. */
export function createLoaderOverlay() {
  const el = document.createElement('div');
  el.className = 'st-loader-overlay';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');

  const spinner = document.createElement('span');
  spinner.className = 'st-loader-spinner';

  const label = document.createElement('span');
  label.textContent = 'Loading workspace';

  el.appendChild(spinner);
  el.appendChild(label);
  return el;
}

/** Builds the monochrome gray fallback progress bar for non-WebGL or reduced-motion modes. */
export function createPlainProgressBar(totalSteps) {
  const wrap = document.createElement('div');
  wrap.className = 'st-fallback-wrap';
  wrap.setAttribute('role', 'progressbar');
  wrap.setAttribute('aria-valuemin', '0');
  wrap.setAttribute('aria-valuemax', String(totalSteps));
  wrap.setAttribute('aria-valuenow', '0');

  const track = document.createElement('div');
  track.className = 'st-fallback-track';

  const fill = document.createElement('div');
  fill.className = 'st-fallback-fill';
  track.appendChild(fill);
  wrap.appendChild(track);

  return {
    element: wrap,
    setProgress(step) {
      const pct = Math.max(0, Math.min(100, (step / Math.max(1, totalSteps)) * 100));
      wrap.setAttribute('aria-valuenow', String(step));
      fill.style.width = `${pct}%`;
    },
  };
}
