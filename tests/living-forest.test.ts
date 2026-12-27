import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import fruitEaters from "@/lib/living-forest/fruit-eaters.json";
import { buildForest } from "@/lib/living-forest/data";
import {
  ALL_MONTHS,
  climateElevation,
  fruitMonths,
  mostUsefulQuestion,
  monthMask,
  monthsIn,
  outlook,
  parseElevation,
  sightingMask,
  smallestPlanting,
  treesAt,
  type ForestTree,
} from "@/lib/living-forest";
import {
  binomialAtMost,
  judge,
  judgeTogether,
} from "../scripts/audit-phenology.mjs";

const bits = (...months: number[]) =>
  months.reduce((mask, m) => mask | (1 << m), 0);

function tree(slug: string, over: Partial<ForestTree> = {}): ForestTree {
  return {
    slug,
    title: slug,
    scientificName: slug,
    regions: ["cartago"],
    minElevation: 0,
    maxElevation: 1000,
    claimed: 0,
    seen: 0,
    eaters: ["birds"],
    evidence: "unclear",
    plantable: true,
    ...over,
  };
}

describe("reading the atlas", () => {
  it("reads months, including both spellings of all year", () => {
    expect(monthMask(["january", "december"])).toBe(bits(0, 11));
    expect(monthMask(["all-year"])).toBe(ALL_MONTHS);
    expect(monthMask(["year-round"])).toBe(ALL_MONTHS);
    expect(monthMask(undefined)).toBe(0);
  });

  it("reads elevation bands with trailing notes and refuses nonsense", () => {
    expect(parseElevation("0-800m")).toEqual({ min: 0, max: 800 });
    expect(parseElevation("0-1200m (up to 2000m in cloud forests)")).toEqual({
      min: 0,
      max: 1200,
    });
    expect(parseElevation("1200-2800 m")).toEqual({ min: 1200, max: 2800 });
    expect(parseElevation("lowlands")).toBeNull();
    expect(parseElevation(undefined)).toBeNull();
  });

  it("needs more than one photo before a month counts as seen", () => {
    expect(sightingMask([1, 2, 0, 5])).toBe(bits(1, 3));
  });

  it("drops the claimed season only when records contradict it", () => {
    const both = { claimed: bits(5), seen: bits(1) };
    expect(fruitMonths(tree("a", both))).toBe(bits(1, 5));
    // "All year" cannot be tested, so only what was seen counts.
    expect(fruitMonths(tree("a", { claimed: ALL_MONTHS, seen: bits(1) }))).toBe(
      bits(1)
    );
    expect(fruitMonths(tree("a", { ...both, evidence: "contradicted" }))).toBe(
      bits(1)
    );
  });

  it("lists a species once even when it has two pages", () => {
    const twice = [
      tree("a", { scientificName: "Same species" }),
      tree("b", { scientificName: "Same species" }),
      tree("c", { maxElevation: 100 }),
      tree("d", { regions: ["limon"] }),
    ];
    expect(treesAt(twice, "cartago", 500).map((t) => t.slug)).toEqual(["a"]);
  });
});

describe("smallestPlanting", () => {
  it("beats the greedy answer", () => {
    // Greedy takes the six-month tree first and then needs three trees.
    const plan = smallestPlanting(
      [],
      [
        tree("greedy", { claimed: bits(0, 1, 2, 6, 7, 8) }),
        tree("first-half", { claimed: bits(0, 1, 2, 3, 4) }),
        tree("second-half", { claimed: bits(6, 7, 8, 9, 10) }),
      ],
      1
    );
    expect(plan.plant.map((t) => t.slug).sort()).toEqual([
      "first-half",
      "second-half",
    ]);
    expect(plan.proven).toBe(true);
    expect(plan.short).toEqual([5, 11]);
  });

  it("matches brute force on random forests, one to three deep", () => {
    let seed = 7;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const perMonth = (trees: ForestTree[], goal: number) =>
      Array.from({ length: 12 }, (_, m) =>
        Math.min(goal, trees.filter((t) => t.claimed & (1 << m)).length)
      );
    for (let round = 0; round < 60; round++) {
      const goal = (round % 3) + 1;
      const forest = Array.from({ length: 9 }, (_, i) =>
        tree(`t${i}`, {
          claimed: Array.from({ length: 11 }).reduce<number>(
            (mask, _month, m) => (random() < 0.35 ? mask | (1 << m) : mask),
            0
          ),
        })
      );
      const wanted = perMonth(forest, goal).join();
      let fewest = Infinity;
      for (let pick = 0; pick < 1 << forest.length; pick++) {
        const chosen = forest.filter((_, i) => pick & (1 << i));
        if (perMonth(chosen, goal).join() === wanted) {
          fewest = Math.min(fewest, chosen.length);
        }
      }
      const { plant, proven } = smallestPlanting([], forest, goal);
      expect(perMonth(plant, goal).join()).toBe(wanted);
      expect(plant).toHaveLength(fewest);
      expect(proven).toBe(true);
    }
  });

  it("counts standing trees and never suggests one twice", () => {
    const mine = tree("mine", { claimed: bits(0, 1) });
    const plan = smallestPlanting(
      [mine],
      [mine, tree("other", { claimed: bits(0) })],
      2
    );
    expect(plan.plant.map((t) => t.slug)).toEqual(["other"]);
    expect(plan.short).not.toContain(0);
    expect(plan.short).toContain(1);
  });

  it("prefers seasons people have seen", () => {
    const plan = smallestPlanting(
      [],
      [
        tree("claimed", { claimed: bits(0) }),
        tree("seen", { claimed: bits(0), seen: bits(0) }),
      ],
      1
    );
    expect(plan.plant.map((t) => t.slug)).toEqual(["seen"]);
  });

  it("never suggests a tree that is unsafe, or that feeds nothing", () => {
    const plan = smallestPlanting(
      [],
      [
        tree("toxic", { claimed: bits(0, 1), plantable: false }),
        tree("no-eaters", { claimed: bits(0, 1), eaters: [] }),
      ]
    );
    expect(plan.plant).toEqual([]);
    expect(plan.short).toHaveLength(12);
  });
});

