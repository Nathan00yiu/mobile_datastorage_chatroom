/// <reference lib="webworker" />

export interface MediaProcessRequest {
  requestId: string;
  fileBuffer: ArrayBuffer;
  mimeType: string;
}

export interface MediaProcessResult {
  requestId: string;
  sha256: string;
  width?: number;
  height?: number;
  thumbnailBuffer?: ArrayBuffer;
  thumbnailMimeType?: string;
}

async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const bytes = new Uint8Array(hashBuffer);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

self.onmessage = async (event: MessageEvent<MediaProcessRequest>) => {
  const { requestId, fileBuffer, mimeType } = event.data;
  try {
    const sha256 = await computeSha256Hex(fileBuffer);
    let width: number | undefined;
    let height: number | undefined;
    let thumbnailBuffer: ArrayBuffer | undefined;
    let thumbnailMimeType: string | undefined;

    if (mimeType.startsWith('image/') && typeof OffscreenCanvas !== 'undefined') {
      const blob = new Blob([fileBuffer], { type: mimeType });
      const bitmap = await createImageBitmap(blob);
      width = bitmap.width;
      height = bitmap.height;

      const maxEdge = 480;
      const scale = Math.min(1, maxEdge / Math.max(width, height));
      const tw = Math.max(1, Math.round(width * scale));
      const th = Math.max(1, Math.round(height * scale));

      const canvas = new OffscreenCanvas(tw, th);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(bitmap, 0, 0, tw, th);
        const thumbBlob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.78 });
        thumbnailBuffer = await thumbBlob.arrayBuffer();
        thumbnailMimeType = thumbBlob.type;
      }
      bitmap.close();
    }

    const result: MediaProcessResult = {
      requestId,
      sha256,
      width,
      height,
      thumbnailBuffer,
      thumbnailMimeType,
    };
    const transferables = thumbnailBuffer ? [thumbnailBuffer] : [];
    self.postMessage(result, transferables);
  } catch (err) {
    self.postMessage({ requestId, error: err instanceof Error ? err.message : 'Media error' });
  }
};
