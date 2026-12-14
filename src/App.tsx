import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CardFormModal, type CardFormSubmitPayload } from './components/CardFormModal';
import { ExpandedCardModal } from './components/ExpandedCardModal';
import { GoogleLoginScreen } from './components/GoogleLoginScreen';
import {
  BackupIcon,
  BrandFilmIcon,
  ChevronDownIcon,
  CloseIcon,
  CloudDownloadIcon,
  CloudIcon,
  CloudUploadIcon,
  EyeIcon,
  EyeOffIcon,
  GridShuffleIcon,
  PlusIcon,
  SearchIcon,
  ShuffleIcon,
  SyncIcon,
} from './components/Icons';
import { VideoCardTile } from './components/VideoCardTile';
import { SEED_CARDS } from './seedData';
import {
  getDisguisedCard,
  pickWeightedRandomCard,
  shuffleCardsInFilter,
} from './services/cardHelpers';
import {
  clearStoredSession,
  fetchGoogleUserProfile,
  getConfiguredClientId,
  getStoredSession,
  requestGoogleAccessToken,
  revokeGoogleToken,
  saveStoredSession,
} from './services/googleAuth';
import {
  createBackupOnDrive,
  deleteDriveFile,
  DRIVE_ROOT_FOLDER_NAME,
  DriveAuthError,
  ensurePinboardFolders,
  readDriveManifest,
  uploadThumbnailToDrive,
  writeDriveManifest,
  type DriveFolderContext,
} from './services/googleDrive';
import {
  clampRating,
  createEmptyManifest,
  ensureTypeCategory,
  getCachedThumbnailBlob,
  loadManifestFromStore,
  mergeManifests,
  saveManifestToStore,
} from './services/localStore';
import { detectSocialProfile } from './services/socialIcons';
import {
  cacheNormalizedThumbnail,
  invalidateCachedThumbnail,
} from './services/thumbnailCache';
import { resolveThumbnailBlob } from './services/thumbnailFetcher';
import { getCategoryColor } from './tints';
import type {
  GoogleUserProfile,
  PhotoItem,
  ReelboardManifest,
  SyncState,
  VideoCard,
} from './types';
import { detectPlatform } from './utils';

interface ActiveCardState {
  card: VideoCard;
  sourceRect: DOMRect;
}

async function migrateLocalThumbnailsToDrive(
  token: string,
  thumbnailsFolderId: string,
  manifest: ReelboardManifest,
): Promise<ReelboardManifest> {
  let changed = false;
  const nextCards: VideoCard[] = [];

  for (const card of manifest.cards) {
    let updatedCard = card;

    if (card.photos && card.photos.length > 0) {
      let photosChanged = false;
      const nextPhotos: PhotoItem[] = [];
      for (const photo of card.photos) {
        if (photo.thumbnailFileId?.startsWith('local_')) {
          const blob = await getCachedThumbnailBlob(photo.thumbnailFileId);
          if (blob) {
            const fileName =
              photo.thumbnailFileName || photo.thumbnailFileId.slice('local_'.length);
            const uploaded = await uploadThumbnailToDrive(
              token,
              thumbnailsFolderId,
              fileName,
              blob,
            );
            await cacheNormalizedThumbnail(
              uploaded.fileId,
              blob,
              uploaded.mimeType,
              uploaded.fileName,
            );
            await invalidateCachedThumbnail(photo.thumbnailFileId);
            nextPhotos.push({
              ...photo,
              thumbnailFileId: uploaded.fileId,
              thumbnailFileName: uploaded.fileName,
              thumbnailMimeType: uploaded.mimeType,
              thumbnailUrl: `drive://${uploaded.fileId}`,
            });
            photosChanged = true;
            continue;
          }
        }
        nextPhotos.push(photo);
      }
      if (photosChanged) {
        const cover =
          nextPhotos.find((p) => p.id === card.coverPhotoId) ?? nextPhotos[0];
        updatedCard = {
          ...card,
          photos: nextPhotos,
          thumbnailFileId: cover?.thumbnailFileId ?? card.thumbnailFileId,
          thumbnailFileName: cover?.thumbnailFileName ?? card.thumbnailFileName,
          thumbnailMimeType: cover?.thumbnailMimeType ?? card.thumbnailMimeType,
          thumbnailUrl: cover?.thumbnailUrl ?? card.thumbnailUrl,
        };
        changed = true;
      }
    } else if (card.thumbnailFileId?.startsWith('local_')) {
      const blob = await getCachedThumbnailBlob(card.thumbnailFileId);
      if (blob) {
        const fileName =
          card.thumbnailFileName || card.thumbnailFileId.slice('local_'.length);
        const uploaded = await uploadThumbnailToDrive(
          token,
          thumbnailsFolderId,
          fileName,
          blob,
        );
        await cacheNormalizedThumbnail(
          uploaded.fileId,
          blob,
          uploaded.mimeType,
          uploaded.fileName,
        );
        await invalidateCachedThumbnail(card.thumbnailFileId);
        updatedCard = {
          ...card,
          thumbnailFileId: uploaded.fileId,
          thumbnailFileName: uploaded.fileName,
          thumbnailMimeType: uploaded.mimeType,
          thumbnailUrl: `drive://${uploaded.fileId}`,
        };
        changed = true;
      }
    }

    nextCards.push(updatedCard);
  }

  return changed ? { ...manifest, cards: nextCards } : manifest;
}

