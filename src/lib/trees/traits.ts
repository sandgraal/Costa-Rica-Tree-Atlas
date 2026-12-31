/**
 * Copyright (c) 2024-present Costa Rica Tree Atlas contributors
 * SPDX-License-Identifier: MIT
 *
 * What the tools (wizard, use cases, games) may conclude from a tree's data.
 * One place, so a tool cannot look for a tag or a word that no tree has.
 */

/**
 * The tallest height a `maxHeight` text gives, in metres: 30 for
 * "15-30 meters (50-100 feet)", 50 for "Up to 50 meters". Undefined when the
 * text gives no number.
 */
export function topHeightMeters(maxHeight?: string): number | undefined {
  const numbers = maxHeight?.replace(/\([^)]*\)/g, "").match(/\d[\d.]*/g);
  return numbers ? Math.max(...numbers.map(Number)) : undefined;
}

export const PURPOSES = [
  "coffee-shade",
  "shade",
  "fruit",
  "ornamental",
  "hedge",
  "wildlife",
  "timber",
  "windbreak",
  "soil",
  "erosion",
  "reforestation",
  "urban",
  "dry-forest",
  "riparian",
  "medicinal",
] as const;
export type Purpose = (typeof PURPOSES)[number];

/** `uses` patterns read the English page; the tags are the same in both. */
const RULES: Record<Purpose, { tags?: string[]; uses?: RegExp }> = {
  "coffee-shade": { uses: /shade.*(coffee|cacao)|agroforestry shade/i },
  shade: { tags: ["shade-tree"], uses: /\bshade\b/i },
  fruit: {
    tags: ["fruit-tree"],
    uses: /^(fresh |starchy |edible )?fruit\b(?!.*(saponin|disagree))|edible (pod|fruit)|juice/i,
  },
  ornamental: { tags: ["ornamental"], uses: /ornamental|landscaping/i },
  hedge: { uses: /living fence|hedge/i },
  wildlife: {
    tags: ["wildlife-food", "wildlife-habitat"],
    uses: /wildlife|habitat of/i,
  },
  timber: { tags: ["timber"], uses: /\btimber\b/i },
  windbreak: { uses: /windbreak/i },
  soil: {
    tags: ["nitrogen-fixing", "nitrogen-fixer"],
    uses: /nitrogen[- ]fix|soil/i,
  },
  erosion: { uses: /erosion|watershed|soil conservation/i },
  reforestation: { tags: ["reforestation"], uses: /reforest|restoration/i },
  urban: { uses: /\burban\b|street tree|avenue/i },
  "dry-forest": { tags: ["dry-forest"] },
  riparian: { uses: /riparian|riverbank/i },
  medicinal: { tags: ["medicinal"], uses: /medicin/i },
};

/** The purposes a tree's English page supports. */
export function getPurposes(tree: {
  tags?: string[];
  uses?: string[];
}): Purpose[] {
  return PURPOSES.filter((purpose) => {
    // eslint-disable-next-line security/detect-object-injection -- `purpose` comes from the PURPOSES constant
    const { tags, uses } = RULES[purpose];
    return (
      tags?.some((tag) => tree.tags?.includes(tag)) ||
      (uses && tree.uses?.some((use) => uses.test(use)))
    );
  });
}

/** Purposes per slug, the same in both languages. Takes the whole corpus. */
export function getPurposesBySlug(
  trees: { slug: string; locale: string; tags?: string[]; uses?: string[] }[]
): Map<string, Purpose[]> {
  return new Map(
    trees
      .filter(({ locale }) => locale === "en")
      .map((tree) => [tree.slug, getPurposes(tree)])
  );
}
