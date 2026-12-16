// Runs after `next build`: adds the blog's 301s (changed and unpublished URLs) to the exported _redirects, ahead of
// the hand-written rules in public/_redirects.
import { readFile, writeFile } from "node:fs/promises";

const out = new URL("../out/_redirects", import.meta.url);
const { redirects } = JSON.parse(await readFile(new URL("../src/lib/blog-content.json", import.meta.url), "utf8"));
const safe = /^\/resources\/blogs\/([a-z0-9-]+\/)?$/;
const lines = redirects.flatMap(({ from, to }) => {
  if (!safe.test(from) || !safe.test(to) || from === to) throw new Error(`bad blog redirect: ${from} -> ${to}`);
  return [`${from.slice(0, -1)} ${to} 301`, `${from} ${to} 301`];
});
if (lines.length) {
  await writeFile(out, `# Blog URLs that moved (written by scripts/write-blog-redirects.mjs).\n${lines.join("\n")}\n\n${await readFile(out, "utf8")}`);
}
console.log(`[blog] ${redirects.length} redirects written`);
