import { allTrees } from "contentlayer/generated";
import { describe, expect, it } from "vitest";
import evidence from "../reports/safety-evidence.json";
import { getFinding, getSources, toVerdict } from "@/lib/safety/evidence";
import { buildSafetyQuestions } from "@/lib/safety/quiz";

const flags = allTrees.flatMap((tree) => [
  { tree, audience: "child" as const, flag: tree.childSafe },
  { tree, audience: "pet" as const, flag: tree.petSafe },
]);

describe("safety evidence", () => {
  it("never says safe without a source", () => {
    const unsupported = flags
      .filter(({ flag }) => flag === true)
      .filter(({ tree, audience }) => {
        const finding = getFinding(tree.slug, audience);
        return finding?.verdict !== "yes" || getSources(finding).length === 0;
      })
      .map(({ tree, audience }) => `${tree.locale}/${tree.slug} ${audience}`);
    expect(unsupported).toEqual([]);
  });

  it("matches the reviewed verdict on every page, in both languages", () => {
    const mismatched = flags
      .filter(({ tree, audience, flag }) => {
        const finding = getFinding(tree.slug, audience);
        return finding !== undefined && finding.verdict !== toVerdict(flag);
      })
      .map(({ tree, audience }) => `${tree.locale}/${tree.slug} ${audience}`);
    expect(mismatched).toEqual([]);
  });

  it("gives every yes and no a note in both languages and a known source", () => {
    for (const [slug, entry] of Object.entries(evidence.species)) {
      for (const audience of Object.keys(entry) as Array<"child" | "pet">) {
        const finding = getFinding(slug, audience);
        expect(getSources(finding)).toHaveLength(finding?.sources.length ?? -1);
        if (finding?.verdict === "unknown") continue;
        expect(finding?.sources.length, slug).toBeGreaterThan(0);
        expect(finding?.note?.es, slug).toBeTruthy();
        expect(finding?.note?.en, slug).toBeTruthy();
      }
    }
  });
});

describe("safety quiz", () => {
  const trees = allTrees.filter((tree) => tree.locale === "es");
  const byTitle = new Map(trees.map((tree) => [tree.title, tree.childSafe]));

  it("has exactly one safe answer and never uses an unknown tree", () => {
    const questions = buildSafetyQuestions(trees);
    expect(questions.length).toBeGreaterThan(0);
    for (const { options, correctAnswer } of questions) {
      expect(new Set(options).size).toBe(4);
      expect(options.filter((title) => byTitle.get(title) === true)).toEqual([
        correctAnswer,
      ]);
      expect(options.every((title) => byTitle.get(title) !== undefined)).toBe(
        true
      );
    }
  });

  it("asks nothing when there are too few unsafe trees", () => {
    expect(buildSafetyQuestions([{ title: "A", childSafe: true }])).toEqual([]);
  });
});
