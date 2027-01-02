// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { Editor } from "@tiptap/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useUnsavedWarning } from "@/lib/use-unsaved-warning";

import { ContentImageUpload, RichTextEditor } from "./content-form-controls";

const user = userEvent.setup();
const png = new File(["x"], "foto.png", { type: "image/png" });
const gif = new File(["x"], "foto.gif", { type: "image/gif" });
const onChange = vi.fn();
const onPreviewUrlChange = vi.fn();

function Upload(props: Partial<Parameters<typeof ContentImageUpload>[0]>) {
  const [file, setFile] = useState<File>();
  return (
    <ContentImageUpload
      file={file}
      onChange={(next) => {
        onChange(next);
        setFile(next);
      }}
      onPreviewUrlChange={onPreviewUrlChange}
      {...props}
    />
  );
}
const input = () => screen.getByLabelText(/Arrastra una imagen/) as HTMLInputElement;
const pick = (file: File) => fireEvent.change(input(), { target: { files: [file] } });

beforeEach(() => {
  vi.clearAllMocks();
  URL.createObjectURL = vi.fn(() => "blob:nueva");
  URL.revokeObjectURL = vi.fn();
  // jsdom no calcula posiciones y el editor las pide al recuperar el foco.
  Range.prototype.getBoundingClientRect = () => new DOMRect();
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
});

describe("ContentImageUpload", () => {
  it("se alcanza con el teclado", async () => {
    render(<Upload />);
    await user.tab();
    expect(document.activeElement).toBe(input());
    // jsdom no aplica Tailwind: con `hidden`, el navegador sacaría el campo del teclado.
    expect(input().className).toBe("sr-only");
  });

  it("explica por qué rechaza un archivo y borra el aviso con uno válido", () => {
    render(<Upload />);
    pick(gif);
    expect(screen.getByText("La imagen debe ser JPG, PNG o WEBP.")).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
    pick(png);
    expect(screen.queryByText("La imagen debe ser JPG, PNG o WEBP.")).toBeNull();
    expect(onChange).toHaveBeenCalledWith(png);
  });

  it("un archivo rechazado impide enviar hasta descartarlo", async () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Upload />
        <button type="submit">Guardar</button>
      </form>,
    );
    pick(png);
    pick(gif);
    await user.click(screen.getByText("Guardar"));
    expect(onSubmit).not.toHaveBeenCalled();
    await user.click(screen.getByText("Descartar archivo"));
    expect(screen.queryByText("La imagen debe ser JPG, PNG o WEBP.")).toBeNull();
    expect(screen.getByText("foto.png")).toBeTruthy();
    await user.click(screen.getByText("Guardar"));
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it("deja el aviso al formulario si lo pide", () => {
    const onValidationError = vi.fn();
    render(<Upload onValidationError={onValidationError} />);
    pick(gif);
    expect(onValidationError).toHaveBeenCalledWith("La imagen debe ser JPG, PNG o WEBP.");
    expect(screen.queryByText("La imagen debe ser JPG, PNG o WEBP.")).toBeNull();
  });

  it("acepta solo SVG cuando el campo es un icono", () => {
    render(<Upload accept="image/svg+xml,.svg" />);
    pick(png);
    expect(screen.getByText("El icono solo puede ser un archivo SVG")).toBeTruthy();
    const svg = new File(["x"], "icono.svg");
    pick(svg);
    expect(onChange).toHaveBeenCalledWith(svg);
  });

  it("al quitar la imagen nueva vuelve a la guardada", async () => {
    render(<Upload maxBytes={1} remotePreviewUrl="https://cdn.test/actual.png" />);
    const preview = () => screen.getByAltText("Vista previa del archivo").getAttribute("src");
    expect(screen.getByText("Imagen actual")).toBeTruthy();
    fireEvent.drop(screen.getByText(/Arrastra una imagen/), { dataTransfer: { files: [png] } });
    expect(preview()).toBe("blob:nueva");
    expect(screen.getByText("0.00 MB · límite 0.00 MB").className).toContain("amber");
    await user.click(screen.getAllByRole("button")[0]);
    expect(preview()).toBe("https://cdn.test/actual.png");
    expect(onChange).toHaveBeenLastCalledWith(undefined);
    expect(onPreviewUrlChange).toHaveBeenLastCalledWith("https://cdn.test/actual.png");
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:nueva");
  });
});

describe("RichTextEditor", () => {
  it.each([
    ["Negrita", "<strong>Hola</strong>"],
    ["Cursiva", "<em>Hola</em>"],
    ["Subrayado", "<u>Hola</u>"],
    ["Título", "<h1>Hola</h1>"],
    ["Subtítulo", "<h2>Hola</h2>"],
    ["Lista", "<ul><li><p>Hola</p></li></ul>"],
    ["Lista numerada", "<ol><li><p>Hola</p></li></ol>"],
    ["Centrar", '<p style="text-align: center;">Hola</p>'],
    ["Alinear a la derecha", '<p style="text-align: right;">Hola</p>'],
  ])("aplica %s", async (name, html) => {
    const change = vi.fn();
    render(<RichTextEditor onChange={change} value="<p>Hola</p>" />);
    act(() => void (document.querySelector(".ProseMirror") as unknown as { editor: Editor }).editor.commands.setTextSelection({ from: 1, to: 5 }));
    await user.click(screen.getByRole("button", { name }));
    expect(change).toHaveBeenLastCalledWith(expect.stringContaining(html));
    expect(screen.getByRole("button", { name }).getAttribute("aria-pressed")).toBe("true");
  });

  it("edita, quita o conserva el enlace", async () => {
    const change = vi.fn();
    window.prompt = vi.fn().mockReturnValueOnce(null).mockReturnValueOnce("https://b.test").mockReturnValueOnce(" ");
    render(<RichTextEditor onChange={change} value='<p><a href="https://a.test">Hola</a></p>' />);
    const link = screen.getByRole("button", { name: "Enlace" });
    await user.click(link);
    expect(window.prompt).toHaveBeenCalledWith("URL del enlace", "https://a.test");
    expect(change).not.toHaveBeenCalled();
    await user.click(link);
    expect(change.mock.lastCall?.[0]).toContain('href="https://b.test"');
    await user.click(link);
    expect(change).toHaveBeenLastCalledWith("<p>Hola</p>");
  });
});

it("avisa al salir solo si hay cambios sin guardar", () => {
  const Form = ({ dirty }: { dirty: boolean }) => {
    useUnsavedWarning(dirty);
    return null;
  };
  const leave = () => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));
  const { rerender } = render(<Form dirty />);
  expect(leave()).toBe(true);
  rerender(<Form dirty={false} />);
  expect(leave()).toBe(false);
});
