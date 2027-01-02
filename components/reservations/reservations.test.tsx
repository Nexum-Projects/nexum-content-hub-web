// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { actions, router, nav, permissions } = vi.hoisted(() => ({
  actions: {
    cancelReservation: vi.fn(),
    fetchReservationsPage: vi.fn(),
    getReservation: vi.fn(),
    getReservationSettings: vi.fn(),
    checkReservationPayment: vi.fn(),
    confirmReservation: vi.fn(),
    resendReservationConfirmation: vi.fn(),
    saveReservationSettings: vi.fn(),
  },
  router: { replace: vi.fn(), refresh: vi.fn() },
  nav: { params: new URLSearchParams() },
  permissions: { write: true },
}));
vi.mock("@/app/actions/content/reservations", () => actions);
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => router,
  useSearchParams: () => nav.params,
}));
vi.mock("@/components/app/project-permissions", () => ({
  useCanWrite: () => permissions.write,
  WriteOnly: ({ children }: { children: React.ReactNode }) => (permissions.write ? children : null),
}));
vi.mock("@/components/content/content-form-controls", () => ({
  RichTextEditor: ({ label, onChange, value }: { label: string; onChange: (value: string) => void; value: string }) => (
    <input aria-label={label} onChange={(event) => onChange(event.target.value)} value={value} />
  ),
}));

import type { ReservationDetail, ReservationListItem, ReservationSettings } from "@/lib/reservations";

import ReservationPage from "@/app/dashboard/projects/[projectId]/reservations/[reservationId]/page";
import ReservationsPage from "@/app/dashboard/projects/[projectId]/reservations/page";
import ReservationSettingsPage from "@/app/dashboard/projects/[projectId]/reservations/settings/page";

import { ReservationActions } from "./reservation-actions";
import { ReservationSettingsForm } from "./reservation-settings-form";
import { ReservationsListClient } from "./reservations-list-client";

const user = userEvent.setup({ delay: null, pointerEventsCheck: 0 });
const button = (name: string) => screen.queryByRole("button", { name });

const item: ReservationListItem = {
  id: "r1",
  code: "ABC123",
  status: "CONFIRMED",
  expired: false,
  date: "2027-01-10",
  startTime: "09:00:00",
  partySize: 3,
  totalCents: 120000,
  customerName: "Ana",
  customerEmail: "ana@example.com",
  customerPhone: "+502 5555",
  createdAt: "2027-01-01T00:00:00Z",
  paidTwice: false,
};
const detail = (values: Partial<ReservationDetail>): ReservationDetail => ({
  ...item,
  unitPriceCents: 40000,
  allergies: null,
  notes: null,
  holdExpiresAt: "2027-01-01T00:30:00Z",
  cancelledAt: null,
  cancelReason: null,
  confirmationSentAt: null,
  payment: null,
  ...values,
});
const settings: ReservationSettings = {
  priceCents: 40000,
  minParty: 1,
  maxParty: 9,
  minAdvanceDays: 1,
  maxAdvanceDays: 60,
  holdMinutes: 30,
  termsHtml: "<p>Sin reembolso</p>",
  instructionsHtml: null,
  internalEmail: null,
  slots: [{ weekday: "MONDAY", startTime: "09:00:00", capacity: 1 }],
  blockedDates: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  nav.params = new URLSearchParams();
  permissions.write = true;
  for (const action of Object.values(actions)) {
    action.mockResolvedValue({ status: "success", data: null });
  }
});

