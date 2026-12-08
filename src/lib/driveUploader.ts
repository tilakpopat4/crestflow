import {
  defaultRetryDelay,
  parseDriveErrorDetail,
  parseNextOffsetFromRange,
  sendXhrPut,
  sleep,
  waitForBrowserOnline,
} from './driveXhrTransport';

export { parseDriveErrorDetail, parseNextOffsetFromRange };

export interface DriveUploadedFileMeta {
  id: string;
  name: string;
  mimeType: string;
}

/**
 * Thrown when a Google Drive resumable upload session URI expires (HTTP 404/410)
 * and the caller should initiate a fresh upload session.
 */
export class DriveSessionExpiredError extends Error {
  constructor(message = 'Google Drive upload session expired.') {
    super(message);
    this.name = 'DriveSessionExpiredError';
  }
}

/**
 * Thrown when Google Drive rejects an upload chunk due to auth/permission failure (401/403).
 */
export class DriveUploadAuthError extends Error {
  public readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'DriveUploadAuthError';
    this.status = status;
  }
}

// All chunk sizes must be exact multiples of 256 KiB (262,144 bytes) per Google Drive spec.
const CHUNK_SIZE_TIERS = [
  8 * 1024 * 1024, // 8 MiB (fast path for large 1GB+ video files)
  2 * 1024 * 1024, // 2 MiB (fallback after unstable chunk drops)
  512 * 1024,      // 512 KiB (resilient fallback on congested links)
];

const MAX_RETRIES_PER_CHUNK = 6;
const STALL_TIMEOUT_MS = 60_000;
const PROBE_TIMEOUT_MS = 20_000;

export interface ChunkUploadOptions {
  onProgress?: (percent: number) => void;
  chunkSizeTiers?: number[];
  retryDelayMs?: (attempt: number) => number;
  stallTimeoutMs?: number;
}

function parseCompletedResponse(responseText: string): DriveUploadedFileMeta {
  try {
    const parsed = JSON.parse(responseText);
    if (parsed && typeof parsed.id === 'string') {
      return parsed as DriveUploadedFileMeta;
    }
  } catch {
    // Fall through to error
  }
  throw new Error('Failed to parse Google Drive upload response.');
}

/**
 * Queries Google Drive for the exact number of bytes already committed to a resumable session.
 */
async function probeUploadedOffset(
  uploadUrl: string,
  totalSize: number
): Promise<
  | { kind: 'completed'; file: DriveUploadedFileMeta }
  | { kind: 'resume'; nextOffset: number | null }
  | { kind: 'expired' }
  | { kind: 'unreachable' }
> {
  const probe = await sendXhrPut(
    uploadUrl,
    null,
    { 'Content-Range': `bytes */${totalSize}` },
    PROBE_TIMEOUT_MS
  );

  if (probe.status === 200 || probe.status === 201) {
    return { kind: 'completed', file: parseCompletedResponse(probe.responseText) };
  }
  if (probe.status === 308) {
    return { kind: 'resume', nextOffset: parseNextOffsetFromRange(probe.rangeHeader) };
  }
  if (probe.status === 404 || probe.status === 410) {
    return { kind: 'expired' };
  }
  return { kind: 'unreachable' };
}

/**
 * Uploads a File to a Google Drive Resumable Upload session URI in 256 KiB-aligned chunks,
 * automatically recovering from transient network drops, stalls, and 5xx/429 responses.
 */
