// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { BannerImageRecommendation } from "./banner-image-recommendation";

let image: { naturalWidth: number; naturalHeight: number; onload?: () => void; onerror?: () => void };

beforeEach(() => {
  vi.stubGlobal(
    "Image",
    class {
      naturalWidth = 0;
      naturalHeight = 0;
      constructor() {
        image = this; // eslint-disable-line @typescript-eslint/no-this-alias
      }
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

it("sin imagen explica el formato", () => {
  render(<BannerImageRecommendation />);
  expect(screen.getByText("Formato recomendado para banners")).toBeTruthy();
});

it.each([
  [1920, 800, "Recomendada", "2.40:1"],
  [1920, 1080, "Revisar tamaño", "1.78:1"],
  [960, 400, "Revisar tamaño", "2.40:1"],
])("una imagen de %i x %i queda como %s", (width, height, label, ratio) => {
  render(<BannerImageRecommendation imageUrl="https://cdn.test/a.png" />);
  expect(screen.getByText("Leyendo imagen")).toBeTruthy();

  Object.assign(image, { naturalWidth: width, naturalHeight: height });
  act(() => image.onload!());
  expect(screen.getByText(label)).toBeTruthy();
  expect(screen.getByText(ratio)).toBeTruthy();
});

it("avisa si la imagen no se puede leer", () => {
  render(<BannerImageRecommendation imageUrl="https://cdn.test/rota.png" />);
  act(() => image.onerror!());
  expect(screen.getByText("No se pudo leer el tamaño")).toBeTruthy();
});
