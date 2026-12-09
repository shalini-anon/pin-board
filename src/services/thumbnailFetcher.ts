import type { CardTint, CardType } from '../types';
import { extractYouTubeId } from '../utils';
import {
  buildSocialIconSvgBlob,
  detectSocialProfile,
  pickRandomThumbnailPath,
} from './socialIcons';
import { normalizeImageBlob } from './thumbnailCache';

export interface ResolvedThumbnailBlob {
  blob: Blob;
  ext: string;
  source: 'auto' | 'upload' | 'url' | 'svg-fallback' | 'social-icon';
  socialPlatform?: string;
  socialHandle?: string;
}

const TINT_HEX: Record<CardTint, { primary: string; secondary: string; bg: string }> = {
  cyan: { primary: '#38bdf8', secondary: '#818cf8', bg: '#071420' },
  violet: { primary: '#c084fc', secondary: '#6366f1', bg: '#160b24' },
  amber: { primary: '#fbbf24', secondary: '#f97316', bg: '#1c1106' },
  rose: { primary: '#fb7185', secondary: '#e11d48', bg: '#200812' },
  emerald: { primary: '#34d399', secondary: '#22d3ee', bg: '#051c17' },
  indigo: { primary: '#818cf8', secondary: '#c084fc', bg: '#0a0d26' },
  coral: { primary: '#fb923c', secondary: '#fb7185', bg: '#1e0c09' },
};

