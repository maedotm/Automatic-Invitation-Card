"use client";

import { useMemo, useState, type KeyboardEvent, type Ref } from "react";
import type { Invited } from "./shell";
import css from "./staff.module.css";

// Amharic letters that sound the same are often swapped in names, so ሠላም also finds ሰላም.
const SAME_SOUND: [from: number, to: number][] = [
  [0x1210, 0x1200], // ሐ → ሀ
  [0x1280, 0x1200], // ኀ → ሀ
  [0x1220, 0x1230], // ሠ → ሰ
  [0x12d0, 0x12a0], // ዐ → አ
  [0x1340, 0x1338], // ፀ → ጸ
];
const simplify = (v: string) =>
  v.toLowerCase().replace(/[\u1210-\u1216\u1220-\u1226\u1280-\u1286\u12d0-\u12d6\u1340-\u1346]/g, (c) => {
    const code = c.charCodeAt(0);
    const [from, to] = SAME_SOUND.find(([start]) => code >= start && code < start + 7)!;
    return String.fromCharCode(code - from + to);
  });
const words = (v: string) => simplify(v).split(/\s+/).filter(Boolean);

type Props = {
  id: string;
  ref?: Ref<HTMLInputElement>;
  value: string;
  onChange: (name: string) => void;
  invited: Invited[];
  onFocus: () => void;
  invalid?: boolean;
  /** Also says who is already registered, or said they would not come. */
  showStatus?: boolean;
};

/** The name field, with matching names from the invited list under it. Any other name can still be typed. */
export default function NameField({ id, ref, value, onChange, invited, onFocus, invalid, showStatus }: Props) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const list = useMemo(() => invited.map((guest) => ({ ...guest, words: words(guest.name) })), [invited]);

  // Every typed word must begin one of the words in the name.
  const typed = words(value);
  const matches = typed.length ? list.filter((g) => typed.every((t) => g.words.some((w) => w.startsWith(t)))).slice(0, 6) : [];
  const shown = open && matches.length > 0;

  function pick(name: string) {
    onChange(name);
    setOpen(false);
    setActive(-1);
  }

  function keys(e: KeyboardEvent) {
    if (!shown) return;
    if (e.key === "ArrowDown") setActive((i) => Math.min(i + 1, matches.length - 1));
    else if (e.key === "ArrowUp") setActive((i) => Math.max(i - 1, -1));
    else if (e.key === "Escape") setOpen(false);
    else if (e.key === "Enter" && matches[active]) pick(matches[active].name);
    else return;
    e.preventDefault();
  }

  return (
    <div className={css.nameField}>
      <input
        id={id}
        ref={ref}
        className={css.input}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={shown}
        aria-controls={`${id}-list`}
        aria-activedescendant={shown && active >= 0 ? `${id}-${active}` : undefined}
        aria-invalid={invalid}
        maxLength={80}
        autoComplete="off"
        autoCapitalize="words"
        enterKeyHint="done"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setActive(-1);
          setOpen(true);
        }}
        onFocus={onFocus}
        onBlur={() => setOpen(false)}
        onKeyDown={keys}
      />
      <ul id={`${id}-list`} role="listbox" aria-label="Invited guests" className={`${css.list} ${css.names}`} hidden={!shown}>
        {matches.map((g, i) => (
          <li
            key={g.name}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === active}
            className={`${css.nameOption} ${i === active ? css.active : ""}`}
            onMouseDown={(e) => e.preventDefault()} // keeps the field focused, so the list stays for the click
            onClick={() => pick(g.name)}
          >
            <strong>{g.name}</strong>
            {showStatus && (g.arrived ? <small>ቀድሞ ተመዝግቧል · Already registered</small> : !g.coming && <small>አልመጣም ብለው ነበር · Said not coming</small>)}
          </li>
        ))}
      </ul>
    </div>
  );
}
