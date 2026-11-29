import React, { useMemo, useState } from 'react';
import { SAC_CODES, isValidSacCode } from '../../config/sacCodes';

interface SacPickerProps {
  value: string;
  onChange: (code: string) => void;
  disabled?: boolean;
}

/**
 * Searchable 6-digit SAC picker backed by src/config/sacCodes.ts (free-text 6-digit entry until CA codes are seeded).
 */
export const SacPicker: React.FC<SacPickerProps> = ({ value, onChange, disabled }) => {
  const [open, setOpen] = useState(false);

  const matches = useMemo(() => {
    const q = (value || '').trim().toLowerCase();
    if (!q) return SAC_CODES.slice(0, 8);
    return SAC_CODES.filter((s) => s.code.includes(q) || s.description.toLowerCase().includes(q)).slice(0, 8);
  }, [value]);

  const showInvalid = Boolean(value && !isValidSacCode(value));

  return (
    <div className="relative">
      <input
        type="text"
        maxLength={6}
        disabled={disabled}
        value={value}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
        placeholder="SAC (6 digits)"
        aria-label="SAC code"
        className={`w-full h-8 px-2 rounded bg-[#1B1B22] border text-xs font-mono text-[#F7F7F8] outline-none ${
          showInvalid ? 'border-[#F0607A]' : 'border-[#2A2A33] focus:border-[#F7F7F8]'
        }`}
      />
      {open && matches.length > 0 && (
        <div className="absolute left-0 right-0 top-full mt-1 z-30 rounded-lg bg-[#1B1B22] border border-[#2A2A33] shadow-lg max-h-40 overflow-y-auto">
          {matches.map((item) => (
            <button
              key={item.code}
              type="button"
              onMouseDown={() => onChange(item.code)}
              className="w-full text-left px-2.5 py-1.5 text-xs hover:bg-[#2A2A33] text-[#F7F7F8] cursor-pointer bg-transparent border-0"
            >
              <span className="font-mono font-semibold">{item.code}</span> — {item.description}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
