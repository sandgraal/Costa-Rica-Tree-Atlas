"use client";

import { useTranslations } from "next-intl";
import { layoutTripMap, type TripLocation } from "./trip-tools";

const SIZE = 320;
const PADDING = 36;

interface TripMapProps {
  trees: { slug: string; title: string; location?: TripLocation }[];
  onSelect: (slug: string) => void;
}

/** Draws the trip from saved positions only, so it works without internet. */
export function TripMap({ trees, onSelect }: TripMapProps) {
  const t = useTranslations("fieldTrip");
  const placed = trees.flatMap(({ slug, title, location }) =>
    location ? [{ slug, title, location }] : []
  );

  if (placed.length === 0) {
    return (
      <section className="bg-muted rounded-xl p-6 text-center mb-6">
        <div className="text-4xl mb-4" aria-hidden="true">
          🗺️
        </div>
        <h2 className="font-semibold mb-2">{t("mapTitle")}</h2>
        <p className="text-sm text-muted-foreground">{t("noLocations")}</p>
      </section>
    );
  }

  const { points, scaleMeters, scaleLength } = layoutTripMap(
    placed.map((tree) => tree.location),
    SIZE,
    PADDING
  );
  const scaleLabel =
    scaleMeters >= 1_000 ? `${scaleMeters / 1_000} km` : `${scaleMeters} m`;

  return (
    <section className="bg-card rounded-xl border border-border overflow-hidden mb-6">
      <div className="p-4 border-b border-border flex items-center justify-between gap-3">
        <h2 className="font-semibold">
          <span aria-hidden="true">🗺️</span> {t("mapTitle")}
        </h2>
        <span className="text-sm text-muted-foreground">
          {t("treesOnMap", { count: placed.length })}
        </span>
      </div>
      <div className="grid sm:grid-cols-2">
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          role="img"
          aria-label={t("mapDescription")}
          className="w-full max-w-sm mx-auto bg-green-50 dark:bg-green-950/40 text-green-950 dark:text-green-100"
        >
          <g fill="currentColor" fontSize="13" textAnchor="middle">
            <path d="M300 12 l6 14 l-6 -4 l-6 4 Z" />
            <text x="300" y="40">
              N
            </text>
            <rect x="12" y="304" width={scaleLength} height="3" />
            <text x="12" y="298" textAnchor="start">
              {scaleLabel}
            </text>
          </g>
          {points.map(({ x, y }, index) => (
            <g key={placed.at(index)?.slug}>
              <circle
                cx={x}
                cy={y}
                r="11"
                fill="#166534"
                stroke="#fff"
                strokeWidth="2"
              />
              <text
                x={x}
                y={y + 4}
                fill="#fff"
                fontSize="11"
                fontWeight="bold"
                textAnchor="middle"
              >
                {index + 1}
              </text>
            </g>
          ))}
        </svg>
        <ol className="p-4 space-y-2 text-sm max-h-80 overflow-y-auto">
          {placed.map(({ slug, title, location }, index) => (
            <li key={slug} className="flex items-baseline gap-2">
              <span className="font-bold tabular-nums">{index + 1}.</span>
              <button
                type="button"
                onClick={() => onSelect(slug)}
                className="text-left flex-1 hover:underline"
              >
                {title}
              </button>
              <a
                href={`https://www.openstreetmap.org/?mlat=${location.lat}&mlon=${location.lng}#map=18/${location.lat}/${location.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t("openOnlineMapFor", { tree: title })}
                className="text-primary underline shrink-0"
              >
                {t("openOnlineMap")}
              </a>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
