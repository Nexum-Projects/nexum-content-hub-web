"use server";


import baseAxios from "../baseAxios";
import type { ActionResponse } from "../types";
import type { DataResponse, Project } from "./types";
import { actionError } from "@/utils/helpers/action-error";

export default async function getProjects(): ActionResponse<Project[]> {
  try {
    const response = await baseAxios.get<DataResponse<Project>>("/admin/projects", {
      params: { pagination: false },
    });

    return {
      status: "success",
      data: response.data.data ?? [],
    };
  } catch (error) {
    return actionError(error);
  }
}
