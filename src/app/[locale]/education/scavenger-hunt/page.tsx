import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Metadata } from "next";
import { allTrees } from "contentlayer/generated";
import { getMissionsOfTree } from "@/lib/education/scavenger-hunt";
import { getPurposesBySlug } from "@/lib/trees/traits";
import { SkeletonGrid } from "@/components/skeletons/SkeletonGrid";
import ScavengerHuntClient from "./ScavengerHuntClient";
import { getScavengerHuntLessonData } from "./scavenger-hunt-data";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "education" });

  return {
    title: t("scavengerHuntMetaTitle"),
    description: t("scavengerHuntMetaDescription"),
    alternates: {
      languages: {
        en: "/en/education/scavenger-hunt",
        es: "/es/education/scavenger-hunt",
      },
    },
  };
}

export default async function ScavengerHuntPage({ params }: Props) {
  return (
    <Suspense fallback={<ScavengerHuntLoading />}>
      <ScavengerHuntContent params={params} />
    </Suspense>
  );
}

async function ScavengerHuntContent({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const purposes = getPurposesBySlug(allTrees);
  const trees = allTrees
    .filter((t) => t.locale === locale)
    .sort((a, b) => a.title.localeCompare(b.title, locale))
    .map((t) => ({
      title: t.title,
      scientificName: t.scientificName,
      family: t.family,
      slug: t.slug,
      featuredImage: t.featuredImage || undefined,
      floweringSeason: t.floweringSeason || undefined,
      missions: getMissionsOfTree(t, purposes.get(t.slug) ?? []),
    }));

  // Build locale-specific lesson data on the server so it ships as RSC
  // payload (serialized data) rather than executable client JS.
  const lessonData = getScavengerHuntLessonData(locale);

  return <ScavengerHuntClient trees={trees} lessonData={lessonData} />;
}

function ScavengerHuntLoading() {
  return (
    <div className="container py-8">
      <div className="h-12 bg-muted rounded w-64 mb-8 animate-pulse" />
      <SkeletonGrid count={12} columns={4} />
    </div>
  );
}
