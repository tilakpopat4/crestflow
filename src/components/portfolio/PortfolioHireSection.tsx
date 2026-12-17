import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Lock, ChevronDown, ChevronUp, FolderKanban } from 'lucide-react';
import { PublicPortfolioProfile } from '../../types/portfolio';
import { ProjectCategory } from '../../types';
import { safeReadJson } from '../../lib/safeJson';
import { PresetSurfaceTokens } from '../../shared/portfolioContrast';
import { TurnstileWidget } from '../ui/TurnstileWidget';
import { SelectDropdown } from '../ui/SelectDropdown';

interface PortfolioHireSectionProps {
  profile: PublicPortfolioProfile;
  acceptingRequests: boolean;
  turnstileSiteKey?: string;
  tokens: PresetSurfaceTokens;
  accent: string;
  onAccent: string;
}

export const PortfolioHireSection: React.FC<PortfolioHireSectionProps> = ({
  profile,
  acceptingRequests,
  turnstileSiteKey,
  tokens,
  accent,
  onAccent,
}) => {
  const firstName = (profile.name || 'Creator').split(/\s+/)[0];
  const replyWindow = profile.responseTimeText || 'within 24 hours';
  const siteKey = (turnstileSiteKey || (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined) || '').trim();

  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [serviceType, setServiceType] = useState(profile.services[0]?.name || '');
  const [budgetRange, setBudgetRange] = useState('');
  const [timeline, setTimeline] = useState('');
  const [projectDetails, setProjectDetails] = useState('');
  const [referenceLinks, setReferenceLinks] = useState('');
  const [showOptionalProject, setShowOptionalProject] = useState(false);
  const [projectTitle, setProjectTitle] = useState('');
  const [projectCategory, setProjectCategory] = useState<ProjectCategory | ''>('');
  const [projectBudget, setProjectBudget] = useState('');
  const [projectDeadline, setProjectDeadline] = useState('');
  const [projectTechStack, setProjectTechStack] = useState('');
  const [projectDeliverables, setProjectDeliverables] = useState('');
  const [projectDesignUrl, setProjectDesignUrl] = useState('');
  const [projectRepoUrl, setProjectRepoUrl] = useState('');
  const [projectLiveUrl, setProjectLiveUrl] = useState('');
  const [consentGiven, setConsentGiven] = useState(false);
  const [websiteTrap, setWebsiteTrap] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetNonce, setTurnstileResetNonce] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!consentGiven) {
      setErrorMsg('Please confirm the consent checkbox before submitting.');
      return;
    }
    if (siteKey && !turnstileToken) {
      setErrorMsg('Please complete the human verification check.');
      return;
    }
    setSubmitting(true);
    try {
      const techStackList = projectTechStack.split(',').map((s) => s.trim()).filter(Boolean);
      const deliverablesList = projectDeliverables.split(/\r?\n|,/).map((s) => s.trim()).filter(Boolean);
      const numericBudget = Number(projectBudget);
      const hasOptionalProject = Boolean(
        projectTitle.trim() ||
          projectCategory ||
          (Number.isFinite(numericBudget) && numericBudget > 0) ||
          projectDeadline ||
          techStackList.length > 0 ||
          deliverablesList.length > 0 ||
          projectDesignUrl.trim() ||
          projectRepoUrl.trim() ||
          projectLiveUrl.trim(),
      );

      const targetUsername = profile.username;
      const res = await fetch(`/api/public/portfolio/${encodeURIComponent(targetUsername)}/submit`, {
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
          ...(hasOptionalProject
            ? {
                projectBrief: {
                  ...(projectTitle.trim() ? { title: projectTitle.trim() } : {}),
                  ...(projectCategory ? { category: projectCategory } : {}),
                  ...(Number.isFinite(numericBudget) && numericBudget > 0 ? { budget: numericBudget } : {}),
                  ...(projectDeadline ? { deadline: projectDeadline } : {}),
                  ...(techStackList.length > 0 ? { techStack: techStackList } : {}),
                  ...(deliverablesList.length > 0 ? { deliverables: deliverablesList } : {}),
                  ...(projectDesignUrl.trim() ? { designUrl: projectDesignUrl.trim() } : {}),
                  ...(projectRepoUrl.trim() ? { repoUrl: projectRepoUrl.trim() } : {}),
                  ...(projectLiveUrl.trim() ? { liveUrl: projectLiveUrl.trim() } : {}),
                },
              }
            : {}),
          consentGiven,
          websiteTrap,
          turnstileToken,
        }),
      });
      const json = await safeReadJson<{ success?: boolean; error?: string }>(res);
      if (!res.ok || !json?.success) {
        setErrorMsg(json?.error || 'Could not submit your request. Please check your details.');
        if (siteKey) {
          setTurnstileToken('');
          setTurnstileResetNonce((n) => n + 1);
        }
      } else {
        setSubmitted(true);
        setTurnstileToken('');
      }
    } catch {
      setErrorMsg('Network error while submitting. Please try again.');
      if (siteKey) {
        setTurnstileToken('');
        setTurnstileResetNonce((n) => n + 1);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle = {
    backgroundColor: tokens.raised,
    color: tokens.text,
    ['--tw-ring-color' as string]: accent,
  };
  const inputClassName = 'w-full px-3 py-2.5 rounded-lg border-0 text-sm focus:outline-none focus:ring-2';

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
                <input id="hire-name" type="text" required value={contactName} onChange={(e) => setContactName(e.target.value)} className={inputClassName} style={inputStyle} />
              </div>
              <div>
                <label htmlFor="hire-email" className="block text-xs font-semibold mb-1.5">Email *</label>
                <input id="hire-email" type="email" required value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} className={inputClassName} style={inputStyle} />
              </div>
              <div>
                <label htmlFor="hire-phone" className="block text-xs font-semibold mb-1.5">WhatsApp / Phone (optional)</label>
                <input id="hire-phone" type="tel" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} className={inputClassName} style={inputStyle} />
              </div>
              <div>
                <label htmlFor="hire-service" className="block text-xs font-semibold mb-1.5">Project type</label>
                {profile.services.length > 0 ? (
                  <SelectDropdown
                    id="hire-service"
                    value={serviceType}
                    onChange={setServiceType}
                    showPlaceholderOption={false}
                    ariaLabel="Project type"
                    options={[
                      ...profile.services.map((s) => ({ value: s.name, label: s.name })),
                      { value: 'Other', label: 'Other' },
                    ]}
                  />
                ) : (
                  <input id="hire-service" type="text" value={serviceType} onChange={(e) => setServiceType(e.target.value)} placeholder="e.g. Video editing" className={inputClassName} style={inputStyle} />
                )}
              </div>
              <div>
                <label htmlFor="hire-budget" className="block text-xs font-semibold mb-1.5">Budget range</label>
                <input id="hire-budget" type="text" value={budgetRange} onChange={(e) => setBudgetRange(e.target.value)} placeholder="e.g. ₹15,000 - ₹30,000" className={inputClassName} style={inputStyle} />
              </div>
              <div>
                <label htmlFor="hire-timeline" className="block text-xs font-semibold mb-1.5">Timeline</label>
                <input id="hire-timeline" type="text" value={timeline} onChange={(e) => setTimeline(e.target.value)} placeholder="e.g. 2 weeks" className={inputClassName} style={inputStyle} />
              </div>
            </div>
            <div>
              <label htmlFor="hire-desc" className="block text-xs font-semibold mb-1.5">Project description *</label>
              <textarea id="hire-desc" required rows={4} maxLength={2000} value={projectDetails} onChange={(e) => setProjectDetails(e.target.value)} className={inputClassName} style={inputStyle} />
            </div>
            <div>
              <label htmlFor="hire-ref" className="block text-xs font-semibold mb-1.5">Reference links (optional, https://)</label>
              <input id="hire-ref" type="url" value={referenceLinks} onChange={(e) => setReferenceLinks(e.target.value)} placeholder="https://..." className={inputClassName} style={inputStyle} />
            </div>

            <div className="rounded-xl border p-3.5 space-y-3" style={{ borderColor: tokens.border, backgroundColor: tokens.raised }}>
              <button
                type="button"
                onClick={() => setShowOptionalProject((v) => !v)}
                className="w-full flex items-center justify-between gap-2 text-left bg-transparent border-0 p-0 cursor-pointer"
                style={{ color: tokens.text }}
              >
                <span className="inline-flex items-center gap-2 text-xs font-semibold">
                  <FolderKanban size={14} style={{ color: accent }} aria-hidden="true" />
                  <span>Add structured project details (optional)</span>
                </span>
                {showOptionalProject ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>

              {showOptionalProject && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t" style={{ borderColor: tokens.border }}>
                  <div className="sm:col-span-2">
                    <label htmlFor="hire-proj-title" className="block text-xs font-semibold mb-1">Project title</label>
                    <input id="hire-proj-title" type="text" value={projectTitle} onChange={(e) => setProjectTitle(e.target.value)} placeholder="e.g. Company Website Redesign" className={inputClassName} style={{ ...inputStyle, backgroundColor: tokens.surface }} />
                  </div>
                  <div>
                    <label htmlFor="hire-proj-cat" className="block text-xs font-semibold mb-1">Project category</label>
                    <select id="hire-proj-cat" value={projectCategory} onChange={(e) => setProjectCategory(e.target.value as ProjectCategory | '')} className={inputClassName} style={{ ...inputStyle, backgroundColor: tokens.surface }}>
                      <option value="">Select category (optional)</option>
                      <option value="web_dev">Web / App Build</option>
                      <option value="design">Brand &amp; UI Design</option>
                      <option value="video">Campaign / Video</option>
                      <option value="consulting">Audit / Consulting</option>
                      <option value="custom">Custom One-Off</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="hire-proj-budget" className="block text-xs font-semibold mb-1">Fixed budget (optional)</label>
                    <input id="hire-proj-budget" type="number" min={0} value={projectBudget} onChange={(e) => setProjectBudget(e.target.value)} placeholder="e.g. 25000" className={inputClassName} style={{ ...inputStyle, backgroundColor: tokens.surface }} />
                  </div>
                  <div>
                    <label htmlFor="hire-proj-deadline" className="block text-xs font-semibold mb-1">Target deadline</label>
                    <input id="hire-proj-deadline" type="date" value={projectDeadline} onChange={(e) => setProjectDeadline(e.target.value)} className={inputClassName} style={{ ...inputStyle, backgroundColor: tokens.surface }} />
                  </div>
                  <div>
                    <label htmlFor="hire-proj-stack" className="block text-xs font-semibold mb-1">Tech stack / tools</label>
                    <input id="hire-proj-stack" type="text" value={projectTechStack} onChange={(e) => setProjectTechStack(e.target.value)} placeholder="React, Figma, Shopify..." className={inputClassName} style={{ ...inputStyle, backgroundColor: tokens.surface }} />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="hire-proj-deliverables" className="block text-xs font-semibold mb-1">Key deliverables (comma or line separated)</label>
                    <textarea id="hire-proj-deliverables" rows={2} value={projectDeliverables} onChange={(e) => setProjectDeliverables(e.target.value)} placeholder="Landing page, Checkout integration, SEO setup" className={inputClassName} style={{ ...inputStyle, backgroundColor: tokens.surface }} />
                  </div>
                  <div>
                    <label htmlFor="hire-proj-design" className="block text-xs font-semibold mb-1">Figma / Design URL</label>
                    <input id="hire-proj-design" type="url" value={projectDesignUrl} onChange={(e) => setProjectDesignUrl(e.target.value)} placeholder="https://figma.com/..." className={inputClassName} style={{ ...inputStyle, backgroundColor: tokens.surface }} />
                  </div>
                  <div>
                    <label htmlFor="hire-proj-repo" className="block text-xs font-semibold mb-1">GitHub / Repo URL</label>
                    <input id="hire-proj-repo" type="url" value={projectRepoUrl} onChange={(e) => setProjectRepoUrl(e.target.value)} placeholder="https://github.com/..." className={inputClassName} style={{ ...inputStyle, backgroundColor: tokens.surface }} />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="hire-proj-live" className="block text-xs font-semibold mb-1">Existing website / Live URL</label>
                    <input id="hire-proj-live" type="url" value={projectLiveUrl} onChange={(e) => setProjectLiveUrl(e.target.value)} placeholder="https://..." className={inputClassName} style={{ ...inputStyle, backgroundColor: tokens.surface }} />
                  </div>
                </div>
              )}
            </div>
            <label className="flex items-start gap-2.5 text-xs cursor-pointer" style={{ color: tokens.muted }}>
              <input type="checkbox" checked={consentGiven} onChange={(e) => setConsentGiven(e.target.checked)} className="mt-0.5" />
              <span>I agree that my details are shared with {profile.name} to respond to this inquiry.</span>
            </label>
            {siteKey && (
              <TurnstileWidget
                siteKey={siteKey}
                theme="dark"
                resetNonce={turnstileResetNonce}
                onTokenChange={(tok) => {
                  setTurnstileToken(tok);
                  if (tok) setErrorMsg('');
                }}
              />
            )}
            {errorMsg && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-accent-critical" role="alert">
                <AlertCircle size={14} className="shrink-0" aria-hidden="true" />
                <span>{errorMsg}</span>
              </p>
            )}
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
