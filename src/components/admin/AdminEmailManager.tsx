import React, { useState, useEffect } from 'react';
import { Mail, CheckCircle2, Send, Server, RefreshCw, Settings, AlertCircle } from 'lucide-react';
import { AUTOMATED_TRIGGERS } from './emailTriggersData';
import { auth } from '../../firebase';
import AdminEmailHistoryTable from './AdminEmailHistoryTable';
import AdminCampaignPlannerModal from './AdminCampaignPlannerModal';
import AdminAutomatedTriggersTable from './AdminAutomatedTriggersTable';
import { AdminUserUnified } from '../../hooks/useAdminUsersAndHistory';
import { safeReadJson } from '../../lib/safeJson';
import { requestGisAuthCode } from '../../lib/driveGis';

interface AdminEmailManagerProps {
  users?: AdminUserUnified[];
}

/**
 * AdminEmailManager renders direct Gmail connection management,
 * email infrastructure metrics, live test dispatch, campaign planner, and automated triggers.
 */
export default function AdminEmailManager({ users = [] }: AdminEmailManagerProps) {
  const [testEmail, setTestEmail] = useState('');
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);
  const [isCampaignModalOpen, setIsCampaignModalOpen] = useState(false);

  // Direct Gmail Connection State
  const [isGmailConnected, setIsGmailConnected] = useState(false);
  const [hasClientSecret, setHasClientSecret] = useState(false);
  const [hasRefreshToken, setHasRefreshToken] = useState(false);
  const [senderEmail, setSenderEmail] = useState('support.crestflow@gmail.com');
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [refreshToken, setRefreshToken] = useState('');
  const [configSaving, setConfigSaving] = useState(false);
  const [isAuthorizingOAuth, setIsAuthorizingOAuth] = useState(false);
  const [configFeedback, setConfigFeedback] = useState<string | null>(null);

  useEffect(() => {
    auth.currentUser?.getIdToken().then((token) => {
      if (!token) return;
      fetch('/api/admin/gmail/config', { headers: { Authorization: `Bearer ${token}` } })
        .then((r) => (r.ok ? safeReadJson<{
          isConnected?: boolean;
          clientId?: string;
          hasClientSecret?: boolean;
          hasRefreshToken?: boolean;
          senderEmail?: string;
        }>(r) : null))
        .then((d) => {
          if (!d) return;
          setIsGmailConnected(Boolean(d.isConnected));
          setHasClientSecret(Boolean(d.hasClientSecret));
          setHasRefreshToken(Boolean(d.hasRefreshToken));
          if (d.clientId) setClientId(d.clientId);
          if (d.senderEmail) setSenderEmail(d.senderEmail);
        })
        .catch(() => {});
    });
  }, []);

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    const recipient = testEmail.trim() || 'support.crestflow@gmail.com';
    setIsSendingTest(true);
    setTestResult(null);

    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Sign in as administrator to dispatch test emails');

      const res = await fetch('/api/notify/test-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ targetEmail: recipient }),
      });

      const data = (await res.json().catch(() => ({}))) as any;
      if (!res.ok || !data.success) throw new Error(data.error || `Dispatch failed (${res.status})`);

      setTestResult({
        success: true,
        message: `Live test email dispatched successfully to ${recipient} via ${data.provider || 'Direct Gmail'}.`,
      });
      setHistoryRefreshKey((prev) => prev + 1);
    } catch (err: any) {
      setTestResult({ success: false, message: `Failed to deliver test email: ${err.message}` });
    } finally {
      setIsSendingTest(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setConfigSaving(true);
    setConfigFeedback(null);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Admin authorization required');
      const res = await fetch('/api/admin/gmail/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ clientId: clientId.trim(), clientSecret: clientSecret.trim(), refreshToken: refreshToken.trim(), senderEmail }),
      });
      const data = await safeReadJson<{
        success?: boolean;
        isConnected?: boolean;
        hasClientSecret?: boolean;
        hasRefreshToken?: boolean;
        error?: string;
      }>(res);
      if (!res.ok || !data?.success) throw new Error(data?.error || 'Mailer API is unavailable in this preview environment.');
      setIsGmailConnected(Boolean(data.isConnected));
      setHasClientSecret(Boolean(data.hasClientSecret));
      setHasRefreshToken(Boolean(data.hasRefreshToken));
      setClientSecret('');
      setRefreshToken('');
      setConfigFeedback(data.isConnected ? 'Gmail API credentials saved and active.' : 'Saved partial credentials. All 3 OAuth fields are required to send mail.');
      if (data.isConnected) setIsConfigOpen(false);
    } catch (err: any) {
      setConfigFeedback(err.message);
    } finally {
      setConfigSaving(false);
    }
  };

  const handleConnectGoogleOAuth = async () => {
    setConfigFeedback(null);
    const trimmedClientId = clientId.trim();
    const trimmedSecret = clientSecret.trim();
    if (!trimmedClientId) {
      setConfigFeedback('Enter your Google OAuth Client ID first.');
      return;
    }
    if (!trimmedSecret && !hasClientSecret) {
      setConfigFeedback('Enter your Google OAuth Client Secret first.');
      return;
    }

    setIsAuthorizingOAuth(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Admin authorization required');

      const code = await requestGisAuthCode({
        clientId: trimmedClientId,
        scope: 'https://www.googleapis.com/auth/gmail.send',
        hintEmail: senderEmail,
        selectAccount: true,
        deniedMessage: 'Gmail send permission was denied. Authorize support.crestflow@gmail.com to enable mail dispatch.',
      });

      const res = await fetch('/api/admin/gmail/exchange', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          clientId: trimmedClientId,
          clientSecret: trimmedSecret,
          senderEmail,
          code,
        }),
      });
      const data = await safeReadJson<{ success?: boolean; isConnected?: boolean; message?: string; error?: string }>(res);
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Failed to exchange Google authorization code.');
      }

      setIsGmailConnected(true);
      setHasClientSecret(true);
      setHasRefreshToken(true);
      setClientSecret('');
      setRefreshToken('');
      setConfigFeedback(data.message || 'Direct Gmail OAuth connected.');
      setIsConfigOpen(false);
    } catch (err: any) {
      setConfigFeedback(err.message || 'Google OAuth authorization failed.');
    } finally {
      setIsAuthorizingOAuth(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Promotional Campaign & Bulk Mail Action Banner */}
      <div className="bg-bg-surface rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-border-default">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-accent-critical-critical" />
            <h2 className="text-sm sm:text-base font-bold text-text-primary">
              Promotional Campaigns & Bulk Mail
            </h2>
          </div>
          <p className="text-xs text-text-secondary max-w-2xl">
            Design announcements, target user cohorts or custom email lists, and broadcast directly through support.crestflow@gmail.com.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsConfigOpen((v) => !v)}
            className="px-3.5 py-2 bg-bg-surface hover:bg-bg-surface-raised text-text-secondary rounded-lg text-xs font-semibold cursor-pointer transition-colors duration-120 border-0 flex items-center gap-1.5 shrink-0"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Gmail API Settings</span>
          </button>
          <button
            type="button"
            onClick={() => setIsCampaignModalOpen(true)}
            className="px-4 py-2 bg-btn-critical-bg hover:bg-btn-critical-bg text-text-primary rounded-lg text-xs font-semibold cursor-pointer transition-colors duration-120 border-0 flex items-center justify-center gap-1.5 shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Plan & Send Bulk Mail</span>
          </button>
        </div>
      </div>

      {/* Gmail Config Modal / Drawer */}
      {isConfigOpen && (
        <div className="bg-bg-surface rounded-xl p-5 border border-border-default space-y-4">
          <div className="flex items-center justify-between border-b border-border-default pb-3">
            <div>
              <h3 className="text-sm font-semibold text-text-primary">Direct Gmail REST API Configuration</h3>
              <p className="text-xs text-text-secondary">Connect support.crestflow@gmail.com via Google Cloud OAuth2</p>
            </div>
            <button type="button" onClick={() => setIsConfigOpen(false)} className="text-xs text-text-secondary hover:text-text-primary bg-transparent border-none cursor-pointer">Close</button>
          </div>
          <form onSubmit={handleSaveConfig} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-text-secondary mb-1">
                Google Client ID <span className="font-normal">({clientId.trim() ? 'Set' : 'Missing'})</span>
              </label>
              <input type="text" value={clientId} onChange={(e) => setClientId(e.target.value)} placeholder="...apps.googleusercontent.com" className="w-full text-xs p-2 bg-bg-surface border border-border-default rounded text-text-primary outline-none" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-text-secondary mb-1">
                Google Client Secret <span className="font-normal">({hasClientSecret ? 'Stored' : 'Missing'})</span>
              </label>
              <input type="password" value={clientSecret} onChange={(e) => setClientSecret(e.target.value)} placeholder={hasClientSecret ? 'Stored (leave blank to keep)' : 'GOCSPX-...'} className="w-full text-xs p-2 bg-bg-surface border border-border-default rounded text-text-primary outline-none" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-text-secondary mb-1">
                Refresh Token (Offline Scope) <span className="font-normal">({hasRefreshToken ? 'Stored' : 'Missing'})</span>
              </label>
              <input type="password" value={refreshToken} onChange={(e) => setRefreshToken(e.target.value)} placeholder={hasRefreshToken ? 'Stored (leave blank to keep)' : '1//04... (or click Authorize below)'} className="w-full text-xs p-2 bg-bg-surface border border-border-default rounded text-text-primary outline-none" />
            </div>
            <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-2 pt-2">
              <span className={`text-xs ${configFeedback?.toLowerCase().includes('fail') || configFeedback?.toLowerCase().includes('missing') || configFeedback?.toLowerCase().includes('error') || configFeedback?.toLowerCase().includes('enter') ? 'text-accent-critical' : 'text-text-secondary'}`}>
                {configFeedback || 'Paste credentials manually or authorize directly with Google OAuth2 (gmail.send scope).'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleConnectGoogleOAuth}
                  disabled={isAuthorizingOAuth || configSaving}
                  className="px-3.5 py-2 bg-bg-surface-raised hover:bg-border-default text-text-primary border border-border-default rounded text-xs font-semibold cursor-pointer"
                >
                  {isAuthorizingOAuth ? 'Authorizing...' : 'Authorize via Google'}
                </button>
                <button type="submit" disabled={configSaving || isAuthorizingOAuth} className="px-4 py-2 bg-btn-critical-bg hover:bg-btn-critical-bg text-text-on-accent rounded text-xs font-semibold border-none cursor-pointer">{configSaving ? 'Saving...' : 'Save Gmail Connection'}</button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Top Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-bg-surface rounded-xl p-4 sm:p-5 space-y-1.5">
          <div className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Primary Sender</div>
          <div className="text-sm sm:text-base font-bold text-text-primary font-mono truncate">{senderEmail}</div>
          <div className={`text-xs font-medium flex items-center gap-1 ${isGmailConnected ? 'text-text-primary' : 'text-accent-critical'}`}>
            {isGmailConnected ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
            <span>{isGmailConnected ? 'Google API Active' : 'Not Connected (OAuth Required)'}</span>
          </div>
        </div>

        <div className="bg-bg-surface rounded-xl p-4 sm:p-5 space-y-1.5">
          <div className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Delivery Provider</div>
          <div className="text-xl sm:text-2xl font-bold text-text-primary">Direct GMail</div>
          <div className="text-xs text-text-secondary">Google Cloud Mail REST API</div>
        </div>

        <div className="bg-bg-surface rounded-xl p-4 sm:p-5 space-y-1.5">
          <div className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Engine Protocol</div>
          <div className="text-xl sm:text-2xl font-bold text-text-primary">OAuth2 MIME</div>
          <div className="text-xs text-text-secondary">500 Emails / Day Free</div>
        </div>

        <div className="bg-bg-surface rounded-xl p-4 sm:p-5 space-y-1.5">
          <div className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Automated Triggers</div>
          <div className="text-xl sm:text-2xl font-bold text-accent-critical">{AUTOMATED_TRIGGERS.length} Active</div>
          <div className="text-xs text-text-secondary">Zero Emojis &bull; Native Google Dispatch</div>
        </div>
      </div>

      {/* Provider Details & Test Sender Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-bg-surface rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-border-default pb-3">
            <div className="flex items-center gap-2">
              <Server className="w-4 h-4 text-text-secondary" />
              <h3 className="font-semibold text-sm text-text-primary">Connected Mail Infrastructure</h3>
            </div>
            <span className="text-xs text-text-secondary font-medium font-mono">support.crestflow@gmail.com</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3 bg-bg-surface rounded-lg space-y-1">
              <span className="text-text-secondary block font-medium">Mail Sender</span>
              <span className="font-mono text-text-primary font-semibold">support.crestflow@gmail.com</span>
            </div>
            <div className="p-3 bg-bg-surface rounded-lg space-y-1">
              <span className="text-text-secondary block font-medium">Google API Scope</span>
              <span className="font-mono text-text-primary font-semibold">gmail.send</span>
            </div>
            <div className="p-3 bg-bg-surface rounded-lg space-y-1">
              <span className="text-text-secondary block font-medium">Delivery Endpoint</span>
              <span className="font-mono text-text-primary font-semibold">gmail.googleapis.com</span>
            </div>
            <div className="p-3 bg-bg-surface rounded-lg space-y-1">
              <span className="text-text-secondary block font-medium">Sent Box Sync</span>
              <span className="font-mono text-text-primary font-semibold">Automatic in Gmail App</span>
            </div>
          </div>
          <p className="text-xs text-text-secondary leading-relaxed pt-1">
            Emails dispatched from CrestFlow originate directly from <strong>support.crestflow@gmail.com</strong> through Google's authenticated infrastructure.
          </p>
        </div>

        <div className="bg-bg-surface rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-border-default pb-3">
            <Mail className="w-4 h-4 text-text-secondary" />
            <h3 className="font-semibold text-sm text-text-primary">Send Test Dispatch</h3>
          </div>
          <form onSubmit={handleSendTest} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">Recipient Email</label>
              <input type="email" placeholder="support.crestflow@gmail.com" value={testEmail} onChange={(e) => setTestEmail(e.target.value)} className="w-full text-xs p-2.5 bg-bg-surface border border-border-default rounded-lg text-text-primary outline-none focus:border-border-default" />
            </div>
            <button type="submit" disabled={isSendingTest} className="w-full py-2 bg-btn-critical-bg hover:bg-btn-critical-bg disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg text-text-primary rounded-lg text-xs font-semibold cursor-pointer transition-colors duration-120 border-0 flex items-center justify-center gap-1.5">
              {isSendingTest ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>{isSendingTest ? 'Sending...' : 'Dispatch Live Test'}</span>
            </button>
          </form>
          {testResult && (
            <div className={`p-3 rounded-lg text-xs ${testResult.success ? 'bg-bg-surface text-text-primary border border-border-default' : 'bg-bg-surface-raised text-accent-critical border border-input-border-error'}`}>
              {testResult.message}
            </div>
          )}
        </div>
      </div>

      {/* Live Mail History Log with Clear History */}
      <AdminEmailHistoryTable refreshSignal={historyRefreshKey} />

      {/* Automated Triggers Directory Table */}
      <AdminAutomatedTriggersTable />

      {/* Promotional Campaign Planner & Bulk Mail Modal */}
      <AdminCampaignPlannerModal isOpen={isCampaignModalOpen} onClose={() => setIsCampaignModalOpen(false)} users={users} onCampaignDispatched={() => setHistoryRefreshKey((prev) => prev + 1)} />
    </div>
  );
}
