/** The ways to pay for a book, in the order the list shows them. `value` is what the sheet stores. */
export const PAYMENTS = [
  { value: "telebirr", label: "telebirr", am: "ቴሌብር", logo: "/pay/telebirr.png" },
  { value: "CBE", label: "CBE", am: "ንግድ ባንክ", logo: "/pay/cbe.png" },
  { value: "Cash", label: "Cash", am: "ጥሬ ገንዘብ", logo: null },
] as const;
