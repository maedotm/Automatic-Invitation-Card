"use client";

import { useRef, useState, type FormEvent } from "react";
import { newId } from "../../lib/new-id";
import NameField from "../name-field";
import Notice, { type NoticeData } from "../notice";
import { useSave } from "../shell";
import css from "../staff.module.css";
import { useInvited } from "../use-invited";
import PaymentSelect from "./payment-select";

export default function SaleForm() {
  const save = useSave();
  const [name, setName] = useState("");
  const [payment, setPayment] = useState("");
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);
  const [missing, setMissing] = useState<"name" | "payment" | "amount" | null>(null);
  const [notice, setNotice] = useState<NoticeData | null>(null);
  const { invited, refresh, failed } = useInvited();
  const attempt = useRef({ sale: "", id: "" });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const buyer = name.trim().replace(/\s+/g, " ");
    const paid = /^\d+(\.\d{1,2})?$/.test(amount) ? Number(amount) : 0;
    const problem = !buyer ? "name" : !payment ? "payment" : !(paid > 0 && paid <= 10_000_000) ? "amount" : null;
    setMissing(problem);
    setNotice(null);
    if (problem) {
      document.getElementById(problem === "name" ? "buyer" : problem)?.focus();
      return;
    }

    // Trying the same sale again after a failure keeps its ID, so it can never be saved twice.
    const sale = JSON.stringify([buyer, payment, paid]);
    if (attempt.current.sale !== sale) attempt.current = { sale, id: newId() };

    setSaving(true);
    const { ok } = await save({ type: "book", id: attempt.current.id, name: buyer, payment, amount: paid });
    setSaving(false);
    if (!ok) {
      setNotice({ kind: "bad", am: "አልተመዘገበም፣ እንደገና ይሞክሩ።", en: "Not saved. Please try again." });
      return;
    }
    attempt.current = { sale: "", id: "" };
    setNotice({ kind: "good", name: buyer, am: `${paid.toLocaleString("en")} ብር በ${payment} ተመዝግቧል።`, en: `Saved: ${paid.toLocaleString("en")} birr, ${payment}.` });
    setName("");
    setPayment("");
    setAmount("");
  }

  return (
    <form className={css.form} onSubmit={submit} noValidate>
      <h1>
        <span lang="am">የመጽሐፍ ሽያጭ ምዝገባ</span>
        <span lang="en">Record a book sale</span>
      </h1>

      <div className={css.field}>
        <label className={css.label} htmlFor="buyer">
          <span lang="am">ሙሉ ስም</span>
          <span lang="en">Full name</span>
        </label>
        <NameField id="buyer" value={name} onChange={(v) => { setName(v); setMissing(null); }} invited={invited} onFocus={refresh} invalid={missing === "name"} />
        <p className={css.hint}>
          <span lang="am">ስም ይጻፉ፤ ከዝርዝሩ ካለ ይምረጡ።</span>{" "}
          <span lang="en">Type a name, and pick it if it appears in the list.</span>
        </p>
        {failed && <p className={css.hint}>የተጋባዦች ዝርዝር አልተገኘም። The invited list could not be loaded; you can still record sales.</p>}
      </div>

      <div className={css.field}>
        <label className={css.label} id="payment-label" htmlFor="payment">
          <span lang="am">የክፍያ መንገድ</span>
          <span lang="en">Payment mode</span>
        </label>
        <PaymentSelect value={payment} onChange={(v) => { setPayment(v); setMissing(null); }} labelId="payment-label" invalid={missing === "payment"} />
      </div>

      <div className={css.field}>
        <label className={css.label} htmlFor="amount">
          <span lang="am">የተከፈለ መጠን</span>
          <span lang="en">Amount paid</span>
        </label>
        <div className={css.withUnit}>
          <input
            id="amount"
            className={css.input}
            inputMode="decimal"
            autoComplete="off"
            enterKeyHint="done"
            maxLength={11}
            value={amount}
            onChange={(e) => { setAmount(e.target.value.replace(/[^\d.]/g, "")); setMissing(null); }}
            aria-invalid={missing === "amount"}
          />
          <span className={css.unit}>ብር · Birr</span>
        </div>
      </div>

      <div className="error" role="alert">
        {missing === "name" && "እባክዎ ስም ያስገቡ። Please enter a name."}
        {missing === "payment" && "የክፍያ መንገድ ይምረጡ። Please choose a payment mode."}
        {missing === "amount" && "ትክክለኛ መጠን ያስገቡ። Please enter the amount paid."}
      </div>
      <Notice notice={notice} />

      <button className={`btn teal ${css.submit}`} disabled={saving}>
        <span lang="am">{saving ? "በመመዝገብ ላይ…" : "መዝግብ"}</span>
        <span lang="en">{saving ? "Saving…" : "Save sale"}</span>
      </button>
    </form>
  );
}
