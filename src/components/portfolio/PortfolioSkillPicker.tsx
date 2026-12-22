import React, { useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { crestEngine } from '../../lib/crestEngine';

interface PortfolioSkillPickerProps {
  skillsText: string;
  setSkillsText: (v: string) => void;
  inputCls: string;
}

/**
 * Interactive skill & tool picker powered by crestEngine + thesvg/skill-icons.
 * Shows live circular icon matches as users search or add skills.
 */
export const PortfolioSkillPicker: React.FC<PortfolioSkillPickerProps> = ({
  skillsText,
  setSkillsText,
  inputCls,
}) => {
  const [query, setQuery] = useState('');

  const currentSkills = useMemo(
    () =>
      skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    [skillsText],
  );

  const resolvedCurrent = useMemo(
    () => crestEngine.resolveSkills(currentSkills),
    [currentSkills],
  );

  const suggestions = useMemo(() => {
    const activeSet = new Set(currentSkills.map((s) => s.toLowerCase()));
    return crestEngine
      .searchSkills(query, 16)
      .filter((item) => !activeSet.has(item.label.toLowerCase()))
      .slice(0, 8);
  }, [query, currentSkills]);

  const addSkill = (label: string) => {
    const trimmed = label.trim();
    if (!trimmed) return;
    const exists = currentSkills.some((s) => s.toLowerCase() === trimmed.toLowerCase());
    if (exists) {
      setQuery('');
      return;
    }
    setSkillsText([...currentSkills, trimmed].join(', '));
    setQuery('');
  };

  const removeSkill = (label: string) => {
    setSkillsText(
      currentSkills
        .filter((s) => s.toLowerCase() !== label.toLowerCase())
        .join(', '),
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-xs font-semibold text-text-secondary">
          Tools &amp; Skills (auto-matched with thesvg icons)
        </label>
        <span className="text-[11px] font-mono tabular-nums text-text-secondary">
          {resolvedCurrent.length}/20
        </span>
      </div>

      <div className="flex flex-wrap sm:flex-nowrap gap-2">
        <div className="relative flex-1 min-w-0">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            placeholder="Search or add skill (e.g. Premiere Pro, DaVinci Resolve, Figma)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addSkill(query);
              }
            }}
            className={`${inputCls} pl-8`}
          />
        </div>
        <button
          type="button"
          onClick={() => addSkill(query)}
          disabled={!query.trim()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-bg-surface-raised hover:bg-btn-secondary-hover border-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
        >
          <Plus size={13} />
          Add
        </button>
      </div>

      {resolvedCurrent.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {resolvedCurrent.map((skill) => (
            <span
              key={skill.id}
              className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full bg-bg-surface-raised text-xs text-text-primary"
            >
              <span
                className="w-5 h-5 rounded-full overflow-hidden inline-flex items-center justify-center shrink-0 text-[9px] font-bold"
                style={{
                  backgroundColor: skill.bg || '#1B1B22',
                  color: '#F7F7F8',
                }}
              >
                {skill.src ? (
                  <img
                    src={skill.src}
                    alt=""
                    className={
                      skill.fullBleed
                        ? 'w-full h-full object-cover'
                        : 'w-3.5 h-3.5 object-contain'
                    }
                  />
                ) : (
                  skill.label.slice(0, 2).toUpperCase()
                )}
              </span>
              <span className="font-medium">{skill.label}</span>
              <button
                type="button"
                aria-label={`Remove ${skill.label}`}
                onClick={() => removeSkill(skill.label)}
                className="text-text-secondary hover:text-accent-critical bg-transparent border-0 cursor-pointer p-0"
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}

      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {suggestions.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => addSkill(item.label)}
              className="inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full bg-bg-app hover:bg-bg-surface-raised border border-border-default text-[11px] text-text-secondary hover:text-text-primary cursor-pointer transition-colors"
            >
              <span
                className="w-4 h-4 rounded-full overflow-hidden inline-flex items-center justify-center shrink-0"
                style={{ backgroundColor: item.bg || '#FFFFFF' }}
              >
                <img
                  src={item.src}
                  alt=""
                  className={
                    item.fullBleed
                      ? 'w-full h-full object-cover'
                      : 'w-3 h-3 object-contain'
                  }
                />
              </span>
              <span>+ {item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
