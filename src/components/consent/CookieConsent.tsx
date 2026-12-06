"use client";

/* The cookie banner and the scripts it controls. Google Analytics, the Meta Pixel and Apollo load only after
   "Accept all". "Only essentials" loads none of them. If someone switches from "all" back to "essentials", the
   page reloads so the scripts already running stop. */

import { useEffect, useState } from "react";
import Script from "next/script";
import { CONSENT_EVENT, CONSENT_OPEN_EVENT, getConsent, setConsent, type ConsentChoice } from "@/lib/consent";
import { GA_MEASUREMENT_ID } from "@/lib/analytics";

const META_PIXEL_ID = "927791903720450";
const APOLLO_APP_ID = "688dcc1738810500199d67cb";

export default function CookieConsent() {
  const [choice, setChoice] = useState<ConsentChoice | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const saved = getConsent();
    setChoice(saved);
    setOpen(!saved);
    const onChange = (e: Event) => setChoice((e as CustomEvent<ConsentChoice>).detail);
    const onOpen = () => setOpen(true);
    window.addEventListener(CONSENT_EVENT, onChange);
    window.addEventListener(CONSENT_OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener(CONSENT_EVENT, onChange);
      window.removeEventListener(CONSENT_OPEN_EVENT, onOpen);
    };
  }, []);

  const pick = (next: ConsentChoice) => {
    const wasAll = choice === "all";
    setConsent(next);
    setOpen(false);
    if (wasAll && next === "essential") window.location.reload();
  };

  return (
    <>
      {choice === "all" && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`} strategy="afterInteractive" />
          <Script id="google-analytics" strategy="afterInteractive">{`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            window.gtag = gtag;
            gtag('js', new Date());
            gtag('config', '${GA_MEASUREMENT_ID}', { page_title: document.title, page_location: window.location.href });
          `}</Script>
          <Script id="meta-pixel" strategy="afterInteractive">{`
            !function(f,b,e,v,n,t,s)
            {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
            n.callMethod.apply(n,arguments):n.queue.push(arguments)};
            if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
            n.queue=[];t=b.createElement(e);t.async=!0;
            t.src=v;s=b.getElementsByTagName(e)[0];
            s.parentNode.insertBefore(t,s)}(window, document,'script',
            'https://connect.facebook.net/en_US/fbevents.js');
            fbq('init', '${META_PIXEL_ID}');
            fbq('track', 'PageView');
          `}</Script>
          <Script id="apollo-tracking" strategy="lazyOnload">{`
            (function(){var n=Math.random().toString(36).substring(7),o=document.createElement("script");
            o.src="https://assets.apollo.io/micro/website-tracker/tracker.iife.js?nocache="+n,o.async=!0,o.defer=!0,
            o.onload=function(){window.trackingFunctions.onLoad({appId:"${APOLLO_APP_ID}"})},
            document.head.appendChild(o)})();
          `}</Script>
        </>
      )}

      {open && (
        <div className="cc" role="dialog" aria-modal="false" aria-labelledby="cc-title">
          <p id="cc-title" className="cc-title">Cookies on Aurevia</p>
          <p className="cc-text">
            Essential cookies keep the site working. With your OK we also use analytics and advertising cookies
            (Google, Meta and Apollo) to see what is useful and to show relevant ads.{" "}
            <a href="/privacy-policy/#cookies">Cookie details</a>
          </p>
          <div className="cc-actions">
            <button type="button" className="cc-btn cc-btn-primary" onClick={() => pick("all")}>Accept all</button>
            <button type="button" className="cc-btn" onClick={() => pick("essential")}>Only essentials</button>
          </div>
        </div>
      )}
    </>
  );
}
