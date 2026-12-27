import { useEffect, useState } from "react";

export type Relayer = "asking" | "on" | "off";

/** Whether the site's relayer has a key and gas. No answer counts as off, so the other way to vote appears. */
export function useRelayer() {
  const [state, setState] = useState<Relayer>("asking");
  useEffect(() => {
    const ask = () =>
      void fetch("/api/veto", { signal: AbortSignal.timeout(10_000) })
        .then((response) => response.json() as Promise<{ ready?: boolean }>)
        .then(({ ready }) => setState(ready ? "on" : "off"))
        .catch(() => setState("off"));
    ask();
    const timer = setInterval(ask, 60_000);
    return () => clearInterval(timer);
  }, []);
  return [state, setState] as const;
}
