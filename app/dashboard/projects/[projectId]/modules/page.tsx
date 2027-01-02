import { getProjectSummary } from "@/app/actions/content";
import { assertCanViewProjectMembers } from "@/app/actions/content/can-view-project-members";
import { getProjectModules } from "@/app/actions/content/modules";
import { ProjectModulesForm } from "@/components/project-modules/project-modules-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default async function ProjectModulesPage({ params }: Readonly<{ params: Promise<{ projectId: string }> }>) {
  const { projectId } = await params;
  // Encender módulos exige el mismo acceso que gestionar miembros (`ProjectAccessMode.MANAGE`).
  await assertCanViewProjectMembers(projectId);
  const [project, modules] = await Promise.all([getProjectSummary(projectId), getProjectModules(projectId)]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">{project.status === "success" ? project.data.name : "Proyecto"}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Módulos</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Decide qué funciones ven los clientes en el sitio público. Apagar un módulo no borra sus datos.
        </p>
      </div>
      {modules.status === "success" ? (
        <ProjectModulesForm modules={modules.data} projectId={projectId} />
      ) : (
        <Alert className="border-destructive/30 bg-destructive/10">
          <AlertTitle>No se pudieron cargar los módulos</AlertTitle>
          <AlertDescription>{modules.errors[0]?.message}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
