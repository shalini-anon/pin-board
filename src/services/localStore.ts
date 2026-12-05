import type { DeletedCardTombstone, ReelboardManifest, VideoCard } from '../types';

const DB_NAME = 'reelboard_db_v1';
const DB_VERSION = 1;
const THUMB_STORE = 'thumbnails';
const MANIFEST_STORE = 'manifests';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(THUMB_STORE)) {
        db.createObjectStore(THUMB_STORE);
      }
      if (!db.objectStoreNames.contains(MANIFEST_STORE)) {
        db.createObjectStore(MANIFEST_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

export async function getCachedThumbnailBlob(key: string): Promise<Blob | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(THUMB_STORE, 'readonly');
      const store = tx.objectStore(THUMB_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function putCachedThumbnailBlob(key: string, blob: Blob): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(THUMB_STORE, 'readwrite');
      tx.objectStore(THUMB_STORE).put(blob, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore storage quota errors
  }
}

export async function deleteCachedThumbnailBlob(key: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(THUMB_STORE, 'readwrite');
      tx.objectStore(THUMB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function loadManifestFromStore(
  scopeKey: string,
): Promise<ReelboardManifest | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(MANIFEST_STORE, 'readonly');
      const req = tx.objectStore(MANIFEST_STORE).get(scopeKey);
      req.onsuccess = () => resolve((req.result as ReelboardManifest | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function saveManifestToStore(
  scopeKey: string,
  manifest: ReelboardManifest,
): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(MANIFEST_STORE, 'readwrite');
      tx.objectStore(MANIFEST_STORE).put(manifest, scopeKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export function createEmptyManifest(cards: VideoCard[] = []): ReelboardManifest {
  return {
    schemaVersion: 1,
    app: 'reelboard',
    revision: 1,
    updatedAt: new Date().toISOString(),
    cards,
    deletedIds: [],
    extensions: {},
  };
}

export function mergeManifests(
  local: ReelboardManifest,
  remote: ReelboardManifest,
): ReelboardManifest {
  const tombstoneMap = new Map<string, string>();
  const addTombstones = (list?: DeletedCardTombstone[]) => {
    for (const t of list ?? []) {
      const prev = tombstoneMap.get(t.id);
      if (!prev || t.deletedAt > prev) {
        tombstoneMap.set(t.id, t.deletedAt);
      }
    }
  };
  addTombstones(local.deletedIds);
  addTombstones(remote.deletedIds);

  const cardMap = new Map<string, VideoCard>();
  for (const card of [...remote.cards, ...local.cards]) {
    const deletedAt = tombstoneMap.get(card.id);
    if (deletedAt && deletedAt >= card.updatedAt) {
      continue;
    }
    const existing = cardMap.get(card.id);
    if (!existing || card.updatedAt > existing.updatedAt) {
      cardMap.set(card.id, card);
    }
  }

  const mergedCards = Array.from(cardMap.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );

  return {
    schemaVersion: Math.max(local.schemaVersion || 1, remote.schemaVersion || 1),
    app: 'reelboard',
    revision: Math.max(local.revision || 0, remote.revision || 0) + 1,
    updatedAt: new Date().toISOString(),
    lastBackupAt: remote.lastBackupAt || local.lastBackupAt,
    cards: mergedCards,
    deletedIds: Array.from(tombstoneMap.entries()).map(([id, deletedAt]) => ({
      id,
      deletedAt,
    })),
    extensions: {
      ...(remote.extensions ?? {}),
      ...(local.extensions ?? {}),
    },
  };
}
