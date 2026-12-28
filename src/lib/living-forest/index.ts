/**
 * Copyright (c) 2024-present Costa Rica Tree Atlas contributors
 * SPDX-License-Identifier: MIT
 *
 * The living-forest engine: reads the atlas as one forest, not 178 pages.
 *
 * Pure functions, no React and no content imports, so every rule here can be
 * tested with a handful of made-up trees.
 */

export const MONTH_KEYS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
] as const;

export const REGIONS = [
  "alajuela",
  "cartago",
  "guanacaste",
  "heredia",
  "limon",
  "puntarenas",
  "san-jose",
] as const;
export type Region = (typeof REGIONS)[number];

export const EATERS = ["birds", "monkeys", "bats", "mammals"] as const;
export type Eater = (typeof EATERS)[number];

/** What dated field records say about a claimed fruiting season. */
export type SeasonEvidence =
  "supported" | "contradicted" | "unclear" | "no-records";

export interface ForestTree {
  slug: string;
  title: string;
  scientificName: string;
  regions: string[];
  /** Metres above sea level. */
  minElevation: number;
  maxElevation: number;
  /** Months the atlas says it fruits. Bit 0 = January ... bit 11 = December. */
  claimed: number;
  /** Months people have photographed it in fruit in Costa Rica. */
  seen: number;
  eaters: Eater[];
  evidence: SeasonEvidence;
  /** False when the tree should not be suggested to a stranger for planting. */
  plantable: boolean;
}

export const ALL_MONTHS = 0b1111_1111_1111;

/**
 * Metres of climb that cool the air by one degree. Published gradients for
 * tropical mountains, Costa Rica's included, run from 5.2 to 6.5 °C per
 * 1,000 m; 6 °C sits inside that range.
 */
export const METRES_PER_DEGREE = 1000 / 6;

/** Photographs needed in one month before that month counts as "seen". */
export const MIN_SIGHTINGS = 2;

export function sightingMask(counts: readonly number[] = []): number {
  return counts.reduce(
    (mask, n, i) => (n >= MIN_SIGHTINGS ? mask | (1 << i) : mask),
    0
  );
}

/**
 * Months a tree is taken to hold fruit: what the atlas says plus what people
 * have seen. The atlas is dropped when field records contradict it, and when
 * it says "all year": that claim cannot be tested and would otherwise win
 * every plan, so it counts only where somebody has photographed the fruit.
 */
export function fruitMonths(tree: ForestTree): number {
  return tree.evidence === "contradicted" || tree.claimed === ALL_MONTHS
    ? tree.seen
    : tree.claimed | tree.seen;
}

export function monthMask(season: readonly string[] = []): number {
  if (season.some((m) => m === "all-year" || m === "year-round")) {
    return ALL_MONTHS;
  }
  return MONTH_KEYS.reduce(
    (mask, month, i) => (season.includes(month) ? mask | (1 << i) : mask),
    0
  );
}

/** Reads the leading range of strings such as "0-1200m (up to 2000m ...)". */
export function parseElevation(
  text: string | undefined
): { min: number; max: number } | null {
  const match = /^\s*(\d[\d,]*)\s*[-–]\s*(\d[\d,]*)\s*m/.exec(text ?? "");
  if (!match) return null;
  const [min, max] = [match[1], match[2]].map((n) =>
    Number(n.replaceAll(",", ""))
  );
  return min <= max ? { min, max } : null;
}

/**
 * The elevation whose climate today matches this place after `warming`
 * degrees. Below zero means hotter than sea level is now: no place in the
 * country can show which trees do well there.
 */
export function climateElevation(elevation: number, warming: number): number {
  return Math.round(elevation - warming * METRES_PER_DEGREE);
}

export type Outlook = "fits" | "too-hot" | "unknown";

/** Whether a tree that suits `elevation` today still suits it when warmer. */
export function outlook(
  tree: ForestTree,
  elevation: number,
  warming: number
): Outlook {
  const future = climateElevation(elevation, warming);
  if (future >= tree.minElevation) return "fits";
  // A band starting at sea level has no known hot limit, only a coastline.
  return tree.minElevation === 0 ? "unknown" : "too-hot";
}

/** Trees recorded for this region and elevation, one entry per species. */
export function treesAt(
  trees: readonly ForestTree[],
  region: Region,
  elevation: number
): ForestTree[] {
  const seen = new Set<string>();
  return trees.filter((tree) => {
    if (
      !tree.regions.includes(region) ||
      elevation < tree.minElevation ||
      elevation > tree.maxElevation ||
      seen.has(tree.scientificName)
    ) {
      return false;
    }
    seen.add(tree.scientificName);
    return true;
  });
}

/** For each month, the trees that carry food for wildlife. */
export function foodCalendar(trees: readonly ForestTree[]): ForestTree[][] {
  return MONTH_KEYS.map((_, i) =>
    trees.filter((t) => t.eaters.length > 0 && fruitMonths(t) & (1 << i))
  );
}

export function monthsIn(mask: number): number[] {
  return MONTH_KEYS.map((_, i) => i).filter((i) => mask & (1 << i));
}

