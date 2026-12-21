import { Download, FileText } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getRepositories } from '@/data/repositories/container';
import type { AttachmentMeta } from '@/domain/models/attachment';
import { blobUrlRegistry } from '@/utils/blobUrlRegistry';
import { formatBytes } from '@/utils/formatters';

export function MediaAttachmentView({ attachmentId }: { attachmentId: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [meta, setMeta] = useState<AttachmentMeta | null>(null);

  useEffect(() => {
    let active = true;
    void getRepositories()
      .blobs.getBlob(attachmentId)
      .then((stored) => {
        if (active && stored) setMeta(stored.meta);
      });

    void blobUrlRegistry.acquire(attachmentId).then((acquired) => {
      if (active) setUrl(acquired);
    });

    return () => {
      active = false;
      blobUrlRegistry.release(attachmentId);
    };
  }, [attachmentId]);

  if (!meta) {
    return (
      <div className="h-24 w-48 animate-pulse rounded-lg bg-black/20" />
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
        className="block overflow-hidden rounded-lg bg-black/20"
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
      className="vault-interactive flex items-center gap-2.5 rounded-lg bg-black/20 px-3 py-2 text-xs hover:bg-black/30"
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
