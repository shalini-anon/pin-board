import { useEffect, useState } from 'react';
import {
  getMemoryThumbnailUrl,
  resolveDriveThumbnailUrl,
} from '../services/thumbnailCache';
import type { VideoCard } from '../types';

const FALLBACK_SVG = './thumbs/shader-16x9.svg';

export interface ThumbnailResolution {
  src: string;
  isLoading: boolean;
}

export function useThumbnailSrc(
  card: Pick<
    VideoCard,
    'thumbnailUrl' | 'thumbnailFileId' | 'thumbnailMimeType' | 'thumbnailFileName'
  >,
  accessToken: string | null,
): ThumbnailResolution {
  const fileId = card.thumbnailFileId;
  const directUrl =
    card.thumbnailUrl && !card.thumbnailUrl.startsWith('drive://')
      ? card.thumbnailUrl
      : null;

  const [asyncResult, setAsyncResult] = useState<{
    key: string;
    src: string | null;
  } | null>(null);

  const requestKey = `${fileId || ''}::${directUrl || ''}::${accessToken ? 'auth' : 'noauth'}`;
  const syncMemoryUrl = getMemoryThumbnailUrl(fileId);

  useEffect(() => {
    if (syncMemoryUrl || !fileId) return;
    let active = true;

    resolveDriveThumbnailUrl(
      fileId,
      accessToken,
      card.thumbnailMimeType,
      card.thumbnailFileName,
    ).then((url) => {
      if (active) {
        setAsyncResult({ key: requestKey, src: url });
      }
    });

    return () => {
      active = false;
    };
  }, [
    accessToken,
    card.thumbnailFileName,
    card.thumbnailMimeType,
    fileId,
    requestKey,
    syncMemoryUrl,
  ]);

  if (syncMemoryUrl) {
    return { src: syncMemoryUrl, isLoading: false };
  }

  if (fileId) {
    if (asyncResult && asyncResult.key === requestKey) {
      return {
        src: asyncResult.src || directUrl || FALLBACK_SVG,
        isLoading: false,
      };
    }
    return {
      src: directUrl || FALLBACK_SVG,
      isLoading: true,
    };
  }

  return {
    src: directUrl || FALLBACK_SVG,
    isLoading: false,
  };
}
