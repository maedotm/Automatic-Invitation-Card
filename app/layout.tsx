import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Noto_Serif_Ethiopic } from "next/font/google";
import "./globals.css";

const latin = Cormorant_Garamond({ variable: "--font-latin", subsets: ["latin"], weight: ["500", "600"] });
const ethiopic = Noto_Serif_Ethiopic({ variable: "--font-ethiopic", subsets: ["ethiopic"] });

// The site's address, used for the link preview image when the invitation is shared.
// SITE_URL overrides it; otherwise the live domain when built, and localhost while developing.
const siteUrl =
  process.env.SITE_URL ||
  (process.env.NODE_ENV === "production" ? "https://invitation.desalegnambaw.com" : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "የመጻሕፍት ምረቃ | Desalegn Ambaw Book Launch",
  description: "You are invited to the launch of three books by Desalegn Ambaw, PhD. Saturday, 16 January 2027, 1:30 PM, Mandela Hall, Addis Ababa University.",
  robots: { index: false },
};

export const viewport: Viewport = { themeColor: "#0c3f39" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="am" className={`${latin.variable} ${ethiopic.variable}`}>
      <body>{children}</body>
    </html>
  );
}
