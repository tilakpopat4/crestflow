import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Globe, Lock, Plus, Users, X } from 'lucide-react';
import { Client } from '../../types';
import {
  PortfolioAvailability,
  PortfolioCategorySlug,
  PortfolioClientEntry,
  PortfolioCtaLabel,
  PortfolioSocialLinks,
  PublicPortfolioProfile,
} from '../../types/portfolio';
import { ALLOWED_CTA_LABELS, sanitizePlainText } from '../../shared/portfolioValidation';
import { sanitizeExternalHttpsUrl } from '../../shared/portfolioEmbeds';
import { cacheInstagramAvatarDataUrl, normalizeInstagramUrl, resolveInstagramAvatarUrl } from '../../shared/avatarUtils';
import { crestEngine } from '../../lib/crestEngine';
import { PortfolioUsernameField } from './PortfolioUsernameField';
import { PortfolioSkillPicker } from './PortfolioSkillPicker';
import { PortfolioHeroPhotoEditor } from './PortfolioHeroPhotoEditor';
import { SelectDropdown } from '../ui/SelectDropdown';

interface PortfolioIdentityFormProps {
  form: PublicPortfolioProfile;
  setForm: React.Dispatch<React.SetStateAction<PublicPortfolioProfile>>;
  savedHandle?: string;
  skillsText: string;
  setSkillsText: (v: string) => void;
  highlightsText: string;
  setHighlightsText: (v: string) => void;
  hashtagsText: string;
  setHashtagsText: (v: string) => void;
  boardClients?: Client[];
  defaultContactEmail: string;
  inputCls: string;
}

