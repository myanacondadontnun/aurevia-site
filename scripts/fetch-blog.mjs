// Gets the blog for this build (runs before `next dev` and `next build`). Writes, all git-ignored:
//   src/lib/blog-content.json   every published post; lib/blog-data.ts reads it
//   public/blog-media/          the posts' photos, served from this site
//   public/blog-version.json    which revision this build holds; the admin console reads it back
//
// BLOG_API_URL set (https://api.aurevia.io): the posts come from the admin console's Blog tab, and anything
// wrong stops the build, so the live site stays as it is instead of losing posts.
// BLOG_API_URL not set: the posts come from content/blog, the copy committed when the blog moved out of the code.
import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";

const API = (process.env.BLOG_API_URL || "").replace(/\/+$/, "");
const root = new URL("../", import.meta.url);
const media = new URL("public/blog-media/", root);
const local = new URL("content/blog/", root);

async function get(path) {
  let last;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(`${API}${path}`, {
        headers: { "User-Agent": "Mozilla/5.0 (aurevia.io build)" },
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res;
    } catch (err) {
      last = err;
      await new Promise((r) => setTimeout(r, attempt * 1500));
    }
  }
  throw new Error(`${path}: ${last.message}`);
}

function check(feed) {
  if (!Array.isArray(feed?.posts) || feed.posts.length === 0) throw new Error("the blog has no posts");
  for (const post of feed.posts) {
    for (const key of ["slug", "title", "metaDescription", "category", "publishDate", "cover"]) {
      if (!post[key]) throw new Error(`post ${post.slug || "?"} has no ${key}`);
    }
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(post.slug)) throw new Error(`bad URL: ${post.slug}`);
    if (!Array.isArray(post.blocks) || post.blocks.length === 0) throw new Error(`post ${post.slug} is empty`);
  }
}

const feed = API ? await (await get("/api/blog/feed/")).json() : JSON.parse(await readFile(new URL("posts.json", local), "utf8"));
check(feed);

const photos = new Set(feed.posts.flatMap((p) => [p.cover, ...p.blocks.filter((b) => b.type === "image")]).map((i) => `${i.id}.${i.ext}`));
await rm(media, { recursive: true, force: true });
await mkdir(media, { recursive: true });
for (const name of photos) {
  if (!/^[a-z0-9-]+\.(jpg|png)$/.test(name)) throw new Error(`bad photo name: ${name}`);
  if (API) await writeFile(new URL(name, media), Buffer.from(await (await get(`/api/blog/media/${name}`)).arrayBuffer()));
  else await copyFile(new URL(`covers/${name}`, local), new URL(name, media));
}

await writeFile(new URL("src/lib/blog-content.json", root), JSON.stringify({ ...feed, api: API }));
await writeFile(new URL("public/blog-version.json", root), JSON.stringify({ revision: feed.revision }));
console.log(`[blog] ${feed.posts.length} posts, ${photos.size} photos, ${feed.redirects.length} redirects from ${API || "content/blog (BLOG_API_URL is not set)"}`);
