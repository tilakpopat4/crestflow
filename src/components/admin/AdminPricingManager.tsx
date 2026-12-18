import React, { useState, useEffect } from 'react';
import { RotateCcw, Check, CreditCard } from 'lucide-react';
import {
  usePricingConfig,
  PricingWallConfig,
  DEFAULT_PRICING_CONFIG,
} from '../../lib/pricingConfig';
import { PlanIntervalKey, PlanPricing } from '../../lib/subscriptionPlans';
import AdminPlanEditorCard from './AdminPlanEditorCard';
import AdminDiscountsManager from './AdminDiscountsManager';

/**
 * Admin manager for editing all Subscription Wall copy, Pricing Page copy,
 * and every plan's title, pricing, badge, description, features, disclosure, and extra info.
 * Persisted to Firestore (`system_settings/pricing_config`) via Worker API.
 */
export default function AdminPricingManager() {
  const { config, saveConfig, resetConfig, loading } = usePricingConfig();
  const [draft, setDraft] = useState<PricingWallConfig>(config);
  const [selectedPlanId, setSelectedPlanId] = useState<PlanIntervalKey>('trial');
  const [adminTab, setAdminTab] = useState<'plans' | 'discounts'>('plans');
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!loading) setDraft(config);
  }, [loading, config]);

  const showStatus = (msg: string) => {
    setErrorMessage(null);
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3500);
  };

  const handleSave = async () => {
    setSaving(true);
    setErrorMessage(null);
    try {
      const saved = await saveConfig(draft);
      setDraft(saved);
      showStatus('Subscription wall & plans published live.');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to save pricing configuration.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!window.confirm('Reset all subscription wall text and plan features back to default?')) return;
    setSaving(true);
    setErrorMessage(null);
    try {
      const reset = await resetConfig();
      setDraft(reset || DEFAULT_PRICING_CONFIG);
      showStatus('Subscription plans reset to defaults.');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to reset pricing configuration.');
    } finally {
      setSaving(false);
    }
  };

  const handlePlanChange = (updatedPlan: PlanPricing) => {
    setDraft((prev) => ({
      ...prev,
      plans: prev.plans.map((p) => (p.id === updatedPlan.id ? updatedPlan : p)),
    }));
  };

  const activePlan = draft.plans.find((p) => p.id === selectedPlanId) || draft.plans[0];
  const inputClass =
    'w-full text-xs p-2.5 rounded-lg border border-border-default bg-bg-surface text-text-primary outline-none focus:border-border-default';

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="bg-bg-surface rounded-xl p-5 border border-border-default flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-text-primary flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-accent-critical-critical" />
            <span>Subscription Wall &amp; Plans Editor</span>
          </h2>
          <p className="text-xs text-text-secondary mt-1">
            Edit headlines, terms, features, badges, and custom notes for every plan across the Subscription Wall, Pricing Page, and Upgrade Modal.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          {statusMessage && (
            <span className="text-xs font-medium text-accent-critical-critical inline-flex items-center gap-1">
              <Check className="w-3.5 h-3.5" />
              <span>{statusMessage}</span>
            </span>
          )}
          <button
            type="button"
            onClick={handleReset}
            disabled={saving}
            className="px-3 py-2 text-xs font-medium text-text-secondary hover:text-text-primary bg-bg-surface hover:bg-bg-surface-raised rounded-lg cursor-pointer border-0 inline-flex items-center gap-1.5 transition-colors duration-120"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 text-xs font-semibold text-text-primary bg-btn-critical-bg hover:bg-btn-critical-bg disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg rounded-lg cursor-pointer border-0 inline-flex items-center gap-1.5 transition-colors duration-120"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{saving ? 'Publishing...' : 'Save & Publish Live'}</span>
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="p-3.5 rounded-lg bg-bg-surface-raised border border-input-border-error text-xs text-accent-critical-critical">
          {errorMessage}
        </div>
      )}

      {/* Sub-navigation: Plans & Copy vs Discounts & Coupons */}
      <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-bg-surface border border-border-default">
        <button
          type="button"
          onClick={() => setAdminTab('plans')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border-0 cursor-pointer transition-colors ${
            adminTab === 'plans' ? 'bg-bg-surface-raised text-text-primary' : 'bg-transparent text-text-secondary hover:text-text-primary'
          }`}
        >
          Plans &amp; Copy
        </button>
        <button
          type="button"
          onClick={() => setAdminTab('discounts')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border-0 cursor-pointer transition-colors ${
            adminTab === 'discounts' ? 'bg-bg-surface-raised text-text-primary' : 'bg-transparent text-text-secondary hover:text-text-primary'
          }`}
        >
          Discounts &amp; Coupons
        </button>
      </div>

      {adminTab === 'discounts' ? (
        <AdminDiscountsManager />
      ) : (
        <>
      {/* Section 1: Plan Selector & Plan Editor */}
      <div className="space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-bg-surface rounded-lg border border-border-default">
          {draft.plans.map((p) => {
            const isSelected = p.id === selectedPlanId;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPlanId(p.id)}
                className={`px-3 py-2 rounded-lg text-xs border-0 cursor-pointer transition-colors duration-120 text-center ${
                  isSelected
                    ? 'bg-bg-surface-raised text-text-primary font-semibold'
                    : 'bg-transparent text-text-secondary hover:text-text-primary font-medium'
                }`}
              >
                <div className="truncate">{p.tabLabel || p.name.replace('Pro ', '')}</div>
                <div className={`text-[11px] mt-0.5 ${isSelected ? 'text-text-secondary' : 'text-text-secondary'}`}>
                  {p.price === 0 ? 'Free' : `₹${p.price.toLocaleString('en-IN')}`}
                </div>
              </button>
            );
          })}
        </div>

        {activePlan && (
          <AdminPlanEditorCard plan={activePlan} onChange={handlePlanChange} />
        )}
      </div>

      {/* Section 2: Global Subscription Wall & Pricing Page Copy */}
      <div className="bg-bg-surface rounded-xl p-5 border border-border-default space-y-4">
        <h3 className="text-xs font-bold text-text-secondary uppercase tracking-wider">
          Subscription Wall &amp; Pricing Page Headings &amp; Terms
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">
              Subscription Wall Heading
            </label>
            <input
              type="text"
              value={draft.wallTitle}
              onChange={(e) => setDraft({ ...draft, wallTitle: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">
              Public Pricing Page Heading
            </label>
            <input
              type="text"
              value={draft.pricingTitle}
              onChange={(e) => setDraft({ ...draft, pricingTitle: e.target.value })}
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">
              Subscription Wall Subtitle
            </label>
            <textarea
              rows={2}
              value={draft.wallSubtitle}
              onChange={(e) => setDraft({ ...draft, wallSubtitle: e.target.value })}
              className={`${inputClass} resize-y`}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">
              Public Pricing Page Subtitle
            </label>
            <textarea
              rows={2}
              value={draft.pricingSubtitle}
              onChange={(e) => setDraft({ ...draft, pricingSubtitle: e.target.value })}
              className={`${inputClass} resize-y`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">
              Terms Box Title (Pricing Page)
            </label>
            <input
              type="text"
              value={draft.termsTitle}
              onChange={(e) => setDraft({ ...draft, termsTitle: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">
              Checkout Footer Note (Subscription Wall)
            </label>
            <input
              type="text"
              value={draft.footerNote}
              onChange={(e) => setDraft({ ...draft, footerNote: e.target.value })}
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-text-secondary mb-1">
            Terms &amp; Policy Body Text
          </label>
          <textarea
            rows={3}
            value={draft.termsBody}
            onChange={(e) => setDraft({ ...draft, termsBody: e.target.value })}
            className={`${inputClass} resize-y`}
          />
        </div>
      </div>
        </>
      )}
    </div>
  );
}
