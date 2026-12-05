import type {
  CardTint,
  CardType,
  DeletedCardTombstone,
  ReelboardManifest,
  VideoCard,
} from '../types';

const DB_NAME = 'reelboard_db_v1';
const DB_VERSION = 1;
const THUMB_STORE = 'thumbnails';
const MANIFEST_STORE = 'manifests';

const VALID_TINTS: ReadonlySet<CardTint> = new Set([
  'cyan',
  'violet',
  'amber',
  'rose',
  'emerald',
  'indigo',
  'coral',
]);

const VALID_TYPES: ReadonlySet<CardType> = new Set(['video', 'photo', 'social']);

export function clampRating(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return 5;
  return Math.min(10, Math.max(1, Math.round(num)));
}

/**
 * Adapts any older manifest/card records (e.g. schemaVersion 1 from Google Drive)
 * to the latest schema (cardType, 10-star rating defaulting to 5, etc.).
 */
export function normalizeCard(raw: Partial<VideoCard> & Record<string, unknown>): VideoCard {
  const now = new Date().toISOString();
  const cardType: CardType =
    typeof raw.cardType === 'string' && VALID_TYPES.has(raw.cardType as CardType)
      ? (raw.cardType as CardType)
      : 'video';

  const tint: CardTint =
    typeof raw.tint === 'string' && VALID_TINTS.has(raw.tint as CardTint)
      ? (raw.tint as CardTint)
      : 'cyan';

  const categories = Array.isArray(raw.categories)
    ? raw.categories.map((c) => String(c).trim()).filter(Boolean)
    : [];

  const createdAt =
    typeof raw.createdAt === 'string' && raw.createdAt ? raw.createdAt : now;
  const updatedAt =
    typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : createdAt;

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : `card-${Date.now()}`,
    cardType,
    title: typeof raw.title === 'string' && raw.title ? raw.title : 'Untitled Note',
    description: typeof raw.description === 'string' ? raw.description : '',
    url: typeof raw.url === 'string' ? raw.url : '',
    thumbnailUrl:
      typeof raw.thumbnailUrl === 'string' && raw.thumbnailUrl
        ? raw.thumbnailUrl
        : './thumbs/shader-16x9.svg',
    thumbnailFileId:
      typeof raw.thumbnailFileId === 'string' ? raw.thumbnailFileId : undefined,
    thumbnailFileName:
      typeof raw.thumbnailFileName === 'string' ? raw.thumbnailFileName : undefined,
    thumbnailMimeType:
      typeof raw.thumbnailMimeType === 'string' ? raw.thumbnailMimeType : undefined,
    thumbnailSource:
      typeof raw.thumbnailSource === 'string'
        ? (raw.thumbnailSource as VideoCard['thumbnailSource'])
        : undefined,
    categories: categories.length > 0 ? categories : [cardType === 'photo' ? 'Photo' : 'Video'],
    tint,
    rating: clampRating(raw.rating),
    duration: typeof raw.duration === 'string' && raw.duration ? raw.duration : undefined,
    platform: typeof raw.platform === 'string' && raw.platform ? raw.platform : undefined,
    socialHandle:
      typeof raw.socialHandle === 'string' && raw.socialHandle
        ? raw.socialHandle
        : undefined,
    createdAt,
    updatedAt,
  };
}

export function normalizeManifest(raw: unknown): ReelboardManifest {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawCards = Array.isArray(obj.cards) ? obj.cards : [];
  const rawDeleted = Array.isArray(obj.deletedIds) ? obj.deletedIds : [];

  return {
    schemaVersion: 2,
    app: 'reelboard',
    revision: typeof obj.revision === 'number' && obj.revision > 0 ? obj.revision : 1,
    updatedAt:
      typeof obj.updatedAt === 'string' && obj.updatedAt
        ? obj.updatedAt
        : new Date().toISOString(),
    lastBackupAt: typeof obj.lastBackupAt === 'string' ? obj.lastBackupAt : undefined,
    cards: rawCards.map((item) =>
      normalizeCard((item && typeof item === 'object' ? item : {}) as Record<string, unknown>),
    ),
    deletedIds: rawDeleted.filter(
      (t): t is DeletedCardTombstone =>
        Boolean(t && typeof t === 'object' && typeof (t as DeletedCardTombstone).id === 'string'),
    ),
    extensions:
      obj.extensions && typeof obj.extensions === 'object'
        ? (obj.extensions as Record<string, unknown>)
        : {},
  };
}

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
    const raw = await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(MANIFEST_STORE, 'readonly');
      const req = tx.objectStore(MANIFEST_STORE).get(scopeKey);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
    return raw ? normalizeManifest(raw) : null;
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
    schemaVersion: 2,
    app: 'reelboard',
    revision: 1,
    updatedAt: new Date().toISOString(),
    cards: cards.map((c) => normalizeCard(c as unknown as Record<string, unknown>)),
    deletedIds: [],
    extensions: {},
  };
}

export function mergeManifests(
  localRaw: ReelboardManifest,
  remoteRaw: ReelboardManifest,
): ReelboardManifest {
  const local = normalizeManifest(localRaw);
  const remote = normalizeManifest(remoteRaw);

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
    schemaVersion: 2,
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
