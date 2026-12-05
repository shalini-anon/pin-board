import type { ReelboardManifest } from '../types';
import { normalizeManifest } from './localStore';

export const DRIVE_ROOT_FOLDER_NAME = 'pin-board-sync-folder';
export const MANIFEST_FILE_NAME = 'reelboard-manifest.json';

export interface DriveFolderContext {
  rootFolderId: string;
  thumbnailsFolderId: string;
  backupsFolderId: string;
  createdNew: boolean;
}

export class DriveAuthError extends Error {
  constructor(message = 'Google Drive session expired. Please sign in again.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

async function driveFetch(
  url: string,
  accessToken: string,
  init: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);

  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    throw new DriveAuthError();
  }
  return res;
}

async function findFolderByName(
  accessToken: string,
  name: string,
  parentId?: string,
): Promise<string | null> {
  const clauses = [
    `name = '${name.replace(/'/g, "\\'")}'`,
    `mimeType = 'application/vnd.google-apps.folder'`,
    'trashed = false',
  ];
  if (parentId) {
    clauses.push(`'${parentId}' in parents`);
  }

  const params = new URLSearchParams({
    q: clauses.join(' and '),
    fields: 'files(id, name)',
    spaces: 'drive',
    pageSize: '5',
  });

  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken,
  );
  if (!res.ok) {
    throw new Error(`Drive folder lookup failed (${res.status})`);
  }
  const data = (await res.json()) as { files?: Array<{ id: string }> };
  return data.files?.[0]?.id ?? null;
}

async function createFolder(
  accessToken: string,
  name: string,
  parentId?: string,
): Promise<string> {
  const metadata: Record<string, unknown> = {
    name,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) {
    metadata.parents = [parentId];
  }

  const res = await driveFetch(
    'https://www.googleapis.com/drive/v3/files?fields=id',
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(metadata),
    },
  );
  if (!res.ok) {
    throw new Error(`Failed to create Drive folder "${name}" (${res.status})`);
  }
  const data = (await res.json()) as { id: string };
  return data.id;
}

export async function ensurePinboardFolders(
  accessToken: string,
): Promise<DriveFolderContext> {
  let rootFolderId = await findFolderByName(accessToken, DRIVE_ROOT_FOLDER_NAME);
  let createdNew = false;

  if (!rootFolderId) {
    rootFolderId = await createFolder(accessToken, DRIVE_ROOT_FOLDER_NAME);
    createdNew = true;
  }

  let [thumbnailsFolderId, backupsFolderId] = await Promise.all([
    findFolderByName(accessToken, 'thumbnails', rootFolderId),
    findFolderByName(accessToken, 'backups', rootFolderId),
  ]);

  if (!thumbnailsFolderId) {
    thumbnailsFolderId = await createFolder(accessToken, 'thumbnails', rootFolderId);
  }
  if (!backupsFolderId) {
    backupsFolderId = await createFolder(accessToken, 'backups', rootFolderId);
  }

  return {
    rootFolderId,
    thumbnailsFolderId,
    backupsFolderId,
    createdNew,
  };
}

async function findFileInFolder(
  accessToken: string,
  folderId: string,
  fileName: string,
): Promise<string | null> {
  const params = new URLSearchParams({
    q: `'${folderId}' in parents and name = '${fileName}' and trashed = false`,
    fields: 'files(id, name)',
    pageSize: '2',
  });
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken,
  );
  if (!res.ok) {
    throw new Error(`Failed to query Drive file "${fileName}" (${res.status})`);
  }
  const data = (await res.json()) as { files?: Array<{ id: string }> };
  return data.files?.[0]?.id ?? null;
}

export async function readDriveManifest(
  accessToken: string,
  rootFolderId: string,
): Promise<{ fileId: string | null; manifest: ReelboardManifest | null }> {
  const fileId = await findFileInFolder(accessToken, rootFolderId, MANIFEST_FILE_NAME);
  if (!fileId) {
    return { fileId: null, manifest: null };
  }

  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    accessToken,
  );
  if (!res.ok) {
    throw new Error(`Failed to read manifest from Drive (${res.status})`);
  }
  const rawManifest = (await res.json()) as unknown;
  return { fileId, manifest: normalizeManifest(rawManifest) };
}

