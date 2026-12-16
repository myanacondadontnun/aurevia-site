/**
 * The blog's posts. They are written in the admin console's Blog tab; scripts/fetch-blog.mjs saves them to
 * blog-content.json before every build (see that file for where they come from when no backend is set).
 */
import type { BlogPost, BlogSummary } from "./blog-types";
import content from "./blog-content.json";

const { posts, featured, api } = content as unknown as { posts: BlogPost[]; featured: string[]; api: string };

/** Newest first. */
export const blogPosts: BlogPost[] = [...posts].sort((a, b) => b.publishDate.localeCompare(a.publishDate));
export const BLOG_API_URL = api;

export function getBlogBySlug(slug: string): BlogPost | undefined {
  return blogPosts.find((p) => p.slug === slug);
}

export function getAllSlugs(): string[] {
  return blogPosts.map((p) => p.slug);
}

export function summarize({ blocks: _blocks, faqs: _faqs, relatedSlugs: _related, ...post }: BlogPost): BlogSummary {
  return post;
}

/** The Featured posts in their chosen order; the newest post when none are chosen. */
export function getFeatured(): BlogPost[] {
  const chosen = featured.map(getBlogBySlug).filter((p): p is BlogPost => p !== undefined);
  return chosen.length > 0 ? chosen : blogPosts.slice(0, 1);
}

/** The post's own picks, then the newest posts in its category, then the newest of all: three in total. */
export function getRelatedPosts(slug: string): BlogPost[] {
  const post = getBlogBySlug(slug);
  if (!post) return [];
  const picks = post.relatedSlugs.map(getBlogBySlug).filter((p): p is BlogPost => p !== undefined);
  const others = blogPosts.filter((p) => p.slug !== slug);
  return [...new Set([...picks, ...others.filter((p) => p.category === post.category), ...others])].slice(0, Math.max(3, picks.length));
}
