// @vitest-environment jsdom
import { act, configure, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { maps, toast } = vi.hoisted(() => ({
  maps: { getGoogleMapsKey: vi.fn(), findLocationByQuery: vi.fn(), findReverseGeolocation: vi.fn() },
  toast: { error: vi.fn(), info: vi.fn() },
}));
vi.mock("@/app/actions/google-maps", () => maps);
vi.mock("sonner", () => ({ toast }));

import { EventDateTimePicker } from "./event-datetime-picker";
import type { EventLocationValue } from "./event-location-picker";

configure({ defaultHidden: true });
const user = userEvent.setup({ delay: null, pointerEventsCheck: 0 });
const click = async (name: string | RegExp) => user.click(await screen.findByRole("button", { name }));

describe("selector de fecha", () => {
  const onChange = vi.fn();
  function Picker({ initial, variant }: { initial?: string; variant?: "date" | "datetime" }) {
    const [value, setValue] = useState(initial);
    return (
      <EventDateTimePicker
        hint="Hora de Guatemala"
        id="inicio"
        label="Inicio"
        onChange={(next) => {
          onChange(next);
          setValue(next);
        }}
        value={value}
        variant={variant}
      />
    );
  }
  const trigger = () => screen.getByRole("button", { name: "Inicio" });
  const last = () => onChange.mock.lastCall?.[0];

  beforeEach(() => onChange.mockClear());

  it("elige día y hora", async () => {
    render(<Picker initial="2027-01-20T09:00" />);
    expect(trigger().textContent).toContain("20/01/2027 09:00");
    await user.click(trigger());
    await click(/15 de enero/);
    expect(last()).toBe("2027-01-15T09:00");
    await click("PM");
    expect(last()).toBe("2027-01-15T21:00");
    await click("12");
    expect(last()).toBe("2027-01-15T12:00");
    await click("7");
    expect(last()).toBe("2027-01-15T19:00");
    await click("35");
    expect(last()).toBe("2027-01-15T19:35");
    await click("AM");
    expect(last()).toBe("2027-01-15T07:35");
    await click("12");
    expect(last()).toBe("2027-01-15T00:35");
    await click("Limpiar fecha");
    expect(last()).toBe("");
    expect(trigger().textContent).toContain("Selecciona fecha y hora");
  });

  it("sin hora elegida propone las 9:00", async () => {
    render(<Picker />);
    await user.click(trigger());
    await click(/ 15 de /);
    expect(last()).toMatch(/-15T09:00$/);
  });

  it("con solo fecha guarda el día y se cierra", async () => {
    render(<Picker initial="2027-01-20" variant="date" />);
    expect(trigger().textContent).toContain("20/01/2027");
    await user.click(trigger());
    expect(screen.queryByRole("button", { name: "PM" })).toBeNull();
    await click(/15 de enero/);
    expect(last()).toBe("2027-01-15");
    await waitFor(() => expect(screen.queryByRole("grid")).toBeNull());
  });

  it("trata un valor ilegible como vacío", () => {
    render(<Picker initial="ayer" variant="date" />);
    expect(trigger().textContent).toContain("Selecciona una fecha");
  });
});

describe("selector de ubicación", () => {
  const onChange = vi.fn();
  const saved: EventLocationValue = { latitude: 14.5, longitude: -90.5, fullAddress: "Zona 1, Guatemala" };
  const place = (name: string, formattedAddress: string, latitude = 14.61) => ({
    formattedAddress,
    location: { latitude, longitude: -90.52 },
    displayName: { text: name, languageCode: "es" },
  });
  const geocoded = {
    status: "success",
    data: { status: "OK", results: [{ formatted_address: "Zona 10, Guatemala", geometry: { location: { lat: 14.6, lng: -90.51 } } }] },
  };
  const failure = { status: "error", errors: [{ title: "Sin servicio", message: "Cuota agotada" }] };
  const map = { addListener: vi.fn(), getCenter: vi.fn(), setCenter: vi.fn(), setZoom: vi.fn() };
  const Map = vi.fn(function () {
    return map;
  });

  /** Cada test carga el módulo de nuevo: guarda la descarga de Google Maps entre usos. */
  async function open(value: EventLocationValue | null = null) {
    vi.resetModules();
    const { EventLocationPicker } = await import("./event-location-picker");
    render(<EventLocationPicker onChange={onChange} value={value} />);
    await click(value ? "Cambiar ubicación" : "Buscar ubicación");
    // Al abrir, el diálogo repone la búsqueda en el siguiente turno.
    await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
  }
  const box = () => screen.getByPlaceholderText<HTMLInputElement>(/^Ej\. Zona 10/);
  const script = () => document.querySelector<HTMLScriptElement>("script[data-google-maps-script]");

  beforeEach(() => {
    vi.clearAllMocks();
    maps.getGoogleMapsKey.mockResolvedValue("clave");
    maps.findLocationByQuery.mockResolvedValue({ status: "success", data: { status: "OK", places: [] } });
    maps.findReverseGeolocation.mockResolvedValue(geocoded);
    window.google = { maps: { Map } } as never;
  });
  afterEach(() => {
    script()?.remove();
    delete window.google;
    vi.unstubAllGlobals();
  });

  it("busca, elige un resultado y lo confirma", async () => {
    maps.findLocationByQuery.mockResolvedValue({
      status: "success",
      data: { status: "OK", places: [place("Café Demo", "5a avenida, Guatemala"), place("Zona 4", "Zona 4, Guatemala", 14.62)] },
    });
    await open();
    await waitFor(() => expect(Map).toHaveBeenCalled());
    fireEvent.change(box(), { target: { value: "café" } });
    fireEvent.keyDown(box(), { key: "Enter" });
    await click(/^Café Demo/);
    expect(map.setCenter).toHaveBeenLastCalledWith({ lat: 14.61, lng: -90.52 });
    expect(box().value).toBe("Café Demo, 5a avenida, Guatemala");
    await click("Confirmar ubicación");
    expect(onChange).toHaveBeenCalledWith({ latitude: 14.61, longitude: -90.52, fullAddress: "Café Demo, 5a avenida, Guatemala" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("busca sola al dejar de escribir y no repite el nombre en la dirección", async () => {
    maps.findLocationByQuery.mockResolvedValue({ status: "success", data: { status: "OK", places: [place("Zona 4", "Zona 4, Guatemala")] } });
    await open();
    fireEvent.change(box(), { target: { value: "zo" } });
    fireEvent.change(box(), { target: { value: "zona 4" } });
    await user.click(await screen.findByRole("button", { name: /^Zona 4/ }, { timeout: 2000 }));
    expect(maps.findLocationByQuery).toHaveBeenCalledWith("zona 4");
    expect(box().value).toBe("Zona 4, Guatemala");
  });

  it.each([
    ["sin resultados", { status: "success", data: { status: "OK", places: [] } }, /No encontramos resultados/],
    ["con error de Google", failure, "Cuota agotada"],
    ["sin conexión", null, /No se pudo buscar la ubicación/],
  ])("explica una búsqueda %s", async (_name, response, message) => {
    maps.findLocationByQuery.mockImplementation(() => (response ? Promise.resolve(response) : Promise.reject(new Error("red"))));
    await open();
    fireEvent.change(box(), { target: { value: "lugar" } });
    await click("Buscar");
    expect(await screen.findByText(message)).toBeTruthy();
    expect(toast.error.mock.calls.length + toast.info.mock.calls.length).toBe(1);
  });

  it("al mover el mapa usa la dirección del centro", async () => {
    await open(saved);
    await waitFor(() => expect(map.addListener).toHaveBeenCalled());
    map.getCenter.mockReturnValue({ lat: () => 14.7, lng: () => -90.6 });
    act(() => map.addListener.mock.calls[0][1]());
    await click("Confirmar ubicación");
    expect(maps.findReverseGeolocation).toHaveBeenCalledWith({ lat: 14.7, lng: -90.6 });
    expect(onChange).toHaveBeenCalledWith({ latitude: 14.6, longitude: -90.51, fullAddress: "Zona 10, Guatemala" });
  });

  it("explica que el punto no tiene dirección", async () => {
    await open();
    maps.findReverseGeolocation.mockResolvedValueOnce(failure).mockResolvedValue({ status: "success", data: { status: "OK" } });
    await click("Confirmar ubicación");
    expect(await screen.findByText("Cuota agotada")).toBeTruthy();
    await click("Confirmar ubicación");
    expect(await screen.findByText(/Mueve un poco el mapa/)).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("usa la ubicación actual", async () => {
    vi.stubGlobal("navigator", {
      geolocation: { getCurrentPosition: (done: (position: object) => void) => done({ coords: { latitude: 14.8, longitude: -90.7 } }) },
    });
    await open();
    await click("Usar mi ubicación actual");
    await waitFor(() => expect(box().value).toBe("Zona 10, Guatemala"));
    expect(map.setCenter).toHaveBeenCalledWith({ lat: 14.8, lng: -90.7 });
    await click("Confirmar ubicación");
    expect(onChange).toHaveBeenCalledWith({ latitude: 14.6, longitude: -90.51, fullAddress: "Zona 10, Guatemala" });
  });

  it("explica por qué no se puede usar la ubicación actual", async () => {
    await open();
    vi.stubGlobal("navigator", {});
    await click("Usar mi ubicación actual");
    expect(toast.error).toHaveBeenLastCalledWith("Tu navegador no permite geolocalización.");

    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: (_done: unknown, fail: () => void) => fail() } });
    await click("Usar mi ubicación actual");
    expect(toast.error).toHaveBeenLastCalledWith("No se pudo obtener tu ubicación.");

    vi.stubGlobal("navigator", {
      geolocation: { getCurrentPosition: (done: (position: object) => void) => done({ coords: { latitude: 1, longitude: 2 } }) },
    });
    maps.findReverseGeolocation.mockResolvedValueOnce(failure).mockResolvedValue({ status: "success", data: { status: "OK", results: [] } });
    await click("Usar mi ubicación actual");
    expect(await screen.findByText("Cuota agotada")).toBeTruthy();
    await click("Usar mi ubicación actual");
    expect(await screen.findByText(/Google no devolvió una dirección/)).toBeTruthy();
  });

  it("avisa si falta la clave de Google Maps", async () => {
    maps.getGoogleMapsKey.mockResolvedValue("");
    await open();
    expect(screen.getByText(/Falta configurar GOOGLE_MAPS_KEY/)).toBeTruthy();
    expect(document.querySelector(".animate-spin")).toBeNull();
    expect(Map).not.toHaveBeenCalled();
  });

  it("descarga Google Maps una sola vez y muestra el mapa", async () => {
    delete window.google;
    await open();
    await waitFor(() => expect(script()?.src).toContain("key=clave"));
    expect(document.querySelector(".animate-spin")).toBeTruthy();
    window.google = { maps: { Map } } as never;
    await act(async () => script()?.dispatchEvent(new Event("load")));
    await waitFor(() => expect(Map).toHaveBeenCalledOnce());
    await waitFor(() => expect(document.querySelector(".animate-spin")).toBeNull());
    expect(document.querySelectorAll("script[data-google-maps-script]")).toHaveLength(1);
  });

  it("avisa si Google Maps no se descarga y retira el aviso cuando por fin carga", async () => {
    delete window.google;
    await open(saved);
    await waitFor(() => expect(script()).not.toBeNull());
    await act(async () => void script()?.dispatchEvent(new Event("error")));
    expect(await screen.findByText(/No se pudo cargar el mapa/)).toBeTruthy();
    expect(toast.error).toHaveBeenCalledExactlyOnceWith("No se pudo cargar Google Maps.");
    expect(script()).toBeNull();

    await click("Cancelar");
    await click("Cambiar ubicación");
    await waitFor(() => expect(script()).not.toBeNull());
    await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
    expect(toast.error).toHaveBeenCalledTimes(1);
    await act(async () => void script()?.dispatchEvent(new Event("error")));
    expect(toast.error).toHaveBeenCalledTimes(2);

    await click("Cancelar");
    window.google = { maps: { Map } } as never;
    await click("Cambiar ubicación");
    await waitFor(() => expect(Map).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByText(/No se pudo cargar el mapa/)).toBeNull());
  });

  it("avisa si Google rechaza la clave con el mapa ya cargado", async () => {
    await open();
    await waitFor(() => expect(Map).toHaveBeenCalled());
    act(() => window.gm_authFailure?.());
    expect(screen.getByText(/No se pudo cargar el mapa/)).toBeTruthy();
    expect(toast.error).toHaveBeenCalledWith("No se pudo cargar Google Maps.");

    await click("Cancelar");
    await click("Buscar ubicación");
    await waitFor(() => expect(Map).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(document.querySelector(".animate-spin")).toBeNull());
    expect(screen.getByText(/No se pudo cargar el mapa/)).toBeTruthy();
  });

  it("mantiene el motivo junto al resultado de la búsqueda automática", async () => {
    await open(saved);
    await waitFor(() => expect(Map).toHaveBeenCalled());
    act(() => window.gm_authFailure?.());
    expect(await screen.findByText(/No encontramos resultados/, {}, { timeout: 2000 })).toBeTruthy();
    expect(screen.getByText(/No se pudo cargar el mapa/)).toBeTruthy();
  });

  it("avisa si el archivo de Google Maps llega vacío", async () => {
    delete window.google;
    await open();
    await waitFor(() => expect(script()).not.toBeNull());
    await act(async () => void script()?.dispatchEvent(new Event("load")));
    expect(await screen.findByText(/No se pudo cargar el mapa/)).toBeTruthy();
    expect(document.querySelector(".animate-spin")).toBeNull();
  });

  it("avisa si no se puede consultar la clave", async () => {
    maps.getGoogleMapsKey.mockRejectedValue(new Error("red"));
    await open();
    expect(screen.getByText(/Revisa tu conexión/)).toBeTruthy();
    expect(document.querySelector(".animate-spin")).toBeNull();
  });

  it("quita la ubicación guardada", async () => {
    await open(saved);
    expect(screen.getByText("14.500000, -90.500000")).toBeTruthy();
    await click("Cancelar");
    await click("Quitar ubicación");
    expect(onChange).toHaveBeenCalledWith(null);
  });
});
