import { useCallback, useEffect, useRef, useState } from "react";
import { useSave, type Invited } from "./shell";

const sameName = (v: string) => v.trim().replace(/\s+/g, " ").toLowerCase();

/** The invited list, loaded once so typing filters it instantly, and again when it is over a minute old. */
export function useInvited() {
  const send = useSave();
  const [invited, setInvited] = useState<Invited[]>([]);
  const [failed, setFailed] = useState(false);
  const loadedAt = useRef(0);

  const refresh = useCallback(async () => {
    if (Date.now() - loadedAt.current < 60_000) return;
    loadedAt.current = Date.now();
    const { ok, names } = await send({ type: "invited" });
    setFailed(!ok || !names);
    if (ok && names) setInvited(names);
    else loadedAt.current = 0; // the next tap on the field tries again
  }, [send]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const markArrived = useCallback((name: string) => {
    setInvited((list) => list.map((g) => (sameName(g.name) === sameName(name) ? { ...g, arrived: true } : g)));
  }, []);

  return { invited, failed, refresh, markArrived };
}
