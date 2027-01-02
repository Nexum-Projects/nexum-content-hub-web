"use server";

import { revalidatePath } from "next/cache";

import baseAxios from "../baseAxios";
import type { ActionResponse } from "../types";
import type { PaginatedPayload } from "./paginated-list-types";
import type { DataResponse } from "./types";
import { parseReservationListQuery, type RawSearchParams, toListRequestParams } from "@/lib/project-list-query";
import { type ReservationDetail, type ReservationListItem, type ReservationSettings, todayInGuatemala } from "@/lib/reservations";
import { actionError } from "@/utils/helpers/action-error";

const path = (projectId: string) => `/admin/projects/${projectId}/reservations`;

export async function fetchReservationsPage(projectId: string, raw: RawSearchParams): ActionResponse<PaginatedPayload<ReservationListItem>> {
  const query = parseReservationListQuery(raw, todayInGuatemala());
  try {
    const response = await baseAxios.get<Required<DataResponse<ReservationListItem>>>(path(projectId), {
      params: { ...toListRequestParams(query), from: query.from, to: query.to, status: query.status },
    });
    return { status: "success", data: { items: response.data.data, meta: response.data.meta } };
  } catch (error) {
    return actionError(error);
  }
}

export async function getReservation(projectId: string, reservationId: string): ActionResponse<ReservationDetail> {
  try {
    const response = await baseAxios.get<{ data: ReservationDetail }>(`${path(projectId)}/${reservationId}`);
    return { status: "success", data: response.data.data };
  } catch (error) {
    return actionError(error);
  }
}

export async function getReservationSettings(projectId: string): ActionResponse<ReservationSettings> {
  try {
    const response = await baseAxios.get<{ data: ReservationSettings }>(`${path(projectId)}/settings`);
    return { status: "success", data: response.data.data };
  } catch (error) {
    return actionError(error);
  }
}

export async function saveReservationSettings(projectId: string, settings: ReservationSettings): ActionResponse<null> {
  try {
    await baseAxios.put(`${path(projectId)}/settings`, settings);
    revalidatePath(`/dashboard/projects/${projectId}/reservations/settings`);
    return { status: "success", data: null };
  } catch (error) {
    return actionError(error);
  }
}

async function change(projectId: string, reservationId: string, action: string, body?: object): ActionResponse<ReservationDetail> {
  try {
    const response = await baseAxios.post<{ data: ReservationDetail }>(`${path(projectId)}/${reservationId}/${action}`, body);
    revalidatePath(`/dashboard/projects/${projectId}/reservations`, "layout");
    return { status: "success", data: response.data.data };
  } catch (error) {
    return actionError(error);
  }
}

export async function cancelReservation(projectId: string, reservationId: string, reason: string): ActionResponse<ReservationDetail> {
  return change(projectId, reservationId, "cancel", { reason: reason.trim() || null });
}

export async function confirmReservation(projectId: string, reservationId: string): ActionResponse<ReservationDetail> {
  return change(projectId, reservationId, "confirm");
}

export async function checkReservationPayment(projectId: string, reservationId: string): ActionResponse<ReservationDetail> {
  return change(projectId, reservationId, "check-payment");
}

export async function resendReservationConfirmation(projectId: string, reservationId: string): ActionResponse<ReservationDetail> {
  return change(projectId, reservationId, "resend-confirmation");
}
