import { expect, it } from "vitest";

import { canRead, routeAccess } from "./cms-resources";

it("la página Tienda exige el recurso STORE", () => {
  const route = routeAccess("/dashboard/projects/pr/store");

  expect(route).toMatchObject({ resource: "STORE", needsWrite: false });
  expect(canRead({ MENU_PRODUCTS: "WRITE" }, route!.resource)).toBe(false);
  expect(canRead({ STORE: "READ" }, route!.resource)).toBe(true);
});
