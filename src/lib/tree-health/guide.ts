/**
 * Copyright (c) 2024-present Costa Rica Tree Atlas contributors
 * SPDX-License-Identifier: MIT
 *
 * Possible causes for the signs a sick tree shows, each with its sources.
 * A sign with no causes was searched and nothing reliable was found: the page
 * then says "not known". There is no default answer.
 */

import data from "../../../reports/tree-health.json";
import type { Locale } from "@/types/tree";
import {
  TREE_PARTS,
  URGENCIES,
  type HealthCause,
  type HealthGuide,
  type HealthSource,
  type Urgency,
} from "./types";

type Bilingual = Record<Locale, string>;

interface CauseRecord {
  urgency: Urgency;
  name: Bilingual;
  signs: Bilingual;
  action: Bilingual;
  /** Slugs of the atlas trees it is known from. Absent: any tree. */
  hosts?: string[];
  sources: string[];
}

interface SymptomRecord {
  id: string;
  label: Bilingual;
  causes: string[];
}

const causes = new Map(
  Object.entries(data.causes as Record<string, CauseRecord>)
);
const sources = new Map<string, HealthSource>(Object.entries(data.sources));
const symptoms = new Map(
  Object.entries(data.symptoms as Record<string, SymptomRecord[]>)
);

export const TREE_HEALTH_REVIEWED_AT = data.reviewedAt;

function found<T>(value: T | undefined, kind: string, id: string): T {
  if (value === undefined) throw new Error(`Unknown ${kind}: ${id}`);
  return value;
}

/** The whole guide in one language. Throws on a broken reference. */
export function getHealthGuide(
  locale: Locale,
  treeNames: ReadonlyMap<string, string>
): HealthGuide {
  const cause = (id: string): HealthCause => {
    const record = found(causes.get(id), "cause", id);
    return {
      id,
      urgency: record.urgency,
      // eslint-disable-next-line security/detect-object-injection -- `locale` is a strict union
      name: record.name[locale],
      // eslint-disable-next-line security/detect-object-injection -- `locale` is a strict union
      signs: record.signs[locale],
      // eslint-disable-next-line security/detect-object-injection -- `locale` is a strict union
      action: record.action[locale],
      hosts: (record.hosts ?? []).map((slug) => ({
        slug,
        name: found(treeNames.get(slug), "tree", slug),
      })),
      sources: record.sources.map((sourceId) =>
        found(sources.get(sourceId), "source", sourceId)
      ),
    };
  };

  return Object.fromEntries(
    TREE_PARTS.map((part) => [
      part,
      found(symptoms.get(part), "tree part", part).map((symptom) => ({
        id: symptom.id,
        // eslint-disable-next-line security/detect-object-injection -- `locale` is a strict union
        label: symptom.label[locale],
        causes: symptom.causes
          .map(cause)
          .sort(
            (a, b) =>
              URGENCIES.indexOf(a.urgency) - URGENCIES.indexOf(b.urgency)
          ),
      })),
    ])
  ) as HealthGuide;
}
