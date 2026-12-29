/**
 * Copyright (c) 2024-present Costa Rica Tree Atlas contributors
 * SPDX-License-Identifier: MIT
 *
 * What studies say about the home remedies described on a species page.
 * An entry with no findings was searched and nothing was found. A species
 * without an entry has not been reviewed.
 */

import evidence from "../../../reports/remedy-evidence.json";

/** In the order they are shown: harm comes first. */
export const REMEDY_KINDS = ["harm", "people", "lab"] as const;
export type RemedyKind = (typeof REMEDY_KINDS)[number];

export interface RemedyFinding {
  kind: RemedyKind;
  note: { es: string; en: string };
  sources: string[];
}

export interface RemedySource {
  title: string;
  /** Title of the study. */
  study: string;
  url: string;
}

const species = new Map(
  Object.entries(
    evidence.species as Record<string, { findings: RemedyFinding[] }>
  )
);
const sources = new Map<string, RemedySource>(Object.entries(evidence.sources));

export const REMEDIES_REVIEWED_AT = evidence.reviewedAt;

export function getRemedyFindings(slug: string): RemedyFinding[] | undefined {
  const findings = species.get(slug)?.findings;
  return (
    findings &&
    REMEDY_KINDS.flatMap((kind) => findings.filter((f) => f.kind === kind))
  );
}

export function getRemedySources(finding: RemedyFinding): RemedySource[] {
  return finding.sources
    .map((id) => sources.get(id))
    .filter((source): source is RemedySource => source !== undefined);
}
