"use client";

import { useEffect, useState } from "react";
import { useLocale, useSettings } from "../providers";
import { CloseIcon, WhatsAppIcon } from "../ui/icons";
import { whatsappLink } from "@/lib/whatsapp";
import { cx } from "../ui/primitives";

/**
 * Floating WhatsApp contact.
 *
 * Renders nothing at all when no number is configured in store settings —
 * a dead "chat with us" button is worse than none, and we will not invent a
 * number. Set it in Admin → Settings, or NEXT_PUBLIC_WHATSAPP_NUMBER.
 */
export function WhatsAppButton() {
  const { locale, dict } = useLocale();
  const settings = useSettings();
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);

  // Appear after a short scroll so it doesn't cover the hero on load.
  useEffect(() => {
    function onScroll() {
      setVisible(window.scrollY > 320);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const base = whatsappLink(settings.whatsappNumber, "");
  if (!base) return null;

  const prompts =
    locale === "ar"
      ? [
          { label: "سؤال عن منتج", text: "مرحباً، لدي سؤال عن أحد المنتجات." },
          { label: "التحقق من التوافق", text: "مرحباً، أريد التأكد من توافق منتج مع سيارتي." },
          { label: "استفسار عن التوصيل", text: "مرحباً، أريد الاستفسار عن التوصيل داخل قطر." },
          { label: "الطلب عبر واتساب", text: "مرحباً، أود تقديم طلب عبر واتساب." },
        ]
      : [
          { label: "Product question", text: "Hi, I have a question about a product." },
          { label: "Check compatibility", text: "Hi, I'd like to check if a product fits my car." },
          { label: "Delivery enquiry", text: "Hi, I'd like to ask about delivery in Qatar." },
          { label: "Order on WhatsApp", text: "Hi, I'd like to place an order on WhatsApp." },
        ];

  return (
    <div
      className={cx(
        "fixed bottom-5 end-5 z-[80] flex flex-col items-end gap-3 transition-all duration-300 sm:bottom-7 sm:end-7",
        visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0",
      )}
    >
      {open ? (
        <div className="animate-fade-up w-64 overflow-hidden rounded-2xl border border-line-2 bg-card shadow-[0_30px_70px_-25px_rgba(0,0,0,1)]">
          <div className="border-b border-line px-4 py-3">
            <p className="font-display text-[12px] uppercase tracking-[0.12em] text-fg">
              {dict.common.whatsapp}
            </p>
          </div>
          <div className="p-2">
            {prompts.map((p) => (
              <a
                key={p.label}
                href={whatsappLink(settings.whatsappNumber, p.text) ?? base}
                target="_blank"
                rel="noopener noreferrer"
                className="block rounded-xl px-3 py-2.5 text-[13.5px] text-muted transition-colors hover:bg-card-2 hover:text-fg"
              >
                {p.label}
              </a>
            ))}
          </div>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={dict.common.whatsapp}
        className="flex h-13 w-13 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_14px_36px_-10px_rgba(37,211,102,0.7)] transition-transform duration-200 hover:scale-105 active:scale-95"
      >
        {open ? <CloseIcon width={22} height={22} /> : <WhatsAppIcon width={24} height={24} />}
      </button>
    </div>
  );
}
