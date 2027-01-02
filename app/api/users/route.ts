import { randomUUID } from "node:crypto";
import { PAGES } from "../../lib/pages";
import { hashPassword, readSession } from "../../lib/session";
import { askAdminSheet, clean } from "../../lib/sheet";

/** Creates a staff user. Only for the admin. */
export async function POST(request: Request) {
  if (!readSession("admin", request)) return Response.json({ ok: false }, { status: 401 });

  const body = await request.json().catch(() => null);
  const user = clean(body?.name);
  const password = typeof body?.password === "string" ? body.password : "";
  const pages = PAGES.filter((p) => Array.isArray(body?.pages) && body.pages.includes(p.path));
  if (!user || password.length < 4 || password.length > 100 || !pages.length) {
    return Response.json({ ok: false }, { status: 400 });
  }

  try {
    const result = await askAdminSheet({
      type: "user",
      entry: { id: randomUUID(), user, password: await hashPassword(password), access: pages.map((p) => p.path).join(", ") },
    });
    return Response.json({ ok: !result.exists }, { status: result.exists ? 409 : 200 });
  } catch (error) {
    console.error("Could not create the user:", error);
    return Response.json({ ok: false }, { status: 502 });
  }
}