function mimeToExt(mime: string, nameHint = ''): string {
  const lower = mime.toLowerCase().split(';')[0].trim();
  if (lower === 'image/jpeg' || lower === 'image/jpg') return 'jpg';
  if (lower === 'image/png') return 'png';
  if (lower === 'image/webp') return 'webp';
  if (lower === 'image/gif') return 'gif';
  if (lower === 'image/svg+xml') return 'svg';
  if (lower === 'image/avif') return 'avif';
  if (lower === 'image/bmp') return 'bmp';

  const clean = nameHint.split('?')[0].toLowerCase();
  if (clean.endsWith('.png')) return 'png';
  if (clean.endsWith('.webp')) return 'webp';
  if (clean.endsWith('.svg')) return 'svg';
  if (clean.endsWith('.gif')) return 'gif';
  return 'jpg';
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildFallbackSvgBlob(
  title: string,
  videoUrl: string,
  tint: CardTint = 'cyan',
): ResolvedThumbnailBlob {
  const palette = TINT_HEX[tint] ?? TINT_HEX.cyan;
  let host = 'NOTE CARD';
  try {
    if (videoUrl) {
      host = new URL(videoUrl).hostname.replace(/^www\./, '').toUpperCase();
    }
  } catch {
    // keep default
  }

  const safeTitle = escapeXml(title.slice(0, 52) || 'Saved Note');
  const safeHost = escapeXml(host);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${palette.bg}"/>
      <stop offset="100%" stop-color="#05060b"/>
    </linearGradient>
    <radialGradient id="orbA" cx="0.72" cy="0.32" r="0.55">
      <stop offset="0%" stop-color="${palette.primary}" stop-opacity="0.62"/>
      <stop offset="100%" stop-color="${palette.primary}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="orbB" cx="0.24" cy="0.76" r="0.48">
      <stop offset="0%" stop-color="${palette.secondary}" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="${palette.secondary}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#bg)"/>
  <rect width="1600" height="900" fill="url(#orbA)"/>
  <rect width="1600" height="900" fill="url(#orbB)"/>
  <rect x="140" y="150" width="1320" height="600" rx="44" fill="#ffffff" fill-opacity="0.06" stroke="#ffffff" stroke-opacity="0.22" stroke-width="2"/>
  <circle cx="800" cy="410" r="88" fill="${palette.primary}" fill-opacity="0.2" stroke="#ffffff" stroke-opacity="0.4" stroke-width="2"/>
  <polygon points="776,368 846,410 776,452" fill="#f8fafc" fill-opacity="0.92"/>
  <text x="800" y="575" text-anchor="middle" fill="#f8fafc" font-family="sans-serif" font-size="40" font-weight="600">${safeTitle}</text>
  <text x="800" y="630" text-anchor="middle" fill="${palette.primary}" fill-opacity="0.85" font-family="monospace" font-size="24" letter-spacing="4">${safeHost}</text>
</svg>`;

  return {
    blob: new Blob([svg], { type: 'image/svg+xml' }),
    ext: 'svg',
    source: 'svg-fallback',
  };
}

async function fetchImageBlob(
  imageUrl: string,
  source: 'auto' | 'url',
): Promise<ResolvedThumbnailBlob | null> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8500);
    const res = await fetch(imageUrl, { signal: controller.signal });
    window.clearTimeout(timer);

    if (!res.ok) return null;
    const rawBlob = await res.blob();
    const normalized = await normalizeImageBlob(
      rawBlob,
      res.headers.get('content-type') || rawBlob.type,
      imageUrl,
    );
    if (!normalized) return null;

    return {
      blob: normalized,
      ext: mimeToExt(normalized.type, imageUrl),
      source,
    };
  } catch {
    return null;
  }
}

export async function resolveThumbnailBlob(options: {
  cardType: CardType;
  file?: File | null;
  customThumbnailUrl?: string;
  videoUrl: string;
  title: string;
  tint: CardTint;
}): Promise<ResolvedThumbnailBlob> {
  if (options.file) {
    const normalized = await normalizeImageBlob(
      options.file,
      options.file.type,
      options.file.name,
    );
    const finalBlob = normalized ?? options.file;
    return {
      blob: finalBlob,
      ext: mimeToExt(finalBlob.type, options.file.name),
      source: 'upload',
    };
  }

  const customUrl = options.customThumbnailUrl?.trim();
  if (customUrl) {
    const fetchedCustom = await fetchImageBlob(customUrl, 'url');
    if (fetchedCustom) return fetchedCustom;
  }

  // Social Media card: detect known platform + handle and render crisp platform icon,
  // or pick a random thumbnail from our pool if the platform is unknown
  if (options.cardType === 'social') {
    const profile = detectSocialProfile(options.videoUrl);
    if (profile.spec) {
      return {
        blob: buildSocialIconSvgBlob(profile.spec, profile.handle),
        ext: 'svg',
        source: 'social-icon',
        socialPlatform: profile.platformName,
        socialHandle: profile.handle ?? undefined,
      };
    }

    const randomThumb = await fetchImageBlob(pickRandomThumbnailPath(), 'auto');
    if (randomThumb) {
      return {
        ...randomThumb,
        socialPlatform: profile.platformName,
        socialHandle: profile.handle ?? undefined,
      };
    }
    return buildFallbackSvgBlob(options.title, options.videoUrl, options.tint);
  }

  // Photo note without link: pick a random preset or fallback SVG if no file/URL provided
  if (options.cardType === 'photo') {
    const randomThumb = await fetchImageBlob(pickRandomThumbnailPath(), 'auto');
    if (randomThumb) return randomThumb;
    return buildFallbackSvgBlob(options.title, '', options.tint);
  }

  // Video card: auto-extract from YouTube, Vimeo, or oEmbed
  const ytId = extractYouTubeId(options.videoUrl);
  if (ytId) {
    const ytUrls = [
      `https://i.ytimg.com/vi/${ytId}/maxresdefault.jpg`,
      `https://i.ytimg.com/vi/${ytId}/sddefault.jpg`,
      `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
    ];
    for (const candidate of ytUrls) {
      const downloaded = await fetchImageBlob(candidate, 'auto');
      if (downloaded && downloaded.blob.size > 1500) {
        return downloaded;
      }
    }
  }

  try {
    const parsed = new URL(options.videoUrl);
    if (parsed.hostname.includes('vimeo.com')) {
      const res = await fetch(
        `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(options.videoUrl)}`,
      );
      if (res.ok) {
        const data = (await res.json()) as { thumbnail_url?: string };
        if (data.thumbnail_url) {
          const downloaded = await fetchImageBlob(data.thumbnail_url, 'auto');
          if (downloaded) return downloaded;
        }
      }
    }
  } catch {
    // continue
  }

  try {
    const res = await fetch(
      `https://noembed.com/embed?url=${encodeURIComponent(options.videoUrl)}`,
    );
    if (res.ok) {
      const data = (await res.json()) as { thumbnail_url?: string };
      if (data.thumbnail_url) {
        const downloaded = await fetchImageBlob(data.thumbnail_url, 'auto');
        if (downloaded) return downloaded;
      }
    }
  } catch {
    // fall through
  }

  return buildFallbackSvgBlob(options.title, options.videoUrl, options.tint);
}
