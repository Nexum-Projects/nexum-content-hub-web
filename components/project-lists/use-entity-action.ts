"use client";

import { unstable_rethrow, useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import type { ActionResponse } from "@/app/actions/types";
import { describeServerActionClientError } from "@/lib/upload-limits";

/** Ejecuta una acción del servidor, avisa del resultado y recarga el listado. */
export function useEntityAction() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function runAction(
    action: () => ActionResponse<unknown>,
    messages: { success: string; error?: string },
    onSuccess?: () => void,
  ) {
    const fallback = messages.error ?? "No se pudo completar";
    startTransition(async () => {
      try {
        const result = await action();
        if (result.status === "error") {
          toast.error(result.errors[0]?.title ?? fallback, { description: result.errors[0]?.message });
          return;
        }
        toast.success(messages.success);
        onSuccess?.();
        router.refresh();
      } catch (error) {
        unstable_rethrow(error);
        console.error("[entity-action]", error);
        toast.error(fallback, { description: describeServerActionClientError(error) });
      }
    });
  }

  return { pending, runAction };
}
