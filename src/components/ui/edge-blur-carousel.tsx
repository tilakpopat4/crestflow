import * as React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

export interface EdgeBlurCarouselImage {
  src: string;
  srcSet?: string;
  alt?: string;
}

export interface EdgeBlurScrollHandle {
  consumeWheel: (delta: number) => 'consumed' | 'next' | 'prev';
  canExit: (dir: 'next' | 'prev') => boolean;
  step: (dir: 1 | -1) => void;
}

export interface EdgeBlurCarouselProps {
  images: EdgeBlurCarouselImage[];
  visible?: number;
  mobileVisible?: number;
  gap?: number;
  ratio?: number;
  radius?: number;
  blur?: number;
  stretch?: number;
  smear?: number;
  rainbow?: number;
  wobble?: number;
  fade?: number;
  fadeY?: number;
  reflection?: boolean;
  autoplay?: boolean;
  interval?: number;
  duration?: number;
  direction?: 'left' | 'right';
  pauseOnHover?: boolean;
  draggable?: boolean;
  arrows?: boolean;
  dots?: boolean;
  wheelToHorizontal?: boolean;
  dark?: boolean;
  label?: string;
  /** When false, disables infinite wrap-around and clamps navigation cleanly to [0, images.length - 1]. */
  loop?: boolean;
  /** Pauses autoplay and the WebGL rAF loop while the parent full-viewport scene is offscreen. */
  activeScene?: boolean;
  /** Fired (with cooldown) when the user advances forward after every image has been viewed. */
  onAllSeen?: () => void;
  /** Fired (with cooldown) when the user scrolls up/back from the initial image state. */
  onReachedStart?: () => void;
  /** Optional lightweight notification when unique seen count increments. */
  onProgressChange?: (seen: number, total: number) => void;
  /** Optional imperative handle so the parent stage routes ALL wheel/key/swipe events through this gallery. */
  controlRef?: React.MutableRefObject<EdgeBlurScrollHandle | null>;
  className?: string;
  style?: React.CSSProperties;
}

function mod(n: number, m: number) {
  return ((n % m) + m) % m;
}

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

function makeBezier(x1: number, y1: number, x2: number, y2: number) {
  const bx = (t: number) => 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3;
  const by = (t: number) => 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    let t = x;
    for (let i = 0; i < 20; i++) {
      t = (lo + hi) / 2;
      if (bx(t) < x) lo = t;
      else hi = t;
    }
    return by(t);
  };
}
// Strong ease-out curve (animate skill): smooth immediate response with a long, unhurried settle.
const ease = makeBezier(0.22, 1, 0.36, 1);

function useInView(ref: React.RefObject<HTMLElement | null>) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      threshold: 0.05,
    });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return inView;
}

const VERT = 'attribute vec2 aPos; void main() { gl_Position = vec4(aPos, 0.0, 1.0); }';

