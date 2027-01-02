// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import { Calendar } from "./calendar";

it("cambia de mes y selecciona un día", async () => {
  const onSelect = vi.fn();
  const { container } = render(<Calendar defaultMonth={new Date(2027, 0, 1)} mode="single" onSelect={onSelect} />);

  expect(container.querySelector('[data-slot="calendar"]')).toBeTruthy();
  expect(container.querySelector(".lucide-chevron-left")).toBeTruthy();
  await userEvent.click(screen.getByRole("button", { name: /next/i }));
  await userEvent.click(screen.getByRole("button", { name: /February 10/ }));
  expect((onSelect.mock.calls[0][0] as Date).toDateString()).toBe(new Date(2027, 1, 10).toDateString());
});
