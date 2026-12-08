import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getOrCreateWorkLogsFolder,
  clearWorkLogsFolderCache,
} from '../src/lib/driveService';
import {
  uploadFileInChunks,
  DriveSessionExpiredError,
} from '../src/lib/driveUploader';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

interface RecordedXhr {
  method: string;
  url: string;
  headers: Record<string, string>;
  bodySize: number;
}

function installMockXhr(
  handler: (req: RecordedXhr, index: number) => {
    status?: number;
    responseText?: string;
    rangeHeader?: string | null;
    triggerError?: boolean;
  }
) {
  const recorded: RecordedXhr[] = [];
  const OriginalXhr = (globalThis as any).XMLHttpRequest;

  class MockXMLHttpRequest {
    public status = 0;
    public responseText = '';
    public upload = { onprogress: null as ((ev: any) => void) | null };
    public onload: (() => void) | null = null;
    public onerror: (() => void) | null = null;
    public ontimeout: (() => void) | null = null;
    public onabort: (() => void) | null = null;

    private method = '';
    private url = '';
    private headers: Record<string, string> = {};
    private rangeHeader: string | null = null;

    open(method: string, url: string) {
      this.method = method;
      this.url = url;
    }

    setRequestHeader(key: string, value: string) {
      this.headers[key] = value;
    }

    getResponseHeader(key: string) {
      if (key.toLowerCase() === 'range') return this.rangeHeader;
      return null;
    }

    abort() {
      this.onabort?.();
    }

    send(body: Blob | null) {
      const req: RecordedXhr = {
        method: this.method,
        url: this.url,
        headers: { ...this.headers },
        bodySize: body ? body.size : 0,
      };
      const idx = recorded.length;
      recorded.push(req);

      queueMicrotask(() => {
        const res = handler(req, idx);
        if (res.triggerError) {
          this.onerror?.();
          return;
        }
        if (this.upload.onprogress && req.bodySize > 0) {
          this.upload.onprogress({ lengthComputable: true, loaded: req.bodySize, total: req.bodySize });
        }
        this.status = res.status ?? 200;
        this.responseText = res.responseText ?? '';
        this.rangeHeader = res.rangeHeader ?? null;
        this.onload?.();
      });
    }
  }

  (globalThis as any).XMLHttpRequest = MockXMLHttpRequest;
  return {
    recorded,
    restore: () => {
      (globalThis as any).XMLHttpRequest = OriginalXhr;
    },
  };
}

