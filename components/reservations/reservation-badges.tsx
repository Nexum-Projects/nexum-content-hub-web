import { Badge } from "@/components/ui/badge";
import type { ReservationListItem } from "@/lib/reservations";

export function reservationStatusBadge({ status, expired }: Pick<ReservationListItem, "status" | "expired">) {
  switch (status) {
    case "CONFIRMED":
      return <Badge variant="success">Confirmada</Badge>;
    case "NEEDS_ATTENTION":
      return <Badge variant="destructive">Requiere atención</Badge>;
    case "CANCELLED":
      return <Badge variant="inactive">Cancelada</Badge>;
    default:
      return expired ? <Badge variant="inactive">Venció sin pago</Badge> : <Badge variant="warning">Pendiente de pago</Badge>;
  }
}
