/**
 * Copyright (c) 2024-present Costa Rica Tree Atlas contributors
 * SPDX-License-Identifier: MIT
 *
 * Pages that were folded into another page because both described the same
 * species. Old links, API calls and saved favorites follow this map.
 */

export const RETIRED_TREE_SLUGS: Readonly<Record<string, string>> = {
  "cedro-macho": "caobilla", // both Carapa guianensis
  mastate: "lechoso", // both Brosimum utile
  mayo: "chancho-blanco", // Vochysia hondurensis is a synonym of V. guatemalensis
  rambutan: "mamon-chino", // both Nephelium lappaceum
  "tamarindo-dulce": "tamarindo", // both Tamarindus indica
};

const replacements = new Map(Object.entries(RETIRED_TREE_SLUGS));

export function retiredTreeRedirects() {
  return [...replacements].flatMap(([from, to]) => [
    {
      source: `/:locale(en|es)/trees/${from}`,
      destination: `/:locale/trees/${to}`,
      permanent: true,
    },
    {
      source: `/api/v1/trees/${from}`,
      destination: `/api/v1/trees/${to}`,
      permanent: true,
    },
  ]);
}

/** Moves saved slugs to the page that replaced them, without repeats. */
export function followRetiredSlugs(slugs: string[]): string[] {
  return [...new Set(slugs.map((slug) => replacements.get(slug) ?? slug))];
}
