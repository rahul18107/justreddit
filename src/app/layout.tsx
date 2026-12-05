import type { Metadata } from "next";
import { Instrument_Serif, Outfit } from "next/font/google";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

const instrument = Instrument_Serif({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

const description =
  "Fund a brief, and vetted Reddit creators answer existing threads from their own accounts, with every paid partnership disclosed. $50 for 2 placements.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: "JustReddit — Reddit marketplace for brands & creators",
  description,
  openGraph: {
    title: "JustReddit — Reddit marketplace for brands & creators",
    description,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "JustReddit — Reddit marketplace for brands & creators",
    description,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${outfit.variable} ${instrument.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-background text-foreground">{children}</body>
    </html>
  );
}
