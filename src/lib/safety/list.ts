/**
 * Copyright (c) 2024-present Costa Rica Tree Atlas contributors
 * SPDX-License-Identifier: MIT
 */
import type { Tree } from "contentlayer/generated";

/**
 * The facts the safety page shows for a tree. Everything given to a client
 * component is sent to the visitor, so never pass whole trees: their full
 * texts made this page 8 MB.
 */
export type SafetyListTree = Pick<
  Tree,
  | "slug"
  | "title"
  | "scientificName"
  | "toxicityLevel"
  | "toxicityDetails"
  | "toxicParts"
  | "skinContactRisk"
  | "childSafe"
  | "petSafe"
>;

export function toSafetyListTree(tree: Tree): SafetyListTree {
  return {
    slug: tree.slug,
    title: tree.title,
    scientificName: tree.scientificName,
    toxicityLevel: tree.toxicityLevel,
    toxicityDetails: tree.toxicityDetails,
    toxicParts: tree.toxicParts,
    skinContactRisk: tree.skinContactRisk,
    childSafe: tree.childSafe,
    petSafe: tree.petSafe,
  };
}

export type SafetyListWarning = "child" | "pet" | "skin" | "parts";

/**
 * The warnings on file besides the toxicity level. Most trees have no level,
 * so without these a tree with a known hazard looks the same as the others.
 */
export function getListWarnings(tree: SafetyListTree): SafetyListWarning[] {
  const warnings: SafetyListWarning[] = [];
  if (tree.childSafe === false) warnings.push("child");
  if (tree.petSafe === false) warnings.push("pet");
  if (tree.skinContactRisk && tree.skinContactRisk !== "none") {
    warnings.push("skin");
  }
  if (tree.toxicParts?.length) warnings.push("parts");
  return warnings;
}

/** True when a warning says more than a low skin contact risk. */
export function needsAttention(tree: SafetyListTree): boolean {
  return getListWarnings(tree).some(
    (warning) => warning !== "skin" || tree.skinContactRisk !== "low"
  );
}
