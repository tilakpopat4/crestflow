import type { RefObject } from "react";
import type { LogoData } from "./glass-logo-sdf";
import { createRenderer } from "./glass-logo-shader";
import { clamp01, endOf, frameAt, OUTRO, type Settings } from "./glass-logo-timeline";

export interface GlassLiveConfig {
  settings: Settings;
  loop: boolean;
  speed: number;
  time?: number;
  tileRatio: number;
}

/**
 * Owns WebGL2 canvas lifecycle, animation loop, intersection pausing, and resize observation.
 */
export function startGlassEngine(wrap: HTMLDivElement, live: RefObject<GlassLiveConfig>) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
  wrap.appendChild(canvas);

  let renderer: ReturnType<typeof createRenderer> = null;
  try {
    renderer = createRenderer(canvas);
  } catch (err) {
    console.error(err);
  }
  if (!renderer) {
    canvas.remove();
    return null;
  }

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let logo: LogoData | null = null;
  let time = reduceMotion ? 1.4 : 0;
  let playing = !reduceMotion;
  let pauseLeft = 0;
  let outro = 0;
  let dirty = true;
  let visible = false;
  let lost = false;
  let raf = 0;
  let last = 0;

  function tick(now: number) {
    raf = 0;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const { settings: P, loop, speed, time: fixed, tileRatio } = live.current;
    const end = endOf(P);
    if (fixed !== undefined) {
      playing = false;
      time = fixed;
      outro = clamp01((fixed - end - Math.max(0.05, P.hold)) / OUTRO);
    } else if (playing && logo) {
      if (pauseLeft > 0) {
        pauseLeft -= dt;
        const was = outro;
        outro = clamp01(1 - pauseLeft / OUTRO);
        if (pauseLeft <= 0) {
          pauseLeft = 0;
          outro = 0;
          time = 0;
        }
        if (outro !== was || time === 0) dirty = true;
      } else {
        time += dt * speed;
        if (time >= end) {
          time = end;
          if (loop) pauseLeft = Math.max(0.05, P.hold) + OUTRO;
          else playing = false;
        }
        dirty = true;
      }
    }
    if (dirty && logo && renderer && !lost) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      const w = Math.max(1, Math.round(cw * dpr));
      const h = Math.max(1, Math.round(ch * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const tile = Math.min(P.tileSize, Math.min(cw, ch) * tileRatio);
      renderer.render(frameAt(Math.min(time, end), P, outro), w, h, tile * dpr);
      dirty = false;
    }
    if (visible && playing && logo && !lost) raf = requestAnimationFrame(tick);
  }

  function kick() {
    if (raf || !visible || lost) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }

  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) kick();
    else if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  });
  io.observe(wrap);
  const ro = new ResizeObserver(() => {
    dirty = true;
    kick();
  });
  ro.observe(wrap);

  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
  };
  const onRestored = () => {
    lost = false;
    try {
      renderer = createRenderer(canvas);
      if (renderer && logo) renderer.setLogo(logo);
    } catch (err) {
      console.error(err);
    }
    dirty = true;
    kick();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);

  return {
    setLogo(data: LogoData) {
      logo = data;
      renderer?.setLogo(data);
      if (!reduceMotion) {
        time = 0;
        playing = true;
        pauseLeft = 0;
        outro = 0;
      }
      dirty = true;
      kick();
    },
    replay() {
      if (reduceMotion) return;
      time = 0;
      playing = true;
      pauseLeft = 0;
      outro = 0;
      dirty = true;
      kick();
    },
    invalidate() {
      dirty = true;
      kick();
    },
    dispose() {
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      renderer?.dispose();
      canvas.remove();
    },
  };
}
