/** One blog card: the cover photo on top, then the category, title, description and byline. */

import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";
import { type BlogSummary, blogImageSrc } from "@/lib/blog-types";
import b from "@/components/blog/blog.module.css";

// Dates are plain YYYY-MM-DD: read them as UTC so no reader sees the day before.
export const formatBlogDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

export function BlogCardMeta({ post }: { post: BlogSummary }) {
  return (
    <span className={b.meta}>
      <span>{formatBlogDate(post.publishDate)}</span>
      <span className={b.metaItem}>
        <Clock aria-hidden="true" />
        {post.readingTime}
      </span>
      <span className={b.read}>
        Read <ArrowRight aria-hidden="true" />
      </span>
    </span>
  );
}

// The photo is decoration here: the title beside it already names the link.
export function BlogCover({ post, eager }: { post: BlogSummary; eager?: boolean }) {
  return (
    <img src={blogImageSrc(post.cover)} alt="" width={1200} height={630} loading={eager ? "eager" : "lazy"} decoding="async" className={b.cover} />
  );
}

export default function BlogCard({ post, eager }: { post: BlogSummary; eager?: boolean }) {
  return (
    <Link href={`/resources/blogs/${post.slug}/`} className={b.card}>
      <BlogCover post={post} eager={eager} />
      <span className={b.cardBody}>
        <span className={b.tag}>{post.category}</span>
        <h3 className={b.cardTitle}>{post.title}</h3>
        <span className={b.cardText}>{post.metaDescription}</span>
        <BlogCardMeta post={post} />
      </span>
    </Link>
  );
}
