import type { Metadata } from "next";
import Shell from "./shell";

export const metadata: Metadata = {
  description: "For the people working at the book launch.",
  robots: { index: false, follow: false },
};

export default function StaffLayout({ children }: LayoutProps<"/">) {
  return <Shell>{children}</Shell>;
}
