"use client";

import { useSyncExternalStore } from "react";

import { sanitizeHtml } from "@/utils/helpers/sanitize-html";

const noSubscription = () => () => {};

/** Único punto que inserta HTML del editor. El servidor no emite HTML: se limpia y se pinta en el navegador. */
export function SafeHtml({ className, fallback, html }: { className?: string; fallback: string; html?: string | null }) {
  const isBrowser = useSyncExternalStore(noSubscription, () => true, () => false);

  if (!html?.trim()) {
    return (
      <div className={className}>
        <p>{fallback}</p>
      </div>
    );
  }

  return <div className={className} dangerouslySetInnerHTML={{ __html: isBrowser ? sanitizeHtml(html) : "" }} />;
}
