import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Globe, Loader2, Monitor, RotateCcw, Smartphone, Upload } from 'lucide-react';
import type { PortfolioSocialLinks } from '../../types/portfolio';
import { crestEngine } from '../../lib/crestEngine';
import { processPortfolioImage } from '../../lib/imageUpload';

interface PortfolioHeroPhotoEditorProps {
  currentPhotoUrl?: string;
  name?: string;
  jobTitle?: string;
  location?: string;
  bio?: string;
  socialLinks?: PortfolioSocialLinks;
  onApplyPhoto: (dataUrl: string) => void;
}

interface FramingState {
  /** Normalized horizontal offset in [0, 1] (0 = left edge, 0.5 = center, 1 = right edge). */
  posX: number;
  /** Normalized vertical offset in [0, 1] (0 = top edge, 0.5 = center, 1 = bottom edge). */
  posY: number;
  /** Zoom factor >= 1.0 (1.0 = exact cover fit, up to 3.0x). */
  scale: number;
}

const DEFAULT_FRAMING: FramingState = { posX: 0.5, posY: 0.22, scale: 1 };
const MIN_SCALE = 1;
const MAX_SCALE = 3;
const MAX_DATA_URL_LEN = 240000;

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function upgradeGooglePhotoUrl(url: string): string {
  return /googleusercontent\.com/.test(url)
    ? url.replace(/=s\d+(-c)?$/, '=s1200-c')
    : url;
}

function getBakeSize(mode: 'web' | 'phone'): { w: number; h: number } {
  return mode === 'phone' ? { w: 720, h: 540 } : { w: 720, h: 800 };
}

async function encodeFramedCanvas(
  sourceUrl: string,
  framing: FramingState,
  mode: 'web' | 'phone',
): Promise<string> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('CORS_BLOCKED'));
    el.src = sourceUrl;
  });

  const { w: targetW, h: targetH } = getBakeSize(mode);
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('CANVAS_UNAVAILABLE');

  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const baseScale = Math.max(targetW / iw, targetH / ih);
  const drawW = iw * baseScale * framing.scale;
  const drawH = ih * baseScale * framing.scale;
  const dx = (targetW - drawW) * framing.posX;
  const dy = (targetH - drawH) * framing.posY;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, dx, dy, drawW, drawH);

  const attempts: Array<['image/webp' | 'image/jpeg', number]> = [
    ['image/webp', 0.86],
    ['image/webp', 0.76],
    ['image/jpeg', 0.78],
    ['image/jpeg', 0.65],
    ['image/jpeg', 0.52],
  ];

  for (const [mime, q] of attempts) {
    const candidate = canvas.toDataURL(mime, q);
    if (candidate.length <= MAX_DATA_URL_LEN) return candidate;
  }
  throw new Error('IMAGE_TOO_LARGE');
}

function getTouchDistance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * WhatsApp DP–style direct photo crop inside the live portfolio preview.
 * Drag directly on the photo to reposition, scroll or pinch to zoom, double-click/tap
 * to toggle zoom — zero sliders or technical numbers. Non-destructively auto-bakes
 * from the uncropped high-res master image into `form.photoURL` in real time.
 */
