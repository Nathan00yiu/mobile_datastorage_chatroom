import { useCallback, useEffect, useRef, useState } from 'react';

export function useAnimatedDismiss(onDismiss: () => void, duration = 180) {
  const [isDismissing, setIsDismissing] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const dismiss = useCallback(() => {
    if (isDismissing) return;
    setIsDismissing(true);
    const delay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : duration;
    timerRef.current = setTimeout(onDismiss, delay);
  }, [duration, isDismissing, onDismiss]);

  return { isDismissing, dismiss };
}
