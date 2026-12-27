import net from "node:net";

// Node gives each address only 250 ms to connect, then gives up. Where IPv6 is unavailable
// and Google is slow to answer over IPv4, every attempt fails, so allow a few seconds.
net.setDefaultAutoSelectFamilyAttemptTimeout(5_000);

const clean = (v: unknown) =>
  typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, 80) : "";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const id = typeof body?.id === "string" && /^[0-9a-f-]{36}$/i.test(body.id) ? body.id : "";
  const name = clean(body?.name);
  const coming = body?.coming;

  if (!id || !name || typeof coming !== "boolean") {
    return Response.json({ ok: false }, { status: 400 });
  }

  const url = process.env.GOOGLE_SCRIPT_URL;
  if (!url) {
    console.error("GOOGLE_SCRIPT_URL is not set. See README.md.");
    return Response.json({ ok: false }, { status: 503 });
  }

  const payload = JSON.stringify({ id, name, coming, downloaded: body?.downloaded === true });

  try {
    const res = await send(url, payload);
    if (res.url.includes("accounts.google.com")) {
      throw new Error(
        'Google asked for a sign-in. In Apps Script, Deploy > Manage deployments > Edit: set "Who has access" to "Anyone", choose New version, and Deploy.',
      );
    }
    // Apps Script answers 200 with an HTML page on failure, so check the JSON itself.
    const result = await res.json().catch(() => {
      throw new Error(`The script link did not answer with JSON (status ${res.status}). Check GOOGLE_SCRIPT_URL ends in /exec.`);
    });
    if (result?.ok !== true) throw new Error(result?.error ?? "Sheet rejected the reply");
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Could not save the reply to the sheet:", error);
    // While testing locally, the reason is shown in the browser's Network tab too.
    const detail =
      process.env.NODE_ENV === "development"
        ? `${error} ${JSON.stringify(error instanceof Error ? error.cause : null, ["code", "address", "message", "errors"])}`
        : undefined;
    return Response.json({ ok: false, detail }, { status: 502 });
  }
}

/** Posts to the sheet, trying again if the connection drops. Safe to repeat: the ID keeps one row per guest. */
async function send(url: string, payload: string, tries = 3): Promise<Response> {
  try {
    return await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      signal: AbortSignal.timeout(25_000),
    });
  } catch (error) {
    if (tries <= 1) throw error;
    await new Promise((r) => setTimeout(r, 500));
    return send(url, payload, tries - 1);
  }
}