export async function uploadFileInChunks(
  file: File,
  uploadUrl: string,
  options: ChunkUploadOptions = {}
): Promise<DriveUploadedFileMeta> {
  const mimeType = file.type || 'application/octet-stream';
  const totalSize = file.size;
  const tiers = options.chunkSizeTiers?.length ? options.chunkSizeTiers : CHUNK_SIZE_TIERS;
  const getRetryDelay = options.retryDelayMs || defaultRetryDelay;
  const stallTimeoutMs = options.stallTimeoutMs ?? STALL_TIMEOUT_MS;

  if (totalSize === 0) {
    const emptyRes = await sendXhrPut(
      uploadUrl,
      new Blob([], { type: mimeType }),
      { 'Content-Type': mimeType },
      stallTimeoutMs
    );
    if (emptyRes.status >= 200 && emptyRes.status < 300) {
      options.onProgress?.(100);
      return parseCompletedResponse(emptyRes.responseText);
    }
    if (emptyRes.status === 404 || emptyRes.status === 410) {
      throw new DriveSessionExpiredError();
    }
    throw new Error(
      emptyRes.networkError
        ? 'Network error occurred while uploading empty file to Google Drive.'
        : `Drive upload failed (${emptyRes.status}): ${parseDriveErrorDetail(emptyRes.responseText) || 'Unexpected response'}`
    );
  }

  let offset = 0;
  let tierIndex = 0;
  let chunkFailures = 0;

  while (offset < totalSize) {
    const chunkSize = tiers[Math.min(tierIndex, tiers.length - 1)];
    const endExclusive = Math.min(totalSize, offset + chunkSize);
    const chunk = file.slice(offset, endExclusive);

    const outcome = await sendXhrPut(
      uploadUrl,
      chunk,
      {
        'Content-Type': mimeType,
        'Content-Range': `bytes ${offset}-${endExclusive - 1}/${totalSize}`,
      },
      stallTimeoutMs,
      (loaded) => {
        if (!options.onProgress) return;
        const percent = Math.min(99, Math.round((Math.min(totalSize, offset + loaded) / totalSize) * 100));
        options.onProgress(percent);
      }
    );

    if (outcome.status === 200 || outcome.status === 201) {
      options.onProgress?.(100);
      return parseCompletedResponse(outcome.responseText);
    }

    if (outcome.status === 308) {
      const serverNext = parseNextOffsetFromRange(outcome.rangeHeader);
      offset = serverNext !== null && serverNext > offset ? serverNext : endExclusive;
      chunkFailures = 0;
      options.onProgress?.(Math.min(99, Math.round((offset / totalSize) * 100)));
      continue;
    }

    if (outcome.status === 404 || outcome.status === 410) {
      throw new DriveSessionExpiredError();
    }

    if (outcome.status === 401 || outcome.status === 403) {
      const detail = parseDriveErrorDetail(outcome.responseText);
      throw new DriveUploadAuthError(outcome.status, detail || `Google Drive authorization failed (${outcome.status}).`);
    }

    const isRetryable =
      outcome.networkError || outcome.status === 0 || outcome.status === 429 || outcome.status >= 500;
    if (!isRetryable) {
      const detail = parseDriveErrorDetail(outcome.responseText);
      throw new Error(`Drive upload failed (${outcome.status}): ${detail || 'Unexpected response'}`);
    }

    chunkFailures += 1;
    if (chunkFailures > MAX_RETRIES_PER_CHUNK) {
      const reason = outcome.timedOut
        ? 'Upload stalled due to an unstable connection.'
        : 'Could not complete chunk upload to Google Drive after multiple automatic retries.';
      throw new Error(`${reason} Please check your internet connection and click Retry Upload.`);
    }

    if (chunkFailures >= 2 && tierIndex < tiers.length - 1) {
      tierIndex += 1;
    }

    await waitForBrowserOnline();
    await sleep(getRetryDelay(chunkFailures));

    const probe = await probeUploadedOffset(uploadUrl, totalSize);
    if (probe.kind === 'completed') {
      options.onProgress?.(100);
      return probe.file;
    }
    if (probe.kind === 'expired') {
      throw new DriveSessionExpiredError();
    }
    if (probe.kind === 'resume' && probe.nextOffset !== null && probe.nextOffset >= offset) {
      offset = probe.nextOffset;
      options.onProgress?.(Math.min(99, Math.round((offset / totalSize) * 100)));
    }
  }

  const finalProbe = await probeUploadedOffset(uploadUrl, totalSize);
  if (finalProbe.kind === 'completed') {
    options.onProgress?.(100);
    return finalProbe.file;
  }
  throw new Error('Google Drive upload ended before completion. Please click Retry Upload.');
}
