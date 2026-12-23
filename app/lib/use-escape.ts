import { useEffect, useEffectEvent } from "react";

/** Calls `onExit` when Esc is pressed while `active`: the way out of a round in every game. */
export function useEscape(active: boolean, onExit: () => void) {
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") onExit();
  });

  useEffect(() => {
    if (!active) return;
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);
}
