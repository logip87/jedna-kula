import { useEffect, useRef, useState } from "react";

// A fast local commit must not turn a second tap into the next player's throw.
// Disabling the controls also lets keyboard users see when input is ready again.
export function useThrowInput() {
  const [cooling, setCooling] = useState(false);
  const locked = useRef(false);
  const mounted = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
    };
  }, []);

  async function record(action: () => Promise<unknown>) {
    if (locked.current) return;
    locked.current = true;
    setCooling(true);
    const started = performance.now();
    try {
      await action();
    } finally {
      if (mounted.current) {
        timer.current = setTimeout(
          () => {
            locked.current = false;
            setCooling(false);
          },
          Math.max(0, 350 - (performance.now() - started)),
        );
      }
    }
  }
  return { cooling, record };
}
