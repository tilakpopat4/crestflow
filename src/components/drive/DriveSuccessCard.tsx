import React, { useState } from 'react';
import { CheckCircle2, Copy, Check, ExternalLink, Folder } from 'lucide-react';
import { GoogleDriveUploadResult } from '../../lib/driveService';

interface DriveSuccessCardProps {
  results: GoogleDriveUploadResult[];
  onClose: () => void;
}

export const DriveSuccessCard: React.FC<DriveSuccessCardProps> = ({ results, onClose }) => {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  const handleCopyOne = (link: string, idx: number) => {
    navigator.clipboard.writeText(link);
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const handleCopyAll = () => {
    const allLinks = results.map((r) => `${r.name}: ${r.webViewLink}`).join('\n');
    navigator.clipboard.writeText(allLinks);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2000);
  };

  const firstLink = results[0]?.webViewLink;

  return (
    <div className="bg-bg-surface-raised border border-border-default rounded-xl p-5 space-y-4 text-left">
      <div className="flex items-center gap-2.5 text-text-primary">
        <CheckCircle2 size={20} className="text-text-primary shrink-0" />
        <div>
          <div className="font-bold text-sm">
            {results.length === 1 ? 'Upload Successful!' : `${results.length} Files Uploaded Successfully!`}
          </div>
          <div className="text-xs text-text-secondary flex items-center gap-1.5 mt-0.5">
            <Folder size={12} className="text-text-secondary" />
            <span>Saved to your Google Drive in <strong>"Work Logs"</strong> folder</span>
          </div>
        </div>
      </div>

      <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
        {results.map((res, i) => (
          <div
            key={res.fileId || i}
            className="bg-bg-surface p-2.5 rounded-lg border border-border-default flex items-center justify-between gap-2"
          >
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-text-primary truncate">{res.name}</div>
              <div className="text-[11px] font-mono text-text-secondary truncate">{res.webViewLink}</div>
            </div>
            <button
              type="button"
              onClick={() => handleCopyOne(res.webViewLink, i)}
              className="px-2 py-1 bg-bg-surface-raised hover:bg-bg-surface-raised text-text-primary rounded text-xs font-semibold shrink-0 transition-colors flex items-center gap-1 cursor-pointer border border-border-default"
            >
              {copiedIndex === i ? <Check size={12} className="text-text-primary" /> : <Copy size={12} />}
              <span>{copiedIndex === i ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 pt-2 border-t border-border-default">
        {results.length > 1 && (
          <button
            type="button"
            onClick={handleCopyAll}
            className="flex-1 py-2 bg-bg-surface-raised hover:bg-bg-surface-raised text-text-primary rounded-lg text-xs font-semibold transition-colors border border-border-default flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {copiedAll ? <Check size={13} className="text-text-primary" /> : <Copy size={13} />}
            <span>{copiedAll ? 'All Copied' : 'Copy All Links'}</span>
          </button>
        )}
        {firstLink && (
          <a
            href={firstLink}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 py-2 bg-bg-surface-raised hover:bg-bg-surface-raised text-text-primary rounded-lg text-xs font-semibold text-center transition-colors border border-border-default flex items-center justify-center gap-1.5 no-underline"
          >
            <ExternalLink size={13} />
            <span>Open in Drive</span>
          </a>
        )}
        <button
          type="button"
          onClick={onClose}
          className="flex-1 py-2 bg-btn-critical-bg hover:bg-btn-critical-bg text-text-primary rounded-lg text-xs font-semibold transition-colors border-0 cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
};
