"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { PAYMENTS } from "../../lib/payments";
import css from "../staff.module.css";

type Payment = (typeof PAYMENTS)[number];

function Option({ payment }: { payment: Payment }) {
  return (
    <>
      {payment.logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className={css.logo} src={payment.logo} width={36} height={36} alt="" />
      ) : (
        <svg className={css.logo} viewBox="0 0 36 36" aria-hidden="true">
          <rect x="4" y="9" width="28" height="18" rx="2.5" fill="#e3eee9" stroke="#17695f" strokeWidth="2" />
          <circle cx="18" cy="18" r="4.5" fill="none" stroke="#17695f" strokeWidth="2" />
          <path d="M9 18h.01M27 18h.01" stroke="#17695f" strokeWidth="3" strokeLinecap="round" />
        </svg>
      )}
      <span className={css.optionText}>
        <span lang="en">{payment.label}</span>
        <span lang="am">{payment.am}</span>
      </span>
    </>
  );
}

/** A dropdown with logos, which the browser's own <select> cannot show on every phone. */
export default function PaymentSelect({ value, onChange, labelId, invalid }: { value: string; onChange: (value: string) => void; labelId: string; invalid: boolean }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const chosen = PAYMENTS.find((p) => p.value === value);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  function show() {
    setActive(Math.max(0, PAYMENTS.findIndex((p) => p.value === value)));
    setOpen(true);
  }

  function pick(index: number) {
    onChange(PAYMENTS[index].value);
    setOpen(false);
  }

  function keys(e: KeyboardEvent) {
    if (e.key === "Tab") return setOpen(false);
    if (e.key === "Escape" && open) {
      e.preventDefault();
      return setOpen(false);
    }
    if (!["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) return;
    e.preventDefault();
    if (!open) return show();
    if (e.key === "ArrowDown") setActive((i) => Math.min(i + 1, PAYMENTS.length - 1));
    else if (e.key === "ArrowUp") setActive((i) => Math.max(i - 1, 0));
    else pick(active);
  }

  return (
    <div className={css.select} ref={root}>
      <button
        type="button"
        id="payment"
        role="combobox"
        className={css.selectButton}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls="payment-list"
        aria-labelledby={`${labelId} payment`}
        aria-activedescendant={open ? `payment-${active}` : undefined}
        aria-invalid={invalid}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={keys}
      >
        {chosen ? <Option payment={chosen} /> : <span className={css.placeholder}>ይምረጡ · Choose</span>}
        <svg className={css.arrow} viewBox="0 0 24 24" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <ul id="payment-list" role="listbox" aria-labelledby={labelId} className={css.list} hidden={!open}>
        {PAYMENTS.map((p, i) => (
          <li key={p.value} id={`payment-${i}`} role="option" aria-selected={p.value === value} className={`${css.option} ${i === active ? css.active : ""}`} onClick={() => pick(i)} onPointerMove={() => setActive(i)}>
            <Option payment={p} />
          </li>
        ))}
      </ul>
    </div>
  );
}
