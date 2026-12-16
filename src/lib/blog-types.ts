/** Blog types and small helpers. Kept apart from blog-data.ts so browser code never bundles every article. */

export interface BlogFAQ {
  question: string;
  answer: string;
}

export interface BlogImage {
  id: string;
  ext: string;
  width: number;
  height: number;
  alt: string;
}

/** A piece of text: plain, bold, linked or both. */
export interface Run {
  text: string;
  bold?: boolean;
  href?: string;
}

export type BlogBlock =
  | { type: "h2"; text: Run[]; id?: string }
  | { type: "h3" | "p"; text: Run[] }
  | { type: "ul" | "ol"; items: Run[][] }
  | ({ type: "image" } & BlogImage)
  | { type: "table"; rows: Run[][][] }
  | { type: "cta"; title: string; text: string; label: string; href: string };

export interface BlogPost {
  slug: string;
  title: string;
  seoTitle: string;
  metaDescription: string;
  category: string;
  tags: string[];
  publishDate: string;
  updatedDate: string;
  readingTime: string;
  cover: BlogImage;
  blocks: BlogBlock[];
  faqs: BlogFAQ[];
  relatedSlugs: string[];
}

/** What a blog card shows: everything but the body, so the listing does not ship every article to the browser. */
export type BlogSummary = Omit<BlogPost, "blocks" | "faqs" | "relatedSlugs">;

export const blogImageSrc = (image: BlogImage) => `/blog-media/${image.id}.${image.ext}`;

export const plainText = (runs: Run[]) => runs.map((r) => r.text).join("").trim();
