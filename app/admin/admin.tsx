"use client";

import { useState, type FormEvent } from "react";
import Frame from "../(staff)/frame";
import Notice, { type NoticeData } from "../(staff)/notice";
import SignIn from "../(staff)/sign-in";
import css from "../(staff)/staff.module.css";
import { usePerson } from "../(staff)/use-person";
import { PAGES } from "../lib/pages";

export default function Admin() {
  const { person, setPerson, signOut } = usePerson();
  return (
    <Frame user={person?.user} onSignOut={signOut}>
      {!person && <SignIn role="admin" am="የአስተዳዳሪ መግቢያ" en="Admin sign in" onDone={setPerson} />}
      {person && <CreateUser token={person.token} onExpired={() => setPerson(null)} />}
    </Frame>
  );
}

function CreateUser({ token, onExpired }: { token: string; onExpired: () => void }) {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [pages, setPages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState<"name" | "password" | "pages" | null>(null);
  const [notice, setNotice] = useState<NoticeData | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const user = name.trim().replace(/\s+/g, " ");
    const problem = !user ? "name" : password.length < 4 ? "password" : !pages.length ? "pages" : null;
    setMissing(problem);
    setNotice(null);
    if (problem) return;

    setBusy(true);
    const status = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ name: user, password, pages }),
    }).then((r) => r.status, () => 0);
    setBusy(false);

    if (status === 401) return onExpired();
    if (status === 409) return setNotice({ kind: "warn", name: user, am: "ይህ ስም ተይዟል፤ ሌላ ስም ይጠቀሙ።", en: "This user name is taken. Please use another." });
    if (status !== 200) return setNotice({ kind: "bad", name: user, am: "አልተፈጠረም፣ እንደገና ይሞክሩ።", en: "Not created. Please try again." });
    setNotice({ kind: "good", name: user, am: "ተጠቃሚው ተፈጥሯል።", en: `User created for ${pages.join(" and ")}.` });
    setName("");
    setPassword("");
    setPages([]);
  }

  return (
    <form className={css.form} onSubmit={submit} noValidate autoComplete="off">
      <h1>
        <span lang="am">ተጠቃሚ ይፍጠሩ</span>
        <span lang="en">Create a user</span>
      </h1>
      <div className={css.field}>
        <label className={css.label} htmlFor="new-user">
          <span lang="am">የተጠቃሚ ስም</span>
          <span lang="en">User name</span>
        </label>
        <input id="new-user" className={css.input} maxLength={80} autoComplete="off" autoCapitalize="none" value={name} onChange={(e) => { setName(e.target.value); setMissing(null); }} aria-invalid={missing === "name"} />
      </div>
      <div className={css.field}>
        <label className={css.label} htmlFor="new-password">
          <span lang="am">የይለፍ ቃል</span>
          <span lang="en">Password or PIN</span>
        </label>
        {/* Shown as typed, so the admin can pass it on. */}
        <input id="new-password" className={css.input} maxLength={100} autoComplete="off" autoCapitalize="none" spellCheck={false} value={password} onChange={(e) => { setPassword(e.target.value); setMissing(null); }} aria-invalid={missing === "password"} />
        <p className={css.hint}>
          <span lang="am">ቢያንስ 4 ቁምፊ። አሁን ይጻፉት፤ በኋላ ሊታይ አይችልም።</span>{" "}
          <span lang="en">At least 4 characters. Note it down now; it cannot be seen later.</span>
        </p>
      </div>
      <fieldset className={`${css.field} ${css.pages}`}>
        <legend className={css.label}>
          <span lang="am">የሚከፍታቸው ገጾች</span>
          <span lang="en">Pages this user can open</span>
        </legend>
        {PAGES.map((p) => (
          <label key={p.path} className={css.pageChoice}>
            <input
              type="checkbox"
              checked={pages.includes(p.path)}
              onChange={(e) => {
                setPages((list) => (e.target.checked ? [...list, p.path] : list.filter((x) => x !== p.path)));
                setMissing(null);
              }}
            />
            <span>
              <span lang="am">{p.am}</span>
              <span lang="en">{p.en}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="error" role="alert">
        {missing === "name" && "የተጠቃሚ ስም ያስገቡ። Please enter a user name."}
        {missing === "password" && "ቢያንስ 4 ቁምፊ ያስገቡ። Please enter at least 4 characters."}
        {missing === "pages" && "ቢያንስ አንድ ገጽ ይምረጡ። Please choose at least one page."}
      </div>
      <Notice notice={notice} />
      <button className={`btn teal ${css.submit}`} disabled={busy}>
        <span lang="am">{busy ? "በመፍጠር ላይ…" : "ፍጠር"}</span>
        <span lang="en">{busy ? "Creating…" : "Create user"}</span>
      </button>
    </form>
  );
}
