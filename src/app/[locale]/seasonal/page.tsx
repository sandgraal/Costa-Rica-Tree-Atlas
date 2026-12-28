import { Metadata } from "next";

import { getTranslations, setRequestLocale } from "next-intl/server";
import { SafeJsonLd } from "@/components/SafeJsonLd";
import { allTrees } from "contentlayer/generated";
import {
  getEventsForMonth,
  getEventTranslation,
  COSTA_RICA_EVENTS,
} from "@/lib/costaRicaEvents";
import {
  getCurrentMonthInCostaRica,
  getMonthLabel,
  seasonIncludesMonth,
} from "@/lib/i18n";
import type { Locale, Month } from "@/types/tree";
import dynamic from "next/dynamic";

// Lazy load SeasonalCalendar — 953-line client component with interactive calendar grid
const SeasonalCalendar = dynamic(
  () =>
    import("@/components/SeasonalCalendar").then((m) => ({
      default: m.SeasonalCalendar,
    })),
  {
    loading: () => (
      <div className="space-y-6 animate-pulse">
        <div className="flex gap-2 justify-center">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="h-10 w-10 bg-muted rounded-lg" />
          ))}
        </div>
        <div className="h-96 bg-muted rounded-xl" />
      </div>
    ),
  }
);

interface SeasonalPageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ month?: string; event?: string }>;
}

export async function generateMetadata({
  params,
  searchParams,
}: SeasonalPageProps): Promise<Metadata> {
  const { locale } = await params;
  const { month, event } = await searchParams;
  const t = await getTranslations({ locale, namespace: "seasonal" });

  // If there's a specific event, customize the metadata
  if (event) {
    const eventData = COSTA_RICA_EVENTS.find((e) => e.id === event);
    const eventInfo = eventData ? getEventTranslation(event, locale) : null;
    if (eventInfo) {
      return {
        title: `${eventInfo.name} - ${t("pageTitle")}`,
        description: eventInfo.description,
        alternates: {
          canonical: `/${locale}/seasonal?event=${event}`,
          languages: {
            en: `/en/seasonal?event=${event}`,
            es: `/es/seasonal?event=${event}`,
          },
        },
        openGraph: {
          title: `${eventInfo.name} - ${t("pageTitle")}`,
          description: eventInfo.description,
        },
      };
    }
  }

  // If there's a specific month, customize the metadata
  if (month) {
    const resolvedMonthName =
      getMonthLabel(month as Month, locale as Locale, "full") ?? month;

    return {
      title: `${resolvedMonthName} - ${t("title")}`,
      description: t("monthDescription", { monthName: resolvedMonthName }),
      alternates: {
        canonical: `/${locale}/seasonal?month=${month}`,
        languages: {
          en: `/en/seasonal?month=${month}`,
          es: `/es/seasonal?month=${month}`,
        },
      },
    };
  }

  return {
    title: t("title"),
    description: t("description"),
    alternates: {
      canonical: `/${locale}/seasonal`,
      languages: {
        en: "/en/seasonal",
        es: "/es/seasonal",
      },
    },
  };
}

