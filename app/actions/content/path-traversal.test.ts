import { beforeEach, describe, expect, it, vi } from "vitest";

const { bucket } = vi.hoisted(() => ({ bucket: { remove: vi.fn() } }));

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/utils/supabase/admin", () => ({ createAdminClient: () => ({ storage: { from: () => bucket } }) }));
vi.mock("@/utils/env", () => ({
  env: { NEXT_PUBLIC_API_URL: "https://api.test/api" },
  getSupabaseEnv: () => ({ NEXT_PUBLIC_SUPABASE_URL: "https://storage.test", SUPABASE_STORAGE_BUCKET_NAME: "content" }),
}));

import baseAxios from "../baseAxios";
import { updateProductFromForm } from "./create";
import { deleteBanner } from "./delete-entities";
import { deactivateMedia } from "./media";

const MINE = "11111111-1111-4111-8111-111111111111";
const VICTIM = "22222222-2222-4222-8222-222222222222";
const victimUrl = (folder: string) =>
  `https://storage.test/storage/v1/object/public/content/nexum-content-hub/${folder}/${VICTIM}/foto.png`;
const sendToApi = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  bucket.remove.mockResolvedValue({ error: null });
  baseAxios.defaults.adapter = sendToApi;
  sendToApi.mockImplementation(async (config) => ({
    data: { data: { imageUrl: victimUrl("banners"), value: victimUrl("media"), type: "IMAGE" } },
    status: 200,
    statusText: "",
    headers: {},
    config,
  }));
});

describe("ids con rutas relativas", () => {
  it.each(["../../", "..%2f..%2f", "%2e%2e/%2E%2E/", "..\\..\\", ".\t./.\t./"])("rechaza %j antes de llamar a la API", async (up) => {
    const product = new FormData();
    product.append("name", "n");
    product.append("removeImage", "on");
    product.append("previousImageUrl", victimUrl("products"));

    const results = [
      await deleteBanner(VICTIM, `${up}${MINE}/banners/b1`),
      await updateProductFromForm(VICTIM, `${up}${MINE}/menu-products/p1`, product),
      await deactivateMedia(VICTIM, `${up}${MINE}/media/m1`),
    ];

    expect(results.map((result) => result.status)).toEqual(["error", "error", "error"]);
    expect(sendToApi).not.toHaveBeenCalled();
    expect(bucket.remove).not.toHaveBeenCalled();
  });

  it("deja pasar los ids normales", async () => {
    await deleteBanner(VICTIM, "b1");
    expect(sendToApi).toHaveBeenCalledOnce();
    expect(bucket.remove).toHaveBeenCalledOnce();
  });
});
