import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Metadata } from "next";
import { allTrees } from "contentlayer/generated";
import { getPurposesBySlug, topHeightMeters } from "@/lib/trees/traits";
import WizardClient from "./WizardClient";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "wizard" });

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: {
      languages: {
        en: "/en/wizard",
        es: "/es/wizard",
      },
    },
  };
}

export default async function WizardPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  const purposes = getPurposesBySlug(allTrees);
  const trees = allTrees
    .filter((t) => t.locale === locale)
    .map((t) => ({
      title: t.title,
      scientificName: t.scientificName,
      slug: t.slug,
      tags: t.tags || [],
      purposes: purposes.get(t.slug) ?? [],
      height: topHeightMeters(t.maxHeight),
      lightRequirements: t.lightRequirements || undefined,
      growthRate: t.growthRate || undefined,
      childSafe: t.childSafe,
      petSafe: t.petSafe,
      toxicityLevel: t.toxicityLevel || undefined,
      structuralRisks: t.structuralRisks,
      featuredImage: t.featuredImage || undefined,
      description: t.description,
    }));

  return <WizardClient trees={trees} />;
}
