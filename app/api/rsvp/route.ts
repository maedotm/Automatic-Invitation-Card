import { clean, cleanId, saveToSheet } from "../../lib/sheet";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const id = cleanId(body?.id);
  const name = clean(body?.name);
  const coming = body?.coming;

  if (!id || !name || typeof coming !== "boolean") {
    return Response.json({ ok: false }, { status: 400 });
  }

  return saveToSheet({ id, name, coming, downloaded: body?.downloaded === true });
}
