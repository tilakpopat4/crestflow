import { useEffect } from "react";

export interface ViewportScaleMetrics {
  scale: number;
  rootFontPx: number;
  isScaled: boolean;
}

const BASELINE_WIDTH = 1600;
const BASELINE_HEIGHT = 900;
const BASE_FONT_PX = 16;
const DESKTOP_MIN_WIDTH = 1024;
const MIN_SCALE = 0.80;
const MAX_SCALE = 1.00;

/**
 * Dynamically computes a proportional workspace zoom factor (~0.90 on 1440-1536 laptops)
 * so rem-based UI elements and 90rem containers preserve consistent whitespace across browsers.
 */
export function computeViewportScale(width: number, height: number): ViewportScaleMetrics {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < DESKTOP_MIN_WIDTH) {
    return { scale: 1, rootFontPx: BASE_FONT_PX, isScaled: false };
  }
  const widthRatio = width / BASELINE_WIDTH;
  const heightRatio = height / BASELINE_HEIGHT;
  const rawScale = Math.min(widthRatio, heightRatio);
  const scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, rawScale));
  const rootFontPx = Number((BASE_FONT_PX * scale).toFixed(2));
  return { scale: Number(scale.toFixed(4)), rootFontPx, isScaled: true };
}

/**
 * Applies computed viewport scale to document root font-size and --cf-ui-scale.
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
    return metrics;
  }
  root.style.fontSize = `${metrics.rootFontPx}px`;
  root.style.setProperty("--cf-ui-scale", String(metrics.scale));
  return metrics;
}

/**
 * Resets root font-size and --cf-ui-scale overrides cleanly.
 */
export function resetViewportScale(): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.style.fontSize = "";
  root.style.removeProperty("--cf-ui-scale");
}

/**
 * React hook keeping authenticated workspace zoom aligned with live viewport size.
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
