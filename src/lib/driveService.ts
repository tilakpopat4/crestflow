import {
  setDriveAccessToken, getDriveAccessToken, hasPersistedDriveConnection,
  checkDriveConnectionStatus, fetchServerDriveToken, acquireDriveAccessToken,
  disconnectGoogleDrive, DriveConnectionStatus,
} from './driveAuth';
import { getOrCreateWorkLogsFolder, clearWorkLogsFolderCache } from './driveFolder';
import {
  uploadFileInChunks, DriveSessionExpiredError, DriveUploadAuthError, parseDriveErrorDetail,
} from './driveUploader';

export {
  setDriveAccessToken, getDriveAccessToken, hasPersistedDriveConnection,
  checkDriveConnectionStatus, fetchServerDriveToken, acquireDriveAccessToken,
  disconnectGoogleDrive, getOrCreateWorkLogsFolder, clearWorkLogsFolderCache,
};
export type { DriveConnectionStatus };

export interface GoogleDriveUploadResult {
  fileId: string;
  name: string;
  mimeType: string;
  webViewLink: string;
  embedUrl: string;
  directDownloadUrl: string;
  thumbnailUrl: string;
  folderId?: string;
}

export interface MultiUploadProgress {
  currentFileIndex: number;
  totalFiles: number;
  currentFileName: string;
  currentFilePercent: number;
  overallPercent: number;
}

/**
 * Extracts Google Drive file ID from various link formats.
 */
export function extractDriveFileId(url: string | undefined | null): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  const match =
    trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/\/open\?id=([a-zA-Z0-9_-]+)/);
  return match?.[1] || null;
}

/**
 * Returns true if the URL is a Google Drive file link.
 */
export function isGoogleDriveUrl(url: string | undefined | null): boolean {
  return typeof url === 'string' && (url.includes('drive.google.com') || url.includes('docs.google.com'));
}

/**
 * Returns the embeddable preview URL for Google Drive files.
 */
export function getDriveEmbedUrl(url: string | undefined | null): string | null {
  const fileId = extractDriveFileId(url);
  return fileId ? `https://drive.google.com/file/d/${fileId}/preview` : null;
}

/**
 * Returns a high-resolution thumbnail image URL for a Google Drive file.
 */
export function getDriveThumbnailUrl(url: string | undefined | null, width = 800): string | null {
  const fileId = extractDriveFileId(url);
  return fileId ? `https://lh3.googleusercontent.com/d/${fileId}=w${width}` : null;
}

/**
 * Initiates a Google Drive Resumable Upload session.
 */
async function initiateResumableUpload(file: File, token: string, folderId?: string): Promise<Response> {
  const metadata: Record<string, any> = {
    name: file.name,
    mimeType: file.type || 'application/octet-stream',
    description: 'Uploaded via CrestFlow Freelancer Portal',
  };

  if (folderId) {
    metadata.parents = [folderId];
  }

  return fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,mimeType,webViewLink',
    {
      method: 'POST',
      mode: 'cors',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': file.type || 'application/octet-stream',
        'X-Upload-Content-Length': String(file.size),
      },
      body: JSON.stringify(metadata),
    }
  );
}

/**
 * Starts a Google Drive resumable upload session with automatic 404/401/403 recovery.
 */
async function startUploadSession(
  file: File,
  initialToken: string,
  initialFolderId?: string
): Promise<{ uploadUrl: string; token: string; folderId?: string }> {
  let token = initialToken;
  let folderId = initialFolderId;
  let initResponse = await initiateResumableUpload(file, token, folderId);

  if (initResponse.status === 404 && folderId) {
    clearWorkLogsFolderCache();
    folderId = await getOrCreateWorkLogsFolder(token).catch(() => undefined);
    initResponse = await initiateResumableUpload(file, token, folderId);
  }

  let preReadErrText: string | null = null;
  if (initResponse.status === 401 || initResponse.status === 403) {
    const peekText = initResponse.status === 403 ? await initResponse.text().catch(() => '') : '';
    const isScopeOrAuthErr =
      initResponse.status === 401 ||
      /insufficient|ACCESS_TOKEN_SCOPE_INSUFFICIENT|UNAUTHENTICATED|invalid_token/i.test(peekText);

    if (isScopeOrAuthErr) {
      clearWorkLogsFolderCache();
      const silentRefreshed = initResponse.status === 401 ? await fetchServerDriveToken(true) : null;
      token = silentRefreshed || (await acquireDriveAccessToken(true));
      folderId = await getOrCreateWorkLogsFolder(token).catch(() => undefined);
      initResponse = await initiateResumableUpload(file, token, folderId);
    } else {
      preReadErrText = peekText;
    }
  }

  if (!initResponse.ok) {
    const errText = preReadErrText !== null ? preReadErrText : await initResponse.text().catch(() => '');
    const detail = parseDriveErrorDetail(errText);
    const message = detail || `Failed to initiate Google Drive upload session (${initResponse.status})`;
    throw new Error(message);
  }

  const uploadUrl = initResponse.headers.get('Location');
  if (!uploadUrl) {
    throw new Error('Google Drive API did not return an upload Location URL.');
  }

  return { uploadUrl, token, folderId };
}

