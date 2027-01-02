import type { WeekDay } from "@/utils/helpers/humanize-enum";

export const RESERVATION_STATUSES = ["PENDING_PAYMENT", "CONFIRMED", "NEEDS_ATTENTION", "CANCELLED"] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

export type ReservationListItem = {
  id: string;
  code: string;
  status: ReservationStatus;
  /** Sin pagar y con el plazo agotado: la API no lo guarda como estado. */
  expired: boolean;
  date: string;
  startTime: string;
  partySize: number;
  totalCents: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  createdAt: string;
  paidTwice: boolean;
};

export type ReservationPayment = {
  status: "OPEN" | "PROCESSING" | "FAILED" | "SUCCEEDED";
  method: string | null;
  amountCents: number;
  paidCents: number | null;
  checkoutId: string;
  intentId: string | null;
  duplicateIntentId: string | null;
  paidAt: string | null;
};

export type ReservationDetail = Omit<ReservationListItem, "paidTwice"> & {
  unitPriceCents: number;
  allergies: string | null;
  notes: string | null;
  holdExpiresAt: string;
  cancelledAt: string | null;
  cancelReason: string | null;
  confirmationSentAt: string | null;
  payment: ReservationPayment | null;
};

export type ReservationSlot = { weekday: WeekDay; startTime: string; capacity: number };
export type ReservationBlockedDate = { date: string; reason: string | null };

/** Se lee y se guarda completa: guardar reemplaza también horas y fechas bloqueadas. */
export type ReservationSettings = {
  priceCents: number | null;
  minParty: number;
  maxParty: number;
  minAdvanceDays: number;
  maxAdvanceDays: number;
  holdMinutes: number;
  termsHtml: string | null;
  instructionsHtml: string | null;
  internalEmail: string | null;
  slots: ReservationSlot[];
  blockedDates: ReservationBlockedDate[];
};

export const WEEK_DAYS: readonly WeekDay[] = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];

export const PAYMENT_STATUS_LABELS: Record<ReservationPayment["status"], string> = {
  OPEN: "Sin pagar",
  PROCESSING: "Transferencia en camino",
  FAILED: "Transferencia fallida",
  SUCCEEDED: "Pagado",
};

const calendarDate = new Intl.DateTimeFormat("es-GT", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
  weekday: "short",
  year: "numeric",
});

/** Fecha sin hora (`2027-01-10`): no se convierte de zona, o saldría el día anterior. */
export function formatCalendarDate(date: string): string {
  return calendarDate.format(new Date(`${date}T00:00:00Z`));
}

export function shortTime(time: string): string {
  return time.slice(0, 5);
}

export function todayInGuatemala(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Guatemala" }).format(new Date());
}

/** Mismo día y hora: la última capacidad sustituye a la anterior. */
export function addSlots(slots: ReservationSlot[], days: readonly WeekDay[], startTime: string, capacity: number): ReservationSlot[] {
  const kept = slots.filter((slot) => !(days.includes(slot.weekday) && shortTime(slot.startTime) === startTime));
  return [...kept, ...days.map((weekday) => ({ weekday, startTime, capacity }))].sort((a, b) => a.startTime.localeCompare(b.startTime));
}

/** El editor deja etiquetas vacías al borrar el texto. */
export function emptyHtmlToNull(html: string | null): string | null {
  return html?.replace(/<[^<>]*>|&nbsp;/g, "").trim() ? html : null;
}
