/**
 * Copyright (c) 2024-present Costa Rica Tree Atlas contributors
 * SPDX-License-Identifier: MIT
 *
 * Why a tree is, or is not, marked safe for children and pets.
 * An absent `childSafe` or `petSafe` means "not known", never "safe".
 */

import evidence from "../../../reports/safety-evidence.json";

export type SafetyVerdict = "yes" | "no" | "unknown";
export type SafetyAudience = "child" | "pet";

export interface SafetyFinding {
  verdict: SafetyVerdict;
  sources: string[];
  note?: { es: string; en: string };
}

export interface SafetySource {
  title: string;
  url: string;
}

const species = new Map(
  Object.entries(
    evidence.species as Record<
      string,
      Partial<Record<SafetyAudience, SafetyFinding>>
    >
  )
);
const sources = new Map<string, SafetySource>(Object.entries(evidence.sources));

export function toVerdict(flag: boolean | undefined): SafetyVerdict {
  if (flag === undefined) return "unknown";
  return flag ? "yes" : "no";
}

export function getFinding(
  slug: string,
  audience: SafetyAudience
): SafetyFinding | undefined {
  const entry = species.get(slug);
  return audience === "child" ? entry?.child : entry?.pet;
}

export function getSources(finding: SafetyFinding | undefined): SafetySource[] {
  return (finding?.sources ?? [])
    .map((id) => sources.get(id))
    .filter((source): source is SafetySource => source !== undefined);
}