const FRAG = `
precision highp float;
uniform vec2 uRes; uniform vec2 uCard; uniform vec2 uGrid;
uniform float uPos; uniform float uStep; uniform float uRadius; uniform float uCount;
uniform float uBlur; uniform float uStretch; uniform float uSmear; uniform float uRainbow;
uniform float uFade; uniform float uFadeY; uniform float uReflect; uniform float uRGap; uniform float uTime;
uniform float uWobble; uniform float uEdge; uniform float uYOff; uniform float uStart; uniform float uLoop;
uniform sampler2D uTex;
float box(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 card(vec2 q) {
  vec2 c = uRes * 0.5;
  float f = (q.x - c.x) / uStep + uPos;
  float s = floor(f + 0.5);
  if (uLoop < 0.5 && (s < -0.1 || s >= uCount - 0.1)) return vec4(0.0);
  vec2 l = vec2((f - s) * uStep, q.y - c.y - uYOff);
  vec2 hb = uCard * 0.5;
  float a = clamp(0.5 - box(l, hb, uRadius), 0.0, 1.0);
  if (uReflect > 0.0 && a < 0.01) {
    float top = hb.y + uRGap;
    if (l.y > top) {
      vec2 m = vec2(l.x, 2.0 * hb.y + uRGap - l.y);
      float t = (l.y - top) / (uCard.y * 0.38);
      a = clamp(0.5 - box(m, hb, uRadius), 0.0, 1.0) * clamp(1.0 - t, 0.0, 1.0) * 0.26;
      l = m;
    }
  }
  if (a <= 0.0) return vec4(0.0);
  float idx = mod(s, uCount);
  float col = mod(idx, uGrid.x);
  float row = floor(idx / uGrid.x + 0.001);
  vec2 uv = clamp(l / uCard + 0.5, 0.002, 0.998);
  vec3 rgb = texture2D(uTex, (vec2(col, row) + uv) / uGrid).rgb;
  return vec4(rgb * a, a);
}
vec2 warp(vec2 d, float k, float e) {
  float e2 = e * e;
  float ny = min(abs(d.y) / max(1.0, uCard.y * 0.5), 1.6);
  float sy = d.y / (1.0 + uStretch * e2 * k * (0.45 + 0.55 * ny));
  float sx = d.x * (1.0 - uSmear * e2 * k * 0.45);
  sx += uWobble * e * uCard.x * 0.05 * sin(d.y * 6.0 / uCard.y + uTime * 1.3);
  sy += uWobble * e * uCard.y * 0.03 * sin(d.x * 4.0 / uCard.x - uTime * 1.1);
  return uRes * 0.5 + vec2(sx, sy);
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 d = p - uRes * 0.5;
  float e = smoothstep(uStart, 1.1, abs(d.x) / uEdge);
  vec4 col;
  if (e < 0.003) {
    col = card(p);
  } else {
    vec3 acc = vec3(0.0); vec3 ws = vec3(0.0); float aSum = 0.0;
    float dir = d.x < 0.0 ? -1.0 : 1.0;
    for (int i = 0; i < 12; i++) {
      float t = float(i) / 11.0;
      float k = 1.0 + (t - 0.5) * uRainbow * 0.9;
      vec2 j = vec2((t - 0.5) * uBlur * e * 2.0 * dir, (fract(t * 7.13) - 0.5) * uBlur * e * 0.7);
      vec4 sm = card(warp(d + j, k, e));
      vec3 w = vec3(1.0 - smoothstep(0.0, 0.55, t), 1.0 - abs(t - 0.5) * 1.8, smoothstep(0.45, 1.0, t));
      w = mix(vec3(1.0), max(w, 0.0), clamp(uRainbow, 0.0, 1.0));
      acc += sm.rgb * w; ws += w; aSum += sm.a;
    }
    col = vec4(acc / max(ws, vec3(0.0001)), aSum / 12.0);
  }
  float fx = p.x / uRes.x;
  float fd = max(uFade, 0.0001);
  float fy = p.y / uRes.y;
  float fdy = max(uFadeY, 0.0001);
  col *= smoothstep(0.0, fdy, fy) * smoothstep(0.0, fdy, 1.0 - fy);
  col *= smoothstep(0.0, fd, fx) * smoothstep(0.0, fd, 1.0 - fx);
  gl_FragColor = col;
}
`;

const UNIFORMS = [
  'uRes', 'uCard', 'uGrid', 'uPos', 'uStep', 'uRadius', 'uCount', 'uBlur', 'uStretch',
  'uSmear', 'uRainbow', 'uFade', 'uFadeY', 'uReflect', 'uRGap', 'uTime', 'uWobble', 'uEdge',
  'uYOff', 'uStart', 'uLoop', 'uTex',
] as const;

interface GLState {
  gl: WebGLRenderingContext;
  prog: WebGLProgram;
  vs: WebGLShader;
  fs: WebGLShader;
  buf: WebGLBuffer;
  tex: WebGLTexture;
  u: Record<string, WebGLUniformLocation | null>;
  maxTex: number;
}

interface GLParts {
  prog?: WebGLProgram | null;
  vs?: WebGLShader | null;
  fs?: WebGLShader | null;
  buf?: WebGLBuffer | null;
  tex?: WebGLTexture | null;
}

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function freeGL(gl: WebGLRenderingContext, parts: GLParts) {
  if (gl.isContextLost()) return;
  gl.useProgram(null);
  if (parts.prog) {
    if (parts.vs) gl.detachShader(parts.prog, parts.vs);
    if (parts.fs) gl.detachShader(parts.prog, parts.fs);
    gl.deleteProgram(parts.prog);
  }
  if (parts.vs) gl.deleteShader(parts.vs);
  if (parts.fs) gl.deleteShader(parts.fs);
  if (parts.buf) gl.deleteBuffer(parts.buf);
  if (parts.tex) gl.deleteTexture(parts.tex);
}

