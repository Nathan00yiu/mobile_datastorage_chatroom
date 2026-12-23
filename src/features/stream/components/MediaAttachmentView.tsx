import { AlertCircle, Download, FileText } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getRepositories } from '@/data/repositories/container';
import type { AttachmentMeta } from '@/domain/models/attachment';
import { blobUrlRegistry } from '@/utils/blobUrlRegistry';
import { formatBytes } from '@/utils/formatters';

type LoadStatus = 'loading' | 'loaded' | 'missing' | 'error';

export function MediaAttachmentView({ attachmentId }: { attachmentId: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [meta, setMeta] = useState<AttachmentMeta | null>(null);
  const [status, setStatus] = useState<LoadStatus>('loading');

  useEffect(() => {
    let active = true;
    let acquiredRef = false;
    setStatus('loading');

    void getRepositories()
      .blobs.getBlob(attachmentId)
      .then((stored) => {
        if (!active) return;
        if (!stored) {
          setMeta(null);
          setStatus('missing');
          return;
        }
        setMeta(stored.meta);
        setStatus('loaded');
      })
      .catch(() => {
        if (active) setStatus('error');
      });

    void blobUrlRegistry
      .acquire(attachmentId)
      .then((acquired) => {
        if (!active) {
          if (acquired) blobUrlRegistry.release(attachmentId);
          return;
        }
        if (acquired) acquiredRef = true;
        setUrl(acquired);
      })
      .catch(() => {
        if (active) setStatus('error');
      });

    return () => {
      active = false;
      if (acquiredRef) {
        blobUrlRegistry.release(attachmentId);
      }
    };
  }, [attachmentId]);

  if (status === 'loading') {
    return (
      <div
        role="status"
        aria-label="Loading attachment"
        className="flex h-24 w-48 animate-pulse items-center justify-center rounded-xl border bg-black/20"
        style={{ borderColor: 'var(--vault-border)' }}
      >
        <FileText className="h-5 w-5 opacity-40" />
      </div>
    );
  }

  if (status === 'missing' || status === 'error' || !meta) {
    return (
      <div
        className="flex items-center gap-2 rounded-xl border bg-black/20 px-3 py-2.5 text-xs"
        style={{
          borderColor: 'var(--vault-border)',
          color: 'var(--vault-text-muted)',
        }}
      >
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>
          {status === 'error' ? 'Could not load attachment' : 'Attachment unavailable on this device'}
        </span>
      </div>
    );
  }

  const isImage = meta.mimeType.startsWith('image/');

  if (isImage && url) {
    const aspectRatio =
      meta.width && meta.height ? `${meta.width} / ${meta.height}` : undefined;
    return (
      <a
        href={url}
        download={meta.filename}
        className="block overflow-hidden rounded-xl bg-black/20"
        style={{ aspectRatio, maxWidth: '320px' }}
      >
        <img
          src={url}
          alt={meta.filename}
          loading="lazy"
          className="h-auto max-h-72 w-full object-contain"
        />
      </a>
    );
  }

  return (
    <a
      href={url ?? '#'}
      download={meta.filename}
      className="vault-interactive flex min-h-11 items-center gap-2.5 rounded-xl bg-black/20 px-3 py-2 text-xs hover:bg-black/30"
    >
      <FileText className="h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{meta.filename}</p>
        <p className="text-[10px] opacity-75">{formatBytes(meta.size)}</p>
      </div>
      <Download className="h-4 w-4 shrink-0 opacity-75" />
    </a>
  );
}
