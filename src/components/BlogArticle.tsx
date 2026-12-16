/**
 * One blog post: a back link to the blog, the category, title, byline and cover photo, then the article in a readable column
 * (~44rem) with an on-this-page rail on wide screens, the questions, the author card, one call to action and related
 * posts (design.md type, cards and pills).
 */

import { Fragment } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Calendar, Clock } from "lucide-react";
import { type BlogBlock, type BlogImage, type BlogPost, type BlogSummary, type Run, blogImageSrc, plainText } from "@/lib/blog-types";
import BlogCard, { formatBlogDate } from "@/components/BlogCard";
import { SHOPIFY_APP_URL } from "@/lib/utils";
import b from "@/components/blog/blog.module.css";

type ImageSrc = (image: BlogImage) => string;
type Section = { id: string; title?: Run[]; blocks: BlogBlock[] };

const slugify = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** The body split at its H2s: one anchored section each, with the text before the first H2 as an untitled one. */
function toSections(blocks: BlogBlock[]): Section[] {
  const sections: Section[] = [];
  const used = new Set(["faqs", "about-the-author", "main-content", "related-heading"]);
  for (const block of blocks) {
    if (block.type === "h2") {
      const base = block.id || slugify(plainText(block.text)) || "section";
      let id = base;
      for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
      used.add(id);
      sections.push({ id, title: block.text, blocks: [] });
    } else {
      if (sections.length === 0) sections.push({ id: "intro", blocks: [] });
      sections[sections.length - 1].blocks.push(block);
    }
  }
  return sections;
}

function Text({ runs }: { runs: Run[] }) {
  return runs.map((run, i) => {
    const text = run.bold ? <strong>{run.text}</strong> : run.text;
    // Links to other sites open in a new tab; a plain <a> also covers the Pixel & Code pages, which need a full load.
    if (!run.href) return <Fragment key={i}>{text}</Fragment>;
    const external = /^https?:/i.test(run.href) && !/^https?:\/\/(www\.)?aurevia\.io(\/|$)/i.test(run.href);
    return (
      <a key={i} href={run.href} className={b.textLink} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
        {text}
      </a>
    );
  });
}

