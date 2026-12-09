// Partner referral links: aurevia.io/?ref=CODE. The code is kept in the `aurevia_ref` cookie on .aurevia.io for
// 90 days, where the Shopify install (app.aurevia.io) reads it and credits the new store to the partner.
// It is a marketing cookie, so it is only set after "Accept all"; until then the code waits in memory for this
// page view. Merchants who never accept can still enter the partner's code in the app.

import { CONSENT_EVENT, getConsent, type ConsentChoice } from "@/lib/consent";

const COOKIE = "aurevia_ref";
const MAX_AGE_S = 90 * 24 * 60 * 60;
const CODE_RE = /^[A-Z0-9]{4,20}$/;

export function normalizeRefCode(raw: string | null): string | null {
  const code = (raw || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  return CODE_RE.test(code) ? code : null;
}

function writeCookie(code: string) {
  const host = window.location.hostname;
  const domain = host === "aurevia.io" || host.endsWith(".aurevia.io") ? "; Domain=.aurevia.io" : "";
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${COOKIE}=${code}; Max-Age=${MAX_AGE_S}; Path=/${domain}; SameSite=Lax${secure}`;
}

/** Reads ?ref= once, removes it from the address bar, and stores it when consent allows. Returns a cleanup. */
export function captureReferral(): () => void {
  const url = new URL(window.location.href);
  const raw = url.searchParams.get("ref");
  if (raw === null) return () => {};
  url.searchParams.delete("ref");
  window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);

  const code = normalizeRefCode(raw);
  if (!code) return () => {};
  if (getConsent() === "all") {
    writeCookie(code);
    return () => {};
  }
  const onConsent = (e: Event) => {
    if ((e as CustomEvent<ConsentChoice>).detail === "all") writeCookie(code);
    window.removeEventListener(CONSENT_EVENT, onConsent);
  };
  window.addEventListener(CONSENT_EVENT, onConsent);
  return () => window.removeEventListener(CONSENT_EVENT, onConsent);
}
