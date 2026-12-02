import React from 'react';
import { AUTOMATED_TRIGGERS } from './emailTriggersData';

export default function AdminAutomatedTriggersTable() {
  return (
    <div className="bg-bg-surface rounded-xl overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-border-default flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-sm text-text-primary">
            Automated Notification Directory
          </h3>
          <p className="text-xs text-text-secondary mt-0.5">
            Live lifecycle events triggered automatically across the platform
          </p>
        </div>
        <span className="text-xs text-text-secondary font-medium">
          {AUTOMATED_TRIGGERS.length} Operational
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-bg-surface text-text-secondary border-b border-border-default">
            <tr>
              <th className="py-2.5 px-4 font-semibold uppercase tracking-wider text-[11px]">Occasion</th>
              <th className="py-2.5 px-4 font-semibold uppercase tracking-wider text-[11px]">Trigger Condition</th>
              <th className="py-2.5 px-4 font-semibold uppercase tracking-wider text-[11px]">Recipient</th>
              <th className="py-2.5 px-4 font-semibold uppercase tracking-wider text-[11px]">Subject Template</th>
              <th className="py-2.5 px-4 font-semibold uppercase tracking-wider text-[11px]">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-default text-text-secondary">
            {AUTOMATED_TRIGGERS.map((t) => (
              <tr key={t.id} className="hover:bg-bg-surface transition-colors">
                <td className="py-3 px-4 font-semibold text-text-primary whitespace-nowrap">
                  {t.name}
                </td>
                <td className="py-3 px-4 text-text-secondary min-w-[200px]">
                  {t.triggerEvent}
                </td>
                <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] text-text-secondary">
                  {t.recipient}
                </td>
                <td className="py-3 px-4 text-text-secondary max-w-xs truncate" title={t.subject}>
                  {t.subject}
                </td>
                <td className="py-3 px-4 whitespace-nowrap text-accent-critical-critical font-medium">
                  &bull; {t.status}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

