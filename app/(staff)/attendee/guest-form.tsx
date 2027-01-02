"use client";

import { useCallback, useRef, useState, type FormEvent } from "react";
import { newId } from "../../lib/new-id";
import NameField from "../name-field";
import Notice, { type NoticeData } from "../notice";
import { useSave } from "../shell";
import css from "../staff.module.css";
import { useInvited } from "../use-invited";
import Scanner from "./scanner";

export default function GuestForm() {
  const save = useSave();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [notice, setNotice] = useState<NoticeData | null>(null);
  const { invited, refresh, markArrived, failed } = useInvited();
  const field = useRef<HTMLInputElement>(null);

  const register = useCallback(
    async (guest: string): Promise<NoticeData> => {
      const { ok, already, invited: onList } = await save({ type: "guest", id: newId(), name: guest });
      if (!ok) return { kind: "bad", name: guest, am: "አልተመዘገበም፣ እንደገና ይሞክሩ።", en: "Not registered. Please try again." };
      markArrived(guest);
      if (already) return { kind: "warn", name: guest, am: "ቀድሞ ተመዝግቧል።", en: "Already registered." };
      return onList
        ? { kind: "good", name: guest, am: "ተመዝግቧል፤ ከተጋባዦች ዝርዝር ውስጥ ነው።", en: "Registered. On the invited list." }
        : { kind: "good", name: guest, am: "ተመዝግቧል፤ በተጋባዦች ዝርዝር ውስጥ የለም።", en: "Registered. Not on the invited list." };
    },
    [save, markArrived],
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const guest = name.trim().replace(/\s+/g, " ");
    if (!guest) {
      setNotice({ kind: "bad", am: "እባክዎ ስም ያስገቡ።", en: "Please enter a name." });
      field.current?.focus();
      return;
    }
    setNotice(null);
    setSaving(true);
    const result = await register(guest);
    setSaving(false);
    setNotice(result);
    if (result.kind !== "bad") setName("");
  }

  const closeScanner = useCallback(() => setScanning(false), []);

  return (
    <form className={css.form} onSubmit={submit} noValidate>
      <h1>
        <span lang="am">የመጡ እንግዶች ምዝገባ</span>
        <span lang="en">Register a guest</span>
      </h1>

      <div className={css.field}>
        <label className={css.label} htmlFor="guest">
          <span lang="am">ሙሉ ስም</span>
          <span lang="en">Full name</span>
        </label>
        <div className={css.withButton}>
          <NameField id="guest" showStatus ref={field} value={name} onChange={setName} invited={invited} onFocus={refresh} />
          <button
            type="button"
            className={css.scanButton}
            aria-label="የካርዱን QR ስካን ያድርጉ። Scan the card's QR code"
            onClick={() => {
              setNotice(null);
              setScanning(true);
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 8V4.5A1.5 1.5 0 0 1 4.5 3H8M16 3h3.5A1.5 1.5 0 0 1 21 4.5V8M21 16v3.5a1.5 1.5 0 0 1-1.5 1.5H16M8 21H4.5A1.5 1.5 0 0 1 3 19.5V16M7.5 7.5h3v3h-3zM13.5 7.5h3v3h-3zM7.5 13.5h3v3h-3zM13.5 13.5h1M16.5 16.5h-1M16.5 13.5v.5" />
            </svg>
            <span>QR</span>
          </button>
        </div>
        <p className={css.hint}>
          <span lang="am">ስም ይጻፉ ወይም የካርዱን QR ስካን ያድርጉ።</span>{" "}
          <span lang="en">Type a name, or tap QR to scan the card.</span>
        </p>
        {failed && <p className={css.hint}>የተጋባዦች ዝርዝር አልተገኘም። The invited list could not be loaded; you can still register guests.</p>}
      </div>

      <Notice notice={notice} />

      <button className={`btn teal ${css.submit}`} disabled={saving}>
        <span lang="am">{saving ? "በመመዝገብ ላይ…" : "መዝግብ"}</span>
        <span lang="en">{saving ? "Registering…" : "Register"}</span>
      </button>

      {scanning && <Scanner onName={register} onClose={closeScanner} />}
    </form>
  );
}
