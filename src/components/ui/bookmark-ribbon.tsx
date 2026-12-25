import React, { useEffect, useId, useRef } from 'react';
import { useReducedMotion } from 'motion/react';

export interface BookmarkRibbonProps {
  /** Triggers the drop-out cascade from the top book edge after the page lands. */
  active?: boolean;
  /** Pauses the physics loop while the hero scene is offscreen, hidden, or covered by a modal. */
  swayActive?: boolean;
  className?: string;
}

interface Node {
  x: number;
  y: number;
  px: number;
  py: number;
}

const SEGMENTS = 8;
const NODE_COUNT = SEGMENTS + 1;
const RIBBON_W = 28;
const RIBBON_LEN = 96;
const SEG_LEN = RIBBON_LEN / SEGMENTS;
const ANCHOR_X = 64; // Centered inside 128px SVG stage so wide swings never clip
const ANCHOR_Y = 0;
const NOTCH_DEPTH = 14;
const VB_W = 128;
const VB_H = 136;

function buildRibbonGeometry(nodes: Node[], twistBias: number) {
  const left: Array<{ x: number; y: number }> = [];
  const right: Array<{ x: number; y: number }> = [];
  const stitchL: Array<{ x: number; y: number }> = [];
  const stitchR: Array<{ x: number; y: number }> = [];

  for (let i = 0; i < NODE_COUNT; i++) {
    const curr = nodes[i];
    const prev = nodes[Math.max(0, i - 1)];
    const next = nodes[Math.min(NODE_COUNT - 1, i + 1)];
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const nx = -ty;
    const ny = tx;

    // Gentle real-fabric foreshortening when the silk twists along its vertical axis.
    const t = i / SEGMENTS;
    const twist = twistBias * t * t * 0.45 + Math.sin(t * 2.2) * twistBias * 0.14;
    const halfW = (RIBBON_W * 0.5) * (0.88 + 0.12 * Math.cos(twist));
    const stitchHalfW = Math.max(2, halfW - 3.6);

    left.push({ x: curr.x - nx * halfW, y: curr.y - ny * halfW });
    right.push({ x: curr.x + nx * halfW, y: curr.y + ny * halfW });
    stitchL.push({ x: curr.x - nx * stitchHalfW, y: curr.y - ny * stitchHalfW });
    stitchR.push({ x: curr.x + nx * stitchHalfW, y: curr.y + ny * stitchHalfW });
  }

  // Compute swallowtail center notch tucked cleanly along the final segment tangent.
  const tip = nodes[NODE_COUNT - 1];
  const beforeTip = nodes[NODE_COUNT - 2];
  let endTx = tip.x - beforeTip.x;
  let endTy = tip.y - beforeTip.y;
  const endLen = Math.hypot(endTx, endTy) || 1;
  endTx /= endLen;
  endTy /= endLen;
  const notchX = tip.x - endTx * NOTCH_DEPTH;
  const notchY = tip.y - endTy * NOTCH_DEPTH;

  const fmt = (x: number, y: number) => `${x.toFixed(2)} ${y.toFixed(2)}`;
  const smoothForward = (pts: Array<{ x: number; y: number }>) => {
    const out: string[] = [];
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) * 0.5;
      const my = (pts[i].y + pts[i + 1].y) * 0.5;
      out.push(`Q${fmt(pts[i].x, pts[i].y)} ${fmt(mx, my)}`);
    }
    const last = pts[pts.length - 1];
    out.push(`L${fmt(last.x, last.y)}`);
    return out.join(' ');
  };

  // Build smooth curved ribbon perimeter (left edge -> swallowtail V -> right edge reversed).
  const bodyPath = [
    `M${fmt(left[0].x, left[0].y)}`,
    smoothForward(left),
    `L${fmt(notchX, notchY)}`,
    `L${fmt(right[right.length - 1].x, right[right.length - 1].y)}`,
    smoothForward(right.slice().reverse()),
    'Z',
  ].join(' ');

  // Cast shadow shifts subtly away from the page as the tail swings/lifts outward.
  const tailDx = tip.x - ANCHOR_X;
  const shadowLeft = left.map((p, idx) => {
    const k = idx / SEGMENTS;
    return {
      x: p.x + 2.8 + k * (5.2 + Math.abs(tailDx) * 0.14) - tailDx * k * 0.08,
      y: p.y + 1.4 + k * 5.4,
    };
  });
  const shadowRight = right
    .slice()
    .reverse()
    .map((p, rIdx) => {
      const k = (NODE_COUNT - 1 - rIdx) / SEGMENTS;
      return {
        x: p.x + 2.8 + k * (5.2 + Math.abs(tailDx) * 0.14) - tailDx * k * 0.08,
        y: p.y + 1.4 + k * 5.4,
      };
    });
  const shadowPath = [
    `M${fmt(shadowLeft[0].x, shadowLeft[0].y)}`,
    smoothForward(shadowLeft),
    `L${fmt(notchX + 5.6 + Math.abs(tailDx) * 0.12, notchY + 6.8)}`,
    `L${fmt(shadowRight[0].x, shadowRight[0].y)}`,
    smoothForward(shadowRight),
    'Z',
  ].join(' ');

  // Stitched selvedge rails stop just above the swallowtail cut like real hemmed book ribbon.
  const stitchCutoff = NODE_COUNT - 2;
  const leftStitch =
    `M${fmt(stitchL[0].x, stitchL[0].y)} ` +
    stitchL
      .slice(1, stitchCutoff + 1)
      .map((p) => `L${fmt(p.x, p.y)}`)
      .join(' ');
  const rightStitch =
    `M${fmt(stitchR[0].x, stitchR[0].y)} ` +
    stitchR
      .slice(1, stitchCutoff + 1)
      .map((p) => `L${fmt(p.x, p.y)}`)
      .join(' ');

  // Delicate light-catching micro-fiber edge highlight along the swallowtail cut.
  const tipEdge = `M${fmt(left[NODE_COUNT - 1].x, left[NODE_COUNT - 1].y)} L${fmt(notchX, notchY)} L${fmt(right[NODE_COUNT - 1].x, right[NODE_COUNT - 1].y)}`;

  // Center sheen ridge shifts dynamically with local tilt to mimic anisotropic satin reflection.
  const midIdx = 4;
  const sheenOffset = Math.max(-0.32, Math.min(0.32, (nodes[NODE_COUNT - 1].x - nodes[midIdx].x) * 0.018));

  return { bodyPath, shadowPath, leftStitch, rightStitch, tipEdge, sheenOffset };
}

