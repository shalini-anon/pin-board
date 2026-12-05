export interface SocialPlatformSpec {
  id: string;
  name: string;
  domains: string[];
  primaryColor: string;
  secondaryColor: string;
  bgColor: string;
  iconSvgPath: string;
}

const SOCIAL_PLATFORMS: SocialPlatformSpec[] = [
  {
    id: 'onlyfans',
    name: 'OnlyFans',
    domains: ['onlyfans.com'],
    primaryColor: '#00AFF0',
    secondaryColor: '#008CCF',
    bgColor: '#041724',
    iconSvgPath: `
      <circle cx="0" cy="0" r="145" fill="none" stroke="#00AFF0" stroke-width="52"/>
      <circle cx="0" cy="0" r="46" fill="#ffffff"/>
      <path d="M58 -120 C125 -120, 175 -75, 185 -10 L110 -10 C102 -45, 78 -64, 42 -64 Z" fill="#7dd3fc"/>
      <circle cx="145" cy="-95" r="24" fill="#ffffff"/>
    `,
  },
  {
    id: 'instagram',
    name: 'Instagram',
    domains: ['instagram.com', 'instagr.am'],
    primaryColor: '#E1306C',
    secondaryColor: '#F77737',
    bgColor: '#210918',
    iconSvgPath: `
      <rect x="-150" y="-150" width="300" height="300" rx="82" fill="none" stroke="#ffffff" stroke-width="32"/>
      <circle cx="0" cy="0" r="74" fill="none" stroke="#ffffff" stroke-width="32"/>
      <circle cx="94" cy="-94" r="21" fill="#ffffff"/>
    `,
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    domains: ['tiktok.com'],
    primaryColor: '#FE2C55',
    secondaryColor: '#25F4EE',
    bgColor: '#0a0b12',
    iconSvgPath: `
      <path d="M36 -160 V56 A76 76 0 1 1 -40 -20 V38 A30 30 0 1 0 -10 68 V-160 H36 C46 -108, 86 -74, 140 -70 V-22 C96 -24, 58 -42, 36 -72 Z" fill="#25F4EE" transform="translate(-10,-8)"/>
      <path d="M36 -160 V56 A76 76 0 1 1 -40 -20 V38 A30 30 0 1 0 -10 68 V-160 H36 C46 -108, 86 -74, 140 -70 V-22 C96 -24, 58 -42, 36 -72 Z" fill="#FE2C55" transform="translate(10,8)"/>
      <path d="M36 -160 V56 A76 76 0 1 1 -40 -20 V38 A30 30 0 1 0 -10 68 V-160 H36 C46 -108, 86 -74, 140 -70 V-22 C96 -24, 58 -42, 36 -72 Z" fill="#ffffff"/>
    `,
  },
  {
    id: 'x',
    name: 'X',
    domains: ['x.com', 'twitter.com', 't.co'],
    primaryColor: '#E2E8F0',
    secondaryColor: '#64748B',
    bgColor: '#090b10',
    iconSvgPath: `
      <path d="M-135 -140 L-52 -140 L15 -48 L96 -140 L138 -140 L34 -22 L145 140 L62 140 L-12 38 L-102 140 L-144 140 L-31 12 Z" fill="#ffffff"/>
    `,
  },
  {
    id: 'youtube',
    name: 'YouTube',
    domains: ['youtube.com', 'youtu.be'],
    primaryColor: '#FF0033',
    secondaryColor: '#FF5A5F',
    bgColor: '#20060b',
    iconSvgPath: `
      <rect x="-175" y="-122" width="350" height="244" rx="64" fill="#FF0033"/>
      <polygon points="-42,-58 72,0 -42,58" fill="#ffffff"/>
    `,
  },
  {
    id: 'reddit',
    name: 'Reddit',
    domains: ['reddit.com', 'redd.it'],
    primaryColor: '#FF4500',
    secondaryColor: '#FF8717',
    bgColor: '#220b05',
    iconSvgPath: `
      <circle cx="0" cy="24" r="132" fill="#FF4500"/>
      <circle cx="-54" cy="18" r="24" fill="#ffffff"/>
      <circle cx="54" cy="18" r="24" fill="#ffffff"/>
      <path d="M-56 78 Q0 116 56 78" fill="none" stroke="#ffffff" stroke-width="18" stroke-linecap="round"/>
      <path d="M0 -108 L34 -164 L96 -148" fill="none" stroke="#ffffff" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="104" cy="-146" r="22" fill="#ffffff"/>
    `,
  },
  {
    id: 'twitch',
    name: 'Twitch',
    domains: ['twitch.tv'],
    primaryColor: '#9146FF',
    secondaryColor: '#C084FC',
    bgColor: '#160928',
    iconSvgPath: `
      <path d="M-132 -152 H152 V56 L72 136 H8 L-48 188 V136 H-132 Z" fill="#9146FF"/>
      <path d="M-92 -112 H112 V38 L52 98 H-12 L-54 140 V98 H-92 Z" fill="#0d0816"/>
      <rect x="-24" y="-56" width="26" height="84" rx="8" fill="#ffffff"/>
      <rect x="42" y="-56" width="26" height="84" rx="8" fill="#ffffff"/>
    `,
  },
  {
    id: 'discord',
    name: 'Discord',
    domains: ['discord.com', 'discord.gg', 'discordapp.com'],
    primaryColor: '#5865F2',
    secondaryColor: '#818CF8',
    bgColor: '#0b0e26',
    iconSvgPath: `
      <path d="M-112 -96 C-60 -122, 60 -122, 112 -96 C152 -24, 162 46, 138 112 C94 136, 52 142, 32 142 L14 106 C-10 110, 10 110, -14 106 L-32 142 C-52 142, -94 136, -138 112 C-162 46, -152 -24, -112 -96 Z" fill="#5865F2"/>
      <circle cx="-54" cy="14" r="28" fill="#ffffff"/>
      <circle cx="54" cy="14" r="28" fill="#ffffff"/>
    `,
  },
  {
    id: 'threads',
    name: 'Threads',
    domains: ['threads.net', 'threads.com'],
    primaryColor: '#E2E8F0',
    secondaryColor: '#94A3B8',
    bgColor: '#0a0b10',
    iconSvgPath: `
      <circle cx="0" cy="0" r="144" fill="none" stroke="#ffffff" stroke-width="26" stroke-dasharray="780 120"/>
      <path d="M36 -10 C36 -56, -42 -58, -44 -6 C-46 52, 46 58, 52 -12 C56 -72, -14 -92, -62 -64" fill="none" stroke="#ffffff" stroke-width="26" stroke-linecap="round"/>
    `,
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    domains: ['linkedin.com'],
    primaryColor: '#0A66C2',
    secondaryColor: '#38BDF8',
    bgColor: '#051526',
    iconSvgPath: `
      <rect x="-150" y="-150" width="300" height="300" rx="58" fill="#0A66C2"/>
      <text x="0" y="64" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="195" font-weight="800">in</text>
    `,
  },
  {
    id: 'facebook',
    name: 'Facebook',
    domains: ['facebook.com', 'fb.com', 'fb.me'],
    primaryColor: '#1877F2',
    secondaryColor: '#60A5FA',
    bgColor: '#06142b',
    iconSvgPath: `
      <circle cx="0" cy="0" r="154" fill="#1877F2"/>
      <text x="6" y="102" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="250" font-weight="800">f</text>
    `,
  },
  {
    id: 'snapchat',
    name: 'Snapchat',
    domains: ['snapchat.com'],
    primaryColor: '#FFFC00',
    secondaryColor: '#FACC15',
    bgColor: '#1f1c04',
    iconSvgPath: `
      <path d="M0 -150 C62 -150, 96 -102, 92 -34 C92 -12, 118 -4, 126 12 C132 24, 108 42, 96 48 C108 76, 138 94, 152 106 C128 124, 92 124, 72 132 C54 140, 38 156, 0 156 C-38 156, -54 140, -72 132 C-92 124, -128 124, -152 106 C-138 94, -108 76, -96 48 C-108 42, -132 24, -126 12 C-118 -4, -92 -12, -92 -34 C-96 -102, -62 -150, 0 -150 Z" fill="#FFFC00"/>
    `,
  },
  {
    id: 'pinterest',
    name: 'Pinterest',
    domains: ['pinterest.com', 'pin.it'],
    primaryColor: '#E60023',
    secondaryColor: '#FB7185',
    bgColor: '#24050b',
    iconSvgPath: `
      <circle cx="0" cy="0" r="154" fill="#E60023"/>
      <text x="0" y="76" text-anchor="middle" fill="#ffffff" font-family="serif" font-size="225" font-weight="700" font-style="italic">P</text>
    `,
  },
  {
    id: 'patreon',
    name: 'Patreon',
    domains: ['patreon.com'],
    primaryColor: '#FF424D',
    secondaryColor: '#FB923C',
    bgColor: '#24090c',
    iconSvgPath: `
      <rect x="-132" y="-140" width="52" height="280" rx="14" fill="#ffffff"/>
      <circle cx="48" cy="-36" r="102" fill="#FF424D"/>
    `,
  },
  {
    id: 'github',
    name: 'GitHub',
    domains: ['github.com'],
    primaryColor: '#94A3B8',
    secondaryColor: '#38BDF8',
    bgColor: '#090d16',
    iconSvgPath: `
      <circle cx="0" cy="0" r="152" fill="none" stroke="#e2e8f0" stroke-width="24"/>
      <path d="M-76 -48 L-124 0 L-76 48 M76 -48 L124 0 L76 48 M-24 68 L24 -68" fill="none" stroke="#ffffff" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>
    `,
  },
  {
    id: 'telegram',
    name: 'Telegram',
    domains: ['t.me', 'telegram.me', 'telegram.org'],
    primaryColor: '#26A5E4',
    secondaryColor: '#38BDF8',
    bgColor: '#061926',
    iconSvgPath: `
      <circle cx="0" cy="0" r="154" fill="#26A5E4"/>
      <polygon points="96,-78 -108,8 -38,34 62,-44 -16,52 -18,104 28,62 72,94" fill="#ffffff"/>
    `,
  },
  {
    id: 'kick',
    name: 'Kick',
    domains: ['kick.com'],
    primaryColor: '#53FC18',
    secondaryColor: '#22C55E',
    bgColor: '#081d06',
    iconSvgPath: `
      <path d="M-112 -140 H-32 V-52 H28 V-140 H112 V-44 H56 V44 H112 V140 H28 V52 H-32 V140 H-112 Z" fill="#53FC18"/>
    `,
  },
  {
    id: 'spotify',
    name: 'Spotify',
    domains: ['spotify.com', 'open.spotify.com'],
    primaryColor: '#1DB954',
    secondaryColor: '#34D399',
    bgColor: '#051f10',
    iconSvgPath: `
      <circle cx="0" cy="0" r="154" fill="#1DB954"/>
      <path d="M-86 -42 Q0 -76 92 -34 M-74 12 Q0 -16 78 18 M-58 64 Q0 42 62 68" fill="none" stroke="#041208" stroke-width="26" stroke-linecap="round"/>
    `,
  },
  {
    id: 'bsky',
    name: 'Bluesky',
    domains: ['bsky.app'],
    primaryColor: '#1185FE',
    secondaryColor: '#60A5FA',
    bgColor: '#061429',
    iconSvgPath: `
      <path d="M0 -18 C-34 -88, -118 -136, -138 -82 C-146 -60, -132 10, -104 38 C-76 66, -34 64, -14 48 C-54 68, -96 108, -68 138 C-40 166, -10 112, 0 82 C10 112, 40 166, 68 138 C96 108, 54 68, 14 48 C34 64, 76 66, 104 38 C132 10, 146 -60, 138 -82 C118 -136, 34 -88, 0 -18 Z" fill="#1185FE"/>
    `,
  },
  {
    id: 'fansly',
    name: 'Fansly',
    domains: ['fansly.com'],
    primaryColor: '#1FA2F2',
    secondaryColor: '#38BDF8',
    bgColor: '#051726',
    iconSvgPath: `
      <path d="M0 124 C-110 52, -158 -24, -124 -86 C-96 -136, -24 -128, 0 -74 C24 -128, 96 -136, 124 -86 C158 -24, 110 52, 0 124 Z" fill="#1FA2F2"/>
      <circle cx="0" cy="-12" r="36" fill="#ffffff"/>
    `,
  },
];

