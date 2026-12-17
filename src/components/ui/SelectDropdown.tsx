import React, { useState } from 'react';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import { Check, ChevronDown } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';

export interface SelectDropdownOption {
  value: string;
  label: string;
  meta?: string;
}

interface SelectDropdownProps {
  id?: string;
  value: string;
  options: SelectDropdownOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  showPlaceholderOption?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
}

/**
 * Accessible monochrome dropdown selector with clear selection and hover highlights.
 */
export const SelectDropdown: React.FC<SelectDropdownProps> = ({
  id,
  value,
  options,
  onChange,
  placeholder = 'Select an option',
  showPlaceholderOption = true,
  disabled = false,
  ariaLabel,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const reduced = useReducedMotion();
  const selectedOption = options.find((opt) => opt.value === value);

  const handleSelect = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
  };

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          disabled={disabled}
          aria-expanded={open}
          aria-label={ariaLabel}
          className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 bg-bg-surface text-text-primary border border-border-default rounded-lg text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring ${
            disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:border-border-strong'
          } ${className}`}
        >
          <span className={`truncate ${selectedOption ? 'text-text-primary' : 'text-input-placeholder'}`}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          <ChevronDown
            size={14}
            className={`shrink-0 text-text-secondary transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </PopoverPrimitive.Trigger>

      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={6}
          style={{ width: 'var(--radix-popover-trigger-width)' }}
          className="z-[70] outline-none"
        >
          <motion.div
            initial={reduced ? false : { opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: reduced ? 0.01 : 0.15, ease: [0.22, 1, 0.36, 1] }}
            role="listbox"
            className="rounded-xl bg-bg-app border border-border-default p-1.5 shadow-[var(--shadow-3d)] max-h-64 overflow-y-auto space-y-0.5"
          >
            {showPlaceholderOption && (
              <button
                type="button"
                role="option"
                aria-selected={value === ''}
                onClick={() => handleSelect('')}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs text-left transition-colors cursor-pointer border-0 ${
                  value === ''
                    ? 'bg-pill-active-bg text-pill-active-fg font-semibold'
                    : 'bg-transparent text-text-secondary hover:bg-pill-hover-bg hover:text-text-primary'
                }`}
              >
                <span className="truncate">{placeholder}</span>
                {value === '' && <Check size={13} className="shrink-0" />}
              </button>
            )}

            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handleSelect(opt.value)}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs text-left transition-colors cursor-pointer border-0 ${
                    isSelected
                      ? 'bg-pill-active-bg text-pill-active-fg font-semibold'
                      : 'bg-transparent text-text-primary hover:bg-pill-hover-bg'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    {opt.meta && (
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-md ${
                          isSelected ? 'bg-bg-app/15 text-pill-active-fg' : 'bg-bg-surface text-text-secondary'
                        }`}
                      >
                        {opt.meta}
                      </span>
                    )}
                    {isSelected && <Check size={13} className="shrink-0" />}
                  </span>
                </button>
              );
            })}
          </motion.div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
};
