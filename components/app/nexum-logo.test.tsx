// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { NexumLogo } from "./nexum-logo";

it("usa el logo de acceso en el login", () => {
  render(<NexumLogo variant="login" />);
  expect(screen.getByAltText("Nexum Content Hub").getAttribute("width")).toBe("480");
});

it.each([
  [{ compact: true }, "56", false],
  [{ size: "sm" }, "32", true],
  [{}, "44", true],
] as const)("con %o la marca mide %s de alto", (props, height, showsName) => {
  const { container } = render(<NexumLogo {...props} />);
  expect(container.querySelector("img")!.getAttribute("height")).toBe(height);
  expect(screen.queryByText("Content Hub") !== null).toBe(showsName);
});
