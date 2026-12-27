import { useCallback, useRef } from "react";

/**
 * Numbers the reads of something that is polled. The returned check is false once a later read has been shown, so a slow
 * answer never replaces a newer one.
 */
export function useInOrder() {
  const asked = useRef(0);
  const shown = useRef(0);
  return useCallback(() => {
    const turn = ++asked.current;
    return () => {
      if (turn < shown.current) return false;
      shown.current = turn;
      return true;
    };
  }, []);
}
