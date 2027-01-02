import css from "./staff.module.css";

export type NoticeData = { kind: "good" | "warn" | "bad"; am: string; en: string; name?: string };

/** Says what happened to the last entry. */
export default function Notice({ notice }: { notice: NoticeData | null }) {
  return (
    <div role="status" aria-live="polite">
      {notice && (
        <div className={`${css.notice} ${css[notice.kind]}`}>
          <span className={css.mark} aria-hidden="true">{notice.kind === "good" ? "✓" : "!"}</span>
          <div>
            {notice.name && <strong>{notice.name}</strong>}
            <span lang="am">{notice.am}</span>
            <span lang="en">{notice.en}</span>
          </div>
        </div>
      )}
    </div>
  );
}
