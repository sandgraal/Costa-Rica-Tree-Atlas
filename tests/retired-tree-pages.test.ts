import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import attributions from "../public/images/trees/attributions.json";
import {
  REMOVED_TREE_SLUGS,
  RETIRED_TREE_SLUGS,
  followRetiredSlugs,
  retiredTreeRedirects,
} from "@/lib/trees/retired-slugs";

const page = (locale: string, slug: string) =>
  path.join(process.cwd(), "content/trees", locale, `${slug}.mdx`);

describe("retired tree pages", () => {
  it.each(Object.entries(RETIRED_TREE_SLUGS))(
    "%s is gone and %s stands in for it",
    (from, to) => {
      for (const locale of ["en", "es"]) {
        expect(existsSync(page(locale, from))).toBe(false);
        expect(existsSync(page(locale, to))).toBe(true);
      }
      expect(Object.keys(attributions)).not.toContain(from);
    }
  );

  it.each(REMOVED_TREE_SLUGS)("%s is gone and links go to the list", (slug) => {
    for (const locale of ["en", "es"])
      expect(existsSync(page(locale, slug))).toBe(false);
    expect(Object.keys(attributions)).not.toContain(slug);
    expect(retiredTreeRedirects()).toContainEqual({
      source: `/:locale(en|es)/trees/${slug}`,
      destination: "/:locale/trees",
      permanent: false,
    });
    expect(followRetiredSlugs(["ceiba", slug])).toEqual(["ceiba"]);
  });

  it("redirects old page and API addresses", () => {
    const redirects = retiredTreeRedirects();
    expect(redirects).toContainEqual({
      source: "/:locale(en|es)/trees/mastate",
      destination: "/:locale/trees/lechoso",
      permanent: true,
    });
    expect(redirects).toContainEqual({
      source: "/api/v1/trees/tamarindo-dulce",
      destination: "/api/v1/trees/tamarindo",
      permanent: true,
    });
    const config = readFileSync("next.config.ts", "utf8");
    expect(config).toContain("...retiredTreeRedirects()");
  });

  // Quick search reads the title and description, not the body or synonyms.
  it.each([
    ["Cedro Macho", "caobilla"],
    ["Mastate", "lechoso"],
    ["Mayo", "chancho-blanco"],
    ["Rambut", "mamon-chino"],
  ])("still finds %s in search", (name, slug) => {
    for (const locale of ["en", "es"]) {
      const text = readFileSync(page(locale, slug), "utf8");
      const searched = text.match(/^(title|description): .*/gm)?.join() ?? "";
      expect(searched, locale).toContain(name);
    }
  });

  it("keeps saved trees without repeats", () => {
    expect(followRetiredSlugs(["mastate", "ceiba", "lechoso"])).toEqual([
      "lechoso",
      "ceiba",
    ]);
  });

  it.each(["en", "es"])("has one page per species in %s", (locale) => {
    const seen = new Map<string, string[]>();
    for (const file of readdirSync(path.dirname(page(locale, "x")))) {
      const text = readFileSync(page(locale, file.slice(0, -4)), "utf8");
      const name =
        /^scientificName: "([^\s"]+ [^\s"]+)/m.exec(text)?.[1] ?? file;
      seen.set(name, [...(seen.get(name) ?? []), file]);
    }
    const doubled = [...seen].filter(([, files]) => files.length > 1);
    expect(doubled).toEqual([]);
  });
});
