import React, { useState, useEffect } from 'react';
import { X, ExternalLink, Download, Globe, LayoutPanelTop } from 'lucide-react';
import { getDriveEmbedUrl, extractDriveFileId, isGoogleDriveUrl, getDriveThumbnailUrl } from '../lib/driveService';
import { classifyLinkTarget } from '../shared/linkPreview';
import { useLinkPreview } from '../hooks/useLinkPreview';
import LinkPreviewCard from './LinkPreviewCard';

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
  const [viewMode, setViewMode] = useState<'embed' | 'card'>('embed');

  const classified = url ? classifyLinkTarget(url) : null;
  const shouldFetchMetadata = Boolean(isOpen && url && !isDrive && classified?.kind !== 'video');
  const { data: linkMeta, loading: metaLoading } = useLinkPreview(url, shouldFetchMetadata);

  useEffect(() => {
    setNativeVideoFailed(false);
    setViewMode('embed');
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

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen || !url) return null;

  const driveEmbedUrl = getDriveEmbedUrl(url);
  const fileId = extractDriveFileId(url);
  const nativeDriveVideoUrl = fileId ? `https://drive.google.com/uc?export=download&id=${fileId}` : null;
  const posterUrl = fileId ? getDriveThumbnailUrl(url, 800) : undefined;

  const resolvedKind = linkMeta?.kind || classified?.kind || 'website';
  const directVideoFile = !isDrive && resolvedKind === 'video' && /\.(mp4|webm|mov|m4v|ogg)(\?|#|$)/i.test(url);
  const isImage = resolvedKind === 'image';
  const directEmbedUrl =
    driveEmbedUrl ||
    classified?.embedUrl ||
    linkMeta?.embedUrl ||
    (!isDrive && linkMeta?.canIframe ? linkMeta.finalUrl : undefined);

  const downloadUrl = fileId ? `https://drive.google.com/uc?export=download&id=${fileId}` : undefined;
  const useNativeVideo = Boolean((isDrive && nativeDriveVideoUrl && !nativeVideoFailed) || directVideoFile);
  const canToggleCard = Boolean(directEmbedUrl && !useNativeVideo && !isImage && !isDrive);
  const isShowingCard = !useNativeVideo && !isImage && !(viewMode === 'embed' && directEmbedUrl);

  return (
    <div
      id="media-embed-modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Media preview'}
      className="fixed inset-0 bg-[#111111]/65 backdrop-blur-md z-50 flex items-center justify-center p-0 sm:p-6 cursor-pointer animate-in fade-in duration-200 select-none"
    >
      <div
        id="media-embed-card"
        onClick={(e) => e.stopPropagation()}
        className={`bg-bg-app border-0 text-text-primary rounded-none sm:rounded-[24px] shadow-[0_28px_70px_-16px_rgba(17,17,17,0.45)] w-full h-[100dvh] sm:h-auto sm:max-h-[92vh] overflow-hidden cursor-default flex flex-col animate-in zoom-in-95 duration-200 ${
          detectedPortrait ? 'sm:max-w-md' : isShowingCard ? 'sm:max-w-2xl' : 'sm:max-w-4xl'
        }`}
      >
        <div className="px-5 py-3.5 border-b border-border-default/60 flex items-center justify-between gap-3 bg-bg-surface shrink-0">
          <div className="min-w-0">
            <h3 className="font-semibold text-sm text-text-primary truncate">
              {title || linkMeta?.title || 'Preview'}
            </h3>
            {clientName && !clientName.includes('@') ? (
              <p className="text-[11px] text-text-secondary truncate mt-0.5">{clientName}</p>
            ) : linkMeta?.hostname ? (
              <p className="text-[11px] text-text-secondary truncate mt-0.5">{linkMeta.hostname}</p>
            ) : null}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canToggleCard && (
              <button
                type="button"
                onClick={() => setViewMode((prev) => (prev === 'embed' ? 'card' : 'embed'))}
                className="inline-flex items-center gap-1.5 h-8 px-3 bg-bg-app hover:bg-pill-hover-bg text-text-primary rounded-full text-xs font-medium transition-colors border-0 cursor-pointer"
                title={viewMode === 'embed' ? 'Show summary card' : 'Show live embed'}
              >
                {viewMode === 'embed' ? <LayoutPanelTop size={13} /> : <Globe size={13} />}
                <span className="hidden sm:inline">{viewMode === 'embed' ? 'Card' : 'Live'}</span>
              </button>
            )}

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
              title="Open link"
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
          className={`relative flex-1 sm:flex-initial flex items-center justify-center overflow-auto mx-auto w-full min-h-0 ${
            isShowingCard
              ? 'bg-bg-app p-4 sm:p-5'
              : detectedPortrait
                ? 'bg-[#0B0B0E] sm:aspect-[9/16] sm:max-h-[78vh]'
                : 'bg-[#0B0B0E] sm:aspect-video sm:max-h-[78vh]'
          }`}
        >
          {useNativeVideo ? (
            <video
              src={isDrive ? nativeDriveVideoUrl! : url}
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
          ) : isImage ? (
            <img
              src={url}
              alt={title || 'Image Preview'}
              className="w-full h-full object-contain bg-bg-app"
              referrerPolicy="no-referrer"
            />
          ) : viewMode === 'embed' && directEmbedUrl ? (
            <iframe
              src={directEmbedUrl}
              title={title || linkMeta?.title || 'Link Preview'}
              className="w-full h-full border-0 bg-white"
              allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <div className="w-full">
              <LinkPreviewCard url={url} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
