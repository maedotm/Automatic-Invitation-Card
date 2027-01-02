/** The pages a staff user can be given. */
export const PAGES = [
  { path: "/attendee", am: "የእንግዶች ምዝገባ", en: "Attendee registration" },
  { path: "/payment", am: "የመጽሐፍ ክፍያ", en: "Book payment" },
] as const;

export type PagePath = (typeof PAGES)[number]["path"];

/** Reads the sheet's "Access page URL" cell, such as "/attendee, /payment". Full addresses work too. */
export const readPages = (cell: unknown): PagePath[] =>
  PAGES.map((p) => p.path).filter((path) => new RegExp(`${path}(?![\\w-])`, "i").test(String(cell ?? "")));
