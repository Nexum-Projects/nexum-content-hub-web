// @vitest-environment jsdom
import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { SafeHtml } from "./safe-html";

async function render(html: string | null) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const onRecoverableError = vi.fn();
  const element = <SafeHtml fallback="Sin descripcion." html={html} />;
  const container = document.createElement("div");
  const server = renderToString(element);
  container.innerHTML = server;
  await act(async () => void hydrateRoot(container, element, { onRecoverableError }));
  expect(onRecoverableError).not.toHaveBeenCalled();
  return { browser: container.firstElementChild!.innerHTML, server };
}

describe("SafeHtml", () => {
  it.each([
    `<img src=x onerror="alert(1)">`,
    `<svg/onload=alert(1)>`,
    `<p onclick="alert(1)">hola</p>`,
    `<a href="javascript:alert(1)">x</a>`,
    `<a href="data:text/html,<script>alert(1)</script>">x</a>`,
    `<a href="java&#10;script:alert(1)">x</a>`,
    `<scr<script></script>ipt>alert(1)</script>`,
    `<iframe srcdoc="<script>alert(1)</script>"></iframe>`,
    `<p style="background:url(javascript:alert(1))">x</p>`,
    `<math><mi xlink:href="javascript:alert(1)">x</mi></math>`,
  ])("no inserta nada ejecutable con %s", async (html) => {
    const { browser, server } = await render(html);
    expect(server).toBe("<div></div>");
    const box = document.createElement("template");
    box.innerHTML = browser;
    for (const node of box.content.querySelectorAll("*")) {
      expect(node.tagName).toMatch(/^(P|A)$/);
      expect(node.getAttributeNames().filter((name) => name !== "rel")).toEqual([]);
    }
  });

  it("conserva el formato que produce el editor", async () => {
    const html =
      '<h1 style="text-align: center">Café</h1><p><strong>a</strong> <em>b</em> <u>c</u></p><ul><li><p>d</p></li></ul><blockquote><p>e</p></blockquote>';
    expect((await render(html)).browser).toBe(html);
    expect((await render('<ol start="3"><li>x</li></ol>')).browser).toBe('<ol start="3"><li>x</li></ol>');
    expect((await render('<a target="_blank" href="https://nexum.test">web</a>')).browser).toBe(
      '<a target="_blank" href="https://nexum.test" rel="noopener noreferrer">web</a>',
    );
  });

  it("muestra el texto alternativo sin contenido", async () => {
    expect((await render(null)).browser).toBe("<p>Sin descripcion.</p>");
    expect((await render("  ")).server).toContain("Sin descripcion.");
  });
});
