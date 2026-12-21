"use client";

import { useState } from "react";
import { useLocale, useSettings } from "../providers";
import { CloseIcon, InfoIcon } from "../ui/icons";

/**
 * Site-wide notice that the catalogue currently holds sample data.
 *
 * This is deliberately visible to customers, not just staff: showing
 * placeholder products as if they were real stock would mislead anyone who
 * tried to order. Turn it off by setting `demoCatalogue: false` in
 * Admin → Settings once real inventory is loaded.
 */
export function DemoBanner() {
  const { dict } = useLocale();
  const settings = useSettings();
  const [dismissed, setDismissed] = useState(false);

  if (!settings.demoCatalogue || dismissed) return null;

  return (
    <div className="border-b border-warn/20 bg-warn/[0.07]">
      <div className="shell flex items-center gap-3 py-2.5">
        <InfoIcon width={16} height={16} className="shrink-0 text-warn" />
        <p className="flex-1 text-[12.5px] leading-snug text-warn/90">
          {dict.common.demoBanner}
        </p>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label={dict.nav.close}
          className="shrink-0 text-warn/70 transition-colors hover:text-warn"
        >
          <CloseIcon width={15} height={15} />
        </button>
      </div>
    </div>
  );
}
