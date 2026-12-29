import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  localeFromPath,
  photoCaption,
  readPhotoCaptions,
} from "../scripts/lib/photo-captions.mjs";

describe("captions the photo scripts write", () => {
  const page = `<ImageCard
    src="https://example.org/photos/12/medium.jpg"
    title="Vaina abierta en la mano"
  />`;

  it("keep the caption a photo already has", () => {
    const existing = readPhotoCaptions(page);
    expect(photoCaption({ id: 12, index: 0, locale: "es", existing })).toBe(
      "Vaina abierta en la mano"
    );
  });

  it("never guess what a new photo shows", () => {
    expect(photoCaption({ id: 99, index: 0, locale: "es" })).toBe("Foto 1");
    expect(photoCaption({ id: 99, index: 1, locale: "en" })).toBe("Photo 2");
  });

  it("follow the language of the page", () => {
    expect(localeFromPath("content/trees/es/ceiba.mdx")).toBe("es");
    expect(localeFromPath("content/trees/en/ceiba.mdx")).toBe("en");
  });
});

const TREES = join(process.cwd(), "content", "trees");

const readCards = (locale: string) =>
  readdirSync(join(TREES, locale))
    .filter((file) => file.endsWith(".mdx"))
    .flatMap((file) =>
      [
        ...readFileSync(join(TREES, locale, file), "utf8").matchAll(
          /<ImageCard\b(.*?)\/>/gs
        ),
      ].map((match) => {
        const attrs = new Map(
          [...match[1].matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1], m[2]])
        );
        const attr = (key: string) => attrs.get(key) ?? "";
        return {
          name: `${locale}/${file}: ${attr("src")}`,
          src: attr("src"),
          title: attr("title"),
          alt: attr("alt"),
          credit: attr("credit"),
          license: attr("license"),
          sourceUrl: attr("sourceUrl"),
        };
      })
    );

const en = readCards("en");
const es = readCards("es");
const cards = [...en, ...es];
const names = (list: typeof cards) => list.map((card) => card.name);

/**
 * Until 2026-12-28 nearly every photo was labelled "Whole tree" or "Leaves" by
 * its position in the gallery, in English on the Spanish pages too.
 */
describe("gallery captions on species pages", () => {
  it("have a title, and alt text that says the same", () => {
    expect(cards.length).toBeGreaterThan(0);
    expect(
      names(cards.filter((c) => !c.title || !c.alt.endsWith(c.title)))
    ).toEqual([]);
  });

  it("show the same photos in both languages, in the same order", () => {
    expect(es.map((c) => c.src)).toEqual(en.map((c) => c.src));
  });

  it("are not left in English on the Spanish pages", () => {
    expect(names(es.filter((c, i) => c.title === en[i].title))).toEqual([]);
  });
});

describe("iNaturalist photo credits", () => {
  const photos = cards.filter((c) => /inaturalist.*\/photos\/\d+/.test(c.src));

  it("link the observation the photo comes from", () => {
    expect(
      names(
        photos.filter(
          (c) =>
            !/^https:\/\/www\.inaturalist\.org\/observations\/\d+$/.test(
              c.sourceUrl
            )
        )
      )
    ).toEqual([]);
  });

  it("state the same open licence in the credit and the badge", () => {
    expect(
      names(
        photos.filter((c) =>
          c.license === "CC0"
            ? !c.credit.includes("no rights reserved")
            : !/^CC BY(-NC)?(-SA|-ND)?$/.test(c.license) ||
              !c.credit.includes(`(${c.license})`)
        )
      )
    ).toEqual([]);
  });
});
