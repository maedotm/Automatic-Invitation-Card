import { useCallback, useEffect, useState } from "react";
import type { Person } from "./sign-in";

/** Who is signed in. Kept only while the page is open, so reopening it always asks for the password. */
export function usePerson() {
  const [person, setPerson] = useState<Person | null>(null);
  const signOut = useCallback(() => setPerson(null), []);

  // The Back button can bring a closed page back as it was; that counts as reopening too.
  useEffect(() => {
    const reopened = (e: PageTransitionEvent) => e.persisted && setPerson(null);
    window.addEventListener("pageshow", reopened);
    return () => window.removeEventListener("pageshow", reopened);
  }, []);

  return { person, setPerson, signOut };
}
