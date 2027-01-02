"use client";

import { useState } from "react";

import {
  cancelReservation,
  checkReservationPayment,
  confirmReservation,
  resendReservationConfirmation,
} from "@/app/actions/content/reservations";
import { WriteOnly } from "@/components/app/project-permissions";
import { useEntityAction } from "@/components/project-lists/use-entity-action";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ReservationDetail } from "@/lib/reservations";

export function ReservationActions({ projectId, reservation }: Readonly<{ projectId: string; reservation: ReservationDetail }>) {
  const { pending, runAction } = useEntityAction();
  const [reason, setReason] = useState("");
  const { id, status, payment } = reservation;

  return (
    <WriteOnly>
      <div className="flex flex-wrap gap-2">
        {status === "NEEDS_ATTENTION" ? (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button disabled={pending}>Confirmar reserva</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>¿Confirmar esta reserva?</AlertDialogTitle>
                <AlertDialogDescription>
                  Revisa antes el pago y que haya lugar: se confirma aunque esa hora ya esté llena. El cliente recibirá el correo de
                  confirmación.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Volver</AlertDialogCancel>
                <AlertDialogAction onClick={() => runAction(() => confirmReservation(projectId, id), { success: "Reserva confirmada" })}>
                  Confirmar reserva
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : null}

        {status === "CONFIRMED" ? (
          <Button
            disabled={pending}
            onClick={() => runAction(() => resendReservationConfirmation(projectId, id), { success: "Correo enviado al cliente" })}
            variant="outline"
          >
            Reenviar confirmación
          </Button>
        ) : null}

        {payment ? (
          <Button
            disabled={pending}
            onClick={() => runAction(() => checkReservationPayment(projectId, id), { success: "Pago consultado en Recurrente" })}
            variant="outline"
          >
            Comprobar pago
          </Button>
        ) : null}

        {status === "CANCELLED" ? null : (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button disabled={pending} variant="destructive">
                Cancelar reserva
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>¿Cancelar esta reserva?</AlertDialogTitle>
                <AlertDialogDescription>
                  No se puede deshacer y la hora queda libre. El cliente no recibe aviso, y si ya pagó, la devolución se hace en el panel
                  de Recurrente.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <div className="space-y-2">
                <Label htmlFor="cancel-reason">Motivo (opcional, solo lo ve el equipo)</Label>
                <Textarea id="cancel-reason" maxLength={500} onChange={(event) => setReason(event.target.value)} value={reason} />
              </div>
              <AlertDialogFooter>
                <AlertDialogCancel>Volver</AlertDialogCancel>
                <AlertDialogAction
                  className={buttonVariants({ variant: "destructive" })}
                  onClick={() => runAction(() => cancelReservation(projectId, id, reason), { success: "Reserva cancelada" })}
                >
                  Cancelar reserva
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
    </WriteOnly>
  );
}
