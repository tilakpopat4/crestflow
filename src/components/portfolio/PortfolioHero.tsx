import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowDown, MapPin, Clock, ExternalLink, Mail } from 'lucide-react';
import { PublicPortfolioProfile } from '../../types/portfolio';
import { PresetSurfaceTokens } from '../../shared/portfolioContrast';
import { formatYearsActive } from '../../shared/portfolioValidation';
import { sanitizeExternalHttpsUrl } from '../../shared/portfolioEmbeds';
import { normalizeServiceKey } from '../../shared/portfolioServiceTabs';

interface PortfolioHeroProps {
  profile: PublicPortfolioProfile;
  tokens: PresetSurfaceTokens;
  accent: string;
  onAccent: string;
  onScrollTo: (id: 'work' | 'hire') => void;
  clickableServiceKeys?: Set<string>;
  onSelectService?: (serviceName: string) => void;
}

const AVAILABILITY_LABELS: Record<PublicPortfolioProfile['availability'], { label: string; dot: string }> = {
  open: { label: 'Open for new projects', dot: '#F1F1F1' },
  limited: { label: 'Limited availability', dot: '#F1F1F1' },
  closed: { label: 'Not taking new clients', dot: '#E1002D' },
};

export const PortfolioHero: React.FC<PortfolioHeroProps> = ({
  profile,
  tokens,
  accent,
  onAccent,
  onScrollTo,
  clickableServiceKeys,
  onSelectService,
}) => {
  const reduced = useReducedMotion();
  const yearsText = formatYearsActive(profile.freelanceStartDate);
  const avail = AVAILABILITY_LABELS[profile.availability || 'open'];
  const socials = Object.entries(profile.socialLinks || {})
    .map(([key, url]) => [key, url ? sanitizeExternalHttpsUrl(url) : null] as const)
    .filter((entry): entry is [string, string] => Boolean(entry[1]));

  return (
    <section
      aria-label="Freelancer profile"
      className="relative min-h-[100svh] flex flex-col justify-between px-4 sm:px-8 py-8 sm:py-12 overflow-hidden"
      style={{ backgroundColor: tokens.bg, color: tokens.text }}
    >
      <div className="relative z-10 max-w-5xl w-full mx-auto flex-1 flex flex-col justify-center py-6 space-y-6">
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="space-y-3 min-w-0"
        >
          <span
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium"
            style={{ backgroundColor: tokens.raised, color: tokens.text }}
          >
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: avail.dot }} aria-hidden="true" />
            {avail.label}
          </span>
          <h1
            className="text-5xl sm:text-7xl font-normal uppercase tracking-[0.04em] leading-[0.95]"
            style={{ fontFamily: '"Bebas Neue", "Inter", sans-serif' }}
          >
            {profile.name}
          </h1>
          {profile.jobTitle && (
            <p className="text-base sm:text-xl font-medium" style={{ color: tokens.muted }}>
              {profile.jobTitle}
            </p>
          )}
        </motion.div>

        {profile.headline && (
          <motion.p
            initial={reduced ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: reduced ? 0 : 0.05 }}
            className="text-xl sm:text-2xl font-semibold max-w-3xl leading-snug"
          >
            {profile.headline}
          </motion.p>
        )}

        {profile.bio && (
          <p className="text-sm sm:text-base max-w-2xl leading-relaxed whitespace-pre-line" style={{ color: tokens.muted }}>
            {profile.bio}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm" style={{ color: tokens.muted }}>
          {profile.location && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin size={14} aria-hidden="true" /> {profile.location}
            </span>
          )}
          {yearsText && (
            <span className="inline-flex items-center gap-1.5">
              <Clock size={14} aria-hidden="true" /> {yearsText}
            </span>
          )}
        </div>

        {profile.services.length > 0 && (
          <div className="flex flex-wrap gap-2" aria-label="Services">
            {profile.services.map((svc, idx) => {
              const hasSamples = Boolean(
                onSelectService && clickableServiceKeys?.has(normalizeServiceKey(svc.name)),
              );
              const labelText = `${svc.name}${
                typeof svc.startingPriceInr === 'number' && svc.startingPriceInr > 0
                  ? ` · Starting from ₹${svc.startingPriceInr.toLocaleString('en-IN')}`
                  : ''
              }`;

              if (hasSamples && onSelectService) {
                return (
                  <motion.button
                    key={svc.id || idx}
                    type="button"
                    onClick={() => onSelectService(svc.name)}
                    initial={reduced ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, delay: reduced ? 0 : Math.min(idx * 0.03, 0.2) }}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap"
                    style={{ backgroundColor: tokens.raised, borderColor: tokens.border, color: tokens.text }}
                  >
                    {labelText}
                  </motion.button>
                );
              }

              return (
                <motion.span
                  key={svc.id || idx}
                  initial={reduced ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: reduced ? 0 : Math.min(idx * 0.03, 0.2) }}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap"
                  style={{ backgroundColor: tokens.raised, color: tokens.text }}
                >
                  {labelText}
                </motion.span>
              );
            })}
          </div>
        )}

        {(profile.skills.length > 0 || profile.highlights.length > 0) && (
          <div className="flex flex-wrap gap-2">
            {profile.skills.map((skill) => (
              <span
                key={skill}
                className="px-2.5 py-1 rounded text-xs font-mono"
                style={{ backgroundColor: tokens.raised, color: tokens.muted }}
              >
                {skill}
              </span>
            ))}
            {profile.highlights.map((hl) => (
              <span
                key={hl}
                className="px-2.5 py-1 rounded text-xs font-medium"
                style={{ backgroundColor: tokens.raised, color: tokens.text }}
              >
                {hl}
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onScrollTo('hire')}
            className="px-5 py-3 rounded-lg text-sm font-semibold transition-transform active:scale-[0.99] cursor-pointer border-0"
            style={{ backgroundColor: accent, color: onAccent }}
          >
            {profile.ctaLabel || 'Work with me'}
          </button>
          <button
            type="button"
            onClick={() => onScrollTo('work')}
            className="px-5 py-3 rounded-lg text-sm font-semibold border-0 cursor-pointer"
            style={{ backgroundColor: tokens.raised, color: tokens.text }}
          >
            See my work
          </button>
          {profile.showContactButton && profile.publicContactEmail && (
            <a
              href={`mailto:${profile.publicContactEmail}`}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-lg text-sm font-medium"
              style={{ backgroundColor: tokens.raised, color: tokens.text }}
            >
              <Mail size={14} /> Contact
            </a>
          )}
          {socials.map(([key, url]) => (
            <a
              key={key}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded"
              style={{ backgroundColor: tokens.raised, color: tokens.muted }}
            >
              <span className="capitalize">{key}</span>
              <ExternalLink size={12} aria-hidden="true" />
            </a>
          ))}
        </div>
      </div>

      <div className="relative z-10 flex justify-center pt-2">
        <button
          type="button"
          onClick={() => onScrollTo('work')}
          aria-label="Scroll to sample works"
          className="inline-flex items-center gap-1.5 text-xs bg-transparent border-0 cursor-pointer"
          style={{ color: tokens.muted }}
        >
          <span>Scroll to explore</span>
          <ArrowDown size={14} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
};
