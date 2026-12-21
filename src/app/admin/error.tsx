"use client";

import Link from "next/link";
import { useEffect } from "react";
import { buttonClass } from "@/components/ui/primitives";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Admin error:", error);
  }, [error]);

  // An unauthorised throw from requireAdmin() lands here. Say so plainly
  // rather than showing an operator a generic failure.
  const unauthorised = error.message.startsWith("Unauthorised");

  return (
    <div className="flex min-h-screen items-center justify-center bg-ink px-4">
      <div className="w-full max-w-md rounded-2xl border border-line bg-card px-6 py-7 text-center">
        <h1 className="font-display text-[20px] text-fg">
          {unauthorised ? "Your admin session has expired" : "Something went wrong"}
        </h1>
        <p className="mt-3 text-[13.5px] leading-relaxed text-muted">
          {unauthorised
            ? "Sign in again to continue. Nothing was changed."
            : "This screen failed to load. No changes were saved."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          {unauthorised ? (
            <Link href="/admin/login" className={buttonClass("primary", "sm")}>
              Sign in
            </Link>
          ) : (
            <button type="button" onClick={reset} className={buttonClass("primary", "sm")}>
              Try again
            </button>
          )}
          <Link href="/admin" className={buttonClass("secondary", "sm")}>
            Dashboard
          </Link>
        </div>
        {error.digest ? (
          <p className="mt-6 font-mono text-[11px] text-faint">Reference: {error.digest}</p>
        ) : null}
      </div>
    </div>
  );
}
