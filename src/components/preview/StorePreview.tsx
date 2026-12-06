"use client";

/* "See Aurevia on your store": enter a Shopify URL, watch Aurevia read it, leave a name and email, then
   play four conversations written from that store's own products and policies.
   Backend: AureviaApp/store_preview (start, status, lead, result). The site is a static export, so one
   page holds every state and the shareable link is /preview/?id=<id>. */

import { useCallback, useEffect, useRef, useState } from "react";
import h from "@/components/home/hero.module.css";
import HeroWatermark from "@/components/home/HeroWatermark";
import { Bot, Cards, Tracking, User, WidgetWindow, type CardProduct } from "@/components/home/Widget";
import { InstagramChat, WhatsAppChat, type ThreadMessage } from "@/components/home/ChannelThreads";
import { CALENDLY_URL } from "@/components/BookDemo";
import { trackFunnel } from "@/lib/analytics";
import s from "./preview.module.css";

const API = (process.env.NEXT_PUBLIC_AUREVIA_API_URL || "https://api.aurevia.io").replace(/\/$/, "");
// Cloudflare Turnstile site key (public), registered for aurevia.io and its subdomains. Only used on
// those hosts, so local and preview builds are not blocked by a key that does not cover them.
const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "0x4AAAAAAGhd0cq58eiDJvhK";
const turnstileKey = () =>
  typeof window !== "undefined" && /(^|\.)aurevia\.io$/.test(window.location.hostname) ? TURNSTILE_SITE_KEY : "";
const INSTALL_URL = "https://apps.shopify.com/aurevia";
const GATE_AFTER_MS = 25_000;
const LEAD_KEY = "aurevia_preview_lead";
const POLL_MS = 2_000;

type Teaser = {
  domain?: string;
  brand_name?: string;
  brand_line?: string;
  products_found?: number;
  collections_found?: number;
  policies?: string[];
  screenshot?: string | null;
  shot_status?: string | null;
};
type Status = {
  id: string;
  status: "running" | "ready" | "failed" | "unsupported";
  stage?: string;
  error?: string | null;
  progress: { store?: boolean; policies?: boolean; conversations?: boolean };
  teaser: Teaser;
  lead: boolean;
};
type Product = { handle: string; title: string; price: string; compare_at_price: string | null; image: string | null; url: string; available: boolean };
type Message = { from: "shopper" | "agent"; text: string; products: string[] };
type Scenario = { key: "shop" | "returns" | "order" | "whatsapp"; messages: Message[] };
type Result = {
  status: "ready";
  id: string;
  domain: string;
  screenshot: string | null;
  screenshot_mobile?: string | null;
  brand: { name: string; line: string };
  currency: string | null;
  products: Product[];
  scenarios: Scenario[];
  example_order: { order_number: string; product_title: string; status: string; shipped: string; estimated_delivery: string } | null;
  found: { products: number; collections: number; policies: string[]; platform: string };
};
type View = "form" | "building" | "gate" | "waiting" | "result" | "unsupported" | "thanks" | "failed";

const SCENARIO_LABEL: Record<Scenario["key"], string> = {
  shop: "Helps them choose",
  returns: "Returns question",
  order: "Where is my order",
  whatsapp: "WhatsApp cart nudge",
};
const SCENARIO_CUE: Record<Scenario["key"], [string, string]> = {
  shop: ["Recommends", "Picked from your own catalog"],
  returns: ["Policy answer", "Quoted from your store's policies"],
  order: ["Order help (example order)", "Once installed, this reads your real orders"],
  whatsapp: ["WhatsApp nudge", "Sent to a shopper who opted in"],
};
const POLICY_NAME: Record<string, string> = { refund: "Returns", shipping: "Shipping" };

