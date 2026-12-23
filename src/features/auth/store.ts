import { create } from 'zustand';
import {
  getGoogleClientId,
  requestGoogleAccessToken,
  revokeGoogleToken,
  setGoogleClientId,
} from '@/data/sync/googleAuth';
import { googleDriveSyncAdapter } from '@/data/sync/googleDriveSync';

export type VaultMode = 'unset' | 'local-only' | 'google-drive';

const MODE_STORAGE_KEY = 'self_chat_vault_mode';
const LAST_SYNC_KEY = 'self_chat_vault_last_sync';

interface AuthState {
  mode: VaultMode;
  googleConnected: boolean;
  googleToken: string | null;
  googleClientId: string;
  lastSyncedAt: number | null;
  isSyncing: boolean;
  error: string | null;

  loadAuth: () => void;
  chooseLocalOnly: () => void;
  signInWithGoogle: (clientIdOverride?: string) => Promise<boolean>;
  disconnectGoogle: () => Promise<void>;
  setLastSyncedAt: (ts: number) => void;
  setSyncing: (syncing: boolean) => void;
  setError: (err: string | null) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  mode: 'unset',
  googleConnected: false,
  googleToken: null,
  googleClientId: getGoogleClientId(),
  lastSyncedAt: null,
  isSyncing: false,
  error: null,

  loadAuth: () => {
    let savedMode: VaultMode | null = null;
    let savedSync: string | null = null;
    try {
      savedMode = localStorage.getItem(MODE_STORAGE_KEY) as VaultMode | null;
      savedSync = localStorage.getItem(LAST_SYNC_KEY);
    } catch {
      // Ignore storage errors in restricted contexts
    }
    const parsedSync = savedSync ? Number(savedSync) : null;
    const clientId = getGoogleClientId();
    set({
      mode: savedMode === 'local-only' || savedMode === 'google-drive' ? savedMode : 'unset',
      googleClientId: clientId,
      lastSyncedAt: parsedSync !== null && Number.isFinite(parsedSync) ? parsedSync : null,
    });
  },

  chooseLocalOnly: () => {
    try {
      localStorage.setItem(MODE_STORAGE_KEY, 'local-only');
    } catch {
      // Ignore storage errors
    }
    set({ mode: 'local-only', error: null });
  },

  signInWithGoogle: async (clientIdOverride) => {
    const clientId = (clientIdOverride ?? get().googleClientId ?? getGoogleClientId()).trim() || getGoogleClientId();

    if (clientIdOverride !== undefined) {
      setGoogleClientId(clientIdOverride);
    }

    set({ error: null });
    try {
      const { accessToken, expiresAt } = await requestGoogleAccessToken(clientId, 'select_account');
      googleDriveSyncAdapter.setSession(accessToken, expiresAt);
      try {
        localStorage.setItem(MODE_STORAGE_KEY, 'google-drive');
      } catch {
        // Ignore storage errors
      }
      set({
        mode: 'google-drive',
        googleConnected: true,
        googleToken: accessToken,
        googleClientId: clientId,
        error: null,
      });
      return true;
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Google Sign-In failed.',
      });
      return false;
    }
  },

  disconnectGoogle: async () => {
    const token = get().googleToken;
    if (token) {
      await revokeGoogleToken(token);
    }
    googleDriveSyncAdapter.setSession(null, 0);
    try {
      localStorage.setItem(MODE_STORAGE_KEY, 'local-only');
    } catch {
      // Ignore storage errors
    }
    set({
      mode: 'local-only',
      googleConnected: false,
      googleToken: null,
      error: null,
    });
  },

  setLastSyncedAt: (ts) => {
    try {
      localStorage.setItem(LAST_SYNC_KEY, String(ts));
    } catch {
      // Ignore storage errors
    }
    set({ lastSyncedAt: ts });
  },

  setSyncing: (isSyncing) => set({ isSyncing }),
  setError: (error) => set({ error }),
}));