function initGL(canvas: HTMLCanvasElement): GLState | null {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, alpha: true });
  if (!gl) return null;
  const vs = compile(gl, gl.VERTEX_SHADER, VERT);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
  const prog = vs && fs ? gl.createProgram() : null;
  if (!vs || !fs || !prog) {
    freeGL(gl, { vs, fs, prog });
    return null;
  }
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    freeGL(gl, { vs, fs, prog });
    return null;
  }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  const tex = gl.createTexture();
  if (!buf || !tex) {
    freeGL(gl, { vs, fs, prog, buf, tex });
    return null;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const u: Record<string, WebGLUniformLocation | null> = {};
  UNIFORMS.forEach((n) => (u[n] = gl.getUniformLocation(prog, n)));
  const maxTex = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048);
  return { gl, prog, vs, fs, buf, tex, u, maxTex };
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function buildAtlas(srcs: string[], ratio: number, maxTex: number) {
  const n = srcs.length;
  const cols = Math.ceil(Math.sqrt(n));
  const rows = Math.ceil(n / cols);
  let cw = Math.min(900, Math.floor(maxTex / cols));
  let ch = Math.round(cw / ratio);
  if (ch * rows > maxTex) {
    ch = Math.floor(maxTex / rows);
    cw = Math.round(ch * ratio);
  }
  const canvas = document.createElement('canvas');
  canvas.width = cols * cw;
  canvas.height = rows * ch;
  const ctx = canvas.getContext('2d');
  const imgs = await Promise.all(srcs.map(loadImage));
  if (!ctx) return null;
  // Fall back to standard <img> CSS carousel when any image lacks CORS headers (e.g. Google Drive posters).
  if (imgs.some((img) => !img || !img.naturalWidth)) return null;
  imgs.forEach((img, i) => {
    const x = (i % cols) * cw;
    const y = Math.floor(i / cols) * ch;
    if (!img || !img.naturalWidth) {
      ctx.fillStyle = '#2A2A33';
      ctx.fillRect(x, y, cw, ch);
      return;
    }
    const s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
    const w = img.naturalWidth * s;
    const h = img.naturalHeight * s;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, cw, ch);
    ctx.clip();
    ctx.drawImage(img, x + (cw - w) / 2, y + (ch - h) / 2, w, h);
    ctx.restore();
  });
  return { canvas, cols, rows };
}

