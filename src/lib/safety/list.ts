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
    skinContactRisk: tree.skinContactRisk,
    childSafe: tree.childSafe,
    petSafe: tree.petSafe,
  };
}
