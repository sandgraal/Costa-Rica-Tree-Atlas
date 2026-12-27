import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/PageHeader";
import { PageShell } from "@/components/PageShell";
import { getCurrentMonthInCostaRica } from "@/lib/i18n";
import { MONTH_KEYS } from "@/lib/living-forest";
import { buildForest, PHENOLOGY_SUMMARY } from "@/lib/living-forest/data";
import type { Locale } from "@/types/tree";
import LivingForestClient from "./LivingForestClient";

type Props = {
  params: Promise<{ locale: string }>;
};

// The "question of the month" follows the calendar.
export const revalidate = 86400;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "livingForest" });

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: {
      canonical: `/${locale}/living-forest`,
      languages: {
        en: "/en/living-forest",
        es: "/es/living-forest",
      },
    },
  };
}

export default async function LivingForestPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "livingForest" });
  const { fruiting } = PHENOLOGY_SUMMARY;
  const percent = (share = 0) => Math.round(share * 100);

  return (
    <PageShell maxWidth="6xl">
      <PageHeader title={t("title")} description={t("subtitle")} />
      <LivingForestClient
        trees={buildForest(locale as Locale)}
        currentMonth={MONTH_KEYS.findIndex(
          (month) => month === getCurrentMonthInCostaRica()
        )}
      />
      <section className="mt-12 rounded-xl border border-border bg-card p-6">
        <h2 className="mb-3 text-xl font-semibold">{t("limitsTitle")}</h2>
        <ul className="list-disc space-y-2 pl-5 text-muted-foreground">
          <li>
            {t("limitSeasons", {
              records: fruiting.records,
              inside: percent(fruiting.insideShare),
              expected: percent(fruiting.expectedShare),
              date: PHENOLOGY_SUMMARY.fetchedAt,
            })}
          </li>
          <li>{t("limitPhotos")}</li>
          <li>{t("limitEnough")}</li>
          <li>{t("limitClimate")}</li>
          <li>{t("limitCoverage")}</li>
        </ul>
      </section>
    </PageShell>
  );
}
