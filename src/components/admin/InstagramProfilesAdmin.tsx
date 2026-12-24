import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Upload, Search, AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { InstagramProfileImage } from '../ui/InstagramProfileImage';

interface ProfileRow {
  id: string;
  username: string;
  profile_url: string;
  storage_url: string | null;
  status: string;
  last_fetched_at: string | null;
  last_error: string | null;
}

interface PipelineSummary {
  totalProfiles: number;
  activeImages: number;
  failedProfiles: number;
  pendingJobs: number;
  expiredOrUnavailable: number;
  rateLimitedProfiles: number;
  lastSuccessfulRefresh: string | null;
}

interface QueueMetrics {
  mode: string;
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  deadLetter: number;
}

interface FetchErrorLog {
  id: string;
  profile_id: string;
  status: string;
  error_message: string | null;
  created_at: string;
}

export const InstagramProfilesAdmin: React.FC<{ adminKey?: string }> = ({ adminKey }) => {
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [summary, setSummary] = useState<PipelineSummary | null>(null);
  const [queue, setQueue] = useState<QueueMetrics | null>(null);
  const [errors, setErrors] = useState<FetchErrorLog[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [csvText, setCsvText] = useState('');
  const [busy, setBusy] = useState(false);

  const authHeaders = useCallback(
    (): Record<string, string> => (adminKey ? { 'x-admin-key': adminKey } : {}),
    [adminKey],
  );

  const loadData = useCallback(async () => {
    const [listRes, jobsRes] = await Promise.all([
      fetch(
        `/api/profiles?page=${page}&limit=12&status=${encodeURIComponent(statusFilter)}&search=${encodeURIComponent(search)}`,
        { headers: authHeaders() },
      ),
      fetch('/api/jobs/status', { headers: authHeaders() }),
    ]);
    if (listRes.ok) {
      const json = await listRes.json();
      setProfiles(json.items || []);
      setTotal(json.total || 0);
      if (json.summary) setSummary(json.summary);
    }
    if (jobsRes.ok) {
      const j = await jobsRes.json();
      if (j.summary) setSummary(j.summary);
      if (j.queue) setQueue(j.queue);
      setErrors(j.recentErrors || []);
    }
  }, [authHeaders, page, search, statusFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleBulkImport = async () => {
    if (!csvText.trim()) return;
    setBusy(true);
    try {
      await fetch('/api/profiles/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ csv: csvText }),
      });
      setCsvText('');
      await loadData();
    } finally {
      setBusy(false);
    }
  };

  const handleCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvText(await file.text());
  };

  const handleRefreshOne = async (id: string) => {
    setBusy(true);
    try {
      await fetch(`/api/profiles/${encodeURIComponent(id)}/refresh`, {
        method: 'POST',
        headers: authHeaders(),
      });
      await loadData();
    } finally {
      setBusy(false);
    }
  };

  const handleBulkRefresh = async () => {
    setBusy(true);
    try {
      await fetch('/api/profiles/bulk-refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({}),
      });
      await loadData();
    } finally {
      setBusy(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / 12));

  return (
    <div className="space-y-6 text-[#F7F7F8]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Instagram Profile Picture Pipeline</h2>
          <p className="text-xs text-[#A1A1AA]">
            Authorized Graph API sync, Redis + R2 caching, and BullMQ refresh queue.
          </p>
        </div>
        <button
          type="button"
          onClick={handleBulkRefresh}
          disabled={busy}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#E0002B] text-[#F7F7F8] cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={14} /> Bulk Refresh Due
        </button>
      </div>

      {/* Metrics Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Profiles', val: summary?.totalProfiles ?? 0 },
          { label: 'Active Images', val: summary?.activeImages ?? 0 },
          { label: 'Failed Profiles', val: summary?.failedProfiles ?? 0 },
          { label: 'Pending Jobs', val: summary?.pendingJobs ?? 0 },
          { label: 'Expired / Unavail', val: summary?.expiredOrUnavailable ?? 0 },
          { label: 'Queue Active', val: queue?.active ?? 0 },
        ].map((card) => (
          <div key={card.label} className="p-3.5 rounded-xl bg-[#131318] border border-[#2A2A33]">
            <p className="text-[11px] text-[#A1A1AA]">{card.label}</p>
            <p className="text-xl font-mono tabular-nums font-semibold mt-1">{card.val}</p>
          </div>
        ))}
      </div>

      {/* Bulk CSV Import */}
      <div className="p-4 rounded-xl bg-[#131318] border border-[#2A2A33] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold">Bulk CSV / URL Import</span>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1B1B22] border border-[#2A2A33] text-xs cursor-pointer">
            <Upload size={13} /> Upload CSV
            <input type="file" accept=".csv,text/csv" onChange={handleCsvFile} className="hidden" />
          </label>
        </div>
        <textarea
          rows={3}
          placeholder="Paste Instagram URLs or CSV lines (one per line)..."
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          className="w-full rounded-lg bg-[#1B1B22] border border-[#2A2A33] p-2.5 text-xs text-[#F7F7F8] outline-none"
        />
        <button
          type="button"
          onClick={handleBulkImport}
          disabled={busy || !csvText.trim()}
          className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#1B1B22] border border-[#2A2A33] text-[#F7F7F8] cursor-pointer disabled:opacity-50"
        >
          Import &amp; Queue Profiles
        </button>
      </div>

      {/* Search & Status Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#A1A1AA]" />
          <input
            type="text"
            placeholder="Search username..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#131318] border border-[#2A2A33] text-xs text-[#F7F7F8] outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['all', 'active', 'pending', 'expired', 'failed', 'rate_limited'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setStatusFilter(st);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize border cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#F7F7F8] text-[#0B0B0E] border-[#F7F7F8]'
                  : 'bg-[#1B1B22] text-[#A1A1AA] border-[#2A2A33]'
              }`}
            >
              {st.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Profiles Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {profiles.map((p) => (
          <div key={p.id} className="p-3.5 rounded-xl bg-[#131318] border border-[#2A2A33] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <InstagramProfileImage profileId={p.id} username={p.username} cdnUrl={p.storage_url} size="md" />
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">@{p.username}</p>
                <p className="text-[11px] text-[#A1A1AA] inline-flex items-center gap-1">
                  {p.status === 'active' ? <CheckCircle2 size={11} className="text-[#2DD4A0]" /> : p.status === 'failed' ? <AlertCircle size={11} className="text-[#F0607A]" /> : <Clock size={11} className="text-[#FFB020]" />}
                  {p.status}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleRefreshOne(p.id)}
              disabled={busy}
              aria-label={`Refresh @${p.username}`}
              className="p-2 rounded-lg bg-[#1B1B22] border border-[#2A2A33] text-[#F7F7F8] cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={13} />
            </button>
          </div>
        ))}
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
        <span>Page {page} of {totalPages} ({total} total)</span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1 rounded bg-[#1B1B22] border border-[#2A2A33] disabled:opacity-40 cursor-pointer"
          >
            Prev
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1 rounded bg-[#1B1B22] border border-[#2A2A33] disabled:opacity-40 cursor-pointer"
          >
            Next
          </button>
        </div>
      </div>

      {/* Recent Error Logs */}
      {errors.length > 0 && (
        <div className="p-4 rounded-xl bg-[#131318] border border-[#2A2A33] space-y-2">
          <h3 className="text-xs font-semibold text-[#F0607A]">Recent Error Logs</h3>
          <div className="space-y-1.5 max-h-48 overflow-y-auto text-[11px] font-mono">
            {errors.map((err) => (
              <div key={err.id} className="text-[#A1A1AA]">
                [{err.status}] {err.error_message || 'Unknown error'}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
