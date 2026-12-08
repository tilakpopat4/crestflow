import React from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { buildPortfolioUrl, validatePortfolioUsername } from '../../shared/portfolioValidation';
import { SITE_URL } from '../../lib/siteConfig';

interface PortfolioUsernameFieldProps {
  value: string;
  savedHandle?: string;
  onChange: (nextUsername: string) => void;
  disabled?: boolean;
}

/**
 * Editable portfolio URL username input with live https://crestflow.space/portfolio/<username>
 * preview and strict lowercase alphanumeric validation (no punctuation).
 */
export const PortfolioUsernameField: React.FC<PortfolioUsernameFieldProps> = ({
  value,
  savedHandle,
  onChange,
  disabled = false,
}) => {
  const check = validatePortfolioUsername(value);
  const previewUrl = check.valid ? buildPortfolioUrl(check.handle, SITE_URL) : '';
  const hasChanged = Boolean(savedHandle && check.valid && check.handle !== savedHandle);
  const hostPrefix = `${SITE_URL.replace(/^https?:\/\//, '').replace(/\/+$/, '')}/portfolio/`;

  return (
    <div className="space-y-1.5">
      <label htmlFor="portfolio-username-input" className="block text-xs font-semibold text-text-secondary">
        Portfolio URL *
      </label>
      <div
        className={`flex items-center rounded-lg bg-input-bg border overflow-hidden transition-colors ${
          value && !check.valid
            ? 'border-input-border-error'
            : 'border-input-border focus-within:border-input-border-focus'
        }`}
      >
        <span className="pl-3 pr-1 py-2 text-xs sm:text-sm font-mono text-text-secondary select-none shrink-0">
          {hostPrefix}
        </span>
        <input
          id="portfolio-username-input"
          type="text"
          value={value}
          disabled={disabled}
          maxLength={30}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="yourname"
          onChange={(e) => onChange(e.target.value.toLowerCase())}
          className="flex-1 min-w-0 pr-3 py-2 bg-transparent border-0 text-sm font-mono text-input-fg placeholder:text-input-placeholder focus:outline-none"
        />
      </div>

      {!check.valid ? (
        <p className="flex items-start gap-1.5 text-xs text-accent-critical">
          <AlertCircle size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
          <span>{check.error}</span>
        </p>
      ) : (
        <div className="space-y-0.5">
          <p className="flex items-center gap-1.5 text-xs text-text-secondary">
            <CheckCircle2 size={13} className="shrink-0 text-text-primary" aria-hidden="true" />
            <span className="truncate font-mono">{previewUrl}</span>
          </p>
          {hasChanged && (
            <p className="text-[11px] text-text-secondary">
              Saving updates your portfolio link, QR code, and profile username.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
