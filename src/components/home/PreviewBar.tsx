"use client";

import { useEffect, useState } from "react";
import { CalendarDays } from "lucide-react";
import { trackButtonClick } from "@/lib/analytics";
import s from "./previewBar.module.css";

/**
 * Floating "see it on your store" bar for the home page. Slides up from the bottom once the visitor starts
 * scrolling, and steps aside while the footer is on screen so it never covers it. Sits bottom-centre on
 * desktop; on phones it leaves the bottom-right corner free for the chat launcher.
 */
export default function PreviewBar() {
  const [scrolled, setScrolled] = useState(false);
  const [atFooter, setAtFooter] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 120);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    const footer = document.querySelector("footer");
    let io: IntersectionObserver | undefined;
    if (footer) {
      io = new IntersectionObserver(([entry]) => setAtFooter(entry.isIntersecting));
      io.observe(footer);
    }
    return () => {
      window.removeEventListener("scroll", onScroll);
      io?.disconnect();
    };
  }, []);

  const shown = scrolled && !atFooter;

  return (
    <div className={`${s.bar} ${shown ? s.shown : ""}`} aria-hidden={!shown} inert={!shown}>
      <div className={s.copy}>
        <span className={s.title}>See Aurevia on your store</span>
        <span className={s.sub}>Free preview, no install needed</span>
      </div>
      <a href="/preview/" className={s.primary} onClick={() => trackButtonClick("Preview my store", "floating_preview_bar")}>
        Preview my store
      </a>
      <a
        href="/book-demo/"
        className={s.secondary}
        aria-label="Book a demo"
        onClick={() => trackButtonClick("Book a demo", "floating_preview_bar")}
      >
        <CalendarDays aria-hidden="true" />
        <span className={s.secondaryLabel}>Book a demo</span>
      </a>
    </div>
  );
}
