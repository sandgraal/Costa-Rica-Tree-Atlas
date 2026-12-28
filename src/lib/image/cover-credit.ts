import attributions from "../../../public/images/trees/attributions.json";

export interface CoverCredit {
  /** Photographer and licence, as the source states them. */
  text: string;
  /** Page the photo came from, when the record names one. */
  sourceUrl?: string;
}

interface CoverRecord {
  attribution?: string;
  source?: string;
}

const records = new Map<string, CoverRecord>(Object.entries(attributions));

/** Creative Commons licences require the photographer's name next to the photo. */
export function getCoverCredit(slug: string): CoverCredit | undefined {
  const record = records.get(slug);
  if (!record?.attribution) return undefined;

  return {
    // The licence code says the same in both languages; the English phrase
    // around it would not.
    text: record.attribution
      .replace(/^no rights reserved$/, "CC0")
      .replace(/^\(c\)/, "©")
      .replace(", some rights reserved", ""),
    sourceUrl: record.source?.startsWith("https://")
      ? record.source
      : undefined,
  };
}
