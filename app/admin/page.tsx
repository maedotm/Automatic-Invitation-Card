import type { Metadata } from "next";
import Admin from "./admin";

export const metadata: Metadata = {
  title: "Admin | Desalegn Ambaw Book Launch",
  description: "Create users for the staff pages.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <Admin />;
}