describe("a warmer climate", () => {
  it("moves a place downhill", () => {
    expect(climateElevation(1000, 0)).toBe(1000);
    expect(climateElevation(1000, 3)).toBe(500);
  });

  it("separates too hot from unknown", () => {
    const highland = tree("oak", { minElevation: 900, maxElevation: 2500 });
    expect(outlook(highland, 1000, 0)).toBe("fits");
    expect(outlook(highland, 1000, 1)).toBe("too-hot");
    // Hotter than today's sea level: the atlas cannot know.
    expect(outlook(tree("ceiba"), 100, 1)).toBe("unknown");
  });
});

describe("mostUsefulQuestion", () => {
  it("asks about a narrow claim that nobody has confirmed", () => {
    const forest = [
      tree("confirmed", { claimed: bits(3), seen: bits(3) }),
      tree("wide", { claimed: bits(1, 2, 3, 4) }),
      tree("narrow", { claimed: bits(3) }),
    ];
    expect(mostUsefulQuestion(forest, 3)?.slug).toBe("narrow");
    expect(mostUsefulQuestion(forest, 8)).toBeNull();
  });
});

describe("buildForest", () => {
  it("gives both languages the same forest under their own names", () => {
    const facts = (locale: "en" | "es") =>
      buildForest(locale)
        .map(({ title: _title, ...rest }) => rest)
        .sort((a, b) => a.slug.localeCompare(b.slug));
    expect(facts("es")).toEqual(facts("en"));
    expect(facts("es").length).toBeGreaterThan(100);
    expect(buildForest("es").map((t) => t.title)).not.toEqual(
      buildForest("en").map((t) => t.title)
    );
  });
});

describe("fruit-eaters.json", () => {
  it("quotes every claim word for word from the species page", () => {
    const wrong: string[] = [];
    for (const [slug, claims] of Object.entries(fruitEaters)) {
      const page = readFileSync(
        path.join(process.cwd(), "content/trees/en", `${slug}.mdx`),
        "utf8"
      ).replace(/\s+/g, " ");
      for (const [eater, quote] of Object.entries(claims)) {
        if (!page.includes(quote)) wrong.push(`${slug}.${eater}: ${quote}`);
      }
    }
    expect(wrong).toEqual([]);
  });
});

describe("audit-phenology", () => {
  const flat = Array(12).fill(100);

  it("computes binomial tails", () => {
    expect(binomialAtMost(1, 2, 0.5)).toBeCloseTo(0.75);
    expect(binomialAtMost(-1, 5, 0.5)).toBe(0);
    expect(binomialAtMost(5, 5, 0.5)).toBe(1);
  });

  it("supports, contradicts and abstains", () => {
    const march = [0, 0, 12, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    expect(judge(["march"], march, flat).verdict).toBe("supported");
    const notMarch = ["june", "july", "august", "september", "october"];
    expect(judge(notMarch, march, flat).verdict).toBe("contradicted");
    expect(judge(["march"], [0, 0, 3], flat).verdict).toBe("too-few-records");
    expect(judge(["all-year"], march, flat).verdict).toBe("untestable");
  });

  it("does not mistake a busy month for a fruiting month", () => {
    // Every record is in March, but so is nearly all the walking.
    const effort = flat.map((_, i) => (i === 2 ? 5000 : 1));
    const march = [0, 0, 12, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    expect(judge(["march"], march, effort).verdict).toBe("unclear");
  });

  it("pools species into one answer", () => {
    const march = [0, 0, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const pooled = judgeTogether([
      { season: ["march"], counts: march, effort: flat },
      { season: ["all-year"], counts: march, effort: flat },
    ]);
    expect(pooled.records).toBe(10);
    expect(pooled.insideShare).toBe(1);
  });

  it("lists months from a mask in order", () => {
    expect(monthsIn(bits(11, 0))).toEqual([0, 11]);
  });
});
