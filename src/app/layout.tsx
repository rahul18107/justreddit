import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const albert = localFont({
  src: [
    { path: "./fonts/AlbertSans-Variable.woff2", weight: "100 900", style: "normal" },
    { path: "./fonts/AlbertSans-Italic-Variable.woff2", weight: "100 900", style: "italic" },
  ],
  variable: "--font-albert-sans",
  display: "swap",
});

const alumni = localFont({
  src: "./fonts/AlumniSans-Variable.woff2",
  variable: "--font-alumni-sans",
  weight: "100 900",
  style: "normal",
  display: "swap",
});

const description =
  "Fund a brief, and vetted Reddit creators answer existing threads from their own accounts, with every paid partnership disclosed. $50 for 2 placements.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: "PaidReply — Reddit marketplace for brands & creators",
  description,
  openGraph: {
    title: "PaidReply — Reddit marketplace for brands & creators",
    description,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "PaidReply — Reddit marketplace for brands & creators",
    description,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${albert.variable} ${alumni.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-background text-foreground">{children}</body>
    </html>
  );
}