async function api<T>(path: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: T }> {
  const res = await fetch(`${API}/api/store-preview/${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
  });
  const data = (await res.json().catch(() => ({}))) as T;
  return { ok: res.ok, status: res.status, data };
}

function utm() {
  const out: Record<string, string> = {};
  new URLSearchParams(window.location.search).forEach((v, k) => {
    if (k.startsWith("utm_")) out[k] = v;
  });
  return out;
}

function setIdInUrl(id: string | null) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set("id", id);
  else url.searchParams.delete("id");
  window.history.replaceState(null, "", url.toString());
}

function money(value: string, currency: string | null) {
  const n = Number(value);
  if (!Number.isFinite(n)) return value;
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: currency || "USD", maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
  } catch {
    return value;
  }
}

const ERRORS: Record<string, string> = {
  invalid_url: "That doesn't look like a store address. Try something like yourstore.com.",
  unreachable: "We couldn't reach that address. Check it and try again.",
  verification: "We couldn't verify the request. Refresh the page and try again.",
  busy: "We're building a lot of previews right now. Try again in a little while.",
  forbidden: "This page can't reach our servers from here.",
};

/* ---------- icons (stroke, 16px) ---------- */
const Arrow = () => (
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 10h11M11 5l5 5-5 5" /></svg>
);
const ICONS: Record<string, JSX.Element> = {
  brand: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M2 8.5V3h5.5L14 9.5 9.5 14z" /><circle cx="5" cy="6" r="1" /></svg>,
  box: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M2 5l6-3 6 3v6l-6 3-6-3z" /><path d="M2 5l6 3 6-3M8 8v6" /></svg>,
  doc: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M4 2h5l3 3v9H4z" /><path d="M6 8h4M6 11h4" /></svg>,
  chat: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M2 3h12v8H6l-3 3v-3H2z" /></svg>,
};

/* ---------- Turnstile (only when a site key is configured) ---------- */
declare global {
  interface Window {
    turnstile?: { render: (el: HTMLElement, opts: Record<string, unknown>) => string; reset: (id?: string) => void };
  }
}
function useTurnstile() {
  const ref = useRef<HTMLDivElement>(null);
  const [token, setToken] = useState("");
  const widget = useRef<string | null>(null);
  const [key, setKey] = useState("");
  useEffect(() => setKey(turnstileKey()), []);
  useEffect(() => {
    if (!key || !ref.current) return;
    const render = () => {
      if (!ref.current || !window.turnstile || widget.current) return;
      widget.current = window.turnstile.render(ref.current, {
        sitekey: key,
        appearance: "interaction-only",
        callback: (t: string) => setToken(t),
        "expired-callback": () => setToken(""),
      });
    };
    if (window.turnstile) return render();
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onload = render;
    document.head.appendChild(script);
  }, [key]);
  const reset = useCallback(() => {
    setToken("");
    if (window.turnstile && widget.current) window.turnstile.reset(widget.current);
  }, []);
  return { ref, token, ready: !key || !!token, reset };
}

/* ======================================================================================= */

export default function StorePreview() {
  const [view, setView] = useState<View>("form");
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [id, setId] = useState<string | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const startedAt = useRef(0);
  const leadSent = useRef(false);
  const turnstile = useTurnstile();

  // Opening a shared link: show the result if the lead is in, otherwise pick the flow back up.
  useEffect(() => {
    const shared = new URLSearchParams(window.location.search).get("id");
    if (!shared) return;
    setId(shared);
    startedAt.current = Date.now() - GATE_AFTER_MS;
    void loadResult(shared, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadResult = useCallback(async (pid: string, fromLink = false) => {
    const r = await api<Result & { error?: string }>(`result/?id=${encodeURIComponent(pid)}`);
    if (r.ok && r.status === 200 && r.data.status === "ready") {
      setResult(r.data);
      setView("result");
      if (!fromLink) trackFunnel("preview_ready", { domain: r.data.domain });
      return true;
    }
    if (r.status === 200 && (r.data as { status?: string }).status === "failed") {
      setView("failed");
      return true;
    }
    if (r.status === 404) {
      if (fromLink) {
        setIdInUrl(null);
        setView("form");
      }
      return true;
    }
    if (fromLink) setView(r.status === 202 ? "waiting" : "building");
    return false;
  }, []);

  // Poll status while the preview is being built (and after the lead, until it is ready).
  useEffect(() => {
    if (!id || !["building", "gate", "waiting"].includes(view)) return;
    let stop = false;
    const tick = async () => {
      const r = await api<Status>(`status/?id=${encodeURIComponent(id)}`);
      if (stop || !r.ok) return;
      const st = r.data;
      setStatus(st);
      leadSent.current = leadSent.current || st.lead;
      if (st.status === "unsupported") return setView("unsupported");
      if (st.status === "failed") return setView(leadSent.current ? "failed" : "failed");
      if (leadSent.current) {
        if (st.status === "ready") void loadResult(id);
        else setView("waiting");
        return;
      }
      if (st.status === "ready" || Date.now() - startedAt.current > GATE_AFTER_MS) setView("gate");
    };
    void tick();
    const timer = window.setInterval(tick, POLL_MS);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [id, view, loadResult]);

  const start = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const r = await api<{ id?: string; status?: Status["status"]; domain?: string; error?: string }>("start/", {
        method: "POST",
        body: JSON.stringify({ url: url.trim(), turnstile_token: turnstile.token, src: "preview_page", utm: utm() }),
      });
      if (!r.ok || !r.data.id) {
        setError(
          r.status === 429 && !r.data.error
            ? "You've started a few previews in a short time. Please try again in a few minutes."
            : ERRORS[r.data.error || ""] || "Something went wrong. Please try again.",
        );
        turnstile.reset();
        return;
      }
      setId(r.data.id);
      setIdInUrl(r.data.id);
      trackFunnel("preview_started", { domain: r.data.domain, supported: r.data.status !== "unsupported" });
      setStatus({ id: r.data.id, status: r.data.status || "running", progress: {}, teaser: { domain: r.data.domain }, lead: false });
      startedAt.current = Date.now();
      leadSent.current = false;
      setView(r.data.status === "unsupported" ? "unsupported" : r.data.status === "ready" ? "gate" : "building");
      window.scrollTo({ top: 0 });
    } catch {
      setError("We couldn't reach Aurevia. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const restart = () => {
    setIdInUrl(null);
    setId(null);
    setStatus(null);
    setResult(null);
    setView("form");
  };

  const onLead = async () => {
    leadSent.current = true;
    if (view === "unsupported") return setView("thanks");
    if (id && !(await loadResult(id))) setView("waiting");
  };

  const domain = result?.domain || status?.teaser.domain || "";

  return (
    <>
      {view === "form" && (
        <section className={h.hero}>
          <span className={h.grain} aria-hidden="true" />
          <HeroWatermark className={s.ring} />
          <div className={s.wrap}>
            <div className={s.landing}>
              <h1 className={h.title}>
                See Aurevia on your store, <span className={`${h.accent} ${h.accentLine}`}>before you install it.</span>
              </h1>
              <p className={h.lede}>
                Enter your store&apos;s address. Aurevia reads your products and policies, then shows you the conversations your
                shoppers would have.
              </p>
              <form className={s.urlform} onSubmit={start}>
                <input
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="yourstore.com"
                  aria-label="Your store's address"
                  inputMode="url"
                  autoComplete="url"
                  autoCapitalize="none"
                  spellCheck={false}
                />
                <button className={s.primary} disabled={busy || !url.trim() || !turnstile.ready}>
                  {busy ? "Checking your store" : "Show my preview"} <Arrow />
                </button>
              </form>
              <div ref={turnstile.ref} className={s.turnstile} />
              {error ? <p className={s.error} role="alert">{error}</p> : <p className={s.fine}>Free, for Shopify stores. No install, no login.</p>}
            </div>
            <div className={s.steps}>
              <div className={s.step}><div className={s.stepN}>1</div><h3 className={s.h3}>Drop your URL</h3><p>That is all we need to get started.</p></div>
              <div className={s.step}><div className={s.stepN}>2</div><h3 className={s.h3}>Aurevia reads your store</h3><p>Products, prices, shipping and returns: the pages your shoppers read before they buy.</p></div>
              <div className={s.step}><div className={s.stepN}>3</div><h3 className={s.h3}>Watch it work</h3><p>Real conversations on your homepage and in WhatsApp, built from your real catalog.</p></div>
            </div>
          </div>
        </section>
      )}

      {(view === "building" || view === "waiting") && status && (
        <Building status={status} domain={domain} startedAt={startedAt.current} waiting={view === "waiting"} onChange={restart} />
      )}

      {(view === "gate" || view === "unsupported") && id && (
        <Gate id={id} domain={domain} status={status} unsupported={view === "unsupported"} onDone={onLead} onChange={restart} />
      )}

      {view === "thanks" && (
        <Message title="Thanks, we'll be in touch." onChange={restart}>
          We have your details. Someone from the team will reach out about bringing Aurevia to {domain || "your store"}.
        </Message>
      )}

      {view === "failed" && (
        <Message title="We couldn't finish this preview." onChange={restart}>
          Something on {domain || "the store"} stopped us from reading it fully. Try again in a few minutes, or book a walkthrough and
          we&apos;ll show you Aurevia on your store ourselves.
        </Message>
      )}

      {view === "result" && result && <ResultView result={result} />}
    </>
  );
}

/* ---------- 2. Building ---------- */

function Building({ status, domain, startedAt, waiting, onChange }: { status: Status; domain: string; startedAt: number; waiting: boolean; onChange: () => void }) {
  const [, force] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => force((n) => n + 1), 1000);
    return () => window.clearInterval(t);
  }, []);
  const p = status.progress || {};
  const t = status.teaser || {};
  const steps = [true, !!p.store, !!p.policies, !!p.conversations].filter(Boolean).length;
  const fill = waiting ? 0.95 : Math.min(0.92, 0.08 + steps * 0.2);
  const phase = p.conversations ? "Finishing your preview" : p.policies ? "Writing your conversations" : p.store ? "Reading your policies" : `Opening ${domain}`;
  const left = Math.max(0, 40 - Math.round((Date.now() - startedAt) / 1000));
  const eta = waiting || left === 0 ? "Almost there" : `About ${left} seconds left`;

  const cues: [string, string, string][] = [];
  if (t.brand_name) cues.push(["brand", "Brand", t.brand_line ? `${t.brand_name}, ${t.brand_line}` : t.brand_name]);
  if (p.store && t.products_found != null)
    cues.push(["box", "Products", `${t.products_found} products${t.collections_found ? ` in ${t.collections_found} collections` : ""}`]);
  if (p.policies) cues.push(["doc", "Policies", t.policies?.length ? `${t.policies.map((x) => POLICY_NAME[x] || x).join(" and ")} read` : "No policy pages found"]);
  if (p.conversations) cues.push(["chat", "Conversations", "Shopper moments written"]);

  return (
    <section className={s.section}>
      <div className={s.wrap}>
        <div className={s.head}>
          <div>
            <div className={s.eyebrow}>{waiting ? "Nearly ready" : "Building your preview"}</div>
            <h2 className={s.h3}>Aurevia is reading your store</h2>
          </div>
          <UrlPill domain={domain} onChange={onChange} />
        </div>
        <div className={s.stage}>
          <Frame shot={t.screenshot} name={t.brand_name || domain} loading={!t.screenshot} />
          <div className={s.card} aria-live="polite">
            <div className={s.phase}>{phase}</div>
            <div className={s.eta}>{eta}</div>
            <div className={s.bar}><i style={{ transform: `scaleX(${fill})` }} /></div>
            <div className={s.cues}>
              {cues.map(([icon, label, text]) => (
                <div key={label} className={s.cue}>
                  <span className={s.cueIcon}>{ICONS[icon]}</span>
                  <div><small>{label}</small><span>{text}</span></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function UrlPill({ domain, onChange }: { domain: string; onChange: () => void }) {
  return (
    <span className={s.urlpill}>
      <span>{domain}</span>
      <button type="button" onClick={onChange}>Change</button>
    </span>
  );
}

function Frame({ shot, name, loading, soft }: { shot?: string | null; name: string; loading?: boolean; soft?: boolean }) {
  return (
    <div className={s.frame}>
      {shot ? (
        <img className={`${s.shot} ${loading ? s.blurred : ""} ${soft ? s.soft : ""}`} src={shot} alt={`${name} homepage`} />
      ) : (
        <div className={s.noShot}><div><b>{name}</b>{!loading && <small>Homepage screenshot not available</small>}</div></div>
      )}
      {loading && <div className={s.scan} />}
    </div>
  );
}

/* ---------- 3. The gate (and the "not Shopify yet" lead form) ---------- */

function Gate({ id, domain, status, unsupported, onDone, onChange }: { id: string; domain: string; status: Status | null; unsupported: boolean; onDone: () => void; onChange: () => void }) {
  const [first, setFirst] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState("");
  const ready = status?.status === "ready";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setErr("");
    try {
      const r = await api<{ ok?: boolean; error?: string; fields?: Record<string, string> }>("lead/", {
        method: "POST",
        body: JSON.stringify({ id, first_name: first.trim(), email: email.trim(), consent }),
      });
      if (r.ok) {
        // Kept on this device only, so the "Book a demo" bar can hand them to the calendar already filled in.
        trackFunnel("preview_lead", { domain, supported: !unsupported }, { event: "Lead" });
        try { sessionStorage.setItem(LEAD_KEY, JSON.stringify({ id, name: first.trim(), email: email.trim() })); } catch { /* private mode */ }
        return onDone();
      }
      const f = r.data.fields || {};
      setErr(f.email ? "Please enter a valid email." : f.first_name ? "Please enter your first name." : f.consent ? "Please tick the box to continue." : "Something went wrong. Please try again.");
    } catch {
      setErr("We couldn't reach Aurevia. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <section className={s.section}>
      <div className={s.wrap}>
        <div className={s.head}>
          <div>
            <div className={s.eyebrow}>{unsupported ? "Not a Shopify store yet" : "Your preview"}</div>
            <h2 className={s.h3}>{unsupported ? "Previews work on Shopify stores for now" : ready ? "Your preview is ready" : "Almost there"}</h2>
          </div>
          <UrlPill domain={domain} onChange={onChange} />
        </div>
        <div className={`${s.stage} ${s.stageGate}`}>
          <Frame shot={status?.teaser.screenshot} name={status?.teaser.brand_name || domain} soft={!unsupported} loading={!unsupported && !status?.teaser.shot_status} />
          <form className={s.formcard} onSubmit={submit}>
            {!unsupported && <span className={s.ready}><i />{ready ? "Your preview is ready" : "Finishing your preview"}</span>}
            <h3 className={s.h3}>{unsupported ? "Want Aurevia on your store?" : "Where should we send it?"}</h3>
            <p>
              {unsupported
                ? `We couldn't find a Shopify catalog on ${domain}. Leave your details and we'll show you Aurevia on your store ourselves.`
                : "You'll see it right away, and we'll email you the link to share with your team."}
            </p>
            <label className={s.field}><span>First name</span><input value={first} onChange={(e) => setFirst(e.target.value)} autoComplete="given-name" required maxLength={80} /></label>
            <label className={s.field}><span>Work email</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required maxLength={254} /></label>
            <label className={s.consent}>
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} required />
              <span>I agree to the <a href="/privacy-policy/" target="_blank" rel="noreferrer">privacy policy</a> and to hear from Aurevia about my preview.</span>
            </label>
            <button className={s.primary} disabled={sending}>
              {unsupported ? "Send my details" : "Show my preview"} <Arrow />
            </button>
            {err && <p className={s.error} role="alert">{err}</p>}
          </form>
        </div>
      </div>
    </section>
  );
}

function Message({ title, children, onChange }: { title: string; children: React.ReactNode; onChange: () => void }) {
  return (
    <section className={s.section}>
      <div className={s.wrap}>
        <div className={s.card} style={{ maxWidth: 640 }}>
          <h2 className={s.h3}>{title}</h2>
          <p className={s.muted} style={{ margin: "12px 0 24px" }}>{children}</p>
          <div className={s.nightActions}>
            <button type="button" className={s.secondary} onClick={onChange}>Try another store</button>
            <a className={s.primary} href="/book-demo/" onClick={() => trackFunnel("preview_demo_click", { from: "preview_message" }, { event: "Schedule" })}>Book a walkthrough <Arrow /></a>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- 4. The result ---------- */

type Step = { from: "shopper" | "agent"; text: string; products: Product[] };

function ResultView({ result }: { result: Result }) {
  // The widget plays the on-site moments; WhatsApp gets its own section below, as a separate channel.
  const keys: Scenario["key"][] = result.scenarios.map((x) => x.key).filter((k) => k !== "whatsapp");
  const whatsapp = result.scenarios.find((x) => x.key === "whatsapp");
  // The same generated conversations, shown on the other channels: product help as Instagram DMs, and the
  // order question (or the returns one) as a support email.
  const shopScenario = result.scenarios.find((x) => x.key === "shop");
  const supportScenario = result.scenarios.find((x) => x.key === "order") || result.scenarios.find((x) => x.key === "returns");
  const [active, setActive] = useState<Scenario["key"]>(keys[0]);
  const [copied, setCopied] = useState(false);
  const name = result.brand.name || result.domain;
  const byHandle = Object.fromEntries(result.products.map((p) => [p.handle, p]));
  const scenario = result.scenarios.find((x) => x.key === active) || result.scenarios.find((x) => x.key !== "whatsapp") || result.scenarios[0];
  const steps: Step[] = scenario.messages.map((m) => ({ from: m.from, text: m.text, products: m.products.map((x) => byHandle[x]).filter(Boolean) }));
  const [cueTitle, cueText] = SCENARIO_CUE[scenario.key];

  // The stage is pinned full screen while the page scrolls past it: each scroll segment plays the next
  // moment, and the floating tabs jump straight to one. After the last segment the page carries on.
  const scrolly = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onScroll = () => {
      const el = scrolly.current;
      if (!el) return;
      const travel = el.offsetHeight - window.innerHeight;
      const into = Math.min(Math.max(-el.getBoundingClientRect().top, 0), travel);
      const i = Math.min(keys.length - 1, Math.floor((into / Math.max(travel, 1)) * keys.length));
      setActive((cur) => (cur === keys[i] ? cur : keys[i]));
      // While the stage fills the screen the site menu steps aside, so the store is the whole view.
      const r = el.getBoundingClientRect();
      document.documentElement.toggleAttribute("data-preview-pinned", r.top <= 1 && r.bottom >= window.innerHeight - 1);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      document.documentElement.removeAttribute("data-preview-pinned");
    };
  }, [keys.join()]); // eslint-disable-line react-hooks/exhaustive-deps

  const jump = (k: Scenario["key"]) => {
    const el = scrolly.current;
    if (!el) return setActive(k);
    const travel = el.offsetHeight - window.innerHeight;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const i = keys.indexOf(k);
    window.scrollTo({ top: top + (travel / keys.length) * (i + 0.5), behavior: "smooth" });
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      trackFunnel("preview_share_copied", { domain: result.domain });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the address bar still has the link */
    }
  };

  return (
    <>
      <section className={s.section}>
        <div className={s.wrap}>
          <div className={s.head}>
            <div>
              <div className={s.eyebrow}>Your preview · {result.domain}</div>
              <h2 className={s.h2}>Aurevia on {name}</h2>
              <p className={s.muted} style={{ marginTop: 10, maxWidth: 560 }}>
                Every product, price and policy below came from your store. Scroll to watch each moment play.
              </p>
            </div>
            <button type="button" className={s.secondary} onClick={copy}>{copied ? "Link copied" : "Copy share link"}</button>
          </div>

        </div>
      </section>

      <div ref={scrolly} className={s.scrolly} style={{ height: `${keys.length * 100 + 20}vh` }}>
        <div className={s.pin}>
          {result.screenshot ? (
            // Phones get the store's own mobile homepage, so the store stays readable above the widget.
            <picture>
              {result.screenshot_mobile && <source media="(max-width: 639px)" srcSet={result.screenshot_mobile} />}
              <img className={s.shot} src={result.screenshot} alt={`${name} homepage`} />
            </picture>
          ) : <div className={s.noShot}><div><b>{name}</b></div></div>}
          <div className={s.dim} />
          <div className={s.tabs} role="tablist">
            {keys.map((k) => (
              <button key={k} type="button" role="tab" className={s.tab} aria-selected={k === active} onClick={() => jump(k)}>
                {SCENARIO_LABEL[k]}
              </button>
            ))}
          </div>
          {/* Phones: one label with arrows, and a dot per moment. */}
          <div className={s.stepper}>
            <div className={s.stepperPill}>
              <button type="button" aria-label="Previous" disabled={keys.indexOf(active) <= 0} onClick={() => jump(keys[keys.indexOf(active) - 1])}>
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 3.5 5.5 8l4.5 4.5" /></svg>
              </button>
              <span aria-live="polite">{SCENARIO_LABEL[active]}</span>
              <button type="button" aria-label="Next" disabled={keys.indexOf(active) >= keys.length - 1} onClick={() => jump(keys[keys.indexOf(active) + 1])}>
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" /></svg>
              </button>
            </div>
            <div className={s.dots}>
              {keys.map((k) => <button key={k} type="button" aria-label={SCENARIO_LABEL[k]} aria-current={k === active} onClick={() => jump(k)} />)}
            </div>
          </div>
          <div className={`${s.cue} ${s.rcue}`}>
            <span className={s.cueIcon}><img src="/images/site/mark-ring.webp" alt="" /></span>
            <div><small>{cueTitle}</small><span>{cueText}</span></div>
          </div>
          <Player key={scenario.key} scenario={scenario.key} steps={steps} name={name} currency={result.currency} order={result.example_order} />
        </div>
      </div>

      <section className={s.after}>
        <div className={s.wrap}>
          <div className={s.found}>
            <div><small>Products read</small><b>{result.found.products}</b></div>
            <div><small>Collections</small><b>{result.found.collections}</b></div>
            <div><small>Policies read</small><b>{result.found.policies.length ? result.found.policies.map((x) => POLICY_NAME[x] || x).join(", ") : "None found"}</b></div>
            <div><small>Platform</small><b>{result.found.platform}</b></div>
          </div>
        </div>
      </section>

      <DemoBar id={result.id} domain={result.domain} />

      {whatsapp && <WhatsAppSection scenario={whatsapp} name={name} byHandle={byHandle} currency={result.currency} />}
      {shopScenario && <InstagramSection scenario={shopScenario} name={name} domain={result.domain} byHandle={byHandle} currency={result.currency} />}
      {supportScenario && <EmailSection scenario={supportScenario} name={name} domain={result.domain} order={result.example_order} />}

      <section className={s.night}>
        <div className={s.wrap}>
          <h2 className={s.h2}>Put this on {name} today.</h2>
          <p>Install from the Shopify App Store. Aurevia reads your products and policies the same way, so setup takes minutes.</p>
          <div className={s.nightActions}>
            <a className={s.primary} href={INSTALL_URL} target="_blank" rel="noreferrer" onClick={() => trackFunnel("preview_install_click", { domain: result.domain }, { event: "InstallClick", custom: true })}>Install on Shopify <Arrow /></a>
            <a className={s.secondary} href="/book-demo/" onClick={() => trackFunnel("preview_demo_click", { domain: result.domain, from: "footer_cta" }, { event: "Schedule" })}>Book a walkthrough</a>
          </div>
        </div>
      </section>
    </>
  );
}

/** Plays one scenario message by message, with the widget's typing dots before each agent reply. */
function Player({ scenario, steps, name, currency, order }: { scenario: Scenario["key"]; steps: Step[]; name: string; currency: string | null; order: Result["example_order"] }) {
  const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [shown, setShown] = useState(reduced ? steps.length : 0);
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    if (reduced) return;
    const timers: number[] = [];
    let t = 400;
    steps.forEach((step, i) => {
      if (step.from === "agent") {
        timers.push(window.setTimeout(() => setTyping(true), t));
        t += 900;
      }
      timers.push(window.setTimeout(() => { setTyping(false); setShown(i + 1); }, t));
      t += step.from === "shopper" ? 1100 : 1700;
    });
    return () => timers.forEach(window.clearTimeout);
  }, [steps, scenario, reduced]);

  const cards = (products: Product[]): CardProduct[] =>
    products.map((p) => ({ title: p.title, price: money(p.price, currency), image: p.image }));

  return (
    <div className={s.win}>
      <WidgetWindow title={name} subtitle="Sales agent" bodyClassName={s.winBody} footer={false}>
        {steps.slice(0, shown).map((m, i) =>
          m.from === "shopper" ? (
            <User key={i} className={s.msg}>{m.text}</User>
          ) : (
            <div key={i} className={s.msg} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <Bot feedback={false}>{m.text}</Bot>
              {scenario === "order" && order && i === steps.findIndex((x) => x.from === "agent") && (
                <div style={{ paddingLeft: 34 }}>
                  <Tracking order={order.order_number} status={order.status} carrier={`Shipped ${order.shipped}`} eta={`Arrives ${order.estimated_delivery}`} step={3} />
                </div>
              )}
              {m.products.length > 0 && <Cards products={cards(m.products.slice(0, 2))} eager />}
            </div>
          ),
        )}
        {typing && <Bot feedback={false}><span className={s.typing}><i /><i /><i /></span></Bot>}
      </WidgetWindow>
    </div>
  );
}

/** Plays a thread message by message, starting when the section scrolls into view. Returns how many
 *  messages to show and a replay function. Reduced motion shows the whole thread at once. */
function usePlayback(ref: React.RefObject<HTMLElement | null>, length: number, gap = 1700) {
  const [run, setRun] = useState(0);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setRun((n) => n || 1); io.disconnect(); } }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);

  useEffect(() => {
    if (!run) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(length); return; }
    setShown(0);
    const timers = Array.from({ length }, (_, i) => window.setTimeout(() => setShown(i + 1), 500 + i * gap));
    return () => timers.forEach(window.clearTimeout);
  }, [run, length, gap]);

  return [shown, () => setRun((n) => n + 1)] as const;
}

/** The WhatsApp follow-up as its own section: what it is on the left, the chat as the shopper sees it on
 *  the right. The first message carries the checkout button, as the real cart nudge template does. */
function WhatsAppSection({ scenario, name, byHandle, currency }: { scenario: Scenario; name: string; byHandle: Record<string, Product>; currency: string | null }) {
  const ref = useRef<HTMLElement>(null);
  const messages = scenario.messages;
  const [shown, replay] = usePlayback(ref, messages.length);
  const product = messages.flatMap((m) => m.products).map((x) => byHandle[x]).find(Boolean);
  const firstAgent = messages.findIndex((m) => m.from === "agent");

  const clock = (i: number) => `10:${String(41 + i).padStart(2, "0")}`;
  const thread: ThreadMessage[] = messages.slice(0, shown).map((m, i) => ({
    from: m.from === "shopper" ? "me" : "them",
    text: m.text,
    time: clock(i),
    ...(i === firstAgent ? { button: "Complete checkout" } : {}),
  }));

  return (
    <section ref={ref} className={s.waSection}>
      <div className={`${s.wrap} ${s.waGrid}`}>
        <div>
          <div className={s.eyebrow}>WhatsApp</div>
          <h2 className={s.h2} style={{ marginTop: 10 }}>Brings shoppers back on WhatsApp.</h2>
          <p className={s.muted} style={{ marginTop: 14, maxWidth: 460 }}>
            When a shopper who ticked the WhatsApp box leaves something in their cart, Aurevia follows up from
            your business number with a link straight back to checkout, then answers their questions there from
            the same catalog.
          </p>
          {product && (
            <div className={s.waProduct}>
              {product.image ? <img src={product.image} alt="" /> : <span />}
              <div><small>Left in the cart</small><b>{product.title}</b><span>{money(product.price, currency)}</span></div>
            </div>
          )}
          <p className={s.note}>Only shoppers who opted in get a message. The cart here is an example.</p>
        </div>
        <div className={s.waStage}>
          <button type="button" className={s.replay} onClick={replay}>Replay</button>
          <div className={s.waScreen}>
            <WhatsAppChat business={name} status="Business account" messages={thread} />
          </div>
        </div>
      </div>
    </section>
  );
}

/** Instagram DMs: the same product-help conversation the widget plays, as it reads in Instagram. */
function InstagramSection({ scenario, name, domain, byHandle, currency }: { scenario: Scenario; name: string; domain: string; byHandle: Record<string, Product>; currency: string | null }) {
  const ref = useRef<HTMLElement>(null);
  // Agent replies with products become a text bubble followed by a row of product cards.
  const thread: ThreadMessage[] = scenario.messages.flatMap((m): ThreadMessage[] => {
    if (m.from === "shopper") return [{ from: "me", text: m.text }];
    const cards = m.products.map((h) => byHandle[h]).filter(Boolean).slice(0, 2)
      .map((p) => ({ title: p.title, price: money(p.price, currency), image: p.image }));
    return cards.length ? [{ from: "them", text: m.text }, { from: "them", cards }] : [{ from: "them", text: m.text }];
  });
  const [shown, replay] = usePlayback(ref, thread.length, 1400);

  return (
    <section ref={ref} className={s.waSection}>
      <div className={`${s.wrap} ${s.waGrid} ${s.flip}`}>
        <div>
          <div className={s.eyebrow}>Instagram</div>
          <h2 className={s.h2} style={{ marginTop: 10 }}>Answers your Instagram DMs.</h2>
          <p className={s.muted} style={{ marginTop: 14, maxWidth: 460 }}>
            Shoppers who message {name} on Instagram get the same help as on your store: questions answered,
            products picked from your catalog, and a way to buy without leaving the chat.
          </p>
          <p className={s.note}>The conversation here is an example built from your products.</p>
        </div>
        <div className={s.waStage}>
          <button type="button" className={s.replay} onClick={replay}>Replay</button>
          <div className={s.waScreen}>
            <InstagramChat name={name} handle={domain} messages={thread.slice(0, shown)} />
          </div>
        </div>
      </div>
    </section>
  );
}

/** Email support: a shopper's email and the AI's reply in the support inbox, with the attachment it sends. */
function EmailSection({ scenario, name, domain, order }: { scenario: Scenario; name: string; domain: string; order: Result["example_order"] }) {
  const ref = useRef<HTMLElement>(null);
  const ask = scenario.messages.find((m) => m.from === "shopper");
  const reply = scenario.messages.find((m) => m.from === "agent");
  const [shown, replay] = usePlayback(ref, 2, 1600);
  if (!ask || !reply) return null;
  const isOrder = scenario.key === "order";
  const subject = isOrder ? "Where is my order?" : "Question about a return";
  const attachment = isOrder ? (order ? `Order ${order.order_number} summary` : "Order summary") : "Returns policy";

  return (
    <section ref={ref} className={s.waSection}>
      <div className={`${s.wrap} ${s.waGrid}`}>
        <div>
          <div className={s.eyebrow}>Email support</div>
          <h2 className={s.h2} style={{ marginTop: 10 }}>Handles the support inbox too.</h2>
          <p className={s.muted} style={{ marginTop: 14, maxWidth: 460 }}>
            Emails to your support address get read, the order or policy gets looked up, and the reply goes out
            from your own address in the same thread. Anything it should not answer becomes a ticket for your team.
          </p>
          <p className={s.note}>The shopper and order here are examples. Once installed, it reads your real orders.</p>
        </div>
        <div className={s.waStage}>
          <button type="button" className={s.replay} onClick={replay}>Replay</button>
          <div className={s.inbox}>
            <div className={s.inboxHead}>
              <span>Support inbox · {domain}</span>
              {shown >= 2 && <span className={s.inboxPill}>Resolved by AI</span>}
            </div>
            <div className={s.inboxBody}>
              <div className={s.inboxSubject}>{subject}</div>
              {shown >= 1 && (
                <div className={`${s.inboxMsg} ${s.inboxIn}`}>
                  <span className={s.inboxAvatar} aria-hidden="true">E</span>
                  <div><b>Emma Clarke</b><p>{ask.text}</p></div>
                </div>
              )}
              {shown >= 2 && (
                <>
                  <div className={s.inboxLater}><span>a moment later</span></div>
                  <div className={`${s.inboxReply} ${s.inboxIn}`}>
                    <div className={s.inboxFrom}>
                      <span className={s.inboxAvatar} aria-hidden="true">{name.charAt(0)}</span>
                      <b>{name}</b>
                    </div>
                    <p>{reply.text}</p>
                    <span className={s.inboxFile}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" /></svg>
                      {attachment}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Floating "Book a demo" bar on the result. The person who filled the gate on this device goes straight to
 *  the calendar with their name, email and store filled in; anyone opening a shared link gets the demo form. */
function DemoBar({ id, domain }: { id: string; domain: string }) {
  const [open, setOpen] = useState(false);
  const [lead, setLead] = useState<{ name: string; email: string } | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(LEAD_KEY) || "null");
      if (saved && saved.id === id && saved.email) setLead({ name: saved.name || "", email: saved.email });
    } catch { /* nothing saved */ }
    const t = window.setTimeout(() => setOpen(true), 1500);
    return () => window.clearTimeout(t);
  }, [id]);

  if (!open) return null;
  const href = lead
    ? `${CALENDLY_URL}?${new URLSearchParams({ name: lead.name, email: lead.email, a1: domain }).toString()}`
    : "/book-demo/";

  return (
    <div className={s.demoBar} role="region" aria-label="Book a demo">
      <div className={s.demoText}>
        <b>Want this live on your store?</b>
        <span>{lead ? "Your details are in, just pick a time" : "30 minutes, at a time that suits you"}</span>
      </div>
      <a className={s.demoBtn} href={href} onClick={() => trackFunnel("preview_demo_click", { domain, from: "demo_bar", prefilled: Boolean(lead) }, { event: "Schedule" })}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16" rx="2.5" /><path d="M3 9.5h18M8 2.5v4M16 2.5v4" /></svg>
        Book a demo
      </a>
      <button type="button" className={s.demoClose} aria-label="Close" onClick={() => setOpen(false)}>
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
      </button>
    </div>
  );
}
