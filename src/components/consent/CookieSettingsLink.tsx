"use client";

import { openConsent } from "@/lib/consent";

/** Footer link that reopens the cookie banner, so a choice can be changed at any time. */
export default function CookieSettingsLink() {
  return (
    <button type="button" className="ft-cookie" onClick={openConsent}>
      Cookie settings
    </button>
  );
}
