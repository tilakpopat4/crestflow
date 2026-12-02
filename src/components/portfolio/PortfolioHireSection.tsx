import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Lock } from 'lucide-react';
import { PublicPortfolioProfile } from '../../types/portfolio';
import { PresetSurfaceTokens } from '../../shared/portfolioContrast';

interface PortfolioHireSectionProps {
  profile: PublicPortfolioProfile;
  acceptingRequests: boolean;
  tokens: PresetSurfaceTokens;
  accent: string;
  onAccent: string;
}

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: { sitekey: string; callback: (token: string) => void }) => string;
      reset: (id?: string) => void;
    };
  }
}

export const PortfolioHireSection: React.FC<PortfolioHireSectionProps> = ({
  profile,
  acceptingRequests,
  tokens,
  accent,
  onAccent,
}) => {
  const firstName = (profile.name || 'Creator').split(/\s+/)[0];
  const replyWindow = profile.responseTimeText || 'within 24 hours';
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined;

  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [serviceType, setServiceType] = useState(profile.services[0]?.name || '');
  const [budgetRange, setBudgetRange] = useState('');
  const [timeline, setTimeline] = useState('');
  const [projectDetails, setProjectDetails] = useState('');
  const [referenceLinks, setReferenceLinks] = useState('');
  const [consentGiven, setConsentGiven] = useState(false);
  const [websiteTrap, setWebsiteTrap] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const widgetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!siteKey || !widgetRef.current || !acceptingRequests) return;
    let mounted = true;
    const renderWidget = () => {
      if (mounted && window.turnstile && widgetRef.current) {
        widgetRef.current.innerHTML = '';
        window.turnstile.render(widgetRef.current, {
          sitekey: siteKey,
          callback: (tok) => setTurnstileToken(tok),
        });
      }
    };
    if (window.turnstile) {
      renderWidget();
    } else {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.onload = renderWidget;
      document.head.appendChild(script);
    }
    return () => {
      mounted = false;
    };
  }, [siteKey, acceptingRequests]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!consentGiven) {
      setErrorMsg('Please confirm the consent checkbox before submitting.');
      return;
    }
    if (siteKey && !turnstileToken) {
      setErrorMsg('Please complete the verification check.');
      return;
    }
    setSubmitting(true);
    try {
      const targetId = profile.portfolioId || profile.username;
      const res = await fetch(`/api/public/portfolio/${encodeURIComponent(targetId)}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contactName,
          contactEmail,
          contactPhone,
          serviceType,
          budgetRange,
          timeline,
          projectDetails,
          referenceLinks,
          consentGiven,
          websiteTrap,
          turnstileToken,
        }),
      });
      const json = (await res.json()) as { success?: boolean; error?: string };
      if (!res.ok || !json.success) {
        setErrorMsg(json.error || 'Could not submit your request. Please check your details.');
      } else {
        setSubmitted(true);
      }
    } catch {
      setErrorMsg('Network error while submitting. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle = {
    backgroundColor: tokens.raised,
    borderColor: tokens.border,
    color: tokens.text,
    ['--tw-ring-color' as string]: accent,
  };

  return (
    <section id="hire" aria-labelledby="hire-heading" className="py-16 px-4 sm:px-8 border-t" style={{ borderColor: tokens.border }}>
      <div className="max-w-2xl mx-auto rounded-2xl border p-6 sm:p-8 space-y-6" style={{ backgroundColor: tokens.surface, borderColor: tokens.border }}>
        <div>
          <h2 id="hire-heading" className="text-2xl sm:text-3xl font-bold tracking-tight" style={{ fontFamily: tokens.displayFont }}>
            Let&apos;s work together
          </h2>
          <p className="text-sm mt-1" style={{ color: tokens.muted }}>
            {firstName} will reply {replyWindow}.
          </p>
        </div>

        {!acceptingRequests ? (
          <div className="rounded-xl p-6 border text-center space-y-2" style={{ backgroundColor: tokens.raised, borderColor: tokens.border }}>
            <Lock size={20} className="mx-auto" style={{ color: tokens.muted }} aria-hidden="true" />
            <p className="text-sm font-semibold">Not accepting new requests right now</p>
            <p className="text-xs" style={{ color: tokens.muted }}>
              Please check back later or use the portfolio links above.
            </p>
          </div>
        ) : submitted ? (
          <div className="rounded-xl p-6 border space-y-3" style={{ backgroundColor: tokens.raised, borderColor: accent }}>
            <div className="flex items-center gap-2 text-sm font-semibold">
              <CheckCircle2 size={18} style={{ color: '#F1F1F1' }} aria-hidden="true" />
              Request received
            </div>
            <p className="text-sm" style={{ color: tokens.muted }}>
              Thanks, {contactName}. Your brief has been sent to {profile.name}, who typically replies {replyWindow}.
            </p>
            <button
              type="button"
              onClick={() => {
                setSubmitted(false);
                setProjectDetails('');
              }}
              className="text-xs font-semibold underline bg-transparent border-0 cursor-pointer p-0"
              style={{ color: accent }}
            >
              Send another request
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={websiteTrap}
              onChange={(e) => setWebsiteTrap(e.target.value)}
              className="hidden"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="hire-name" className="block text-xs font-semibold mb-1.5">Your name *</label>
                <input id="hire-name" type="text" required value={contactName} onChange={(e) => setContactName(e.target.value)} className="w-full px-3 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2" style={inputStyle} />
              </div>
              <div>
                <label htmlFor="hire-email" className="block text-xs font-semibold mb-1.5">Email *</label>
                <input id="hire-email" type="email" required value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} className="w-full px-3 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2" style={inputStyle} />
              </div>
              <div>
                <label htmlFor="hire-phone" className="block text-xs font-semibold mb-1.5">WhatsApp / Phone (optional)</label>
                <input id="hire-phone" type="tel" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} className="w-full px-3 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2" style={inputStyle} />
              </div>
              <div>
                <label htmlFor="hire-service" className="block text-xs font-semibold mb-1.5">Project type</label>
                {profile.services.length > 0 ? (
                  <select id="hire-service" value={serviceType} onChange={(e) => setServiceType(e.target.value)} className="w-full px-3 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2" style={inputStyle}>
                    {profile.services.map((s) => (
                      <option key={s.id || s.name} value={s.name}>{s.name}</option>
                    ))}
                    <option value="Other">Other</option>
                  </select>
                ) : (
                  <input id="hire-service" type="text" value={serviceType} onChange={(e) => setServiceType(e.target.value)} placeholder="e.g. Video editing" className="w-full px-3 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2" style={inputStyle} />
                )}
              </div>
              <div>
                <label htmlFor="hire-budget" className="block text-xs font-semibold mb-1.5">Budget range</label>
                <input id="hire-budget" type="text" value={budgetRange} onChange={(e) => setBudgetRange(e.target.value)} placeholder="e.g. ₹15,000 - ₹30,000" className="w-full px-3 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2" style={inputStyle} />
              </div>
              <div>
                <label htmlFor="hire-timeline" className="block text-xs font-semibold mb-1.5">Timeline</label>
                <input id="hire-timeline" type="text" value={timeline} onChange={(e) => setTimeline(e.target.value)} placeholder="e.g. 2 weeks" className="w-full px-3 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2" style={inputStyle} />
              </div>
            </div>
            <div>
              <label htmlFor="hire-desc" className="block text-xs font-semibold mb-1.5">Project description *</label>
              <textarea id="hire-desc" required rows={4} maxLength={2000} value={projectDetails} onChange={(e) => setProjectDetails(e.target.value)} className="w-full px-3 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2" style={inputStyle} />
            </div>
            <div>
              <label htmlFor="hire-ref" className="block text-xs font-semibold mb-1.5">Reference links (optional, https://)</label>
              <input id="hire-ref" type="url" value={referenceLinks} onChange={(e) => setReferenceLinks(e.target.value)} placeholder="https://..." className="w-full px-3 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2" style={inputStyle} />
            </div>
            <label className="flex items-start gap-2.5 text-xs cursor-pointer" style={{ color: tokens.muted }}>
              <input type="checkbox" checked={consentGiven} onChange={(e) => setConsentGiven(e.target.checked)} className="mt-0.5" />
              <span>I agree that my details are shared with {profile.name} to respond to this inquiry.</span>
            </label>
            {siteKey && <div ref={widgetRef} />}
            {errorMsg && <p className="text-xs font-medium text-accent-critical-critical">{errorMsg}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-lg text-sm font-semibold cursor-pointer border-0 disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg"
              style={{ backgroundColor: accent, color: onAccent }}
            >
              {submitting ? 'Sending request...' : 'Send project request'}
            </button>
          </form>
        )}
      </div>
    </section>
  );
};
