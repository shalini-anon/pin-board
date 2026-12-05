export function extractYouTubeId(rawUrl: string): string | null {
  try {
    const url = new URL(rawUrl.trim());
    if (url.hostname.includes('youtu.be')) {
      const id = url.pathname.replace('/', '').split('/')[0];
      return id || null;
    }
    if (url.hostname.includes('youtube.com')) {
      if (url.pathname.startsWith('/shorts/')) {
        return url.pathname.split('/')[2] || null;
      }
      if (url.pathname.startsWith('/embed/')) {
        return url.pathname.split('/')[2] || null;
      }
      return url.searchParams.get('v');
    }
  } catch {
    return null;
  }
  return null;
}

export function detectPlatform(rawUrl: string): string {
  try {
    const host = new URL(rawUrl.trim()).hostname.replace(/^www\./, '');
    if (host.includes('youtube.com') || host.includes('youtu.be')) return 'YouTube';
    if (host.includes('vimeo.com')) return 'Vimeo';
    if (host.includes('loom.com')) return 'Loom';
    if (host.includes('tiktok.com')) return 'TikTok';
    if (host.includes('instagram.com')) return 'Instagram';
    if (host.includes('x.com') || host.includes('twitter.com')) return 'X';
    return host.split('.')[0].toUpperCase();
  } catch {
    return 'Video Link';
  }
}

export function getDisplayDomain(rawUrl: string): string {
  try {
    const url = new URL(rawUrl.trim());
    return `${url.hostname.replace(/^www\./, '')}${url.pathname === '/' ? '' : url.pathname}`;
  } catch {
    return rawUrl;
  }
}

export function deriveThumbnailFromVideoUrl(rawUrl: string): string | null {
  const ytId = extractYouTubeId(rawUrl);
  if (ytId) {
    return `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
  }
  return null;
}
