import { expect, it } from "vitest";

import { listPlaceholderGradientClass } from "./list-thumbnail";

it.each([
  ["3f2504e0-4f89-41d3-9a0c-000000000001", "from-violet-500"],
  ["Local 🏠 Centro", "from-violet-500"],
  ["Sucursal 🍕", "from-primary"],
])("conserva el color de %s", (seed, gradient) => {
  expect(listPlaceholderGradientClass(seed)).toContain(gradient);
});
