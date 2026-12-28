/**
 * Pages must not contradict themselves or their other-language version.
 *
 * On 2026-12-28 fifteen pages stated one conservation status in their data and
 * another in their text, and several Spanish and English pages disagreed about
 * months, elevation or size. The factual audit only compared three fields.
 */
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { describe, expect, it } from "vitest";

const DIR = path.join(process.cwd(), "content/trees");
const slugs = fs
  .readdirSync(path.join(DIR, "en"))
  .filter((f) => f.endsWith(".mdx"))
  .map((f) => f.slice(0, -4));
const read = (locale: "en" | "es", slug: string) =>
  matter(fs.readFileSync(path.join(DIR, locale, `${slug}.mdx`), "utf8"));

const MONTHS: Record<string, string> = {
  enero: "january",
  febrero: "february",
  marzo: "march",
  abril: "april",
  mayo: "may",
  junio: "june",
  julio: "july",
  agosto: "august",
  septiembre: "september",
  setiembre: "september",
  octubre: "october",
  noviembre: "november",
  diciembre: "december",
  "todo-el-ano": "year-round",
  "todo-el-año": "year-round",
};

/** Lists compare as sets; months compare whatever language they are in. */
const norm = (value: unknown) =>
  Array.isArray(value)
    ? value.map((v) => MONTHS[String(v)] ?? String(v)).sort()
    : value;

/** Metric sizes in a sentence, so translated wording doesn't matter. */
const metres = (value: unknown) =>
  String(value ?? "")
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(/[–—]/g, "-")
    .split(/[(;/]/)
    .flatMap(
      (part) => part.match(/[\d.-]+\+? ?(?:meters|metros|cm|m)\b/g) ?? []
    )
    .map((size) =>
      size
        .split(/[-+ a-z]+/)
        .filter(Boolean)
        .map((n) => (Number(n) * (size.endsWith("cm") ? 0.01 : 1)).toFixed(2))
        .join("-")
    )
    .filter(Boolean)
    .sort();

const SAME = [
  "scientificName",
  "family",
  "conservationStatus",
  "citesAppendix",
  "iucnAssessmentId",
  "gbifTaxonKey",
  "floweringSeason",
  "fruitingSeason",
  "distribution",
  "toxicityLevel",
  "skinContactRisk",
  "allergenRisk",
  "childSafe",
  "petSafe",
  "growthRate",
  "waterNeeds",
  "lightRequirements",
  "propagationDifficulty",
];

const STATUS_WORDS = {
  en: {
    CR: /critically endangered/i,
    EN: /(?<!critically )\bendangered\b/i,
    VU: /\bvulnerable\b/i,
    NT: /near threatened/i,
    LC: /least concern/i,
    DD: /data deficient/i,
    NE: /not (?:formally )?(?:evaluated|assessed)/i,
  },
  es: {
    CR: /en peligro crítico/i,
    EN: /en peligro(?! crítico)/i,
    VU: /vulnerable/i,
    NT: /casi amenazad/i,
    LC: /preocupación menor/i,
    DD: /datos insuficientes/i,
    NE: /no evaluad/i,
  },
};

/** Status shown in the summary boxes and tables, not in running text. */
const STATUS_ROW =
  /(?:label:\s*"(?:Conservation|Conservation Status|IUCN Status|IUCN Red List|Conservación|Estado de Conservación|Estado UICN|Lista Roja UICN)",\s*value:\s*|\["(?:IUCN Status|Estado UICN)",\s*)"([^"]*)"/g;

describe("Spanish and English pages give the same facts", () => {
  it.each(slugs)("%s", (slug) => {
    const en = read("en", slug).data;
    const es = read("es", slug).data;
    for (const field of SAME) {
      expect(norm(es[field]), field).toEqual(norm(en[field]));
    }
    for (const field of ["maxHeight", "matureSize", "elevation"])
      expect(metres(es[field]), field).toEqual(metres(en[field]));
  });
});

