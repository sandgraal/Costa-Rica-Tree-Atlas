import { describe, expect, it } from "vitest";
import { allTrees } from "contentlayer/generated";
import { matchAtlasTree, type AtlasTree } from "@/lib/identify/match-atlas";
import { targetSize } from "@/lib/identify/prepare-photo";

const trees = allTrees as AtlasTree[];
const slugs = (name: string) =>
  matchAtlasTree(name, trees, "en")?.pages.map((page) => page.slug);
const kind = (name: string) => matchAtlasTree(name, trees, "en")?.kind;

describe("matchAtlasTree", () => {
  it("finds every single-species page by its own name", () => {
    for (const tree of trees.filter((t) => !/ spp\.$/.test(t.scientificName))) {
      const match = matchAtlasTree(tree.scientificName, trees, tree.locale);
      expect(match?.kind, tree.scientificName).toBe("species");
      expect(match?.pages.map((page) => page.slug)).toContain(tree.slug);
    }
  });

  it("finds a combined page by either scientific name", () => {
    expect(slugs("Carapa guianensis")).toEqual(["caobilla"]);
    expect(slugs("Vochysia guatemalensis")).toEqual(["chancho-blanco"]);
    expect(slugs("Vochysia hondurensis")).toEqual(["chancho-blanco"]);
  });

  it("accepts listed synonyms and varieties", () => {
    expect(slugs("Yucca gigantea")).toEqual(["flor-de-itabo"]);
    expect(slugs("Drimys winteri var. granadensis")).toEqual(["chilillo"]);
    expect(slugs("Cecropia peltata var. candida")).toEqual(["guarumbo-hembra"]);
  });

  it("does not stretch a variety's synonym to the whole species", () => {
    expect(kind("Drimys winteri")).toBe("genus");
  });

  it("puts a page about the genus first and never calls it a species match", () => {
    expect(kind("Ficus benjamina")).toBe("genus");
    expect(slugs("Ficus benjamina")?.[0]).toBe("matapalo");
  });

  it("returns nothing for a genus the atlas lacks", () => {
    expect(matchAtlasTree("Betula pendula", trees, "en")).toBeNull();
    expect(matchAtlasTree("", trees, "en")).toBeNull();
  });
});

describe("targetSize", () => {
  it("shrinks large photos and never enlarges small ones", () => {
    expect(targetSize(4000, 3000)).toEqual({ width: 1707, height: 1280 });
    expect(targetSize(640, 480)).toEqual({ width: 640, height: 480 });
    expect(targetSize(9000, 1500)).toEqual({ width: 2560, height: 427 });
  });
});
