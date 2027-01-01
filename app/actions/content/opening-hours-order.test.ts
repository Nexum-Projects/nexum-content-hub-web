import { beforeEach, expect, it, vi } from "vitest";

const { api } = vi.hoisted(() => ({ api: { get: vi.fn() } }));
vi.mock("@/app/actions/baseAxios", () => ({ default: api }));

import { fetchOpeningHoursPage } from "./fetch-paginated-lists";

const DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
const hours = [...DAYS].sort().map((day) => ({ id: day, day, startTime: "08:00", isPublished: day !== "SUNDAY" }));

async function days(params: Record<string, string>) {
  const result = await fetchOpeningHoursPage("p1", params);
  return result.status === "success" ? result.data.items.map((item) => item.day) : result.errors;
}

beforeEach(() => api.get.mockResolvedValue({ data: { data: hours } }));

it("ordena la semana de lunes a domingo, y al revés en descendente", async () => {
  expect(await days({})).toEqual(DAYS);
  expect(await days({ orderBy: "day", order: "DESC" })).toEqual([...DAYS].reverse());
});

it("respeta los filtros y la página", async () => {
  expect(await days({ day: "FRIDAY" })).toEqual(["FRIDAY"]);
  expect(await days({ pub: "draft" })).toEqual(["SUNDAY"]);

  api.get.mockResolvedValue({ data: { data: [...hours, ...hours] } });
  expect(await days({ page: "2", limit: "10" })).toEqual(["SATURDAY", "SATURDAY", "SUNDAY", "SUNDAY"]);
});