describe("conservation status in the text matches the page data", () => {
  it.each(slugs)("%s", (slug) => {
    for (const locale of ["en", "es"] as const) {
      const { data, content } = read(locale, slug);
      for (const [, shown] of content.matchAll(STATUS_ROW)) {
        const named = Object.entries(STATUS_WORDS[locale])
          .filter(
            ([code, words]) =>
              words.test(shown) || new RegExp(`\\b${code}\\b`).test(shown)
          )
          .map(([code]) => code);
        if (named.length)
          expect(named, `${locale}: "${shown}"`).toContain(
            data.conservationStatus
          );
      }
    }
  });
});

const STATUS_LINE =
  /^\| \*\*(conservation|conservation status|conservación|estado conservación|estado de conservación)\*\*/i;

describe("threat tags match the conservation status", () => {
  const TAGS: Record<string, string[]> = {
    VU: ["vulnerable"],
    EN: ["endangered"],
    CR: ["endangered", "critically-endangered"],
  };
  const all = Object.values(TAGS).flat();
  it.each(["en", "es"] as const)("%s", (locale) => {
    const wrong = slugs.flatMap((slug) => {
      const { tags = [], conservationStatus } = read(locale, slug).data;
      const shown = tags.filter((t: string) => all.includes(t));
      return shown.every((t: string) => TAGS[conservationStatus]?.includes(t))
        ? []
        : [`${slug}: ${shown} but ${conservationStatus}`];
    });
    expect(wrong).toEqual([]);
  });
});

describe("comparison guides show the same status as the species pages", () => {
  const dir = path.join(process.cwd(), "content/comparisons");
  const files = fs.readdirSync(path.join(dir, "en"));
  it.each(files)("%s", (file) => {
    for (const locale of ["en", "es"] as const) {
      const { data, content } = matter(
        fs.readFileSync(path.join(dir, locale, file), "utf8")
      );
      const species = data.species as string[];
      const rows = content.split("\n").filter((line) => STATUS_LINE.test(line));
      for (const row of rows) {
        const cells = row.split("|").slice(2, 2 + species.length);
        cells.forEach((cell, i) => {
          const named = Object.entries(STATUS_WORDS[locale])
            .filter(([, words]) => words.test(cell))
            .map(([code]) => code);
          if (named.length)
            expect(named, `${locale} ${species[i]}: ${cell.trim()}`).toContain(
              read(locale, species[i]).data.conservationStatus
            );
        });
      }
    }
  });
});

describe("links between pages", () => {
  it("point at pages that exist", () => {
    const dead: string[] = [];
    for (const type of ["trees", "comparisons", "glossary"])
      for (const locale of ["en", "es"]) {
        const dir = path.join(process.cwd(), "content", type, locale);
        for (const file of fs.readdirSync(dir)) {
          const text = fs.readFileSync(path.join(dir, file), "utf8");
          for (const [link, to, slug] of text.matchAll(
            /\/(?:en|es)\/(trees|comparisons|glossary)\/([a-z0-9-]+)/g
          ))
            if (
              !fs.existsSync(
                path.join(process.cwd(), "content", to, locale, `${slug}.mdx`)
              )
            )
              dead.push(`${type}/${locale}/${file}: ${link}`);
        }
      }
    expect(dead).toEqual([]);
  });
});

describe("species identifiers", () => {
  it("does not point a species at a family or genus in GBIF", () => {
    // Family and genus keys are short; pochote pointed at 6685, "Malvaceae".
    const wrong = slugs.filter((slug) => {
      const key = read("en", slug).data.gbifTaxonKey;
      return key && Number(key) < 1_000_000;
    });
    expect(wrong).toEqual([]);
  });

  it("links each page to its own species in GBIF", () => {
    // On 2026-12-28, 169 links went to other species. Links to Kew's list,
    // hosted on GBIF, use another number and must say "Kew" beside the link.
    const wrong: string[] = [];
    for (const slug of slugs) {
      for (const locale of ["en", "es"] as const) {
        const { data, content } = read(locale, slug);
        for (const m of content.matchAll(/gbif\.org\/species\/(\d+)/g)) {
          if (m[1] === String(data.gbifTaxonKey)) continue;
          const near = content.slice(Math.max(0, m.index - 300), m.index + 200);
          if (!near.includes("Kew")) wrong.push(`${locale}/${slug}: ${m[1]}`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });
});