export const RANDOM_THUMBNAIL_POOL = [
  './thumbs/shader-16x9.svg',
  './thumbs/motion-9x16.svg',
  './thumbs/archive-4x3.svg',
  './thumbs/spring-1x1.svg',
  './thumbs/cinema-21x9.svg',
  './thumbs/lighting-3x4.svg',
  './thumbs/audio-16x9.svg',
  './thumbs/spatial-16x9.svg',
];

const IGNORED_PATH_SEGMENTS = new Set([
  'p',
  'reel',
  'reels',
  'stories',
  'watch',
  'shorts',
  'status',
  'video',
  'videos',
  'explore',
  'share',
  'intent',
  'channel',
  'home',
  'feed',
  'discover',
  'search',
]);

export interface DetectedSocialProfile {
  spec: SocialPlatformSpec | null;
  platformName: string;
  handle: string | null;
}

function normalizeUrlForParse(rawUrl: string): URL | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    return new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }
}

function extractHandle(url: URL, platformId?: string): string | null {
  const segments = url.pathname
    .split('/')
    .map((s) => decodeURIComponent(s).trim())
    .filter(Boolean);

  if (segments.length === 0) return null;

  const first = segments[0];
  const lowerFirst = first.toLowerCase();

  // Reddit /r/sub or /u/user
  if (platformId === 'reddit' && (lowerFirst === 'r' || lowerFirst === 'u') && segments[1]) {
    return `${lowerFirst}/${segments[1]}`;
  }

  // LinkedIn /in/handle or /company/name
  if (platformId === 'linkedin' && (lowerFirst === 'in' || lowerFirst === 'company') && segments[1]) {
    return `@${segments[1]}`;
  }

  // YouTube /@handle or /c/name
  if (first.startsWith('@')) {
    return first;
  }

  if ((lowerFirst === 'u' || lowerFirst === 'c' || lowerFirst === 'user') && segments[1]) {
    return `@${segments[1].replace(/^@/, '')}`;
  }

  if (!IGNORED_PATH_SEGMENTS.has(lowerFirst)) {
    return `@${first.replace(/^@/, '')}`;
  }

  return null;
}

