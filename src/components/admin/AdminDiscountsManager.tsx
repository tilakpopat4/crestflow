import React, { useEffect, useState } from 'react';
import { Copy, Check, Plus, Trash2, Tag, Sparkles, Clock } from 'lucide-react';
import type { PaidPlanKey } from '../../shared/pricing';
import {
  DiscountKind,
  DiscountRule,
  DiscountValueType,
  isDiscountActiveAt,
  normalizeCouponCode,
} from '../../shared/discounts';
import { fetchAdminDiscounts, saveAdminDiscounts } from '../../lib/discountsApi';

const PAID_PLANS: Array<{ id: PaidPlanKey; label: string }> = [
  { id: 'monthly', label: 'Monthly (₹79)' },
  { id: 'quarterly', label: 'Quarterly (₹299)' },
  { id: 'yearly', label: 'Yearly (₹1,109)' },
];

const DURATION_PRESETS = [
  { label: '24h', hours: 24 },
  { label: '3 days', hours: 72 },
  { label: '7 days', hours: 168 },
  { label: '30 days', hours: 720 },
];

function toDatetimeLocal(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromDatetimeLocal(val: string, fallback: number): number {
  const parsed = Date.parse(val);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function generateRandomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'CREST-';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function createEmptyRule(kind: DiscountKind): DiscountRule {
  const now = Date.now();
  return {
    id: `disc_${now}_${Math.random().toString(36).slice(2, 6)}`,
    name: kind === 'coupon' ? 'Creator VIP Coupon' : 'Limited-Time Offer',
    kind,
    ...(kind === 'coupon' ? { code: generateRandomCode() } : {}),
    discountType: 'percent',
    discountValue: 20,
    applicablePlans: ['monthly', 'quarterly', 'yearly'],
    startsAt: now,
    endsAt: now + 7 * 24 * 60 * 60 * 1000,
    maxRedemptions: null,
    perUserLimit: 1,
    redemptionCount: 0,
    active: true,
    createdAt: now,
    updatedAt: now,
  };
}

export default function AdminDiscountsManager() {
  const [items, setItems] = useState<DiscountRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    void fetchAdminDiscounts()
      .then((cfg) => {
        if (mounted) setItems(cfg.items || []);
      })
      .catch((err) => {
        if (mounted) setError(err instanceof Error ? err.message : 'Failed to load discounts.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const updateItem = (id: string, patch: Partial<DiscountRule>) => {
    setItems((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const togglePlan = (id: string, plan: PaidPlanKey) => {
    setItems((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const has = r.applicablePlans.includes(plan);
        const next = has ? r.applicablePlans.filter((p) => p !== plan) : [...r.applicablePlans, plan];
        return { ...r, applicablePlans: next.length > 0 ? next : [plan] };
      }),
    );
  };

  const handleAdd = (kind: DiscountKind) => {
    setItems((prev) => [createEmptyRule(kind), ...prev]);
  };

  const handleDelete = (id: string) => {
    setItems((prev) => prev.filter((r) => r.id !== id));
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setStatus(null);
    try {
      const saved = await saveAdminDiscounts(items);
      setItems(saved.items);
      setStatus('Discounts & coupon codes published.');
      setTimeout(() => setStatus(null), 3500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save discounts.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyCode = async (id: string, code?: string) => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {}
  };

  const inputCls =
    'w-full text-xs px-2.5 py-2 rounded-lg border border-border-default bg-bg-surface-raised text-text-primary outline-none focus:border-border-strong';

  return (
    <div className="space-y-4">
      <div className="bg-bg-surface rounded-xl p-5 border border-border-default flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
            <Tag className="w-4 h-4 text-text-primary" />
            <span>Plan Discounts &amp; Coupon Codes</span>
          </h3>
          <p className="text-xs text-text-secondary mt-1">
            Create time-bound plan discounts or grant custom coupon codes. Validated strictly on the server during checkout and webhook verification.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {status && (
            <span className="text-xs font-medium text-[#2DD4A0] inline-flex items-center gap-1">
              <Check className="w-3.5 h-3.5" />
              <span>{status}</span>
            </span>
          )}
          <button type="button" onClick={() => handleAdd('campaign')} className="px-3 py-2 text-xs font-medium bg-bg-surface-raised hover:bg-btn-secondary-hover text-text-primary rounded-lg border border-border-default cursor-pointer inline-flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5" />
            <span>New Plan Discount</span>
          </button>
          <button type="button" onClick={() => handleAdd('coupon')} className="px-3 py-2 text-xs font-medium bg-bg-surface-raised hover:bg-btn-secondary-hover text-text-primary rounded-lg border border-border-default cursor-pointer inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Grant Coupon Code</span>
          </button>
          <button type="button" onClick={handleSave} disabled={saving || loading} className="px-4 py-2 text-xs font-semibold bg-btn-critical-bg text-btn-critical-fg disabled:bg-btn-disabled-bg rounded-lg border-0 cursor-pointer inline-flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Publish Discounts'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-bg-surface-raised border border-[#F0607A] text-xs text-[#F0607A]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-8 rounded-xl bg-bg-surface border border-border-default text-center text-xs text-text-secondary">
          Loading discounts &amp; coupons...
        </div>
      ) : items.length === 0 ? (
        <div className="p-8 rounded-xl bg-bg-surface border border-border-default text-center space-y-2">
          <p className="text-xs font-medium text-text-primary">No discounts or coupon codes configured yet.</p>
          <p className="text-xs text-text-secondary">Add a Plan Discount for automatic seasonal offers, or Grant Coupon Code to share private codes.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((rule) => {
            const now = Date.now();
            const live = isDiscountActiveAt(rule, now);
            const expired = now > rule.endsAt;
            const scheduled = rule.active && now < rule.startsAt;
            const badgeText = !rule.active ? 'Paused' : live ? 'Live' : expired ? 'Expired' : scheduled ? 'Scheduled' : 'Inactive';
            const badgeCls = live
              ? 'text-[#2DD4A0] border-[#2DD4A0]/30 bg-[#2DD4A0]/10'
              : expired
                ? 'text-[#F0607A] border-[#F0607A]/30 bg-[#F0607A]/10'
                : 'text-[#FFB020] border-[#FFB020]/30 bg-[#FFB020]/10';

            return (
              <div key={rule.id} className="bg-bg-surface rounded-xl p-4 border border-border-default space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold uppercase tracking-wider bg-bg-surface-raised border border-border-default text-text-primary">
                      {rule.kind === 'coupon' ? 'Coupon Code' : 'Plan Discount'}
                    </span>
                    <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${badgeCls}`}>
                      {badgeText}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-text-secondary">
                      Used: {rule.redemptionCount || 0}{rule.maxRedemptions ? ` / ${rule.maxRedemptions}` : ''}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 text-xs text-text-secondary cursor-pointer">
                      <input type="checkbox" checked={rule.active} onChange={(e) => updateItem(rule.id, { active: e.target.checked })} />
                      <span>Active</span>
                    </label>
                    <button type="button" onClick={() => handleDelete(rule.id)} className="p-1.5 rounded-lg text-text-secondary hover:text-[#F0607A] bg-transparent hover:bg-bg-surface-raised border-0 cursor-pointer" title="Delete discount">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-text-secondary mb-1">Discount Name</label>
                    <input type="text" value={rule.name} maxLength={80} onChange={(e) => updateItem(rule.id, { name: e.target.value })} placeholder="e.g. Launch Offer" className={inputCls} />
                  </div>

                  {rule.kind === 'coupon' && (
                    <div>
                      <label className="block text-[11px] font-medium text-text-secondary mb-1">Coupon Code</label>
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={rule.code || ''}
                          maxLength={24}
                          onChange={(e) => updateItem(rule.id, { code: normalizeCouponCode(e.target.value) })}
                          placeholder="LAUNCH25"
                          className={`${inputCls} font-mono uppercase`}
                        />
                        <button type="button" onClick={() => updateItem(rule.id, { code: generateRandomCode() })} className="px-2 py-2 text-[11px] font-medium bg-bg-surface-raised border border-border-default rounded-lg text-text-primary cursor-pointer shrink-0">
                          Gen
                        </button>
                        <button type="button" onClick={() => void handleCopyCode(rule.id, rule.code)} className="p-2 bg-bg-surface-raised border border-border-default rounded-lg text-text-primary cursor-pointer shrink-0" title="Copy code">
                          {copiedId === rule.id ? <Check className="w-3.5 h-3.5 text-[#2DD4A0]" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-medium text-text-secondary mb-1">Discount Type &amp; Value</label>
                    <div className="flex items-center gap-1.5">
                      <select
                        value={rule.discountType}
                        onChange={(e) => updateItem(rule.id, { discountType: e.target.value as DiscountValueType })}
                        className="text-xs px-2 py-2 rounded-lg border border-border-default bg-bg-surface-raised text-text-primary outline-none"
                      >
                        <option value="percent">% Off</option>
                        <option value="flat">Flat ₹ Off</option>
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={rule.discountType === 'percent' ? 95 : 1000}
                        value={rule.discountValue}
                        onChange={(e) => updateItem(rule.id, { discountValue: Number(e.target.value) || 1 })}
                        className={`${inputCls} font-mono tabular-nums`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-text-secondary mb-1">Max Uses (optional)</label>
                    <input
                      type="number"
                      min={1}
                      value={rule.maxRedemptions ?? ''}
                      onChange={(e) => updateItem(rule.id, { maxRedemptions: e.target.value ? Math.max(1, Number(e.target.value)) : null })}
                      placeholder="Unlimited"
                      className={`${inputCls} font-mono tabular-nums`}
                    />
                  </div>
                </div>

                {/* Duration & Plans */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-1 border-t border-border-default/60">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-text-secondary inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>Discount Duration</span>
                      </span>
                      <div className="flex items-center gap-1">
                        {DURATION_PRESETS.map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => {
                              const start = Date.now();
                              updateItem(rule.id, { startsAt: start, endsAt: start + preset.hours * 3600 * 1000 });
                            }}
                            className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-bg-surface-raised hover:bg-btn-secondary-hover border border-border-default text-text-secondary hover:text-text-primary cursor-pointer"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input type="datetime-local" value={toDatetimeLocal(rule.startsAt)} onChange={(e) => updateItem(rule.id, { startsAt: fromDatetimeLocal(e.target.value, rule.startsAt) })} className={`${inputCls} font-mono text-[11px]`} />
                      <input type="datetime-local" value={toDatetimeLocal(rule.endsAt)} onChange={(e) => updateItem(rule.id, { endsAt: fromDatetimeLocal(e.target.value, rule.endsAt) })} className={`${inputCls} font-mono text-[11px]`} />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-medium text-text-secondary">Applicable Plans</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {PAID_PLANS.map((p) => {
                        const selected = rule.applicablePlans.includes(p.id);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => togglePlan(rule.id, p.id)}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                              selected
                                ? 'bg-text-primary text-bg-app border-text-primary'
                                : 'bg-bg-surface-raised text-text-secondary border-border-default hover:text-text-primary'
                            }`}
                          >
                            {p.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
