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
  googleClientId: '',
  lastSyncedAt: null,
  isSyncing: false,
  error: null,

  loadAuth: () => {
    const savedMode = localStorage.getItem(MODE_STORAGE_KEY) as VaultMode | null;
    const savedSync = localStorage.getItem(LAST_SYNC_KEY);
    const clientId = getGoogleClientId();
    set({
      mode: savedMode === 'local-only' || savedMode === 'google-drive' ? savedMode : 'unset',
      googleClientId: clientId,
      lastSyncedAt: savedSync ? Number(savedSync) : null,
    });
  },

  chooseLocalOnly: () => {
    localStorage.setItem(MODE_STORAGE_KEY, 'local-only');
    set({ mode: 'local-only', error: null });
  },

  signInWithGoogle: async (clientIdOverride) => {
    const clientId = (clientIdOverride ?? get().googleClientId).trim();
    if (!clientId) {
      set({
        error:
          'A Google OAuth Client ID is required. Set VITE_GOOGLE_CLIENT_ID or enter one below.',
      });
      return false;
    }

    if (clientIdOverride) {
      setGoogleClientId(clientId);
    }

    set({ error: null });
    try {
      const { accessToken, expiresAt } = await requestGoogleAccessToken(clientId, 'consent');
      googleDriveSyncAdapter.setSession(accessToken, expiresAt);
      localStorage.setItem(MODE_STORAGE_KEY, 'google-drive');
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
    localStorage.setItem(MODE_STORAGE_KEY, 'local-only');
    set({
      mode: 'local-only',
      googleConnected: false,
      googleToken: null,
      error: null,
    });
  },

  setLastSyncedAt: (ts) => {
    localStorage.setItem(LAST_SYNC_KEY, String(ts));
    set({ lastSyncedAt: ts });
  },

  setSyncing: (isSyncing) => set({ isSyncing }),
  setError: (error) => set({ error }),
}));
