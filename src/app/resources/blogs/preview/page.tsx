import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import BlogPreview from "@/components/BlogPreview";
import { BLOG_API_URL } from "@/lib/blog-data";
import b from "@/components/blog/blog.module.css";

// Where the admin console's Preview button lands. Not linked or indexed.
export const metadata: Metadata = {
  title: "Post preview | Aurevia",
  robots: { index: false, follow: false },
};

export default function BlogPreviewPage() {
  return (
    <div className={b.page}>
      <Navbar />
      <main id="main-content" className={b.main}>
        <BlogPreview api={BLOG_API_URL} />
      </main>
      <Footer />
    </div>
  );
}
