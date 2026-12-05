import { useEffect, useState } from 'react';
import { downloadThumbnailFromDrive } from '../services/googleDrive';
import {
  getCachedThumbnailBlob,
  putCachedThumbnailBlob,
} from '../services/localStore';
import type { VideoCard } from '../types';

const FALLBACK_SVG = './thumbs/shader-16x9.svg';

export function useThumbnailSrc(
  card: Pick<VideoCard, 'thumbnailUrl' | 'thumbnailFileId'>,
  accessToken: string | null,
): string {
  const [resolvedSrc, setResolvedSrc] = useState<string>(() => {
    if (card.thumbnailUrl && !card.thumbnailUrl.startsWith('drive://')) {
      return card.thumbnailUrl;
    }
    return FALLBACK_SVG;
  });

  useEffect(() => {
    let active = true;
    let createdObjectUrl: string | null = null;

    const load = async () => {
      if (card.thumbnailFileId) {
        const cached = await getCachedThumbnailBlob(card.thumbnailFileId);
        if (cached && active) {
          createdObjectUrl = URL.createObjectURL(cached);
          setResolvedSrc(createdObjectUrl);
          return;
        }

        if (accessToken && !card.thumbnailFileId.startsWith('local_')) {
          try {
            const downloaded = await downloadThumbnailFromDrive(
              accessToken,
              card.thumbnailFileId,
            );
            await putCachedThumbnailBlob(card.thumbnailFileId, downloaded);
            if (active) {
              createdObjectUrl = URL.createObjectURL(downloaded);
              setResolvedSrc(createdObjectUrl);
              return;
            }
          } catch {
            // fall through to URL/fallback
          }
        }
      }

      if (active) {
        if (card.thumbnailUrl && !card.thumbnailUrl.startsWith('drive://')) {
          setResolvedSrc(card.thumbnailUrl);
        } else {
          setResolvedSrc(FALLBACK_SVG);
        }
      }
    };

    void load();

    return () => {
      active = false;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [card.thumbnailFileId, card.thumbnailUrl, accessToken]);

  return resolvedSrc;
}
