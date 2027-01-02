"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, use, useCallback, type ReactNode } from "react";
import { PAGES } from "../lib/pages";
import Frame from "./frame";
import SignIn from "./sign-in";
import css from "./staff.module.css";
import { usePerson } from "./use-person";

export type Invited = { name: string; coming: boolean; arrived: boolean };
type Result = { ok: boolean; already: boolean; invited: boolean; names?: Invited[] };
type Save = (entry: { type: "guest" | "book"; id: string; name: string; payment?: string; amount?: number } | { type: "invited" }) => Promise<Result>;

const SaveContext = createContext<Save>(async () => ({ ok: false, already: false, invited: false }));

/** Sends an entry to the sheet. Asks the person to sign in again if their session has ended. */
export const useSave = () => use(SaveContext);

export default function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { person, setPerson, signOut } = usePerson();

  const token = person?.token;

  const save = useCallback<Save>(
    async (entry) => {
      try {
        const res = await fetch("/api/staff", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify(entry),
        });
        if (res.status === 401) setPerson(null);
        const result = await res.json().catch(() => null);
        return { ok: res.ok, already: result?.already === true, invited: result?.invited === true, names: result?.names };
      } catch {
        return { ok: false, already: false, invited: false };
      }
    },
    [setPerson, token],
  );

  const allowed = person?.pages.includes(path);
  const others = PAGES.filter((p) => p.path !== path && person?.pages.includes(p.path));

  return (
    <SaveContext value={save}>
      <Frame user={person?.user} onSignOut={signOut}>
        {!person && <SignIn role="staff" am="ይግቡ" en="Staff sign in" onDone={setPerson} />}
        {person && allowed && children}
        {person && !allowed && (
          <div className={css.form}>
            <h1>
              <span lang="am">ይህን ገጽ ለመክፈት ፈቃድ የለዎትም።</span>
              <span lang="en">You do not have access to this page.</span>
            </h1>
            {others.map((p) => (
              <Link key={p.path} href={p.path} className={`btn teal ${css.submit} ${css.link}`}>
                <span lang="am">{p.am}</span>
                <span lang="en">{p.en}</span>
              </Link>
            ))}
          </div>
        )}
      </Frame>
    </SaveContext>
  );
}
