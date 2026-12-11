import { useCallback, useEffect, useRef } from 'react';

export interface BackGuardEntry {
  id: string;
  onClose: () => void;
}

/**
 * Multi-step Android Back Guard:
 * Pushes a browser history state when a modal, drawer, picker, or Settings accordion opens,
 * and pops/closes the top layer cleanly when the user triggers Android/Browser Back.
 */
export function useBackGuard() {
  const stackRef = useRef<BackGuardEntry[]>([]);
  const ignoringPopRef = useRef(0);

  useEffect(() => {
    const handlePopState = () => {
      if (ignoringPopRef.current > 0) {
        ignoringPopRef.current -= 1;
        return;
      }
      const top = stackRef.current.pop();
      if (top) {
        top.onClose();
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const pushLayer = useCallback((id: string, onClose: () => void) => {
    const already = stackRef.current.some((item) => item.id === id);
    if (already) return;
    stackRef.current.push({ id, onClose });
    try {
      window.history.pushState({ muhawwilLayer: id }, '');
    } catch {
      // Ignore restricted history contexts
    }
  }, []);

  const popLayer = useCallback((id: string) => {
    const idx = stackRef.current.findIndex((item) => item.id === id);
    if (idx === -1) return;
    stackRef.current.splice(idx, 1);
    if (window.history.state && (window.history.state as { muhawwilLayer?: string }).muhawwilLayer === id) {
      ignoringPopRef.current += 1;
      try {
        window.history.back();
      } catch {
        ignoringPopRef.current = Math.max(0, ignoringPopRef.current - 1);
      }
    }
  }, []);

  return { pushLayer, popLayer };
}
