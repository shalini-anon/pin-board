import { downloadThumbnailFromDrive, DriveAuthError } from './googleDrive';
import {
  deleteCachedThumbnailBlob,
  getCachedThumbnailBlob,
  putCachedThumbnailBlob,
} from './localStore';

const MAX_CONCURRENT_DOWNLOADS = 4;

const objectUrlCache = new Map<string, string>();
const inFlightRequests = new Map<string, Promise<string | null>>();

let activeDownloads = 0;
const downloadQueue: Array<() => void> = [];

function runWithSemaphore<T>(task: () => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const execute = () => {
      activeDownloads += 1;
      task()
        .then(resolve, reject)
        .finally(() => {
          activeDownloads -= 1;
          const next = downloadQueue.shift();
          if (next) next();
        });
    };

    if (activeDownloads < MAX_CONCURRENT_DOWNLOADS) {
      execute();
    } else {
      downloadQueue.push(execute);
    }
  });
}

/**
 * Inspects leading bytes to verify the payload is a genuine image and determine
 * its exact MIME type (preventing HTML pages or Drive octet-stream bugs).
 */
export async function sniffImageMimeType(
  blob: Blob,
  mimeHint?: string,
  nameHint?: string,
): Promise<string | null> {
  if (!blob || blob.size < 32) return null;

  const headerSlice = blob.slice(0, 512);
  const bytes = new Uint8Array(await headerSlice.arrayBuffer());

  // JPEG: FF D8 FF
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'image/png';
  }

  // GIF87a / GIF89a
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    return 'image/gif';
  }

  // WEBP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }

  // AVIF / HEIC ftyp box
  if (
    bytes.length >= 12 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    if (brand === 'avif' || brand === 'avis') return 'image/avif';
  }

  // BMP: BM
  if (bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return 'image/bmp';
  }

  // Text inspection for SVG vs accidental HTML error/login pages
  const textHead = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes)
    .trimStart()
    .toLowerCase();

  if (textHead.startsWith('<svg') || (textHead.startsWith('<?xml') && textHead.includes('<svg'))) {
    return 'image/svg+xml';
  }

  if (
    textHead.startsWith('<!doctype') ||
    textHead.startsWith('<html') ||
    textHead.startsWith('{')
  ) {
    return null;
  }

  // Fall back to explicit image/* hint if header is another image format (e.g. ICO)
  const cleanHint = mimeHint?.toLowerCase().split(';')[0].trim() || '';
  if (cleanHint.startsWith('image/')) {
    return cleanHint;
  }

  const cleanName = nameHint?.toLowerCase().split('?')[0] || '';
  if (cleanName.endsWith('.svg')) return 'image/svg+xml';

  return null;
}

export async function normalizeImageBlob(
  blob: Blob,
  mimeHint?: string,
  nameHint?: string,
): Promise<Blob | null> {
  const detectedMime = await sniffImageMimeType(blob, mimeHint, nameHint);
  if (!detectedMime) return null;

  if (blob.type === detectedMime) {
    return blob;
  }
  const buffer = await blob.arrayBuffer();
  return new Blob([buffer], { type: detectedMime });
}

export function getMemoryThumbnailUrl(fileId?: string): string | null {
  if (!fileId) return null;
  return objectUrlCache.get(fileId) ?? null;
}

export async function invalidateCachedThumbnail(fileId?: string): Promise<void> {
  if (!fileId) return;
  const existingUrl = objectUrlCache.get(fileId);
  if (existingUrl) {
    URL.revokeObjectURL(existingUrl);
    objectUrlCache.delete(fileId);
  }
  await deleteCachedThumbnailBlob(fileId);
}

export async function cacheNormalizedThumbnail(
  fileId: string,
  blob: Blob,
  mimeHint?: string,
  nameHint?: string,
): Promise<string | null> {
  const normalized = await normalizeImageBlob(blob, mimeHint, nameHint);
  if (!normalized) return null;

  await putCachedThumbnailBlob(fileId, normalized);
  const prevUrl = objectUrlCache.get(fileId);
  if (prevUrl) {
    URL.revokeObjectURL(prevUrl);
  }
  const nextUrl = URL.createObjectURL(normalized);
  objectUrlCache.set(fileId, nextUrl);
  return nextUrl;
}

async function downloadWithRetry(
  accessToken: string,
  fileId: string,
): Promise<Blob> {
  try {
    return await downloadThumbnailFromDrive(accessToken, fileId);
  } catch (err) {
    if (err instanceof DriveAuthError) throw err;
    await new Promise((r) => window.setTimeout(r, 650));
    return await downloadThumbnailFromDrive(accessToken, fileId);
  }
}

export async function resolveDriveThumbnailUrl(
  fileId: string,
  accessToken: string | null,
  mimeHint?: string,
  nameHint?: string,
): Promise<string | null> {
  const memHit = objectUrlCache.get(fileId);
  if (memHit) return memHit;

  const cacheKey = `${fileId}::${accessToken ? 'auth' : 'noauth'}`;
  const inFlight = inFlightRequests.get(cacheKey);
  if (inFlight) return inFlight;

  const promise = (async (): Promise<string | null> => {
    try {
      const cachedBlob = await getCachedThumbnailBlob(fileId);
      if (cachedBlob) {
        const normalized = await normalizeImageBlob(cachedBlob, mimeHint, nameHint);
        if (normalized) {
          const existing = objectUrlCache.get(fileId);
          if (existing) return existing;
          const url = URL.createObjectURL(normalized);
          objectUrlCache.set(fileId, url);
          return url;
        }
        // Corrupt entry in IndexedDB: purge it so we can re-download cleanly
        await deleteCachedThumbnailBlob(fileId);
      }

      if (!accessToken || fileId.startsWith('local_')) {
        return null;
      }

      const downloaded = await runWithSemaphore(() =>
        downloadWithRetry(accessToken, fileId),
      );
      return await cacheNormalizedThumbnail(fileId, downloaded, mimeHint, nameHint);
    } catch {
      return null;
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  })();

  inFlightRequests.set(cacheKey, promise);
  return promise;
}
