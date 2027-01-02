// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import FieldTripClient from "@/app/[locale]/education/field-trip/FieldTripClient";
import {
  layoutTripMap,
  toCsv,
} from "@/app/[locale]/education/field-trip/trip-tools";
import {
  FavoritesContent,
  type LightweightTree,
} from "@/app/[locale]/favorites/FavoritesContent";
import { useStore } from "@/lib/store";
import es from "../messages/es.json";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("@i18n/navigation", () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
  useRouter: () => ({ push }),
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock("@/components/tree", () => ({
  TreeCard: ({ tree }: { tree: { title: string } }) => <p>{tree.title}</p>,
}));

const trees = [
  {
    slug: "cenizaro",
    title: "Cenízaro",
    scientificName: "Samanea saman",
    family: "Fabaceae",
  },
  {
    slug: "ceiba",
    title: "Ceiba",
    scientificName: "Ceiba pentandra",
    family: "Malvaceae",
  },
];

const show = (ui: React.ReactElement) =>
  render(
    <NextIntlClientProvider
      locale="es"
      messages={es}
      timeZone="America/Costa_Rica"
    >
      {ui}
    </NextIntlClientProvider>
  );

const getCurrentPosition = vi.fn<Geolocation["getCurrentPosition"]>();

beforeEach(() => {
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: { getCurrentPosition },
  });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  getCurrentPosition.mockReset();
  push.mockReset();
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

const here = (success: PositionCallback) =>
  success({
    coords: { latitude: 9.39, longitude: -84.14 },
  } as GeolocationPosition);

describe("field trip", () => {
  const tick = (name: string) =>
    fireEvent.click(
      screen.getByRole("button", { name: `Marcar ${name} como encontrado` })
    );

  it("does not ask for the location unless the visitor turns it on", () => {
    show(<FieldTripClient trees={trees} />);
    tick("Cenízaro");
    expect(getCurrentPosition).not.toHaveBeenCalled();
    screen.getByRole("button", { name: "Cenízaro: encontrado. Abrir nota" });
  });

  it("puts a tree on the map when location is on", async () => {
    getCurrentPosition.mockImplementation(here);
    show(<FieldTripClient trees={trees} />);
    fireEvent.click(screen.getByLabelText(/Guardar dónde está cada árbol/));
    tick("Cenízaro");
    await screen.findByText("1 árbol en el mapa");
    expect(
      screen.getByRole("link", { name: /OpenStreetMap.*Cenízaro/ })
    ).toHaveProperty("href", expect.stringContaining("mlat=9.39&mlon=-84.14"));
  });

  it("ticks the tree at once, even while the position is being searched", () => {
    show(<FieldTripClient trees={trees} />);
    fireEvent.click(screen.getByLabelText(/Guardar dónde está cada árbol/));
    tick("Ceiba");
    screen.getByRole("button", { name: "Ceiba: encontrado. Abrir nota" });
    screen.getByText("Buscando tu ubicación para Ceiba…");
  });

  it("turns location off again and says why when permission is denied", async () => {
    getCurrentPosition.mockImplementation((_ok, fail) =>
      fail?.({ code: 1 } as GeolocationPositionError)
    );
    show(<FieldTripClient trees={trees} />);
    const box = screen.getByLabelText<HTMLInputElement>(
      /Guardar dónde está cada árbol/
    );
    fireEvent.click(box);
    await screen.findByText(/no tiene permiso/);
    expect(box.checked).toBe(false);
  });

  it("finds trees typed without accents", () => {
    show(<FieldTripClient trees={trees} />);
    fireEvent.change(screen.getByLabelText("Buscar árboles..."), {
      target: { value: "CENIZARO" },
    });
    screen.getByText("Cenízaro");
    expect(screen.queryByText("Ceiba")).toBeNull();
  });

  it("lets this site, and only this site, use the location", () => {
    expect(readFileSync("next.config.ts", "utf8")).toContain(
      "geolocation=(self)"
    );
  });
});

describe("trip map and table", () => {
  it("draws north up, east right and to scale", () => {
    // About 111 m apart in both directions.
    const { points, scaleMeters, scaleLength } = layoutTripMap(
      [
        { lat: 0, lng: 0 },
        { lat: 0.001, lng: 0.001 },
      ],
      320,
      36
    );
    expect(points[1].x).toBeGreaterThan(points[0].x);
    expect(points[1].y).toBeLessThan(points[0].y);
    expect(scaleMeters).toBe(50);
    expect(scaleLength / (points[1].x - points[0].x)).toBeCloseTo(
      50 / 111.32,
      3
    );
  });

  it("centers a single tree", () => {
    const { points } = layoutTripMap([{ lat: 9.39, lng: -84.14 }], 320, 36);
    expect(points).toEqual([{ x: 160, y: 160 }]);
  });

  it("keeps quotes and negative numbers, and disarms formulas in notes", () => {
    expect(toCsv([['Dice "hola"', "=1+1", -84.14]])).toBe(
      '\uFEFF"Dice ""hola""","\'=1+1",-84.14\r\n'
    );
  });
});

describe("favorites", () => {
  const open = (search = "") => {
    window.history.replaceState(null, "", `/es/favorites${search}`);
    return show(
      <FavoritesContent
        locale="es"
        trees={trees as unknown as LightweightTree[]}
      />
    );
  };

  beforeEach(() => {
    useStore.setState({ favorites: [], _hydrated: true });
  });

  it("adds only real trees from a shared link, and only once", async () => {
    open("?trees=ceiba,no-existe");
    await screen.findByText("1 árbol guardado");
    expect(useStore.getState().favorites).toEqual(["ceiba"]);
    expect(window.location.search).toBe("");
  });

  it("asks before removing everything", () => {
    useStore.setState({ favorites: ["ceiba"] });
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    open();
    fireEvent.click(screen.getByText("Limpiar todo"));
    expect(useStore.getState().favorites).toEqual(["ceiba"]);
    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByText("Limpiar todo"));
    expect(useStore.getState().favorites).toEqual([]);
  });

  it("sends the chosen trees to the comparison", async () => {
    useStore.setState({ favorites: ["ceiba", "cenizaro"] });
    open();
    fireEvent.click(
      screen.getByRole("button", { name: "Elegir Ceiba para comparar" })
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Elegir Cenízaro para comparar" })
    );
    fireEvent.click(screen.getByText("Comparar seleccionados"));
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/compare?trees=ceiba,cenizaro")
    );
  });
});
