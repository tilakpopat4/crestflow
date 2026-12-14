import { useEffect } from "react";

export interface ViewportScaleMetrics {
  scale: number;
  geoScale: number;
  rootFontPx: number;
  isScaled: boolean;
}

const BASELINE_WIDTH = 1707;
const BASELINE_HEIGHT = 934;
const BASELINE_SCALE = 1.2;
const BASE_FONT_PX = 16;
const DESKTOP_MIN_WIDTH = 1024;
const MIN_SCALE = 0.72;
const MAX_SCALE = 1.45;

/**
 * Computes proportional workspace zoom and geometry factor calibrated to 1707x934 @ 1.2x
 * so Chrome, Safari, Firefox, and Zen render identical bubble proportions and whitespace.
 */
export function computeViewportScale(width: number, height: number): ViewportScaleMetrics {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < DESKTOP_MIN_WIDTH) {
    return { scale: 1, geoScale: 1, rootFontPx: BASE_FONT_PX, isScaled: false };
  }
  const widthRatio = width / BASELINE_WIDTH;
  const heightRatio = height / BASELINE_HEIGHT;
  const rawScale = BASELINE_SCALE * Math.min(widthRatio, heightRatio);
  const scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, rawScale));
  const geoScale = scale / BASELINE_SCALE;
  const rootFontPx = Number((BASE_FONT_PX * scale).toFixed(2));
  return {
    scale: Number(scale.toFixed(4)),
    geoScale: Number(geoScale.toFixed(4)),
    rootFontPx,
    isScaled: true,
  };
}

/**
 * Applies computed viewport scale to document root font-size, --cf-ui-scale, and --cf-geo-scale.
 */
export function applyViewportScale(width: number, height: number): ViewportScaleMetrics {
  const metrics = computeViewportScale(width, height);
  if (typeof document === "undefined") return metrics;
  const root = document.documentElement;
  if (root.dataset.cfManualScale === "true") {
    return metrics;
  }
  if (!metrics.isScaled) {
    root.style.fontSize = "";
    root.style.removeProperty("--cf-ui-scale");
    root.style.removeProperty("--cf-geo-scale");
    return metrics;
  }
  root.style.fontSize = `${metrics.rootFontPx}px`;
  root.style.setProperty("--cf-ui-scale", String(metrics.scale));
  root.style.setProperty("--cf-geo-scale", String(metrics.geoScale));
  return metrics;
}

/**
 * Resets root font-size and scale variable overrides cleanly.
 */
export function resetViewportScale(): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.style.fontSize = "";
  root.style.removeProperty("--cf-ui-scale");
  root.style.removeProperty("--cf-geo-scale");
}

/**
 * React hook keeping authenticated workspace zoom aligned with live viewport size across browsers.
 */
export function useViewportScale(enabled = true): void {
  useEffect(() => {
    if (!enabled || typeof window === "undefined") {
      resetViewportScale();
      return;
    }

    let rafId = 0;
    const sync = () => {
      rafId = 0;
      applyViewportScale(window.innerWidth, window.innerHeight);
    };

    const scheduleSync = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(sync);
    };

    sync();
    window.addEventListener("resize", scheduleSync, { passive: true });
    window.visualViewport?.addEventListener("resize", scheduleSync);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", scheduleSync);
      window.visualViewport?.removeEventListener("resize", scheduleSync);
      resetViewportScale();
    };
  }, [enabled]);
}
