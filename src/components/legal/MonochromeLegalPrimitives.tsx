import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Mail, MapPin, Clock, ShieldCheck } from 'lucide-react';
import { FernlyMatteCard } from '../ui/fernly-matte';

export type LegalSupportingRoute = 'privacy' | 'terms' | 'refund' | 'cookies' | 'contact';

export function getLegalTheme(dark: boolean) {
  return dark
    ? {
        cardTone: 'dark' as const,
        softCard:
          'bg-[#1B1B23] text-[#FFFFFF] shadow-[0_0_0_1px_rgba(255,255,255,0.08)]',
        eyebrow:
          'bg-[#1B1B23] text-[#D4D4D8] shadow-[0_0_0_1px_rgba(255,255,255,0.09)]',
        title: 'text-[#FFFFFF]',
        heading: 'text-[#FFFFFF]',
        body: 'text-[#B4B4BE]',
        strong: 'text-[#FFFFFF]',
        muted: 'text-[#8E8E98]',
        divider: 'border-[#22222C]',
        badgeIndex: 'bg-[#23232F] text-[#FFFFFF]',
        link: 'text-[#FFFFFF] hover:text-[#D4D4D8]',
        label: 'text-[#E4E4E7]',
      }
    : {
        cardTone: 'white' as const,
        softCard: 'bg-[#F3F4F6] text-[#111111] cf-light-shadow-soft',
        eyebrow: 'bg-[#F3F4F6] text-[#52525B] cf-light-shadow-control',
        title: 'text-[#111111]',
        heading: 'text-[#111111]',
        body: 'text-[#52525B]',
        strong: 'text-[#111111]',
        muted: 'text-[#71717A]',
        divider: 'border-[#E4E4E7]',
        badgeIndex: 'bg-[#111111] text-[#FFFFFF]',
        link: 'text-[#111111] hover:text-[#52525B]',
        label: 'text-[#27272A]',
      };
}

export const LegalLink: React.FC<{
  href: string;
  route?: LegalSupportingRoute;
  onNavigate?: (route: LegalSupportingRoute) => void;
  dark?: boolean;
  children: React.ReactNode;
}> = ({ href, route, onNavigate, dark = false, children }) => {
  const t = getLegalTheme(dark);
  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!route || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    if (onNavigate) {
      onNavigate(route);
      return;
    }
    window.history.pushState({}, '', href);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  return (
    <a
      href={href}
      onClick={handleClick}
      className={`font-medium underline underline-offset-4 transition-colors duration-150 ${t.link}`}
    >
      {children}
    </a>
  );
};

export interface LegalHighlight {
  label: string;
  value: string;
}

