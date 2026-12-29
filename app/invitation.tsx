"use client";

import qrcode from "qrcode-generator";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";

type Reply = { id: string; name: string; coming: boolean; downloaded?: boolean };

const STORAGE_KEY = "book-launch-guest";
const INK = "#0f3d37";

// Where the name sits, in the card's own units: each page half is 360 x 504 points.
const NAME = { x: 124, y: 52, maxWidth: 190, size: 15 };

// The small QR code holding the guest's name, bottom left of the same page half, in line with the text above.
const NAME_QR = { x: 42, y: 464, size: 30 };

// Clickable areas on the back of the card, in % of the panel. Used on the page and in the PDF.
const LINKS = [
  {
    // The same address the printed QR code holds.
    url: "https://www.desalegnambaw.com/",
    label: "Open the QR code's link",
    box: { left: 40.7, top: 28.5, width: 31.8, height: 22.6 },
  },
  {
    url: "https://www.desalegnambaw.com/",
    label: "Open www.desalegnambaw.com",
    box: { left: 34, top: 62.5, width: 46, height: 6 },
  },
];

const fontFamily = () => getComputedStyle(document.body).fontFamily;

/** Shrinks long names so they always stay on the line. */
async function fitName(name: string) {
  const font = `600 100px ${fontFamily()}`;
  await document.fonts.load(font, name).catch(() => {});
  const ctx = document.createElement("canvas").getContext("2d")!;
  ctx.font = font;
  return Math.min(NAME.size, (NAME.maxWidth * 100) / ctx.measureText(name).width);
}

/** The guest's name as a QR code: an SVG path of dark squares on a grid of `count` x `count`. */
function nameQr(name: string) {
  const qr = qrcode(0, "L"); // smallest code that fits, so its squares stay as large as possible
  // One character per UTF-8 byte, so Amharic names scan correctly.
  qr.addData(String.fromCharCode(...new TextEncoder().encode(name)), "Byte");
  qr.make();
  const count = qr.getModuleCount();
  let path = "";
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (!qr.isDark(row, col)) continue;
      const start = col;
      while (col + 1 < count && qr.isDark(row, col + 1)) col++;
      const width = col + 1 - start;
      path += `M${start} ${row}h${width}v1h-${width}z`;
    }
  }
  return { path, count };
}

/** The original PDF card with the guest's name placed on its line and in a small QR code. */
async function makePdf(name: string) {
  const [{ PDFDocument, PDFName, PDFString, rgb }, original, size] = await Promise.all([
    import("pdf-lib"),
    fetch("/card/invitation.pdf").then((r) => {
      if (!r.ok) throw new Error("Card not found");
      return r.arrayBuffer();
    }),
    fitName(name),
  ]);

  // The browser draws the name, so Amharic and English both look right in the PDF.
  const scale = 8;
  const box = { width: NAME.maxWidth + 8, height: 30, baseline: 21 };
  const canvas = document.createElement("canvas");
  canvas.width = box.width * scale;
  canvas.height = box.height * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  ctx.font = `600 ${size}px ${fontFamily()}`;
  ctx.fillStyle = INK;
  ctx.fillText(name, 4, box.baseline);

  const pdf = await PDFDocument.load(original);
  const page = pdf.getPage(1);
  const image = await pdf.embedPng(canvas.toDataURL("image/png"));
  page.drawImage(image, {
    x: 360 + NAME.x - 4,
    y: page.getHeight() - NAME.y - (box.height - box.baseline),
    width: box.width,
    height: box.height,
  });

  const qr = nameQr(name);
  page.drawSvgPath(qr.path, {
    x: 360 + NAME_QR.x,
    y: page.getHeight() - NAME_QR.y,
    scale: NAME_QR.size / qr.count,
    color: rgb(0x0f / 255, 0x3d / 255, 0x37 / 255), // INK
  });

  // The QR code and web address are pictures in the PDF, so add clickable links over them.
  // The back of the card is the left half (360 x 504) of the first page; PDF y counts from the bottom.
  const back = pdf.getPage(0);
  const annots = LINKS.map(({ url, box: b }) => {
    const x = (b.left / 100) * 360;
    const top = (b.top / 100) * 504;
    const w = (b.width / 100) * 360;
    const h = (b.height / 100) * 504;
    const y = back.getHeight() - top - h;
    return pdf.context.register(
      pdf.context.obj({
        Type: "Annot",
        Subtype: "Link",
        Rect: [x, y, x + w, y + h],
        Border: [0, 0, 0],
        A: { Type: "Action", S: "URI", URI: PDFString.of(url) },
      }),
    );
  });
  back.node.set(PDFName.of("Annots"), pdf.context.obj(annots));

  return new Blob([(await pdf.save()) as BlobPart], { type: "application/pdf" });
}

