import type { SpottedTree } from "./useFieldTripReducer";

export type TripLocation = NonNullable<SpottedTree["location"]>;
export type LocationProblem = "denied" | "unavailable";

/**
 * Asks the device where it is. Gives up after 20 seconds: without a limit the
 * browser may wait forever under dense trees.
 */
export function readLocation(): Promise<TripLocation | LocationProblem> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve("unavailable");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
      (error) => resolve(error.code === 1 ? "denied" : "unavailable"),
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 10_000 }
    );
  });
}

const METERS_PER_DEGREE = 111_320;
/** Smaller trips are drawn at this size, so GPS noise does not fill the map. */
const MIN_SPAN_METERS = 40;
const SCALE_STEPS = [
  10, 20, 50, 100, 200, 500, 1_000, 2_000, 5_000, 10_000, 20_000, 50_000,
  100_000, 200_000, 500_000, 1_000_000, 5_000_000, 10_000_000,
];

/** Places points on a square with north up, and picks a round scale bar. */
export function layoutTripMap(
  locations: TripLocation[],
  size: number,
  padding: number
) {
  const lats = locations.map((point) => point.lat);
  const lngs = locations.map((point) => point.lng);
  const midLat = (Math.min(...lats) + Math.max(...lats)) / 2;
  const midLng = (Math.min(...lngs) + Math.max(...lngs)) / 2;
  const metersPerLng = METERS_PER_DEGREE * Math.cos((midLat * Math.PI) / 180);
  const inMeters = locations.map(({ lat, lng }) => ({
    east: (lng - midLng) * metersPerLng,
    north: (lat - midLat) * METERS_PER_DEGREE,
  }));
  const span = Math.max(
    MIN_SPAN_METERS,
    ...inMeters.map(
      ({ east, north }) => 2 * Math.max(Math.abs(east), Math.abs(north))
    )
  );
  const unitsPerMeter = (size - 2 * padding) / span;
  const scaleMeters =
    SCALE_STEPS.filter((step) => step <= span / 2).at(-1) ?? SCALE_STEPS[0];

  return {
    points: inMeters.map(({ east, north }) => ({
      x: size / 2 + east * unitsPerMeter,
      y: size / 2 - north * unitsPerMeter,
    })),
    scaleMeters,
    scaleLength: scaleMeters * unitsPerMeter,
  };
}

/** Builds a table that Excel, Numbers and Google Sheets open directly. */
export function toCsv(rows: (string | number)[][]): string {
  const cell = (value: string | number) => {
    if (typeof value === "number") return String(value);
    // A note starting with one of these would run as a formula.
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  // The first character tells Excel that the accents are UTF-8.
  return `\uFEFF${rows.map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;
}
