import { Lock, LogIn, Sparkles } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useAuthStore } from '@/features/auth/store';

const AVATAR_OPTIONS = ['🔐', '🦊', '🚀', '🌿', '🎧', '🐼', '⚡', '💎'];

export function LoginScreen() {
  const user = useAuthStore((s) => s.user);
  const isLocked = useAuthStore((s) => s.isLocked);
  const error = useAuthStore((s) => s.error);
  const login = useAuthStore((s) => s.login);
  const unlock = useAuthStore((s) => s.unlock);
  const logout = useAuthStore((s) => s.logout);
  const clearError = useAuthStore((s) => s.clearError);

  const [username, setUsername] = useState(user?.username ?? '');
  const [passcode, setPasscode] = useState('');
  const [avatar, setAvatar] = useState(user?.avatar ?? '🔐');

  const isUnlockMode = Boolean(user && isLocked);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isUnlockMode) {
      unlock(passcode);
    } else {
      login(username, passcode, avatar);
    }
  };

  return (
    <div
      className="vault-wallpaper flex min-h-dvh w-screen items-center justify-center p-4"
      style={{ color: 'var(--vault-text-primary)' }}
    >
      <div
        className="w-full max-w-sm rounded-2xl border p-6 shadow-2xl"
        style={{
          backgroundColor: 'var(--vault-sidebar-bg)',
          borderColor: 'var(--vault-border)',
        }}
      >
        <div className="mb-5 flex flex-col items-center text-center">
          <div
            className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl text-3xl shadow-inner"
            style={{ backgroundColor: 'var(--vault-surface-elevated)' }}
          >
            {isUnlockMode ? user?.avatar : avatar}
          </div>
          <h1 className="text-lg font-semibold">
            {isUnlockMode ? `Unlock ${user?.username}'s Vault` : 'Self-Chat Vault Login'}
          </h1>
          <p className="mt-1 text-xs" style={{ color: 'var(--vault-text-muted)' }}>
            {isUnlockMode
              ? 'Enter your local vault passcode to continue.'
              : 'Sign in locally. Your notes, rooms, and files stay in browser IndexedDB.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isUnlockMode && (
            <>
              <div>
                <label
                  className="mb-1.5 block text-xs font-medium"
                  style={{ color: 'var(--vault-text-muted)' }}
                >
                  Choose Avatar
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {AVATAR_OPTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => setAvatar(emoji)}
                      className="vault-interactive flex h-9 w-9 items-center justify-center rounded-lg text-lg transition-transform"
                      style={{
                        backgroundColor:
                          avatar === emoji ? 'var(--vault-accent)' : 'var(--vault-surface-elevated)',
                      }}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="vault-username"
                  className="mb-1 block text-xs font-medium"
                  style={{ color: 'var(--vault-text-muted)' }}
                >
                  Username
                </label>
                <input
                  id="vault-username"
                  type="text"
                  autoFocus
                  value={username}
                  onChange={(e) => {
                    clearError();
                    setUsername(e.target.value);
                  }}
                  placeholder="e.g. Alex"
                  className="w-full rounded-xl px-3.5 py-2.5 text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--vault-surface-elevated)',
                    color: 'var(--vault-text-primary)',
                  }}
                />
              </div>
            </>
          )}

          <div>
            <label
              htmlFor="vault-passcode"
              className="mb-1 block text-xs font-medium"
              style={{ color: 'var(--vault-text-muted)' }}
            >
              {isUnlockMode ? 'Passcode' : 'Optional Passcode (leave blank for none)'}
            </label>
            <input
              id="vault-passcode"
              type="password"
              value={passcode}
              onChange={(e) => {
                clearError();
                setPasscode(e.target.value);
              }}
              placeholder={isUnlockMode ? 'Enter passcode...' : 'Optional PIN / passcode'}
              className="w-full rounded-xl px-3.5 py-2.5 text-sm outline-none"
              style={{
                backgroundColor: 'var(--vault-surface-elevated)',
                color: 'var(--vault-text-primary)',
              }}
            />
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}

          <button
            type="submit"
            className="vault-interactive flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--vault-accent)' }}
          >
            {isUnlockMode ? <Lock className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
            {isUnlockMode ? 'Unlock Vault' : 'Sign In'}
          </button>

          {!isUnlockMode ? (
            <button
              type="button"
              onClick={() => login('Demo User', undefined, '🚀')}
              className="vault-interactive flex w-full items-center justify-center gap-2 rounded-xl border py-2 text-xs font-medium transition-opacity hover:opacity-80"
              style={{
                borderColor: 'var(--vault-border)',
                color: 'var(--vault-text-muted)',
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Quick Demo Login
            </button>
          ) : (
            <button
              type="button"
              onClick={logout}
              className="vault-interactive w-full py-1.5 text-xs underline"
              style={{ color: 'var(--vault-text-muted)' }}
            >
              Switch account / Sign out
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
