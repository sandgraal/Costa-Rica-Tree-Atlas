import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getCoverCredit } from "@/lib/image/cover-credit";

const TREES = join(process.cwd(), "content", "trees");
const slugs = readdirSync(join(TREES, "en"))
  .filter((file) => file.endsWith(".mdx"))
  .map((file) => file.replace(/\.mdx$/, ""));

const read = (locale: string, slug: string) =>
  readFileSync(join(TREES, locale, `${slug}.mdx`), "utf8");

describe("cover photos", () => {
  it("name their photographer on every species page that has one", () => {
    const uncredited = slugs.filter(
      (slug) =>
        /^featuredImage:/m.test(read("en", slug)) && !getCoverCredit(slug)
    );
    expect(uncredited).toEqual([]);
  });

  it("state the credit without English wording, for the Spanish pages", () => {
    const wordy = slugs.filter((slug) =>
      /rights reserved/.test(getCoverCredit(slug)?.text ?? "")
    );
    expect(wordy).toEqual([]);
  });

  it("never credit a photo whose owner reserves all rights", () => {
    const reserved = slugs.filter((slug) =>
      /all rights reserved/i.test(getCoverCredit(slug)?.text ?? "")
    );
    expect(reserved).toEqual([]);
  });
});

/**
 * 131 pages linked "iNaturalist observations" to an unrelated species, such as
 * a wasp or a sea star, because a second, wrong taxon id sat next to the right
 * one. A page may name only one taxon id, the same in both languages.
 */
describe("iNaturalist species links", () => {
  // The two scientific names on this page are often treated as one species.
  const TWO_NAMES = new Set(["mayo"]);

  const taxonIds = (locale: string, slug: string) =>
    [
      ...new Set(
        [
          ...read(locale, slug).matchAll(
            /inaturalist\.org\/taxa\/(\d+)|\btaxonId=["{]*(\d+)/g
          ),
        ].map((match) => match[1] ?? match[2])
      ),
    ].sort();

  it("use one taxon id per page, the same in both languages", () => {
    const mixed = slugs
      .filter((slug) => !TWO_NAMES.has(slug))
      .filter((slug) => {
        const en = taxonIds("en", slug);
        const es = taxonIds("es", slug);
        return en.length > 1 || en.join() !== es.join();
      });
    expect(mixed).toEqual([]);
  });

  it("covers both locales", () => {
    expect(
      slugs.every((slug) => existsSync(join(TREES, "es", `${slug}.mdx`)))
    ).toBe(true);
  });
});
