// Cookie consent for aurevia.io. Two choices: "all" (analytics and advertising) or "essential" (only what the
// site needs to work: the chat widget, the bot check, the preview's own state). Nothing that tracks loads until
// the visitor picks "all". The choice is kept in this browser for six months, then the banner asks again.

export type ConsentChoice = "all" | "essential";

const KEY = "aurevia_consent";
const MAX_AGE_MS = 182 * 24 * 60 * 60 * 1000;
export const CONSENT_EVENT = "aurevia:consent";
export const CONSENT_OPEN_EVENT = "aurevia:consent-open";

export function getConsent(): ConsentChoice | null {
  if (typeof window === "undefined") return null;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!saved || (saved.choice !== "all" && saved.choice !== "essential")) return null;
    if (Date.now() - Number(saved.at || 0) > MAX_AGE_MS) return null;
    return saved.choice;
  } catch {
    return null;
  }
}

export function setConsent(choice: ConsentChoice) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ choice, at: Date.now(), v: 1 }));
  } catch {
    /* storage blocked: the choice still applies to this page view */
  }
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: choice }));
}

/** Reopens the banner (the footer's "Cookie settings" link). */
export function openConsent() {
  window.dispatchEvent(new Event(CONSENT_OPEN_EVENT));
}
