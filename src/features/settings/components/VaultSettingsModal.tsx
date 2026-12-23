import { Cloud, Download, HardDrive, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { exportVaultJson, exportVaultMarkdownZip, importVaultJson } from '@/data/export/vaultBackup';
import { getRepositories } from '@/data/repositories/container';
import { googleDriveSyncAdapter } from '@/data/sync/googleDriveSync';
import { db } from '@/data/idb/db';
import { useAuthStore } from '@/features/auth/store';
import { useRoomsStore } from '@/features/rooms/store';
import { useSearchStore } from '@/features/search/store';
import { useAnimatedDismiss } from '@/utils/useAnimatedDismiss';
import { formatBytes } from '@/utils/formatters';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function VaultSettingsModal({ onClose }: { onClose: () => void }) {
  const { isDismissing, dismiss } = useAnimatedDismiss(onClose);
  const mode = useAuthStore((s) => s.mode);
  const googleConnected = useAuthStore((s) => s.googleConnected);
  const googleClientId = useAuthStore((s) => s.googleClientId);
  const authError = useAuthStore((s) => s.error);
  const lastSyncedAt = useAuthStore((s) => s.lastSyncedAt);
  const isSyncing = useAuthStore((s) => s.isSyncing);
  const signInWithGoogle = useAuthStore((s) => s.signInWithGoogle);
  const disconnectGoogle = useAuthStore((s) => s.disconnectGoogle);
  const setLastSyncedAt = useAuthStore((s) => s.setLastSyncedAt);
  const setSyncing = useAuthStore((s) => s.setSyncing);

  const loadRooms = useRoomsStore((s) => s.loadRooms);
  const hydrateSearch = useSearchStore((s) => s.hydrateIndex);

  const [quota, setQuota] = useState<{ usage: number; quota: number; persisted: boolean } | null>(
    null,
  );
  const [statusNotice, setStatusNotice] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);
  const [showCustomClientId, setShowCustomClientId] = useState(false);
  const [clientIdInput, setClientIdInput] = useState(googleClientId);
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        dismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dismiss]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        if (navigator.storage?.estimate) {
          const est = await navigator.storage.estimate();
          const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : false;
          if (active) {
            setQuota({
              usage: est.usage ?? 0,
              quota: est.quota ?? 0,
              persisted,
            });
          }
        }
      } catch {
        // Ignore storage estimate unavailability
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleRequestPersist = async () => {
    if (!navigator.storage?.persist) return;
    try {
      const granted = await navigator.storage.persist();
      setQuota((q) => (q ? { ...q, persisted: granted } : q));
      setStatusNotice({
        tone: granted ? 'success' : 'error',
        text: granted ? 'Persistent storage granted.' : 'Browser declined persistent storage.',
      });
    } catch {
      setStatusNotice({ tone: 'error', text: 'Could not request persistent storage.' });
    }
  };

  const handleExportJson = async () => {
    try {
      const blob = await exportVaultJson();
      triggerDownload(blob, `self-chat-vault-${new Date().toISOString().slice(0, 10)}.json`);
      setStatusNotice({ tone: 'success', text: 'Exported JSON backup.' });
    } catch (err) {
      setStatusNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Failed to export JSON backup.',
      });
    }
  };

  const handleExportZip = async () => {
    try {
      const blob = await exportVaultMarkdownZip();
      triggerDownload(blob, `self-chat-vault-${new Date().toISOString().slice(0, 10)}.zip`);
      setStatusNotice({ tone: 'success', text: 'Exported Markdown + attachments ZIP.' });
    } catch (err) {
      setStatusNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Failed to export Markdown ZIP.',
      });
    }
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = await importVaultJson(text, 'merge');
      await loadRooms();
      await hydrateSearch();
      setStatusNotice({
        tone: 'success',
        text: `Imported ${res.roomsImported} rooms and ${res.entriesImported} entries.`,
      });
    } catch (err) {
      setStatusNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Invalid backup file.',
      });
    }
  };

  const handlePurgeOrphans = async () => {
    try {
      const activeEntries = await db.entries.filter((e) => e.deletedAt === null).toArray();
      const referencedIds = new Set(activeEntries.flatMap((e) => e.attachmentIds));
      const purged = await getRepositories().blobs.purgeOrphaned(referencedIds);
      setStatusNotice({ tone: 'success', text: `Purged ${purged} orphaned attachment(s).` });
    } catch (err) {
      setStatusNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Failed to purge orphaned files.',
      });
    }
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    try {
      const [rooms, entries] = await Promise.all([db.rooms.toArray(), db.entries.toArray()]);
      const res = await googleDriveSyncAdapter.pushChanges({
        rooms,
        entries,
        syncedAt: Date.now(),
      });
      setLastSyncedAt(res.syncedAt);
      setStatusNotice({ tone: 'success', text: 'Synced snapshot to Google Drive appDataFolder.' });
    } catch (err) {
      setStatusNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Sync failed.',
      });
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div
      className={`vault-modal-backdrop vault-chrome fixed inset-0 z-50 flex items-center justify-center p-4 ${
        isDismissing ? 'vault-modal-backdrop-exit' : ''
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="vault-settings-title"
      onClick={dismiss}
    >
      <div
        className={`vault-modal-panel vault-scroll-pane max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border p-5 ${
          isDismissing ? 'vault-modal-panel-exit' : ''
        }`}
        style={{
          backgroundColor: 'var(--vault-sidebar-bg)',
          borderColor: 'var(--vault-border)',
          color: 'var(--vault-text-primary)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="vault-settings-title" className="text-base font-semibold">
            Vault Settings &amp; Backups
          </h2>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Close settings"
            className="vault-interactive flex h-11 w-11 items-center justify-center rounded-lg hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {statusNotice && (
          <div
            role={statusNotice.tone === 'error' ? 'alert' : 'status'}
            className="mb-4 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
            style={{
              backgroundColor:
                statusNotice.tone === 'error'
                  ? 'var(--vault-danger-soft)'
                  : 'var(--vault-success-soft)',
              borderColor:
                statusNotice.tone === 'error' ? 'var(--vault-danger)' : 'var(--vault-success)',
              color: 'var(--vault-text-primary)',
            }}
          >
            <span>{statusNotice.text}</span>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              aria-label="Dismiss status notice"
              className="vault-interactive flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="space-y-5">
          {/* Google Drive Sync Section */}
          <section
            className="space-y-2.5 rounded-xl border p-3.5"
            style={{
              borderColor: 'var(--vault-border)',
              backgroundColor: 'var(--vault-surface-elevated)',
            }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Cloud className="h-4 w-4" style={{ color: 'var(--vault-accent)' }} />
                <span>Google Drive Sync ({mode === 'google-drive' ? 'Enabled' : 'Local-Only'})</span>
              </div>
              {lastSyncedAt && (
                <span className="text-[11px]" style={{ color: 'var(--vault-text-muted)' }}>
                  Last: {new Date(lastSyncedAt).toLocaleTimeString()}
                </span>
              )}
            </div>

            {!googleConnected ? (
              <div className="space-y-2.5">
                {authError && (
                  <p
                    role="alert"
                    className="rounded-xl border px-3 py-2 text-xs"
                    style={{
                      backgroundColor: 'var(--vault-danger-soft)',
                      borderColor: 'var(--vault-danger)',
                      color: 'var(--vault-text-primary)',
                    }}
                  >
                    {authError}
                  </p>
                )}
                <button
                  type="button"
                  disabled={isConnectingGoogle}
                  onClick={async () => {
                    if (isConnectingGoogle) return;
                    setIsConnectingGoogle(true);
                    const ok = await signInWithGoogle(
                      showCustomClientId ? clientIdInput : undefined,
                    );
                    setIsConnectingGoogle(false);
                    if (ok) {
                      setStatusNotice({
                        tone: 'success',
                        text: 'Signed in with Google Drive.',
                      });
                    }
                  }}
                  className="vault-interactive min-h-11 w-full rounded-xl px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                  style={{ backgroundColor: 'var(--vault-accent)' }}
                >
                  {isConnectingGoogle
                    ? 'Connecting to Google...'
                    : 'Sign in with Google (Drive Sync)'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCustomClientId((v) => !v)}
                  className="vault-interactive text-[11px] hover:underline"
                  style={{ color: 'var(--vault-text-muted)' }}
                >
                  {showCustomClientId ? 'Hide custom OAuth Client ID' : 'Use custom OAuth Client ID (advanced)'}
                </button>
                {showCustomClientId && (
                  <input
                    type="text"
                    value={clientIdInput}
                    onChange={(e) => setClientIdInput(e.target.value)}
                    placeholder="OAuth Client ID (xxxx.apps.googleusercontent.com)"
                    aria-label="Google OAuth Client ID"
                    className="vault-selectable-text min-h-11 w-full rounded-xl bg-black/25 px-3 py-2 text-xs outline-none"
                  />
                )}
              </div>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={handleSyncNow}
                  className="vault-interactive min-h-11 flex-1 rounded-lg px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                  style={{ backgroundColor: 'var(--vault-accent)' }}
                >
                  {isSyncing ? 'Syncing...' : 'Sync Now'}
                </button>
                <button
                  type="button"
                  onClick={() => void disconnectGoogle()}
                  className="vault-interactive min-h-11 rounded-lg border px-3 py-2 text-xs"
                  style={{ borderColor: 'var(--vault-border)' }}
                >
                  Disconnect
                </button>
              </div>
            )}
          </section>

          {/* Storage Quota Section */}
          {quota && (
            <section
              className="space-y-2 rounded-xl border p-3.5"
              style={{
                borderColor: 'var(--vault-border)',
                backgroundColor: 'var(--vault-surface-elevated)',
              }}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 font-medium">
                  <HardDrive className="h-4 w-4" style={{ color: 'var(--vault-accent)' }} />
                  IndexedDB Storage
                </span>
                <span style={{ color: 'var(--vault-text-muted)' }}>
                  {formatBytes(quota.usage)} / {formatBytes(quota.quota)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span style={{ color: 'var(--vault-text-muted)' }}>
                  Persistence: {quota.persisted ? 'Protected' : 'Best-effort'}
                </span>
                {!quota.persisted && (
                  <button
                    type="button"
                    onClick={handleRequestPersist}
                    className="vault-interactive font-medium hover:underline"
                    style={{ color: 'var(--vault-accent)' }}
                  >
                    Request Persistent Storage
                  </button>
                )}
              </div>
            </section>
          )}

          {/* Export / Import Section */}
          <section className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="vault-interactive flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium hover:bg-white/5"
              style={{ borderColor: 'var(--vault-border)' }}
            >
              <Download className="h-4 w-4" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={handleExportZip}
              className="vault-interactive flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium hover:bg-white/5"
              style={{ borderColor: 'var(--vault-border)' }}
            >
              <Download className="h-4 w-4" />
              <span>Export Markdown ZIP</span>
            </button>
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="vault-interactive flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium hover:bg-white/5"
              style={{ borderColor: 'var(--vault-border)' }}
            >
              <Upload className="h-4 w-4" />
              <span>Import JSON</span>
            </button>
            <button
              type="button"
              onClick={handlePurgeOrphans}
              className="vault-interactive flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium hover:bg-white/5"
              style={{ borderColor: 'var(--vault-border)' }}
            >
              <Trash2 className="h-4 w-4" />
              <span>Purge Orphaned Files</span>
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleImportFile}
            />
          </section>
        </div>
      </div>
    </div>
  );
}
