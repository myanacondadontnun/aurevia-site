import { SHOPIFY_RATING, SHOPIFY_REVIEW_COUNT } from "@/lib/reviews";

export const SITE_URL = "https://aurevia.io";

/** Absolute, trailing-slash URL for an internal path ("/products" -> "https://aurevia.io/products/"). */
export function absoluteUrl(path: string) {
  if (path === "/" || path === "") return `${SITE_URL}/`;
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${clean.endsWith("/") ? clean : `${clean}/`}`;
}

export interface Crumb {
  name: string;
  /** Internal path, e.g. "/products". */
  path: string;
}

export function breadcrumbJsonLd(crumbs: Crumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: absoluteUrl(c.path),
    })),
  };
}

/** Only pass questions that are visible on the page, with the same answer text. */
export function faqJsonLd(faqs: { question: string; answer: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: f.answer,
      },
    })),
  };
}

export const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: "Aurevia",
  legalName: "Aurevia Artificial Intelligence Ltd",
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/android-chrome-512x512.png`,
  sameAs: [
    "https://www.linkedin.com/company/aurevia-ai/",
    "https://www.instagram.com/aurevia_io",
    "https://www.facebook.com/profile.php?id=61571429595824",
    "https://apps.shopify.com/aurevia-io",
  ],
};

export const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  name: "Aurevia",
  url: `${SITE_URL}/`,
  publisher: { "@id": `${SITE_URL}/#organization` },
  inLanguage: "en",
};

/** The app itself, with its real plan prices (keep in sync with PLANS in app/pricing/page.tsx). The rating comes
 *  from the public Shopify App Store listing (SHOPIFY_RATING / SHOPIFY_REVIEW_COUNT in lib/reviews.ts). */
const plan = (name: string, price: number, messages: string) => ({
  "@type": "Offer",
  name,
  price: String(price),
  priceCurrency: "USD",
  description: messages,
  url: `${SITE_URL}/pricing/`,
});

export const softwareApplicationJsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "@id": `${SITE_URL}/#app`,
  name: "Aurevia",
  url: `${SITE_URL}/`,
  applicationCategory: "BusinessApplication",
  applicationSubCategory: "AI sales and support agent for Shopify",
  operatingSystem: "Web, Shopify",
  description:
    "An AI sales and support agent for Shopify stores: answers shoppers, recommends products, adds to the real cart and recovers abandoned carts across store chat, email, WhatsApp and Instagram.",
  installUrl: "https://apps.shopify.com/aurevia-io",
  publisher: { "@id": `${SITE_URL}/#organization` },
  aggregateRating: {
    "@type": "AggregateRating",
    ratingValue: SHOPIFY_RATING.toFixed(1),
    reviewCount: SHOPIFY_REVIEW_COUNT,
    bestRating: "5",
    worstRating: "1",
  },
  offers: [
    plan("Free", 0, "100 AI messages a month"),
    plan("Starter", 19, "500 AI messages a month, billed monthly"),
    plan("Pro", 89, "3,000 AI messages a month, billed monthly"),
    plan("Scale", 149, "6,000 AI messages a month, billed monthly"),
  ],
};
