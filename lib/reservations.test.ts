import { describe, expect, it } from "vitest";

import { addSlots, emptyHtmlToNull, formatCalendarDate } from "./reservations";
import { parseReservationListQuery } from "./project-list-query";

describe("reservas", () => {
  it("muestra el día guardado, sin moverlo por la zona horaria", () => {
    expect(formatCalendarDate("2027-01-10")).toMatch(/10.*ene.*2027/);
  });

  it("repetir día y hora cambia los cupos en lugar de duplicar", () => {
    const slots = [{ weekday: "MONDAY" as const, startTime: "09:00:00", capacity: 1 }];
    expect(addSlots(slots, ["MONDAY", "FRIDAY"], "09:00", 3)).toEqual([
      { weekday: "MONDAY", startTime: "09:00", capacity: 3 },
      { weekday: "FRIDAY", startTime: "09:00", capacity: 3 },
    ]);
  });

  it.each([["<p></p>"], ["<p>&nbsp;</p>"], [""], [null]])("%j cuenta como texto vacío", (html) => {
    expect(emptyHtmlToNull(html)).toBeNull();
  });

  it("conserva el texto con contenido", () => expect(emptyHtmlToNull("<p>Hola</p>")).toBe("<p>Hola</p>"));
});

describe("consulta del listado", () => {
  const today = "2027-01-10";

  it("sin filtros, muestra de hoy en adelante por fecha", () => {
    expect(parseReservationListQuery({}, today)).toMatchObject({ from: today, to: undefined, status: undefined, orderBy: "date", order: "ASC" });
  });

  it.each([
    [{ when: "past" }, { from: undefined, to: "2027-01-09" }],
    [{ when: "any" }, { from: undefined, to: undefined }],
    [{ when: "past", day: "2027-02-01" }, { from: "2027-02-01", to: "2027-02-01" }],
    [{ day: "ayer" }, { from: today, to: undefined }],
    [{ status: "confirmed" }, { status: "CONFIRMED" }],
    [{ status: "otro" }, { status: undefined }],
  ])("%j", (raw, expected) => expect(parseReservationListQuery(raw, today)).toMatchObject(expected));
});
