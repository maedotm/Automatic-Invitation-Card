import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Noto_Serif_Ethiopic } from "next/font/google";
import "./globals.css";

const latin = Cormorant_Garamond({ variable: "--font-latin", subsets: ["latin"], weight: ["500", "600"] });
const ethiopic = Noto_Serif_Ethiopic({ variable: "--font-ethiopic", subsets: ["ethiopic"] });

export const metadata: Metadata = {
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
