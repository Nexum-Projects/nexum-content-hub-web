"use server";

import { z } from "zod";

import baseAxios from "../baseAxios";
import type { ActionResponse } from "../types";
import { actionError } from "@/utils/helpers/action-error";

import { setAuthCookies } from "./set-auth-cookies";

const LoginSchema = z.object({
  email: z.email("Ingresa un correo válido"),
  password: z.string().min(1, "La contraseña es requerida"),
  remember: z.boolean().optional(),
});

const TokenResponseSchema = z.object({
  data: z.object({
    accessToken: z.string(),
    refreshToken: z.string(),
  }),
});

type LoginInput = z.infer<typeof LoginSchema>;

export default async function login(input: LoginInput): ActionResponse<{
  accessToken: string;
  refreshToken: string;
}> {
  try {
    const payload = LoginSchema.parse(input);
    const response = await baseAxios.post("/auth/login", {
      email: payload.email,
      password: payload.password,
    });

    const { data } = TokenResponseSchema.parse(response.data);
    await setAuthCookies(data, payload.remember);

    return {
      status: "success",
      data,
    };
  } catch (error) {
    return actionError(error);
  }
}
