import { AxiosError, AxiosHeaders, type AxiosResponse } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { api, bucket } = vi.hoisted(() => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
  bucket: { upload: vi.fn(), remove: vi.fn(), getPublicUrl: vi.fn() },
}));

const ORIGIN = "https://storage.test";
const PUBLIC = `${ORIGIN}/storage/v1/object/public/content`;

vi.mock("@/app/actions/baseAxios", () => ({ default: api }));
vi.mock("@/utils/supabase/admin", () => ({ createAdminClient: () => ({ storage: { from: () => bucket } }) }));
vi.mock("@/utils/env", () => ({
  env: {},
  getSupabaseEnv: () => ({ NEXT_PUBLIC_SUPABASE_URL: ORIGIN, SUPABASE_STORAGE_BUCKET_NAME: "content" }),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn(), unstable_rethrow: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/app/actions/auth/getSession", () => ({ default: async () => ({ platformRole: "SUPER_ADMIN" }) }));

import {
  createAwardFromForm,
  createBannerFromForm,
  createEventFromForm,
  createProductFromForm,
  createProject,
  createUser,
  updateAwardFromForm,
  updateBannerFromForm,
  updateEventFromForm,
  updateProductFromForm,
  updateProject,
  updateUser,
} from "./create";
import { deleteAward, deleteBanner, deleteEvent, deleteMenuProduct, deleteProductCategory, deleteUser } from "./delete-entities";
import { createLocationFromForm, deactivateLocation, updateLocationFromForm } from "./locations";
import { createMediaFromForm, deactivateMedia } from "./media";

const MINE = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

const png = (name = "foto.png", type = "image/png") => new File([PNG], name, { type });
const imageUrl = (folder: string, owner: string, file = "foto.png") => `${PUBLIC}/nexum-content-hub/${folder}/${owner}/${file}`;

function form(values: Record<string, string | File>) {
  const data = new FormData();
  Object.entries(values).forEach(([key, value]) => data.append(key, value));
  return data;
}

function apiError(status?: number, method = "put") {
  const response = status
    ? ({ status, data: { message: "fallo", statusCode: status }, statusText: "", headers: {}, config: { headers: new AxiosHeaders() } } as AxiosResponse)
    : undefined;
  return new AxiosError("fallo", "ERR", { method, headers: new AxiosHeaders() }, undefined, response);
}

function grant(permissions: Record<string, string>) {
  api.get.mockImplementation(async (url: string) => ({ data: { data: url.endsWith("/me/permissions") ? permissions : [] } }));
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  grant({ BANNERS: "WRITE", MENU_PRODUCTS: "WRITE", LOCATIONS: "WRITE", MEDIA: "WRITE" });
  api.post.mockResolvedValue({ data: { data: { id: MINE } } });
  api.put.mockResolvedValue({ data: { data: { id: MINE } } });
  bucket.upload.mockImplementation(async (path: string) => ({ data: { path }, error: null }));
  bucket.getPublicUrl.mockImplementation((path: string) => ({ data: { publicUrl: `${PUBLIC}/${path}` } }));
  bucket.remove.mockResolvedValue({ error: null });
});

describe("borrado de la imagen anterior", () => {
  it("borra la del propio proyecto", async () => {
    await updateBannerFromForm(MINE, "b1", form({ title: "t", imageFile: png(), previousImageUrl: imageUrl("banners", MINE) }));
    expect(bucket.remove).toHaveBeenCalledExactlyOnceWith([`nexum-content-hub/banners/${MINE}/foto.png`]);
  });

  it.each([
    ["otro proyecto", imageUrl("banners", OTHER)],
    ["otra sección del mismo proyecto", imageUrl("events", MINE)],
    ["otro proyecto con ..%2F", `${PUBLIC}/nexum-content-hub/banners/${MINE}/..%2F${OTHER}%2Ffoto.png`],
    ["otro origen", imageUrl("banners", MINE).replace(ORIGIN, "https://otro.test")],
  ])("no borra una URL de %s", async (_, previousImageUrl) => {
    const result = await updateBannerFromForm(MINE, "b1", form({ title: "t", imageFile: png(), previousImageUrl }));
    expect(result.status).toBe("success");
    expect(bucket.remove).not.toHaveBeenCalled();
  });

  it("no borra imágenes ajenas al quitar la imagen ni al eliminar el recurso", async () => {
    const ajena = (folder: string) => imageUrl(folder, OTHER);
    await updateProductFromForm(MINE, "p1", form({ name: "n", removeImage: "on", previousImageUrl: ajena("products") }));
    await updateLocationFromForm(MINE, "l1", form({ title: "t", latitude: "1", longitude: "1", fullAddress: "x", removeImage: "on", previousImageUrl: ajena("locations") }));
    api.delete.mockResolvedValue({ data: { data: { imageUrl: ajena("banners") } } });
    await deleteBanner(MINE, "b1");
    expect(bucket.remove).not.toHaveBeenCalled();
  });

  it("al quitar la imagen de un producto guarda null y borra la propia", async () => {
    await updateProductFromForm(MINE, "p1", form({ name: "n", removeImage: "on", previousImageUrl: imageUrl("products", MINE) }));
    expect(api.put.mock.calls[0][1]).toMatchObject({ imageUrl: null });
    expect(bucket.remove).toHaveBeenCalledOnce();
  });

  it("al editar sin fichero conserva la imagen actual", async () => {
    await updateBannerFromForm(MINE, "b1", form({ title: "t", imageUrl: imageUrl("banners", MINE) }));
    expect(api.put.mock.calls[0][1]).toMatchObject({ imageUrl: imageUrl("banners", MINE) });
    expect(bucket.remove).not.toHaveBeenCalled();
  });

  it("borra el logo que se subió a pending al crear el proyecto", async () => {
    await updateProject(MINE, form({ name: "n", logoFile: png(), existingLogoUrl: imageUrl("projects", "pending") }));
    expect(bucket.remove).toHaveBeenCalledExactlyOnceWith(["nexum-content-hub/projects/pending/foto.png"]);
  });
});

describe("flujos completos", () => {
  const content = (extra = {}) =>
    form({ title: "t", name: "n", type: "IMAGE", latitude: "1", longitude: "1", fullAddress: "x", imageFile: png(), ...extra });

  beforeEach(() => grant({ BANNERS: "WRITE", MENU_PRODUCTS: "WRITE", EVENTS: "WRITE", AWARDS: "WRITE", LOCATIONS: "WRITE", MEDIA: "WRITE" }));

  it.each([
    ["banners", createBannerFromForm, updateBannerFromForm],
    ["products", createProductFromForm, updateProductFromForm],
    ["events", createEventFromForm, updateEventFromForm],
    ["awards", createAwardFromForm, updateAwardFromForm],
    ["locations", createLocationFromForm, updateLocationFromForm],
  ])("%s: crea con la imagen subida y, al reemplazarla, borra la anterior", async (folder, create, update) => {
    const uploaded = expect.stringContaining(`/nexum-content-hub/${folder}/${MINE}/`);
    expect((await create(MINE, content())).status).toBe("success");
    expect(api.post.mock.calls[0][1]).toMatchObject({ imageUrl: uploaded });
    expect(bucket.remove).not.toHaveBeenCalled();

    expect((await update(MINE, "id", content({ previousImageUrl: imageUrl(folder, MINE) }))).status).toBe("success");
    expect(api.put.mock.calls[0][1]).toMatchObject({ imageUrl: uploaded });
    expect(bucket.remove).toHaveBeenCalledExactlyOnceWith([`nexum-content-hub/${folder}/${MINE}/foto.png`]);
  });

  it("medios: guarda la imagen subida o la URL del video, y exige una de las dos", async () => {
    await createMediaFromForm(MINE, content());
    expect(api.post.mock.calls[0][1]).toMatchObject({ value: expect.stringContaining(`/media/${MINE}/`) });
    await createMediaFromForm(MINE, form({ type: "VIDEO", value: "https://video.test/1" }));
    expect(api.post.mock.calls[1][1]).toMatchObject({ value: "https://video.test/1" });
    expect((await createMediaFromForm(MINE, form({ type: "IMAGE" }))).status).toBe("error");
    expect((await createMediaFromForm(MINE, form({ type: "VIDEO" }))).status).toBe("error");
    expect(api.post).toHaveBeenCalledTimes(2);
  });

  it("proyectos y usuarios: suben a pending al crear y a su carpeta al editar", async () => {
    await createProject(form({ name: "n", logoFile: png() }));
    await createUser(form({ name: "n", avatarFile: png() }));
    await updateUser(MINE, form({ name: "n", avatarFile: png(), existingAvatarUrl: imageUrl("users", "pending") }));
    expect(bucket.upload.mock.calls.map(([path]) => path.split("/").slice(1, 3).join("/"))).toEqual([
      "projects/pending",
      "users/pending",
      `users/${MINE}`,
    ]);
    expect(bucket.remove).toHaveBeenCalledExactlyOnceWith(["nexum-content-hub/users/pending/foto.png"]);
  });

  it.each([
    ["banners", deleteBanner],
    ["products", deleteMenuProduct],
    ["events", deleteEvent],
    ["awards", deleteAward],
    ["locations", deactivateLocation],
    ["media", deactivateMedia],
    ["users", (owner: string) => deleteUser(owner)],
  ])("%s: al eliminar borra su imagen", async (folder, remove) => {
    const url = imageUrl(folder, MINE);
    api.delete.mockResolvedValue({ data: { data: { imageUrl: url, avatarUrl: url, value: url, type: "IMAGE" } } });
    expect((await remove(MINE, "id")).status).toBe("success");
    expect(bucket.remove).toHaveBeenCalledExactlyOnceWith([`nexum-content-hub/${folder}/${MINE}/foto.png`]);
  });

  it("eliminar una categoría no borra la imagen de un producto", async () => {
    api.delete.mockResolvedValue({ data: { data: { imageUrl: imageUrl("products", MINE) } } });
    expect((await deleteProductCategory(MINE, "c1")).status).toBe("success");
    expect(bucket.remove).not.toHaveBeenCalled();
  });

  it("un fallo al borrar la imagen anterior no rompe el guardado", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    bucket.remove.mockResolvedValue({ error: { message: "fallo" } });
    expect((await updateBannerFromForm(MINE, "b1", content({ previousImageUrl: imageUrl("banners", MINE) }))).status).toBe("success");
  });

  it("si falla la subida no guarda el contenido", async () => {
    bucket.upload.mockResolvedValue({ data: null, error: { message: "fallo" } });
    expect((await createBannerFromForm(MINE, content())).status).toBe("error");
    expect(api.post).not.toHaveBeenCalled();
  });
});

describe("permiso antes de publicar", () => {
  const content = () => form({ title: "t", name: "n", type: "IMAGE", latitude: "1", longitude: "1", fullAddress: "x", imageFile: png() });

  it.each([
    ["BANNERS", createBannerFromForm, updateBannerFromForm],
    ["MENU_PRODUCTS", createProductFromForm, updateProductFromForm],
    ["EVENTS", createEventFromForm, updateEventFromForm],
    ["AWARDS", createAwardFromForm, updateAwardFromForm],
    ["LOCATIONS", createLocationFromForm, updateLocationFromForm],
    ["MEDIA", createMediaFromForm, undefined],
  ])("no sube nada a %s con solo lectura, aunque el resto sea WRITE", async (section, create, update) => {
    const all = ["BANNERS", "MENU_PRODUCTS", "EVENTS", "AWARDS", "LOCATIONS", "MEDIA"];
    grant(Object.fromEntries(all.map((name) => [name, name === section ? "READ" : "WRITE"])));

    expect((await create(MINE, content())).status).toBe("error");
    if (update) {
      expect((await update(MINE, "id", content())).status).toBe("error");
    }
    expect(bucket.upload).not.toHaveBeenCalled();
    expect(api.post).not.toHaveBeenCalled();
    expect(api.put).not.toHaveBeenCalled();
  });

  it("no sube el avatar si la API no reconoce al SUPER_ADMIN, aunque la cookie lo diga", async () => {
    api.get.mockRejectedValue(apiError(403));
    const result = await createUser(form({ name: "n", avatarFile: png() }));
    expect(result.status).toBe("error");
    expect(bucket.upload).not.toHaveBeenCalled();
  });
});

describe("contenido del fichero", () => {
  it.each([
    ["HTML con extensión y MIME de imagen", new File(["<script>alert(1)</script>"], "x.png", { type: "image/png" })],
    ["SVG en un banner", new File(["<svg></svg>"], "x.svg", { type: "image/svg+xml" })],
    ["más de 5MB", new File([PNG, new Uint8Array(5 * 1024 * 1024)], "x.png", { type: "image/png" })],
  ])("rechaza %s", async (_, imageFile) => {
    const result = await createBannerFromForm(MINE, form({ title: "t", imageFile }));
    expect(result.status).toBe("error");
    expect(bucket.upload).not.toHaveBeenCalled();
  });

  it("el tipo y la extensión salen del contenido, no de lo que declara el cliente", async () => {
    await createBannerFromForm(MINE, form({ title: "Mi café", imageFile: png("x.html", "text/html") }));
    const [path, body] = bucket.upload.mock.calls[0];
    expect(path).toMatch(new RegExp(`^nexum-content-hub/banners/${MINE}/mi-cafe-\\d+\\.png$`));
    expect(body.type).toBe("image/png");
  });

  it.each([
    ["jpg", "image/jpeg", [0xff, 0xd8, 0xff, 0xe0]],
    ["webp", "image/webp", [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]],
  ])("acepta %s", async (extension, type, bytes) => {
    await createBannerFromForm(MINE, form({ title: "t", imageFile: new File([new Uint8Array(bytes)], "x") }));
    expect(bucket.upload.mock.calls[0][0]).toMatch(new RegExp(`\\.${extension}$`));
    expect(bucket.upload.mock.calls[0][1].type).toBe(type);
  });

  it("el icono de proyecto solo admite SVG", async () => {
    await expect(updateProject(MINE, form({ name: "n", iconFile: png("x.svg", "image/svg+xml") }))).rejects.toThrow("SVG");
    await updateProject(MINE, form({ name: "n", iconFile: new File(['<?xml version="1.0"?><!-- a --><svg></svg>'], "x.svg") }));
    expect(bucket.upload).toHaveBeenCalledOnce();
    expect(bucket.upload.mock.calls[0][1].type).toBe("image/svg+xml");
  });
});

describe("si la API no guarda el contenido", () => {
  const previousImageUrl = imageUrl("banners", MINE, "anterior.png");
  const update = () => updateBannerFromForm(MINE, "b1", form({ title: "t", imageFile: png(), previousImageUrl }));

  it("borra lo recién subido y conserva la imagen anterior cuando la rechaza", async () => {
    api.put.mockRejectedValue(apiError(403));
    expect((await update()).status).toBe("error");
    expect(bucket.remove).toHaveBeenCalledExactlyOnceWith([bucket.upload.mock.calls[0][0]]);
  });

  it.each([500, undefined])("conserva ambas si no se sabe si guardó (estado %s)", async (status) => {
    api.put.mockRejectedValue(apiError(status));
    expect((await update()).status).toBe("error");
    expect(bucket.remove).not.toHaveBeenCalled();
  });

  it("borra lo subido si falla una consulta previa al guardado", async () => {
    api.get.mockImplementation(async (url: string) => {
      if (!url.endsWith("/me/permissions")) {
        throw apiError(503, "get");
      }
      return { data: { data: { BANNERS: "WRITE" } } };
    });
    expect((await createBannerFromForm(MINE, form({ title: "t", imageFile: png() }))).status).toBe("error");
    expect(api.post).not.toHaveBeenCalled();
    expect(bucket.remove).toHaveBeenCalledExactlyOnceWith([bucket.upload.mock.calls[0][0]]);
  });
});
