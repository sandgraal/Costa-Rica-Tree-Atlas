/**
 * The interactive tools must answer from the atlas's data. Until 2026-12-31
 * the wizard gave the same ten trees to everybody, the use-case cards all
 * opened the full list, and the map game picked its answers from words such as
 * "Central America".
 */
import { allTrees } from "contentlayer/generated";
import { describe, expect, it } from "vitest";
import {
  MISSION_VALIDATORS,
  isWinnable,
} from "@/app/[locale]/education/scavenger-hunt/scavenger-hunt-validators";
import { COSTA_RICA_EVENTS, getEventTranslation } from "@/lib/costaRicaEvents";
import { buildMapGame } from "@/lib/education/map-game";
import { isProvince } from "@/lib/geo";
import { filterTrees } from "@/lib/search";
import { SPACE_LIMITS, recommendTrees } from "@/lib/trees/recommend";
import {
  PURPOSES,
  getPurposes,
  getPurposesBySlug,
  topHeightMeters,
} from "@/lib/trees/traits";
import type { Distribution, Province, Tree } from "@/types/tree";

const english = allTrees.filter(({ locale }) => locale === "en");
const slugs = new Set(english.map(({ slug }) => slug));
const purposesBySlug = getPurposesBySlug(allTrees);

const wizardTrees = english.map((tree) => ({
  ...tree,
  tags: tree.tags ?? [],
  purposes: purposesBySlug.get(tree.slug) ?? [],
  height: topHeightMeters(tree.maxHeight),
}));
const recommend = (answers: Parameters<typeof recommendTrees>[1]) =>
  recommendTrees(wizardTrees, answers);

describe("tree traits", () => {
  it("reads the tallest height, without the feet", () => {
    expect(topHeightMeters("15-30 meters (50-100 feet)")).toBe(30);
    expect(topHeightMeters("Up to 50 meters (165 feet)")).toBe(50);
    expect(topHeightMeters("Hasta 40 metros")).toBe(40);
    expect(topHeightMeters("2.5 metros")).toBe(2.5);
    expect(topHeightMeters("length not verified")).toBeUndefined();
    expect(topHeightMeters(undefined)).toBeUndefined();
  });

  it("finds some trees, and never all, for every purpose", () => {
    for (const purpose of PURPOSES) {
      const count = [...purposesBySlug.values()].filter((list) =>
        list.includes(purpose)
      ).length;
      expect(count, purpose).toBeGreaterThan(0);
      expect(count, purpose).toBeLessThan(english.length / 1.5);
    }
  });

  it("does not take look-alike words for a purpose", () => {
    expect(getPurposes({ uses: ["Door and window frames"] })).toEqual([]);
    expect(getPurposes({ uses: ["Wind turbine blade cores"] })).toEqual([]);
    expect(getPurposes({ uses: ["Natural soap (fruit saponins)"] })).toEqual(
      []
    );
    expect(getPurposes({ uses: ["Fence posts"] })).toEqual([]);
  });
});

describe("tree wizard", () => {
  it.each(["small", "medium", "large"] as const)(
    "never suggests a tree too tall for a %s space",
    (space) => {
      for (const purpose of PURPOSES) {
        for (const { tree } of recommend({ space, purpose: [purpose] })) {
          expect(tree.height, tree.slug).toBeLessThanOrEqual(
            // eslint-disable-next-line security/detect-object-injection
            SPACE_LIMITS[space]
          );
          expect(tree.purposes, tree.slug).toContain(purpose);
        }
      }
    }
  );

  it("gives different trees for different purposes", () => {
    const pick = (purpose: string) =>
      recommend({ space: "very-large", purpose: [purpose] })
        .map(({ tree }) => tree.slug)
        .join();
    expect(
      new Set(["fruit", "timber", "windbreak", "hedge"].map(pick)).size
    ).toBe(4);
  });

  it("never suggests a very toxic or invasive tree, or an unproven safe one", () => {
    const dangerous = ["manchineel", "yellow-oleander", "llama-del-bosque"];
    for (const purpose of PURPOSES) {
      const all = recommendTrees(
        wizardTrees.filter(({ slug }) => dangerous.includes(slug)),
        { purpose: [purpose] }
      );
      expect(all).toEqual([]);
      for (const { tree } of recommend({
        purpose: [purpose],
        safety: ["children"],
      })) {
        expect(tree.childSafe, tree.slug).toBe(true);
      }
    }
  });

  it("does not count an unknown growth rate as a match", () => {
    for (const { tree, growthMatches } of recommend({ purpose: ["shade"] })) {
      expect(growthMatches, tree.slug).toBe(false);
    }
  });
});

describe("use-case links", () => {
  it("filter the tree list by purpose", () => {
    const trees = english.map((tree) => ({
      ...tree,
      purposes: purposesBySlug.get(tree.slug),
    })) as unknown as Tree[];
    const found = filterTrees(trees, { purpose: "windbreak" });
    expect(found.length).toBeGreaterThan(0);
    expect(found.length).toBeLessThan(20);
  });
});

describe("map game", () => {
  const trees = english.map(
    ({ title, scientificName, slug, distribution }) => ({
      title,
      scientificName,
      slug,
      provinces: (distribution ?? []).filter((d): d is Province =>
        isProvince(d as Distribution)
      ),
    })
  );

  it("asks ten questions with exactly one right option each", () => {
    for (let game = 0; game < 50; game++) {
      const questions = buildMapGame(trees);
      expect(questions).toHaveLength(10);
      for (const { tree, answer, options } of questions) {
        expect(new Set(options).size).toBe(4);
        expect(
          options.filter((option) => tree.provinces.includes(option)),
          tree.slug
        ).toEqual([answer]);
      }
    }
  });
});

describe("scavenger hunt", () => {
  it("offers only missions a tree can answer", () => {
    expect(isWinnable("compound-leaves", english)).toBe(false);
    expect(isWinnable("no-such-mission", english)).toBe(false);
    for (const mission of ["tall-tree", "buttress-roots", "nitrogen-fixer"]) {
      expect(isWinnable(mission, english), mission).toBe(true);
    }
  });

  it("accepts a tree described as 'up to' a height", () => {
    const tree = { ...english[0], maxHeight: "Up to 50 meters (165 feet)" };
    expect(MISSION_VALIDATORS["tall-tree"]([tree])).toHaveLength(1);
  });
});

describe("seasonal calendar events", () => {
  it("link only to trees that exist, and have both languages", () => {
    for (const { id, relatedTrees = [] } of COSTA_RICA_EVENTS) {
      for (const slug of relatedTrees) {
        expect(slugs.has(slug), `${id}: ${slug}`).toBe(true);
      }
      expect(getEventTranslation(id, "es"), id).toBeTruthy();
      expect(getEventTranslation(id, "en"), id).toBeTruthy();
    }
  });
});
