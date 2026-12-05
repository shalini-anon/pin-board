import type { GoogleUserProfile } from '../types';

export const DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/userinfo.email',
].join(' ');

const CLIENT_ID_STORAGE_KEY = 'reelboard.googleClientId';
const SESSION_TOKEN_KEY = 'reelboard.gis.token';
const SESSION_EXPIRY_KEY = 'reelboard.gis.expiresAt';
const SESSION_USER_KEY = 'reelboard.gis.user';

interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface TokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: TokenResponse) => void;
            error_callback?: (err: { type: string; message?: string }) => void;
          }) => TokenClient;
          revoke: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

export function getConfiguredClientId(): string {
  const envId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim();
  if (envId) return envId;
  try {
    return localStorage.getItem(CLIENT_ID_STORAGE_KEY)?.trim() || '';
  } catch {
    return '';
  }
}

export function hasEnvClientId(): boolean {
  return Boolean((import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim());
}

export function setCustomClientId(clientId: string): void {
  try {
    const trimmed = clientId.trim();
    if (trimmed) {
      localStorage.setItem(CLIENT_ID_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(CLIENT_ID_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export function getStoredSession(): {
  accessToken: string;
  expiresAt: number;
  user: GoogleUserProfile | null;
} | null {
  try {
    const accessToken = sessionStorage.getItem(SESSION_TOKEN_KEY);
    const expiresAt = Number(sessionStorage.getItem(SESSION_EXPIRY_KEY) || '0');
    const userRaw = sessionStorage.getItem(SESSION_USER_KEY);
    if (!accessToken || Date.now() >= expiresAt - 30_000) {
      return null;
    }
    const user = userRaw ? (JSON.parse(userRaw) as GoogleUserProfile) : null;
    return { accessToken, expiresAt, user };
  } catch {
    return null;
  }
}

export function saveStoredSession(
  accessToken: string,
  expiresAt: number,
  user: GoogleUserProfile | null,
): void {
  try {
    sessionStorage.setItem(SESSION_TOKEN_KEY, accessToken);
    sessionStorage.setItem(SESSION_EXPIRY_KEY, String(expiresAt));
    if (user) {
      sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(user));
    }
  } catch {
    // ignore
  }
}

export function clearStoredSession(): void {
  try {
    sessionStorage.removeItem(SESSION_TOKEN_KEY);
    sessionStorage.removeItem(SESSION_EXPIRY_KEY);
    sessionStorage.removeItem(SESSION_USER_KEY);
  } catch {
    // ignore
  }
}

export async function waitForGoogleGsi(timeoutMs = 8000): Promise<void> {
  if (window.google?.accounts?.oauth2) return;
  const started = Date.now();
  await new Promise<void>((resolve, reject) => {
    const check = () => {
      if (window.google?.accounts?.oauth2) {
        resolve();
        return;
      }
      if (Date.now() - started > timeoutMs) {
        reject(
          new Error(
            'Google Sign-In script failed to load. Check your internet connection or ad-blocker.',
          ),
        );
        return;
      }
      window.setTimeout(check, 100);
    };
    check();
  });
}

export async function requestGoogleAccessToken(
  clientId: string,
  prompt: '' | 'consent' | 'select_account' = 'select_account',
): Promise<{ accessToken: string; expiresAt: number }> {
  if (!clientId.trim()) {
    throw new Error('Google OAuth Client ID is not configured.');
  }
  await waitForGoogleGsi();

  return new Promise((resolve, reject) => {
    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) {
      reject(new Error('Google Identity Services unavailable.'));
      return;
    }

    const client = oauth2.initTokenClient({
      client_id: clientId.trim(),
      scope: DRIVE_SCOPES,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error_description || resp.error || 'Google sign-in canceled.'));
          return;
        }
        const expiresInSec = resp.expires_in ?? 3600;
        const expiresAt = Date.now() + expiresInSec * 1000;
        resolve({ accessToken: resp.access_token, expiresAt });
      },
      error_callback: (err) => {
        reject(new Error(err.message || err.type || 'Google sign-in popup closed.'));
      },
    });

    client.requestAccessToken({ prompt });
  });
}

export async function fetchGoogleUserProfile(
  accessToken: string,
): Promise<GoogleUserProfile> {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error('Failed to load Google user profile');
  }
  const data = (await res.json()) as {
    name?: string;
    email?: string;
    picture?: string;
  };
  return {
    name: data.name || data.email || 'Google User',
    email: data.email || '',
    picture: data.picture,
  };
}

export function revokeGoogleToken(accessToken: string): void {
  try {
    window.google?.accounts?.oauth2?.revoke(accessToken);
  } catch {
    // ignore
  }
  clearStoredSession();
}