function Chevron({ dir }: { dir: -1 | 1 }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d={dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Endless WebGL liquid-edge blur carousel for image galleries (with automatic CSS fallback).
 */
export function EdgeBlurCarousel({
  images,
  visible = 3,
  mobileVisible = 1.4,
  gap = 40,
  ratio = 0.82,
  radius = 20,
  blur = 18,
  stretch = 60,
  smear = 60,
  rainbow = 50,
  wobble = 22,
  fade = 6,
  fadeY = 12,
  reflection = false,
  autoplay = true,
  interval = 2.4,
  duration = 1.1,
  direction = 'left',
  pauseOnHover = true,
  draggable = true,
  arrows = true,
  dots = true,
  wheelToHorizontal = false,
  dark = false,
  label = 'Image showcase carousel',
  loop = true,
  activeScene = true,
  onAllSeen,
  onReachedStart,
  onProgressChange,
  controlRef,
  className = '',
  style,
}: EdgeBlurCarouselProps) {
  const hasControlRef = Boolean(controlRef);
  const reduceMotion = useReducedMotion();
  const list = (images || []).filter((img) => img && img.src);
  const count = Math.max(1, list.length);
  const srcKey = list.map((i) => i.src).join('|');
  const safeRatio = clamp(ratio || 0.82, 0.2, 5);

  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inView = useInView(rootRef);

  const [size, setSize] = useState({ w: 1100, h: 460 });
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const read = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setSize({ w: r.width, h: r.height });
    };
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const small = size.w < 810;
  const shown = Math.max(1, small ? mobileVisible : visible);
  const g = small ? Math.round(gap * 0.5) : gap;
  let cardW = size.w / shown - g;
  let cardH = cardW / safeRatio;
  const maxH = size.h * (reflection ? 0.66 : 0.78);
  if (cardH > maxH) {
    cardH = maxH;
    cardW = cardH * safeRatio;
  }
  cardW = Math.max(40, cardW);
  cardH = Math.max(40, cardH);
  const step = cardW + g;
  const half = size.w / 2;

  const [glOk, setGlOk] = useState<boolean | null>(null);
  const glOkRef = useRef<boolean | null>(null);
  glOkRef.current = glOk;
  const glRef = useRef<GLState | null>(null);
  const atlasRef = useRef<{ cols: number; rows: number } | null>(null);
  const dirty = useRef(true);
  const kickRef = useRef<(() => void) | null>(null);

  const posRef = useRef(0);
  const target = useRef(0);
  const tweenRef = useRef(0);
  const [active, setActive] = useState(0);
  const activeRef = useRef(0);
  const [fallbackPos, setFallbackPos] = useState(0);
  const [tick, setTick] = useState(0);

  const seenRef = useRef<Set<number>>(new Set([0]));
  const lastBoundaryAtRef = useRef(0);
  const startWheelAccumRef = useRef(0);
  const endWheelAccumRef = useRef(0);
  const onAllSeenRef = useRef(onAllSeen);
  const onReachedStartRef = useRef(onReachedStart);
  const onProgressChangeRef = useRef(onProgressChange);
  onAllSeenRef.current = onAllSeen;
  onReachedStartRef.current = onReachedStart;
  onProgressChangeRef.current = onProgressChange;

  const recordSeen = useCallback(
    (idx: number) => {
      const prev = seenRef.current.size;
      seenRef.current.add(idx);
      if (seenRef.current.size !== prev) {
        onProgressChangeRef.current?.(seenRef.current.size, count);
      }
    },
    [count],
  );

  const tryEmitBoundary = useCallback((kind: 'end' | 'start') => {
    const cb = kind === 'end' ? onAllSeenRef.current : onReachedStartRef.current;
    if (!cb) return false;
    const now = performance.now();
    if (now - lastBoundaryAtRef.current < 520) return false;
    lastBoundaryAtRef.current = now;
    endWheelAccumRef.current = 0;
    startWheelAccumRef.current = 0;
    cb();
    return true;
  }, []);

  useEffect(() => {
    seenRef.current = new Set([0]);
    onProgressChangeRef.current?.(list.length > 0 ? 1 : 0, list.length);
  }, [srcKey, list.length]);

  useEffect(() => {
    recordSeen(active);
  }, [active, recordSeen]);

  const setPos = useCallback(
    (v: number) => {
      posRef.current = v;
      dirty.current = true;
      if (kickRef.current) kickRef.current();
      const a = mod(Math.round(v), count);
      if (a !== activeRef.current) {
        activeRef.current = a;
        setActive(a);
      }
      if (glOkRef.current === false) setFallbackPos(v);
    },
    [count],
  );

  const stopTween = () => {
    if (tweenRef.current) cancelAnimationFrame(tweenRef.current);
    tweenRef.current = 0;
  };

  const goTo = (to: number, fast?: boolean) => {
    const safeTo = loop ? to : clamp(to, 0, Math.max(0, count - 1));
    target.current = safeTo;
    setTick((n) => n + 1);
    stopTween();
    if (reduceMotion) {
      setPos(safeTo);
      return;
    }
    const from = posRef.current;
    const ms = (fast ? Math.min(duration, 0.95) : duration) * 1000;
    const t0 = performance.now();
    const frame = (now: number) => {
      const t = ms > 0 ? clamp((now - t0) / ms, 0, 1) : 1;
      setPos(from + (safeTo - from) * ease(t));
      tweenRef.current = t < 1 ? requestAnimationFrame(frame) : 0;
    };
    tweenRef.current = requestAnimationFrame(frame);
  };
  const go = (delta: number, fromUser = false) => {
    const cur = Math.round(target.current);
    if (fromUser && delta > 0) {
      const readyForEnd = loop ? seenRef.current.size >= count : cur >= count - 1;
      if (readyForEnd && onAllSeenRef.current) {
        tryEmitBoundary('end');
        return;
      }
    }
    if (fromUser && delta < 0) {
      const readyForStart = loop ? activeRef.current === 0 && seenRef.current.size <= 1 : cur <= 0;
      if (readyForStart && onReachedStartRef.current) {
        tryEmitBoundary('start');
        return;
      }
    }
    goTo(cur + delta);
  };

  useEffect(() => stopTween, []);

  const [hovered, setHovered] = useState(false);
  const [dragging, setDragging] = useState(false);
  const playing =
    autoplay && list.length > 1 && !reduceMotion && inView && activeScene && !dragging && !(pauseOnHover && hovered);
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(
      () => go(direction === 'right' ? -1 : 1),
      Math.max(0.3, interval) * 1000 + duration * 1000,
    );
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, tick, interval, duration, direction]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const state = initGL(canvas);
    glRef.current = state;
    setGlOk(!!state);
    if (!state) return;
    const onLost = (e: Event) => {
      e.preventDefault();
      glRef.current = null;
      setGlOk(false);
    };
    canvas.addEventListener('webglcontextlost', onLost);
    return () => {
      canvas.removeEventListener('webglcontextlost', onLost);
      freeGL(state.gl, state);
      glRef.current = null;
    };
  }, []);

  useEffect(() => {
    const state = glRef.current;
    if (!glOk || !state || !list.length) return;
    let cancelled = false;
    buildAtlas(
      list.map((i) => i.src),
      safeRatio,
      state.maxTex,
    ).then((atlas) => {
      if (cancelled || !glRef.current) return;
      if (!atlas) {
        setFallbackPos(posRef.current);
        setGlOk(false);
        return;
      }
      const gl = state.gl;
      gl.bindTexture(gl.TEXTURE_2D, state.tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas.canvas);
      } catch {
        setFallbackPos(posRef.current);
        setGlOk(false);
        return;
      }
      atlasRef.current = { cols: atlas.cols, rows: atlas.rows };
      dirty.current = true;
      if (kickRef.current) kickRef.current();
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [glOk, srcKey, safeRatio]);

  const dpr =
    typeof window !== 'undefined'
      ? Math.min(window.devicePixelRatio || 1, size.w < 640 ? 1.25 : 1.5)
      : 1;
  const params = {
    w: size.w,
    h: size.h,
    cardW,
    cardH,
    step,
    radius,
    count,
    edge: half,
    start: Math.min(0.85, (cardW * 0.5) / Math.max(1, half) + 0.02),
    blur,
    stretch,
    smear,
    rainbow,
    wobble: reduceMotion ? 0 : wobble,
    fade,
    fadeY,
    reflection,
    loop,
  };
  const paramsRef = useRef(params);
  paramsRef.current = params;
  useEffect(() => {
    dirty.current = true;
    if (kickRef.current) kickRef.current();
  });

  useEffect(() => {
    if (!glOk) return;
    let raf = 0;
    let alive = true;
    const draw = (time: number) => {
      const state = glRef.current;
      const atlas = atlasRef.current;
      const canvas = canvasRef.current;
      const pr = paramsRef.current;
      if (!state || !atlas || !canvas) return false;
      const W = Math.max(1, Math.round(pr.w * dpr));
      const H = Math.max(1, Math.round(pr.h * dpr));
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
      }
      const { gl, u } = state;
      gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.uRes, W, H);
      gl.uniform2f(u.uCard, pr.cardW * dpr, pr.cardH * dpr);
      gl.uniform2f(u.uGrid, atlas.cols, atlas.rows);
      gl.uniform1f(u.uPos, posRef.current);
      gl.uniform1f(u.uStep, pr.step * dpr);
      gl.uniform1f(u.uRadius, Math.min(pr.radius, pr.cardW / 2, pr.cardH / 2) * dpr);
      gl.uniform1f(u.uCount, pr.count);
      gl.uniform1f(u.uBlur, pr.blur * dpr);
      gl.uniform1f(u.uStretch, pr.stretch / 100);
      gl.uniform1f(u.uSmear, pr.smear / 100);
      gl.uniform1f(u.uRainbow, pr.rainbow / 100);
      gl.uniform1f(u.uFade, pr.fade / 100);
      gl.uniform1f(u.uFadeY, pr.fadeY / 100);
      gl.uniform1f(u.uReflect, pr.reflection ? 1 : 0);
      gl.uniform1f(u.uRGap, 10 * dpr);
      gl.uniform1f(u.uTime, time / 1000);
      gl.uniform1f(u.uWobble, pr.wobble / 100);
      gl.uniform1f(u.uEdge, pr.edge * dpr);
      gl.uniform1f(u.uStart, pr.start);
      gl.uniform1f(u.uYOff, (pr.reflection ? -pr.cardH * 0.08 : 0) * dpr);
      gl.uniform1f(u.uLoop, pr.loop ? 1 : 0);
      gl.uniform1i(u.uTex, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return true;
    };
    const loop = (time: number) => {
      if (!alive || document.hidden) return;
      if (dirty.current || paramsRef.current.wobble > 0) {
        if (draw(time)) dirty.current = false;
      }
      raf = requestAnimationFrame(loop);
    };
    const kick = () => {
      if (inView && activeScene && !document.hidden) return;
      cancelAnimationFrame(raf);
      const once = () => {
        if (!alive || document.hidden) return;
        if (draw(performance.now())) dirty.current = false;
        else raf = requestAnimationFrame(once);
      };
      raf = requestAnimationFrame(once);
    };
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden && inView && activeScene) {
        dirty.current = true;
        raf = requestAnimationFrame(loop);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    kickRef.current = kick;
    if (inView && activeScene && !document.hidden) raf = requestAnimationFrame(loop);
    else kick();
    return () => {
      alive = false;
      kickRef.current = null;
      document.removeEventListener('visibilitychange', onVisibility);
      cancelAnimationFrame(raf);
    };
  }, [glOk, inView, activeScene, dpr]);

  const drag = useRef({ x: 0, start: 0, lastX: 0, lastT: 0, v: 0, on: false });
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggable || e.button !== 0 || list.length < 2) return;
    if ((e.target as HTMLElement).closest('button')) return;
    stopTween();
    drag.current = {
      x: e.clientX,
      start: posRef.current,
      lastX: e.clientX,
      lastT: performance.now(),
      v: 0,
      on: true,
    };
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d.on) return;
    const now = performance.now();
    d.v = (e.clientX - d.lastX) / Math.max(1, now - d.lastT);
    d.lastX = e.clientX;
    d.lastT = now;
    const rawPos = d.start - (e.clientX - d.x) / step;
    setPos(loop ? rawPos : clamp(rawPos, 0, Math.max(0, count - 1)));
  };
  const resetDrag = useCallback(() => {
    drag.current.on = false;
    setDragging(false);
  }, []);

  useEffect(() => {
    if (!activeScene) resetDrag();
  }, [activeScene, resetDrag]);

  useEffect(() => {
    window.addEventListener('blur', resetDrag);
    return () => window.removeEventListener('blur', resetDrag);
  }, [resetDrag]);

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d.on) return;
    d.on = false;
    setDragging(false);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors.
    }
    const fling = clamp((-d.v * 260) / step, -2, 2);
    const readyEnd = loop ? seenRef.current.size >= count : posRef.current >= count - 1 - 0.25;
    if (fling > 0.4 && readyEnd && onAllSeenRef.current) {
      tryEmitBoundary('end');
      return;
    }
    goTo(Math.round(posRef.current + fling), true);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      go(1, true);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      go(-1, true);
    }
  };

  const goRef = useRef<(delta: number, fromUser?: boolean) => void>(() => {});
  goRef.current = go;
  const wheelStateRef = useRef({ lockedUntil: 0, lastDir: 0, accum: 0, resetTimer: 0 });

  // Unified wheel / stage-gating controller: keeps slow ease-out glide through every poster
  // and blocks advancing to the footer (or returning to videos) until boundary is genuinely reached.
  useEffect(() => {
    const el = rootRef.current;
    if (!el || list.length < 1) return;
    const ws = wheelStateRef.current;

    const resetSoon = () => {
      if (ws.resetTimer) window.clearTimeout(ws.resetTimer);
      ws.resetTimer = window.setTimeout(() => {
        endWheelAccumRef.current = 0;
        startWheelAccumRef.current = 0;
        ws.accum = 0;
        ws.resetTimer = 0;
      }, 260);
    };

    const isAtEnd = () => {
      if (count <= 1) return true;
      return loop
        ? seenRef.current.size >= count
        : Math.round(target.current) >= count - 1 && posRef.current >= count - 1 - 0.28;
    };

    const isAtStart = () => {
      if (count <= 1) return true;
      return loop
        ? activeRef.current === 0 && seenRef.current.size <= 1
        : Math.round(target.current) <= 0 && posRef.current <= 0.28;
    };

    const consumeWheel = (rawDelta: number): 'consumed' | 'next' | 'prev' => {
      if (Math.abs(rawDelta) < 2) return 'consumed';
      const delta = Math.max(-180, Math.min(180, rawDelta));

      if (delta > 0 && isAtEnd()) {
        endWheelAccumRef.current += delta;
        resetSoon();
        if (endWheelAccumRef.current >= (loop ? 70 : 80)) {
          endWheelAccumRef.current = 0;
          return 'next';
        }
        return 'consumed';
      }

      if (delta < 0 && isAtStart()) {
        startWheelAccumRef.current += delta;
        resetSoon();
        if (startWheelAccumRef.current <= (loop ? -90 : -80)) {
          startWheelAccumRef.current = 0;
          return 'prev';
        }
        return 'consumed';
      }

      if (list.length < 2) return 'consumed';
      endWheelAccumRef.current = 0;
      startWheelAccumRef.current = 0;
      const dir = delta > 0 ? 1 : -1;
      const now = performance.now();
      // Same-direction debounce preserves the calm 1.75s ease-out cadence; opposite direction interrupts immediately.
      if (dir === ws.lastDir && now < ws.lockedUntil) return 'consumed';
      if (dir !== ws.lastDir) ws.accum = 0;
      ws.accum += delta;
      resetSoon();
      if (Math.abs(ws.accum) < (loop ? 32 : 44)) return 'consumed';
      ws.accum = 0;
      ws.lastDir = dir;
      ws.lockedUntil = now + (loop ? 380 : 720);
      goRef.current(dir, true);
      return 'consumed';
    };

    if (controlRef) {
      controlRef.current = {
        consumeWheel,
        canExit: (dir) => (dir === 'next' ? isAtEnd() : isAtStart()),
        step: (dir) => goRef.current(dir, true),
      };
    }

    const handleWheel = (e: WheelEvent) => {
      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);
      const delta = absX > absY ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 2) return;
      e.preventDefault();
      e.stopPropagation();
      const res = consumeWheel(delta);
      if (res === 'next' && onAllSeenRef.current) tryEmitBoundary('end');
      else if (res === 'prev' && onReachedStartRef.current) tryEmitBoundary('start');
    };

    if (wheelToHorizontal && !hasControlRef) {
      el.addEventListener('wheel', handleWheel, { passive: false });
    }
    return () => {
      if (controlRef) controlRef.current = null;
      if (wheelToHorizontal && !hasControlRef) el.removeEventListener('wheel', handleWheel);
      if (ws.resetTimer) {
        window.clearTimeout(ws.resetTimer);
        ws.resetTimer = 0;
      }
    };
  }, [wheelToHorizontal, list.length, count, loop, tryEmitBoundary, controlRef, hasControlRef]);

  const fadeMaskY = `linear-gradient(180deg, transparent 0%, #000 ${fadeY}%, #000 ${100 - fadeY}%, transparent 100%)`;
  const fadeMask =
    fade > 0
      ? `linear-gradient(90deg, transparent 0%, #000 ${fade}%, #000 ${100 - fade}%, transparent 100%)`
      : undefined;

  let fallback: React.ReactNode = null;
  if (glOk === false && list.length) {
    const cur = fallbackPos;
    const range = Math.ceil(shown / 2) + 2;
    const items: React.ReactNode[] = [];
    for (let s = Math.floor(cur) - range; s <= Math.ceil(cur) + range; s++) {
      if (!loop && (s < 0 || s >= count)) continue;
      const item = list[mod(s, count)];
      const x = (s - cur) * step;
      const a = Math.min(Math.abs(x) / Math.max(1, half, step * 1.5), 1.25);
      const b = blur * Math.pow(a, 1.6);
      const onScreen = Math.abs(x) - cardW / 2 < half;
      items.push(
        <img
          key={s}
          src={item.src}
          srcSet={item.srcSet}
          alt={onScreen ? item.alt || '' : ''}
          aria-hidden={onScreen ? undefined : true}
          referrerPolicy="no-referrer"
          draggable={false}
          className="absolute left-1/2 top-1/2 object-cover"
          style={{
            width: cardW,
            height: cardH,
            marginLeft: -cardW / 2,
            marginTop: -cardH / 2,
            borderRadius: radius,
            transform: `translateX(${x}px) scaleY(${1 + (stretch / 100) * a * a * 0.5})`,
            filter: b > 0.2 ? `blur(${b.toFixed(1)}px)` : undefined,
          }}
        />,
      );
    }
    fallback = (
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          WebkitMaskImage: fadeY > 0 ? [fadeMask || 'linear-gradient(#000,#000)', fadeMaskY].join(',') : fadeMask,
          maskImage: fadeY > 0 ? [fadeMask || 'linear-gradient(#000,#000)', fadeMaskY].join(',') : fadeMask,
          ...(fadeY > 0
            ? {
                WebkitMaskComposite: 'source-in',
                maskComposite: 'intersect',
              }
            : null),
        }}
      >
        {items}
      </div>
    );
  }

  const activeItem = list[active] || list[0];
  const arrowStyle: React.CSSProperties = {
    backgroundColor: dark ? 'rgba(27,27,34,0.82)' : 'rgba(255,255,255,0.86)',
    color: dark ? '#F7F7F8' : '#111111',
    border: dark ? '1px solid #2A2A33' : '1px solid #E4E4E7',
    backdropFilter: 'blur(8px)',
  };

  return (
    <div
      ref={rootRef}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onLostPointerCapture={resetDrag}
      className={`relative h-[380px] sm:h-[490px] lg:h-[560px] w-full max-w-full select-none overflow-hidden rounded-none outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-current ${className}`}
      style={{
        backgroundColor: 'transparent',
        touchAction: draggable ? 'pan-y' : 'auto',
        overscrollBehaviorX: 'contain',
        cursor: draggable && list.length > 1 ? (dragging ? 'grabbing' : 'grab') : 'default',
        ...style,
      }}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
        style={{ display: glOk === false ? 'none' : 'block' }}
      />
      {fallback}

      {arrows && (
        <>
          <button
            type="button"
            aria-label="Previous image"
            onClick={() => go(-1, true)}
            className="absolute top-1/2 z-[2] flex size-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full touch-manipulation before:content-[''] before:absolute before:-inset-1 transition-transform [@media(hover:hover)_and_(pointer:fine)]:hover:scale-105 active:scale-95"
            style={{ ...arrowStyle, left: small ? 12 : 20 }}
          >
            <Chevron dir={-1} />
          </button>
          <button
            type="button"
            aria-label="Next image"
            onClick={() => go(1, true)}
            className="absolute top-1/2 z-[2] flex size-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full touch-manipulation before:content-[''] before:absolute before:-inset-1 transition-transform [@media(hover:hover)_and_(pointer:fine)]:hover:scale-105 active:scale-95"
            style={{ ...arrowStyle, right: small ? 12 : 20 }}
          >
            <Chevron dir={1} />
          </button>
        </>
      )}

      {dots && list.length > 1 && (
        <div
          className="absolute inset-x-0 z-[2] flex justify-center gap-1.5"
          style={{ bottom: small ? 14 : 20 }}
        >
          {list.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Go to image ${i + 1}`}
              aria-current={i === active ? 'true' : undefined}
              onClick={() => {
                if (!loop) {
                  goTo(i);
                  return;
                }
                let diff = i - active;
                if (diff > count / 2) diff -= count;
                if (diff < -count / 2) diff += count;
                goTo(Math.round(target.current) + diff);
              }}
              style={{
                width: i === active ? '22px' : '8px',
                backgroundColor: dark ? '#F7F7F8' : '#111111',
                opacity: i === active ? 0.95 : 0.3,
              }}
              className="relative h-2 cursor-pointer rounded-full border-0 touch-manipulation before:content-[''] before:absolute before:-inset-y-[14px] before:-inset-x-[6px] transition-[width,background-color,opacity] duration-200"
            />
          ))}
        </div>
      )}

      <div aria-live="polite" className="sr-only">
        {list.length
          ? `Image ${active + 1} of ${count}${activeItem?.alt ? ': ' + activeItem.alt : ''}`
          : ''}
      </div>
    </div>
  );
}

export default EdgeBlurCarousel;
