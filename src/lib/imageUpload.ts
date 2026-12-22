/**
 * Utility to process, resize, and compress user-uploaded profile pictures.
 * Direct file uploads without requiring third-party image hosting links.
 */

export interface ProcessedImageResult {
  dataUrl: string;
  sizeBytes: number;
}

export interface ProcessedPortfolioImageResult extends ProcessedImageResult {
  width: number;
  height: number;
  isPortrait: boolean;
}

const PORTFOLIO_IMAGE_MAX_DATA_URL_LEN = 240000;

/**
 * Compresses an uploaded portfolio image while preserving its natural aspect ratio.
 * Automatically steps down scale/quality so the resulting WebP/JPEG data URL fits safely
 * inside Firestore's document size limits (<= 240,000 chars).
 */
export async function processPortfolioImage(
  file: File,
  maxEdge: number = 1280,
  initialQuality: number = 0.82,
): Promise<ProcessedPortfolioImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid image file (PNG, JPG, or WEBP).');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Image size exceeds 15MB limit. Please select a smaller photo.');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Failed to decode image file.'));
      img.onload = () => {
        try {
          const { naturalWidth: nw, naturalHeight: nh } = img;
          if (!nw || !nh) {
            return reject(new Error('Invalid image dimensions.'));
          }
          const scaleAttempts = [maxEdge, 1024, 860, 720, 600];
          const qualityAttempts = [initialQuality, 0.72, 0.62, 0.52];
          let chosenUrl = '';
          let chosenW = nw;
          let chosenH = nh;

          for (const edge of scaleAttempts) {
            const ratio = Math.min(1, edge / Math.max(nw, nh));
            const tw = Math.max(1, Math.round(nw * ratio));
            const th = Math.max(1, Math.round(nh * ratio));
            const canvas = document.createElement('canvas');
            canvas.width = tw;
            canvas.height = th;
            const ctx = canvas.getContext('2d');
            if (!ctx) return reject(new Error('Canvas 2D context is unavailable.'));
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, tw, th);

            for (const q of qualityAttempts) {
              const webpUrl = canvas.toDataURL('image/webp', q);
              const candidate = webpUrl.startsWith('data:image/webp')
                ? webpUrl
                : canvas.toDataURL('image/jpeg', q);
              chosenUrl = candidate;
              chosenW = tw;
              chosenH = th;
              if (candidate.length <= PORTFOLIO_IMAGE_MAX_DATA_URL_LEN) {
                return resolve({
                  dataUrl: candidate,
                  width: tw,
                  height: th,
                  isPortrait: th > tw * 1.05,
                  sizeBytes: Math.round((candidate.length * 3) / 4),
                });
              }
            }
          }

          if (chosenUrl.length > PORTFOLIO_IMAGE_MAX_DATA_URL_LEN) {
            return reject(new Error('Image is still too large after compression. Try a smaller photo.'));
          }
          resolve({
            dataUrl: chosenUrl,
            width: chosenW,
            height: chosenH,
            isPortrait: chosenH > chosenW * 1.05,
            sizeBytes: Math.round((chosenUrl.length * 3) / 4),
          });
        } catch (err: any) {
          reject(new Error(err?.message || 'Error processing portfolio image.'));
        }
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Reads an image File from device, crops it to a center square,
 * and encodes it in lossless WebP (falling back to PNG) for minimum size with maximum detail.
 */
export async function processProfileImage(
  file: File,
  targetSize: number = 320,
  quality: number = 1.0
): Promise<ProcessedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid image file (PNG, JPG, or WEBP).');
  }

  // 10MB client guard
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image size exceeds 10MB limit. Please select a smaller photo.');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Failed to parse image file.'));
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = targetSize;
          canvas.height = targetSize;
          const ctx = canvas.getContext('2d');

          if (!ctx) {
            return reject(new Error('Canvas 2D context is unavailable.'));
          }

          // Center-crop square math
          const { naturalWidth: w, naturalHeight: h } = img;
          const minDim = Math.min(w, h);
          const sx = (w - minDim) / 2;
          const sy = (h - minDim) / 2;

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, targetSize, targetSize);

          const webpUrl = canvas.toDataURL('image/webp', quality);
          const pngUrl = canvas.toDataURL('image/png');
          const dataUrl =
            webpUrl.startsWith('data:image/webp') && webpUrl.length <= pngUrl.length
              ? webpUrl
              : pngUrl;
          resolve({
            dataUrl,
            sizeBytes: Math.round((dataUrl.length * 3) / 4),
          });
        } catch (err: any) {
          reject(new Error(err?.message || 'Error processing image canvas.'));
        }
      };
      img.src = reader.result as string;
    };

    reader.readAsDataURL(file);
  });
}
