import type { Metadata } from "next";
import GuestForm from "./guest-form";

export const metadata: Metadata = { title: "Attendees | Desalegn Ambaw Book Launch" };

// The page waits for the staff PIN check, so the instant navigation check does not apply.
export const instant = false;

export default function Page() {
  return <GuestForm />;
}
