import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { startGlassEngine, type GlassLiveConfig } from "./glass-logo-engine";
import { loadLogo, logoUrl } from "./glass-logo-sdf";
import { LOOKS, type GlassTuning, type Look, type Settings } from "./glass-logo-timeline";

const CRESTFLOW_MARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="50 150 600 400"><path fill="currentColor" d="M 630.2 171.5 L 297.0 171.5 L 280.0 173.0 L 267.2 176.0 L 258.5 179.0 L 249.5 183.2 L 241.5 188.0 L 234.5 193.0 L 225.2 201.0 L 84.2 344.0 L 79.0 351.8 L 75.0 360.0 L 72.0 370.2 L 71.0 376.8 L 71.0 389.2 L 72.0 396.0 L 76.0 409.0 L 80.0 417.0 L 86.2 425.8 L 176.0 515.5 L 181.5 519.8 L 189.2 523.8 L 200.5 527.5 L 212.2 529.5 L 237.5 529.8 L 256.0 527.2 L 272.5 527.0 L 285.0 525.5 L 300.8 521.8 L 314.0 516.8 L 326.0 510.5 L 336.5 503.8 L 346.5 495.8 L 357.8 484.8 L 407.5 413.2 L 404.0 412.0 L 367.5 404.5 L 358.5 405.0 L 346.8 408.0 L 332.8 415.0 L 321.8 424.0 L 289.0 462.5 L 282.2 469.0 L 276.8 472.0 L 270.0 474.0 L 261.5 474.2 L 253.8 473.0 L 247.2 470.8 L 240.2 467.0 L 233.2 461.8 L 194.8 424.8 L 191.0 419.0 L 188.0 411.2 L 186.8 405.2 L 185.8 395.2 L 186.0 389.2 L 188.0 376.5 L 190.8 368.5 L 195.0 360.8 L 278.5 277.2 L 290.8 267.8 L 301.0 262.0 L 315.8 256.8 L 334.0 254.0 L 552.2 253.5 L 560.2 253.5 L 568.0 250.8 L 575.5 247.5 L 583.2 242.8 L 590.2 237.0 L 596.8 230.0 L 602.5 222.0 L 629.5 174.0 Z"/><path fill="currentColor" d="M 267.2 428.8 L 281.0 413.5 L 302.5 393.0 L 310.5 386.8 L 321.5 379.8 L 326.8 377.0 L 336.5 373.8 L 351.5 372.5 L 375.5 372.5 L 537.8 372.5 L 549.8 372.5 L 562.2 365.8 L 574.8 357.8 L 581.2 352.5 L 590.8 343.2 L 599.0 334.2 L 610.8 319.0 L 620.8 304.0 L 630.0 286.5 L 379.8 286.5 L 368.5 286.5 L 355.2 291.0 L 342.2 298.0 L 330.8 307.0 L 321.8 316.8 L 313.2 328.8 L 305.2 342.5 L 293.0 367.5 Z"/></svg>`;

export interface GlassIconRevealProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children"> {
  logo: string;
  look?: Look;
  background?: string;
  logoColor?: string;
  plateColor?: string;
  iconPlate?: boolean;
  keepPlate?: boolean;
  originalColors?: boolean;
  tileSize?: number;
  logoScale?: number;
  finalScale?: number;
  logoOffset?: [number, number];
  loop?: boolean;
  hold?: number;
  speed?: number;
  time?: number;
  tuning?: Partial<GlassTuning>;
  label?: string;
  tileRatio?: number;
}

/**
 * WebGL2 droplet-to-squircle chromatic refraction logo reveal component.
 */
export function GlassIconReveal({
  logo,
  look = "light",
  background,
  logoColor,
  plateColor,
  iconPlate,
  keepPlate,
  originalColors,
  tileSize,
  logoScale,
  finalScale,
  logoOffset,
  loop = true,
  hold,
  speed = 1,
  time,
  tuning,
  label = "Logo",
  tileRatio = 1 / 1.75,
  className,
  style,
  onClick,
  ...props
}: GlassIconRevealProps) {
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const engineRef = React.useRef<ReturnType<typeof startGlassEngine> | null>(null);
  const [fallback, setFallback] = React.useState(false);

  const tuningKey = JSON.stringify(tuning ?? {});
  const offsetKey = logoOffset ? logoOffset.join(",") : "";
  const settings = React.useMemo<Settings>(() => {
    const own = {
      background,
      logoColor,
      plateColor,
      iconPlate,
      keepPlate,
      originalColors,
      tileSize,
      logoScale,
      finalScale,
      hold,
    };
    const set: Partial<Settings> = Object.fromEntries(
      Object.entries(own).filter(([, v]) => v !== undefined)
    );
    if (offsetKey) set.logoOffset = offsetKey.split(",").map(Number) as [number, number];
    return { ...LOOKS[look], ...set, ...(JSON.parse(tuningKey) as Partial<GlassTuning>) };
  }, [
    look,
    background,
    logoColor,
    plateColor,
    iconPlate,
    keepPlate,
    originalColors,
    tileSize,
    logoScale,
    finalScale,
    hold,
    offsetKey,
    tuningKey,
  ]);

  const live = React.useRef<GlassLiveConfig>({ settings, loop, speed, time, tileRatio });
  live.current = { settings, loop, speed, time, tileRatio };

  React.useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const engine = startGlassEngine(wrap, live);
    if (!engine) {
      setFallback(true);
      return;
    }
    engineRef.current = engine;
    return () => {
      engineRef.current = null;
      engine.dispose();
    };
  }, []);

  React.useEffect(() => {
    engineRef.current?.invalidate();
  }, [settings, loop, speed, time]);

  React.useEffect(() => {
    let cancelled = false;
    loadLogo(logo).then(
      (data) => {
        if (!cancelled) engineRef.current?.setLogo(data);
      },
      (err) => console.error(err)
    );
    return () => {
      cancelled = true;
    };
  }, [logo]);

  const fallbackUrl = React.useMemo(() => (fallback ? logoUrl(logo) : ""), [fallback, logo]);

  return (
    <div
      ref={wrapRef}
      role="img"
      aria-label={label}
      className={cn("relative isolate cursor-pointer overflow-hidden select-none", className)}
      style={{ backgroundColor: settings.background, ...style }}
      onMouseEnter={() => engineRef.current?.replay()}
      onClick={(e) => {
        engineRef.current?.replay();
        onClick?.(e);
      }}
      {...props}
    >
      {fallback && (
        <span
          aria-hidden="true"
          className="cf-glass-fallback-mark absolute inset-0 m-auto block h-8 w-10"
          style={{
            backgroundColor: settings.logoColor,
            maskImage: `url("${fallbackUrl}")`,
            WebkitMaskImage: `url("${fallbackUrl}")`,
            maskSize: "contain",
            WebkitMaskSize: "contain",
            maskRepeat: "no-repeat",
            WebkitMaskRepeat: "no-repeat",
            maskPosition: "center",
            WebkitMaskPosition: "center",
          }}
        />
      )}
    </div>
  );
}

/**
 * Floating G2-bubble CrestFlow logo pill powered by the WebGL2 Liquid Glass shader.
 */
export function CrestFlowGlassLogo({ onClick }: { onClick?: () => void }) {
  const reduced = useReducedMotion();
  const [isDark, setIsDark] = React.useState(false);

  React.useEffect(() => {
    const root = document.documentElement;
    const sync = () =>
      setIsDark(root.getAttribute("data-theme") === "dark" || root.classList.contains("dark"));
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(root, { attributes: true, attributeFilter: ["data-theme", "class"] });
    return () => obs.disconnect();
  }, []);

  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label="CrestFlow Dashboard Home"
      whileHover={reduced ? undefined : { y: -2, scale: 1.03 }}
      whileTap={reduced ? undefined : { scale: 0.96 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="cf-top-logo-pill pointer-events-auto relative inline-flex h-[3.25rem] w-[4.4rem] sm:h-[3.6rem] sm:w-[4.9rem] items-center justify-center overflow-hidden p-0 cursor-pointer border-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
    >
      <GlassIconReveal
        logo={CRESTFLOW_MARK_SVG}
        label="CrestFlow"
        look={isDark ? "dark" : "light"}
        background={isDark ? "#131318" : "#ffffff"}
        plateColor={isDark ? "#1b1b22" : "#ffffff"}
        logoColor={isDark ? "#f7f7f8" : "#111111"}
        iconPlate
        keepPlate
        loop={false}
        speed={1.25}
        tileSize={180}
        logoScale={0.78}
        finalScale={0.86}
        tileRatio={0.86}
        tuning={{ shadow: 0.4, dispersion: 1.5, present: 1.9, glide: 1.8 }}
        className="h-full w-full"
      />
    </motion.button>
  );
}

export type GlassReveal21stProps = Omit<GlassIconRevealProps, "logo">;
export function GlassReveal21st(props: GlassReveal21stProps) {
  return <GlassIconReveal logo={CRESTFLOW_MARK_SVG} label="CrestFlow" {...props} />;
}

export default GlassIconReveal;
