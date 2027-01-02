"use client";

import { useEffect, useState, type FormEvent } from "react";
import css from "./staff.module.css";

export type Person = { user: string; pages: string[]; token: string };

const ERRORS: Record<number, string> = {
  401: "ስም ወይም የይለፍ ቃል ትክክል አይደለም። The user name or password is not right.",
  429: "ብዙ ጊዜ ተሞክሯል፣ ከ5 ደቂቃ በኋላ ይሞክሩ። Too many tries. Please wait 5 minutes.",
};

export default function SignIn({ role, am, en, onDone }: { role: "staff" | "admin"; am: string; en: string; onDone: (person: Person) => void }) {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const remembered = `book-launch-${role}-user`;

  // Only the name is remembered on this device, never the password.
  useEffect(() => {
    try {
      setName((typed) => typed || (localStorage.getItem(remembered) ?? ""));
    } catch {}
  }, [remembered]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, name, password }),
      });
      if (res.ok) {
        const person: Person = await res.json();
        try {
          localStorage.setItem(remembered, person.user);
        } catch {}
        return onDone(person);
      }
      setError(ERRORS[res.status] ?? "መግባት አልተቻለም፣ እንደገና ይሞክሩ። Could not sign in. Please try again.");
    } catch {
      setError("ኢንተርኔት የለም፣ እንደገና ይሞክሩ። No connection. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={css.form} onSubmit={submit} noValidate>
      <h1>
        <span lang="am">{am}</span>
        <span lang="en">{en}</span>
      </h1>
      <div className={css.field}>
        <label className={css.label} htmlFor="user">
          <span lang="am">የተጠቃሚ ስም</span>
          <span lang="en">User name</span>
        </label>
        <input id="user" className={css.input} maxLength={80} autoComplete="username" autoCapitalize="none" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className={css.field}>
        <label className={css.label} htmlFor="password">
          <span lang="am">የይለፍ ቃል</span>
          <span lang="en">Password or PIN</span>
        </label>
        <input id="password" className={css.input} type="password" maxLength={100} autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      <div className="error" role="alert">{error}</div>
      <button className={`btn teal ${css.submit}`} disabled={busy}>
        <span lang="am">{busy ? "በመግባት ላይ…" : "ግባ"}</span>
        <span lang="en">{busy ? "Signing in…" : "Sign in"}</span>
      </button>
    </form>
  );
}
