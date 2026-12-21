import React, { useEffect, useState } from 'react';
import {
  ExternalLink,
  FileText,
  FileSpreadsheet,
  Presentation,
  Globe,
  Image as ImageIcon,
  Video,
  Code2,
  Palette,
  Eye,
} from 'lucide-react';
import { useLinkPreview } from '../hooks/useLinkPreview';
import type { LinkPreviewKind } from '../shared/linkPreview';

interface LinkPreviewCardProps {
  url: string;
  compact?: boolean;
  onOpenModal?: () => void;
}

const KIND_META: Record<LinkPreviewKind, { label: string; Icon: React.FC<{ size?: number; className?: string }> }> = {
  video: { label: 'Video', Icon: Video },
  image: { label: 'Image', Icon: ImageIcon },
  pdf: { label: 'PDF Document', Icon: FileText },
  doc: { label: 'Document', Icon: FileText },
  sheet: { label: 'Spreadsheet', Icon: FileSpreadsheet },
  slide: { label: 'Presentation', Icon: Presentation },
  design: { label: 'Design File', Icon: Palette },
  code: { label: 'Repository', Icon: Code2 },
  website: { label: 'Website', Icon: Globe },
};

/**
 * Studio-grade link preview card for websites, documents, PDFs, and media URLs.
 */
export function LinkPreviewCard({ url, compact = false, onOpenModal }: LinkPreviewCardProps) {
  const { data, loading, isValidUrl } = useLinkPreview(url, Boolean(url));
  const [faviconFailed, setFaviconFailed] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setFaviconFailed(false);
    setImageFailed(false);
  }, [url, data?.favicon, data?.image]);

  if (!isValidUrl) return null;

  if (loading && !data) {
    return (
      <div className="rounded-xl bg-bg-surface border border-border-default p-3 animate-pulse flex items-center gap-3">
        <div className="w-12 h-12 rounded-lg bg-bg-surface-raised shrink-0" />
        <div className="flex-1 min-w-0 space-y-2">
          <div className="h-3 w-1/3 rounded bg-bg-surface-raised" />
          <div className="h-2.5 w-3/4 rounded bg-bg-surface-raised" />
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { label, Icon } = KIND_META[data.kind] || KIND_META.website;
  const proxiedImage = data.image ? `/api/link-preview/image?url=${encodeURIComponent(data.image)}` : undefined;
  const proxiedFavicon = data.favicon ? `/api/link-preview/image?url=${encodeURIComponent(data.favicon)}` : undefined;

  if (compact) {
    return (
      <div className="rounded-xl bg-bg-surface border border-border-default overflow-hidden flex items-stretch gap-3 p-2.5 transition-colors hover:border-border-default">
        {proxiedImage && !imageFailed ? (
          <img
            src={proxiedImage}
            alt={data.title}
            onError={() => setImageFailed(true)}
            className="w-16 h-14 rounded-lg object-cover bg-bg-app shrink-0 border border-border-default/60"
            loading="lazy"
          />
        ) : (
          <div className="w-14 h-14 rounded-lg bg-bg-surface-raised border border-border-default/60 flex items-center justify-center shrink-0 text-text-secondary">
            <Icon size={20} />
          </div>
        )}

        <div className="min-w-0 flex-1 flex flex-col justify-center">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-text-secondary">
            {proxiedFavicon && !faviconFailed ? (
              <img
                src={proxiedFavicon}
                alt=""
                onError={() => setFaviconFailed(true)}
                className="w-3.5 h-3.5 rounded-sm shrink-0"
              />
            ) : (
              <Icon size={12} className="shrink-0" />
            )}
            <span className="truncate">{data.siteName || data.hostname}</span>
            <span>·</span>
            <span className="shrink-0">{label}</span>
          </div>
          <div className="text-xs font-semibold text-text-primary truncate mt-0.5">
            {data.title}
          </div>
          <div className="text-[11px] text-text-secondary truncate">
            {data.description}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenModal && (
            <button
              type="button"
              onClick={onOpenModal}
              className="h-7 px-2.5 rounded-lg bg-bg-surface-raised hover:bg-pill-hover-bg text-text-primary text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer border border-border-default transition-colors"
              title="Preview inside workspace"
            >
              <Eye size={12} />
              <span>Preview</span>
            </button>
          )}
          <a
            href={data.finalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="h-7 w-7 rounded-lg bg-bg-surface-raised hover:bg-pill-hover-bg text-text-secondary hover:text-text-primary inline-flex items-center justify-center border border-border-default transition-colors"
            title="Open in new tab"
          >
            <ExternalLink size={12} />
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full rounded-2xl bg-bg-surface border border-border-default overflow-hidden shadow-sm text-left flex flex-col sm:flex-row items-stretch">
      {proxiedImage && !imageFailed && (
        <div className="sm:w-[220px] md:w-[240px] min-h-[180px] shrink-0 bg-[#141418] border-b sm:border-b-0 sm:border-r border-border-default overflow-hidden">
          <img
            src={proxiedImage}
            alt={data.title}
            onError={() => setImageFailed(true)}
            className="w-full h-full object-cover block"
          />
        </div>
      )}

      <div className="flex-1 min-w-0 p-5 sm:p-6 flex flex-col justify-between gap-4">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {proxiedFavicon && !faviconFailed ? (
                <img
                  src={proxiedFavicon}
                  alt=""
                  onError={() => setFaviconFailed(true)}
                  className="w-4 h-4 rounded-sm shrink-0"
                />
              ) : (
                <Icon size={15} className="text-text-secondary shrink-0" />
              )}
              <span className="text-xs font-medium text-text-secondary truncate">
                {data.hostname}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-bg-surface-raised text-[10px] font-semibold uppercase tracking-wider text-text-secondary shrink-0 border-0">
              <Icon size={11} />
              {label}
            </span>
          </div>

          <div className="space-y-1.5">
            <h4 className="text-base font-semibold text-text-primary leading-snug line-clamp-2">
              {data.title}
            </h4>
            {data.description && (
              <p className="text-xs text-text-secondary leading-relaxed line-clamp-3">
                {data.description}
              </p>
            )}
          </div>
        </div>

        <div className="pt-3 flex items-center justify-between gap-3 border-t border-border-default/70">
          <span className="text-[11px] font-mono text-text-secondary truncate">
            {data.finalUrl}
          </span>
          <a
            href={data.finalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#111111] text-[#FFFFFF] no-underline text-xs font-semibold shrink-0 hover:bg-[#27272A] transition-colors"
          >
            <span>Open {label}</span>
            <ExternalLink size={13} />
          </a>
        </div>
      </div>
    </div>
  );
}

export default LinkPreviewCard;
