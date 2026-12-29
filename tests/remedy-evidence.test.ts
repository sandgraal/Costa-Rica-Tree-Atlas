import { allTrees } from "contentlayer/generated";
import { describe, expect, it } from "vitest";
import evidence from "../reports/remedy-evidence.json";
import {
  REMEDY_KINDS,
  getRemedyFindings,
  getRemedySources,
} from "@/lib/remedies/evidence";

const ILLNESS = {
  en: /diabet|malaria|cancer|tumou?r|hypertens|asthma|kidney|liver|fever|dysenter|diarrh|infection|ulcer|insomnia|sleep|parasit|worm/i,
  es: /diabet|malaria|c[áa]ncer|tumor|hipertens|asma|riñon|riñón|h[íi]gado|fiebre|disenter|diarrea|infecci|[úu]lcera|insomnio|dormir|par[áa]sit|lombri/i,
};

/** A section that opens by saying it is not verified recommends nothing. */
const OPENS_NOT_VERIFIED = /^#[^\n]*\n+(Not verified|Sin verificar)\b/;

/**
 * Sections headed "Medicinal ..." or "Remedies" that name an illness, unless
 * the first words tell the reader the claims are not verified.
 */
function namesARemedy(body: string, locale: "en" | "es"): boolean {
  return body.split(/\n(?=#{2,4} )/).some(
    (section) =>
      /medicin|remed/i.test(section.split("\n")[0] ?? "") &&
      !OPENS_NOT_VERIFIED.test(section.trimStart()) &&
      // eslint-disable-next-line security/detect-object-injection
      ILLNESS[locale].test(section)
  );
}

describe("remedy evidence", () => {
  it("covers every page whose medicinal section names an illness", () => {
    const missing = allTrees
      .filter((tree) => namesARemedy(tree.body.raw, tree.locale as "en" | "es"))
      .filter((tree) => getRemedyFindings(tree.slug) === undefined)
      .map((tree) => `${tree.locale}/${tree.slug}`);
    expect(missing).toEqual([]);
  });

  it("only names species that exist in both languages", () => {
    for (const slug of Object.keys(evidence.species)) {
      const locales = allTrees
        .filter((tree) => tree.slug === slug)
        .map((tree) => tree.locale)
        .sort();
      expect(locales, slug).toEqual(["en", "es"]);
    }
  });

  it("gives every finding a known kind, both languages and real sources", () => {
    for (const [slug, { findings }] of Object.entries(evidence.species)) {
      expect(getRemedyFindings(slug), slug).toHaveLength(findings.length);
      for (const finding of getRemedyFindings(slug) ?? []) {
        expect(REMEDY_KINDS).toContain(finding.kind);
        expect(finding.note.es, slug).toBeTruthy();
        expect(finding.note.en, slug).toBeTruthy();
        expect(finding.sources.length, slug).toBeGreaterThan(0);
        expect(getRemedySources(finding)).toHaveLength(finding.sources.length);
      }
    }
  });

  it("shows harm first, and nothing for a species not reviewed", () => {
    expect(getRemedyFindings("papaya")?.map(({ kind }) => kind)).toEqual([
      "harm",
      "people",
    ]);
    expect(getRemedyFindings("ceiba")).toBeUndefined();
  });

  it("never calls the fruit of an Annona free of risk", () => {
    const claims =
      /pulp is safe|flesh is safe|flesh safe|no toxicity risk|no identified health risks|pulpa[^.]{0,20} es segura|pulpa[^.]{0,20} segura|no presenta riesgos?/i;
    const found = allTrees
      .filter((tree) => tree.scientificName.startsWith("Annona "))
      .filter((tree) =>
        claims.test(
          [tree.toxicityDetails, tree.safetyNotes, tree.body.raw].join("\n")
        )
      )
      .map((tree) => `${tree.locale}/${tree.slug}`);
    expect(found).toEqual([]);
  });
});
