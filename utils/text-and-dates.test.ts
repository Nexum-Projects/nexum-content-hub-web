import { expect, it } from "vitest";

import { composeDateTime, splitDateTime } from "./events-datetime";
import { normalizeText } from "./helpers/normalize-text";

it.each([
  ["  ¡Café de Reyes!  ", "cafe-de-reyes"],
  ["--a---b--", "a-b"],
  ["???", ""],
])("normaliza %j como %j", (text, expected) => {
  expect(normalizeText(text)).toBe(expected);
});

it("quita la extensión solo en nombres de archivo", () => {
  expect(normalizeText({ text: "Menú.final.PNG", isFileName: true })).toBe("menu-final");
  expect(normalizeText({ text: ".env", isFileName: true })).toBe("env");
  expect(normalizeText({ text: "v1.2" })).toBe("v1-2");
});

it("separa y compone fecha y hora", () => {
  expect(splitDateTime("2027-01-01T08:30:00")).toEqual({ date: "2027-01-01", time: "08:30" });
  expect(splitDateTime()).toEqual({ date: "", time: "" });
  expect(composeDateTime("2027-01-01", "08:30")).toBe("2027-01-01T08:30");
  expect(composeDateTime("2027-01-01", " ")).toBe("2027-01-01T00:00");
  expect(composeDateTime(undefined, "08:30")).toBe("");
});
