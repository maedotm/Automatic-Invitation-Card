import { PAYMENTS } from "../../lib/payments";
import { readSession } from "../../lib/session";
import { clean, cleanId, saveToSheet } from "../../lib/sheet";

/** Saves what the staff pages send: guests who arrived and books sold, with the user who entered them. */
export async function POST(request: Request) {
  const session = readSession("staff", request);
  if (!session) return Response.json({ ok: false }, { status: 401 });
  const { user, pages } = session;
  const body = await request.json().catch(() => null);

  // The names guests gave when they answered the invitation, for the list under the name field.
  if (body?.type === "invited" && pages.length) return saveToSheet({ type: "invited" });

  const page = body?.type === "guest" ? "/attendee" : body?.type === "book" ? "/payment" : null;
  if (!page) return Response.json({ ok: false }, { status: 400 });
  if (!pages.includes(page)) return Response.json({ ok: false }, { status: 403 });

  const id = cleanId(body.id);
  const name = clean(body.name);
  if (!id || !name) return Response.json({ ok: false }, { status: 400 });

  // Details go inside `entry`, so a sheet still on the older script refuses them
  // instead of saving them among the invitation replies.
  if (page === "/attendee") return saveToSheet({ type: "guest", entry: { id, name, user } });

  const payment = PAYMENTS.find((p) => p.value === body.payment)?.value;
  const amount = typeof body.amount === "number" ? Math.round(body.amount * 100) / 100 : 0;
  if (!payment || !(amount > 0 && amount <= 10_000_000)) return Response.json({ ok: false }, { status: 400 });
  return saveToSheet({ type: "book", entry: { id, name, payment, amount, user } });
}