export const PortfolioHeroPhotoEditor: React.FC<PortfolioHeroPhotoEditorProps> = ({
  currentPhotoUrl,
  name,
  jobTitle,
  location,
  bio,
  socialLinks,
  onApplyPhoto,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const onApplyPhotoRef = useRef(onApplyPhoto);
  onApplyPhotoRef.current = onApplyPhoto;

  const [masterUrl, setMasterUrl] = useState(() =>
    currentPhotoUrl ? upgradeGooglePhotoUrl(currentPhotoUrl) : '',
  );
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [frameSize, setFrameSize] = useState<{ w: number; h: number }>({ w: 188, h: 208 });
  const [previewMode, setPreviewMode] = useState<'web' | 'phone'>('web');
  const [framing, setFraming] = useState<FramingState>(DEFAULT_FRAMING);
  const [isInteracting, setIsInteracting] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [syncState, setSyncState] = useState<'idle' | 'syncing' | 'synced'>('idle');
  const [error, setError] = useState('');

  const framingRef = useRef<FramingState>(DEFAULT_FRAMING);
  const naturalRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const frameSizeRef = useRef<{ w: number; h: number }>({ w: 188, h: 208 });
  const lastEmittedRef = useRef('');
  const bakeSeqRef = useRef(0);
  const debounceTimerRef = useRef<number | null>(null);
  const guideFadeTimerRef = useRef<number | null>(null);
  const hasAdjustedRef = useRef(false);

  // Active pointers for 1-finger drag and 2-finger pinch-to-zoom.
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; scale: number } | null>(null);
  const dragLastRef = useRef<{ x: number; y: number } | null>(null);

  const resolvedSocialPreview = useMemo(
    () => crestEngine.resolveSocialLinks(socialLinks),
    [
      socialLinks?.instagram,
      socialLinks?.youtube,
      socialLinks?.linkedin,
      socialLinks?.x,
      socialLinks?.website,
    ],
  );

  // Sync initial photo from parent only when it didn't come from our own live bake.
  useEffect(() => {
    if (!currentPhotoUrl) return;
    if (currentPhotoUrl === lastEmittedRef.current) return;
    if (!masterUrl) {
      setMasterUrl(upgradeGooglePhotoUrl(currentPhotoUrl));
    }
  }, [currentPhotoUrl, masterUrl]);

  // Measure the active live preview frame continuously for pixel-accurate drag/zoom math.
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const measure = () => {
      const next = { w: el.clientWidth || 188, h: el.clientHeight || 208 };
      frameSizeRef.current = next;
      setFrameSize(next);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [previewMode]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) window.clearTimeout(debounceTimerRef.current);
      if (guideFadeTimerRef.current !== null) window.clearTimeout(guideFadeTimerRef.current);
    };
  }, []);

  const flashGuides = useCallback(() => {
    setIsInteracting(true);
    if (guideFadeTimerRef.current !== null) window.clearTimeout(guideFadeTimerRef.current);
    guideFadeTimerRef.current = window.setTimeout(() => {
      guideFadeTimerRef.current = null;
      if (pointersRef.current.size === 0) {
        setIsInteracting(false);
      }
    }, 360);
  }, []);

  const runLiveBake = useCallback(
    async (source: string, next: FramingState, mode: 'web' | 'phone') => {
      if (!source) return;
      const seq = ++bakeSeqRef.current;
      setSyncState('syncing');
      setError('');
      try {
        const baked = await encodeFramedCanvas(source, next, mode);
        if (seq !== bakeSeqRef.current) return;
        lastEmittedRef.current = baked;
        onApplyPhotoRef.current(baked);
        setSyncState('synced');
      } catch (err: any) {
        if (seq !== bakeSeqRef.current) return;
        setSyncState('idle');
        if (err?.message === 'CORS_BLOCKED') {
          setError('Drag preview is live — upload the photo file directly to save custom framing.');
        } else if (err?.message === 'IMAGE_TOO_LARGE') {
          setError('Image is still too large after compression. Try a smaller photo.');
        } else {
          setError('Could not update framed image.');
        }
      }
    },
    [],
  );

  const scheduleBake = useCallback(
    (next: FramingState, mode: 'web' | 'phone', immediate = false) => {
      if (!masterUrl) return;
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      if (immediate) {
        void runLiveBake(masterUrl, next, mode);
        return;
      }
      setSyncState('syncing');
      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null;
        void runLiveBake(masterUrl, next, mode);
      }, 180);
    },
    [masterUrl, runLiveBake],
  );

  const commitFraming = useCallback(
    (next: FramingState, mode: 'web' | 'phone', immediate = false) => {
      hasAdjustedRef.current = true;
      framingRef.current = next;
      setFraming(next);
      scheduleBake(next, mode, immediate);
    },
    [scheduleBake],
  );

  // Non-passive wheel listener so scrolling over the photo zooms cleanly instead of scrolling the page.
  useEffect(() => {
    const el = frameRef.current;
    if (!el || !masterUrl) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const prev = framingRef.current;
      const zoomFactor = Math.exp(-e.deltaY * 0.0022);
      const nextScale = clamp(prev.scale * zoomFactor, MIN_SCALE, MAX_SCALE);
      if (Math.abs(nextScale - prev.scale) < 0.001) return;
      flashGuides();
      commitFraming({ ...prev, scale: nextScale }, previewMode, false);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [masterUrl, previewMode, commitFraming, flashGuides]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!masterUrl || naturalRef.current.w === 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setIsInteracting(true);
    if (guideFadeTimerRef.current !== null) {
      window.clearTimeout(guideFadeTimerRef.current);
      guideFadeTimerRef.current = null;
    }

    if (pointersRef.current.size === 1) {
      dragLastRef.current = { x: e.clientX, y: e.clientY };
      pinchStartRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const [p1, p2] = Array.from(pointersRef.current.values());
      pinchStartRef.current = {
        dist: Math.max(12, getTouchDistance(p1, p2)),
        scale: framingRef.current.scale,
      };
      dragLastRef.current = null;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const prev = framingRef.current;
    const nat = naturalRef.current;
    const frm = frameSizeRef.current;

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const [p1, p2] = Array.from(pointersRef.current.values());
      const dist = Math.max(12, getTouchDistance(p1, p2));
      const nextScale = clamp(
        pinchStartRef.current.scale * (dist / pinchStartRef.current.dist),
        MIN_SCALE,
        MAX_SCALE,
      );
      framingRef.current = { ...prev, scale: nextScale };
      setFraming(framingRef.current);
      return;
    }

    if (pointersRef.current.size === 1 && dragLastRef.current && nat.w > 0 && nat.h > 0) {
      const moveX = e.clientX - dragLastRef.current.x;
      const moveY = e.clientY - dragLastRef.current.y;
      dragLastRef.current = { x: e.clientX, y: e.clientY };

      const baseScale = Math.max(frm.w / nat.w, frm.h / nat.h);
      const overflowX = nat.w * baseScale * prev.scale - frm.w;
      const overflowY = nat.h * baseScale * prev.scale - frm.h;

      const nextPosX =
        overflowX > 1 ? clamp(prev.posX - moveX / overflowX, 0, 1) : prev.posX;
      const nextPosY =
        overflowY > 1 ? clamp(prev.posY - moveY / overflowY, 0, 1) : prev.posY;

      hasAdjustedRef.current = true;
      framingRef.current = { ...prev, posX: nextPosX, posY: nextPosY };
      setFraming(framingRef.current);
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.delete(e.pointerId);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (pointersRef.current.size === 1) {
      const remaining = Array.from(pointersRef.current.values())[0];
      dragLastRef.current = remaining;
      pinchStartRef.current = null;
      return;
    }

    dragLastRef.current = null;
    pinchStartRef.current = null;
    setIsInteracting(false);
    if (hasAdjustedRef.current && masterUrl) {
      scheduleBake(framingRef.current, previewMode, true);
    }
  };

  const handleDoubleClick = () => {
    if (!masterUrl) return;
    const prev = framingRef.current;
    const next: FramingState =
      prev.scale > 1.15 ? DEFAULT_FRAMING : { ...prev, scale: 1.5 };
    flashGuides();
    commitFraming(next, previewMode, true);
  };

  const handleModeChange = (mode: 'web' | 'phone') => {
    setPreviewMode(mode);
    if (hasAdjustedRef.current && masterUrl) {
      scheduleBake(framingRef.current, mode, true);
    }
  };

  const handleReset = () => {
    if (!masterUrl) return;
    commitFraming(DEFAULT_FRAMING, previewMode, true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessing(true);
    setError('');
    try {
      const processed = await processPortfolioImage(file, 1280, 0.9);
      hasAdjustedRef.current = true;
      framingRef.current = DEFAULT_FRAMING;
      setMasterUrl(processed.dataUrl);
      setFraming(DEFAULT_FRAMING);
      const baked = await encodeFramedCanvas(processed.dataUrl, DEFAULT_FRAMING, previewMode);
      lastEmittedRef.current = baked;
      onApplyPhotoRef.current(baked);
      setSyncState('synced');
    } catch (err: any) {
      setError(err?.message || 'Could not process image file.');
      setSyncState('idle');
    } finally {
      setProcessing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleImgLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.naturalWidth && img.naturalHeight) {
      const next = { w: img.naturalWidth, h: img.naturalHeight };
      naturalRef.current = next;
      setNaturalSize(next);
    }
  };

  const hasCustomAdjustment =
    Math.abs(framing.posX - DEFAULT_FRAMING.posX) > 0.01 ||
    Math.abs(framing.posY - DEFAULT_FRAMING.posY) > 0.01 ||
    Math.abs(framing.scale - DEFAULT_FRAMING.scale) > 0.01;

  // Pixel-exact image positioning matching Canvas baking math 1:1.
  const imgPlacementStyle = useMemo<React.CSSProperties>(() => {
    if (!naturalSize.w || !naturalSize.h || !frameSize.w || !frameSize.h) {
      return {
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        objectPosition: `${framing.posX * 100}% ${framing.posY * 100}%`,
      };
    }
    const baseScale = Math.max(frameSize.w / naturalSize.w, frameSize.h / naturalSize.h);
    const drawW = naturalSize.w * baseScale * framing.scale;
    const drawH = naturalSize.h * baseScale * framing.scale;
    const dx = (frameSize.w - drawW) * framing.posX;
    const dy = (frameSize.h - drawH) * framing.posY;
    return {
      position: 'absolute',
      top: 0,
      left: 0,
      width: `${drawW}px`,
      height: `${drawH}px`,
      maxWidth: 'none',
      maxHeight: 'none',
      transform: `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`,
      willChange: 'transform',
    };
  }, [naturalSize, frameSize, framing]);

  const interactiveFrame = (className: string, borderRadius: string) => (
    <div
      ref={frameRef}
      role="application"
      aria-label="Drag to reposition photo, scroll or pinch to zoom"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onDoubleClick={handleDoubleClick}
      className={`relative overflow-hidden select-none ${
        masterUrl ? (isInteracting ? 'cursor-grabbing' : 'cursor-grab') : ''
      } ${className}`}
      style={{
        borderRadius,
        backgroundColor: '#131318',
        border: '1px solid #2A2A33',
        touchAction: 'none',
      }}
    >
      {masterUrl ? (
        <>
          <img
            src={masterUrl}
            alt="Hero portrait preview"
            referrerPolicy="no-referrer"
            onLoad={handleImgLoad}
            style={imgPlacementStyle}
            draggable={false}
          />
          {/* WhatsApp-style rule-of-thirds crop guides visible only while dragging/zooming */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 transition-opacity duration-200 ${
              isInteracting ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <span className="absolute top-0 bottom-0 left-1/3 w-px bg-white/35" />
            <span className="absolute top-0 bottom-0 left-2/3 w-px bg-white/35" />
            <span className="absolute left-0 right-0 top-1/3 h-px bg-white/35" />
            <span className="absolute left-0 right-0 top-2/3 h-px bg-white/35" />
            <span
              className="absolute inset-0"
              style={{
                borderRadius,
                boxShadow: 'inset 0 0 0 1.5px rgba(247, 247, 248, 0.72)',
              }}
            />
          </div>
        </>
      ) : (
        <div
          className="w-full h-full flex items-center justify-center text-[11px] px-3 text-center"
          style={{ color: '#A1A1AA' }}
        >
          Upload a photo
        </div>
      )}
    </div>
  );

  return (
    <div className="p-4 rounded-xl bg-bg-app border border-border-default space-y-3.5">
      {/* Clean top toolbar: Upload + Web/Phone toggle + Reset (only when adjusted) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={processing}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-bg-surface-raised hover:bg-btn-secondary-hover border-0 text-text-primary cursor-pointer disabled:opacity-50"
          >
            {processing ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
            {masterUrl ? 'Change Photo' : 'Upload Photo'}
          </button>

          {hasCustomAdjustment && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-text-secondary hover:text-text-primary bg-transparent border-0 cursor-pointer"
            >
              <RotateCcw size={11} /> Reset
            </button>
          )}

          {syncState !== 'idle' && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-text-secondary">
              {syncState === 'syncing' ? (
                <>
                  <Loader2 size={11} className="animate-spin" aria-hidden="true" />
                  <span>Saving…</span>
                </>
              ) : (
                <span>Saved live</span>
              )}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleModeChange('web')}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border-0 cursor-pointer ${
              previewMode === 'web'
                ? 'bg-pill-active-bg text-pill-active-fg'
                : 'bg-bg-surface-raised text-text-secondary hover:text-text-primary'
            }`}
          >
            <Monitor size={12} /> Web
          </button>
          <button
            type="button"
            onClick={() => handleModeChange('phone')}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border-0 cursor-pointer ${
              previewMode === 'phone'
                ? 'bg-pill-active-bg text-pill-active-fg'
                : 'bg-bg-surface-raised text-text-secondary hover:text-text-primary'
            }`}
          >
            <Smartphone size={12} /> Phone
          </button>
        </div>
      </div>

      {/* Direct-manipulation live portfolio preview (drag to move, scroll/pinch to zoom) */}
      {previewMode === 'web' ? (
        <div
          className="w-full rounded-2xl p-4 sm:p-5 space-y-4 overflow-hidden"
          style={{
            backgroundColor: '#0B0B0E',
            border: '1px solid #2A2A33',
          }}
        >
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 max-w-[680px] mx-auto">
            <div className="w-[148px] sm:w-[164px] shrink-0">
              {interactiveFrame('h-[156px] sm:h-[172px] w-full', '20px')}
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <p
                className="text-2xl sm:text-[32px] font-semibold leading-[1.06] truncate"
                style={{ color: '#F7F7F8', fontFamily: '"Spectral", serif' }}
              >
                {name?.trim() || 'Your Name'}
              </p>
              {bio?.trim() ? (
                <p className="text-xs leading-relaxed line-clamp-2" style={{ color: '#B4B4BE' }}>
                  {bio.trim()}
                </p>
              ) : (
                <p className="text-[11px] truncate" style={{ color: '#A1A1AA' }}>
                  {[jobTitle?.trim() || 'Video Editor', location?.trim()].filter(Boolean).join(' · ')}
                </p>
              )}

              {resolvedSocialPreview.length > 0 && (
                <div className="flex items-center gap-1.5 pt-1">
                  {resolvedSocialPreview.map((link) => (
                    <span
                      key={link.id}
                      className="w-6 h-6 rounded-full overflow-hidden inline-flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: link.bg || '#1B1B22',
                        color: '#F7F7F8',
                        boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.14)',
                      }}
                    >
                      {link.src ? (
                        <img
                          src={link.src}
                          alt=""
                          className={link.fullBleed ? 'w-full h-full object-cover' : 'w-3.5 h-3.5 object-contain'}
                        />
                      ) : (
                        <Globe size={11} aria-hidden="true" />
                      )}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 pt-1">
            <div className="h-10 rounded-xl" style={{ backgroundColor: '#131318', border: '1px solid #2A2A33' }} />
            <div className="h-10 rounded-xl" style={{ backgroundColor: '#131318', border: '1px solid #2A2A33' }} />
            <div className="h-10 rounded-xl" style={{ backgroundColor: '#F7F7F8' }} />
          </div>
        </div>
      ) : (
        <div className="flex justify-center">
          <div
            className="w-[248px] rounded-[26px] p-3.5 space-y-3 overflow-hidden"
            style={{
              backgroundColor: '#0B0B0E',
              border: '1px solid #2A2A33',
            }}
          >
            {interactiveFrame('w-full h-[165px]', '18px')}

            <div className="space-y-1 min-w-0">
              <p
                className="text-lg font-semibold leading-tight truncate"
                style={{ color: '#F7F7F8', fontFamily: '"Spectral", serif' }}
              >
                {name?.trim() || 'Your Name'}
              </p>
              <p className="text-[11px] truncate" style={{ color: '#A1A1AA' }}>
                {[jobTitle?.trim() || 'Video Editor', location?.trim()].filter(Boolean).join(' · ')}
              </p>
              {bio?.trim() ? (
                <p className="text-[11px] leading-snug line-clamp-2 pt-0.5" style={{ color: '#B4B4BE' }}>
                  {bio.trim()}
                </p>
              ) : null}
              {resolvedSocialPreview.length > 0 && (
                <div className="flex items-center gap-1.5 pt-1">
                  {resolvedSocialPreview.map((link) => (
                    <span
                      key={link.id}
                      className="w-5 h-5 rounded-full overflow-hidden inline-flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: link.bg || '#1B1B22',
                        color: '#F7F7F8',
                      }}
                    >
                      {link.src ? (
                        <img
                          src={link.src}
                          alt=""
                          className={link.fullBleed ? 'w-full h-full object-cover' : 'w-3 h-3 object-contain'}
                        />
                      ) : (
                        <Globe size={10} aria-hidden="true" />
                      )}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-text-secondary">
          Drag the photo to move it · Scroll or pinch to zoom · Double-click to zoom in or reset.
        </p>
        {error && <p className="text-[11px] text-accent-critical">{error}</p>}
      </div>
    </div>
  );
};
