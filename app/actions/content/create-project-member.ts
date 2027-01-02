"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import getSession from "@/app/actions/auth/getSession";
import baseAxios from "../baseAxios";
import type { ActionResponse } from "../types";
import type { ProjectMember, ProjectMemberRole } from "./types";
import { actionError } from "@/utils/helpers/action-error";

const CreateProjectMemberSchema = z.object({
  projectId: z.uuid("Identificador de proyecto inválido"),
  userId: z.uuid("Identificador de usuario inválido"),
  role: z.enum(["OWNER", "ADMIN", "MARKETING"]),
});

export async function createProjectMember(input: {
  projectId: string;
  userId: string;
  role: ProjectMemberRole;
}): ActionResponse<ProjectMember> {
  const session = await getSession();
  if (session?.platformRole !== "SUPER_ADMIN") {
    return {
      status: "error",
      errors: [{ title: "No autorizado", message: "Solo un super administrador puede asignar miembros desde aquí." }],
    };
  }

  try {
    const payload = CreateProjectMemberSchema.parse(input);
    const response = await baseAxios.post<{ data: ProjectMember }>(`/admin/projects/${payload.projectId}/members`, {
      userId: payload.userId,
      role: payload.role,
      isActive: true,
    });

    const member = response.data?.data;
    if (!member?.id) {
      return {
        status: "error",
        errors: [{ title: "Respuesta inválida", message: "El servidor no devolvió el miembro creado." }],
      };
    }

    revalidatePath(`/dashboard/projects/${payload.projectId}/members`);
    return { status: "success", data: member };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const first = error.issues[0];
      return {
        status: "error",
        errors: [{ title: "Datos inválidos", message: first?.message ?? "Revisa los datos enviados." }],
      };
    }

    return actionError(error);
  }
}
