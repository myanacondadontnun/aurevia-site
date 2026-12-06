import type { Metadata } from "next";

const title = "Pricing | Aurevia: Shopify AI Sales Agent";
const desc =
  "A free plan, then Starter $19, Pro $89 and Scale $149 a month, billed through Shopify. 14-day free trial on paid plans; extra messages $10 per 250.";

export const metadata: Metadata = {
  title,
  description: desc,
  alternates: { canonical: "/pricing" },
  openGraph: { images: ["/opengraph-image.png"], title, description: desc, url: "https://aurevia.io/pricing/" },
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