export function App() {
  const [authReady, setAuthReady] = useState(false);
  const [authMode, setAuthMode] = useState<'unauthenticated' | 'google-drive' | 'local-demo'>(
    'unauthenticated',
  );
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [tokenExpiresAt, setTokenExpiresAt] = useState<number>(0);
  const [userProfile, setUserProfile] = useState<GoogleUserProfile | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [manifest, setManifest] = useState<ReelboardManifest>(() => createEmptyManifest([]));
  const [syncState, setSyncState] = useState<SyncState>({
    mode: 'local-demo',
    state: 'idle',
    folderName: DRIVE_ROOT_FOLDER_NAME,
    folderId: null,
    lastSyncedAt: null,
    lastBackupAt: null,
  });

  const [privacyMode, setPrivacyMode] = useState(false);
  const [privacySalt, setPrivacySalt] = useState(1);
  const [openMenu, setOpenMenu] = useState<'drive' | 'random' | null>(null);

  const [isBackingUp, setIsBackingUp] = useState(false);
  const [isSavingCard, setIsSavingCard] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeCardState, setActiveCardState] = useState<ActiveCardState | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<VideoCard | null>(null);

  const cardRefs = useRef<Map<string, HTMLElement>>(new Map());
  const folderCtxRef = useRef<DriveFolderContext | null>(null);
  const manifestFileIdRef = useRef<string | null>(null);
  const manifestRef = useRef<ReelboardManifest>(manifest);
  const pendingFlushRef = useRef<boolean>(false);
  const accessTokenRef = useRef<string | null>(accessToken);
  const toastTimerRef = useRef<number | null>(null);
  const navBarRef = useRef<HTMLElement | null>(null);

  manifestRef.current = manifest;
  accessTokenRef.current = accessToken;

  const userScopeKey = userProfile?.email ? `drive:${userProfile.email}` : 'local-demo';

  const showToast = useCallback((text: string, isError = false) => {
    setToast({ text, isError });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3600);
  }, []);

  // Close navbar dropdowns on outside click or Escape
  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (e: MouseEvent) => {
      if (navBarRef.current && !navBarRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenu]);

  const ensureValidToken = useCallback(async (): Promise<string> => {
    const current = accessTokenRef.current;
    if (current && Date.now() < tokenExpiresAt - 45_000) {
      return current;
    }
    const clientId = getConfiguredClientId();
    if (!clientId) {
      throw new DriveAuthError('Google OAuth Client ID is missing.');
    }
    const refreshed = await requestGoogleAccessToken(clientId, '');
    setAccessToken(refreshed.accessToken);
    setTokenExpiresAt(refreshed.expiresAt);
    accessTokenRef.current = refreshed.accessToken;
    saveStoredSession(refreshed.accessToken, refreshed.expiresAt, userProfile);
    return refreshed.accessToken;
  }, [tokenExpiresAt, userProfile]);

  const initializeDriveForSession = useCallback(
    async (token: string, profile: GoogleUserProfile | null) => {
      const scope = profile?.email ? `drive:${profile.email}` : 'drive:default';
      setSyncState((prev) => ({
        ...prev,
        mode: 'google-drive',
        state: 'syncing',
      }));

      const folders = await ensurePinboardFolders(token);
      folderCtxRef.current = folders;

      const localCached = await loadManifestFromStore(scope);
      const { fileId, manifest: remoteManifest } = await readDriveManifest(
        token,
        folders.rootFolderId,
      );

      let effectiveManifest: ReelboardManifest;
      let effectiveFileId = fileId;

      if (!remoteManifest) {
        effectiveManifest = localCached ?? createEmptyManifest([]);
        effectiveManifest = await migrateLocalThumbnailsToDrive(
          token,
          folders.thumbnailsFolderId,
          effectiveManifest,
        );
        effectiveFileId = await writeDriveManifest(
          token,
          folders.rootFolderId,
          effectiveManifest,
          null,
        );
        showToast(
          folders.createdNew
            ? `Created "${DRIVE_ROOT_FOLDER_NAME}" in your Google Drive`
            : `Initialized "${DRIVE_ROOT_FOLDER_NAME}" in your Google Drive`,
        );
      } else if (localCached) {
        effectiveManifest = mergeManifests(localCached, remoteManifest);
        effectiveManifest = await migrateLocalThumbnailsToDrive(
          token,
          folders.thumbnailsFolderId,
          effectiveManifest,
        );
        effectiveFileId = await writeDriveManifest(
          token,
          folders.rootFolderId,
          effectiveManifest,
          fileId,
        );
      } else {
        effectiveManifest = await migrateLocalThumbnailsToDrive(
          token,
          folders.thumbnailsFolderId,
          remoteManifest,
        );
      }

      manifestFileIdRef.current = effectiveFileId;
      await saveManifestToStore(scope, effectiveManifest);
      setManifest(effectiveManifest);
      pendingFlushRef.current = false;

      const syncedAt = new Date().toISOString();
      setSyncState({
        mode: 'google-drive',
        state: 'synced',
        folderName: DRIVE_ROOT_FOLDER_NAME,
        folderId: folders.rootFolderId,
        lastSyncedAt: syncedAt,
        lastBackupAt: effectiveManifest.lastBackupAt ?? null,
      });
    },
    [showToast],
  );

  // Resume session on load if still valid
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const stored = getStoredSession();
      if (!stored) {
        setAuthReady(true);
        return;
      }
      setAccessToken(stored.accessToken);
      setTokenExpiresAt(stored.expiresAt);
      setUserProfile(stored.user);
      setAuthMode('google-drive');
      setAuthReady(true);
      try {
        await initializeDriveForSession(stored.accessToken, stored.user);
      } catch (err) {
        if (!cancelled) {
          clearStoredSession();
          setAuthMode('unauthenticated');
          setAccessToken(null);
          setLoginError(
            err instanceof Error ? err.message : 'Session expired. Please sign in again.',
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initializeDriveForSession]);

  // End-of-session sync flush when hiding or closing the tab
  useEffect(() => {
    const flushOnExit = () => {
      if (
        authMode !== 'google-drive' ||
        !pendingFlushRef.current ||
        !accessTokenRef.current ||
        !folderCtxRef.current
      ) {
        return;
      }
      pendingFlushRef.current = false;
      void writeDriveManifest(
        accessTokenRef.current,
        folderCtxRef.current.rootFolderId,
        manifestRef.current,
        manifestFileIdRef.current,
        { keepalive: true },
      );
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushOnExit();
      }
    };

    window.addEventListener('pagehide', flushOnExit);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushOnExit);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [authMode]);

  const handleSignIn = useCallback(
    async (clientId: string) => {
      setIsSigningIn(true);
      setLoginError(null);
      try {
        const { accessToken: token, expiresAt } = await requestGoogleAccessToken(
          clientId,
          'select_account',
        );
        const profile = await fetchGoogleUserProfile(token);
        saveStoredSession(token, expiresAt, profile);

        setAccessToken(token);
        setTokenExpiresAt(expiresAt);
        setUserProfile(profile);
        setAuthMode('google-drive');

        await initializeDriveForSession(token, profile);
      } catch (err) {
        setAuthMode('unauthenticated');
        setLoginError(err instanceof Error ? err.message : 'Google Sign-In failed.');
      } finally {
        setIsSigningIn(false);
      }
    },
    [initializeDriveForSession],
  );

  const handleContinueLocal = useCallback(async () => {
    const local = await loadManifestFromStore('local-demo');
    const initial = local ?? createEmptyManifest(SEED_CARDS);
    await saveManifestToStore('local-demo', initial);
    setManifest(initial);
    setAuthMode('local-demo');
    setSyncState({
      mode: 'local-demo',
      state: 'idle',
      folderName: DRIVE_ROOT_FOLDER_NAME,
      folderId: null,
      lastSyncedAt: null,
      lastBackupAt: initial.lastBackupAt ?? null,
    });
  }, []);

  const handleSignOut = useCallback(() => {
    if (accessTokenRef.current) {
      revokeGoogleToken(accessTokenRef.current);
    }
    folderCtxRef.current = null;
    manifestFileIdRef.current = null;
    pendingFlushRef.current = false;
    setOpenMenu(null);
    setAccessToken(null);
    setTokenExpiresAt(0);
    setUserProfile(null);
    setActiveCardState(null);
    setAuthMode('unauthenticated');
    setManifest(createEmptyManifest([]));
  }, []);

  const pushManifestToDrive = useCallback(
    async (nextManifest: ReelboardManifest) => {
      await saveManifestToStore(userScopeKey, nextManifest);
      if (authMode !== 'google-drive') return;

      pendingFlushRef.current = true;
      setSyncState((prev) => ({ ...prev, state: 'syncing' }));
      try {
        const token = await ensureValidToken();
        const folders = folderCtxRef.current ?? (await ensurePinboardFolders(token));
        folderCtxRef.current = folders;

        const updatedFileId = await writeDriveManifest(
          token,
          folders.rootFolderId,
          nextManifest,
          manifestFileIdRef.current,
        );
        manifestFileIdRef.current = updatedFileId;
        pendingFlushRef.current = false;

        setSyncState({
          mode: 'google-drive',
          state: 'synced',
          folderName: DRIVE_ROOT_FOLDER_NAME,
          folderId: folders.rootFolderId,
          lastSyncedAt: new Date().toISOString(),
          lastBackupAt: nextManifest.lastBackupAt ?? null,
        });
      } catch (err) {
        setSyncState((prev) => ({
          ...prev,
          state: 'error',
          errorMessage: err instanceof Error ? err.message : 'Drive sync failed',
        }));
        throw err;
      }
    },
    [authMode, ensureValidToken, userScopeKey],
  );

  const storeBlobForCard = useCallback(
    async (
      cardId: string,
      blob: Blob,
      ext: string,
      source: PhotoItem['thumbnailSource'],
    ): Promise<{
      thumbnailUrl: string;
      thumbnailFileId: string;
      thumbnailFileName: string;
      thumbnailMimeType: string;
      source: PhotoItem['thumbnailSource'];
    }> => {
      const fileName = `${cardId}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}.${ext}`;

      if (authMode === 'google-drive') {
        const token = await ensureValidToken();
        const folders = folderCtxRef.current ?? (await ensurePinboardFolders(token));
        folderCtxRef.current = folders;

        const uploaded = await uploadThumbnailToDrive(
          token,
          folders.thumbnailsFolderId,
          fileName,
          blob,
        );
        await cacheNormalizedThumbnail(
          uploaded.fileId,
          blob,
          uploaded.mimeType,
          uploaded.fileName,
        );

        return {
          thumbnailFileId: uploaded.fileId,
          thumbnailFileName: uploaded.fileName,
          thumbnailMimeType: uploaded.mimeType,
          thumbnailUrl: `drive://${uploaded.fileId}`,
          source,
        };
      }

      const localId = `local_${fileName}`;
      await cacheNormalizedThumbnail(localId, blob, blob.type, fileName);
      return {
        thumbnailFileId: localId,
        thumbnailFileName: fileName,
        thumbnailMimeType: blob.type,
        thumbnailUrl: `drive://${localId}`,
        source,
      };
    },
    [authMode, ensureValidToken],
  );

  const removeStoredFile = useCallback(
    async (fileId?: string) => {
      if (!fileId) return;
      await invalidateCachedThumbnail(fileId);
      if (authMode === 'google-drive') {
        const token = await ensureValidToken();
        await deleteDriveFile(token, fileId);
      }
    },
    [authMode, ensureValidToken],
  );

  // Pull from Drive (arrow from cloud): downloads Drive data into the website
  const handlePullFromDrive = useCallback(async () => {
    setOpenMenu(null);
    if (authMode !== 'google-drive') {
      showToast('Sign in with Google to pull from Drive');
      return;
    }
    if (syncState.state === 'syncing') return;

    setSyncState((prev) => ({ ...prev, state: 'syncing' }));
    try {
      const token = await ensureValidToken();
      const folders = folderCtxRef.current ?? (await ensurePinboardFolders(token));
      folderCtxRef.current = folders;

      const { fileId, manifest: remote } = await readDriveManifest(
        token,
        folders.rootFolderId,
      );
      if (!remote) {
        showToast('No remote manifest found in Drive yet');
        setSyncState((prev) => ({ ...prev, state: 'synced' }));
        return;
      }

      manifestFileIdRef.current = fileId;
      pendingFlushRef.current = false;
      await saveManifestToStore(userScopeKey, remote);
      setManifest(remote);
      setSyncState({
        mode: 'google-drive',
        state: 'synced',
        folderName: DRIVE_ROOT_FOLDER_NAME,
        folderId: folders.rootFolderId,
        lastSyncedAt: new Date().toISOString(),
        lastBackupAt: remote.lastBackupAt ?? null,
      });
      showToast(`Pulled ${remote.cards.length} cards from Google Drive`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Pull from Drive failed';
      setSyncState((prev) => ({ ...prev, state: 'error', errorMessage: msg }));
      showToast(msg, true);
    }
  }, [authMode, ensureValidToken, showToast, syncState.state, userScopeKey]);

  // Push to Drive (arrow to cloud): uploads local website data into Drive
  const handlePushToDrive = useCallback(async () => {
    setOpenMenu(null);
    if (authMode !== 'google-drive') {
      showToast('Sign in with Google to push to Drive');
      return;
    }
    if (syncState.state === 'syncing') return;

    setSyncState((prev) => ({ ...prev, state: 'syncing' }));
    try {
      const token = await ensureValidToken();
      const folders = folderCtxRef.current ?? (await ensurePinboardFolders(token));
      folderCtxRef.current = folders;

      const migrated = await migrateLocalThumbnailsToDrive(
        token,
        folders.thumbnailsFolderId,
        {
          ...manifestRef.current,
          revision: manifestRef.current.revision + 1,
          updatedAt: new Date().toISOString(),
        },
      );

      const updatedFileId = await writeDriveManifest(
        token,
        folders.rootFolderId,
        migrated,
        manifestFileIdRef.current,
      );
      manifestFileIdRef.current = updatedFileId;
      pendingFlushRef.current = false;

      await saveManifestToStore(userScopeKey, migrated);
      setManifest(migrated);
      setSyncState({
        mode: 'google-drive',
        state: 'synced',
        folderName: DRIVE_ROOT_FOLDER_NAME,
        folderId: folders.rootFolderId,
        lastSyncedAt: new Date().toISOString(),
        lastBackupAt: migrated.lastBackupAt ?? null,
      });
      showToast(`Pushed ${migrated.cards.length} cards to Google Drive`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Push to Drive failed';
      setSyncState((prev) => ({ ...prev, state: 'error', errorMessage: msg }));
      showToast(msg, true);
    }
  }, [authMode, ensureValidToken, showToast, syncState.state, userScopeKey]);

  // Two-way Merge Sync
  const handleSync = useCallback(async () => {
    setOpenMenu(null);
    if (authMode !== 'google-drive') {
      showToast('Sign in with Google to sync across devices');
      return;
    }
    if (syncState.state === 'syncing') return;

    setSyncState((prev) => ({ ...prev, state: 'syncing' }));
    try {
      const token = await ensureValidToken();
      const folders = folderCtxRef.current ?? (await ensurePinboardFolders(token));
      folderCtxRef.current = folders;

      const { fileId, manifest: remote } = await readDriveManifest(
        token,
        folders.rootFolderId,
      );
      let merged = remote
        ? mergeManifests(manifestRef.current, remote)
        : { ...manifestRef.current };
      merged = await migrateLocalThumbnailsToDrive(
        token,
        folders.thumbnailsFolderId,
        merged,
      );

      const updatedFileId = await writeDriveManifest(
        token,
        folders.rootFolderId,
        merged,
        fileId ?? manifestFileIdRef.current,
      );
      manifestFileIdRef.current = updatedFileId;
      pendingFlushRef.current = false;

      await saveManifestToStore(userScopeKey, merged);
      setManifest(merged);
      setSyncState({
        mode: 'google-drive',
        state: 'synced',
        folderName: DRIVE_ROOT_FOLDER_NAME,
        folderId: folders.rootFolderId,
        lastSyncedAt: new Date().toISOString(),
        lastBackupAt: merged.lastBackupAt ?? null,
      });
      showToast(`Synced ${merged.cards.length} cards with Google Drive`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sync failed';
      setSyncState((prev) => ({ ...prev, state: 'error', errorMessage: msg }));
      showToast(msg, true);
    }
  }, [authMode, ensureValidToken, showToast, syncState.state, userScopeKey]);

  const handleBackup = useCallback(async () => {
    setOpenMenu(null);
    if (isBackingUp) return;
    setIsBackingUp(true);
    try {
      let current = manifestRef.current;
      let backupName = `reelboard-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;

      if (authMode === 'google-drive') {
        const token = await ensureValidToken();
        const folders = folderCtxRef.current ?? (await ensurePinboardFolders(token));
        folderCtxRef.current = folders;

        const { manifest: remote } = await readDriveManifest(token, folders.rootFolderId);
        if (remote) {
          current = mergeManifests(current, remote);
        }
        const backup = await createBackupOnDrive(token, folders.backupsFolderId, current);
        backupName = backup.backupName;

        const withBackupStamp: ReelboardManifest = {
          ...current,
          lastBackupAt: backup.createdAt,
        };
        await pushManifestToDrive(withBackupStamp);
        setManifest(withBackupStamp);
      }

      const blob = new Blob([JSON.stringify(current, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = backupName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      showToast(
        authMode === 'google-drive'
          ? `Backup saved to Drive backups/ & downloaded (${backupName})`
          : `Backup downloaded (${backupName})`,
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Backup failed', true);
    } finally {
      setIsBackingUp(false);
    }
  }, [authMode, ensureValidToken, isBackingUp, pushManifestToDrive, showToast]);

  const handleSaveCard = useCallback(
    async (payload: CardFormSubmitPayload, existingId?: string) => {
      setIsSavingCard(true);
      setFormError(null);

      try {
        const now = new Date().toISOString();
        const isEditing = Boolean(existingId);
        const existingCard = existingId
          ? manifestRef.current.cards.find((c) => c.id === existingId)
          : undefined;
        const cardId =
          existingId || `card-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

        let thumbnailUrl = existingCard?.thumbnailUrl || './thumbs/shader-16x9.svg';
        let thumbnailFileId = existingCard?.thumbnailFileId;
        let thumbnailFileName = existingCard?.thumbnailFileName;
        let thumbnailMimeType = existingCard?.thumbnailMimeType;
        let thumbnailSource = existingCard?.thumbnailSource;
        let photos: PhotoItem[] | undefined;
        let coverPhotoId: string | undefined;

        const detectedSocial =
          payload.cardType === 'social' && payload.url
            ? detectSocialProfile(payload.url)
            : null;

        if (payload.cardType === 'photo') {
          const entries = payload.photoEntries ?? [];
          const nextPhotos: PhotoItem[] = [];

          if (entries.length === 0) {
            const fallback = await resolveThumbnailBlob({
              cardType: 'photo',
              videoUrl: '',
              title: payload.title,
              tint: payload.tint,
            });
            const stored = await storeBlobForCard(
              cardId,
              fallback.blob,
              fallback.ext,
              'auto',
            );
            nextPhotos.push({
              id: 'photo-1',
              thumbnailUrl: stored.thumbnailUrl,
              thumbnailFileId: stored.thumbnailFileId,
              thumbnailFileName: stored.thumbnailFileName,
              thumbnailMimeType: stored.thumbnailMimeType,
              thumbnailSource: 'auto',
            });
          } else {
            for (const entry of entries) {
              if (entry.kind === 'existing' && entry.existingItem) {
                nextPhotos.push(entry.existingItem);
              } else {
                const resolved = await resolveThumbnailBlob({
                  cardType: 'photo',
                  file: entry.kind === 'file' ? entry.file : null,
                  customThumbnailUrl: entry.kind === 'url' ? entry.url : undefined,
                  videoUrl: '',
                  title: payload.title,
                  tint: payload.tint,
                });
                const stored = await storeBlobForCard(
                  cardId,
                  resolved.blob,
                  resolved.ext,
                  entry.kind === 'file' ? 'upload' : 'url',
                );
                nextPhotos.push({
                  id: entry.id,
                  thumbnailUrl: stored.thumbnailUrl,
                  thumbnailFileId: stored.thumbnailFileId,
                  thumbnailFileName: stored.thumbnailFileName,
                  thumbnailMimeType: stored.thumbnailMimeType,
                  thumbnailSource: entry.kind === 'file' ? 'upload' : 'url',
                });
              }
            }
          }

          const retainedIds = new Set(
            nextPhotos.map((p) => p.thumbnailFileId).filter(Boolean) as string[],
          );
          const previousFileIds = new Set<string>();
          if (existingCard?.thumbnailFileId) {
            previousFileIds.add(existingCard.thumbnailFileId);
          }
          for (const prevPhoto of existingCard?.photos ?? []) {
            if (prevPhoto.thumbnailFileId) previousFileIds.add(prevPhoto.thumbnailFileId);
          }
          for (const oldId of previousFileIds) {
            if (!retainedIds.has(oldId)) {
              await removeStoredFile(oldId);
            }
          }

          const chosenCover =
            nextPhotos.find((p) => p.id === payload.coverPhotoDraftId) ?? nextPhotos[0];
          photos = nextPhotos;
          coverPhotoId = chosenCover.id;
          thumbnailUrl = chosenCover.thumbnailUrl;
          thumbnailFileId = chosenCover.thumbnailFileId;
          thumbnailFileName = chosenCover.thumbnailFileName;
          thumbnailMimeType = chosenCover.thumbnailMimeType;
          thumbnailSource = chosenCover.thumbnailSource ?? 'upload';
        } else {
          const oldMultiIds = (existingCard?.photos ?? [])
            .map((p) => p.thumbnailFileId)
            .filter(
              (id): id is string =>
                Boolean(id) && id !== existingCard?.thumbnailFileId,
            );
          for (const id of oldMultiIds) {
            await removeStoredFile(id);
          }

          const shouldUpdateThumbnail = !isEditing || payload.thumbnailMode !== 'keep';
          if (shouldUpdateThumbnail) {
            const resolved = await resolveThumbnailBlob({
              cardType: payload.cardType,
              file: payload.thumbnailMode === 'upload' ? payload.thumbnailFile : null,
              customThumbnailUrl:
                payload.thumbnailMode === 'url' ? payload.customThumbnailUrl : undefined,
              videoUrl: payload.url,
              title: payload.title,
              tint: payload.tint,
            });

            const oldFileId = existingCard?.thumbnailFileId;
            const stored = await storeBlobForCard(
              cardId,
              resolved.blob,
              resolved.ext,
              resolved.source === 'social-icon'
                ? 'auto'
                : resolved.source === 'svg-fallback'
                  ? 'auto'
                  : resolved.source,
            );

            thumbnailFileId = stored.thumbnailFileId;
            thumbnailFileName = stored.thumbnailFileName;
            thumbnailMimeType = stored.thumbnailMimeType;
            thumbnailUrl = stored.thumbnailUrl;
            thumbnailSource = resolved.source;

            if (oldFileId && oldFileId !== stored.thumbnailFileId) {
              await removeStoredFile(oldFileId);
            }
          }
        }

        const platform =
          payload.cardType === 'photo'
            ? 'Photo Note'
            : payload.cardType === 'social'
              ? detectedSocial?.platformName || 'Social Link'
              : detectPlatform(payload.url);

        const nextCard: VideoCard = {
          id: cardId,
          cardType: payload.cardType,
          title: payload.title,
          description: payload.description,
          url: payload.url,
          thumbnailUrl,
          thumbnailFileId,
          thumbnailFileName,
          thumbnailMimeType,
          thumbnailSource,
          photos,
          coverPhotoId,
          categories: ensureTypeCategory(payload.categories, payload.cardType),
          tint: payload.tint,
          rating: clampRating(payload.rating),
          duration: payload.duration,
          platform,
          socialHandle: detectedSocial?.handle ?? existingCard?.socialHandle,
          createdAt: existingCard?.createdAt || now,
          updatedAt: now,
        };

        const nextCards = existingCard
          ? manifestRef.current.cards.map((c) => (c.id === existingCard.id ? nextCard : c))
          : [nextCard, ...manifestRef.current.cards];

        const nextManifest: ReelboardManifest = {
          ...manifestRef.current,
          schemaVersion: 3,
          revision: manifestRef.current.revision + 1,
          updatedAt: now,
          cards: nextCards,
        };

        setManifest(nextManifest);
        if (existingCard) {
          setActiveCardState((prev) =>
            prev && prev.card.id === existingCard.id ? { ...prev, card: nextCard } : prev,
          );
        }

        await pushManifestToDrive(nextManifest);
        showToast(
          authMode === 'google-drive'
            ? existingCard
              ? 'Card updated & synced to Google Drive'
              : 'Card saved & synced to Google Drive'
            : existingCard
              ? 'Card updated locally'
              : 'Card saved locally',
        );

        setFormOpen(false);
        setEditingCard(null);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Failed to save card');
      } finally {
        setIsSavingCard(false);
      }
    },
    [authMode, pushManifestToDrive, removeStoredFile, showToast, storeBlobForCard],
  );

  const handleRateCard = useCallback(
    async (cardId: string, nextRating: number) => {
      const clamped = clampRating(nextRating);
      const now = new Date().toISOString();
      const target = manifestRef.current.cards.find((c) => c.id === cardId);
      if (!target || target.rating === clamped) return;

      const updatedCard: VideoCard = {
        ...target,
        rating: clamped,
        updatedAt: now,
      };

      const nextManifest: ReelboardManifest = {
        ...manifestRef.current,
        schemaVersion: 3,
        revision: manifestRef.current.revision + 1,
        updatedAt: now,
        cards: manifestRef.current.cards.map((c) => (c.id === cardId ? updatedCard : c)),
      };

      setManifest(nextManifest);
      setActiveCardState((prev) =>
        prev && prev.card.id === cardId ? { ...prev, card: updatedCard } : prev,
      );

      try {
        await pushManifestToDrive(nextManifest);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to sync rating', true);
      }
    },
    [pushManifestToDrive, showToast],
  );

  const handleDeleteCard = useCallback(
    async (id: string) => {
      const target = manifestRef.current.cards.find((c) => c.id === id);
      if (!target) return;
      const now = new Date().toISOString();

      try {
        const allFileIds = new Set<string>();
        if (target.thumbnailFileId) allFileIds.add(target.thumbnailFileId);
        for (const p of target.photos ?? []) {
          if (p.thumbnailFileId) allFileIds.add(p.thumbnailFileId);
        }

        for (const fileId of allFileIds) {
          await removeStoredFile(fileId);
        }

        const nextManifest: ReelboardManifest = {
          ...manifestRef.current,
          schemaVersion: 3,
          revision: manifestRef.current.revision + 1,
          updatedAt: now,
          cards: manifestRef.current.cards.filter((c) => c.id !== id),
          deletedIds: [
            ...(manifestRef.current.deletedIds ?? []).filter((t) => t.id !== id),
            { id, deletedAt: now },
          ],
        };

        setManifest(nextManifest);
        setActiveCardState(null);
        await pushManifestToDrive(nextManifest);
        showToast(
          authMode === 'google-drive'
            ? 'Card & stored files deleted from Google Drive'
            : 'Card deleted',
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Delete failed', true);
      }
    },
    [authMode, pushManifestToDrive, removeStoredFile, showToast],
  );

  const handleLoadSampleCards = useCallback(async () => {
    const now = new Date().toISOString();
    const seeded: ReelboardManifest = {
      ...manifestRef.current,
      schemaVersion: 3,
      revision: manifestRef.current.revision + 1,
      updatedAt: now,
      cards: SEED_CARDS,
    };
    setManifest(seeded);
    setSelectedCategory('All');
    setSearchQuery('');
    try {
      await pushManifestToDrive(seeded);
      showToast('Loaded sample cards');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to sync samples', true);
    }
  }, [pushManifestToDrive, showToast]);

  const registerCardRef = useCallback((id: string, el: HTMLElement | null) => {
    if (el) {
      cardRefs.current.set(id, el);
    } else {
      cardRefs.current.delete(id);
    }
  }, []);

  const getTargetRect = useCallback((id: string): DOMRect | null => {
    const el = cardRefs.current.get(id);
    return el ? el.getBoundingClientRect() : null;
  }, []);

  const cards = manifest.cards;

  const allCategories = useMemo(() => {
    const set = new Set<string>();
    cards.forEach((c) => c.categories.forEach((cat) => set.add(cat)));
    return ['All', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [cards]);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cards.filter((card) => {
      const matchesCat =
        selectedCategory === 'All' || card.categories.includes(selectedCategory);
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        card.title.toLowerCase().includes(q) ||
        card.description.toLowerCase().includes(q) ||
        card.url.toLowerCase().includes(q) ||
        (card.platform || '').toLowerCase().includes(q) ||
        (card.socialHandle || '').toLowerCase().includes(q) ||
        card.categories.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [cards, searchQuery, selectedCategory]);

  const displayedCards = useMemo(() => {
    if (!privacyMode) return filteredCards;
    return filteredCards.map((card) => getDisguisedCard(card, privacySalt));
  }, [filteredCards, privacyMode, privacySalt]);

  const activeDisplayCard = useMemo(() => {
    if (!activeCardState) return null;
    return privacyMode
      ? getDisguisedCard(activeCardState.card, privacySalt)
      : activeCardState.card;
  }, [activeCardState, privacyMode, privacySalt]);

  const handleTogglePrivacy = useCallback(() => {
    setPrivacyMode((prev) => {
      const next = !prev;
      if (next) {
        setPrivacySalt(Date.now());
      }
      return next;
    });
  }, []);

  const handleSelectCard = useCallback(
    (card: VideoCard, element: HTMLElement) => {
      const realCard = cards.find((c) => c.id === card.id) ?? card;
      const rect = element.getBoundingClientRect();
      setActiveCardState({ card: realCard, sourceRect: rect });
    },
    [cards],
  );

  // Weighted Random Card among current filter (1 star = 0.5x ... 10 stars = 5x)
  const handleWeightedRandomCard = useCallback(() => {
    setOpenMenu(null);
    if (filteredCards.length === 0) {
      showToast('No cards in the current filter to pick from', true);
      return;
    }

    const picked = pickWeightedRandomCard(filteredCards);
    if (!picked) return;

    const cardEl = cardRefs.current.get(picked.id);
    if (cardEl) {
      cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      window.requestAnimationFrame(() => {
        const rect = cardEl.getBoundingClientRect();
        setActiveCardState({ card: picked, sourceRect: rect });
      });
    } else {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setActiveCardState({
        card: picked,
        sourceRect: new DOMRect(vw / 2 - 150, vh / 2 - 180, 300, 360),
      });
    }
  }, [filteredCards, showToast]);

  // Random Arrange: shuffles order of cards in the active filter
  const handleRandomArrange = useCallback(() => {
    setOpenMenu(null);
    if (filteredCards.length <= 1) {
      showToast('Need at least 2 cards in this view to rearrange');
      return;
    }
    const filteredIds = new Set(filteredCards.map((c) => c.id));
    const rearranged = shuffleCardsInFilter(manifestRef.current.cards, filteredIds);
    setManifest((prev) => ({
      ...prev,
      cards: rearranged,
    }));
    showToast(`Rearranged ${filteredCards.length} cards in "${selectedCategory}"`);
  }, [filteredCards, selectedCategory, showToast]);

  return (
    <>
      <div className="ambient-canvas" aria-hidden="true">
        <div className="ambient-orb ambient-orb--one" />
        <div className="ambient-orb ambient-orb--two" />
        <div className="ambient-orb ambient-orb--three" />
      </div>

      {!authReady ? (
        <div className="login-stage">
          <div className="login-card liquid-glass" style={{ textAlign: 'center' }}>
            Checking Google Drive session...
          </div>
        </div>
      ) : authMode === 'unauthenticated' ? (
        <GoogleLoginScreen
          isSigningIn={isSigningIn}
          errorMessage={loginError}
          onSignIn={handleSignIn}
          onContinueLocal={handleContinueLocal}
        />
      ) : (
        <div className="app-shell">
          <header ref={navBarRef} className="top-bar liquid-glass">
            <div className="brand-block">
              <div className="brand-mark">
                <BrandFilmIcon />
              </div>
              <div>
                <h1 className="brand-title">
                  <span>Reelboard</span>
                  <span className="brand-serif">pinboard</span>
                </h1>
                <p className="brand-subtitle">
                  {cards.length} {cards.length === 1 ? 'card' : 'cards'} •{' '}
                  {authMode === 'google-drive'
                    ? syncState.state === 'syncing'
                      ? 'Syncing...'
                      : 'Drive Ready'
                    : 'Demo Mode'}
                </p>
              </div>
            </div>

            <div className="header-controls">
              <div className="search-wrap">
                <SearchIcon className="search-icon" />
                <input
                  type="search"
                  className="search-input"
                  placeholder="Search..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  aria-label="Search cards"
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="search-clear"
                    aria-label="Clear search"
                    onClick={() => setSearchQuery('')}
                  >
                    <CloseIcon width={12} height={12} />
                  </button>
                )}
              </div>

              <div className="nav-actions-row">
                {/* Privacy Blur Toggle */}
                <button
                  type="button"
                  className={`secondary-glass-btn compact-nav-btn ${privacyMode ? 'is-privacy-on' : ''}`}
                  onClick={handleTogglePrivacy}
                  aria-pressed={privacyMode}
                  title="Quick privacy disguise (replaces thumbnails & titles)"
                >
                  {privacyMode ? <EyeIcon /> : <EyeOffIcon />}
                  <span>{privacyMode ? 'Unblur' : 'Blur'}</span>
                </button>

                {/* Random Dropdown: Random Card (weighted) + Random Arrange */}
                <div className="nav-dropdown-wrap">
                  <button
                    type="button"
                    className={`secondary-glass-btn compact-nav-btn ${openMenu === 'random' ? 'is-menu-open' : ''}`}
                    onClick={() =>
                      setOpenMenu((m) => (m === 'random' ? null : 'random'))
                    }
                    aria-expanded={openMenu === 'random'}
                    aria-haspopup="menu"
                  >
                    <ShuffleIcon />
                    <span>Random</span>
                    <ChevronDownIcon />
                  </button>

                  {openMenu === 'random' && (
                    <div className="nav-dropdown-menu liquid-glass" role="menu">
                      <button
                        type="button"
                        role="menuitem"
                        className="nav-menu-item"
                        onClick={handleWeightedRandomCard}
                        disabled={filteredCards.length === 0}
                      >
                        <ShuffleIcon />
                        <div className="nav-menu-text">
                          <strong>Random Card</strong>
                          <span>Weighted pick (1★ 0.5x → 10★ 5x)</span>
                        </div>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="nav-menu-item"
                        onClick={handleRandomArrange}
                        disabled={filteredCards.length <= 1}
                      >
                        <GridShuffleIcon />
                        <div className="nav-menu-text">
                          <strong>Random Arrange</strong>
                          <span>Shuffle cards in &ldquo;{selectedCategory}&rdquo;</span>
                        </div>
                      </button>
                    </div>
                  )}
                </div>

                {/* Drive Sync & Backup Dropdown */}
                <div className="nav-dropdown-wrap">
                  <button
                    type="button"
                    className={`secondary-glass-btn compact-nav-btn ${openMenu === 'drive' ? 'is-menu-open' : ''}`}
                    onClick={() =>
                      setOpenMenu((m) => (m === 'drive' ? null : 'drive'))
                    }
                    aria-expanded={openMenu === 'drive'}
                    aria-haspopup="menu"
                  >
                    <span
                      className={`status-dot ${
                        authMode === 'google-drive'
                          ? syncState.state === 'error'
                            ? 'is-error'
                            : 'is-connected'
                          : 'is-local'
                      }`}
                    />
                    <CloudIcon
                      className={syncState.state === 'syncing' ? 'is-spinning' : ''}
                    />
                    <span>
                      {syncState.state === 'syncing' || isBackingUp ? 'Working...' : 'Sync'}
                    </span>
                    <ChevronDownIcon />
                  </button>

                  {openMenu === 'drive' && (
                    <div className="nav-dropdown-menu liquid-glass" role="menu">
                      <button
                        type="button"
                        role="menuitem"
                        className="nav-menu-item"
                        onClick={handlePullFromDrive}
                        disabled={syncState.state === 'syncing'}
                      >
                        <CloudDownloadIcon />
                        <div className="nav-menu-text">
                          <strong>Pull from Drive</strong>
                          <span>Arrow from cloud — load Drive data</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        className="nav-menu-item"
                        onClick={handlePushToDrive}
                        disabled={syncState.state === 'syncing'}
                      >
                        <CloudUploadIcon />
                        <div className="nav-menu-text">
                          <strong>Push to Drive</strong>
                          <span>Arrow to cloud — upload local data</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        className="nav-menu-item"
                        onClick={handleSync}
                        disabled={syncState.state === 'syncing'}
                      >
                        <SyncIcon />
                        <div className="nav-menu-text">
                          <strong>Merge Sync</strong>
                          <span>Two-way sync local &amp; Drive</span>
                        </div>
                      </button>

                      <div className="nav-menu-divider" />

                      <button
                        type="button"
                        role="menuitem"
                        className="nav-menu-item"
                        onClick={handleBackup}
                        disabled={isBackingUp}
                      >
                        <BackupIcon />
                        <div className="nav-menu-text">
                          <strong>Backup Snapshot</strong>
                          <span>Save to Drive backups/ &amp; download</span>
                        </div>
                      </button>
                    </div>
                  )}
                </div>

                {/* User Chip */}
                {authMode === 'google-drive' && userProfile ? (
                  <button
                    type="button"
                    className="secondary-glass-btn user-chip-btn"
                    onClick={handleSignOut}
                    title={`Signed in as ${userProfile.email} — Click to sign out`}
                  >
                    {userProfile.picture ? (
                      <img src={userProfile.picture} alt="" className="user-avatar" />
                    ) : (
                      <CloudIcon />
                    )}
                    <span className="signout-pill">Out</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="secondary-glass-btn compact-nav-btn"
                    onClick={() => setAuthMode('unauthenticated')}
                  >
                    <CloudIcon />
                    <span>Sign in</span>
                  </button>
                )}

                <button
                  type="button"
                  className="primary-glass-btn compact-add-btn"
                  onClick={() => {
                    setEditingCard(null);
                    setFormError(null);
                    setFormOpen(true);
                  }}
                >
                  <PlusIcon />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </header>

          <nav className="filter-bar" aria-label="Filter by category">
            {allCategories.map((cat) => {
              const active = selectedCategory === cat;
              const color = cat === 'All' ? '#e2e8f0' : getCategoryColor(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  className={`filter-pill ${active ? 'is-active' : ''}`}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat !== 'All' && (
                    <span
                      className="filter-dot"
                      style={{
                        backgroundColor: color,
                        boxShadow: `0 0 8px ${color}`,
                      }}
                    />
                  )}
                  <span>{cat}</span>
                </button>
              );
            })}
          </nav>

          <main>
            {displayedCards.length > 0 ? (
              <div className={`cards-grid ${privacyMode ? 'is-privacy-grid' : ''}`}>
                {displayedCards.map((card) => (
                  <VideoCardTile
                    key={card.id}
                    card={card}
                    accessToken={accessToken}
                    isHidden={activeCardState?.card.id === card.id}
                    onSelect={handleSelectCard}
                    onRate={handleRateCard}
                    registerRef={registerCardRef}
                  />
                ))}
              </div>
            ) : (
              <div className="empty-state liquid-glass">
                <h3>
                  {cards.length === 0
                    ? `Your "${DRIVE_ROOT_FOLDER_NAME}" pinboard is ready`
                    : 'No matching cards'}
                </h3>
                <p>
                  {cards.length === 0
                    ? 'Add your first video link, photo note, or social media card, or load the sample collection.'
                    : 'Try clearing your search or switching category filters.'}
                </p>
                <div
                  style={{
                    display: 'flex',
                    gap: '10px',
                    justifyContent: 'center',
                    flexWrap: 'wrap',
                  }}
                >
                  {cards.length === 0 ? (
                    <button
                      type="button"
                      className="secondary-glass-btn"
                      onClick={handleLoadSampleCards}
                    >
                      Load Sample Cards
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="secondary-glass-btn"
                      onClick={() => {
                        setSelectedCategory('All');
                        setSearchQuery('');
                      }}
                    >
                      Clear Filters
                    </button>
                  )}
                  <button
                    type="button"
                    className="primary-glass-btn"
                    onClick={() => {
                      setEditingCard(null);
                      setFormError(null);
                      setFormOpen(true);
                    }}
                  >
                    <PlusIcon />
                    Add Card
                  </button>
                </div>
              </div>
            )}
          </main>
        </div>
      )}

      {toast && (
        <div
          className={`toast-pill liquid-glass ${toast.isError ? 'is-error' : ''}`}
          role="status"
          aria-live="polite"
        >
          {toast.text}
        </div>
      )}

      {activeCardState && activeDisplayCard && (
        <ExpandedCardModal
          card={activeDisplayCard}
          accessToken={accessToken}
          sourceRect={activeCardState.sourceRect}
          getTargetRect={getTargetRect}
          onCloseComplete={() => setActiveCardState(null)}
          onEdit={() => {
            setEditingCard(activeCardState.card);
            setFormError(null);
            setFormOpen(true);
          }}
          onDelete={handleDeleteCard}
          onRate={handleRateCard}
        />
      )}

      {formOpen && (
        <CardFormModal
          initialCard={editingCard}
          existingCards={manifest.cards}
          accessToken={accessToken}
          isSaving={isSavingCard}
          errorMessage={formError}
          onSave={handleSaveCard}
          onClose={() => {
            if (isSavingCard) return;
            setFormOpen(false);
            setEditingCard(null);
            setFormError(null);
          }}
        />
      )}
    </>
  );
}

export default App;
