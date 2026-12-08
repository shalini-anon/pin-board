export type CardTint =
  | 'cyan'
  | 'violet'
  | 'amber'
  | 'rose'
  | 'emerald'
  | 'indigo'
  | 'coral';

export type CardType = 'video' | 'photo' | 'social';

export interface PhotoItem {
  id: string;
  thumbnailUrl: string;
  thumbnailFileId?: string;
  thumbnailFileName?: string;
  thumbnailMimeType?: string;
  thumbnailSource?: 'upload' | 'url' | 'auto' | 'seed';
}

export interface VideoCard {
  id: string;
  cardType: CardType;
  title: string;
  description: string;
  url: string;
  thumbnailUrl: string;
  thumbnailFileId?: string;
  thumbnailFileName?: string;
  thumbnailMimeType?: string;
  thumbnailSource?: 'auto' | 'upload' | 'url' | 'svg-fallback' | 'social-icon' | 'seed';
  photos?: PhotoItem[];
  coverPhotoId?: string;
  categories: string[];
  tint: CardTint;
  rating: number;
  duration?: string;
  platform?: string;
  socialHandle?: string;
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
