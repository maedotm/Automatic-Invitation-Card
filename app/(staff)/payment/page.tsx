import type { Metadata } from "next";
import SaleForm from "./sale-form";

export const metadata: Metadata = { title: "Payments | Desalegn Ambaw Book Launch" };

// The page waits for the staff PIN check, so the instant navigation check does not apply.
export const instant = false;

export default function Page() {
  return <SaleForm />;
}
