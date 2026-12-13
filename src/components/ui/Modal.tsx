import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  className?: string;
}

const maxWidthMap = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
};

/**
 * Standard Design System Modal.
 * Subtle backdrop with level 2 bg-surface-raised card and 1px border-default border.
 */
export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  maxWidth = 'md',
  className,
}: ModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const dialog = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111111]/45 backdrop-blur-[2px] select-none"
      onClick={onClose}
    >
      <div
        className={cn(
          "w-full bg-bg-app border border-border-default rounded-[16px] overflow-hidden transition-colors duration-200 text-text-primary cf-nav-active-3d",
          maxWidthMap[maxWidth],
          className
        )}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {(title || description) && (
          <div className="flex items-start justify-between p-5 sm:p-6 border-b border-border-default">
            <div className="space-y-1 min-w-0 pr-4">
              {title && (
                <h3 className="font-sans text-lg sm:text-xl font-semibold text-text-primary tracking-[-0.02em] truncate">
                  {title}
                </h3>
              )}
              {description && (
                <p className="text-xs text-text-secondary leading-relaxed">
                  {description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-pill-inactive-fg hover:text-pill-hover-fg hover:bg-pill-hover-bg rounded-lg transition-colors duration-150 border-0 cursor-pointer shrink-0"
              title="Close modal"
            >
              <X size={16} strokeWidth={1.5} />
            </button>
          </div>
        )}
        <div className="p-4 sm:p-5">{children}</div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(dialog, document.body) : dialog;
}

export default Modal;
