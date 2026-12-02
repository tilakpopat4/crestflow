import React, { useRef, useState } from 'react';
import { Camera, Loader2, Trash2 } from 'lucide-react';
import { processProfileImage } from '../../lib/imageUpload';

interface ProfileAvatarUploaderProps {
  currentPhotoUrl?: string | null;
  fallbackInitial: string;
  onPhotoUploaded: (dataUrl: string) => void;
  onPhotoRemoved?: () => void;
  disabled?: boolean;
}

/**
 * Direct file-upload avatar component.
 * Allows users to upload their photo directly from device storage without entering external URLs.
 */
export const ProfileAvatarUploader: React.FC<ProfileAvatarUploaderProps> = ({
  currentPhotoUrl,
  fallbackInitial,
  onPhotoUploaded,
  onPhotoRemoved,
  disabled = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setUploadError(null);

    try {
      const result = await processProfileImage(file, 160, 0.82);
      onPhotoUploaded(result.dataUrl);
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
          disabled={disabled || isProcessing}
        />

        <div
          onClick={() => !disabled && !isProcessing && fileInputRef.current?.click()}
          className="relative size-16 rounded-full cursor-pointer overflow-hidden border-0 bg-bg-surface flex items-center justify-center transition-opacity"
          title="Click to upload profile photo directly from device"
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
        >
          {isProcessing ? (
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

          {/* Hover overlay hint */}
          <div className="absolute inset-0 bg-bg-app flex items-center justify-center transition-opacity">
            <Camera size={18} className="text-text-primary" />
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-1.5 min-w-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled || isProcessing}
            className="px-3 py-1.5 text-xs font-medium rounded-lg bg-bg-surface hover:bg-bg-surface-raised text-text-secondary transition-colors border-0 cursor-pointer disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg"
          >
            {isProcessing ? 'Processing...' : 'Upload Photo'}
          </button>

          {currentPhotoUrl && onPhotoRemoved && (
            <button
              type="button"
              onClick={onPhotoRemoved}
              disabled={disabled || isProcessing}
              className="p-1.5 text-text-secondary hover:text-accent-critical-critical rounded-lg transition-colors border-0 cursor-pointer"
              title="Remove uploaded photo"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>

        <p className="text-[11px] text-text-secondary">
          PNG, JPG, or WEBP.
        </p>

        {uploadError && (
          <p className="text-xs text-accent-critical-critical font-medium">{uploadError}</p>
        )}
      </div>
    </div>
  );
};

export default ProfileAvatarUploader;