/**
 * Grants anyone-with-link reader permissions on the uploaded file, refreshing token if a long upload expired it.
 */
async function grantPublicReadPermission(fileId: string, token: string): Promise<void> {
  const endpoint = `https://www.googleapis.com/drive/v3/files/${fileId}/permissions`;
  const makeRequest = (accessToken: string) =>
    fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ role: 'reader', type: 'anyone' }),
    });

  try {
    const res = await makeRequest(token);
    if (res.status === 401) {
      const refreshed = await fetchServerDriveToken(true);
      if (refreshed) await makeRequest(refreshed);
    }
  } catch (permErr) {
    console.warn('Could not set public permissions on uploaded Drive file:', permErr);
  }
}

/**
 * Uploads a single file to Google Drive under the "Work Logs" folder using chunked resumable uploads.
 */
export async function uploadFileToGoogleDrive(
  file: File,
  onProgress?: (percent: number) => void,
  targetFolderId?: string
): Promise<GoogleDriveUploadResult> {
  let token = await acquireDriveAccessToken();
  let folderId = targetFolderId;
  if (!folderId) {
    try {
      folderId = await getOrCreateWorkLogsFolder(token);
    } catch (folderErr) {
      console.warn('Could not auto-create Work Logs folder, uploading to root:', folderErr);
    }
  }

  let uploadedFile: { id: string; name: string; mimeType: string } | null = null;
  const maxSessionAttempts = 2;

  for (let sessionAttempt = 1; sessionAttempt <= maxSessionAttempts; sessionAttempt++) {
    const session = await startUploadSession(file, token, folderId);
    token = session.token;
    folderId = session.folderId;

    try {
      uploadedFile = await uploadFileInChunks(file, session.uploadUrl, { onProgress });
      break;
    } catch (err) {
      const isLastAttempt = sessionAttempt >= maxSessionAttempts;
      if (err instanceof DriveSessionExpiredError && !isLastAttempt) {
        onProgress?.(0);
        continue;
      }
      if (err instanceof DriveUploadAuthError && !isLastAttempt) {
        const refreshed = await fetchServerDriveToken(true);
        token = refreshed || (await acquireDriveAccessToken(true));
        onProgress?.(0);
        continue;
      }
      throw err;
    }
  }

  if (!uploadedFile) {
    throw new Error('Google Drive upload did not return file metadata.');
  }

  const fileId = uploadedFile.id;
  await grantPublicReadPermission(fileId, token);

  return {
    fileId,
    name: uploadedFile.name || file.name,
    mimeType: uploadedFile.mimeType || file.type,
    webViewLink: `https://drive.google.com/file/d/${fileId}/view?usp=sharing`,
    embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
    directDownloadUrl: `https://drive.google.com/uc?export=download&id=${fileId}`,
    thumbnailUrl: `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000`,
    folderId,
  };
}

/**
 * Uploads multiple files sequentially to Google Drive under the dedicated "Work Logs" folder.
 */
export async function uploadMultipleFilesToGoogleDrive(
  files: File[],
  onProgress?: (progress: MultiUploadProgress) => void
): Promise<GoogleDriveUploadResult[]> {
  if (files.length === 0) return [];

  const token = await acquireDriveAccessToken();
  let folderId: string | undefined;
  try {
    folderId = await getOrCreateWorkLogsFolder(token);
  } catch (folderErr) {
    console.warn('Could not create Work Logs folder, uploading to root:', folderErr);
  }

  const results: GoogleDriveUploadResult[] = [];
  const total = files.length;
  const totalBytes = files.reduce((sum, item) => sum + Math.max(1, item.size), 0);
  let completedBytes = 0;

  for (let i = 0; i < total; i++) {
    const file = files[i];
    const fileWeight = Math.max(1, file.size);
    const result = await uploadFileToGoogleDrive(
      file,
      (percent) => {
        if (onProgress) {
          const currentBytes = completedBytes + (fileWeight * percent) / 100;
          const overall = Math.min(100, Math.round((currentBytes / totalBytes) * 100));
          onProgress({
            currentFileIndex: i,
            totalFiles: total,
            currentFileName: file.name,
            currentFilePercent: percent,
            overallPercent: overall,
          });
        }
      },
      folderId
    );
    completedBytes += fileWeight;
    results.push(result);
  }

  return results;
}
