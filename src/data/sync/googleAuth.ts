/**
 * Google Identity Services (GIS) OAuth helper using the least-privilege
 * `https://www.googleapis.com/auth/drive.appdata` scope.
 */

export const DRIVE_APPDATA_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
export const DEFAULT_GOOGLE_CLIENT_ID =
  '253711607040-gncrvffpcdl0qqlc2gj3e557oaof1g55.apps.googleusercontent.com';
const CLIENT_ID_STORAGE_KEY = 'self_chat_vault_google_client_id';
const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

interface GisTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
}

interface GisTokenClient {
  requestAccessToken: (opts?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: GisTokenResponse) => void;
          }) => GisTokenClient;
          revoke: (token: string, done: () => void) => void;
        };
      };
    };
  }
}

let gisLoadPromise: Promise<void> | null = null;

export function getGoogleClientId(): string {
  const envId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
  if (envId && envId.trim()) return envId.trim();
  try {
    const saved = localStorage.getItem(CLIENT_ID_STORAGE_KEY)?.trim();
    if (saved) return saved;
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return DEFAULT_GOOGLE_CLIENT_ID;
}

export function setGoogleClientId(clientId: string): void {
  const trimmed = clientId.trim();
  try {
    if (trimmed && trimmed !== DEFAULT_GOOGLE_CLIENT_ID) {
      localStorage.setItem(CLIENT_ID_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(CLIENT_ID_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
}

export function loadGisScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (gisLoadPromise) return gisLoadPromise;

  gisLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GIS_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisLoadPromise = null;
      reject(new Error('Failed to load Google Identity Services script'));
    };
    document.head.appendChild(script);
  });
  return gisLoadPromise;
}

export async function requestGoogleAccessToken(
  clientId: string,
  prompt: '' | 'consent' | 'select_account' = 'select_account',
): Promise<{ accessToken: string; expiresAt: number }> {
  await loadGisScript();
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google OAuth2 client unavailable.');
  }

  return new Promise((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_APPDATA_SCOPE,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error ?? 'Google sign-in was cancelled or failed.'));
          return;
        }
        const expiresInMs = (resp.expires_in ?? 3600) * 1000;
        resolve({
          accessToken: resp.access_token,
          expiresAt: Date.now() + expiresInMs - 30_000,
        });
      },
    });
    client.requestAccessToken({ prompt });
  });
}

export function revokeGoogleToken(token: string): Promise<void> {
  return new Promise((resolve) => {
    if (window.google?.accounts?.oauth2?.revoke) {
      window.google.accounts.oauth2.revoke(token, () => resolve());
    } else {
      resolve();
    }
  });
}
