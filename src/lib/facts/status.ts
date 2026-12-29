/**
 * Copyright (c) 2024-present Costa Rica Tree Atlas contributors
 * SPDX-License-Identifier: MIT
 *
 * How the atlas knows a fact: from a source, from a named person who saw it,
 * or not verified. Anything without an entry in reports/fact-evidence.json is
 * unverified, and so is an entry whose value no longer matches the page.
 */

import { normalizeSeasonMonthValue } from "@/lib/i18n";
import evidence from "../../../reports/fact-evidence.json";

export const TRACKED_FACTS = [
  "nativeRegion",
  "maxHeight",
  "elevation",
  "uses",
  "floweringSeason",
  "fruitingSeason",
] as const;

export type TrackedFact = (typeof TRACKED_FACTS)[number];
export type FactValue = string | readonly string[] | undefined;

export interface FactSource {
  title: string;
  url: string;
}

export type FactFinding =
  | { status: "sourced"; sources: FactSource[] }
  | { status: "seen"; by: string; date: string; place?: string }
  | { status: "unverified" };

/** `value` is the exact value that was checked, in the page's own terms. */
export type EvidenceEntry =
  | { status: "sourced"; value: string | string[]; sources: string[] }
  | {
      status: "seen";
      value: string | string[];
      /** The person's real name, given with their permission. */
      by: string;
      /** yyyy-mm-dd */
      date: string;
      /** A district or park, never coordinates. */
      place?: string;
    };

export interface FactEvidence {
  sources: Record<string, FactSource>;
  species: Record<string, Partial<Record<TrackedFact, EvidenceEntry>>>;
}

const UNVERIFIED: FactFinding = { status: "unverified" };

/** Months may be written in Spanish, and their order does not matter. */
function toComparable(value: string | readonly string[]): string {
  if (typeof value === "string") return value.trim();
  return value
    .map((item) => normalizeSeasonMonthValue(item) ?? item.trim())
    .sort()
    .join("|");
}

export function getFactFinding(
  slug: string,
  fact: TrackedFact,
  current: FactValue,
  data: FactEvidence = evidence as FactEvidence
): FactFinding {
  const facts = new Map(Object.entries(data.species)).get(slug);
  const entry = new Map(Object.entries(facts ?? {})).get(fact);
  if (!entry || !current) return UNVERIFIED;
  if (toComparable(entry.value) !== toComparable(current)) return UNVERIFIED;

  if (entry.status === "seen") {
    const { by, date, place } = entry;
    return by.trim() && date ? { status: "seen", by, date, place } : UNVERIFIED;
  }

  const known = new Map(Object.entries(data.sources));
  const sources = entry.sources
    .map((id) => known.get(id))
    .filter((source): source is FactSource => source !== undefined);
  return sources.length > 0 ? { status: "sourced", sources } : UNVERIFIED;
}