function buildMultipartBody(
  metadata: Record<string, unknown>,
  contentBlob: Blob,
): { body: Blob; boundary: string } {
  const boundary = `reelboard_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const delimiter = `--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;

  const metaPart =
    `${delimiter}` +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(metadata) +
    '\r\n';

  const mediaHeader =
    `${delimiter}` +
    `Content-Type: ${contentBlob.type || 'application/octet-stream'}\r\n\r\n`;

  const body = new Blob([metaPart, mediaHeader, contentBlob, closeDelimiter], {
    type: `multipart/related; boundary=${boundary}`,
  });

  return { body, boundary };
}

export async function writeDriveManifest(
  accessToken: string,
  rootFolderId: string,
  manifest: ReelboardManifest,
  existingFileId?: string | null,
  options?: { keepalive?: boolean },
): Promise<string> {
  const fileId =
    existingFileId ?? (await findFileInFolder(accessToken, rootFolderId, MANIFEST_FILE_NAME));
  const jsonBlob = new Blob([JSON.stringify(manifest, null, 2)], {
    type: 'application/json',
  });

  if (fileId) {
    // Note: keepalive works cleanly with simple media PATCH (no multipart needed when updating content)
    const res = await driveFetch(
      `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=media`,
      accessToken,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: jsonBlob,
        keepalive: options?.keepalive,
      },
    );
    if (!res.ok) {
      throw new Error(`Failed to update manifest in Drive (${res.status})`);
    }
    return fileId;
  }

  const { body, boundary } = buildMultipartBody(
    {
      name: MANIFEST_FILE_NAME,
      parents: [rootFolderId],
    },
    jsonBlob,
  );

  const res = await driveFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
    },
  );
  if (!res.ok) {
    throw new Error(`Failed to create manifest in Drive (${res.status})`);
  }
  const data = (await res.json()) as { id: string };
  return data.id;
}

export async function uploadThumbnailToDrive(
  accessToken: string,
  thumbnailsFolderId: string,
  fileName: string,
  blob: Blob,
): Promise<{ fileId: string; fileName: string; mimeType: string }> {
  const { body, boundary } = buildMultipartBody(
    {
      name: fileName,
      parents: [thumbnailsFolderId],
    },
    blob,
  );

  const res = await driveFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType',
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
    },
  );
  if (!res.ok) {
    throw new Error(`Failed to upload thumbnail to Drive (${res.status})`);
  }
  const data = (await res.json()) as { id: string; name: string; mimeType: string };
  return {
    fileId: data.id,
    fileName: data.name || fileName,
    mimeType: data.mimeType || blob.type || 'image/jpeg',
  };
}

export async function downloadThumbnailFromDrive(
  accessToken: string,
  fileId: string,
): Promise<Blob> {
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    accessToken,
  );
  if (!res.ok) {
    throw new Error(`Failed to download thumbnail from Drive (${res.status})`);
  }
  return res.blob();
}

export async function deleteDriveFile(
  accessToken: string,
  fileId?: string,
): Promise<void> {
  if (!fileId || fileId.startsWith('local_')) return;
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    accessToken,
    { method: 'DELETE' },
  );
  if (!res.ok && res.status !== 404) {
    throw new Error(`Failed to delete Drive file (${res.status})`);
  }
}

export async function createBackupOnDrive(
  accessToken: string,
  backupsFolderId: string,
  manifest: ReelboardManifest,
): Promise<{ backupName: string; backupFileId: string; createdAt: string }> {
  const createdAt = new Date().toISOString();
  const stamp = createdAt.replace(/[:.]/g, '-');
  const backupName = `reelboard-backup-${stamp}.json`;

  const snapshotBlob = new Blob(
    [JSON.stringify({ ...manifest, backupCreatedAt: createdAt }, null, 2)],
    { type: 'application/json' },
  );

  const { body, boundary } = buildMultipartBody(
    {
      name: backupName,
      parents: [backupsFolderId],
    },
    snapshotBlob,
  );

  const res = await driveFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name',
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
    },
  );
  if (!res.ok) {
    throw new Error(`Failed to create Drive backup (${res.status})`);
  }
  const data = (await res.json()) as { id: string; name: string };
  return {
    backupName: data.name || backupName,
    backupFileId: data.id,
    createdAt,
  };
}
