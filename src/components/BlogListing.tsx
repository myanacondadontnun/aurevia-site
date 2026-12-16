"use client";

/**
 * /resources/blogs: a plain head, search and category pills, the Featured posts (the first as a wide card, the other
 * two below it), then every other post newest first, and one closing call to action. Searching or choosing a category
 * hides Featured and lists every match.
 */

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { SHOPIFY_APP_URL } from "@/lib/utils";
import type { BlogSummary } from "@/lib/blog-types";
import BlogCard, { BlogCardMeta, BlogCover } from "@/components/BlogCard";
import b from "@/components/blog/blog.module.css";

const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(" ");

export default function BlogListing({ posts, featured }: { posts: BlogSummary[]; featured: string[] }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const categories = [...new Set(posts.map((p) => p.category))];

  const filteredPosts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      if (activeCategory !== "All" && post.category !== activeCategory) return false;
      if (!query) return true;
      return (
        post.title.toLowerCase().includes(query) ||
        post.metaDescription.toLowerCase().includes(query) ||
        post.tags.some((tag) => tag.toLowerCase().includes(query)) ||
        post.category.toLowerCase().includes(query)
      );
    });
  }, [posts, searchQuery, activeCategory]);

  const browsing = activeCategory === "All" && !searchQuery.trim();
  const [lead, ...side] = browsing ? featured.flatMap((slug) => posts.find((p) => p.slug === slug) ?? []) : [];
  const rest = browsing ? filteredPosts.filter((p) => !featured.includes(p.slug)) : filteredPosts;

  return (
    <div className="container mx-auto max-w-6xl px-4 sm:px-6">
      <h1 className={b.title}>Blog</h1>
      <p className={b.lede}>Guides on AI sales, Shopify conversion and support, from what we learn building Aurevia.</p>

      <div className={b.tools}>
        <label className={b.search}>
          <span className="sr-only">Search articles</span>
          <Search aria-hidden="true" />
          <input
            type="search"
            placeholder="Search articles"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={b.searchInput}
          />
        </label>
        <div className={b.pills} role="group" aria-label="Filter by category">
          {["All", ...categories].map((cat) => (
            <button
              key={cat}
              type="button"
              aria-pressed={activeCategory === cat}
              onClick={() => setActiveCategory(cat)}
              className={cx(b.pill, activeCategory === cat && b.pillOn)}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {lead && (
        <section className={b.group} aria-labelledby="featured-heading">
          <h2 id="featured-heading" className={b.h2}>Featured</h2>
          <Link href={`/resources/blogs/${lead.slug}/`} className={b.featured}>
            <span className={b.featuredCover}>
              <BlogCover post={lead} eager />
            </span>
            <span className={b.featuredBody}>
              <span className={b.tag}>{lead.category}</span>
              <h3 className={b.featuredTitle}>{lead.title}</h3>
              <span className={b.featuredText}>{lead.metaDescription}</span>
              <BlogCardMeta post={lead} />
            </span>
          </Link>
          {side.length > 0 && (
            <div className={b.pair}>
              {side.map((post) => (
                <BlogCard key={post.slug} post={post} />
              ))}
            </div>
          )}
        </section>
      )}

      {(rest.length > 0 || !browsing) && (
        <section className={b.group} aria-labelledby="all-heading">
          <h2 id="all-heading" className={b.h2}>{browsing ? "All blogs" : activeCategory === "All" ? "Results" : activeCategory}</h2>
          {rest.length > 0 ? (
            <div className={b.grid}>
              {rest.map((post) => (
                <BlogCard key={post.slug} post={post} />
              ))}
            </div>
          ) : (
            <p className={b.empty} role="status">
              <b>No articles found</b>
              Try another search or category.
            </p>
          )}
        </section>
      )}

      <div className={b.cta}>
        <div>
          <h2 className={b.ctaTitle}>See it on your store</h2>
          <p className={b.ctaText}>Install from the Shopify App Store and try any paid plan free for 14 days.</p>
        </div>
        <div className={b.ctaButtons}>
          <a href={SHOPIFY_APP_URL} target="_blank" rel="noopener noreferrer" className={b.primary}>
            Start free trial <ArrowRight aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
