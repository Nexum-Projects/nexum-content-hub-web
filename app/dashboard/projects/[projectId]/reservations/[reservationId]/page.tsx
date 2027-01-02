import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getReservation } from "@/app/actions/content/reservations";
import { formatPrice } from "@/app/dashboard/projects/project-components";
import { ReservationActions } from "@/components/reservations/reservation-actions";
import { reservationStatusBadge } from "@/components/reservations/reservation-badges";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTimeGuatemala } from "@/lib/datetime-guatemala";
import { formatCalendarDate, PAYMENT_STATUS_LABELS, type ReservationDetail, shortTime } from "@/lib/reservations";

type Row = readonly [label: string, value: React.ReactNode];

function Details({ title, rows }: Readonly<{ title: string; rows: readonly Row[] }>) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="space-y-3 text-sm">
          {rows.map(([label, value]) => (
            <div className="grid gap-1 sm:grid-cols-[10rem_minmax(0,1fr)]" key={label}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="whitespace-pre-line wrap-break-word">{value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}

function confirmationText({ status, confirmationSentAt }: ReservationDetail) {
  if (confirmationSentAt) {
    return `Enviada el ${formatDateTimeGuatemala(confirmationSentAt)}`;
  }
  return status === "CONFIRMED" ? "No ha salido. Puedes reenviarla." : "Se envía al confirmar la reserva";
}

function paymentRows({ payment, totalCents }: ReservationDetail): Row[] {
  if (!payment) {
    return [["Estado", "Sin cobro asociado"]];
  }
  const rows: Row[] = [
    ["Estado", PAYMENT_STATUS_LABELS[payment.status]],
    ["Total", formatPrice(totalCents)],
  ];
  if (payment.paidCents !== null) {
    rows.push(["Recibido", formatPrice(payment.paidCents)]);
  }
  if (payment.paidAt) {
    rows.push(["Fecha del pago", formatDateTimeGuatemala(payment.paidAt)]);
  }
  rows.push(["Id. en Recurrente", <span className="break-all font-mono" key="id">{payment.intentId ?? payment.checkoutId}</span>]);
  return rows;
}

export default async function ReservationPage({ params }: Readonly<{ params: Promise<{ projectId: string; reservationId: string }> }>) {
  const { projectId, reservationId } = await params;
  const result = await getReservation(projectId, reservationId);
  if (result.status === "error" && result.errors[0]?.statusCode === 404) {
    notFound();
  }

  const back = (
    <Button asChild variant="outline">
      <Link href={`/dashboard/projects/${projectId}/reservations`}>
        <ArrowLeft className="h-4 w-4" />
        Volver a reservas
      </Link>
    </Button>
  );
  if (result.status === "error") {
    return (
      <div className="mx-auto max-w-5xl space-y-6">
        {back}
        <Alert className="border-destructive/30 bg-destructive/10">
          <AlertTitle>No se pudo cargar la reserva</AlertTitle>
          <AlertDescription>{result.errors[0]?.message}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const reservation = result.data;
  const duplicate = reservation.payment?.duplicateIntentId;
  const visitRows: Row[] = [
    ["Fecha", formatCalendarDate(reservation.date)],
    ["Hora", shortTime(reservation.startTime)],
    ["Personas", reservation.partySize],
    ["Alergias", reservation.allergies ?? "No indicó"],
    ["Comentarios", reservation.notes ?? "Sin comentarios"],
  ];
  if (reservation.status === "PENDING_PAYMENT") {
    visitRows.push(["Plazo para pagar", formatDateTimeGuatemala(reservation.holdExpiresAt)]);
  }
  if (reservation.cancelledAt) {
    visitRows.push(["Cancelada", formatDateTimeGuatemala(reservation.cancelledAt)], ["Motivo", reservation.cancelReason ?? "Sin motivo"]);
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {back}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Reserva {reservation.code}</h1>
          {reservationStatusBadge(reservation)}
        </div>
        <ReservationActions projectId={projectId} reservation={reservation} />
      </div>

      {reservation.status === "NEEDS_ATTENTION" ? (
        <Alert className="border-destructive/30 bg-destructive/10">
          <AlertTitle>Hay un pago, pero la reserva no se confirmó</AlertTitle>
          <AlertDescription>
            El pago llegó tarde, no coincide con el total o la reserva ya estaba cancelada. Confírmala si puedes atenderla; si no,
            cancélala y devuelve el dinero en el panel de Recurrente.
          </AlertDescription>
        </Alert>
      ) : null}
      {duplicate ? (
        <Alert className="border-destructive/30 bg-destructive/10">
          <AlertTitle>El cliente pagó dos veces</AlertTitle>
          <AlertDescription>
            Devuelve el segundo cobro en el panel de Recurrente: <span className="break-all font-mono">{duplicate}</span>
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Details rows={visitRows} title="Visita" />
        <div className="space-y-6">
          <Details
            rows={[
              ["Nombre", reservation.customerName],
              ["Correo", <a className="text-primary hover:underline" href={`mailto:${reservation.customerEmail}`} key="mail">{reservation.customerEmail}</a>],
              ["Teléfono", <a className="text-primary hover:underline" href={`tel:${reservation.customerPhone.replace(/[^+\d]/g, "")}`} key="tel">{reservation.customerPhone}</a>],
              ["Confirmación", confirmationText(reservation)],
            ]}
            title="Cliente"
          />
          <Details rows={paymentRows(reservation)} title="Pago" />
        </div>
      </div>
    </div>
  );
}