function createNodes(restCurve = false): Node[] {
  const arr: Node[] = [];
  for (let i = 0; i < NODE_COUNT; i++) {
    const t = i / SEGMENTS;
    // Subtle natural static S-drape (reduced motion) or starting curled fold emerging from top rim.
    const x = restCurve ? ANCHOR_X + Math.sin(t * Math.PI * 1.15) * 4.5 * t : ANCHOR_X;
    const y = ANCHOR_Y + i * SEG_LEN;
    arr.push({ x, y, px: x, py: y });
  }
  return arr;
}

/**
 * Real-world inspired satin hardcover bookmark ribbon driven by an 8-segment Verlet cloth chain:
 * - Inextensible distance constraints + secondary wave follow-through down to the swallowtail tip
 * - Anisotropic satin sheen + subtle horizontal weave texture + stitched selvedge edges
 * - Dynamic offset contact shadow casting softly onto the portrait below
 * - Interactive wind-brush on hover and tactile grab/pull/release ripple (never hijacks react-pageflip)
 */
export const BookmarkRibbon: React.FC<BookmarkRibbonProps> = ({
  active = true,
  swayActive = true,
  className = 'absolute top-0 right-5 sm:right-6 z-20',
}) => {
  const reduced = Boolean(useReducedMotion());
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  const svgRef = useRef<SVGSVGElement>(null);
  const bodyRef = useRef<SVGPathElement>(null);
  const weaveRef = useRef<SVGPathElement>(null);
  const sheenOverlayRef = useRef<SVGPathElement>(null);
  const shadowRef = useRef<SVGPathElement>(null);
  const stitchLRef = useRef<SVGPathElement>(null);
  const stitchRRef = useRef<SVGPathElement>(null);
  const tipEdgeRef = useRef<SVGPathElement>(null);
  const foldShadowRef = useRef<SVGPathElement>(null);
  const gradRef = useRef<SVGLinearGradientElement>(null);
  const sheenGradRef = useRef<SVGLinearGradientElement>(null);
  const syncLoopRef = useRef<(() => void) | null>(null);

  const nodesRef = useRef<Node[]>(createNodes(reduced));
  const dropProgressRef = useRef(reduced || !active ? (reduced ? 1 : 0) : 0);
  const swayActiveRef = useRef(swayActive);
  swayActiveRef.current = swayActive;
  const pointerRef = useRef<{
    x: number;
    y: number;
    lastX: number;
    lastY: number;
    inside: boolean;
    dragging: boolean;
    dragOffsetX: number;
    dragOffsetY: number;
  }>({
    x: ANCHOR_X,
    y: 40,
    lastX: ANCHOR_X,
    lastY: 40,
    inside: false,
    dragging: false,
    dragOffsetX: 0,
    dragOffsetY: 0,
  });

  const paint = (nodes: Node[], twistBias: number, dropFactor: number) => {
    const geom = buildRibbonGeometry(nodes, twistBias);
    // Slide out cleanly from behind the top portrait edge on initial drop-in.
    const yLift = (1 - dropFactor) * -(RIBBON_LEN + 8);
    const transform = yLift !== 0 ? `translate(0 ${yLift.toFixed(2)})` : '';

    bodyRef.current?.setAttribute('d', geom.bodyPath);
    bodyRef.current?.setAttribute('transform', transform);
    weaveRef.current?.setAttribute('d', geom.bodyPath);
    weaveRef.current?.setAttribute('transform', transform);
    sheenOverlayRef.current?.setAttribute('d', geom.bodyPath);
    sheenOverlayRef.current?.setAttribute('transform', transform);
    shadowRef.current?.setAttribute('d', geom.shadowPath);
    shadowRef.current?.setAttribute('transform', transform);
    stitchLRef.current?.setAttribute('d', geom.leftStitch);
    stitchLRef.current?.setAttribute('transform', transform);
    stitchRRef.current?.setAttribute('d', geom.rightStitch);
    stitchRRef.current?.setAttribute('transform', transform);
    tipEdgeRef.current?.setAttribute('d', geom.tipEdge);
    tipEdgeRef.current?.setAttribute('transform', transform);
    foldShadowRef.current?.setAttribute('d', geom.bodyPath);
    foldShadowRef.current?.setAttribute('transform', transform);

    // Shift specular satin highlight smoothly across the fabric width as it curves.
    const shift = geom.sheenOffset;
    if (gradRef.current) {
      gradRef.current.setAttribute('x1', (0.0 + shift * 0.55).toFixed(3));
      gradRef.current.setAttribute('x2', (1.0 + shift * 0.55).toFixed(3));
    }
    if (sheenGradRef.current) {
      const sx = shift * 0.8;
      sheenGradRef.current.setAttribute('x1', (0.0 + sx).toFixed(3));
      sheenGradRef.current.setAttribute('x2', (1.0 + sx).toFixed(3));
    }
  };

  useEffect(() => {
    const nodes = createNodes(reduced);
    nodesRef.current = nodes;

    if (reduced) {
      dropProgressRef.current = 1;
      paint(nodes, 0.14, 1);
      return;
    }

    if (!active) {
      dropProgressRef.current = 0;
      paint(nodes, 0, 0);
      return;
    }

    // Initial silky entry impulse so the ribbon cascades organically out from the top rim.
    dropProgressRef.current = 0;
    for (let i = 1; i < NODE_COUNT; i++) {
      const k = i / SEGMENTS;
      nodes[i].px = nodes[i].x + k * 2.2;
    }

    let raf = 0;
    let alive = true;
    let lastT = performance.now();
    let simTime = 0;
    let lastTwist = 0;

    const step = (now: number) => {
      if (!alive || !swayActiveRef.current || document.hidden) {
        raf = 0;
        return;
      }

      const dt = Math.min(0.032, Math.max(0.004, (now - lastT) / 1000));
      lastT = now;
      simTime += dt;

      // Smooth ease-out drop from behind the book spine/top edge.
      if (dropProgressRef.current < 1) {
        dropProgressRef.current = Math.min(1, dropProgressRef.current + dt * 1.85);
      }
      const dropEased = 1 - (1 - dropProgressRef.current) ** 3;

      const ptr = pointerRef.current;
      const dtSq = dt * dt;
      // Dual-frequency gentle studio breeze so the silk never stops feeling subtly alive.
      const breezeBase =
        Math.sin(simTime * 1.45) * 44 +
        Math.sin(simTime * 2.65 + 1.1) * 22 +
        Math.cos(simTime * 0.72) * 16;

      // Subtle vertical lift ripple as air moves underneath.
      const pvx = ptr.x - ptr.lastX;
      const pvy = ptr.y - ptr.lastY;
      ptr.lastX = ptr.x;
      ptr.lastY = ptr.y;

      for (let i = 1; i < NODE_COUNT; i++) {
        const n = nodes[i];
        const t = i / SEGMENTS;
        const damping = 0.962;
        const vx = (n.x - n.px) * damping;
        const vy = (n.y - n.py) * damping;
        n.px = n.x;
        n.py = n.y;

        // Traveling wave force along the ribbon length (creates genuine secondary S-curve lag).
        const wave = breezeBase * (0.35 + 1.15 * t) * Math.cos(simTime * 1.1 - t * 1.8);
        let ax = wave;
        let ay = 980; // Crisp satin weight under gravity

        // Hover wind-brush: moving cursor near the silk sweeps it gracefully aside.
        if (ptr.inside && !ptr.dragging) {
          const dx = n.x - ptr.x;
          const dy = n.y - ptr.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < 42 * 42) {
            const influence = (1 - Math.sqrt(distSq) / 42) * t;
            ax += pvx * 240 * influence + (dx >= 0 ? 1 : -1) * 32 * influence;
            ay += pvy * 90 * influence;
          }
        }

        n.x += vx + ax * dtSq;
        n.y += vy + ay * dtSq;
      }

      // Pin top edge inside the page slit (2 pinned points mimic the flat crease emerging from paper).
      nodes[0].x = ANCHOR_X;
      nodes[0].y = ANCHOR_Y;
      nodes[0].px = ANCHOR_X;
      nodes[0].py = ANCHOR_Y;

      // Dragged tip follows cursor cleanly with slight elastic ceiling.
      if (ptr.dragging) {
        const tip = nodes[NODE_COUNT - 1];
        const targetX = Math.max(18, Math.min(VB_W - 18, ptr.x + ptr.dragOffsetX));
        const targetY = Math.max(24, Math.min(VB_H - 12, ptr.y + ptr.dragOffsetY));
        tip.x += (targetX - tip.x) * 0.45;
        tip.y += (targetY - tip.y) * 0.45;
      }

      // Solve inextensible distance constraints (5 iterations keep real silk crisp without rubber stretch).
      for (let iter = 0; iter < 5; iter++) {
        nodes[0].x = ANCHOR_X;
        nodes[0].y = ANCHOR_Y;
        for (let i = 0; i < SEGMENTS; i++) {
          const a = nodes[i];
          const b = nodes[i + 1];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.0001;
          const diff = (dist - SEG_LEN) / dist;
          if (i === 0) {
            b.x -= dx * diff;
            b.y -= dy * diff;
          } else if (ptr.dragging && i + 1 === NODE_COUNT - 1) {
            a.x += dx * diff;
            a.y += dy * diff;
          } else {
            a.x += dx * diff * 0.5;
            a.y += dy * diff * 0.5;
            b.x -= dx * diff * 0.5;
            b.y -= dy * diff * 0.5;
          }
        }
        // Keep gentle top vertical exit angle so the ribbon drapes naturally downward from the book rim.
        nodes[1].x += (ANCHOR_X - nodes[1].x) * 0.14;
      }

      const tip = nodes[NODE_COUNT - 1];
      const tipVelX = tip.x - tip.px;
      const targetTwist = Math.max(-0.9, Math.min(0.9, (tip.x - ANCHOR_X) * 0.025 + tipVelX * 0.14));
      lastTwist += (targetTwist - lastTwist) * 0.18;

      paint(nodes, lastTwist, dropEased);
      raf = requestAnimationFrame(step);
    };

    const startOrStop = () => {
      if (!alive) return;
      if (swayActiveRef.current && !document.hidden) {
        if (!raf) {
          lastT = performance.now();
          raf = requestAnimationFrame(step);
        }
      } else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    // Paint initial frame synchronously, then start physics loop if visible & active.
    paint(nodes, 0, 0);
    syncLoopRef.current = startOrStop;
    startOrStop();
    document.addEventListener('visibilitychange', startOrStop);

    return () => {
      alive = false;
      syncLoopRef.current = null;
      document.removeEventListener('visibilitychange', startOrStop);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [active, reduced]);

  // Wake or pause cleanly when parent scene switches (preserves current cloth drape).
  useEffect(() => {
    syncLoopRef.current?.();
  }, [swayActive, active, reduced]);

  const toSvgCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: ANCHOR_X, y: 40 };
    const r = svg.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / Math.max(1, r.width)) * VB_W,
      y: ((clientY - r.top) / Math.max(1, r.height)) * VB_H,
    };
  };

  const releaseDrag = () => {
    pointerRef.current.dragging = false;
  };

  useEffect(() => {
    window.addEventListener('blur', releaseDrag);
    return () => window.removeEventListener('blur', releaseDrag);
  }, []);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none w-[112px] h-[118px] sm:w-[128px] sm:h-[136px] ${className}`}
      style={{ transform: 'translateX(38%)' }}
    >
      <svg
        ref={svgRef}
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        fill="none"
        className="w-full h-full block overflow-visible"
        style={{ pointerEvents: 'none' }}
      >
        <defs>
          <clipPath id={`${uid}-stage-clip`}>
            <rect x="0" y="0" width={VB_W} height={VB_H + 40} />
          </clipPath>
          {/* Warm champagne-pearl satin weave gradient (matches studio monochrome palette) */}
          <linearGradient ref={gradRef} id={`${uid}-satin`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#BEBDB9" />
            <stop offset="18%" stopColor="#ECEBE8" />
            <stop offset="44%" stopColor="#FFFFFF" />
            <stop offset="68%" stopColor="#EAE9E5" />
            <stop offset="88%" stopColor="#D3D1CD" />
            <stop offset="100%" stopColor="#B3B1AD" />
          </linearGradient>
          {/* Broad, soft satin specular sheen (no sharp dark/white crease line) */}
          <linearGradient ref={sheenGradRef} id={`${uid}-sheen`} x1="0" y1="0" x2="1" y2="0.18">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="28%" stopColor="#FFFFFF" stopOpacity="0.09" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.32" />
            <stop offset="72%" stopColor="#FFFFFF" stopOpacity="0.09" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
          {/* Deep top crease shadow emerging from the hardcover rim */}
          <linearGradient id={`${uid}-fold`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0B0B0E" stopOpacity="0.46" />
            <stop offset="14%" stopColor="#0B0B0E" stopOpacity="0.12" />
            <stop offset="28%" stopColor="#0B0B0E" stopOpacity="0" />
          </linearGradient>
          {/* Subtle fine satin cross-weave texture */}
          <pattern id={`${uid}-weave`} width="4" height="4" patternUnits="userSpaceOnUse">
            <path d="M0 1.5 H4" stroke="#000000" strokeOpacity="0.038" strokeWidth="0.6" />
            <path d="M0 3.5 H4" stroke="#FFFFFF" strokeOpacity="0.14" strokeWidth="0.5" />
            <path d="M1.5 0 V4" stroke="#000000" strokeOpacity="0.018" strokeWidth="0.4" />
          </pattern>
          {/* Soft realistic page contact shadow */}
          <filter id={`${uid}-shadow-blur`} x="-35%" y="-15%" width="170%" height="150%">
            <feGaussianBlur stdDeviation="3.4" />
          </filter>
        </defs>

        <g clipPath={`url(#${uid}-stage-clip)`}>
          {/* Subtle top crease tuck directly beneath the emerging ribbon edge */}
          <rect
            x={ANCHOR_X - RIBBON_W * 0.5}
            y="0"
            width={RIBBON_W}
            height="1.6"
            rx="0.8"
            fill="rgba(11, 11, 14, 0.26)"
          />

          {/* Soft offset contact shadow cast onto the portrait surface below */}
          <path
            ref={shadowRef}
            fill="rgba(11, 11, 14, 0.34)"
            filter={`url(#${uid}-shadow-blur)`}
          />

          {/* Satin ribbon body */}
          <path
            ref={bodyRef}
            fill={`url(#${uid}-satin)`}
            onPointerEnter={(e) => {
              if (e.pointerType !== 'mouse') return;
              const p = toSvgCoords(e.clientX, e.clientY);
              pointerRef.current.inside = true;
              pointerRef.current.x = p.x;
              pointerRef.current.y = p.y;
              pointerRef.current.lastX = p.x;
              pointerRef.current.lastY = p.y;
            }}
            onPointerMove={(e) => {
              const p = toSvgCoords(e.clientX, e.clientY);
              pointerRef.current.x = p.x;
              pointerRef.current.y = p.y;
            }}
            onPointerLeave={(e) => {
              if (e.pointerType !== 'mouse' || pointerRef.current.dragging) return;
              pointerRef.current.inside = false;
            }}
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onPointerDown={(e) => {
              e.stopPropagation();
              const p = toSvgCoords(e.clientX, e.clientY);
              const tip = nodesRef.current[NODE_COUNT - 1];
              pointerRef.current.inside = true;
              pointerRef.current.dragging = true;
              pointerRef.current.x = p.x;
              pointerRef.current.y = p.y;
              pointerRef.current.lastX = p.x;
              pointerRef.current.lastY = p.y;
              pointerRef.current.dragOffsetX = tip.x - p.x;
              pointerRef.current.dragOffsetY = tip.y - p.y;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Ignore if capture is unavailable.
              }
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              pointerRef.current.dragging = false;
              try {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
              } catch {
                // Ignore release errors.
              }
            }}
            onPointerCancel={releaseDrag}
            onLostPointerCapture={releaseDrag}
            onClick={(e) => e.stopPropagation()}
            style={{ pointerEvents: 'auto', cursor: 'pointer', touchAction: 'none' }}
          />

          {/* Fine horizontal/vertical satin thread weave */}
          <path ref={weaveRef} fill={`url(#${uid}-weave)`} style={{ pointerEvents: 'none' }} />

          {/* Dynamic specular reflection sweeping across the curved ribbon */}
          <path ref={sheenOverlayRef} fill={`url(#${uid}-sheen)`} style={{ pointerEvents: 'none' }} />

          {/* Top crease fold shade */}
          <path ref={foldShadowRef} fill={`url(#${uid}-fold)`} style={{ pointerEvents: 'none' }} />

          {/* Graphite stitched selvedge edges */}
          <path
            ref={stitchLRef}
            stroke="rgba(23, 23, 23, 0.36)"
            strokeWidth="0.9"
            strokeDasharray="2.8 2.4"
            strokeLinecap="round"
            fill="none"
            style={{ pointerEvents: 'none' }}
          />
          <path
            ref={stitchRRef}
            stroke="rgba(23, 23, 23, 0.36)"
            strokeWidth="0.9"
            strokeDasharray="2.8 2.4"
            strokeLinecap="round"
            fill="none"
            style={{ pointerEvents: 'none' }}
          />

          {/* Crisp micro-fiber light highlight along the swallowtail cut */}
          <path
            ref={tipEdgeRef}
            stroke="rgba(255, 255, 255, 0.85)"
            strokeWidth="0.9"
            strokeLinejoin="miter"
            fill="none"
            style={{ pointerEvents: 'none' }}
          />
        </g>
      </svg>
    </div>
  );
};

export default BookmarkRibbon;
