/**
 * Copyright (c) 2024-present Costa Rica Tree Atlas contributors
 * SPDX-License-Identifier: MIT
 *
 * Tree wizard: which trees fit the answers. What the data cannot answer
 * (light and growth of about half the trees) is shown as unknown, not guessed.
 */

import type { Purpose } from "./traits";

/** Tallest tree each space takes, in metres. */
export const SPACE_LIMITS = {
  small: 5,
  medium: 10,
  large: 15,
  "very-large": Infinity,
} as const;

export interface WizardTree {
  slug: string;
  title: string;
  tags: string[];
  purposes: Purpose[];
  /** Metres. Undefined when the page gives no height. */
  height?: number;
  lightRequirements?: string;
  growthRate?: string;
  childSafe?: boolean;
  petSafe?: boolean;
  toxicityLevel?: string;
  structuralRisks?: string[];
}

export interface WizardAnswers {
  space?: keyof typeof SPACE_LIMITS;
  sunlight?: string;
  purpose?: string[];
  safety?: string[];
  growthSpeed?: string;
}

export interface Recommendation<T extends WizardTree> {
  tree: T;
  purposes: Purpose[];
  lightKnown: boolean;
  growthMatches: boolean;
}

const MAX_RESULTS = 12;

export function recommendTrees<T extends WizardTree>(
  trees: T[],
  answers: WizardAnswers
): Recommendation<T>[] {
  const limit = SPACE_LIMITS[answers.space ?? "very-large"];
  const safety = new Set(answers.safety);

  return trees
    .filter((tree) => {
      if ((tree.height ?? Infinity) > limit) return false;
      // Never suggest planting a tree known to be dangerous or invasive.
      if (["high", "severe"].includes(tree.toxicityLevel ?? "")) return false;
      if (tree.tags.includes("invasive")) return false;
      if (safety.has("children") && tree.childSafe !== true) return false;
      if (safety.has("pets") && tree.petSafe !== true) return false;
      if (
        safety.has("non-toxic") &&
        !["none", "low"].includes(tree.toxicityLevel ?? "")
      )
        return false;
      if (safety.has("low-risk") && tree.structuralRisks?.length !== 0)
        return false;
      return (
        !tree.lightRequirements ||
        !answers.sunlight ||
        tree.lightRequirements === answers.sunlight
      );
    })
    .map((tree) => ({
      tree,
      purposes: tree.purposes.filter((p) => answers.purpose?.includes(p)),
      lightKnown: tree.lightRequirements !== undefined,
      growthMatches:
        tree.growthRate !== undefined &&
        tree.growthRate === answers.growthSpeed,
    }))
    .filter(({ purposes }) => purposes.length > 0)
    .sort((a, b) => {
      const score = (r: Recommendation<T>) =>
        r.purposes.length * 4 +
        Number(r.lightKnown) * 2 +
        Number(r.growthMatches) * 2 +
        Number(r.tree.tags.includes("native")) * 3;
      return score(b) - score(a) || a.tree.title.localeCompare(b.tree.title);
    })
    .slice(0, MAX_RESULTS);
}
