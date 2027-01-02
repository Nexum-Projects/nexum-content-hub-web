import { getMemberPermissions, getMyPermissions } from "@/app/actions/content/permissions";
import { MemberPermissionsForm } from "@/components/project-members/member-permissions-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { CMS_RESOURCES } from "@/lib/cms-resources";

export async function MemberPermissionsSection({
  isOwner,
  memberId,
  projectId,
}: Readonly<{ isOwner: boolean; memberId: string; projectId: string }>) {
  if (isOwner) {
    return <p className="text-sm text-muted-foreground">El propietario tiene acceso total a las secciones del plan.</p>;
  }

  // El owner (y el super admin) recibe el plan completo en `me/permissions`: sus claves son los recursos del plan.
  const [memberPermissions, planPermissions] = await Promise.all([
    getMemberPermissions(projectId, memberId),
    getMyPermissions(projectId),
  ]);

  if (memberPermissions.status === "success" && planPermissions.status === "success") {
    return (
      <MemberPermissionsForm
        initialPermissions={memberPermissions.data}
        memberId={memberId}
        planResources={CMS_RESOURCES.filter((resource) => planPermissions.data[resource] !== undefined)}
        projectId={projectId}
      />
    );
  }

  const message = [memberPermissions, planPermissions]
    .flatMap((result) => (result.status === "error" ? [result.errors[0]?.message] : []))
    .find((text) => text !== undefined);

  return (
    <Alert className="border-warning/30 bg-warning/10">
      <AlertTitle>No se cargaron los permisos</AlertTitle>
      <AlertDescription>{message ?? "Error del API."}</AlertDescription>
    </Alert>
  );
}
