import net from "node:net";

// Node gives each address only 250 ms to connect, then gives up. Where IPv6 is unavailable
// and Google is slow to answer over IPv4, every attempt fails, so allow a few seconds.
net.setDefaultAutoSelectFamilyAttemptTimeout(5_000);

export const clean = (v: unknown) =>
  typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, 80) : "";

/** The id a browser makes for each entry, or "" if it is not valid. */
export const cleanId = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v : "");

/** Sends one entry to a Google script and returns its answer. Throws if it was not accepted. */
async function askScript(setting: "GOOGLE_SCRIPT_URL" | "ADMIN_SCRIPT_URL", entry: object) {
  const url = process.env[setting];
  if (!url) throw new Error(`${setting} is not set. See README.md.`);
  const res = await send(url, JSON.stringify(entry));
  if (res.url.includes("accounts.google.com")) {
    throw new Error(
      'Google asked for a sign-in. In Apps Script, Deploy > Manage deployments > Edit: set "Who has access" to "Anyone", choose New version, and Deploy.',
    );
  }
  // Apps Script answers 200 with an HTML page on failure, so check the JSON itself.
  const result = await res.json().catch(() => {
    throw new Error(`The script link did not answer with JSON (status ${res.status}). Check ${setting} ends in /exec.`);
  });
  if (result?.ok !== true) throw new Error(result?.error ?? "Sheet rejected the reply");
  return result;
}

/** The admin sheet, a separate Google Sheet that holds the staff users. */
export const askAdminSheet = (entry: object) => askScript("ADMIN_SCRIPT_URL", entry);

/** Saves one entry through the Google script and answers the browser. */
export async function saveToSheet(entry: object) {
  if (!process.env.GOOGLE_SCRIPT_URL) {
    console.error("GOOGLE_SCRIPT_URL is not set. See README.md.");
    return Response.json({ ok: false }, { status: 503 });
  }

  try {
    const result = await askScript("GOOGLE_SCRIPT_URL", entry);
    return Response.json({ ok: true, already: result.already === true, invited: result.invited === true, names: result.names });
  } catch (error) {
    console.error("Could not save to the sheet:", error);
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
