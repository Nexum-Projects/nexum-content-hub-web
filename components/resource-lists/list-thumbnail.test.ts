import { expect, it } from "vitest";

import { listPlaceholderGradientClass } from "./list-thumbnail";

/** Algoritmo anterior: el color de un registro no debe cambiar. */
function previousIndex(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h << 5) - h + seed.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h) % 6;
}

it("conserva el color de cada registro", () => {
  const byIndex = new Map<number, string>();
  for (let i = 0; i < 500; i++) {
    const seed = `3f2504e0-4f89-41d3-9a0c-${i.toString(16).padStart(12, "0")}`;
    const gradient = listPlaceholderGradientClass(seed);
    expect(byIndex.get(previousIndex(seed)) ?? gradient).toBe(gradient);
    byIndex.set(previousIndex(seed), gradient);
  }
  expect(new Set(byIndex.values()).size).toBe(6);
});
