import type { MetadataRoute } from "next";
import { routing, type Locale } from "@i18n/routing";

const MANIFEST_CONTENT: Record<
  Locale,
  {
    name: string;
    shortName: string;
    description: string;
  }
> = {
  en: {
    name: "Costa Rica Tree Atlas",
    shortName: "CR Trees",
    description: "Discover the trees of Costa Rica",
  },
  es: {
    name: "Atlas de Árboles de Costa Rica",
    shortName: "Árboles CR",
    description: "Descubre los árboles de Costa Rica",
  },
};

type ManifestProps = {
  params: Promise<{ locale: string }>;
};

export const dynamic = "force-static";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

function resolveLocale(localeParam: string): Locale {
  return routing.locales.includes(localeParam as Locale)
    ? (localeParam as Locale)
    : routing.defaultLocale;
}

function getManifestContent(locale: Locale) {
  switch (locale) {
    case "es":
      return MANIFEST_CONTENT.es;
    case "en":
    default:
      return MANIFEST_CONTENT.en;
  }
}

// PWA spec § 6.6 allows `purpose` to be a space-separated list of values
// (e.g. "any maskable"), but Next.js's MetadataRoute.Manifest types it as a
// union of single tokens. We use the compound value at runtime because it's
// the recommended PWA pattern for maximum icon flexibility. This alias
// silences the resulting TS2820 errors without changing runtime behaviour.
// See: https://www.w3.org/TR/appmanifest/#purpose-member
type ManifestIconPurpose =
  MetadataRoute.Manifest["icons"] extends Array<infer Icon>
    ? Icon extends { purpose?: infer P }
      ? P
      : never
    : never;

// This is a route handler and not a `manifest.ts` file because Next.js only
// serves that special file from the root of `app`. Under `[locale]` it was
// ignored and both manifest addresses answered 404.
export async function GET(_request: Request, { params }: ManifestProps) {
  const { locale: localeParam } = await params;
  const locale = resolveLocale(localeParam);
  const manifestContent = getManifestContent(locale);

  const iconPurpose = "any maskable" as ManifestIconPurpose;

  const manifest: MetadataRoute.Manifest = {
    id: `/${locale}`,
    name: manifestContent.name,
    short_name: manifestContent.shortName,
    description: manifestContent.description,
    lang: locale,
    start_url: `/${locale}`,
    scope: `/${locale}`,
    display: "standalone",
    background_color: "#faf6f0",
    theme_color: "#2d5a27",
    orientation: "portrait-primary",
    dir: "ltr",
    categories: ["education", "nature", "reference"],
    icons: [
      {
        src: "/icons/icon-72x72.png",
        sizes: "72x72",
        type: "image/png",
        purpose: iconPurpose,
      },
      {
        src: "/icons/icon-96x96.png",
        sizes: "96x96",
        type: "image/png",
        purpose: iconPurpose,
      },
      {
        src: "/icons/icon-128x128.png",
        sizes: "128x128",
        type: "image/png",
        purpose: iconPurpose,
      },
      {
        src: "/icons/icon-144x144.png",
        sizes: "144x144",
        type: "image/png",
        purpose: iconPurpose,
      },
      {
        src: "/icons/icon-152x152.png",
        sizes: "152x152",
        type: "image/png",
        purpose: iconPurpose,
      },
      {
        src: "/icons/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: iconPurpose,
      },
      {
        src: "/icons/icon-384x384.png",
        sizes: "384x384",
        type: "image/png",
        purpose: iconPurpose,
      },
      {
        src: "/icons/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: iconPurpose,
      },
    ],
    related_applications: [],
    prefer_related_applications: false,
  };

  return Response.json(manifest, {
    headers: { "Content-Type": "application/manifest+json" },
  });
}
