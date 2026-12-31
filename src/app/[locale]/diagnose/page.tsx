import { setRequestLocale, getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import { allTrees } from "contentlayer/generated";
import { getHealthGuide } from "@/lib/tree-health/guide";
import type { Locale } from "@/types/tree";
import DiagnoseClient from "./DiagnoseClient";

type Props = {
  params: Promise<{ locale: Locale }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "diagnose" });

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: {
      languages: {
        en: "/en/diagnose",
        es: "/es/diagnose",
      },
    },
  };
}

export default async function DiagnosePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  const treeNames = new Map(
    allTrees
      .filter((tree) => tree.locale === locale)
      .map((tree) => [tree.slug, tree.title])
  );

  return <DiagnoseClient guide={getHealthGuide(locale, treeNames)} />;
}
