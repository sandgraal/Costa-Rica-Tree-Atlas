/**
 * Copyright (c) 2024-present Costa Rica Tree Atlas contributors
 * SPDX-License-Identifier: MIT
 */

export interface SafetyQuizTree {
  title: string;
  childSafe?: boolean;
}

function shuffle<T>(items: T[]): T[] {
  return items
    .map((item) => ({ item, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item);
}

/**
 * One tree marked safe against three marked unsafe, so there is exactly one
 * right answer. Trees whose safety is not known are never used.
 */
export function buildSafetyQuestions<T extends SafetyQuizTree>(
  trees: T[],
  limit = 10
): Array<{ tree: T; options: string[]; correctAnswer: string }> {
  const unsafe = trees.filter((tree) => tree.childSafe === false);
  if (unsafe.length < 3) return [];

  return shuffle(trees.filter((tree) => tree.childSafe === true))
    .slice(0, limit)
    .map((tree) => ({
      tree,
      options: shuffle([
        tree.title,
        ...shuffle(unsafe)
          .slice(0, 3)
          .map((other) => other.title),
      ]),
      correctAnswer: tree.title,
    }));
}