export const PortfolioIdentityForm: React.FC<PortfolioIdentityFormProps> = ({
  form,
  setForm,
  savedHandle,
  skillsText,
  setSkillsText,
  highlightsText,
  setHighlightsText,
  hashtagsText,
  setHashtagsText,
  boardClients = [],
  defaultContactEmail: _defaultContactEmail,
  inputCls,
}) => {
  const [clientName, setClientName] = useState('');
  const [clientSubtitle, setClientSubtitle] = useState('');
  const [clientWork, setClientWork] = useState('');
  const [clientSocial, setClientSocial] = useState('');
  const [editingClientId, setEditingClientId] = useState<string | null>(null);
  const [editingClientSocial, setEditingClientSocial] = useState('');

  const featuredClients = form.featuredClients || [];
  const socialLinks: PortfolioSocialLinks = form.socialLinks || {};
  const attemptedAvatarKeysRef = useRef<Set<string>>(new Set());

  const featuredClientsCacheKey = featuredClients
    .map((c) => `${c.id}:${c.socialUrl || ''}:${c.avatarUrl?.startsWith('data:image/') ? '1' : '0'}`)
    .join('|');

  // Fetch & permanently store each client's Instagram avatar once as a WebP data URL
  // inside its featuredClients container (until the client is removed).
  useEffect(() => {
    const missing = featuredClients.filter((c) => {
      if (!c.socialUrl || c.avatarUrl?.startsWith('data:image/')) return false;
      const attemptKey = `${c.id}:${c.socialUrl}`;
      return !attemptedAvatarKeysRef.current.has(attemptKey);
    });
    if (missing.length === 0) return;

    for (const c of missing) {
      attemptedAvatarKeysRef.current.add(`${c.id}:${c.socialUrl}`);
    }

    let cancelled = false;
    void Promise.all(
      missing.map(async (c) => ({
        id: c.id,
        dataUrl: await cacheInstagramAvatarDataUrl(c.socialUrl),
      })),
    ).then((results) => {
      if (cancelled) return;
      const byId = new Map(results.filter((r) => r.dataUrl).map((r) => [r.id, r.dataUrl!]));
      if (byId.size === 0) return;
      setForm((prev) => ({
        ...prev,
        featuredClients: (prev.featuredClients || []).map((c) =>
          byId.has(c.id) ? { ...c, avatarUrl: byId.get(c.id) } : c,
        ),
      }));
    });
    return () => {
      cancelled = true;
    };
  }, [featuredClientsCacheKey]);

  const resolvedSocialPreview = useMemo(
    () => crestEngine.resolveSocialLinks(socialLinks),
    [socialLinks.instagram, socialLinks.youtube, socialLinks.linkedin, socialLinks.x, socialLinks.website],
  );

  const updateSocialLink = (key: keyof PortfolioSocialLinks, value: string) => {
    setForm({
      ...form,
      socialLinks: {
        ...socialLinks,
        [key]: value,
      },
    });
  };

  const addClientEntry = () => {
    const cleanName = sanitizePlainText(clientName, 80);
    if (!cleanName) return;
    const rawSocial = sanitizePlainText(clientSocial, 160);
    const resolvedSocial = normalizeInstagramUrl(rawSocial) || sanitizeExternalHttpsUrl(rawSocial) || undefined;
    const entryId = crypto.randomUUID();
    const entry: PortfolioClientEntry = {
      id: entryId,
      name: cleanName,
      subtitle: sanitizePlainText(clientSubtitle, 60) || undefined,
      workSummary: sanitizePlainText(clientWork, 120) || undefined,
      socialUrl: resolvedSocial,
      avatarUrl: resolveInstagramAvatarUrl(resolvedSocial),
    };
    setForm({ ...form, featuredClients: [...featuredClients, entry].slice(0, 12) });
    if (resolvedSocial) {
      void cacheInstagramAvatarDataUrl(resolvedSocial).then((dataUrl) => {
        if (!dataUrl) return;
        setForm((prev) => ({
          ...prev,
          featuredClients: (prev.featuredClients || []).map((c) =>
            c.id === entryId ? { ...c, avatarUrl: dataUrl } : c,
          ),
        }));
      });
    }
    setClientName('');
    setClientSubtitle('');
    setClientWork('');
    setClientSocial('');
  };

  const saveClientSocial = (clientId: string) => {
    const raw = sanitizePlainText(editingClientSocial, 160);
    const resolved = raw ? (normalizeInstagramUrl(raw) || sanitizeExternalHttpsUrl(raw) || undefined) : undefined;
    setForm({
      ...form,
      featuredClients: featuredClients.map((c) =>
        c.id === clientId
          ? {
              ...c,
              socialUrl: resolved,
              avatarUrl: resolveInstagramAvatarUrl(resolved) || c.avatarUrl,
            }
          : c,
      ),
    });
    if (resolved) {
      void cacheInstagramAvatarDataUrl(resolved).then((dataUrl) => {
        if (!dataUrl) return;
        setForm((prev) => ({
          ...prev,
          featuredClients: (prev.featuredClients || []).map((c) =>
            c.id === clientId ? { ...c, avatarUrl: dataUrl } : c,
          ),
        }));
      });
    }
    setEditingClientId(null);
    setEditingClientSocial('');
  };

  const importBoardClients = () => {
    const mapped = crestEngine.mapBoardClients(boardClients);
    if (mapped.length === 0) return;
    const existingKeys = new Set(featuredClients.map((c) => c.name.toLowerCase()));
    const merged = [
      ...featuredClients,
      ...mapped.filter((c) => !existingKeys.has(c.name.toLowerCase())),
    ].slice(0, 12);
    setForm({ ...form, featuredClients: merged });
  };

  return (
    <div className="p-5 rounded-xl bg-bg-surface border border-border-default space-y-5">
      <h2 className="text-base font-semibold">Portfolio Details</h2>
      <PortfolioUsernameField
        value={form.username}
        savedHandle={savedHandle}
        onChange={(nextUsername) => setForm({ ...form, username: nextUsername })}
      />
      <PortfolioHeroPhotoEditor
        currentPhotoUrl={form.photoURL}
        name={form.name}
        jobTitle={form.jobTitle}
        location={form.location}
        bio={form.bio}
        socialLinks={socialLinks}
        onApplyPhoto={(dataUrl) => setForm((prev) => ({ ...prev, photoURL: dataUrl }))}
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input type="text" placeholder="Display name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
        <input type="text" placeholder="Job title (e.g. Video Editor)" value={form.jobTitle} onChange={(e) => setForm({ ...form, jobTitle: e.target.value })} className={inputCls} />
        <SelectDropdown
          value={form.portfolioCategory || 'auto'}
          showPlaceholderOption={false}
          ariaLabel="Portfolio layout"
          onChange={(val) =>
            setForm({
              ...form,
              portfolioCategory: val === 'auto' ? undefined : (val as PortfolioCategorySlug),
            })
          }
          options={[
            { value: 'auto', label: 'Auto layout (from job title)' },
            { value: 'video', label: 'Video & Motion (Studio Dark)' },
            { value: 'design', label: 'Design & Visuals' },
            { value: 'code', label: 'Code & Digital' },
            { value: 'studio', label: 'Strategy & Studio' },
            { value: 'unicorn', label: 'Other / Multi-Craft' },
          ]}
        />
        <input type="text" placeholder="Location (city, optional)" value={form.location || ''} onChange={(e) => setForm({ ...form, location: e.target.value })} className={inputCls} />
        <input type="text" placeholder="Reply time (e.g. within 24 hours)" value={form.responseTimeText} onChange={(e) => setForm({ ...form, responseTimeText: e.target.value })} className={inputCls} />
        <SelectDropdown
          value={form.availability}
          showPlaceholderOption={false}
          ariaLabel="Availability"
          onChange={(val) => setForm({ ...form, availability: val as PortfolioAvailability })}
          options={[
            { value: 'open', label: 'Open for new projects' },
            { value: 'limited', label: 'Limited availability' },
            { value: 'closed', label: 'Not taking new clients' },
          ]}
        />
        <SelectDropdown
          value={form.ctaLabel}
          showPlaceholderOption={false}
          ariaLabel="CTA label"
          onChange={(val) => setForm({ ...form, ctaLabel: val as PortfolioCtaLabel })}
          options={ALLOWED_CTA_LABELS.map((l) => ({ value: l, label: l }))}
        />
      </div>
      <div className="space-y-1">
        <label className="block text-xs font-semibold text-text-secondary">
          Bio (shown directly below your name &amp; above your skills)
        </label>
        <textarea rows={3} placeholder="Tell clients who you are, what you do, and your experience..." value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className={inputCls} />
      </div>

      <PortfolioSkillPicker
        skillsText={skillsText}
        setSkillsText={setSkillsText}
        inputCls={inputCls}
      />

      {/* Recent / Previous Clients (auto-falls back to work labels, board clients, or hero quote) */}
      <div className="p-4 rounded-xl bg-bg-app border border-border-default space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <label className="block text-xs font-semibold text-text-primary">
              Recent / Previous Clients
            </label>
            <p className="text-[11px] text-text-secondary">
              Optional. Leave empty to auto-pull from your sample works or board clients. If you have none yet, your fallback quote appears instead.
            </p>
          </div>
          {boardClients.length > 0 && (
            <button
              type="button"
              onClick={importBoardClients}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-bg-surface-raised hover:bg-btn-secondary-hover border-0 text-text-primary cursor-pointer shrink-0"
            >
              <Users size={13} />
              Import from Board ({boardClients.length})
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          <input
            type="text"
            placeholder="Client / brand name"
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addClientEntry(); } }}
            className={inputCls}
          />
          <input
            type="text"
            placeholder="City or count (e.g. Ahmedabad)"
            value={clientSubtitle}
            onChange={(e) => setClientSubtitle(e.target.value)}
            className={inputCls}
          />
          <input
            type="text"
            placeholder="Project summary"
            value={clientWork}
            onChange={(e) => setClientWork(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addClientEntry(); } }}
            className={inputCls}
          />
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Instagram @id or URL"
              value={clientSocial}
              onChange={(e) => setClientSocial(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addClientEntry(); } }}
              className={inputCls}
            />
            <button
              type="button"
              onClick={addClientEntry}
              disabled={!clientName.trim()}
              className="inline-flex items-center justify-center px-3 py-2 rounded-lg text-xs font-semibold bg-bg-surface-raised hover:bg-btn-secondary-hover border-0 cursor-pointer disabled:opacity-50 shrink-0"
              aria-label="Add client"
            >
              <Plus size={14} />
            </button>
          </div>
        </div>
        {featuredClients.length > 0 && (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              {featuredClients.map((c) => {
                const igLabel = c.socialUrl
                  ? `@${c.socialUrl.replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/+$/, '')}`
                  : null;
                const isCached = Boolean(c.avatarUrl && c.avatarUrl.startsWith('data:image/'));
                return (
                  <span key={c.id} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-bg-surface-raised text-xs text-text-primary">
                    {isCached ? (
                      <img src={c.avatarUrl} alt="" className="w-4 h-4 rounded-full object-cover shrink-0" />
                    ) : null}
                    <span className="font-semibold">{c.name}</span>
                  {c.subtitle ? <span className="text-text-secondary">· {c.subtitle}</span> : null}
                  {editingClientId === c.id ? (
                    <span className="inline-flex items-center gap-1 ml-1">
                      <input
                        type="text"
                        autoFocus
                        placeholder="@username"
                        value={editingClientSocial}
                        onChange={(e) => setEditingClientSocial(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') { e.preventDefault(); saveClientSocial(c.id); }
                          if (e.key === 'Escape') { setEditingClientId(null); setEditingClientSocial(''); }
                        }}
                        className="w-28 px-2 py-0.5 rounded bg-bg-surface border border-border-default text-[11px] text-text-primary outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => saveClientSocial(c.id)}
                        className="text-[11px] font-semibold text-text-primary bg-transparent border-0 cursor-pointer px-1"
                      >
                        Save
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingClientId(c.id);
                        setEditingClientSocial(igLabel || c.socialUrl || '');
                      }}
                      title={c.socialUrl ? `Edit social link (${c.socialUrl})` : 'Add Instagram handle'}
                      className="text-[11px] text-text-secondary hover:text-text-primary bg-transparent border-0 cursor-pointer px-1 underline-offset-2 hover:underline"
                    >
                      {igLabel || '+ @ig'}
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Remove ${c.name}`}
                    onClick={() => setForm({ ...form, featuredClients: featuredClients.filter((x) => x.id !== c.id) })}
                    className="text-accent-critical bg-transparent border-0 cursor-pointer p-0"
                  >
                    <X size={12} />
                  </button>
                </span>
              );
            })}
            </div>
            <p className="text-[11px] text-text-secondary">
              {featuredClients.filter((c) => c.avatarUrl?.startsWith('data:image/')).length}/{featuredClients.length} client avatars cached for live site — click Save Portfolio to publish.
            </p>
          </div>
        )}
      </div>

      {/* Hero Hashtags & Quote Fallback */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="sm:col-span-2 space-y-1.5">
          <label className="block text-xs font-semibold text-text-secondary">
            Hero Hashtags (middle tags, comma-separated, optional)
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1 rounded-[8px] border border-border-default bg-bg-surface-raised px-2 py-1 text-[11px] font-semibold text-text-primary select-none"
              title="Default first hashtag — locked"
            >
              <Lock size={11} className="text-text-secondary" aria-hidden="true" />
              #PreviousWork
            </span>
            <input
              type="text"
              placeholder="Innovator, Storyteller, Filmmaker, VisualCraft, Editor"
              value={hashtagsText}
              onChange={(e) => setHashtagsText(e.target.value)}
              className={`${inputCls} min-w-[200px] flex-1`}
            />
            <span
              className="inline-flex items-center gap-1 rounded-[8px] border border-border-default bg-bg-surface-raised px-2 py-1 text-[11px] font-semibold text-text-primary select-none"
              title="Default final hashtag — locked"
            >
              <Lock size={11} className="text-text-secondary" aria-hidden="true" />
              #YouAreNext
            </span>
          </div>
          <p className="text-[11px] text-text-secondary">
            #PreviousWork (first) and #YouAreNext (final) are locked defaults and cannot be changed or removed.
          </p>
        </div>
        <div className="space-y-1">
          <label className="block text-xs font-semibold text-text-secondary">
            Hero Quote (shown when you have no clients yet)
          </label>
          <input
            type="text"
            maxLength={240}
            placeholder="e.g. A camera is a camera, how you tell the story is the main thing."
            value={form.heroQuote || ''}
            onChange={(e) => setForm({ ...form, heroQuote: e.target.value })}
            className={inputCls}
          />
        </div>
        <div className="space-y-1">
          <label className="block text-xs font-semibold text-text-secondary">
            Quote Author (optional)
          </label>
          <input
            type="text"
            maxLength={80}
            placeholder="e.g. Christopher Nolan"
            value={form.heroQuoteAuthor || ''}
            onChange={(e) => setForm({ ...form, heroQuoteAuthor: e.target.value })}
            className={inputCls}
          />
        </div>
      </div>

      {/* Showcase Headings (Video & Image section title + tagline) */}
      <div className="p-4 rounded-xl bg-bg-app border border-border-default space-y-3">
        <div>
          <label className="block text-xs font-semibold text-text-primary">
            Showcase Headings
          </label>
          <p className="text-[11px] text-text-secondary">
            Customize the title and short line shown above your Video Showcase and Image Showcase slides.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            maxLength={60}
            placeholder="Video title (default: Video Showcase)"
            value={form.videoShowcaseTitle || ''}
            onChange={(e) => setForm({ ...form, videoShowcaseTitle: e.target.value })}
            className={inputCls}
          />
          <input
            type="text"
            maxLength={140}
            placeholder="Video line (e.g. Selected reels & long-form cuts)"
            value={form.videoShowcaseSubtitle || ''}
            onChange={(e) => setForm({ ...form, videoShowcaseSubtitle: e.target.value })}
            className={inputCls}
          />
          <input
            type="text"
            maxLength={60}
            placeholder="Image title (default: Image Showcase)"
            value={form.imageShowcaseTitle || ''}
            onChange={(e) => setForm({ ...form, imageShowcaseTitle: e.target.value })}
            className={inputCls}
          />
          <input
            type="text"
            maxLength={140}
            placeholder="Image line (e.g. Posters, keyframes & visual studies)"
            value={form.imageShowcaseSubtitle || ''}
            onChange={(e) => setForm({ ...form, imageShowcaseSubtitle: e.target.value })}
            className={inputCls}
          />
        </div>
      </div>

      {/* Social & Profile Links (auto-matched to official SVGs via crestEngine) */}
      <div className="p-4 rounded-xl bg-bg-app border border-border-default space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <label className="block text-xs font-semibold text-text-primary">
              Social &amp; Profile Links
            </label>
            <p className="text-[11px] text-text-secondary">
              Add Instagram or any link — crestEngine matches the official icon and displays small clickable icons in your hero.
            </p>
          </div>
          {resolvedSocialPreview.length > 0 && (
            <div className="flex items-center gap-1.5">
              {resolvedSocialPreview.map((link) => (
                <span
                  key={link.id}
                  title={link.label}
                  className="w-6 h-6 rounded-full overflow-hidden inline-flex items-center justify-center shrink-0"
                  style={{ backgroundColor: link.bg || '#1B1B22', color: '#F7F7F8' }}
                >
                  {link.src ? (
                    <img
                      src={link.src}
                      alt={link.label}
                      className={link.fullBleed ? 'w-full h-full object-cover' : 'w-3.5 h-3.5 object-contain'}
                    />
                  ) : (
                    <Globe size={12} aria-hidden="true" />
                  )}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            placeholder="Instagram @id or URL (https://instagram.com/...)"
            value={socialLinks.instagram || ''}
            onChange={(e) => updateSocialLink('instagram', e.target.value)}
            onBlur={(e) => {
              const normalized = normalizeInstagramUrl(e.target.value);
              if (normalized && normalized !== e.target.value) {
                updateSocialLink('instagram', normalized);
              }
            }}
            className={inputCls}
          />
          <input
            type="url"
            placeholder="YouTube URL (https://youtube.com/...)"
            value={socialLinks.youtube || ''}
            onChange={(e) => updateSocialLink('youtube', e.target.value)}
            className={inputCls}
          />
          <input
            type="url"
            placeholder="LinkedIn URL (https://linkedin.com/in/...)"
            value={socialLinks.linkedin || ''}
            onChange={(e) => updateSocialLink('linkedin', e.target.value)}
            className={inputCls}
          />
          <input
            type="url"
            placeholder="X / Other link (https://x.com/...)"
            value={socialLinks.x || ''}
            onChange={(e) => updateSocialLink('x', e.target.value)}
            className={inputCls}
          />
          <input
            type="url"
            placeholder="Website or any other link (auto-detects icon)"
            value={socialLinks.website || ''}
            onChange={(e) => updateSocialLink('website', e.target.value)}
            className={`${inputCls} sm:col-span-2`}
          />
        </div>
      </div>

      <div className="space-y-1">
        <label className="block text-xs font-semibold text-text-secondary">
          Highlights (one per line)
        </label>
        <textarea rows={2} placeholder="e.g. 20+ campaigns delivered" value={highlightsText} onChange={(e) => setHighlightsText(e.target.value)} className={inputCls} />
      </div>
    </div>
  );
};
