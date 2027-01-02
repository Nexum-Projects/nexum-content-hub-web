import { expect, it } from "vitest";

import { decodeJwt, isJwtExpired } from "./auth-token";

const token = (claims: object) => `h.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.s`;

it("decodifica base64url con los caracteres - y _", () => {
  const claims = { name: "a>>>b???c", exp: 1 };
  expect(token(claims)).toMatch(/[-_]/);
  expect(decodeJwt(token(claims))).toEqual(claims);
});

it("rechaza un token mal formado", () => {
  expect(decodeJwt("abc")).toBeNull();
  expect(decodeJwt("a.%%%.c")).toBeNull();
  expect(isJwtExpired("abc")).toBe(true);
});

it("distingue un token vencido de uno vigente", () => {
  const now = Math.floor(Date.now() / 1000);
  expect(isJwtExpired(token({ exp: now - 60 }))).toBe(true);
  expect(isJwtExpired(token({ exp: now + 3600 }))).toBe(false);
});
