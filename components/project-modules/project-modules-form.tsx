"use client";

import { unstable_rethrow, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { setProjectModule } from "@/app/actions/content/modules";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { CMS_RESOURCE_LABELS } from "@/lib/cms-resources";
import type { ProjectModule, ProjectModuleStatus } from "@/lib/project-modules";

const MODULE_DESCRIPTIONS: Record<ProjectModule, string> = {
  RESERVATIONS: "Los clientes reservan y pagan la degustación desde el sitio público.",
  STORE: "Los clientes compran productos del café desde el sitio público.",
};

function statusText({ inPlan, enabled, active }: ProjectModuleStatus) {
  if (active) {
    return "Visible en el sitio";
  }
  if (!inPlan) {
    return enabled ? "Oculto: fuera del plan" : "No incluido en el plan";
  }
  return "Apagado";
}

export function ProjectModulesForm({ projectId, modules }: Readonly<{ projectId: string; modules: ProjectModuleStatus[] }>) {
  const router = useRouter();
  const [saving, setSaving] = useState<ProjectModule | null>(null);

  async function onToggle({ module, inPlan, enabled }: ProjectModuleStatus) {
    if (saving || (!inPlan && !enabled)) {
      return;
    }
    const label = CMS_RESOURCE_LABELS[module];
    setSaving(module);
    try {
      const result = await setProjectModule(projectId, module, !enabled);
      if (result.status === "error") {
        toast.error(result.errors[0]?.title ?? "No se pudo cambiar el módulo", { description: result.errors[0]?.message });
        return;
      }
      toast.success(enabled ? `${label}: apagado` : `${label}: encendido`);
      router.refresh();
    } catch (error) {
      unstable_rethrow(error);
      toast.error("No se pudo cambiar el módulo", { description: "Revisa tu conexión e intenta de nuevo." });
    } finally {
      setSaving(null);
    }
  }

  return (
    <ul className="divide-y rounded-lg border">
      {modules.map((status) => {
        const { module, inPlan, enabled, active } = status;
        return (
          <li className="flex items-center justify-between gap-4 p-4" key={module}>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold" id={`module-${module}`}>
                  {CMS_RESOURCE_LABELS[module]}
                </h2>
                <Badge variant={active ? "success" : "secondary"}>{statusText(status)}</Badge>
              </div>
              <p className="text-sm text-muted-foreground" id={`module-${module}-help`}>
                {MODULE_DESCRIPTIONS[module]}
                {inPlan ? null : " Para activarlo, un super administrador debe incluirlo en el plan del proyecto."}
              </p>
            </div>
            <Switch
              aria-describedby={`module-${module}-help`}
              aria-labelledby={`module-${module}`}
              // aria-disabled y no disabled, que quitaría el foco del teclado.
              aria-disabled={saving !== null || (!inPlan && !enabled)}
              checked={enabled}
              className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
              onClick={() => onToggle(status)}
            />
          </li>
        );
      })}
    </ul>
  );
}
