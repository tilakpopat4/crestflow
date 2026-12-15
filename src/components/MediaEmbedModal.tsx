import React, { useState, useEffect } from 'react';
import { X, ExternalLink, Download } from 'lucide-react';
import { getDriveEmbedUrl, extractDriveFileId, isGoogleDriveUrl, getDriveThumbnailUrl } from '../lib/driveService';

interface MediaEmbedModalProps {
  isOpen: boolean;
  onClose: () => void;
  url: string | null;
  title?: string;
  clientName?: string;
  isPortrait?: boolean;
}

export default function MediaEmbedModal({
  isOpen,
  onClose,
  url,
  title,
  clientName,
  isPortrait,
}: MediaEmbedModalProps) {
  const isDrive = Boolean(url && isGoogleDriveUrl(url));
  const [detectedPortrait, setDetectedPortrait] = useState<boolean>(Boolean(isPortrait));
  const [nativeVideoFailed, setNativeVideoFailed] = useState<boolean>(false);

  useEffect(() => {
    setNativeVideoFailed(false);
  }, [isOpen, url]);

  useEffect(() => {
    if (typeof isPortrait === 'boolean') {
      setDetectedPortrait(isPortrait);
      return;
    }
    setDetectedPortrait(false);
    if (!isOpen || !url || !isDrive) return;

    const thumb = getDriveThumbnailUrl(url, 400);
    if (!thumb) return;
    let active = true;
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      if (active && img.naturalWidth > 0 && img.naturalHeight > img.naturalWidth) {
        setDetectedPortrait(true);
      }
    };
    img.src = thumb;
    return () => {
      active = false;
    };
  }, [isOpen, url, isDrive, isPortrait]);

  if (!isOpen || !url) return null;

  const driveEmbedUrl = getDriveEmbedUrl(url);
  const fileId = extractDriveFileId(url);
  const nativeDriveVideoUrl = fileId ? `https://drive.google.com/uc?export=download&id=${fileId}` : null;
  const posterUrl = fileId ? getDriveThumbnailUrl(url, 800) : undefined;

  let youtubeEmbedUrl: string | null = null;
  const ytMatch = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
  if (ytMatch && ytMatch[1]) {
    youtubeEmbedUrl = `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1`;
  }

  let vimeoEmbedUrl: string | null = null;
  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?([0-9]+)/);
  if (vimeoMatch && vimeoMatch[1]) {
    vimeoEmbedUrl = `https://player.vimeo.com/video/${vimeoMatch[1]}?autoplay=1`;
  }

  const directEmbedUrl = driveEmbedUrl || youtubeEmbedUrl || vimeoEmbedUrl;
  const downloadUrl = fileId ? `https://drive.google.com/uc?export=download&id=${fileId}` : undefined;
  const useNativeVideo = Boolean(isDrive && nativeDriveVideoUrl && !nativeVideoFailed);

  return (
    <div
      id="media-embed-modal-overlay"
      onClick={onClose}
      className="fixed inset-0 bg-[#111111]/65 backdrop-blur-md z-50 flex items-center justify-center p-0 sm:p-6 cursor-pointer animate-in fade-in duration-200 select-none"
    >
      <div
        id="media-embed-card"
        onClick={(e) => e.stopPropagation()}
        className={`bg-bg-app border-0 text-text-primary rounded-none sm:rounded-[24px] shadow-[0_28px_70px_-16px_rgba(17,17,17,0.45)] w-full h-[100dvh] sm:h-auto sm:max-h-[92vh] overflow-hidden cursor-default flex flex-col animate-in zoom-in-95 duration-200 ${
          detectedPortrait ? 'sm:max-w-md' : 'sm:max-w-4xl'
        }`}
      >
        <div className="px-5 py-3.5 border-b border-border-default/60 flex items-center justify-between gap-3 bg-bg-surface shrink-0">
          <div className="min-w-0">
            <h3 className="font-semibold text-sm text-text-primary truncate">
              {title || 'Preview'}
            </h3>
            {clientName && !clientName.includes('@') && (
              <p className="text-[11px] text-text-secondary truncate mt-0.5">{clientName}</p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {downloadUrl && (
              <a
                href={downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 h-8 px-3.5 bg-bg-app hover:bg-pill-hover-bg text-text-primary rounded-full text-xs font-medium transition-colors border-0"
                title="Download"
              >
                <Download size={13} />
                <span className="hidden sm:inline">Download</span>
              </a>
            )}

            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 h-8 px-3.5 bg-bg-app hover:bg-pill-hover-bg text-text-primary rounded-full text-xs font-medium transition-colors border-0"
              title="Open in Drive"
            >
              <ExternalLink size={13} />
              <span className="hidden sm:inline">Open</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              className="h-8 w-8 inline-flex items-center justify-center rounded-full text-text-secondary hover:text-text-primary hover:bg-bg-app transition-colors cursor-pointer border-0 bg-transparent"
              title="Close"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div
          className={`relative bg-[#0B0B0E] flex-1 sm:flex-initial flex items-center justify-center overflow-hidden mx-auto w-full min-h-0 ${
            detectedPortrait
              ? 'sm:aspect-[9/16] sm:max-h-[78vh]'
              : 'sm:aspect-video sm:max-h-[78vh]'
          }`}
        >
          {useNativeVideo ? (
            <video
              src={nativeDriveVideoUrl!}
              poster={posterUrl}
              controls
              playsInline
              autoPlay
              preload="metadata"
              onLoadedMetadata={(e) => {
                const v = e.currentTarget;
                if (v.videoWidth > 0 && v.videoHeight > v.videoWidth) {
                  setDetectedPortrait(true);
                }
              }}
              onError={() => setNativeVideoFailed(true)}
              className="w-full h-full object-contain bg-bg-app"
            />
          ) : directEmbedUrl ? (
            <iframe
              src={directEmbedUrl}
              title={title || 'Video Preview'}
              className="w-full h-full border-0"
              allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <div className="p-8 text-center space-y-3 text-text-primary">
              <p className="text-sm font-semibold">External Link</p>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 bg-btn-critical-bg hover:bg-btn-critical-bg text-text-primary text-xs font-semibold rounded-lg transition-colors"
              >
                <span>Open Video</span>
                <ExternalLink size={14} />
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
