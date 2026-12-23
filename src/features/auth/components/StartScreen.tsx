import { Cloud, HardDrive, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useAuthStore } from '@/features/auth/store';

export function StartScreen() {
  const error = useAuthStore((s) => s.error);
  const chooseLocalOnly = useAuthStore((s) => s.chooseLocalOnly);
  const signInWithGoogle = useAuthStore((s) => s.signInWithGoogle);

  const [isConnecting, setIsConnecting] = useState(false);

  const handleGoogleSignIn = async () => {
    if (isConnecting) return;
    setIsConnecting(true);
    await signInWithGoogle();
    setIsConnecting(false);
  };

  return (
    <div
      className="vault-wallpaper vault-chrome flex min-h-dvh w-screen items-center justify-center p-4"
      style={{ color: 'var(--vault-text-primary)' }}
    >
      <div
        className="w-full max-w-md rounded-2xl border p-6 shadow-2xl"
        style={{
          backgroundColor: 'var(--vault-sidebar-bg)',
          borderColor: 'var(--vault-border)',
        }}
      >
        <div className="mb-6 flex flex-col items-center text-center">
          <div
            className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl text-3xl shadow-inner"
            style={{ backgroundColor: 'var(--vault-surface-elevated)' }}
          >
            🔐
          </div>
          <h1 className="text-xl font-semibold tracking-tight">Self-Chat Vault</h1>
          <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--vault-text-muted)' }}>
            Your private, WhatsApp-style personal data vault. Everything stays local-first in
            IndexedDB for instant 60fps speed.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border px-3.5 py-2.5 text-xs"
            style={{
              backgroundColor: 'var(--vault-danger-soft)',
              borderColor: 'var(--vault-danger)',
              color: 'var(--vault-text-primary)',
            }}
          >
            {error}
          </div>
        )}

        <div className="space-y-3">
          <button
            type="button"
            disabled={isConnecting}
            onClick={() => void handleGoogleSignIn()}
            className="vault-interactive flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl px-4 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ backgroundColor: 'var(--vault-accent)' }}
          >
            <Cloud className="h-4 w-4" />
            <span>{isConnecting ? 'Connecting to Google...' : 'Sign in with Google'}</span>
          </button>

          <button
            type="button"
            onClick={chooseLocalOnly}
            className="vault-interactive flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium transition-colors hover:bg-white/5"
            style={{
              borderColor: 'var(--vault-border)',
              backgroundColor: 'var(--vault-surface-elevated)',
              color: 'var(--vault-text-primary)',
            }}
          >
            <HardDrive className="h-4 w-4" style={{ color: 'var(--vault-text-muted)' }} />
            <span>Continue Local-Only</span>
          </button>
        </div>

        <div
          className="mt-5 flex items-start gap-2 rounded-xl px-3 py-2.5 text-[11px]"
          style={{
            backgroundColor: 'var(--vault-surface-elevated)',
            color: 'var(--vault-text-muted)',
          }}
        >
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--vault-accent)' }} />
          <span>
            Local-Only requires zero accounts or network. You can connect Google Drive anytime in
            Settings using the private appDataFolder scope.
          </span>
        </div>
      </div>
    </div>
  );
}
