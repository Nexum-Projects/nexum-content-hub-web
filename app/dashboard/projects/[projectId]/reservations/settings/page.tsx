import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { getReservationSettings } from "@/app/actions/content/reservations";
import { ReservationSettingsForm } from "@/components/reservations/reservation-settings-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default async function ReservationSettingsPage({ params }: Readonly<{ params: Promise<{ projectId: string }> }>) {
  const { projectId } = await params;
  const result = await getReservationSettings(projectId);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Button asChild variant="outline">
        <Link href={`/dashboard/projects/${projectId}/reservations`}>
          <ArrowLeft className="h-4 w-4" />
          Volver a reservas
        </Link>
      </Button>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Configuración de reservas</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Para que los clientes puedan reservar hacen falta precio, horarios y condiciones, y que el propietario encienda Reservas en Módulos.
        </p>
      </div>
      {result.status === "success" ? (
        <ReservationSettingsForm projectId={projectId} settings={result.data} />
      ) : (
        <Alert className="border-destructive/30 bg-destructive/10">
          <AlertTitle>No se pudo cargar la configuración</AlertTitle>
          <AlertDescription>{result.errors[0]?.message}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
