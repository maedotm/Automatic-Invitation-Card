import { after } from "next/server";
import { readPages } from "../../lib/pages";
import { checkPassword, countWrongTry, forgetTries, sameText, startSession, tooManyTries, type Role } from "../../lib/session";
import { askAdminSheet, clean } from "../../lib/sheet";

// The admin's sign-in. ADMIN_USER and ADMIN_PASSWORD on the host replace these.
const ADMIN_USER = process.env.ADMIN_USER || "mae";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "1224";

const roleOf = (v: unknown): Role => (v === "admin" ? "admin" : "staff");

/** Signs in. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const role = roleOf(body?.role);
  const name = clean(body?.name);
  const password = typeof body?.password === "string" ? body.password.slice(0, 100) : "";
  if (!name || !password) return Response.json({ ok: false }, { status: 401 });

  const from = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "";
  const key = `${role}|${from}|${name.toLowerCase()}`;
  if (tooManyTries(key)) return Response.json({ ok: false }, { status: 429 });
  countWrongTry(key); // taken back below when the password is right

  if (role === "admin") {
    if (!sameText(name.toLowerCase(), ADMIN_USER.toLowerCase()) || !sameText(password, ADMIN_PASSWORD)) {
      return Response.json({ ok: false }, { status: 401 });
    }
    forgetTries(key);
    return Response.json({ user: ADMIN_USER, pages: [], token: startSession("admin", ADMIN_USER, []) });
  }

  let account;
  try {
    account = (await askAdminSheet({ type: "account", entry: { user: name } })).account;
  } catch (error) {
    forgetTries(key); // the sheet did not answer, so this was not a wrong password
    console.error("Could not look up the user:", error);
    return Response.json({ ok: false }, { status: 502 });
  }
  if (!(await checkPassword(password, String(account?.password ?? "")))) {
    return Response.json({ ok: false }, { status: 401 });
  }
  forgetTries(key);
  const user = String(account.name);
  const pages = readPages(account.access);
  // Writes SESSION TIME without keeping the person waiting.
  after(() => askAdminSheet({ type: "signedin", entry: { user } }).catch((e) => console.error("Could not save the session time:", e)));
  return Response.json({ user, pages, token: startSession("staff", user, pages) });
}
