/**
 * Copyright (c) 2024-present Costa Rica Tree Atlas contributors
 * SPDX-License-Identifier: MIT
 *
 * Builds the forest from the atlas. Server only: it reads the whole corpus.
 */

import { allTrees } from "contentlayer/generated";
import type { Locale } from "@/types/tree";
import phenology from "../../../reports/phenology-evidence.json";
import fruitEaters from "./fruit-eaters.json";
import {
  EATERS,
  monthMask,
  parseElevation,
  sightingMask,
  type ForestTree,
  type SeasonEvidence,
} from "./index";

interface SpeciesRecord {
  taxonId: number | null;
  fruits?: number[];
  fruiting?: { verdict: string };
}

const records = new Map<string, SpeciesRecord>(
  Object.entries(phenology.species)
);
const eatersBySlug = new Map<string, Record<string, string>>(
  Object.entries(fruitEaters)
);

export const PHENOLOGY_SUMMARY = {
  fetchedAt: phenology.fetchedAt,
  fruiting: phenology.overall.fruiting,
  flowering: phenology.overall.flowering,
};

/** Shoreline trees need salt water or sand, which elevation cannot tell us. */
const SHORE_TAGS = ["mangrove", "coastal", "salt-tolerant"];

function toEvidence(verdict: string | undefined): SeasonEvidence {
  if (verdict === "supported" || verdict === "contradicted") return verdict;
  return verdict === "unclear" ? "unclear" : "no-records";
}

/**
 * Facts come from the English record in both languages, names from the page's
 * own. Some Spanish pages write tags and months in Spanish ("nativo",
 * "abril"), which would silently drop those trees from the Spanish forest.
 */
export function buildForest(locale: Locale): ForestTree[] {
  const titles = new Map(
    allTrees
      .filter((tree) => tree.locale === locale)
      .map((tree) => [tree.slug, tree.title])
  );
  return allTrees
    .filter((tree) => tree.locale === "en" && tree.tags?.includes("native"))
    .flatMap((tree) => {
      const elevation = parseElevation(tree.elevation);
      if (!elevation) return [];
      const record = records.get(tree.slug);
      const eaten = eatersBySlug.get(tree.slug) ?? {};
      return {
        slug: tree.slug,
        title: titles.get(tree.slug) ?? tree.title,
        scientificName: tree.scientificName,
        regions: tree.distribution ?? [],
        minElevation: elevation.min,
        maxElevation: elevation.max,
        claimed: monthMask(tree.fruitingSeason),
        seen: sightingMask(record?.fruits),
        eaters: EATERS.filter((eater) => eater in eaten),
        evidence: toEvidence(record?.fruiting?.verdict),
        plantable:
          tree.toxicityLevel !== "high" &&
          tree.toxicityLevel !== "severe" &&
          !tree.requiresProfessionalCare &&
          !tree.tags?.some((tag) => SHORE_TAGS.includes(tag)),
      };
    })
    .sort((a, b) => a.title.localeCompare(b.title, locale));
}
