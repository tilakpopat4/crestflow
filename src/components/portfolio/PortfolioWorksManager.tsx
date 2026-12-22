import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Star, Trash2, CheckCircle2, FileDown, GripVertical, Upload, Link2, Loader2, X } from 'lucide-react';
import { User } from 'firebase/auth';
import { WorkItem } from '../../types';
import { PortfolioMediaType, PortfolioServiceItem, PortfolioWorkItem } from '../../types/portfolio';
import { parsePortfolioLinkUrl, parsePortfolioMediaUrl } from '../../shared/portfolioEmbeds';
import { sanitizePlainText } from '../../shared/portfolioValidation';
import { getAvailableServiceOptions, normalizeServiceKey } from '../../shared/portfolioServiceTabs';
import { safeReadJson } from '../../lib/safeJson';
import { fetchPortfolioApiWithAuth } from '../../lib/portfolioApi';
import { processPortfolioImage } from '../../lib/imageUpload';
import { SelectDropdown } from '../ui/SelectDropdown';
import LinkPreviewCard from '../LinkPreviewCard';
import { MediaKindOverride, probeDriveIsImage, resolveAutoPortrait, resolveWorkMediaChoice } from './portfolioMediaHelpers';

interface PortfolioWorksManagerProps {
  user: User;
  services: PortfolioServiceItem[];
  works: PortfolioWorkItem[];
  workLogItems: WorkItem[];
  onSaveWork: (item: PortfolioWorkItem) => Promise<void>;
  onDeleteWork: (workId: string) => Promise<void>;
  onReorderWorks: (next: PortfolioWorkItem[]) => Promise<void>;
}