function Block({ block, imageSrc }: { block: BlogBlock; imageSrc: ImageSrc }) {
  switch (block.type) {
    case "h3":
      return <h3 className={b.subTitle}><Text runs={block.text} /></h3>;
    case "p":
      return <p className={b.para}><Text runs={block.text} /></p>;
    case "ul":
    case "ol": {
      const List = block.type;
      return (
        <List className={block.type === "ul" ? b.list : b.olist}>
          {block.items.map((item, i) => (
            <li key={i}><Text runs={item} /></li>
          ))}
        </List>
      );
    }
    case "image":
      return <img src={imageSrc(block)} alt={block.alt} width={block.width} height={block.height} loading="lazy" decoding="async" className={b.photo} />;
    case "table":
      return (
        <div className={b.tableWrap} tabIndex={0} role="region" aria-label="Table">
          <table className={b.table}>
            <thead>
              <tr>{block.rows[0].map((cell, i) => <th key={i} scope="col"><Text runs={cell} /></th>)}</tr>
            </thead>
            <tbody>
              {block.rows.slice(1).map((row, r) => (
                <tr key={r}>{row.map((cell, i) => <td key={i}><Text runs={cell} /></td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "cta":
      return (
        <aside className={b.inlineCta}>
          <p className={b.ctaTitle}>{block.title}</p>
          {block.text && <p className={b.ctaText}>{block.text}</p>}
          <a href={block.href} className={b.primary}>
            {block.label} <ArrowRight aria-hidden="true" />
          </a>
        </aside>
      );
    default:
      return null;
  }
}

function SectionBlock({ section, imageSrc }: { section: Section; imageSrc: ImageSrc }) {
  return (
    <section id={section.id} className={b.section}>
      {section.title && <h2 className={b.sectionTitle}><Text runs={section.title} /></h2>}
      {section.blocks.map((block, i) => (
        <Block key={i} block={block} imageSrc={imageSrc} />
      ))}
    </section>
  );
}

function TableOfContents({ sections, hasFaqs }: { sections: Section[]; hasFaqs: boolean }) {
  const tocSections = sections.filter((s) => s.title);
  if (tocSections.length === 0) return null;
  return (
    <nav aria-label="On this page" className={b.toc}>
      <span className={b.label}>On this page</span>
      <ul className={b.tocList}>
        {tocSections.map((s) => (
          <li key={s.id}>
            <a href={`#${s.id}`}>{plainText(s.title ?? [])}</a>
          </li>
        ))}
        {hasFaqs && (
          <li>
            <a href="#faqs">Questions</a>
          </li>
        )}
      </ul>
    </nav>
  );
}

function RelatedPosts({ posts }: { posts: BlogSummary[] }) {
  if (posts.length === 0) return null;
  return (
    <section className={b.related} aria-labelledby="related-heading">
      <h2 id="related-heading" className={b.h2}>Related articles</h2>
      <div className={b.grid}>
        {posts.map((post) => (
          <BlogCard key={post.slug} post={post} />
        ))}
      </div>
    </section>
  );
}

// Who is behind the blog. Bios are the same facts as /pixel-and-code/about; keep
// them in step. Posts are credited to the team; the founders are named so readers
// (and search engines) can see who stands behind the advice.
const AUTHORS = [
  {
    name: "Kishal Mandal",
    role: "Co-founder & CTO",
    photo: "/pixel-and-code/assets/headshots/kishal.webp",
    bio: "Builds production AI systems, with 5+ years across AI and full-stack engineering. Kaggle Notebooks Master and published AI researcher.",
  },
  {
    name: "Ritwik Mandal",
    role: "Co-founder & CEO",
    photo: "/pixel-and-code/assets/headshots/ritwik.webp",
    bio: "MSc in Operations, Project & Supply Chain Management from the University of Manchester. Takes Aurevia's demo calls with Shopify merchants.",
  },
];

function AuthorBox() {
  return (
    <section id="about-the-author" aria-labelledby="about-the-author-heading" className={b.author}>
      <h2 id="about-the-author-heading" className={b.label}>About the author</h2>
      <p className={b.authorName}>The Aurevia team</p>
      <p className={b.authorText}>
        Aurevia is an AI sales agent for Shopify stores, built and run by its two founders. We write about what we
        learn building it for Shopify merchants.
      </p>
      <ul className={b.people}>
        {AUTHORS.map((a) => (
          <li key={a.name} className={b.person}>
            <img src={a.photo} alt={a.name} width={44} height={44} loading="lazy" />
            <div>
              <p className={b.personName}>{a.name}</p>
              <p className={b.personRole}>{a.role}</p>
              <p className={b.personBio}>{a.bio}</p>
            </div>
          </li>
        ))}
      </ul>
      {/* Plain <a>: /pixel-and-code is a self-contained section that needs a full page load. */}
      <a href="/pixel-and-code/about/" className={b.link}>
        Meet the team <ArrowRight aria-hidden="true" />
      </a>
    </section>
  );
}

export default function BlogArticle({ post, related = [], imageSrc = blogImageSrc }: { post: BlogPost; related?: BlogSummary[]; imageSrc?: ImageSrc }) {
  const sections = toSections(post.blocks);

  return (
    <div className="container mx-auto max-w-6xl px-4 sm:px-6">
      <Link href="/resources/blogs/" className={b.back}>
        <ArrowLeft aria-hidden="true" /> Blog
      </Link>

      <header className={b.postHead}>
        <span className={b.tag}>{post.category}</span>
        <h1 className={b.postTitle}>{post.title}</h1>
        <div className={b.byline}>
          <a href="#about-the-author">By the Aurevia team</a>
          <span className={b.metaItem}>
            <Calendar aria-hidden="true" />
            {formatBlogDate(post.publishDate)}
          </span>
          <span className={b.metaItem}>
            <Clock aria-hidden="true" />
            {post.readingTime}
          </span>
          {post.updatedDate !== post.publishDate && <span>Updated {formatBlogDate(post.updatedDate)}</span>}
        </div>
      </header>

      {post.cover && (
        <img src={imageSrc(post.cover)} alt={post.cover.alt} width={1200} height={630} fetchPriority="high" className={b.postCover} />
      )}

      <div className={b.layout}>
        <article className={b.article}>
          {sections.map((section) => (
            <SectionBlock key={section.id} section={section} imageSrc={imageSrc} />
          ))}

          {post.faqs.length > 0 && (
            <section id="faqs" className={b.faqs}>
              <h2 className={b.sectionTitle}>Frequently asked questions</h2>
              <div className={b.faqList}>
                {post.faqs.map((faq) => (
                  <details key={faq.question} className={b.faqItem}>
                    <summary className={b.faqQ}>
                      {faq.question}
                      <span className={b.faqIcon} aria-hidden="true" />
                    </summary>
                    <p className={b.faqA}>{faq.answer}</p>
                  </details>
                ))}
              </div>
            </section>
          )}

          <AuthorBox />

          <div className={b.cta} style={{ marginTop: 32 }}>
            <div>
              <h2 className={b.ctaTitle}>Put this into practice</h2>
              <p className={b.ctaText}>
                Aurevia answers shoppers, recommends products and recovers carts on your Shopify store, 24/7.
              </p>
            </div>
            <div className={b.ctaButtons}>
              <a href={SHOPIFY_APP_URL} target="_blank" rel="noopener noreferrer" className={b.primary}>
                Start free trial <ArrowRight aria-hidden="true" />
              </a>
            </div>
          </div>
        </article>

        <TableOfContents sections={sections} hasFaqs={post.faqs.length > 0} />
      </div>

      <RelatedPosts posts={related} />
    </div>
  );
}
