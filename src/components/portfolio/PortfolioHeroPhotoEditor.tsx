import React, { useRef, useState } from 'react';
import { Check, Loader2, Monitor, RotateCcw, Smartphone, Upload } from 'lucide-react';
import { processPortfolioImage } from '../../lib/imageUpload';

interface PortfolioHeroPhotoEditorProps {
  currentPhotoUrl?: string;
  name?: string;
  jobTitle?: string;
  location?: string;
  bio?: string;
  onApplyPhoto: (dataUrl: string) => void;
}

const DEFAULT_CROP = { x: 50, y: 24, scale: 1 };

/**
 * Dashboard-only hero portrait uploader & framing editor.
 * Lets creators upload a crisp high-res photo, preview exact Web & Phone framing,
 * adjust Top/Center/Bottom + X/Y/Zoom, and apply the baked high-res crop cleanly
 * without exposing any crop controls on the public portfolio page.
 */
export const PortfolioHeroPhotoEditor: React.FC<PortfolioHeroPhotoEditorProps> = ({
  currentPhotoUrl,
  name,
  jobTitle,
  location,
  bio,
  onApplyPhoto,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [sourceUrl, setSourceUrl] = useState(currentPhotoUrl || '');
  const [previewMode, setPreviewMode] = useState<'web' | 'phone'>('web');
  const [crop, setCrop] = useState(DEFAULT_CROP);
  const [processing, setProcessing] = useState(false);
  const [applied, setApplied] = useState(false);
  const [error, setError] = useState('');

  // Keep preview synced if currentPhotoUrl arrives after load.
  React.useEffect(() => {
    if (!sourceUrl && currentPhotoUrl) {
      setSourceUrl(currentPhotoUrl);
    }
  }, [currentPhotoUrl, sourceUrl]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessing(true);
    setError('');
    setApplied(false);
    try {
      const processed = await processPortfolioImage(file, 1280, 0.88);
      setSourceUrl(processed.dataUrl);
      setCrop(DEFAULT_CROP);
      onApplyPhoto(processed.dataUrl);
    } catch (err: any) {
      setError(err?.message || 'Could not process image file.');
    } finally {
      setProcessing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  /** Bakes the chosen X/Y/Zoom framing into a crisp WebP/JPEG data URL safe for Firestore (<= 240KB). */
  const handleApplyCrop = async () => {
    if (!sourceUrl) return;
    setProcessing(true);
    setError('');
    setApplied(false);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.crossOrigin = 'anonymous';
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Could not crop external photo directly. Upload the image file here first.'));
        el.src = sourceUrl;
      });

      const targetW = 720;
      const targetH = previewMode === 'phone' ? 560 : 800;
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable.');

      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      const coverScale = Math.max(targetW / iw, targetH / ih) * crop.scale;
      const drawW = iw * coverScale;
      const drawH = ih * coverScale;
      const dx = (targetW - drawW) * (crop.x / 100);
      const dy = (targetH - drawH) * (crop.y / 100);

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, dx, dy, drawW, drawH);

      let out = canvas.toDataURL('image/webp', 0.86);
      if (out.length > 240000) out = canvas.toDataURL('image/jpeg', 0.78);
      if (out.length > 240000) out = canvas.toDataURL('image/jpeg', 0.65);

      onApplyPhoto(out);
      setSourceUrl(out);
      setCrop(DEFAULT_CROP);
      setApplied(true);
    } catch (err: any) {
      setError(err?.message || 'Failed to apply crop.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="p-4 rounded-xl bg-bg-app border border-border-default space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <label className="block text-xs font-semibold text-text-primary">
            Portfolio Photo &amp; Orientation
          </label>
          <p className="text-[11px] text-text-secondary">
            Upload a high-res photo and frame it for Web or Phone right here (crop controls never show on your public page).
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPreviewMode('web')}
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
            onClick={() => setPreviewMode('phone')}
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

      <div className="grid grid-cols-1 sm:grid-cols-[180px_minmax(0,1fr)] gap-4 items-center">
        <div
          className={`relative overflow-hidden rounded-2xl bg-bg-surface-raised border border-border-default mx-auto sm:mx-0 ${
            previewMode === 'phone' ? 'w-[180px] h-[140px]' : 'w-[160px] h-[178px]'
          }`}
        >
          {sourceUrl ? (
            <img
              src={sourceUrl}
              alt="Hero portrait preview"
              referrerPolicy="no-referrer"
              style={{
                objectPosition: `${crop.x}% ${crop.y}%`,
                transformOrigin: `${crop.x}% ${crop.y}%`,
                transform: `scale(${crop.scale})`,
              }}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-[11px] text-text-secondary px-3 text-center">
              No photo selected
            </div>
          )}
        </div>

        <div className="space-y-3 min-w-0">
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
              Upload High-Res Photo
            </button>

            <div className="flex items-center gap-1">
              {(
                [
                  { label: 'Top', y: 12 },
                  { label: 'Center', y: 50 },
                  { label: 'Bottom', y: 88 },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setApplied(false);
                    setCrop((prev) => ({ ...prev, y: preset.y }));
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium border-0 cursor-pointer ${
                    Math.abs(crop.y - preset.y) < 12
                      ? 'bg-pill-active-bg text-pill-active-fg'
                      : 'bg-bg-surface-raised text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setApplied(false);
                setCrop(DEFAULT_CROP);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] text-text-secondary hover:text-text-primary bg-transparent border-0 cursor-pointer"
            >
              <RotateCcw size={11} /> Reset
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3 text-[11px] text-text-secondary">
            <label className="space-y-1">
              <div className="flex justify-between tabular-nums">
                <span>X</span>
                <span>{Math.round(crop.x)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={crop.x}
                onChange={(e) => {
                  setApplied(false);
                  setCrop((p) => ({ ...p, x: Number(e.target.value) }));
                }}
                className="w-full"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between tabular-nums">
                <span>Y</span>
                <span>{Math.round(crop.y)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={crop.y}
                onChange={(e) => {
                  setApplied(false);
                  setCrop((p) => ({ ...p, y: Number(e.target.value) }));
                }}
                className="w-full"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between tabular-nums">
                <span>Zoom</span>
                <span>{crop.scale.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={1}
                max={2}
                step={0.05}
                value={crop.scale}
                onChange={(e) => {
                  setApplied(false);
                  setCrop((p) => ({ ...p, scale: Number(e.target.value) }));
                }}
                className="w-full"
              />
            </label>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={!sourceUrl || processing}
              onClick={() => void handleApplyCrop()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg border-0 cursor-pointer disabled:opacity-50"
            >
              {applied ? <Check size={13} /> : null}
              {applied ? 'Framing Applied' : 'Apply Framing'}
            </button>
            {error && <span className="text-[11px] text-accent-critical">{error}</span>}
          </div>
        </div>
      </div>

      {/* Live in-context portfolio preview showing exactly how the photo renders on Web or Phone */}
      <div className="space-y-2 pt-2 border-t border-border-default">
        <span className="block text-[11px] font-semibold text-text-secondary">
          Live {previewMode === 'phone' ? 'Phone' : 'Web'} Preview
        </span>

        {previewMode === 'web' ? (
          <div
            className="w-full rounded-2xl p-4 sm:p-5 grid grid-cols-[148px_minmax(0,1fr)] sm:grid-cols-[172px_minmax(0,1fr)] gap-4 sm:gap-5 items-stretch overflow-hidden"
            style={{
              backgroundColor: '#0B0B0E',
              border: '1px solid #2A2A33',
            }}
          >
            <div
              className="relative overflow-hidden rounded-[18px] h-[164px] sm:h-[188px]"
              style={{
                backgroundColor: '#131318',
                border: '1px solid #2A2A33',
              }}
            >
              {sourceUrl ? (
                <img
                  src={sourceUrl}
                  alt="Live web hero preview"
                  referrerPolicy="no-referrer"
                  style={{
                    objectPosition: `${crop.x}% ${crop.y}%`,
                    transformOrigin: `${crop.x}% ${crop.y}%`,
                    transform: `scale(${crop.scale})`,
                  }}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[11px]" style={{ color: '#A1A1AA' }}>
                  No photo
                </div>
              )}
            </div>

            <div className="min-w-0 flex flex-col justify-between py-1 gap-3">
              <div className="space-y-1.5 min-w-0">
                <p
                  className="text-xl sm:text-2xl font-semibold leading-tight truncate"
                  style={{ color: '#F7F7F8', fontFamily: '"Spectral", serif' }}
                >
                  {name?.trim() || 'Your Name'}
                </p>
                <p className="text-[11px] truncate" style={{ color: '#A1A1AA' }}>
                  {[jobTitle?.trim() || 'Video Editor', location?.trim()].filter(Boolean).join(' · ')}
                </p>
                {bio?.trim() ? (
                  <p className="text-xs leading-relaxed line-clamp-2 pt-0.5" style={{ color: '#B4B4BE' }}>
                    {bio.trim()}
                  </p>
                ) : (
                  <div className="h-2.5 w-3/4 rounded-full mt-2" style={{ backgroundColor: '#1B1B22' }} />
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="h-12 rounded-xl" style={{ backgroundColor: '#131318', border: '1px solid #2A2A33' }} />
                <div className="h-12 rounded-xl" style={{ backgroundColor: '#131318', border: '1px solid #2A2A33' }} />
              </div>
            </div>
          </div>
        ) : (
          <div className="flex justify-center">
            <div
              className="w-[244px] rounded-[26px] p-3.5 space-y-3 overflow-hidden"
              style={{
                backgroundColor: '#0B0B0E',
                border: '1px solid #2A2A33',
              }}
            >
              <div
                className="relative overflow-hidden rounded-[18px] w-full h-[176px]"
                style={{
                  backgroundColor: '#131318',
                  border: '1px solid #2A2A33',
                }}
              >
                {sourceUrl ? (
                  <img
                    src={sourceUrl}
                    alt="Live phone hero preview"
                    referrerPolicy="no-referrer"
                    style={{
                      objectPosition: `${crop.x}% ${crop.y}%`,
                      transformOrigin: `${crop.x}% ${crop.y}%`,
                      transform: `scale(${crop.scale})`,
                    }}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[11px]" style={{ color: '#A1A1AA' }}>
                    No photo
                  </div>
                )}
              </div>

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
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
