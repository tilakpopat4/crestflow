import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowDown, MapPin, Clock, ExternalLink, Mail } from 'lucide-react';
import { PublicPortfolioProfile } from '../../types/portfolio';
import { PresetSurfaceTokens } from '../../shared/portfolioContrast';
import { formatYearsActive } from '../../shared/portfolioValidation';
import { sanitizeExternalHttpsUrl } from '../../shared/portfolioEmbeds';

interface PortfolioHeroProps {
  profile: PublicPortfolioProfile;
  tokens: PresetSurfaceTokens;
  accent: string;
  onAccent: string;
  onScrollTo: (id: 'work' | 'hire') => void;
}

const AVAILABILITY_LABELS: Record<PublicPortfolioProfile['availability'], { label: string; dot: string }> = {
  open: { label: 'Open for new projects', dot: '#2DD4A0' },
  limited: { label: 'Limited availability', dot: '#FFB020' },
  closed: { label: 'Not taking new clients', dot: '#F0607A' },
};

export const PortfolioHero: React.FC<PortfolioHeroProps> = ({
  profile,
  tokens,
  accent,
  onAccent,
  onScrollTo,
}) => {
  const reduced = useReducedMotion();
  const yearsText = formatYearsActive(profile.freelanceStartDate);
  const avail = AVAILABILITY_LABELS[profile.availability || 'open'];
  const coverUrl = profile.coverImageUrl ? sanitizeExternalHttpsUrl(profile.coverImageUrl) : null;
  const socials = Object.entries(profile.socialLinks || {})
    .map(([key, url]) => [key, url ? sanitizeExternalHttpsUrl(url) : null] as const)
    .filter((entry): entry is [string, string] => Boolean(entry[1]));

  return (
    <section
      aria-label="Freelancer profile"
      className="relative min-h-[100svh] flex flex-col justify-between px-4 sm:px-8 py-8 sm:py-12 overflow-hidden"
      style={{ backgroundColor: tokens.bg, color: tokens.text }}
    >
      {coverUrl ? (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-center opacity-20 pointer-events-none"
          style={{ backgroundImage: `url(${coverUrl})` }}
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{ background: `radial-gradient(circle at 80% 15%, ${accent}33, transparent 55%)` }}
        />
      )}

      <div className="relative z-10 max-w-5xl w-full mx-auto flex-1 flex flex-col justify-center py-6 space-y-6">
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="flex flex-wrap items-center gap-4"
        >
          {profile.photoURL && (
            <motion.img
              initial={reduced ? false : { opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.25 }}
              src={profile.photoURL}
              alt={profile.name}
              referrerPolicy="no-referrer"
              className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover border"
              style={{ borderColor: tokens.border }}
            />
          )}
          <div className="space-y-2 min-w-0">
            <span
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium border"
              style={{ backgroundColor: tokens.raised, borderColor: tokens.border, color: tokens.text }}
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: avail.dot }} aria-hidden="true" />
              {avail.label}
            </span>
            <h1
              className="text-4xl sm:text-6xl font-bold tracking-tight leading-[1.05]"
              style={{ fontFamily: tokens.displayFont }}
            >
              {profile.name}
            </h1>
            {profile.jobTitle && (
              <p className="text-base sm:text-xl font-medium" style={{ color: tokens.muted }}>
                {profile.jobTitle}
              </p>
            )}
          </div>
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
            {profile.services.map((svc, idx) => (
              <motion.span
                key={svc.id || idx}
                initial={reduced ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: reduced ? 0 : Math.min(idx * 0.03, 0.2) }}
                className="px-3 py-1.5 rounded-lg text-xs font-medium border"
                style={{ backgroundColor: tokens.surface, borderColor: tokens.border }}
              >
                {svc.name}
                {typeof svc.startingPriceInr === 'number' && svc.startingPriceInr > 0
                  ? ` • Starting from ₹${svc.startingPriceInr.toLocaleString('en-IN')}`
                  : ''}
              </motion.span>
            ))}
          </div>
        )}

        {(profile.skills.length > 0 || profile.highlights.length > 0) && (
          <div className="flex flex-wrap gap-2">
            {profile.skills.map((skill) => (
              <span
                key={skill}
                className="px-2.5 py-1 rounded text-xs font-mono border"
                style={{ backgroundColor: tokens.raised, borderColor: tokens.border, color: tokens.muted }}
              >
                {skill}
              </span>
            ))}
            {profile.highlights.map((hl) => (
              <span
                key={hl}
                className="px-2.5 py-1 rounded text-xs font-medium border"
                style={{ backgroundColor: tokens.raised, borderColor: accent, color: tokens.text }}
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
            className="px-5 py-3 rounded-lg text-sm font-semibold border cursor-pointer"
            style={{ backgroundColor: tokens.raised, borderColor: tokens.border, color: tokens.text }}
          >
            See my work
          </button>
          {profile.showContactButton && profile.publicContactEmail && (
            <a
              href={`mailto:${profile.publicContactEmail}`}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-lg text-sm font-medium border"
              style={{ borderColor: tokens.border, color: tokens.text }}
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
              className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded border"
              style={{ borderColor: tokens.border, color: tokens.muted }}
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
