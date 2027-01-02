import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { PagePath } from "./pages";

export type Role = "staff" | "admin";
export type Session = { role: Role; user: string; pages: PagePath[]; expires: number };

const HOURS = 12;

// The script URL is already a secret only the server knows, so sessions are signed with a key made from it.
function sign(data: string) {
  const secret = process.env.GOOGLE_SCRIPT_URL;
  if (!secret) throw new Error("GOOGLE_SCRIPT_URL is not set. See README.md.");
  return createHmac("sha256", `session:${secret}`).update(data).digest("base64url");
}

export function sameText(a: string, b: string) {
  const hash = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(hash(a), hash(b));
}

/** A signed pass the page keeps in memory only, so reopening the page asks for the password again. */
export function startSession(role: Role, user: string, pages: PagePath[]) {
  const session: Session = { role, user, pages, expires: Date.now() + HOURS * 3_600_000 };
  const data = Buffer.from(JSON.stringify(session)).toString("base64url");
  return `${data}.${sign(data)}`;
}

/** Who sent this request, or null. Staff and admin are separate, so one never counts as the other. */
export function readSession(role: Role, request: Request): Session | null {
  const [data, signature] = (request.headers.get("authorization") ?? "").replace(/^Bearer /, "").split(".");
  if (!data || !signature || !sameText(signature, sign(data))) return null;
  const session = JSON.parse(Buffer.from(data, "base64url").toString()) as Session;
  return session.role === role && session.expires > Date.now() ? session : null;
}

// Passwords are kept scrambled, so people who can open the sheet cannot read them.
const derive = promisify(scrypt) as (password: string, salt: string, length: number) => Promise<Buffer>;

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `scrypt:${salt}:${(await derive(password, salt, 32)).toString("hex")}`;
}

export async function checkPassword(password: string, stored: string) {
  const [kind, salt, hash] = stored.split(":");
  const actual = (await derive(password, salt || "none", 32)).toString("hex");
  return kind === "scrypt" && !!salt && !!hash && sameText(actual, hash);
}

// Slows down guessing: after 5 wrong tries, a name is paused for 5 minutes on that connection.
const tries = new Map<string, { count: number; until: number }>();

export function tooManyTries(key: string) {
  const entry = tries.get(key);
  if (entry && entry.until < Date.now()) tries.delete(key);
  return (tries.get(key)?.count ?? 0) >= 5;
}

export function countWrongTry(key: string) {
  if (tries.size > 5000) tries.clear();
  tries.set(key, { count: (tries.get(key)?.count ?? 0) + 1, until: Date.now() + 5 * 60_000 });
}

export const forgetTries = (key: string) => tries.delete(key);
