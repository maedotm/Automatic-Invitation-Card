import type { ReactNode } from "react";
import css from "./staff.module.css";

/** The card every staff page sits in, with who is signed in under it. */
export default function Frame({ user, onSignOut, children }: { user?: string; onSignOut: () => void; children: ReactNode }) {
  return (
    <main className={css.page}>
      <section className={css.card}>
        <div className="mosaic" />
        {children}
      </section>
      {user && (
        <p className={css.person}>
          <span>{user}</span>
          <button type="button" onClick={onSignOut}>ውጣ · Sign out</button>
        </p>
      )}
    </main>
  );
}