export const LegalDocumentShell: React.FC<{
  eyebrow: string;
  title: string;
  subtitle: string;
  highlights?: readonly LegalHighlight[];
  dark?: boolean;
  embedded?: boolean;
  children: React.ReactNode;
}> = ({
  eyebrow,
  title,
  subtitle,
  highlights,
  dark = false,
  embedded = false,
  children,
}) => {
  const t = getLegalTheme(dark);
  const reduced = useReducedMotion();

  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className={embedded ? 'w-full' : 'w-full max-w-[57.5rem] mx-auto'}
    >
      <div className={embedded ? 'mb-6' : 'mb-8 sm:mb-10'}>
        <span
          className={`lt-font-sub inline-flex items-center rounded-full px-3.5 py-1 text-[0.6875rem] font-medium tracking-[0.06em] uppercase ${t.eyebrow}`}
        >
          {eyebrow}
        </span>
        <h1
          className={`lt-font-hero mt-4 text-[2.125rem] sm:text-[2.875rem] lg:text-[3.25rem] font-normal leading-[1.06] tracking-[-0.02em] ${t.title}`}
        >
          {title}
        </h1>
        <p className={`lt-font-sub mt-2.5 text-xs sm:text-sm leading-relaxed ${t.muted}`}>
          {subtitle}
        </p>

        {highlights && highlights.length > 0 && (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {highlights.map((item) => (
              <div key={item.label} className={`rounded-[1rem] px-4 py-3.5 ${t.softCard}`}>
                <p className={`text-[0.6875rem] font-medium uppercase tracking-[0.08em] ${t.muted}`}>
                  {item.label}
                </p>
                <p className={`mt-1 text-sm font-semibold ${t.strong}`}>{item.value}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {embedded ? (
        <div className="cf-legal-prose space-y-6">{children}</div>
      ) : (
        <FernlyMatteCard tone={t.cardTone} className="p-6 sm:p-10">
          <div className="cf-legal-prose space-y-7">{children}</div>
        </FernlyMatteCard>
      )}
    </motion.div>
  );
};

export const LegalSection: React.FC<{
  index: string;
  title: string;
  dark?: boolean;
  first?: boolean;
  children: React.ReactNode;
}> = ({ index, title, dark = false, first = false, children }) => {
  const t = getLegalTheme(dark);

  return (
    <section className={first ? '' : `pt-6 border-t ${t.divider}`}>
      <div className="flex items-start gap-3 mb-2.5">
        <span
          className={`lt-font-sub mt-0.5 inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[0.6875rem] font-semibold tabular-figures shrink-0 ${t.badgeIndex}`}
        >
          {index}
        </span>
        <h2 className={`lt-font-hero text-[1.375rem] sm:text-[1.5625rem] font-normal leading-tight tracking-[-0.01em] ${t.heading}`}>
          {title}
        </h2>
      </div>
      <div className={`pl-9 text-sm sm:text-[0.9375rem] leading-[1.7] ${t.body} space-y-2.5`}>
        {children}
      </div>
    </section>
  );
};

export const LegalGrievanceCard: React.FC<{
  dark?: boolean;
  onNavigate?: (route: LegalSupportingRoute) => void;
  singleColumn?: boolean;
  hideContactLink?: boolean;
}> = ({ dark = false, onNavigate, singleColumn = false, hideContactLink = false }) => {
  const t = getLegalTheme(dark);

  return (
    <div className={`rounded-[1rem] p-5 mt-3 space-y-3 ${t.softCard}`}>
      <div className={`grid grid-cols-1 ${singleColumn ? '' : 'sm:grid-cols-2'} gap-3 text-xs sm:text-sm`}>
        <div className="flex items-start gap-2.5">
          <ShieldCheck className={`size-4 shrink-0 mt-0.5 ${t.strong}`} aria-hidden="true" />
          <div>
            <p className={`text-[0.6875rem] uppercase tracking-[0.06em] ${t.muted}`}>Operator</p>
            <p className={`font-semibold ${t.strong}`}>CrestFlow · Tilak Popat Films</p>
          </div>
        </div>
        <div className="flex items-start gap-2.5">
          <Mail className={`size-4 shrink-0 mt-0.5 ${t.strong}`} aria-hidden="true" />
          <div>
            <p className={`text-[0.6875rem] uppercase tracking-[0.06em] ${t.muted}`}>Support Email</p>
            <a
              href="mailto:support.crestflow@gmail.com"
              className={`font-semibold underline underline-offset-4 ${t.link}`}
            >
              support.crestflow@gmail.com
            </a>
          </div>
        </div>
        <div className="flex items-start gap-2.5">
          <MapPin className={`size-4 shrink-0 mt-0.5 ${t.strong}`} aria-hidden="true" />
          <div>
            <p className={`text-[0.6875rem] uppercase tracking-[0.06em] ${t.muted}`}>Registered Address</p>
            <p className={`font-medium ${t.strong}`}>Uvarsad, Gandhinagar, Gujarat, INDIA</p>
          </div>
        </div>
        <div className="flex items-start gap-2.5">
          <Clock className={`size-4 shrink-0 mt-0.5 ${t.strong}`} aria-hidden="true" />
          <div>
            <p className={`text-[0.6875rem] uppercase tracking-[0.06em] ${t.muted}`}>Response Time</p>
            <p className={`font-medium ${t.strong}`}>24–48 working hours</p>
          </div>
        </div>
      </div>

      <p className={`text-xs pt-2 border-t ${t.divider} ${t.body}`}>
        <strong className={t.strong}>Grievance Redressal:</strong> All legal and privacy inquiries are handled directly by the Founder,{' '}
        <strong className={t.strong}>Tilak Popat</strong>.
        {!hideContactLink && (
          <>
            {' '}You may also write through our{' '}
            <LegalLink href="/contact" route="contact" onNavigate={onNavigate} dark={dark}>
              Contact Us page
            </LegalLink>
            .
          </>
        )}
      </p>
    </div>
  );
};
