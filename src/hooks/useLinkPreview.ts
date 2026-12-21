import { useEffect, useState } from 'react';
import { classifyLinkTarget, type LinkPreviewMetadata, parseSafePublicUrl } from '../shared/linkPreview';

const previewCache = new Map<string, LinkPreviewMetadata>();

/**
 * Fetches and caches SSRF-safe OpenGraph / document metadata for a public URL.
 */
export function useLinkPreview(rawUrl: string | null | undefined, enabled = true) {
  const parsed = rawUrl ? parseSafePublicUrl(rawUrl) : null;
  const normalizedUrl = parsed ? parsed.toString() : null;

  const [data, setData] = useState<LinkPreviewMetadata | null>(() =>
    normalizedUrl ? previewCache.get(normalizedUrl) || null : null,
  );
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    if (!enabled || !normalizedUrl) {
      setData(null);
      setLoading(false);
      return;
    }

    const cached = previewCache.get(normalizedUrl);
    if (cached) {
      setData(cached);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);

    fetch(`/api/link-preview?url=${encodeURIComponent(normalizedUrl)}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Preview unavailable'))))
      .then((json: { preview?: LinkPreviewMetadata }) => {
        if (!active) return;
        if (json?.preview) {
          previewCache.set(normalizedUrl, json.preview);
          setData(json.preview);
        }
      })
      .catch(() => {
        if (!active) return;
        const fallback = classifyLinkTarget(normalizedUrl);
        const host = parsed?.hostname.replace(/^www\./i, '') || 'link';
        const synth: LinkPreviewMetadata = {
          url: normalizedUrl,
          finalUrl: normalizedUrl,
          hostname: host,
          siteName: fallback.siteName,
          title: host,
          description: normalizedUrl,
          favicon: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`,
          kind: fallback.kind,
          embedUrl: fallback.embedUrl,
          canIframe: Boolean(fallback.embedUrl),
        };
        setData(synth);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [enabled, normalizedUrl]);

  return { data, loading, isValidUrl: Boolean(normalizedUrl) };
}
