import type { Metadata, Viewport } from "next";
import { DM_Sans, Fraunces, Geist } from "next/font/google";
import "./globals.css";
import ClientBody from "./ClientBody";
import AureviaWidgetLoader from "@/components/AureviaWidgetLoader";
import CookieConsent from "@/components/consent/CookieConsent";
import JsonLd from "@/components/JsonLd";
import { organizationJsonLd, websiteJsonLd } from "@/lib/schema";

// Site-wide type system is two families: Fraunces (display) and DM Sans
// (everything else). Both are self-hosted by next/font: downloaded at build time
// and served from /_next/static, so there is no render-blocking request to
// fonts.googleapis.com, and the size-adjusted fallbacks keep text from shifting
// when the web fonts swap in. Exposed as CSS variables for Tailwind and globals.css.
const sans = DM_Sans({
  subsets: ["latin"],
  axes: ["opsz"],
  display: "swap",
  variable: "--font-sans",
});

// Geist is the merchant dashboard's own UI font. Only the home page's dashboard replicas use it,
// so it isn't preloaded on every page.
const geist = Geist({
  subsets: ["latin"],
  display: "swap",
  preload: false,
  variable: "--font-geist",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz"],
  display: "swap",
  variable: "--font-fraunces",
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: "Aurevia | Shopify AI Sales Agent: Convert Visitors 24/7",
  description:
    "Aurevia is an AI sales agent for Shopify: instant answers for shoppers, on-brand product picks and 24/7 abandoned-cart recovery. No scripts, no code.",
  keywords: [
    "Shopify AI sales agent",
    "Shopify chatbot",
    "AI shopping assistant",
    "Shopify cart recovery",
    "ecommerce conversion AI",
    "Shopify product recommendations",
    "24/7 sales assistant",
    "Shopify automation",
    "AI customer support Shopify",
  ],
  authors: [{ name: "Aurevia", url: "https://aurevia.io" }],
  creator: "Aurevia",
  publisher: "Aurevia",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL("https://aurevia.io"),
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://aurevia.io",
    title: "Aurevia | Shopify AI Sales Agent: Convert Visitors 24/7",
    description:
      "Turn traffic into revenue with an AI sales agent for Shopify that sells like your best associate: Q&A, guided buying, and always-on cart recovery trained on your brand.",
    siteName: "Aurevia",
    images: [
      {
        url: "/opengraph-image.png",
        width: 1200,
        height: 630,
        alt: "Aurevia, the AI sales agent for Shopify stores",
        type: "image/png",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Aurevia | Shopify AI Sales Agent: Convert Visitors 24/7",
    description:
      "An AI sales agent for Shopify: answers shoppers, recommends products, and recovers carts 24/7, trained on your store without code.",
    images: ["/opengraph-image.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${sans.variable} ${fraunces.variable} ${geist.variable}`}>
      <head>
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <link rel="icon" type="image/x-icon" sizes="any" href="/favicon.ico" />
        <link rel="shortcut icon" type="image/x-icon" href="/favicon.ico" />
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
        <link rel="manifest" href="/site.webmanifest" />

        {/* Google Analytics, the Meta Pixel and Apollo load from <CookieConsent /> once the visitor accepts. */}
      </head>
      <body suppressHydrationWarning className="antialiased">
        <JsonLd data={organizationJsonLd} />
        <JsonLd data={websiteJsonLd} />
        <ClientBody>{children}</ClientBody>
        <AureviaWidgetLoader />
        <CookieConsent />
      </body>
    </html>
  );
}
