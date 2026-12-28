/**
 * Match a scientific name returned by Pl@ntNet against the atlas.
 *
 * A page for a *different* species must never look like the answer. Someone
 * may decide what to eat or touch from it, and relatives can differ in that.
 * So every match says what kind it is, and the UI words the two differently.
 */

export interface AtlasTree {
  locale: string;
  scientificName: string;
  slug: string;
  title: string;
  synonyms?: unknown;
}

export interface AtlasPage {
  slug: string;
  title: string;
  scientificName: string;
}

export interface AtlasMatch {
  /**
   * `species`: the pages are about this species.
   * `genus`: the atlas has no page for it; these are other members of the
   * genus, or a page about the genus as a whole.
   */
  kind: "species" | "genus";
  pages: AtlasPage[];
}

const MAX_GENUS_PAGES = 3;

function normalizeName(name: string): string {
  return name.toLowerCase().replace(/×/g, " ").replace(/\s+/g, " ").trim();
}

function synonymNames(synonyms: unknown): string[] {
  if (!Array.isArray(synonyms)) return [];
  return synonyms.flatMap((entry: { name?: unknown; kind?: unknown }) =>
    // A homonym is the same name used for another plant, so it is no evidence.
    typeof entry?.name === "string" && entry.kind !== "homonym"
      ? [normalizeName(entry.name)]
      : []
  );
}

function isGenusPage(tree: AtlasTree): boolean {
  return /\sspp?\.?$/i.test(tree.scientificName.trim());
}

function toPage({ slug, title, scientificName }: AtlasTree): AtlasPage {
  return { slug, title, scientificName };
}

export function matchAtlasTree(
  scientificName: string,
  trees: readonly AtlasTree[],
  locale: string
): AtlasMatch | null {
  const name = normalizeName(scientificName);
  const [genus, epithet] = name.split(" ");
  if (!genus) return null;

  const localeTrees = trees.filter((tree) => tree.locale === locale);

  if (epithet) {
    // "Genus species var. x" belongs to the page for "Genus species".
    const binomial = `${genus} ${epithet}`;
    // Some species have two pages (caobilla and cedro macho), so keep them all.
    const species = localeTrees.filter(
      (tree) =>
        !isGenusPage(tree) &&
        (normalizeName(tree.scientificName) === binomial ||
          synonymNames(tree.synonyms).includes(name))
    );
    if (species.length > 0) {
      return { kind: "species", pages: species.map(toPage) };
    }
  }

  const relatives = localeTrees
    .filter((tree) =>
      normalizeName(tree.scientificName).startsWith(`${genus} `)
    )
    .sort((a, b) => Number(isGenusPage(b)) - Number(isGenusPage(a)))
    .slice(0, MAX_GENUS_PAGES);

  return relatives.length > 0
    ? { kind: "genus", pages: relatives.map(toPage) }
    : null;
}
