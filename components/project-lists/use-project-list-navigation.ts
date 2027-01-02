"use client";

import { useCallback, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";

/** Cambia los parámetros del listado. Cualquier cambio vuelve a la página 1, salvo que indique otra. */
export function useProjectListNavigation(basePath: string) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const pushParams = useCallback(
    (updates: Record<string, string | null | undefined>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries({ ...updates, page: updates.page ?? "1" })) {
        if (value) {
          next.set(key, value);
        } else {
          next.delete(key);
        }
      }
      startTransition(() => {
        router.replace(`${basePath}?${next}`, { scroll: false });
      });
    },
    [basePath, router, searchParams],
  );

  return { pushParams, isPending, searchParams };
}
