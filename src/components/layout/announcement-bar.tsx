"use client";

import { useEffect, useState } from "react";
import { useLocale, useSettings } from "../providers";

/**
 * Rotating announcement strip.
 *
 * The messages come from store settings, which default to claims the business
 * can actually keep. Nothing here promises free delivery: that message only
 * appears if an owner sets a free-delivery threshold in the admin, which is
 * what makes the claim true.
 */
export function AnnouncementBar() {
  const { locale } = useLocale();
  const settings = useSettings();
  const messages =
    locale === "ar" && settings.announcementsAr.length
      ? settings.announcementsAr
      : settings.announcements;

  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (messages.length < 2) return;
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % messages.length);
    }, 4800);
    return () => window.clearInterval(id);
  }, [messages.length]);

  if (messages.length === 0) return null;

  return (
    <div className="relative z-50 border-b border-line/70 bg-ink-2">
      <div className="shell flex h-9 items-center justify-center overflow-hidden">
        <p
          key={index}
          className="animate-fade-in text-center font-display text-[11px] tracking-[0.14em] text-muted uppercase"
        >
          <span className="me-2 inline-block h-1 w-1 translate-y-[-2px] rounded-full bg-gold align-middle" />
          {messages[index]}
        </p>
      </div>
    </div>
  );
}