/** Breaks ties: months seen in the field first, then kinds of animal fed. */
function worth(tree: ForestTree): number {
  return monthsIn(tree.seen).length * 5 + tree.eaters.length;
}

/** Species wanted in fruit every month, so no month hangs on one tree. */
export const SPECIES_PER_MONTH = 3;

/** Search steps before settling for a good answer not proven smallest. */
const MAX_STEPS = 150_000;

export interface PlantingPlan {
  plant: ForestTree[];
  /** Months that stay under the goal whatever is planted from the atlas. */
  short: number[];
  /** True when no smaller group can do it, checked and not assumed. */
  proven: boolean;
}

/**
 * The fewest trees that, added to those already standing, give every month
 * `perMonth` species with food, or as many as the atlas can offer.
 *
 * Tries every group of one tree, then two, and so on, skipping branches that
 * cannot succeed, so the first group found is a smallest one. Each step
 * branches on the month with the fewest ways to be filled. Should a place ever
 * need too many steps, it returns a greedy answer marked as not proven.
 */
export function smallestPlanting(
  standing: readonly ForestTree[],
  candidates: readonly ForestTree[],
  perMonth = SPECIES_PER_MONTH
): PlantingPlan {
  const have = new Set(standing.map((t) => t.scientificName));
  const usable = candidates
    .filter(
      (t) => t.plantable && t.eaters.length > 0 && !have.has(t.scientificName)
    )
    .map((tree) => ({ tree, months: monthsIn(fruitMonths(tree)) }))
    .filter(({ months }) => months.length > 0)
    .sort(
      (a, b) =>
        worth(b.tree) - worth(a.tree) || a.tree.slug.localeCompare(b.tree.slug)
    );
  const standingPerMonth = foodCalendar(standing).map((list) => list.length);
  const offered = MONTH_KEYS.map(
    (_, m) => usable.filter(({ months }) => months.includes(m)).length
  );
  const need = MONTH_KEYS.map((_, m) =>
    Math.max(0, Math.min(perMonth - standingPerMonth[m], offered[m]))
  );
  const short = MONTH_KEYS.map((_, m) => m).filter(
    (m) => standingPerMonth[m] + offered[m] < perMonth
  );

  type Option = (typeof usable)[number];
  const gain = ({ months }: Option, left: number[]) =>
    months.filter((m) => left[m] > 0).length;
  const take = ({ months }: Option, left: number[]) =>
    left.map((n, m) => (n > 0 && months.includes(m) ? n - 1 : n));
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

  // A quick answer first: it caps the search and is the fallback.
  const greedy: ForestTree[] = [];
  for (let left = need, pool = usable; sum(left) > 0;) {
    const now = left;
    const pick = pool.reduce((a, b) => (gain(b, now) > gain(a, now) ? b : a));
    greedy.push(pick.tree);
    left = take(pick, now);
    pool = pool.filter((option) => option !== pick);
  }

  let steps = 0;
  const search = (
    left: number[],
    pool: Option[],
    room: number
  ): ForestTree[] | null => {
    const missing = sum(left);
    if (missing === 0) return [];
    if (++steps > MAX_STEPS || Math.max(...left) > room) return null;
    const gains = pool
      .map((option) => gain(option, left))
      .sort((a, b) => b - a);
    if (sum(gains.slice(0, room)) < missing) return null;

    let hardest = -1;
    let fewest = Infinity;
    for (const m of left.keys()) {
      if (left[m] === 0) continue;
      const ways = pool.filter(({ months }) => months.includes(m)).length;
      if (ways < left[m]) return null;
      if (ways - left[m] < fewest) [hardest, fewest] = [m, ways - left[m]];
    }
    let rest = pool;
    for (const option of pool) {
      if (!option.months.includes(hardest)) continue;
      // Once tried, a tree is left out of later branches: no repeats.
      rest = rest.filter((other) => other !== option);
      const found = search(take(option, left), rest, room - 1);
      if (found) return [option.tree, ...found];
    }
    return null;
  };

  for (let size = 0; size < greedy.length; size++) {
    const found = search(need, usable, size);
    if (found) return { plant: found, short, proven: true };
    if (steps > MAX_STEPS) return { plant: greedy, short, proven: false };
  }
  return { plant: greedy, short, proven: true };
}

/**
 * The one observation that would teach the atlas most this month: a tree it
 * says is fruiting now, that nobody has recorded doing so. Narrow claims come
 * first: they are the easiest to prove wrong.
 */
export function mostUsefulQuestion(
  trees: readonly ForestTree[],
  month: number
): ForestTree | null {
  const bit = 1 << month;
  const unproven = trees.filter(
    (t) =>
      t.eaters.length > 0 &&
      t.claimed & bit &&
      !(t.seen & bit) &&
      t.claimed !== ALL_MONTHS
  );
  return (
    unproven.sort(
      (a, b) =>
        Number(b.evidence === "contradicted") -
          Number(a.evidence === "contradicted") ||
        monthsIn(a.claimed).length - monthsIn(b.claimed).length ||
        b.eaters.length - a.eaters.length ||
        a.slug.localeCompare(b.slug)
    )[0] ?? null
  );
}
