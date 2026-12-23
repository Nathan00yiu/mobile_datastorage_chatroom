import { useEffect, useRef, type PointerEvent, type RefObject } from 'react';

interface EdgeSwipeBackOptions {
  enabled: boolean;
  targetRef: RefObject<HTMLElement | null>;
  backdropRef?: RefObject<HTMLElement | null>;
  onSwipeBack: () => void;
  edgeThresholdPx?: number;
}

/**
 * iOS-style interactive left-edge swipe-back gesture.
 * Directly mutates GPU-accelerated `transform: translate3d(...)` during drag for 60fps tracking.
 */
export function useEdgeSwipeBack({
  enabled,
  targetRef,
  backdropRef,
  onSwipeBack,
  edgeThresholdPx = 28,
}: EdgeSwipeBackOptions) {
  const stateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastTime: number;
    velocityX: number;
    locked: 'horizontal' | 'vertical' | null;
    lastDx: number;
  } | null>(null);
  const finishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetStyles = (animate: boolean) => {
    const el = targetRef.current;
    const bg = backdropRef?.current;
    if (finishTimerRef.current) {
      clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
    if (el) {
      if (animate) {
        el.style.transition = 'transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)';
        el.style.transform = 'translate3d(0, 0, 0)';
      } else {
        el.style.removeProperty('transition');
        el.style.removeProperty('transform');
      }
    }
    if (bg) {
      if (animate) {
        bg.style.transition = 'transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 220ms ease';
        bg.style.transform = '';
        bg.style.opacity = '';
      } else {
        bg.style.removeProperty('transition');
        bg.style.removeProperty('transform');
        bg.style.removeProperty('opacity');
      }
    }
    if (animate) {
      finishTimerRef.current = setTimeout(() => {
        resetStyles(false);
      }, 240);
    }
  };

  useEffect(
    () => () => {
      if (finishTimerRef.current) clearTimeout(finishTimerRef.current);
      targetRef.current?.style.removeProperty('transition');
      targetRef.current?.style.removeProperty('transform');
      backdropRef?.current?.style.removeProperty('transition');
      backdropRef?.current?.style.removeProperty('transform');
      backdropRef?.current?.style.removeProperty('opacity');
    },
    [backdropRef, targetRef],
  );

  useEffect(() => {
    if (enabled) return;
    if (finishTimerRef.current) {
      clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
    targetRef.current?.style.removeProperty('transition');
    targetRef.current?.style.removeProperty('transform');
    backdropRef?.current?.style.removeProperty('transition');
    backdropRef?.current?.style.removeProperty('transform');
    backdropRef?.current?.style.removeProperty('opacity');
  }, [backdropRef, enabled, targetRef]);

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (!enabled) return;
    if (e.pointerType === 'mouse') return;
    if (e.clientX > edgeThresholdPx) return;
    if (window.matchMedia('(min-width: 768px)').matches) return;
    if (finishTimerRef.current) {
      clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }

    stateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastTime: performance.now(),
      velocityX: 0,
      locked: null,
      lastDx: 0,
    };

    const el = targetRef.current;
    if (el) el.style.transition = 'none';
    const bg = backdropRef?.current;
    if (bg) bg.style.transition = 'none';
  };

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const st = stateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;

    const dx = Math.max(0, e.clientX - st.startX);
    const dy = e.clientY - st.startY;

    if (!st.locked) {
      if (Math.hypot(dx, dy) < 6) return;
      if (dx > Math.abs(dy) * 1.5) {
        st.locked = 'horizontal';
      } else {
        st.locked = 'vertical';
        stateRef.current = null;
        resetStyles(false);
        return;
      }
    }

    if (st.locked === 'horizontal') {
      st.lastDx = dx;
      const now = performance.now();
      const elapsed = Math.max(1, now - st.lastTime);
      st.velocityX = (e.clientX - st.lastX) / elapsed;
      st.lastX = e.clientX;
      st.lastTime = now;
      e.preventDefault();
      const el = targetRef.current;
      const bg = backdropRef?.current;
      const width = window.innerWidth || 375;
      const progress = Math.min(1, dx / width);

      if (el) {
        el.style.transform = `translate3d(${dx}px, 0, 0)`;
      }
      if (bg) {
        const parallaxX = -36 + progress * 36;
        bg.style.transform = `translate3d(${parallaxX}px, 0, 0)`;
        bg.style.opacity = String(0.55 + progress * 0.45);
      }
    }
  };

  const finishDrag = (e: PointerEvent<HTMLElement>) => {
    const st = stateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    stateRef.current = null;

    if (st.locked !== 'horizontal') {
      resetStyles(false);
      return;
    }

    const dx = Math.max(st.lastDx, e.clientX - st.startX);
    const elapsed = Math.max(1, performance.now() - st.lastTime);
    const releaseVelocity = (e.clientX - st.lastX) / elapsed;
    const velocityX = Math.max(st.velocityX, releaseVelocity);
    const width = window.innerWidth || 375;

    if (dx > width * 0.35 || velocityX > 0.5) {
      const el = targetRef.current;
      const bg = backdropRef?.current;
      if (el) {
        el.style.transition = 'transform 200ms cubic-bezier(0.2, 0.8, 0.2, 1)';
        el.style.transform = 'translate3d(100%, 0, 0)';
      }
      if (bg) {
        bg.style.transition = 'transform 200ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 200ms ease';
        bg.style.transform = 'translate3d(0, 0, 0)';
        bg.style.opacity = '1';
      }
      finishTimerRef.current = setTimeout(() => {
        finishTimerRef.current = null;
        onSwipeBack();
      }, 210);
    } else {
      resetStyles(true);
    }
  };

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: finishDrag,
    onPointerCancel: finishDrag,
  };
}
