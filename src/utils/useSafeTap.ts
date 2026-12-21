import { useRef } from 'react';
import type { PointerEvent } from 'react';

const DEFAULT_MOVE_THRESHOLD_PX = 8;

interface SafeTapOptions {
  onTap: (e: PointerEvent<HTMLElement>) => void;
  thresholdPx?: number;
}

/**
 * Prevents accidental tap/click triggers during touch or trackpad scrolling
 * by cancelling the tap if pointer movement exceeds thresholdPx (default 8px).
 */
export function useSafeTap({ onTap, thresholdPx = DEFAULT_MOVE_THRESHOLD_PX }: SafeTapOptions) {
  const startRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const cancelledRef = useRef(false);

  const isNestedControl = (e: PointerEvent<HTMLElement>) => {
    if (!(e.target instanceof Element)) return false;
    const interactive = e.target.closest('button, a, input, select, textarea');
    return interactive !== null && interactive !== e.currentTarget;
  };

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (isNestedControl(e)) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    startRef.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
    cancelledRef.current = false;
  };

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (!startRef.current || startRef.current.pointerId !== e.pointerId || cancelledRef.current) {
      return;
    }
    const dx = e.clientX - startRef.current.x;
    const dy = e.clientY - startRef.current.y;
    if (Math.hypot(dx, dy) > thresholdPx) {
      cancelledRef.current = true;
    }
  };

  const onPointerUp = (e: PointerEvent<HTMLElement>) => {
    if (!startRef.current || startRef.current.pointerId !== e.pointerId) return;
    const wasCancelled = cancelledRef.current;
    startRef.current = null;
    cancelledRef.current = false;
    if (!wasCancelled) {
      onTap(e);
    }
  };

  const onPointerCancel = () => {
    startRef.current = null;
    cancelledRef.current = false;
  };

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
  };
}
