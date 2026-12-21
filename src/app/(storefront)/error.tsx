"use client";

import Link from "next/link";
import { useEffect } from "react";
import { buttonClass } from "@/components/ui/primitives";
import { AlertIcon } from "@/components/ui/icons";

/**
 * Storefront error boundary. It says what is known and nothing more: we do
 * not tell the customer their order failed when we do not know that, and we
 * do not show them a stack trace.
 */
export default function StorefrontError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Replace with a real error reporter (Sentry or similar) before launch.
    console.error("Storefront error:", error);
  }, [error]);

  return (
    <div className="shell flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full border border-warn/30 bg-warn/10 text-warn">
        <AlertIcon width={24} height={24} />
      </span>
      <h1 className="mt-6 text-[clamp(1.6rem,4.5vw,2.4rem)] leading-tight">
        Something went wrong at our end.
      </h1>
      <p className="mt-4 max-w-md text-[14.5px] leading-relaxed text-muted">
        This page failed to load. Nothing you were doing has been lost — your cart is
        stored in this browser, and no order is placed until you confirm it at checkout.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button type="button" onClick={reset} className={buttonClass("primary", "md")}>
          Try again
        </button>
        <Link href="/" className={buttonClass("secondary", "md")}>
          Back to home
        </Link>
      </div>

      {error.digest ? (
        <p className="mt-8 font-mono text-[11.5px] text-faint">
          Reference: {error.digest}
        </p>
      ) : null}
    </div>
  );
}
