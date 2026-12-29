/**
 * Captions for gallery photos.
 *
 * Nothing iNaturalist returns says what a single photo shows. The scripts used
 * to guess: the first photo of an observation was "Whole tree" and the rest
 * "Leaves", which was wrong for most photos. A caption now either comes from
 * someone who looked at the photo, or stays neutral.
 */

const NEUTRAL = { en: "Photo", es: "Foto" };

/** Captions already on a page, by iNaturalist photo id. */
export function readPhotoCaptions(mdx) {
  const captions = new Map();
  for (const [card] of mdx.matchAll(/<ImageCard\b[\s\S]*?\/>/g)) {
    const id = card.match(/\/photos\/(\d+)\//)?.[1];
    const title = card.match(/\btitle="([^"]*)"/)?.[1];
    if (id && title) captions.set(id, title);
  }
  return captions;
}

/** Keeps the caption a photo already has; a new photo gets a numbered one. */
export function photoCaption({ id, index, locale, existing = new Map() }) {
  return existing.get(String(id)) ?? `${NEUTRAL[locale]} ${index + 1}`;
}

/** "en" or "es", from a content path such as content/trees/es/ceiba.mdx. */
export function localeFromPath(filePath) {
  return /[\\/]es[\\/][^\\/]+$/.test(filePath) ? "es" : "en";
}
