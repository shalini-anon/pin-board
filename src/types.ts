export type CardTint =
  | 'cyan'
  | 'violet'
  | 'amber'
  | 'rose'
  | 'emerald'
  | 'indigo'
  | 'coral';

export type CategoryStyle = 'bubbles' | 'bars';

export interface VideoCard {
  id: string;
  title: string;
  description: string;
  url: string;
  thumbnailUrl: string;
  thumbnailFileId?: string;
  thumbnailFileName?: string;
  thumbnailMimeType?: string;
  thumbnailSource?: 'auto' | 'upload' | 'url' | 'svg-fallback' | 'seed';
  categories: string[];
  tint: CardTint;
  duration?: string;
  platform?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeletedCardTombstone {
  id: string;
  deletedAt: string;
}

export interface ReelboardManifest {
  schemaVersion: number;
  app: 'reelboard';
  revision: number;
  updatedAt: string;
  lastBackupAt?: string;
  cards: VideoCard[];
  deletedIds?: DeletedCardTombstone[];
  extensions?: Record<string, unknown>;
}

export interface GoogleUserProfile {
  name: string;
  email: string;
  picture?: string;
}

export interface SyncState {
  mode: 'google-drive' | 'local-demo';
  state: 'idle' | 'syncing' | 'synced' | 'error';
  folderName: string;
  folderId: string | null;
  lastSyncedAt: string | null;
  lastBackupAt: string | null;
  errorMessage?: string;
}
