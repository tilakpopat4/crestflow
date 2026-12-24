import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert, UserCheck } from 'lucide-react';
import { InstagramProfileImage } from '../ui/InstagramProfileImage';

interface UnassignedProfileRow {
  id: string;
  username: string;
  profile_url: string;
  storage_url: string | null;
  image_url: string | null;
  legacy_record_id: string | null;
  legacy_source: string | null;
  suggested_client_id: string | null;
  suggested_reason: string | null;
  migration_status: string;
}

interface ClientOption {
  id: string;
  name: string;
  email: string | null;
}

interface MigrationReport {
  runId: string;
  completedAt: string;
  totalDiscovered: number;
  successfullyMigrated: number;
  duplicates: number;
  unassigned: number;
  missingData: number;
  conflicts: number;
  failures: number;
}

/**
 * Dedicated admin view for reviewing Unassigned / Conflicting legacy Instagram profiles
 * and manually assigning them to an authoritative Client Container with confirmation.
 */
export const LegacyInstagramProfilesPage: React.FC<{ adminKey?: string }> = ({ adminKey }) => {
  const [items, setItems] = useState<UnassignedProfileRow[]>([]);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [report, setReport] = useState<MigrationReport | null>(null);
  const [selectedClients, setSelectedClients] = useState<Record<string, string>>({});
  const [pendingConfirmId, setPendingConfirmId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const authHeaders = useCallback(
    (): Record<string, string> => (adminKey ? { 'x-admin-key': adminKey } : {}),
    [adminKey],
  );

  const loadUnassigned = useCallback(async () => {
    const res = await fetch('/api/profiles/unassigned', { headers: authHeaders() });
    if (!res.ok) return;
    const json = await res.json();
    setItems(json.items || []);
    setClients(json.clients || []);
    if (json.report) setReport(json.report);
  }, [authHeaders]);

  useEffect(() => {
    void loadUnassigned();
  }, [loadUnassigned]);

  const confirmAssign = async (profileId: string) => {
    const row = items.find((i) => i.id === profileId);
    const clientId = selectedClients[profileId] || row?.suggested_client_id || '';
    if (!clientId) {
      setErrorMsg('Select a target Client Container before confirming.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/profiles/${encodeURIComponent(profileId)}/assign-client`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ clientId, confirmed: true }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(json.error || 'Could not assign profile.');
        return;
      }
      setPendingConfirmId(null);
      await loadUnassigned();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 text-[#F7F7F8]">
      <div>
        <h2 className="text-lg font-semibold">Legacy Instagram Profiles</h2>
        <p className="text-xs text-[#A1A1AA]">
          Unassigned or conflicting legacy Instagram records awaiting verified Client Container assignment.
        </p>
      </div>

      {report && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {[
            { label: 'Discovered', val: report.totalDiscovered },
            { label: 'Migrated', val: report.successfullyMigrated },
            { label: 'Duplicates', val: report.duplicates },
            { label: 'Unassigned', val: report.unassigned },
            { label: 'Missing Data', val: report.missingData },
            { label: 'Conflicts', val: report.conflicts },
            { label: 'Failures', val: report.failures },
          ].map((stat) => (
            <div key={stat.label} className="p-3 rounded-xl bg-[#131318] border border-[#2A2A33]">
              <p className="text-[11px] text-[#A1A1AA]">{stat.label}</p>
              <p className="text-lg font-mono tabular-nums font-semibold mt-0.5">{stat.val}</p>
            </div>
          ))}
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-[#131318] border border-[#F0607A]/50 text-xs text-[#F0607A] flex items-center gap-2">
          <AlertTriangle size={14} /> {errorMsg}
        </div>
      )}

      {items.length === 0 ? (
        <div className="p-6 rounded-xl bg-[#131318] border border-[#2A2A33] text-xs text-[#A1A1AA] flex items-center gap-2">
          <CheckCircle2 size={15} className="text-[#2DD4A0]" />
          All legacy Instagram profiles are assigned to verified Client Containers.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((row) => {
            const chosenClientId = selectedClients[row.id] ?? row.suggested_client_id ?? '';
            const isConfirming = pendingConfirmId === row.id;
            return (
              <div
                key={row.id}
                className="p-4 rounded-xl bg-[#131318] border border-[#2A2A33] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <InstagramProfileImage
                    profileId={row.id}
                    username={row.username}
                    cdnUrl={row.storage_url || row.image_url}
                    size="lg"
                  />
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">@{row.username}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                          row.migration_status === 'conflict'
                            ? 'text-[#F0607A] border-[#F0607A]/40 bg-[#F0607A]/10'
                            : 'text-[#FFB020] border-[#FFB020]/40 bg-[#FFB020]/10'
                        }`}
                      >
                        {row.migration_status === 'conflict' ? (
                          <span className="inline-flex items-center gap-1">
                            <ShieldAlert size={11} /> conflict
                          </span>
                        ) : (
                          'unassigned'
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-[#A1A1AA] truncate">{row.profile_url}</p>
                    <p className="text-[11px] font-mono text-[#A1A1AA]">
                      Legacy ID: {row.legacy_record_id || row.id} · Source: {row.legacy_source || 'legacy'}
                    </p>
                    {row.suggested_reason && (
                      <p className="text-[11px] text-[#FFB020]">
                        Suggested ({row.suggested_client_id}): {row.suggested_reason}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    value={chosenClientId}
                    onChange={(e) => {
                      setPendingConfirmId(null);
                      setSelectedClients((prev) => ({ ...prev, [row.id]: e.target.value }));
                    }}
                    className="px-3 py-2 rounded-lg bg-[#1B1B22] border border-[#2A2A33] text-xs text-[#F7F7F8] outline-none"
                  >
                    <option value="">Select Client Container...</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.id})
                      </option>
                    ))}
                  </select>

                  {isConfirming ? (
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy || !chosenClientId}
                        onClick={() => confirmAssign(row.id)}
                        className="px-3 py-2 rounded-lg text-xs font-semibold bg-[#2DD4A0] text-[#0B0B0E] cursor-pointer disabled:opacity-50"
                      >
                        Confirm Ownership
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingConfirmId(null)}
                        className="px-3 py-2 rounded-lg text-xs bg-[#1B1B22] border border-[#2A2A33] text-[#A1A1AA] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!chosenClientId}
                      onClick={() => setPendingConfirmId(row.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#E0002B] text-[#F7F7F8] cursor-pointer disabled:opacity-40"
                    >
                      <UserCheck size={13} /> Assign Client
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
