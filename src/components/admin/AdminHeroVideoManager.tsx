import React, { useRef, useState } from 'react';
import { Video, Smartphone, Check, ExternalLink, ChevronDown, ChevronUp, Upload, Camera, AlertCircle, RefreshCw } from 'lucide-react';
import { HeroConfig } from '../../lib/heroConfig';
import { siteConfig } from '../../config/site';
import { useAdminLandingMedia } from '../../hooks/useAdminLandingMedia';

interface AdminHeroVideoManagerProps {
  draft: HeroConfig;
  setDraft: React.Dispatch<React.SetStateAction<HeroConfig>>;
}

/**
 * Admin portal manager for the landing page background video:
 * - Provides instructions for updating the self-hosted UploadThing / CDN video
 * - Manages visibility, mobile behavior, and dark scrim contrast
 * - Displays active video preview and configuration sources
 */
export const AdminHeroVideoManager: React.FC<AdminHeroVideoManagerProps> = ({ draft, setDraft }) => {
  const {
    uploading,
    progress,
    statusMessage,
    errorMessage,
    lastFailedFile,
    isCapturingPoster,
    handleUploadVideo,
    handleUploadPoster,
    handleExtractFirstFrame,
  } = useAdminLandingMedia({ draft, setDraft });

  const [showR2Upload, setShowR2Upload] = useState(false);
  const videoFileInputRef = useRef<HTMLInputElement | null>(null);
  const posterFileInputRef = useRef<HTMLInputElement | null>(null);

  const activeVideoUrl =
    draft.backgroundVideoUrl?.trim() ||
    siteConfig.heroVideo.mp4 ||
    siteConfig.heroVideo.webm ||
    '';
  const hasVideo = Boolean(activeVideoUrl && !activeVideoUrl.includes('REPLACE_ME'));

  return (
    <div className="space-y-4 pt-3 border-t border-border-default">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs font-semibold text-text-primary uppercase tracking-wider flex items-center gap-1.5">
            <Video className="w-4 h-4 text-accent-critical" />
            <span>Self-Hosted Hero Video Background</span>
          </span>
          <p className="text-[11px] text-text-secondary">Zero player controls • Native HTML5 &lt;video&gt; • UploadThing CDN</p>
        </div>
        <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-bg-surface-raised text-text-primary border border-border-default">
          UI-Free
        </span>
      </div>

      {/* Instructions Guide */}
      <div className="bg-bg-app p-3.5 rounded-lg border border-border-default space-y-3">
        <span className="block text-xs font-semibold text-text-primary">How to Change the Landing Background Video</span>
        <ol className="text-xs text-text-secondary space-y-2 list-decimal list-inside leading-relaxed">
          <li>
            <strong className="text-text-primary">Upload your video:</strong> Upload your compressed <code className="text-accent-critical bg-bg-surface px-1 py-0.5 rounded">.mp4</code> or <code className="text-accent-critical bg-bg-surface px-1 py-0.5 rounded">.webm</code> (under 25 MB) to UploadThing or any CDN.
          </li>
          <li>
            <strong className="text-text-primary">Add URL to Environment Variables:</strong> Set <code className="text-text-primary bg-bg-surface px-1 py-0.5 rounded">VITE_HERO_VIDEO_MP4</code> in your <code className="text-text-secondary">.env</code> or in <code className="text-text-secondary">wrangler.jsonc</code> under <code className="text-text-secondary">vars</code>.
          </li>
          <li>
            <strong className="text-text-primary">Or Edit Config File:</strong> Directly update <code className="text-text-primary bg-bg-surface px-1 py-0.5 rounded">src/config/site.ts</code> with your public URL.
          </li>
          <li>
            <strong className="text-text-primary">Fallback Poster:</strong> Place your static poster image at <code className="text-text-primary bg-bg-surface px-1 py-0.5 rounded">public/hero-v1-poster.jpg</code>.
          </li>
        </ol>

        {/* Current Active Video Source Indicator */}
        <div className="pt-2 border-t border-border-default space-y-1">
          <span className="text-[11px] text-text-secondary font-medium block">Current Active Stream Source:</span>
          <div className="bg-bg-app border border-border-default rounded p-2 flex items-center justify-between gap-2 overflow-hidden">
            <span className="text-xs font-mono text-text-primary truncate select-all">
              {hasVideo ? activeVideoUrl : 'Using local static poster fallback (/hero-v1-poster.jpg)'}
            </span>
            {hasVideo && (
              <a
                href={activeVideoUrl}
                target="_blank"
                rel="noreferrer"
                className="text-text-secondary hover:text-text-primary shrink-0 p-1"
                title="Open in new tab"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Toggles: Video Enabled & Show on Mobile */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-bg-app p-3 rounded-lg border border-border-default">
        <label className="flex items-center justify-between gap-2 cursor-pointer">
          <span className="text-xs text-text-primary">Enable Video Background</span>
          <input
            type="checkbox"
            checked={draft.videoEnabled !== false}
            onChange={(e) => setDraft((prev) => ({ ...prev, videoEnabled: e.target.checked }))}
            className="w-4 h-4 accent-accent cursor-pointer"
          />
        </label>
        <label className="flex items-center justify-between gap-2 cursor-pointer">
          <span className="text-xs text-text-primary inline-flex items-center gap-1">
            <Smartphone className="w-3.5 h-3.5 text-text-secondary" />
            <span>Show on Mobile</span>
          </span>
          <input
            type="checkbox"
            checked={Boolean(draft.showOnMobile)}
            onChange={(e) => setDraft((prev) => ({ ...prev, showOnMobile: e.target.checked }))}
            className="w-4 h-4 accent-accent cursor-pointer"
          />
        </label>
      </div>

      {/* Scrim Contrast Slider */}
      <div className="bg-bg-app p-3 rounded-lg border border-border-default space-y-1.5">
        <div className="flex justify-between text-xs text-text-secondary">
          <span>Dark Scrim Contrast (#0F0F0F)</span>
          <span className="font-mono text-text-primary">{Math.round(draft.backgroundOverlayOpacity * 100)}%</span>
        </div>
        <input
          type="range"
          min="0.1"
          max="0.95"
          step="0.05"
          value={draft.backgroundOverlayOpacity}
          onChange={(e) => setDraft((prev) => ({ ...prev, backgroundOverlayOpacity: parseFloat(e.target.value) }))}
          className="w-full accent-accent cursor-pointer"
        />
        <p className="text-[11px] text-text-secondary">
          Guarantees $\ge 4.5:1$ WCAG AA contrast ratio so headlines and inputs remain readable against any frame.
        </p>
      </div>

      {/* Live Preview Player */}
      {hasVideo && (
        <div className="space-y-2">
          <label className="block text-xs font-medium text-text-secondary">Live Video Preview</label>
          <div className="relative rounded-lg overflow-hidden bg-bg-app border border-border-default aspect-video">
            <video
              src={activeVideoUrl}
              poster={siteConfig.heroVideo.poster || draft.posterUrl || undefined}
              controls
              playsInline
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      )}

      {/* Optional Cloudflare R2 Upload Section */}
      <div className="pt-2 border-t border-border-default">
        <button
          type="button"
          onClick={() => setShowR2Upload((prev) => !prev)}
          className="w-full flex items-center justify-between text-xs text-text-secondary hover:text-text-primary py-1 cursor-pointer border-0 bg-transparent"
        >
          <span>Direct MP4 Upload to Cloudflare R2 (Optional)</span>
          {showR2Upload ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showR2Upload && (
          <div className="mt-2.5 p-3 bg-bg-app rounded-lg border border-border-default space-y-2.5">
            <p className="text-[11px] text-text-secondary">
              Upload video directly to your configured Cloudflare R2 storage bucket.
            </p>
            <input ref={videoFileInputRef} type="file" accept="video/mp4,video/webm" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUploadVideo(f); }} />
            <input ref={posterFileInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUploadPoster(f); }} />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={uploading}
                onClick={() => videoFileInputRef.current?.click()}
                className="px-3 py-1.5 bg-bg-surface-raised hover:bg-bg-surface-raised text-text-primary rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer border-0"
              >
                <Upload className="w-3.5 h-3.5 text-accent-critical" />
                <span>Upload Video to R2</span>
              </button>
              {hasVideo && (
                <>
                  <button type="button" disabled={isCapturingPoster} onClick={handleExtractFirstFrame} className="px-3 py-1.5 bg-bg-surface-raised hover:bg-bg-surface-raised text-text-secondary hover:text-text-primary rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer border-0">
                    <Camera className="w-3.5 h-3.5" />
                    <span>Capture Frame as Poster</span>
                  </button>
                  <button type="button" onClick={() => posterFileInputRef.current?.click()} className="px-3 py-1.5 bg-bg-surface-raised hover:bg-bg-surface-raised text-text-secondary hover:text-text-primary rounded-lg text-xs font-medium cursor-pointer border-0">
                    <span>Upload Poster</span>
                  </button>
                </>
              )}
            </div>

            {uploading && (
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-text-secondary">
                  <span>Uploading to R2...</span>
                  <span className="font-mono">{progress}%</span>
                </div>
                <div className="w-full h-1.5 bg-bg-app rounded-full overflow-hidden">
                  <div className="h-full bg-btn-critical-bg transition-all duration-150" style={{ width: `${progress}%` }} />
                </div>
              </div>
            )}

            {statusMessage && (
              <div className="p-2 bg-bg-surface-raised border border-border-default text-text-primary rounded text-xs flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0 text-text-primary" />
                <span>{statusMessage}</span>
              </div>
            )}

            {errorMessage && (
              <div className="p-2 bg-bg-inset border border-input-border-error text-accent-critical rounded text-xs flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-accent-critical-critical" />
                  <span>{errorMessage}</span>
                </div>
                {lastFailedFile && (
                  <button type="button" onClick={() => handleUploadVideo(lastFailedFile)} className="px-2 py-1 bg-bg-inset hover:bg-bg-inset text-text-primary rounded text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer border-0 shrink-0">
                    <RefreshCw className="w-3 h-3" />
                    <span>Retry</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminHeroVideoManager;