export const PortfolioWorksManager: React.FC<PortfolioWorksManagerProps> = ({
  user,
  services,
  works,
  workLogItems,
  onSaveWork,
  onDeleteWork,
  onReorderWorks,
}) => {
  const defaultServiceName = services[0]?.name?.trim() || '';
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(defaultServiceName);
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [clientLabel, setClientLabel] = useState('');
  const [description, setDescription] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaKind, setMediaKind] = useState<MediaKindOverride>('auto');
  const [uploadMode, setUploadMode] = useState<'link' | 'image_upload'>('link');
  const [uploadedImageDataUrl, setUploadedImageDataUrl] = useState('');
  const [uploadedIsPortrait, setUploadedIsPortrait] = useState(false);
  const [processingImage, setProcessingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [featured, setFeatured] = useState(false);
  const [permissionAck, setPermissionAck] = useState(false);
  const [fromWorkLog, setFromWorkLog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [showWorkLogPicker, setShowWorkLogPicker] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const featuredCount = works.filter((w) => w.featured && w.id !== editingId).length;
  const workLogWithLinks = workLogItems.filter((w) => Boolean(w.videoUrl?.trim()));
  const listedServiceOptions = useMemo(() => getAvailableServiceOptions(services), [services]);
  const serviceSelectOptions = useMemo(
    () => getAvailableServiceOptions(services, editingId ? category : undefined),
    [services, editingId, category],
  );

  useEffect(() => {
    if (editingId || listedServiceOptions.length === 0) return;
    const matched = listedServiceOptions.some((opt) => normalizeServiceKey(opt) === normalizeServiceKey(category));
    if (!matched) {
      setCategory(listedServiceOptions[0]);
    }
  }, [editingId, listedServiceOptions, category]);

  const resetForm = () => {
    setEditingId(null); setTitle(''); setCategory(listedServiceOptions[0] || '');
    setYear(String(new Date().getFullYear())); setClientLabel(''); setDescription('');
    setMediaUrl(''); setMediaKind('auto'); setUploadMode('link');
    setUploadedImageDataUrl(''); setUploadedIsPortrait(false);
    setFeatured(false); setPermissionAck(false);
    setFromWorkLog(false); setError('');
  };

  const handleEdit = (item: PortfolioWorkItem) => {
    setEditingId(item.id); setTitle(item.title);
    const matchedListed = listedServiceOptions.find((opt) => normalizeServiceKey(opt) === normalizeServiceKey(item.category));
    setCategory(matchedListed || item.category); setYear(item.year);
    setClientLabel(item.clientLabel || ''); setDescription(item.description);
    if (item.mediaType === 'image' && item.mediaUrl.startsWith('data:image/')) {
      setUploadMode('image_upload');
      setUploadedImageDataUrl(item.mediaUrl);
      setUploadedIsPortrait(item.isPortrait);
      setMediaUrl('');
      setMediaKind('image');
    } else {
      setUploadMode('link');
      setUploadedImageDataUrl('');
      setMediaUrl(item.mediaUrl);
      setMediaKind(item.mediaType === 'image' ? 'image' : 'auto');
    }
    setFeatured(item.featured); setPermissionAck(true); setFromWorkLog(false); setError('');
  };

  const handleImageFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessingImage(true);
    setError('');
    try {
      const processed = await processPortfolioImage(file, 1280, 0.82);
      setUploadedImageDataUrl(processed.dataUrl);
      setUploadedIsPortrait(processed.isPortrait);
      setMediaKind('image');
    } catch (err: any) {
      setError(err?.message || 'Could not process image file.');
    } finally {
      setProcessingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePreFillFromWorkLog = (w: WorkItem) => {
    setEditingId(null); setTitle(sanitizePlainText(w.description || 'Project Sample', 140));
    setCategory(listedServiceOptions[0] || 'Work Sample');
    setYear(w.date ? String(new Date(w.date).getFullYear()) : String(new Date().getFullYear()));
    setClientLabel(''); setDescription(sanitizePlainText(w.description || '', 240));
    setMediaUrl(w.videoUrl || ''); setFeatured(false); setPermissionAck(false);
    setFromWorkLog(true); setShowWorkLogPicker(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (fromWorkLog && !permissionAck) {
      setError('Please confirm you have permission to publish this work.');
      return;
    }
    if (featured && featuredCount >= 3) {
      setError('You can feature at most 3 works.');
      return;
    }

    // Direct Image Upload path (compressed WebP/JPEG data URL, preserves aspect ratio)
    if (uploadMode === 'image_upload') {
      if (!uploadedImageDataUrl) {
        setError('Please upload an image file (PNG, JPG, or WEBP).');
        return;
      }
      setSaving(true);
      try {
        const existing = editingId ? works.find((w) => w.id === editingId) : undefined;
        const item: PortfolioWorkItem = {
          id: existing?.id || crypto.randomUUID(),
          userId: user.uid,
          title: sanitizePlainText(title, 140),
          category: sanitizePlainText(category, 60) || 'Photo',
          year: sanitizePlainText(year, 10) || String(new Date().getFullYear()),
          clientLabel: sanitizePlainText(clientLabel, 80),
          description: sanitizePlainText(description, 240),
          mediaType: 'image',
          mediaUrl: uploadedImageDataUrl,
          embedUrl: '',
          thumbnailUrl: uploadedImageDataUrl,
          isPortrait: uploadedIsPortrait,
          featured,
          status: 'published',
          order: existing ? existing.order : works.length,
          createdAt: existing?.createdAt || Date.now(),
          updatedAt: Date.now(),
        };
        await onSaveWork(item);
        resetForm();
      } catch (err: any) {
        setError(err?.message || 'Failed to save uploaded image.');
      } finally {
        setSaving(false);
      }
      return;
    }

    const parsed = parsePortfolioMediaUrl(mediaUrl) || parsePortfolioLinkUrl(mediaUrl);
    if (!parsed) {
      setError('Enter a valid HTTPS website, document, YouTube, Vimeo, Google Drive, or image URL.');
      return;
    }

    setSaving(true);
    try {
      let meta: { thumbnailUrl?: string; mediaType?: PortfolioMediaType; embedUrl?: string } | undefined;
      if (parsed.mediaType === 'link') {
        const lpRes = await fetch(`/api/link-preview?url=${encodeURIComponent(parsed.mediaUrl)}`).catch(() => null);
        if (lpRes?.ok) {
          const lpJson = await safeReadJson<{ preview?: { image?: string } }>(lpRes);
          const previewImage = lpJson?.preview?.image;
          meta = { mediaType: 'link', thumbnailUrl: previewImage?.startsWith('https://') ? previewImage : '', embedUrl: '' };
        }
      } else {
        const metaRes = await fetchPortfolioApiWithAuth(user, '/api/portfolio/work-metadata', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mediaUrl: parsed.mediaUrl }),
        });
        if (metaRes.ok) {
          meta = (await safeReadJson<{ thumbnailUrl?: string; mediaType?: PortfolioMediaType; embedUrl?: string }>(metaRes)) || undefined;
        }
      }
      let resolved = resolveWorkMediaChoice(parsed, mediaKind, meta);
      if (mediaKind === 'auto' && resolved.mediaType === 'drive' && (await probeDriveIsImage(parsed.mediaUrl))) {
        resolved = resolveWorkMediaChoice(parsed, 'image', meta);
      }
      const autoPortrait = await resolveAutoPortrait(parsed.mediaUrl, resolved.mediaType, resolved.thumbnailUrl);
      const existing = editingId ? works.find((w) => w.id === editingId) : undefined;
      const item: PortfolioWorkItem = {
        id: existing?.id || crypto.randomUUID(),
        userId: user.uid,
        title: sanitizePlainText(title, 140),
        category: sanitizePlainText(category, 60) || 'Project',
        year: sanitizePlainText(year, 10) || String(new Date().getFullYear()),
        clientLabel: sanitizePlainText(clientLabel, 80),
        description: sanitizePlainText(description, 240),
        mediaType: resolved.mediaType,
        mediaUrl: parsed.mediaUrl,
        embedUrl: resolved.embedUrl,
        thumbnailUrl: resolved.thumbnailUrl,
        isPortrait: autoPortrait,
        featured,
        status: 'published',
        order: existing ? existing.order : works.length,
        createdAt: existing?.createdAt || Date.now(),
        updatedAt: Date.now(),
      };
      await onSaveWork(item);
      resetForm();
    } catch (err: any) {
      setError(err?.message || 'Failed to save work item.');
    } finally {
      setSaving(false);
    }
  };

  const moveToIndex = async (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || toIdx < 0 || toIdx >= works.length) return;
    const next = [...works];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    await onReorderWorks(next.map((w, i) => ({ ...w, order: i })));
  };

  const moveItem = (idx: number, dir: -1 | 1) => moveToIndex(idx, idx + dir);

  const inputCls = 'w-full px-3 py-2 bg-bg-surface-raised border border-border-default rounded-lg text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-[#E1002D]';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-text-primary">Sample Works ({works.length})</h3>
        <button
          type="button"
          onClick={() => setShowWorkLogPicker((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-bg-surface-raised hover:bg-btn-secondary-hover border-0 text-text-primary cursor-pointer"
        >
          <FileDown size={14} /> Add from Work Log
        </button>
      </div>

      {showWorkLogPicker && (
        <div className="p-3 rounded-xl bg-bg-app border border-border-default space-y-2 max-h-56 overflow-y-auto">
          <p className="text-xs text-text-primary">
            Pick a Work Log entry to pre-fill this sample. Only publish work you have permission to show.
          </p>
          {workLogWithLinks.length === 0 ? (
            <p className="text-xs text-text-secondary py-2">
              No Work Log entries with media links found yet. Add a link in Work Log or paste any URL below.
            </p>
          ) : (
            workLogWithLinks.slice(0, 15).map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => handlePreFillFromWorkLog(w)}
                className="w-full text-left px-3 py-2 rounded-lg bg-bg-surface hover:bg-btn-secondary-hover border-0 flex items-center justify-between text-xs cursor-pointer"
              >
                <span className="truncate font-medium text-text-primary">{w.description}</span>
                <span className="text-text-secondary shrink-0 ml-2">{new Date(w.date).getFullYear()}</span>
              </button>
            ))
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="p-4 rounded-xl bg-bg-app border border-border-default space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input type="text" required placeholder="Project title *" value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
          {serviceSelectOptions.length > 0 ? (
            <SelectDropdown
              ariaLabel="Service"
              value={category}
              showPlaceholderOption={false}
              onChange={setCategory}
              options={serviceSelectOptions.map((svcName) => ({ value: svcName, label: svcName }))}
            />
          ) : (
            <input type="text" placeholder="Service (list services first for tabs)" value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls} />
          )}
          <input type="text" placeholder="Year (e.g. 2026)" value={year} onChange={(e) => setYear(e.target.value)} className={inputCls} />
          <input type="text" placeholder="Client label (or Confidential client)" value={clientLabel} onChange={(e) => setClientLabel(e.target.value)} className={inputCls} />
        </div>
        {listedServiceOptions.length === 0 && (
          <p className="text-xs text-text-secondary">Tip: Add your services to organize portfolio samples into separate tabs per service.</p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => { setUploadMode('link'); setError(''); }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border-0 cursor-pointer transition-colors ${
              uploadMode === 'link'
                ? 'bg-pill-active-bg text-pill-active-fg'
                : 'bg-bg-surface-raised text-text-secondary hover:text-text-primary'
            }`}
          >
            <Link2 size={13} /> Video / Drive / Link
          </button>
          <button
            type="button"
            onClick={() => { setUploadMode('image_upload'); setError(''); }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border-0 cursor-pointer transition-colors ${
              uploadMode === 'image_upload'
                ? 'bg-pill-active-bg text-pill-active-fg'
                : 'bg-bg-surface-raised text-text-secondary hover:text-text-primary'
            }`}
          >
            <Upload size={13} /> Direct Image Upload
          </button>
          <span className="ml-auto text-[11px] font-medium text-text-secondary">
            {uploadMode === 'image_upload' ? '→ Goes to Photos section' : '→ Goes to Videos section'}
          </span>
        </div>

        {uploadMode === 'image_upload' ? (
          <div className="space-y-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleImageFileSelect}
              className="hidden"
            />
            {uploadedImageDataUrl ? (
              <div className="relative inline-flex items-center gap-3 p-2.5 rounded-lg bg-bg-surface border border-border-default">
                <img
                  src={uploadedImageDataUrl}
                  alt="Uploaded preview"
                  className="h-20 w-auto max-w-[160px] rounded object-cover"
                />
                <div className="text-xs text-text-secondary space-y-1 pr-6">
                  <p className="font-semibold text-text-primary">Image ready</p>
                  <p>{uploadedIsPortrait ? 'Portrait orientation' : 'Landscape orientation'}</p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs underline bg-transparent border-0 p-0 text-text-primary cursor-pointer"
                  >
                    Replace image
                  </button>
                </div>
                <button
                  type="button"
                  aria-label="Remove uploaded image"
                  onClick={() => setUploadedImageDataUrl('')}
                  className="absolute top-2 right-2 p-1 rounded bg-bg-surface-raised text-text-secondary hover:text-accent-critical border-0 cursor-pointer"
                >
                  <X size={12} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={processingImage}
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-6 px-4 rounded-lg border border-dashed border-border-default bg-bg-surface hover:bg-bg-surface-raised text-xs text-text-secondary hover:text-text-primary flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                {processingImage ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}
                <span>{processingImage ? 'Optimizing image...' : 'Click to upload PNG, JPG, or WEBP directly from device'}</span>
              </button>
            )}
          </div>
        ) : (
          <>
            <input type="url" required placeholder="Google Drive, YouTube, Vimeo, or HTTPS link *" value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)} className={inputCls} />
            {mediaUrl.trim() && !parsePortfolioMediaUrl(mediaUrl) && parsePortfolioLinkUrl(mediaUrl) && (
              <LinkPreviewCard url={mediaUrl} compact />
            )}
          </>
        )}
        <input type="text" maxLength={240} placeholder="One-line description" value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} />

        {fromWorkLog && (
          <label className="flex items-start gap-2 p-2.5 rounded-lg bg-bg-surface-raised border border-border-default text-xs text-text-primary cursor-pointer">
            <input type="checkbox" checked={permissionAck} onChange={(e) => setPermissionAck(e.target.checked)} className="mt-0.5" />
            <span>Only publish work you have permission to show. I confirm I have rights to display this sample.</span>
          </label>
        )}

        {error && <p role="alert" className="text-xs text-accent-critical">{error}</p>}

        <div className="flex items-center gap-2">
          <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg border-0 cursor-pointer transition-colors disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg">
            {editingId ? <CheckCircle2 size={14} /> : <Plus size={14} />}
            {saving ? 'Saving...' : editingId ? 'Update Work' : 'Add Work'}
          </button>
          {editingId && (
            <button type="button" onClick={resetForm} className="px-[13px] py-[9px] rounded-lg text-xs bg-bg-surface hover:bg-btn-secondary-hover border-0 text-text-secondary hover:text-text-primary cursor-pointer">
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="divide-y divide-border-default">
        {works.map((w, i) => (
          <div
            key={w.id} draggable onDragStart={() => setDragIdx(i)} onDragOver={(e) => e.preventDefault()}
            onDrop={() => { if (dragIdx !== null && dragIdx !== i) void moveToIndex(dragIdx, i); setDragIdx(null); }}
            onDragEnd={() => setDragIdx(null)} className="flex items-center justify-between gap-3 py-3 px-2 bg-bg-app"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-text-secondary cursor-grab shrink-0" title="Drag to reorder" aria-hidden="true"><GripVertical size={14} /></span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-text-primary truncate">{w.title}</span>
                  {w.featured && <Star size={12} className="text-[#F59E0B] fill-[#F59E0B] shrink-0" />}
                </div>
                <p className="text-xs text-text-secondary truncate">
                  {w.category} • {w.mediaType === 'image' ? 'Photos' : 'Videos'} ({w.mediaType})
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <SelectDropdown
                ariaLabel={`Position for ${w.title}`}
                value={String(i)}
                showPlaceholderOption={false}
                className="!w-auto min-w-[68px] py-1 px-2 bg-bg-surface-raised font-mono"
                onChange={(val) => void moveToIndex(i, Number(val))}
                options={works.map((_, pos) => ({ value: String(pos), label: `#${pos + 1}` }))}
              />
              <button type="button" onClick={() => void moveItem(i, -1)} disabled={i === 0} aria-label="Move up" className="p-1.5 rounded bg-bg-surface-raised text-text-secondary disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg border-0 cursor-pointer"><ArrowUp size={13} /></button>
              <button type="button" onClick={() => void moveItem(i, 1)} disabled={i === works.length - 1} aria-label="Move down" className="p-1.5 rounded bg-bg-surface-raised text-text-secondary disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg border-0 cursor-pointer"><ArrowDown size={13} /></button>
              <button type="button" onClick={() => handleEdit(w)} className="px-[11px] py-[5px] rounded text-xs bg-bg-surface-raised hover:bg-btn-secondary-hover text-text-primary border-0 cursor-pointer">Edit</button>
              <button type="button" onClick={() => onDeleteWork(w.id)} aria-label="Delete work" className="p-1.5 rounded bg-bg-surface-raised text-accent-critical border-0 cursor-pointer"><Trash2 size={13} /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
