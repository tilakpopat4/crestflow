import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowDown, ArrowRight, MapPin, Clock, ExternalLink, Mail, Sparkles } from 'lucide-react';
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
  open: { label: 'Open for new projects', dot: '#2DD4A0' },
  limited: { label: 'Limited availability', dot: '#FFB020' },
  closed: { label: 'Not taking new clients', dot: '#71717A' },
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
      className="relative min-h-[88svh] flex flex-col justify-between px-4 sm:px-8 py-10 sm:py-14 overflow-hidden"
      style={{ backgroundColor: tokens.bg, color: tokens.text }}
    >
      <div className="relative z-10 max-w-5xl w-full mx-auto flex-1 flex flex-col justify-center py-6 space-y-7">
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="space-y-3.5 min-w-0"
        >
          <span
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium border"
            style={{ backgroundColor: tokens.surface, borderColor: tokens.border, color: tokens.text }}
          >
            <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: avail.dot }} aria-hidden="true" />
            {avail.label}
          </span>
          <h1
            className="text-5xl sm:text-7xl font-normal tracking-tight leading-[1.04]"
            style={{ fontFamily: '"DM Serif Display", Georgia, serif' }}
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
            className="text-xl sm:text-2xl font-semibold max-w-3xl leading-snug tracking-[-0.01em]"
          >
            {profile.headline}
          </motion.p>
        )}

        {profile.bio && (
          <p className="text-sm sm:text-base max-w-2xl leading-relaxed whitespace-pre-line" style={{ color: tokens.muted }}>
            {profile.bio}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm" style={{ color: tokens.muted }}>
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
          {profile.highlights.map((hl) => (
            <span
              key={hl}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border"
              style={{ backgroundColor: tokens.surface, borderColor: tokens.border, color: tokens.text }}
            >
              <Sparkles size={12} aria-hidden="true" />
              {hl}
            </span>
          ))}
        </div>

        {profile.services.length > 0 && (
          <div className="space-y-2">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.12em]" style={{ color: tokens.muted }}>
              Services
            </span>
            <div className="flex flex-wrap gap-2" aria-label="Services">
              {profile.services.map((svc, idx) => {
                const hasSamples = Boolean(
                  onSelectService && clickableServiceKeys?.has(normalizeServiceKey(svc.name)),
                );
                const priceText =
                  typeof svc.startingPriceInr === 'number' && svc.startingPriceInr > 0
                    ? `From ₹${svc.startingPriceInr.toLocaleString('en-IN')}`
                    : null;

                if (hasSamples && onSelectService) {
                  return (
                    <motion.button
                      key={svc.id || idx}
                      type="button"
                      onClick={() => onSelectService(svc.name)}
                      initial={reduced ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, delay: reduced ? 0 : Math.min(idx * 0.03, 0.2) }}
                      className="group inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold border transition-all duration-150 hover:-translate-y-0.5 shadow-[0_2px_10px_-3px_rgba(17,17,17,0.07)] hover:shadow-[0_8px_18px_-6px_rgba(17,17,17,0.14)] cursor-pointer whitespace-nowrap"
                      style={{ backgroundColor: tokens.bg, borderColor: tokens.border, color: tokens.text }}
                    >
                      <span>{svc.name}</span>
                      {priceText && (
                        <span className="text-[11px] font-mono tabular-nums font-normal" style={{ color: tokens.muted }}>
                          {priceText}
                        </span>
                      )}
                      <ArrowDown size={11} className="opacity-45 group-hover:opacity-100 transition-opacity" aria-hidden="true" />
                    </motion.button>
                  );
                }

                return (
                  <motion.span
                    key={svc.id || idx}
                    initial={reduced ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, delay: reduced ? 0 : Math.min(idx * 0.03, 0.2) }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold border whitespace-nowrap shadow-[0_2px_10px_-3px_rgba(17,17,17,0.05)]"
                    style={{ backgroundColor: tokens.bg, borderColor: tokens.border, color: tokens.text }}
                  >
                    <span>{svc.name}</span>
                    {priceText && (
                      <span className="text-[11px] font-mono tabular-nums font-normal" style={{ color: tokens.muted }}>
                        {priceText}
                      </span>
                    )}
                  </motion.span>
                );
              })}
            </div>
          </div>
        )}

        {profile.skills.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {profile.skills.map((skill) => (
              <span
                key={skill}
                className="px-3 py-1 rounded-full text-[11px] font-mono border"
                style={{ backgroundColor: tokens.surface, borderColor: tokens.border, color: tokens.muted }}
              >
                {skill}
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => onScrollTo('hire')}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-semibold transition-all hover:opacity-90 active:scale-[0.99] cursor-pointer border-0 shadow-[0_8px_22px_-6px_rgba(17,17,17,0.3)]"
            style={{ backgroundColor: accent, color: onAccent }}
          >
            <span>{profile.ctaLabel || 'Work with me'}</span>
            <ArrowRight size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onScrollTo('work')}
            className="px-5 py-3 rounded-full text-sm font-semibold border cursor-pointer transition-colors hover:bg-bg-surface-raised"
            style={{ backgroundColor: tokens.surface, borderColor: tokens.border, color: tokens.text }}
          >
            See my work
          </button>
          {profile.showContactButton && profile.publicContactEmail && (
            <a
              href={`mailto:${profile.publicContactEmail}`}
              className="inline-flex items-center gap-1.5 px-5 py-3 rounded-full text-sm font-medium border no-underline transition-colors"
              style={{ backgroundColor: tokens.surface, borderColor: tokens.border, color: tokens.text }}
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
              className="inline-flex items-center gap-1 text-xs font-medium px-3.5 py-2.5 rounded-full border no-underline transition-colors"
              style={{ backgroundColor: tokens.surface, borderColor: tokens.border, color: tokens.muted }}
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
