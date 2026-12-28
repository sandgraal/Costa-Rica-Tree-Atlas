import fs from "fs";
import path from "path";
import matter from "gray-matter";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { NAV_GROUP_ITEMS } from "@/lib/nav-config";

const DIR = path.join(process.cwd(), "content/oral-histories");

const entries = ["en", "es"].flatMap((locale) => {
  const dir = path.join(DIR, locale);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((file) => file.endsWith(".mdx"))
    .map((file) => ({
      file: `${locale}/${file}`,
      data: matter(fs.readFileSync(path.join(dir, file), "utf-8")).data,
    }));
});

describe("oral histories", () => {
  it("credits a real narrator, never a stand-in", () => {
    const standIns = entries.filter(({ data }) =>
      /communit|comunidad|comunitari|unknown|anonym|an[oó]nim|elder$|ancian[oa]$/i.test(
        String(data.narrator ?? "unknown")
      )
    );
    expect(standIns.map(({ file }) => file)).toEqual([]);
  });

  it("is linked and in the sitemap only when something is published", () => {
    const published = entries.length > 0;
    const linked = NAV_GROUP_ITEMS.some((group) =>
      group.links.some((link) => (link.href as string) === "/oral-histories")
    );
    const mapped = sitemap().some(({ url }) => url.endsWith("/oral-histories"));
    expect({ linked, mapped }).toEqual({
      linked: published,
      mapped: published,
    });
  });
});
