/**
 * Copyright (c) 2024-present Costa Rica Tree Atlas contributors
 * SPDX-License-Identifier: MIT
 *
 * Map game questions. The right answer is a province listed on the tree's
 * page, and no wrong option is one of them.
 */

import { PROVINCES } from "@/lib/geo";
import type { Province } from "@/types/tree";

export interface MapGameTree {
  title: string;
  scientificName: string;
  slug: string;
  provinces: Province[];
  featuredImage?: string;
}

export interface MapGameQuestion {
  tree: MapGameTree;
  answer: Province;
  options: Province[];
}

const ALL = Object.keys(PROVINCES) as Province[];
const QUESTIONS = 10;
const WRONG_OPTIONS = 3;

function shuffle<T>(items: T[], random: () => number): T[] {
  return items
    .map((item) => ({ item, order: random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item);
}

/** Trees of a province, the ones found in fewest provinces first. */
export function getTreesOfProvince(
  trees: MapGameTree[],
  province: Province
): MapGameTree[] {
  return trees
    .filter((tree) => tree.provinces.includes(province))
    .sort((a, b) => a.provinces.length - b.provinces.length);
}

export function buildMapGame(
  trees: MapGameTree[],
  random: () => number = Math.random
): MapGameQuestion[] {
  const askable = trees.filter(
    ({ provinces }) =>
      provinces.length > 0 && ALL.length - provinces.length >= WRONG_OPTIONS
  );
  return shuffle(askable, random)
    .slice(0, QUESTIONS)
    .map((tree) => {
      const [answer] = shuffle(tree.provinces, random);
      const wrong = shuffle(
        ALL.filter((province) => !tree.provinces.includes(province)),
        random
      ).slice(0, WRONG_OPTIONS);
      return { tree, answer, options: shuffle([answer, ...wrong], random) };
    });
}
