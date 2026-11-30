import type { Metadata } from "next";
import { Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Tripzine — Intelligent Travel Albums & Editorial Monographs",
  description:
    "Transform raw travel memories into curated, museum-grade photo books. Intelligent duplicate elimination, quality grading, destination-aware design, and press-ready 300 DPI PDF export.",
  icons: {
    icon: "/tripzine-logo.png",
    apple: "/tripzine-logo.png",
  },
  keywords: [
    "travel album",
    "photo book designer",
    "editorial photobook",
    "intelligent photo curation",
    "print-ready PDF export",
    "travel memories",
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${cormorant.variable} ${plusJakarta.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#FBF9F5] text-[#191816] selection:bg-[#EAE0D5] selection:text-[#191816]">
        {children}
      </body>
    </html>
  );
}
