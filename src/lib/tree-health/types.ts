/**
 * Copyright (c) 2024-present Costa Rica Tree Atlas contributors
 * SPDX-License-Identifier: MIT
 *
 * Kept apart from guide.ts so the browser does not load the guide twice.
 */

/** In the order they are shown: what can hurt someone comes first. */
export const URGENCIES = ["danger", "report", "act", "watch"] as const;
export type Urgency = (typeof URGENCIES)[number];

export const TREE_PARTS = [
  "leaves",
  "bark",
  "branches",
  "fruit",
  "roots",
  "whole-tree",
] as const;
export type TreePart = (typeof TREE_PARTS)[number];

export interface HealthSource {
  title: string;
  url: string;
}

export interface HealthCause {
  id: string;
  urgency: Urgency;
  name: string;
  signs: string;
  action: string;
  hosts: { slug: string; name: string }[];
  sources: HealthSource[];
}

export interface HealthSymptom {
  id: string;
  label: string;
  causes: HealthCause[];
}

export type HealthGuide = Record<TreePart, HealthSymptom[]>;
