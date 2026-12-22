import React, { useRef, useState } from 'react';
import { Camera, Loader2, Trash2 } from 'lucide-react';
import { processPortfolioImage } from '../../lib/imageUpload';

interface ProfileAvatarUploaderProps {
  currentPhotoUrl?: string | null;
  hasCustomPhoto?: boolean;
  fallbackInitial: string;
  onPhotoUploaded: (dataUrl: string) => void | Promise<void>;
  onPhotoRemoved?: () => void | Promise<void>;
  isSaving?: boolean;
  disabled?: boolean;
}

/**
 * Direct file-upload avatar component.
 * Allows users to upload their photo directly from device storage without entering external URLs.
 */
export const ProfileAvatarUploader: React.FC<ProfileAvatarUploaderProps> = ({
  currentPhotoUrl,
  hasCustomPhoto = false,
  fallbackInitial,
  onPhotoUploaded,
  onPhotoRemoved,
  isSaving = false,
  disabled = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const isBusy = isProcessing || isSaving;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setUploadError(null);

    try {
      const result = await processPortfolioImage(file, 1024, 0.88);
      await onPhotoUploaded(result.dataUrl);
    } catch (err: any) {
      setUploadError(err.message || 'Failed to process image');
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
      <div className="relative group shrink-0">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={handleFileChange}
          disabled={disabled || isBusy}
        />

        <div
          onClick={() => !disabled && !isBusy && fileInputRef.current?.click()}
          className="relative size-16 rounded-full cursor-pointer overflow-hidden border border-border-default bg-bg-surface-raised flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand"
          title="Click to upload profile photo directly from device"
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              if (!disabled && !isBusy) fileInputRef.current?.click();
            }
          }}
        >
          {isBusy ? (
            <Loader2 size={20} className="animate-spin text-text-secondary" />
          ) : currentPhotoUrl ? (
            <img
              src={currentPhotoUrl}
              alt="Profile Avatar"
              className="size-full object-cover"
              referrerPolicy="no-referrer"
              decoding="async"
            />
          ) : (
            <span className="text-xl font-bold text-text-secondary select-none">
              {fallbackInitial}
            </span>
          )}

          {/* Hover/focus overlay hint — invisible at rest so the uploaded photo is never obscured */}
          {!isBusy && (
            <div className="absolute inset-0 bg-bg-app/65 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 flex items-center justify-center transition-opacity duration-150 motion-reduce:transition-none">
              <Camera size={18} className="text-text-primary" />
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1.5 min-w-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled || isBusy}
            className="px-3 py-1.5 text-xs font-medium rounded-lg bg-bg-surface-raised border border-border-default hover:border-border-strong text-text-primary transition-colors duration-150 cursor-pointer disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg"
          >
            {isBusy ? 'Saving...' : hasCustomPhoto ? 'Change Photo' : 'Upload Photo'}
          </button>

          {hasCustomPhoto && onPhotoRemoved && (
            <button
              type="button"
              onClick={() => {
                setUploadError(null);
                void onPhotoRemoved();
              }}
              disabled={disabled || isBusy}
              className="p-1.5 text-text-secondary hover:text-accent-critical rounded-lg transition-colors duration-150 border-0 bg-transparent cursor-pointer"
              title="Remove custom photo and revert to Google account photo"
              aria-label="Remove custom photo"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>

        <p className="text-[11px] text-text-secondary">
          PNG, JPG, or WEBP. Syncs to your profile &amp; portfolio link preview.
        </p>

        {uploadError && (
          <p className="text-xs text-accent-critical font-medium">{uploadError}</p>
        )}
      </div>
    </div>
  );
};

export default ProfileAvatarUploader;
