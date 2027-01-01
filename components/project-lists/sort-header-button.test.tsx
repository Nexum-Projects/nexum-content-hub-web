// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import { SortHeaderButton } from "./sort-header-button";

it.each([
  ["createdAt", "ASC", "lucide-arrow-up-down"],
  ["title", "ASC", "lucide-arrow-up"],
  ["title", "DESC", "lucide-arrow-down"],
] as const)("ordenado por %s %s muestra %s", async (orderBy, order, icon) => {
  const onSort = vi.fn();
  render(<SortHeaderButton currentOrder={order} currentOrderBy={orderBy} field="title" label="Título" onSort={onSort} />);

  const button = screen.getByRole("button", { name: "Título" });
  expect(button.querySelector("svg")!.classList.contains(icon)).toBe(true);
  await userEvent.click(button);
  expect(onSort).toHaveBeenCalledWith("title");
});