export default async function SeasonalPage({
  params,
  searchParams,
}: SeasonalPageProps) {
  const { locale } = await params;
  const { month: initialMonth } = await searchParams;
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: "seasonal" });

  // Get trees for this locale with seasonal data
  const trees = allTrees
    .filter((tree) => tree.locale === locale)
    .map((tree) => ({
      title: tree.title,
      slug: tree.slug,
      scientificName: tree.scientificName,
      featuredImage: tree.featuredImage,
      floweringSeason: tree.floweringSeason,
      fruitingSeason: tree.fruitingSeason,
    }))
    .sort((a, b) => a.title.localeCompare(b.title));

  // Generate Event structured data for seasonal calendar
  const currentMonth = getCurrentMonthInCostaRica();
  const treesFloweringNow = trees.filter((tree) =>
    seasonIncludesMonth(tree.floweringSeason, currentMonth)
  );
  const treesFruitingNow = trees.filter((tree) =>
    seasonIncludesMonth(tree.fruitingSeason, currentMonth)
  );

  // Get events for the current month
  const currentMonthEvents = getEventsForMonth(currentMonth);
  const eventItems = currentMonthEvents.slice(0, 5).map((event) => {
    const eventInfo = getEventTranslation(event.id, locale);
    return {
      "@type": "Event",
      name: eventInfo?.name || event.id,
      description: eventInfo?.description || "",
      eventStatus: "https://schema.org/EventScheduled",
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    };
  });

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: t("structuredName"),
    description: t("structuredDescription"),
    mainEntity: {
      "@type": "ItemList",
      name: t("treesActiveThisMonth"),
      numberOfItems:
        treesFloweringNow.length + treesFruitingNow.length + eventItems.length,
      itemListElement: [
        ...treesFloweringNow.slice(0, 10).map((tree, index) => ({
          "@type": "ListItem",
          position: index + 1,
          item: {
            "@type": "Thing",
            name: tree.title,
            description: t("treeFlowering", { treeName: tree.title }),
            url: `https://costaricatreeatlas.org/${locale}/trees/${tree.slug}`,
          },
        })),
        ...eventItems.map((event, index) => ({
          "@type": "ListItem",
          position: treesFloweringNow.slice(0, 10).length + index + 1,
          item: event,
        })),
      ],
    },
  };

  return (
    <>
      <SafeJsonLd data={structuredData} />
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">
            {t("pageTitle")}
          </h1>
          <p className="text-muted-foreground">{t("pageDescription")}</p>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("monthsUnverified")}
          </p>
        </div>

        <SeasonalCalendar
          trees={trees}
          locale={locale}
          initialMonth={initialMonth}
        />

        {/* Progressive enhancement: fallback list when JS is disabled */}
        <noscript>
          <div className="mt-8 space-y-6">
            {treesFloweringNow.length > 0 && (
              <div>
                <h2 className="text-xl font-semibold mb-3">
                  {t("floweringNow")}
                </h2>
                <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {treesFloweringNow.map((tree) => (
                    <li key={tree.slug}>
                      <a
                        href={`/${locale}/trees/${tree.slug}`}
                        className="block p-3 border rounded-lg hover:bg-muted"
                      >
                        <strong>{tree.title}</strong>
                        <span
                          aria-hidden="true"
                          className="text-sm text-muted-foreground ml-2"
                        >
                          🌸
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {treesFruitingNow.length > 0 && (
              <div>
                <h2 className="text-xl font-semibold mb-3">
                  {t("fruitingNow")}
                </h2>
                <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {treesFruitingNow.map((tree) => (
                    <li key={tree.slug}>
                      <a
                        href={`/${locale}/trees/${tree.slug}`}
                        className="block p-3 border rounded-lg hover:bg-muted"
                      >
                        <strong>{tree.title}</strong>
                        <span
                          aria-hidden="true"
                          className="text-sm text-muted-foreground ml-2"
                        >
                          🍎
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </noscript>

        {/* Costa Rica Climate Info */}
        <section className="mt-12 bg-muted rounded-xl p-6">
          <h2 className="text-xl font-semibold mb-4">{t("climateTitle")}</h2>
          <div className="prose prose-sm dark:prose-invert max-w-none">
            <p>{t("climateDescription")}</p>
            <div className="grid md:grid-cols-2 gap-4 mt-4 not-prose">
              <div className="bg-background rounded-lg p-4">
                <h3 className="font-medium text-primary mb-2">
                  {t("drySeason")}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {t("drySeasonMonths")}
                </p>
                <p className="text-xs mt-2">{t("drySeasonNote")}</p>
              </div>
              <div className="bg-background rounded-lg p-4">
                <h3 className="font-medium text-primary mb-2">
                  {t("wetSeason")}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {t("wetSeasonMonths")}
                </p>
                <p className="text-xs mt-2">{t("wetSeasonNote")}</p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}

export function generateStaticParams() {
  return [{ locale: "en" }, { locale: "es" }];
}