describe('Google Drive Work Logs Folder & Multi-File Upload Suite', () => {
  beforeEach(() => {
    clearWorkLogsFolderCache();
  });

  it('reuses existing "Work Logs" folder when found in Google Drive', async () => {
    const calls: Array<{ url: string; method: string }> = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = input.toString();
      calls.push({ url, method: init?.method || 'GET' });
      if (url.includes('drive/v3/files?q=')) {
        return new Response(
          JSON.stringify({ files: [{ id: 'folder_existing_123', name: 'Work Logs' }] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      throw new Error(`Unexpected fetch: ${url}`);
    }) as typeof fetch;

    const folderId = await getOrCreateWorkLogsFolder('test_token_1');
    assert.equal(folderId, 'folder_existing_123');
    assert.equal(calls.length, 1);
    assert.ok(decodeURIComponent(calls[0].url).includes("name = 'Work Logs'"));
    assert.ok(decodeURIComponent(calls[0].url).includes("application/vnd.google-apps.folder"));

    const cachedId = await getOrCreateWorkLogsFolder('test_token_1');
    assert.equal(cachedId, 'folder_existing_123');
    assert.equal(calls.length, 1);
  });

  it('creates a new "Work Logs" folder when none exists', async () => {
    let createdPayload: any = null;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = input.toString();
      if (url.includes('drive/v3/files?q=')) {
        return new Response(JSON.stringify({ files: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === 'https://www.googleapis.com/drive/v3/files' && init?.method === 'POST') {
        createdPayload = JSON.parse(String(init.body));
        return new Response(JSON.stringify({ id: 'folder_new_456', name: 'Work Logs' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    }) as typeof fetch;

    const folderId = await getOrCreateWorkLogsFolder('test_token_2');
    assert.equal(folderId, 'folder_new_456');
    assert.equal(createdPayload?.name, 'Work Logs');
    assert.equal(createdPayload?.mimeType, 'application/vnd.google-apps.folder');
  });

  it('uploads large files in 256 KiB-aligned chunks and resumes cleanly after a mid-upload network drop', async () => {
    const chunkSize = 256 * 1024;
    const totalSize = chunkSize * 2 + 1024; // 513 KiB across 3 chunks
    const file = new File([new Uint8Array(totalSize)], 'Plush_Influencer_Revised.mp4', { type: 'video/mp4' });
    const progressEvents: number[] = [];

    const mock = installMockXhr((req, idx) => {
      // Chunk 1 succeeds with 308
      if (idx === 0) {
        assert.equal(req.headers['Content-Range'], `bytes 0-${chunkSize - 1}/${totalSize}`);
        return { status: 308, rangeHeader: `bytes=0-${chunkSize - 1}` };
      }
      // Chunk 2 suffers a transient network drop
      if (idx === 1) {
        assert.equal(req.headers['Content-Range'], `bytes ${chunkSize}-${chunkSize * 2 - 1}/${totalSize}`);
        return { triggerError: true };
      }
      // Automatic status probe queries exact server-committed offset
      if (idx === 2) {
        assert.equal(req.headers['Content-Range'], `bytes */${totalSize}`);
        assert.equal(req.bodySize, 0);
        return { status: 308, rangeHeader: `bytes=0-${chunkSize - 1}` };
      }
      // Retried chunk 2 succeeds
      if (idx === 3) {
        assert.equal(req.headers['Content-Range'], `bytes ${chunkSize}-${chunkSize * 2 - 1}/${totalSize}`);
        return { status: 308, rangeHeader: `bytes=0-${chunkSize * 2 - 1}` };
      }
      // Final chunk completes with 200 OK
      assert.equal(req.headers['Content-Range'], `bytes ${chunkSize * 2}-${totalSize - 1}/${totalSize}`);
      return {
        status: 200,
        responseText: JSON.stringify({
          id: 'drive_video_999',
          name: 'Plush_Influencer_Revised.mp4',
          mimeType: 'video/mp4',
        }),
      };
    });

    try {
      const result = await uploadFileInChunks(file, 'https://www.googleapis.com/upload/drive/v3/files?upload_id=abc', {
        chunkSizeTiers: [chunkSize],
        retryDelayMs: () => 1,
        onProgress: (pct) => progressEvents.push(pct),
      });

      assert.equal(result.id, 'drive_video_999');
      assert.equal(mock.recorded.length, 5);
      assert.equal(progressEvents[progressEvents.length - 1], 100);
    } finally {
      mock.restore();
    }
  });

  it('throws DriveSessionExpiredError on HTTP 410 so caller restarts the upload session', async () => {
    const file = new File([new Uint8Array(1024)], 'clip.mp4', { type: 'video/mp4' });
    const mock = installMockXhr(() => ({ status: 410, responseText: 'Gone' }));

    try {
      await assert.rejects(
        () => uploadFileInChunks(file, 'https://www.googleapis.com/upload/drive/v3/files?upload_id=expired'),
        (err: unknown) => err instanceof DriveSessionExpiredError
      );
    } finally {
      mock.restore();
    }
  });

  it('sets parents: [folderId] in upload metadata and supports multiple file selection in UI', () => {
    const driveServiceSrc = fs.readFileSync(path.join(ROOT, 'src/lib/driveService.ts'), 'utf8');
    const modalSrc = fs.readFileSync(path.join(ROOT, 'src/components/GoogleDriveUploadModal.tsx'), 'utf8');
    const dropZoneSrc = fs.readFileSync(path.join(ROOT, 'src/components/drive/DriveDropZone.tsx'), 'utf8');

    assert.ok(driveServiceSrc.includes('metadata.parents = [folderId]'), 'Upload metadata must set parents to Work Logs folder');
    assert.ok(driveServiceSrc.includes('uploadMultipleFilesToGoogleDrive'), 'driveService must export multi-file uploader');
    assert.ok(dropZoneSrc.includes('multiple'), 'File input must allow multiple file selection');
    assert.ok(modalSrc.includes('uploadMultipleFilesToGoogleDrive'), 'Modal must use multi-file uploader');
  });

  it('keeps all modified and new Drive files within 300-line limit (AGENTS.md)', () => {
    const filesToCheck = [
      'src/lib/driveService.ts',
      'src/lib/driveUploader.ts',
      'src/lib/driveXhrTransport.ts',
      'src/lib/driveFolder.ts',
      'src/components/GoogleDriveUploadModal.tsx',
      'src/components/drive/DriveFileList.tsx',
      'src/components/drive/DriveSuccessCard.tsx',
      'src/components/drive/DriveApiHelpCard.tsx',
      'src/components/drive/DriveUploadProgress.tsx',
      'src/components/drive/DriveConnectionBanner.tsx',
      'src/components/drive/DriveWorkItemFields.tsx',
      'src/components/drive/DriveDropZone.tsx',
    ];
    for (const rel of filesToCheck) {
      const lineCount = fs.readFileSync(path.join(ROOT, rel), 'utf8').split('\n').length;
      assert.ok(lineCount <= 300, `${rel} has ${lineCount} lines (exceeds 300 line limit)`);
    }
  });
});
