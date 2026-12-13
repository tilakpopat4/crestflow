import React from 'react';

export const KpiPillBars: React.FC = () => (
  <div className="flex items-end gap-1.5 h-10 shrink-0" aria-hidden="true">
    <span className="w-2.5 h-6 rounded-md bg-white/25" />
    <span className="w-2.5 h-8 rounded-md bg-white/45" />
    <span className="w-2.5 h-10 rounded-md bg-white shadow-xs" />
  </div>
);

export const KpiSparkline: React.FC = () => (
  <svg width="72" height="32" viewBox="0 0 72 32" fill="none" aria-hidden="true" className="shrink-0">
    <path
      d="M4 26 L18 19 L30 22 L44 10 L56 15 L66 7"
      stroke="#111111"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="66" cy="7" r="3" fill="#FFFFFF" stroke="#111111" strokeWidth="1.8" />
  </svg>
);

export const KpiRingGauge: React.FC<{ hasOverdue: boolean }> = ({ hasOverdue }) => {
  const stroke = hasOverdue ? '#E1002D' : '#111111';
  const pctLabel = hasOverdue ? '!' : '100%';
  return (
    <div className="relative w-11 h-11 flex items-center justify-center shrink-0" aria-hidden="true">
      <svg width="44" height="44" viewBox="0 0 44 44" className="-rotate-90">
        <circle cx="22" cy="22" r="17" fill="none" stroke="rgba(17,17,17,0.12)" strokeWidth="4" />
        <circle
          cx="22"
          cy="22"
          r="17"
          fill="none"
          stroke={stroke}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray="106.8"
          strokeDashoffset={hasOverdue ? '32' : '0'}
        />
      </svg>
      <span className="cf-dash-allo-num absolute text-[10px] font-semibold text-text-primary">
        {pctLabel}
      </span>
    </div>
  );
};

export const KpiEqualizer: React.FC = () => {
  const heights = [45, 70, 55, 85, 62, 78, 52, 92];
  return (
    <div className="flex items-end gap-1 h-9 shrink-0" aria-hidden="true">
      {heights.map((h, i) => (
        <span
          key={i}
          style={{ height: `${h}%` }}
          className={`w-1.5 rounded-full ${i === heights.length - 1 ? 'bg-[#111111]' : 'bg-black/20'}`}
        />
      ))}
    </div>
  );
};
