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
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [clientIdInput, setClientIdInput] = useState(googleClientId);
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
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
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleRequestPersist = async () => {
    if (!navigator.storage?.persist) return;
    const granted = await navigator.storage.persist();
    setQuota((q) => (q ? { ...q, persisted: granted } : q));
    setStatusMsg(granted ? 'Persistent storage granted.' : 'Browser declined persistent storage.');
  };

  const handleExportJson = async () => {
    const blob = await exportVaultJson();
    triggerDownload(blob, `self-chat-vault-${new Date().toISOString().slice(0, 10)}.json`);
    setStatusMsg('Exported JSON backup.');
  };

  const handleExportZip = async () => {
    const blob = await exportVaultMarkdownZip();
    triggerDownload(blob, `self-chat-vault-${new Date().toISOString().slice(0, 10)}.zip`);
    setStatusMsg('Exported Markdown + attachments ZIP.');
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
      setStatusMsg(`Imported ${res.roomsImported} rooms and ${res.entriesImported} entries.`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Invalid backup file.');
    }
  };

  const handlePurgeOrphans = async () => {
    const activeEntries = await db.entries.filter((e) => e.deletedAt === null).toArray();
    const referencedIds = new Set(activeEntries.flatMap((e) => e.attachmentIds));
    const purged = await getRepositories().blobs.purgeOrphaned(referencedIds);
    setStatusMsg(`Purged ${purged} orphaned attachment(s).`);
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
      setStatusMsg('Synced snapshot to Google Drive appDataFolder.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Sync failed.');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div
      className={`vault-modal-backdrop vault-chrome fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 ${
        isDismissing ? 'vault-modal-backdrop-exit' : ''
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="vault-settings-title"
      onClick={dismiss}
    >
      <div
        className={`vault-modal-panel vault-scroll-pane max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border p-5 shadow-2xl ${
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

        {statusMsg && (
          <p
            className="mb-4 rounded-xl px-3 py-2 text-xs"
            style={{
              backgroundColor: 'var(--vault-surface-elevated)',
              color: 'var(--vault-accent)',
            }}
          >
            {statusMsg}
          </p>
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
              <div className="space-y-2">
                <input
                  type="text"
                  value={clientIdInput}
                  onChange={(e) => setClientIdInput(e.target.value)}
                  placeholder="Google OAuth Client ID (xxxx.apps.googleusercontent.com)"
                  className="vault-selectable-text w-full rounded-lg bg-black/25 px-3 py-2 text-xs outline-none"
                />
                <button
                  type="button"
                  onClick={() => void signInWithGoogle(clientIdInput)}
                  className="vault-interactive min-h-11 w-full rounded-lg px-3 py-2 text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--vault-accent)' }}
                >
                  Connect Google Drive (appDataFolder)
                </button>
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
