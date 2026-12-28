import type { Metadata } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import { isPreviewDeployment, pageMetadata, siteOrigin } from "@/lib/seo";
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

export const metadata: Metadata = {
  ...pageMetadata("/"),
  metadataBase: new URL(siteOrigin),
  applicationName: "PaidReply",
  category: "marketing",
  robots: {
    index: !isPreviewDeployment,
    follow: !isPreviewDeployment,
    googleBot: {
      index: !isPreviewDeployment,
      follow: !isPreviewDeployment,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.BING_SITE_VERIFICATION ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION } : undefined,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${albert.variable} ${alumni.variable} h-full antialiased`}>
      <head>
        <link rel="describedby" href="/llms.txt" type="text/plain" />
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground">
        {children}
        <Script id="google-tag-init" strategy="afterInteractive">
          {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());`}
        </Script>
        <Script
          id="google-tag-manager"
          src="https://www.googletagmanager.com/gtm.js?id=GTM-NT8ZJ49W"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
