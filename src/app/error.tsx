"use client";

import { useEffect } from "react";

/** Route-level error boundary for the Main Website. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[app] page render failed:", error);
  }, [error]);

  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <h1 className="font-display text-2xl font-bold tracking-tight text-heading sm:text-3xl">
        Something went wrong
      </h1>
      <p className="mt-2 max-w-md text-sm text-neutral-400">
        An unexpected error occurred while loading this page.
        {error.digest ? ` (ref: ${error.digest})` : ""}
      </p>
      <button
        type="button"
        onClick={reset}
        className="ms-btn-primary mt-6"
      >
        Try again
      </button>
    </main>
  );
}