describe("listado", () => {
  const meta = { page: 1, limit: 10, totalObjects: 1, totalPages: 1, hasPreviousPage: false, hasNextPage: false };
  const show = (values: Partial<ReservationListItem>) =>
    render(<ReservationsListClient meta={meta} projectId="p1" reservations={[{ ...item, ...values }]} />);

  it.each<[Partial<ReservationListItem>, string]>([
    [{}, "Confirmada"],
    [{ status: "NEEDS_ATTENTION" }, "Requiere atención"],
    [{ status: "PENDING_PAYMENT" }, "Pendiente de pago"],
    [{ status: "PENDING_PAYMENT", expired: true }, "Venció sin pago"],
    [{ status: "CANCELLED" }, "Cancelada"],
    [{ paidTwice: true }, "Pagada dos veces"],
  ])("%j se ve como «%s»", (values, label) => {
    show(values);
    expect(within(screen.getByRole("table")).getByText(label)).toBeTruthy();
  });

  it("cada reserva lleva a su detalle", () => {
    show({});
    expect(screen.getByRole("link", { name: "ABC123" }).getAttribute("href")).toBe("/dashboard/projects/p1/reservations/r1");
  });

  it("sin resultados, dice cómo ver los días pasados", () => {
    render(<ReservationsListClient meta={{ ...meta, totalObjects: 0 }} projectId="p1" reservations={[]} />);
    expect(screen.getAllByText(/Para ver días pasados/)).toHaveLength(2);
  });
});

describe("acciones", () => {
  const show = (values: Partial<ReservationDetail>) => render(<ReservationActions projectId="p1" reservation={detail(values)} />);
  const payment = { status: "SUCCEEDED" } as ReservationDetail["payment"];

  it.each<[Partial<ReservationDetail>, string[]]>([
    [{ status: "CONFIRMED", payment }, ["Reenviar confirmación", "Comprobar pago", "Cancelar reserva"]],
    [{ status: "NEEDS_ATTENTION", payment }, ["Confirmar reserva", "Comprobar pago", "Cancelar reserva"]],
    [{ status: "PENDING_PAYMENT" }, ["Cancelar reserva"]],
    [{ status: "CANCELLED", payment }, ["Comprobar pago"]],
  ])("%j ofrece %j", (values, names) => {
    show(values);
    expect(screen.getAllByRole("button").map((element) => element.textContent)).toEqual(names);
  });

  it("con permiso de lectura no ofrece ninguna", () => {
    permissions.write = false;
    show({});
    expect(screen.queryAllByRole("button")).toEqual([]);
  });

  it("cancelar pide confirmación y envía el motivo", async () => {
    show({});
    await user.click(button("Cancelar reserva")!);
    expect(actions.cancelReservation).not.toHaveBeenCalled();

    const dialog = within(screen.getByRole("alertdialog"));
    await user.type(dialog.getByLabelText(/Motivo/), "Cerrado");
    await user.click(dialog.getByRole("button", { name: "Cancelar reserva" }));
    expect(actions.cancelReservation).toHaveBeenCalledExactlyOnceWith("p1", "r1", "Cerrado");
  });

  it("confirmar pide confirmación", async () => {
    show({ status: "NEEDS_ATTENTION" });
    await user.click(button("Confirmar reserva")!);
    expect(actions.confirmReservation).not.toHaveBeenCalled();
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Confirmar reserva" }));
    expect(actions.confirmReservation).toHaveBeenCalledExactlyOnceWith("p1", "r1");
  });

  it("reenvía la confirmación y comprueba el pago", async () => {
    show({ payment });
    await user.click(button("Reenviar confirmación")!);
    await user.click(button("Comprobar pago")!);
    expect(actions.resendReservationConfirmation).toHaveBeenCalledWith("p1", "r1");
    expect(actions.checkReservationPayment).toHaveBeenCalledWith("p1", "r1");
  });
});

