import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import BlogListing from "@/components/BlogListing";
import { blogPosts, getFeatured, summarize } from "@/lib/blog-data";
import JsonLd from "@/components/JsonLd";
import { breadcrumbJsonLd } from "@/lib/schema";
import b from "@/components/blog/blog.module.css";

export const metadata: Metadata = {
  title: "Shopify Growth and AI Sales Blog | Aurevia",
  description:
    "Research-backed guides on AI sales, Shopify optimisation, checkout abandonment, and e-commerce growth strategies.",
  alternates: {
    canonical: "/resources/blogs",
  },
  openGraph: { images: ["/opengraph-image.png"],
    title: "Blog | Aurevia",
    description:
      "Research-backed guides on AI sales, Shopify optimisation, and e-commerce growth.",
    url: "https://aurevia.io/resources/blogs",
  },
};

export default function BlogsPage() {
  return (
    <div className={b.page}>
      <Navbar />
      <JsonLd data={breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Resources", path: "/resources" }, { name: "Blog", path: "/resources/blogs" }])} />
      <main id="main-content" className={b.main}>
        <BlogListing posts={blogPosts.map(summarize)} featured={getFeatured().map((p) => p.slug)} />
      </main>
      <Footer />
    </div>
  );
}
