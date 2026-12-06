import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import StorePreview from "@/components/preview/StorePreview";

const title = "See Aurevia on your store | Aurevia";
const desc =
  "Enter your Shopify store's address. Aurevia reads your products and policies, then shows you the conversations your shoppers would have.";

export const metadata: Metadata = {
  title,
  description: desc,
  alternates: { canonical: "/preview" },
  openGraph: { images: ["/opengraph-image.png"], title, description: desc, type: "website", url: "https://aurevia.io/preview/" },
};

export default function PreviewPage() {
  return (
    <div className="min-h-screen" style={{ background: "var(--au-paper)" }}>
      <Navbar />
      <main id="main-content">
        <StorePreview />
      </main>
      <Footer />
    </div>
  );
}
