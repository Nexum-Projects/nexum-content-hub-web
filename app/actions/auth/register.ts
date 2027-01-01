"use server";

import { z } from "zod";

import baseAxios from "../baseAxios";
import type { ActionResponse } from "../types";
import { usernameSchema } from "@/lib/username";
import { actionError } from "@/utils/helpers/action-error";

const RegisterSchema = z.object({
  name: usernameSchema,
  email: z.email("Ingresa un correo válido"),
  password: z.string().min(6, "Mínimo 6 caracteres"),
});

type RegisterInput = z.infer<typeof RegisterSchema>;

/** Registra usuario sin abrir sesión: debe verificar correo antes de iniciar sesión. */
export default async function register(input: RegisterInput): ActionResponse<null> {
  try {
    const payload = RegisterSchema.parse(input);
    await baseAxios.post("/auth/register", {
      name: payload.name,
      email: payload.email,
      password: payload.password,
    });

    return {
      status: "success",
      data: null,
    };
  } catch (error) {
    return actionError(error);
  }
}
