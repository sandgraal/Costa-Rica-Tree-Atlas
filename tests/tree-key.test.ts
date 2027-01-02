/**
 * The printable identification key. Until 2027-01-02 it listed only fruit
 * families under "milky latex when cut", while five trees with white sap are
 * poisonous, and it filed the trumpet trees under simple leaves.
 */
import { allTrees } from "contentlayer/generated";
import { describe, expect, it } from "vitest";
import { KEY_GROUPS, KEY_STEPS, isPoisonous } from "@/lib/education/tree-key";
import en from "../messages/en.json";
import es from "../messages/es.json";

const trees = allTrees.filter(({ locale }) => locale === "en");
const placed = Object.values(KEY_GROUPS).flat();
const groupOf = (slug: string) =>
  Object.entries(KEY_GROUPS).find(([, slugs]) =>
    (slugs as string[]).includes(slug)
  )?.[0];
const page = (slug: string) =>
  (trees.find((tree) => tree.slug === slug)?.body.raw ?? "").replace(
    /\s+/g,
    " "
  );

describe("identification key", () => {
  it("has each tree once, and only trees of the atlas", () => {
    expect(new Set(placed).size).toBe(placed.length);
    const slugs = new Set(trees.map(({ slug }) => slug));
    expect(placed.filter((slug) => !slugs.has(slug))).toEqual([]);
    expect(placed.length).toBeGreaterThanOrEqual(174);
  });

  it("keeps the poisonous trees with white sap in the white sap group", () => {
    for (const slug of [
      "javillo",
      "manchineel",
      "yos",
      "yellow-oleander",
      "contra",
    ]) {
      expect(groupOf(slug), slug).toBe("whiteSap");
      const tree = trees.find((other) => other.slug === slug);
      expect(tree && isPoisonous(tree), slug).toBe(true);
    }
  });

  it("agrees with the leaf type a page gives", () => {
    const divided = ["fan", "three", "twice", "bean", "feather", "mangroves"];
    for (const { slug } of trees) {
      const type = page(slug).match(
        /Leaves\*{0,2} - \*\*Type\*\*: (Simple|[\w ]*[Cc]ompound|Trifoliate|[Bb]ipinnate)/
      )?.[1];
      if (!type) continue;
      const group = groupOf(slug) ?? "";
      expect(divided.includes(group), `${slug}: ${type}, ${group}`).toBe(
        type !== "Simple"
      );
    }
  });

  it("leads every step and group somewhere, in both languages", () => {
    const targets = KEY_STEPS.flatMap((options) =>
      Object.values(options).map(({ to }) => to)
    );
    expect(targets.filter((to) => typeof to === "string").sort()).toEqual(
      Object.keys(KEY_GROUPS).sort()
    );
    for (const { identificationKey: t } of [en, es]) {
      expect(Object.keys(t.groups).sort()).toEqual(
        Object.keys(KEY_GROUPS).sort()
      );
      KEY_STEPS.forEach((options, i) => {
        const texts = Object.values(t.steps).at(i) ?? {};
        expect(Object.keys(texts).sort()).toEqual(
          ["question", ...Object.keys(options)].sort()
        );
      });
    }
  });
});