export function detectSocialProfile(rawUrl: string): DetectedSocialProfile {
  const parsed = normalizeUrlForParse(rawUrl);
  if (!parsed) {
    return { spec: null, platformName: 'Social Link', handle: null };
  }

  const host = parsed.hostname
    .toLowerCase()
    .replace(/^(www|m|mobile|l|old|new|web)\./, '');

  const spec =
    SOCIAL_PLATFORMS.find((p) =>
      p.domains.some((d) => host === d || host.endsWith(`.${d}`)),
    ) ?? null;

  const handle = extractHandle(parsed, spec?.id);
  const fallbackName = host.split('.')[0].toUpperCase();

  return {
    spec,
    platformName: spec?.name ?? fallbackName,
    handle,
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildSocialIconSvgBlob(
  spec: SocialPlatformSpec,
  handle: string | null,
): Blob {
  const safeName = escapeXml(spec.name.toUpperCase());
  const safeHandle = escapeXml((handle || 'PROFILE LINK').slice(0, 34));

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${spec.bgColor}"/>
      <stop offset="100%" stop-color="#05060b"/>
    </linearGradient>
    <radialGradient id="orbA" cx="0.5" cy="0.38" r="0.56">
      <stop offset="0%" stop-color="${spec.primaryColor}" stop-opacity="0.55"/>
      <stop offset="65%" stop-color="${spec.secondaryColor}" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="${spec.secondaryColor}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0.03"/>
    </linearGradient>
  </defs>
  <rect width="1000" height="1000" fill="url(#bg)"/>
  <rect width="1000" height="1000" fill="url(#orbA)"/>
  <rect x="140" y="130" width="720" height="740" rx="132" fill="url(#glass)" stroke="${spec.primaryColor}" stroke-opacity="0.36" stroke-width="3"/>
  <g transform="translate(500 420)">
    ${spec.iconSvgPath}
  </g>
  <text x="500" y="725" text-anchor="middle" fill="#f8fafc" font-family="sans-serif" font-size="40" font-weight="700" letter-spacing="4">${safeName}</text>
  <text x="500" y="785" text-anchor="middle" fill="${spec.primaryColor}" fill-opacity="0.92" font-family="monospace" font-size="30">${safeHandle}</text>
</svg>`;

  return new Blob([svg], { type: 'image/svg+xml' });
}

export function pickRandomThumbnailPath(): string {
  const index = Math.floor(Math.random() * RANDOM_THUMBNAIL_POOL.length);
  return RANDOM_THUMBNAIL_POOL[index];
}
