import { create } from 'zustand';

export interface VaultUser {
  username: string;
  avatar: string;
  passcode?: string;
  loggedInAt: number;
}

const AUTH_STORAGE_KEY = 'self_chat_vault_user';
const SESSION_UNLOCKED_KEY = 'self_chat_vault_unlocked';

function readStoredUser(): VaultUser | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<VaultUser>;
    if (!parsed.username) return null;
    return {
      username: parsed.username,
      avatar: parsed.avatar || '🔐',
      passcode: parsed.passcode,
      loggedInAt: parsed.loggedInAt ?? Date.now(),
    };
  } catch {
    return null;
  }
}

interface AuthState {
  user: VaultUser | null;
  isLocked: boolean;
  error: string | null;

  loadAuth: () => void;
  login: (username: string, passcode?: string, avatar?: string) => void;
  unlock: (passcode: string) => boolean;
  lock: () => void;
  logout: () => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isLocked: false,
  error: null,

  loadAuth: () => {
    const stored = readStoredUser();
    if (!stored) {
      set({ user: null, isLocked: false });
      return;
    }
    const unlockedInSession = sessionStorage.getItem(SESSION_UNLOCKED_KEY) === 'true';
    const needsUnlock = Boolean(stored.passcode) && !unlockedInSession;
    set({ user: stored, isLocked: needsUnlock });
  },

  login: (username, passcode, avatar = '🔐') => {
    const trimmed = username.trim();
    if (!trimmed) {
      set({ error: 'Please enter a username.' });
      return;
    }
    const existing = readStoredUser();
    if (existing && existing.username === trimmed && existing.passcode) {
      if (existing.passcode !== (passcode ?? '')) {
        set({ error: 'Incorrect passcode for this local vault profile.' });
        return;
      }
    }

    const nextUser: VaultUser = {
      username: trimmed,
      avatar: avatar || '🔐',
      passcode: passcode?.trim() ? passcode.trim() : undefined,
      loggedInAt: Date.now(),
    };

    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextUser));
    sessionStorage.setItem(SESSION_UNLOCKED_KEY, 'true');
    set({ user: nextUser, isLocked: false, error: null });
  },

  unlock: (passcode) => {
    const user = get().user;
    if (!user) return true;
    if (user.passcode && user.passcode !== passcode.trim()) {
      set({ error: 'Incorrect passcode. Try again.' });
      return false;
    }
    sessionStorage.setItem(SESSION_UNLOCKED_KEY, 'true');
    set({ isLocked: false, error: null });
    return true;
  },

  lock: () => {
    sessionStorage.removeItem(SESSION_UNLOCKED_KEY);
    set({ isLocked: true, error: null });
  },

  logout: () => {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    sessionStorage.removeItem(SESSION_UNLOCKED_KEY);
    set({ user: null, isLocked: false, error: null });
  },

  clearError: () => set({ error: null }),
}));
