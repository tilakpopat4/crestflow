import React, { useEffect, useState } from 'react';
import { Copy, Check, QrCode, BarChart3, MessageCircle } from 'lucide-react';
import { User } from 'firebase/auth';
import QRCode from 'qrcode';
import { PortfolioWeeklyStatsBucket } from '../../types/portfolio';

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
  const [buckets, setBuckets] = useState<PortfolioWeeklyStatsBucket[]>([]);

  useEffect(() => {
    if (!portfolioUrl) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(portfolioUrl, { width: 160, margin: 1 }).then(setQrDataUrl).catch(() => {});
  }, [portfolioUrl]);

  useEffect(() => {
    let active = true;
    user.getIdToken()
      .then((tok) => fetch('/api/portfolio/stats', { headers: { Authorization: `Bearer ${tok}` } }))
      .then((r) => r.json())
      .then((j: { success?: boolean; buckets?: PortfolioWeeklyStatsBucket[] }) => {
        if (active && j.success && Array.isArray(j.buckets)) setBuckets(j.buckets);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  const handleCopy = () => {
    navigator.clipboard.writeText(portfolioUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const waShare = `https://wa.me/?text=${encodeURIComponent(`Hi! Here is my CrestFlow portfolio & project inquiry link (${freelancerName}): ${portfolioUrl}`)}`;
  const latest = buckets[0];

  return (
    <div className="p-4 rounded-xl bg-[#0B0B0E] border border-[#2A2A33] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#F7F7F8]">
          <QrCode size={16} /> Share &amp; Weekly Stats
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#1B1B22] border border-[#2A2A33] text-[#F7F7F8] cursor-pointer"
          >
            {copied ? <Check size={13} className="text-[#2DD4A0]" /> : <Copy size={13} />}
            {copied ? 'Copied' : 'Copy link'}
          </button>
          <a
            href={waShare}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#1B1B22] border border-[#2A2A33] text-[#F7F7F8]"
          >
            <MessageCircle size={13} /> WhatsApp
          </a>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        {qrDataUrl && <img src={qrDataUrl} alt="Portfolio QR code" className="w-24 h-24 rounded-lg bg-white p-1" />}
        <div className="space-y-1.5 text-xs text-[#A1A1AA]">
          <div className="flex items-center gap-1.5 text-[#F7F7F8] font-medium">
            <BarChart3 size={14} /> Cookie-free weekly activity
          </div>
          {latest ? (
            <p className="font-mono">
              {latest.weekKey}: <span className="text-[#F7F7F8]">{latest.views}</span> views •{' '}
              <span className="text-[#2DD4A0]">{latest.submissions}</span> requests
            </p>
          ) : (
            <p>No views recorded yet this week.</p>
          )}
          <p className="text-[11px] truncate max-w-xs font-mono">{portfolioUrl}</p>
        </div>
      </div>
    </div>
  );
};