async function downloadPdf(guest: Reply) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(await makePdf(guest.name));
  // e.g. "Invitation Card - Maedot Metsihet.pdf"; characters that files cannot hold are dropped.
  const safeName = guest.name.replace(/[\\/:*?"<>|]/g, "").trim();
  a.download = `Invitation Card - ${safeName || "Guest"}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  // Marks "Downloaded" in the sheet; the guest already has the card if this fails.
  fetch("/api/rsvp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...guest, downloaded: true }),
    keepalive: true,
  }).catch(() => {});
}

function Panel({ name, alt, children }: { name: string; alt: string; children?: React.ReactNode }) {
  return (
    <div className={`panel ${name}`}>
      {/* The original artwork is served untouched, so no image re-compression. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/card/${name}.webp`} width={1440} height={2016} alt={alt} />
      {children}
    </div>
  );
}

export default function Invitation() {
  const [reply, setReply] = useState<Reply | null>(null);
  const [size, setSize] = useState(0);
  const [open, setOpen] = useState(true);
  const [declined, setDeclined] = useState(false);
  const [name, setName] = useState("");
  const [sending, setSending] = useState<"yes" | "no" | null>(null);
  const [error, setError] = useState<"name" | "send" | "download" | null>(null);
  const [downloading, setDownloading] = useState(false);
  const inside = useRef<HTMLElement>(null);
  const firstField = useRef<HTMLInputElement>(null);
  const guestQr = useMemo(() => (reply?.coming ? nameQr(reply.name) : null), [reply]);

  // A guest who already replied on this device goes straight to their card.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as Reply | null;
      if (saved?.id && saved.name) {
        setReply(saved);
        setName(saved.name);
        setDeclined(!saved.coming);
        setOpen(!saved.coming);
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (!reply) return setSize(0);
    let current = true;
    fitName(reply.name).then((s) => current && setSize(s));
    return () => {
      current = false;
    };
  }, [reply]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
  }, [open]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const button = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const coming = button?.value !== "no";
    const guest = name.trim().replace(/\s+/g, " ");
    if (!guest) {
      setError("name");
      firstField.current?.focus();
      return;
    }
    setError(null);
    setSending(coming ? "yes" : "no");
    // A guest who already has this exact card is not sent it a second time.
    const hasCard = !!reply?.downloaded && reply.coming && reply.name === guest;
    const next: Reply = { id: reply?.id ?? newId(), name: guest, coming, downloaded: coming && hasCard };
    try {
      const res = await fetch("/api/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      if (!res.ok) throw new Error();
      save(next);
      setDeclined(!coming);
      if (!coming) return;
      setOpen(false);
      if (!hasCard) getCard(next);
      requestAnimationFrame(() => inside.current?.querySelector(".invite")?.scrollIntoView({ block: "start" }));
    } catch {
      setError("send");
    } finally {
      setSending(null);
    }
  }

  function save(next: Reply) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
    setReply(next);
  }

  /** Downloads the card; the button below is for a failed download or a second copy. */
  async function getCard(guest: Reply) {
    if (downloading) return;
    setError(null);
    setDownloading(true);
    try {
      await downloadPdf(guest);
      save({ ...guest, downloaded: true });
    } catch {
      setError("download");
    } finally {
      setDownloading(false);
    }
  }

  function anotherGuest() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
    setReply(null);
    setName("");
    setDeclined(false);
    setError(null);
    setOpen(true);
  }

  return (
    <>
      <main className={open ? "behind" : ""} inert={open}>
        <section className="spread outside">
          <Panel name="back" alt="Scan for the author's brochure. www.desalegnambaw.com">
            {LINKS.map(({ url, label, box: b }) => (
              <a
                key={label}
                className="hit"
                href={url}
                target="_blank"
                rel="noreferrer"
                aria-label={label}
                style={{ left: `${b.left}%`, top: `${b.top}%`, width: `${b.width}%`, height: `${b.height}%` }}
              />
            ))}
          </Panel>
          <Panel name="cover" alt="የመጻሕፍት ምረቃ የጥሪ ካርድ. Invitation. Three books, one author, one launch." />
        </section>

        <section className="spread inside" ref={inside}>
          <Panel name="author" alt="ደሳለኝ አምባው (ዶ/ር). Desalegn Ambaw, PhD. Building the Nation, የመሠረተ ልማት ፍትሃዊነት, መዝገበ ግእዝ." />
          <Panel name="invite" alt="You are cordially invited to the launch of three books by Desalegn Ambaw, PhD. Saturday, 16 January 2027 (ጥር 8 ቀን 2019 ዓ.ም.), 1:30 PM, Mandela Hall, Addis Ababa University.">
            <svg viewBox="0 0 360 504" className="names">
              {reply?.coming && size > 0 && (
                <text x={NAME.x} y={NAME.y} fontSize={size} fill={INK}>
                  {reply.name}
                </text>
              )}
              {guestQr && (
                <path
                  d={guestQr.path}
                  fill={INK}
                  shapeRendering="crispEdges"
                  transform={`translate(${NAME_QR.x} ${NAME_QR.y}) scale(${NAME_QR.size / guestQr.count})`}
                />
              )}
            </svg>
          </Panel>
        </section>

        {reply?.coming && (
          <section className="after">
            <p role="status">
              <span lang="am">እናመሰግናለን! በዕለቱ እንጠብቅዎታለን።</span>
              <span lang="en">Thank you! We look forward to seeing you.</span>
            </p>
            {reply.downloaded && !downloading && (
              <p className="note">ካርድዎ ወርዷል። Your card has been downloaded.</p>
            )}
            <div className="actions">
              <button className={`btn ${reply.downloaded ? "line" : "gold"}`} onClick={() => getCard(reply)} disabled={downloading}>
                {downloading ? (
                  <>
                    <span lang="am">በማውረድ ላይ…</span>
                    <span lang="en">Downloading…</span>
                  </>
                ) : reply.downloaded ? (
                  <>
                    <span lang="am">እንደገና ያውርዱ</span>
                    <span lang="en">Download again</span>
                  </>
                ) : (
                  <>
                    <span lang="am">ካርዱን ያውርዱ</span>
                    <span lang="en">Download PDF</span>
                  </>
                )}
              </button>
              <button className="btn line" onClick={() => setOpen(true)}>
                <span lang="am">መልስ ይቀይሩ</span>
                <span lang="en">Change reply</span>
              </button>
              <button className="btn line" onClick={anotherGuest}>
                <span lang="am">ሌላ እንግዳ</span>
                <span lang="en">Another guest</span>
              </button>
            </div>
            {error === "download" && <p role="alert">ካርዱ አልወረደም። The card could not be downloaded.</p>}
          </section>
        )}
      </main>

      {open && (
        <div className="overlay">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <div className="mosaic" />
            {declined ? (
              <div className="declined">
                <h1 id="modal-title">
                  <span lang="am">ስላሳወቁን እናመሰግናለን።</span>
                  <span lang="en">Thank you for letting us know.</span>
                </h1>
                <div className="choices">
                  <button className="btn outline" onClick={() => setDeclined(false)}>
                    <span lang="am">መልስ ይቀይሩ</span>
                    <span lang="en">Change reply</span>
                  </button>
                  <button className="btn outline" onClick={anotherGuest}>
                    <span lang="am">ሌላ እንግዳ</span>
                    <span lang="en">Another guest</span>
                  </button>
                </div>
              </div>
            ) : (
            <form onSubmit={submit} noValidate>
              <h1 id="modal-title">
                <span lang="am">በዶ/ር ደሳለኝ አምባው የመጻሕፍት ምረቃ ላይ ተጋብዘዋል</span>
                <span lang="en">You are invited to Desalegn Ambaw’s book launch</span>
              </h1>
              <label htmlFor="name">
                <span lang="am">እባክዎ ስምዎን ይጻፉ</span>
                <span lang="en">Write your name</span>
              </label>
              <input id="name" ref={firstField} maxLength={80} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={error === "name"} />

              <div className="error" role="alert">
                {error === "name" && "እባክዎ ስምዎን ያስገቡ። Please enter your name."}
                {error === "send" && "መልስዎ አልተላከም፣ እንደገና ይሞክሩ። Your reply was not sent. Please try again."}
              </div>

              {/* The buttons appear once the guest has written a name. */}
              {name.trim() && (
              <div className="choices appear">
                <button className="btn teal" value="yes" disabled={!!sending}>
                  <span lang="am">{sending === "yes" ? "በመላክ ላይ…" : "እመጣለሁ"}</span>
                  <span lang="en">{sending === "yes" ? "Sending…" : "I’m coming"}</span>
                </button>
                <button className="btn outline" value="no" disabled={!!sending}>
                  <span lang="am">{sending === "no" ? "በመላክ ላይ…" : "አልመጣም"}</span>
                  <span lang="en">{sending === "no" ? "Sending…" : "I’m not coming"}</span>
                </button>
              </div>
              )}
            </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}

// crypto.randomUUID only exists on https and localhost; this also works on a phone over Wi-Fi.
function newId() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
