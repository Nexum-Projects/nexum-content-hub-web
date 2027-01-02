import { redirect } from "next/navigation";
import { expect, it } from "vitest";

import { actionError } from "./action-error";

it("deja pasar la redirección de una sesión caducada", () => {
  const act = () => {
    try {
      redirect("/logout?reason=session-expired");
    } catch (error) {
      return actionError(error);
    }
  };
  expect(act).toThrow("NEXT_REDIRECT");
});
