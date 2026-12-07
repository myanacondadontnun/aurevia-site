/**
 * Sends the contact-sales, partner-programme and book-a-demo forms to the Aurevia backend (POST /api/site-enquiry/),
 * which saves each one (admin console, Enquiries) and emails it to the team with Reply-To set to the sender.
 * The backend decides which answers it keeps for each kind, so new form fields need a line there too
 * (AureviaApp/site_enquiries/api.py FIELDS).
 */
const API = (process.env.NEXT_PUBLIC_AUREVIA_API_URL || "https://api.aurevia.io").replace(/\/$/, "");

export type EnquiryKind = "contact" | "partner" | "demo";

/** Name of the off-screen field bots fill and people never see: render <input name={HONEYPOT_NAME} ...> inside the form. */
export const HONEYPOT_NAME = "company_site";

function utm() {
  const out: Record<string, string> = {};
  new URLSearchParams(window.location.search).forEach((v, k) => {
    if (k.startsWith("utm_")) out[k] = v;
  });
  return out;
}

export async function submitEnquiry(
  kind: EnquiryKind,
  form: HTMLFormElement | null,
  contact: { name: string; email: string; company?: string },
  details: Record<string, string>,
  /** keepalive lets the request finish when the page navigates away right after (book a demo -> Calendly). */
  { keepalive = false }: { keepalive?: boolean } = {},
) {
  const honeypot = (form?.elements.namedItem(HONEYPOT_NAME) as HTMLInputElement | null)?.value ?? "";
  const res = await fetch(`${API}/api/site-enquiry/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    keepalive,
    body: JSON.stringify({
      kind,
      ...contact,
      details,
      page: window.location.pathname,
      utm: utm(),
      website: honeypot,
    }),
  });
  if (!res.ok) throw new Error(`Server error ${res.status}`);
}
