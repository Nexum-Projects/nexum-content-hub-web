import type { CmsResource } from "@/lib/cms-resources";

/** Módulos públicos del API (`ProjectModule`); cada uno se llama igual que el recurso del plan que lo habilita. */
export type ProjectModule = Extract<CmsResource, "RESERVATIONS" | "STORE">;

export type ProjectModuleStatus = {
  module: ProjectModule;
  inPlan: boolean;
  enabled: boolean;
  /** Visible en el sitio público: incluido en el plan y encendido. */
  active: boolean;
};
