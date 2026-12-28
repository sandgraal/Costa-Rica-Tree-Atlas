import { allTrees } from "contentlayer/generated";
import { describe, expect, it } from "vitest";
import rawEvidence from "../reports/fact-evidence.json";
import {
  TRACKED_FACTS,
  getFactFinding,
  type FactEvidence,
  type TrackedFact,
} from "@/lib/facts/status";

const evidence = rawEvidence as FactEvidence;

describe("fact status", () => {
  it("matches every evidence entry to its page, in both languages", () => {
    const stale = Object.entries(evidence.species).flatMap(([slug, facts]) =>
      Object.keys(facts).flatMap((fact) =>
        ["en", "es"]
          .filter((locale) => {
            const tree = allTrees.find(
              (item) => item.locale === locale && item.slug === slug
            );
            const value = new Map(Object.entries(tree ?? {})).get(fact);
            const known = TRACKED_FACTS.includes(fact as TrackedFact);
            return (
              !known ||
              getFactFinding(slug, fact as TrackedFact, value).status ===
                "unverified"
            );
          })
          .map((locale) => `${locale}/${slug} ${fact}`)
      )
    );
    expect(stale).toEqual([]);
  });

  it("is unverified without an entry, or when the page has changed", () => {
    const months = ["january", "february", "march"];
    const get = (slug: string, value: string[]) =>
      getFactFinding(slug, "fruitingSeason", value).status;
    expect(get("guacimo", months)).toBe("sourced");
    expect(get("guacimo", ["marzo", "enero", "febrero"])).toBe("sourced");
    expect(get("guacimo", ["april"])).toBe("unverified");
    expect(get("mango", months)).toBe("unverified");
  });

  it("needs a name and a date for something seen, and a real source", () => {
    const base = {
      status: "seen" as const,
      value: ["may"],
      date: "2026-05-02",
    };
    const data: FactEvidence = {
      sources: {},
      species: {
        named: { fruitingSeason: { ...base, by: "Ana Mora" } },
        nameless: { fruitingSeason: { ...base, by: " " } },
        broken: {
          fruitingSeason: { status: "sourced", value: ["may"], sources: ["x"] },
        },
      },
    };
    const get = (slug: string) =>
      getFactFinding(slug, "fruitingSeason", ["may"], data);
    expect(get("named")).toMatchObject({ status: "seen", by: "Ana Mora" });
    expect(get("nameless").status).toBe("unverified");
    expect(get("broken").status).toBe("unverified");
  });
});