describe("configuración", () => {
  const show = (values: Partial<ReservationSettings> = {}) =>
    render(<ReservationSettingsForm projectId="p1" settings={{ ...settings, ...values }} />);
  const save = async () => {
    await user.click(button("Guardar configuración")!);
    return actions.saveReservationSettings.mock.lastCall?.[1] as ReservationSettings;
  };
  const write = async (label: string, value: string) => {
    await user.clear(screen.getByLabelText(label));
    await user.type(screen.getByLabelText(label), value);
  };

  it("sin cambios, guarda lo mismo que recibió", async () => {
    show();
    expect(await save()).toEqual(settings);
  });

  it("convierte el precio a centavos sin perder decimales", async () => {
    show();
    await write("Precio por persona (Q)", "19.99");
    expect(await save()).toMatchObject({ priceCents: 1999 });
  });

  it("vaciar las condiciones las deja sin configurar", async () => {
    show({ termsHtml: "<p></p>" });
    expect(await save()).toMatchObject({ termsHtml: null });
  });

  it("agrega una hora a varios días y quita otra", async () => {
    show();
    await user.click(screen.getByLabelText("Viernes"));
    await user.click(screen.getByLabelText("Sábado"));
    await user.type(screen.getByLabelText("Hora"), "10:30");
    await write("Reservas a la vez", "2");
    await user.click(button("Agregar hora")!);
    await user.click(button("Quitar Lunes 09:00")!);
    expect((await save()).slots).toEqual([
      { weekday: "FRIDAY", startTime: "10:30", capacity: 2 },
      { weekday: "SATURDAY", startTime: "10:30", capacity: 2 },
    ]);
  });

  it("bloquea una fecha con su motivo", async () => {
    show();
    await user.type(screen.getByLabelText("Fecha"), "2027-04-01");
    await user.type(screen.getByLabelText("Motivo (opcional)"), "Feriado");
    await user.click(button("Bloquear fecha")!);
    expect((await save()).blockedDates).toEqual([{ date: "2027-04-01", reason: "Feriado" }]);
  });

  it("con permiso de lectura no se puede editar ni guardar", () => {
    permissions.write = false;
    show();
    expect(screen.getByRole("group")).toHaveProperty("disabled", true);
    expect(screen.queryByLabelText("Condiciones")).toBeNull();
    expect(button("Guardar configuración")).toBeNull();
  });
});

describe("páginas", () => {
  const failure = (statusCode: number) => ({ status: "error", errors: [{ title: "Error", message: "No responde", statusCode }] });
  const payment = {
    status: "SUCCEEDED" as const,
    method: "payment",
    amountCents: 120000,
    paidCents: 120000,
    checkoutId: "ch_1",
    intentId: "in_1",
    duplicateIntentId: null,
    paidAt: "2027-01-02T04:00:00Z",
  };

  async function openDetail(values: Partial<ReservationDetail>) {
    actions.getReservation.mockResolvedValue({ status: "success", data: detail(values) });
    render(await ReservationPage({ params: Promise.resolve({ projectId: "p1", reservationId: "r1" }) }));
  }

  it("el detalle muestra alergias, pago y que el correo no ha salido", async () => {
    await openDetail({ allergies: "Nueces", payment });
    for (const text of ["Nueces", "Pagado", "in_1", "No ha salido. Puedes reenviarla."]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
    expect(screen.queryByText("El cliente pagó dos veces")).toBeNull();
  });

  it("avisa de un pago sin confirmar y de un segundo cobro por devolver", async () => {
    await openDetail({ status: "NEEDS_ATTENTION", payment: { ...payment, duplicateIntentId: "in_2" } });
    expect(screen.getByText("Hay un pago, pero la reserva no se confirmó")).toBeTruthy();
    expect(screen.getByText("El cliente pagó dos veces")).toBeTruthy();
    expect(screen.getByText("in_2")).toBeTruthy();
  });

  it("una cancelada muestra el motivo y una pendiente, su plazo", async () => {
    await openDetail({ status: "CANCELLED", cancelledAt: "2027-01-02T04:00:00Z", cancelReason: "Avisó por teléfono" });
    expect(screen.getByText("Avisó por teléfono")).toBeTruthy();
    await openDetail({ status: "PENDING_PAYMENT", confirmationSentAt: "2027-01-02T04:00:00Z" });
    expect(screen.getByText("Plazo para pagar")).toBeTruthy();
    expect(screen.getByText(/^Enviada el/)).toBeTruthy();
  });

  it("si la API falla, cada página lo dice; si la reserva no existe, responde 404", async () => {
    const params = Promise.resolve({ projectId: "p1", reservationId: "r1" });
    for (const action of [actions.getReservation, actions.getReservationSettings, actions.fetchReservationsPage]) {
      action.mockResolvedValue(failure(503));
    }
    render(await ReservationPage({ params }));
    render(await ReservationSettingsPage({ params }));
    render(await ReservationsPage({ params, searchParams: Promise.resolve({}) }));
    expect(screen.getAllByText("No responde")).toHaveLength(3);

    actions.getReservation.mockResolvedValue(failure(404));
    await expect(ReservationPage({ params })).rejects.toThrow();
  });
});
