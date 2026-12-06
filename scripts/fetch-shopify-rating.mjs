// Runs at the start of every build (the "build" script runs it before `next build`). Reads the live rating and review count from the
// Shopify App Store listing's own structured data and writes src/lib/shopify-rating.json, which lib/reviews.ts
// imports. If the fetch fails or the data looks wrong, the committed JSON is left as it is, so a build never
// breaks and never shows an invented number.
import { readFile, writeFile } from "node:fs/promises";

const LISTING = "https://apps.shopify.com/aurevia-io";
const OUT = new URL("../src/lib/shopify-rating.json", import.meta.url);

async function main() {
  const current = JSON.parse(await readFile(OUT, "utf8"));
  let html;
  try {
    const res = await fetch(LISTING, {
      headers: { "User-Agent": "Mozilla/5.0 (aurevia.io build)" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    html = await res.text();
  } catch (err) {
    console.warn(`[shopify-rating] fetch failed (${err.message}); keeping ${current.rating} / ${current.count}`);
    return;
  }

  let rating;
  let count;
  for (const [, block] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      const data = JSON.parse(block);
      const agg = data?.aggregateRating;
      if (agg) {
        rating = Number(agg.ratingValue);
        count = Number(agg.ratingCount ?? agg.reviewCount);
        break;
      }
    } catch {
      // not the block we want
    }
  }

  if (!(rating >= 1 && rating <= 5) || !Number.isInteger(count) || count < 1) {
    console.warn(`[shopify-rating] no usable rating on the listing; keeping ${current.rating} / ${current.count}`);
    return;
  }
  if (rating === current.rating && count === current.count) {
    console.log(`[shopify-rating] unchanged: ${rating} from ${count} reviews`);
    return;
  }
  const next = { rating, count, checkedAt: new Date().toISOString().slice(0, 10) };
  await writeFile(OUT, `${JSON.stringify(next, null, 2)}\n`);
  console.log(`[shopify-rating] updated: ${current.rating} / ${current.count} -> ${rating} / ${count}`);
}

main().catch((err) => {
  // Never fail the build over a badge.
  console.warn(`[shopify-rating] ${err.message}`);
});
