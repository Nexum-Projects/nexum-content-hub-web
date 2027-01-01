import DOMPurify from "dompurify";

const ALLOWED_TAGS = [
  "a", "b", "blockquote", "br", "code", "em", "h1", "h2", "hr", "i", "li", "ol", "p", "pre", "s", "strong", "u", "ul",
];

if (DOMPurify.isSupported) {
  DOMPurify.addHook("uponSanitizeAttribute", (_, data) => {
    if (data.attrName === "style" && !/^text-align:\s*(left|center|right);?$/i.test(data.attrValue)) {
      data.keepAttr = false;
    }
  });
  DOMPurify.addHook("afterSanitizeAttributes", (node) => {
    if (node.tagName === "A") {
      node.setAttribute("rel", "noopener noreferrer");
    }
  });
}

/** Lista blanca para el HTML del editor. Necesita DOM: en servidor devuelve vacío. Para pintarlo, usar `SafeHtml`. */
export function sanitizeHtml(html: string): string {
  if (!DOMPurify.isSupported) {
    return "";
  }

  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR: ["href", "target", "rel", "style"],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
    ALLOWED_URI_REGEXP: /^(https?:|mailto:|tel:|\/|#)/i,
  });
}
