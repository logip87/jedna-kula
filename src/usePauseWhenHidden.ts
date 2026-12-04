import { useEffect, useState } from "react";

// Keep the time of the interruption even if a throw is being saved.
export function usePauseWhenHidden(
  runningKey: string | undefined,
  busy: boolean,
  pause: (at: number) => void,
) {
  const [interruption, setInterruption] = useState<{
    key: string;
    at: number;
  }>();
  useEffect(() => {
    if (!runningKey) return;
    function onVisibilityChange() {
      if (document.visibilityState === "hidden") {
        setInterruption((current) =>
          current?.key === runningKey
            ? current
            : { key: runningKey!, at: Date.now() },
        );
      }
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    onVisibilityChange();
    return () =>
      document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [runningKey]);
  useEffect(() => {
    if (!interruption || busy) return;
    setInterruption(undefined);
    if (interruption.key === runningKey) pause(interruption.at);
  }, [interruption, busy, runningKey, pause]);
}
