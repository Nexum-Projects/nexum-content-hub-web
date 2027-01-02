"use server";


import baseAxios from "../baseAxios";
import type { ActionResponse } from "../types";
import type { DataResponse, User } from "./types";
import { actionError } from "@/utils/helpers/action-error";

export default async function getUsers(): ActionResponse<User[]> {
  try {
    const response = await baseAxios.get<DataResponse<User>>("/admin/users", {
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
