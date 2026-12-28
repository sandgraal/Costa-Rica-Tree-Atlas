import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A page that names a local image the repo does not have shows the reader a
 * gap. Six species pages did that until 2026-12-28: their galleries described
 * photos that were never added.
 */
const ROOT = process.cwd();
const LOCAL_IMAGE = /["'(](\/images\/[^"')\s]+\.(?:jpe?g|png|webp|avif|svg))/gi;

const pages = ["en", "es"].flatMap((locale) => {
  const dir = join(ROOT, "content", "trees", locale);
  return readdirSync(dir)
    .filter((file) => file.endsWith(".mdx"))
    .map((file) => ({ name: `${locale}/${file}`, path: join(dir, file) }));
});

describe("local images named in species pages", () => {
  it("all exist in public/", () => {
    expect(pages.length).toBeGreaterThan(0);

    const missing = pages.flatMap(({ name, path }) =>
      [...readFileSync(path, "utf8").matchAll(LOCAL_IMAGE)]
        .map((match) => match[1])
        .filter((src) => !existsSync(join(ROOT, "public", src)))
        .map((src) => `${name}: ${src}`)
    );

    expect(missing).toEqual([]);
  });
});
