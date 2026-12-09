import React, { useCallback, useEffect, useState } from 'react';
import { Copy, Check, QrCode, BarChart3, MessageCircle, Eye, RefreshCw } from 'lucide-react';
import { User } from 'firebase/auth';
import QRCode from 'qrcode';
import { PortfolioStatsSummary } from '../../types/portfolio';
import { loadOwnerPortfolioStats, summarizePortfolioStats } from '../../lib/portfolioStats';

interface PortfolioSharePanelProps {
  user: User;
  portfolioUrl: string;
  freelancerName: string;
}

export const PortfolioSharePanel: React.FC<PortfolioSharePanelProps> = ({
  user,
  portfolioUrl,
  freelancerName,
}) => {
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [stats, setStats] = useState<PortfolioStatsSummary>(() => summarizePortfolioStats([]));
  const [loadingStats, setLoadingStats] = useState(true);
  const [refreshingStats, setRefreshingStats] = useState(false);

  useEffect(() => {
    if (!portfolioUrl) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(portfolioUrl, { width: 160, margin: 1 }).then(setQrDataUrl).catch(() => {});
  }, [portfolioUrl]);

  const fetchStats = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshingStats(true);
      try {
        const next = await loadOwnerPortfolioStats(user);
        setStats(next);
      } finally {
        setLoadingStats(false);
        setRefreshingStats(false);
      }
    },
    [user],
  );

  useEffect(() => {
    let active = true;
    setLoadingStats(true);
    loadOwnerPortfolioStats(user)
      .then((next) => {
        if (active) setStats(next);
      })
      .finally(() => {
        if (active) setLoadingStats(false);
      });

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void fetchStats(false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [user, fetchStats]);

  const handleCopy = () => {
    navigator.clipboard.writeText(portfolioUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const waShare = `https://wa.me/?text=${encodeURIComponent(`Hi! Here is my CrestFlow portfolio & project inquiry link (${freelancerName}): ${portfolioUrl}`)}`;

  return (
    <div className="p-4 rounded-xl bg-bg-app border border-border-default space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
          <QrCode size={16} /> Share &amp; Portfolio Visits
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchStats(true)}
            disabled={refreshingStats}
            aria-label="Refresh portfolio visits"
            title="Refresh visits"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-bg-surface-raised border border-border-default text-text-primary cursor-pointer disabled:opacity-60"
          >
            <RefreshCw size={13} className={refreshingStats ? 'animate-spin' : ''} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-bg-surface-raised border border-border-default text-text-primary cursor-pointer"
          >
            {copied ? <Check size={13} className="text-text-primary" /> : <Copy size={13} />}
            {copied ? 'Copied' : 'Copy link'}
          </button>
          <a
            href={waShare}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-bg-surface-raised border border-border-default text-text-primary"
          >
            <MessageCircle size={13} /> WhatsApp
          </a>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        {qrDataUrl && <img src={qrDataUrl} alt="Portfolio QR code" className="w-24 h-24 rounded-lg shrink-0" />}
        <div className="flex-1 min-w-[220px] space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 text-text-primary font-medium">
              <BarChart3 size={14} /> Cookie-free portfolio activity
            </span>
            <span className="text-[11px] font-mono text-text-secondary tabular-nums">
              {stats.currentWeekKey}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="px-3 py-2 rounded-lg bg-bg-surface border border-border-default">
              <div className="flex items-center gap-1 text-[11px] text-text-secondary">
                <Eye size={12} /> Total visits
              </div>
              <div className="mt-0.5 text-lg font-semibold font-mono tabular-nums text-text-primary">
                {loadingStats ? '—' : stats.totalViews.toLocaleString()}
              </div>
            </div>

            <div className="px-3 py-2 rounded-lg bg-bg-surface border border-border-default">
              <div className="text-[11px] text-text-secondary">This week</div>
              <div className="mt-0.5 text-lg font-semibold font-mono tabular-nums text-text-primary">
                {loadingStats ? '—' : stats.thisWeekViews.toLocaleString()}
              </div>
            </div>

            <div className="px-3 py-2 rounded-lg bg-bg-surface border border-border-default">
              <div className="text-[11px] text-text-secondary">Requests</div>
              <div className="mt-0.5 text-lg font-semibold font-mono tabular-nums text-text-primary">
                {loadingStats ? '—' : stats.totalSubmissions.toLocaleString()}
              </div>
            </div>
          </div>

          <p className="text-[11px] truncate max-w-full font-mono text-text-secondary">{portfolioUrl}</p>
        </div>
      </div>
    </div>
  );
};
