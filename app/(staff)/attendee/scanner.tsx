"use client";

import { useEffect, useRef, useState } from "react";
import Notice, { type NoticeData } from "../notice";
import css from "../staff.module.css";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Full-screen camera. Every card it sees is registered at once, and it stays open for the next guest. */
export default function Scanner({ onName, onClose }: { onName: (name: string) => Promise<NoticeData>; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [notice, setNotice] = useState<NoticeData | null>(null);
  const [saving, setSaving] = useState("");

  useEffect(() => {
    let active = true;
    let stream: MediaStream | undefined;
    dialog.current?.showModal();

    async function run() {
      if (!navigator.mediaDevices?.getUserMedia) {
        // Browsers only give the camera to https pages and localhost.
        setNotice({ kind: "bad", am: "ካሜራው በዚህ አድራሻ አይሠራም፤ ስሙን ይጻፉ።", en: "The camera needs a secure (https) address. Type the name instead." });
        return;
      }
      const [{ default: jsQR }, camera] = await Promise.all([
        import("jsqr"),
        navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } },
        }),
      ]);
      stream = camera;
      const view = video.current;
      if (!active || !view) return stop();
      view.srcObject = camera;
      await view.play();

      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      let last = "";
      let lastSeen = 0;

      while (active) {
        await wait(120);
        if (!active || !view.videoWidth) continue;
        // Read the middle of the picture, where the frame is drawn. The card's code is small, so keep the detail.
        const side = Math.round(Math.min(view.videoWidth, view.videoHeight) * 0.8);
        canvas.width = canvas.height = Math.min(side, 800);
        ctx.drawImage(view, (view.videoWidth - side) / 2, (view.videoHeight - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
        const code = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, { inversionAttempts: "dontInvert" });
        const text = code?.data.replace(/\s+/g, " ").trim().slice(0, 80);
        if (!text) continue;

        // A card still in front of the camera counts once.
        const now = Date.now();
        const repeated = text === last && now - lastSeen < 3000;
        last = text;
        lastSeen = now;
        if (repeated) continue;

        if (/^https?:|^www\./i.test(text)) {
          setNotice({ kind: "bad", am: "ይህ የድረ ገጹ QR ነው፤ ከታች በግራ ያለውን ትንሹን QR ስካን ያድርጉ።", en: "That is the website's code. Scan the small one at the bottom of the invitation page." });
          continue;
        }
        setNotice(null);
        setSaving(text);
        const result = await onName(text);
        if (!active) return;
        setSaving("");
        setNotice(result);
        navigator.vibrate?.(result.kind === "good" ? 120 : [80, 80, 80]);
        await wait(1500);
        lastSeen = Date.now();
        if (result.kind === "bad") last = ""; // holding the card there tries again
      }
    }

    function stop() {
      stream?.getTracks().forEach((t) => t.stop());
    }

    run().catch(() => {
      if (active) setNotice({ kind: "bad", am: "ካሜራው አልተከፈተም፤ ፈቃድ ይስጡ ወይም ስሙን ይጻፉ።", en: "The camera did not open. Allow camera access, or type the name instead." });
    });
    return () => {
      active = false;
      stop();
    };
  }, [onName]);

  return (
    <dialog ref={dialog} className={css.scanner} aria-label="Scan the card" onClose={onClose}>
      <video ref={video} className={css.video} muted playsInline />
      <div className={css.frame} aria-hidden="true" />
      <div className={css.scanTop}>
        <span lang="am">የካርዱን ትንሽ QR በክፈፉ ውስጥ ያድርጉ</span>
        <span lang="en">Hold the card’s small QR code in the frame</span>
      </div>
      <div className={css.scanBottom}>
        {saving && (
          <p className={css.saving} role="status">
            <strong>{saving}</strong> በመመዝገብ ላይ… Registering…
          </p>
        )}
        <Notice notice={notice} />
        <button type="button" className={`btn gold ${css.submit}`} onClick={() => dialog.current?.close()}>
          <span lang="am">ጨርስ</span>
          <span lang="en">Done</span>
        </button>
      </div>
    </dialog>
  );
}
