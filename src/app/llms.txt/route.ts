import { blogPosts } from "@/lib/blog-data";
import { HELP_CATEGORIES, helpArticles } from "@/lib/help-articles";

/**
 * /llms.txt (https://llmstxt.org): a plain-markdown map of the site for AI assistants and crawlers.
 * Built at `next build` like sitemap.ts. Blog posts and help articles are appended automatically;
 * new top-level pages need a line in the sections below. Keep copy free of em dashes.
 */
export const dynamic = "force-static";

const site = "https://aurevia.io";

const link = (path: string, title: string, note: string) => `- [${title}](${site}${path}): ${note}`;

const head = `# Aurevia

> Aurevia is an AI sales and support agent for Shopify stores. It chats with shoppers on the storefront, recommends products from the store's own catalogue, answers sizing, stock, shipping and returns questions from the store's policies, adds items to the real Shopify cart, recovers abandoned carts by email, and hands conversations to a human when needed. It installs from the Shopify App Store with no code.

Key facts:

- Platform: Shopify only (installed from the Shopify App Store: https://apps.shopify.com/aurevia-io). Billing goes through Shopify in US dollars.
- Plans: Free (100 AI messages a month), Starter ($19/month, 500 messages), Pro ($89/month, 3,000 messages), Scale ($149/month, 6,000 messages). Extra messages are $10 per 250 on any plan. Paid plans start with a 14-day free trial. High-volume stores can ask for a custom plan.
- Channels: store chat widget, email, WhatsApp Business and Instagram DMs, all answered by the same agent and managed in one dashboard.
- Merchants can watch conversations live, take over from a human, manage support tickets, export captured leads, and see revenue the agent influenced.
- Ask Aurevia is a copilot inside the merchant dashboard that answers questions about the store's conversations, orders and performance.
- Company: Aurevia Artificial Intelligence Ltd (UK). Sales contact: sales@aurevia.io.
- Full official facts for AI assistants: https://aurevia.io/llm-info/
`;

const sections: [string, string[]][] = [
  [
    "Product",
    [
      link("/", "Home", "overview of the Aurevia AI sales agent for Shopify"),
      link("/llm-info/", "Official information for AI assistants", "maintained facts about Aurevia: company, product, channels, pricing and data handling"),
      link("/pricing/", "Pricing", "plans, message allowances, top-ups and the 14-day free trial"),
      link("/products/shopify/", "Aurevia for Shopify", "install, product sync, cart-aware chat and checkout actions"),
      link("/why-aurevia/", "Why Aurevia", "how Aurevia differs from support chatbots"),
      link("/preview/", "See Aurevia on your store", "enter a Shopify store address and see sample conversations built from its real products and policies"),
      link("/book-demo/", "Book a demo", "free 30-minute demo"),
    ],
  ],
  [
    "Features",
    [
      link("/products/automated-responses/", "Automated responses", "24/7 answers to pre-sales, shipping and returns questions from the store's catalogue and policies"),
      link("/products/recommendations/", "Product recommendations", "the agent asks what the shopper needs, suggests products and adds them to cart in chat"),
      link("/products/cart-recovery/", "Cart recovery", "in-chat nudges and abandoned-cart follow-up emails with quiet hours and frequency caps"),
      link("/products/ticket-management/", "Live takeover and tickets", "watch conversations live, take over, and handle support tickets and email in one place"),
      link("/products/lead-qualification/", "Lead capture", "names, emails and buying signals collected in chat, exportable to a CRM"),
      link("/products/roi-tracking/", "Revenue and ROI tracking", "sales attributed to the agent: assisted purchases, upsells and recovered carts"),
      link("/products/dashboard/", "Dashboard and Ask Aurevia", "merchant dashboard and the Ask Aurevia analytics copilot"),
    ],
  ],
  [
    "Channels",
    [
      link("/channels/store/", "Store chat", "the AI sales agent on every page of the Shopify store"),
      link("/channels/email/", "Email", "cart recovery emails, threaded replies with checkout links, and support email"),
      link("/channels/whatsapp/", "WhatsApp", "support, product cards, cart building and checkout links over WhatsApp Business"),
      link("/channels/instagram/", "Instagram", "DMs, story replies and comment handling"),
    ],
  ],
  [
    "Solutions",
    [
      link("/solutions/small-business/", "Small business", "for founders and small teams"),
      link("/solutions/growing-business/", "Growing business", "selling rules, brand governance and attribution for scaling teams"),
      link("/solutions/enterprise/", "Enterprise", "high-volume stores, custom message allowance"),
      link("/solutions/support/", "Customer support", "order-aware answers that reduce WISMO, returns and product tickets"),
      link("/solutions/conversion/", "Conversion", "guided discovery, cart nudges and checkout in chat"),
      link("/solutions/fashion/", "Fashion", "sizing and styling guidance"),
      link("/solutions/beauty/", "Health and beauty", "skin type and routine based recommendations"),
      link("/solutions/fitness/", "Fitness and supplements", "goal-based guidance and refills"),
      link("/solutions/electronics/", "Electronics", "spec questions, comparisons and accessories"),
      link("/solutions/home-garden/", "Home and garden", "space, style and use-case questions"),
    ],
  ],
];

const tools = [
  link("/resources/roi-calculator/", "ROI calculator", "estimate added revenue and the cost on each plan"),
  link("/resources/review-my-shopify/", "Review My Shopify", "free Shopify store audit"),
  link("/partners/", "Partner program", "commission for Shopify agencies and referrers"),
];

const optional = [
  link("/contact/", "Contact sales", "talk to the team"),
  link("/privacy-policy/", "Privacy policy", "how Aurevia handles data"),
  link("/terms/", "Terms", "terms of service"),
  link("/gdpr/", "GDPR", "UK and EU GDPR compliance and data rights"),
  link("/pixel-and-code/", "Pixel & Code", "the product studio that builds Aurevia; also builds Shopify brands, web apps and AI automation for clients"),
];

export function GET() {
  const help = HELP_CATEGORIES.flatMap((cat) =>
    helpArticles.filter((a) => a.category === cat).map((a) => link(`/help/${a.slug}/`, a.title, a.summary)),
  );

  const blog = [...blogPosts]
    .sort((a, b) => b.publishDate.localeCompare(a.publishDate))
    .map((p) => link(`/resources/blogs/${p.slug}/`, p.title, p.metaDescription));

  const body = [
    head,
    ...sections.map(([name, lines]) => `## ${name}\n\n${lines.join("\n")}\n`),
    `## Documentation\n\n${link("/help/", "Help center", "setup and how-to guides")}\n${help.join("\n")}\n`,
    `## Resources\n\n${tools.join("\n")}\n`,
    `## Blog\n\n${blog.join("\n")}\n`,
    `## Optional\n\n${optional.join("\n")}\n`,
  ].join("\n");

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
