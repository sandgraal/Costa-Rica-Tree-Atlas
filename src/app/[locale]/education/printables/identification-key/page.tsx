import { getTranslations, setRequestLocale } from "next-intl/server";
import { allTrees } from "contentlayer/generated";
import type { Metadata } from "next";
import { Link } from "@i18n/navigation";
import { PrintButton } from "../PrintButton";
import type { Locale } from "@i18n/routing";
import {
  KEY_GROUPS,
  KEY_STEPS,
  isPoisonous,
  type KeyGroup,
} from "@/lib/education/tree-key";

type Props = {
  params: Promise<{ locale: Locale }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "identificationKey" });

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: {
      languages: {
        en: "/en/education/printables/identification-key",
        es: "/es/education/printables/identification-key",
      },
    },
  };
}

export default async function IdentificationKeyPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "identificationKey" });

  const trees = allTrees.filter((tr) => tr.locale === locale);

  const bySlug = new Map(trees.map((tree) => [tree.slug, tree]));
  const groups = (Object.keys(KEY_GROUPS) as KeyGroup[]).map((id) => ({
    id,
    // eslint-disable-next-line security/detect-object-injection -- own key of KEY_GROUPS
    trees: KEY_GROUPS[id]
      .flatMap((slug) => bySlug.get(slug) ?? [])
      .sort((a, b) => a.title.localeCompare(b.title, locale)),
  }));
  const sorted = new Set<string>(Object.values(KEY_GROUPS).flat());
  const unsorted = trees.filter(({ slug }) => !sorted.has(slug));

  return (
    <>
      {/* Screen header */}
      <div className="print:hidden py-8 px-4 bg-muted">
        <div className="container mx-auto max-w-4xl">
          <Link
            href="/education/printables"
            className="inline-flex items-center text-sm text-muted-foreground hover:text-primary mb-4"
          >
            {t("backLink")}
          </Link>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-foreground">
                {t("title")}
              </h1>
              <p className="text-muted-foreground">{t("intro")}</p>
            </div>
            <PrintButton label={t("printButton")} />
          </div>
        </div>
      </div>

      {/* Printable content */}
      <div className="print-key px-4 py-8 print:py-0 print:px-0">
        <div className="container mx-auto max-w-4xl print:max-w-none">
          {/* Print header */}
          <div className="text-center mb-8 print:mb-4">
            <h1 className="text-3xl font-bold text-primary print:text-black print:text-2xl">
              🔑 {t("title")}
            </h1>
            <p className="text-lg text-muted-foreground print:text-gray-600 print:text-sm">
              {t("subtitle")}
            </p>
          </div>

          {/* Field Tips Box */}
          <div className="bg-primary/5 print:bg-gray-50 print:border print:border-gray-300 rounded-xl print:rounded-lg p-5 print:p-3 mb-8 print:mb-4">
            <h2 className="font-bold text-foreground print:text-black mb-3 print:mb-2 print:text-sm">
              💡 {t("tips")}
            </h2>
            <ul className="text-sm print:text-xs text-muted-foreground print:text-gray-600 space-y-1 print:space-y-0.5">
              <li>• {t("tip1")}</li>
              <li>• {t("tip2")}</li>
              <li>• {t("tip3")}</li>
              <li>• {t("tip4")}</li>
              <li>• {t("tip5")}</li>
            </ul>
          </div>

          <div className="border-2 border-red-600 rounded-xl print:rounded-lg p-5 print:p-3 mb-8 print:mb-4 break-inside-avoid">
            <h2 className="font-bold text-red-700 dark:text-red-400 print:text-black mb-2 print:text-sm">
              ⚠️ {t("safetyTitle")}
            </h2>
            <p className="text-sm print:text-xs text-foreground print:text-black">
              {t("safetyText")}
            </p>
          </div>

          <div className="space-y-6 print:space-y-3 mb-8 print:mb-4">
            {KEY_STEPS.map((options, index) => (
              <div
                key={index}
                id={`key-step-${index + 1}`}
                className="border-2 border-primary/20 print:border-gray-400 rounded-xl print:rounded-lg p-5 print:p-3 break-inside-avoid scroll-mt-24"
              >
                <h2 className="text-lg print:text-base font-bold text-primary print:text-black mb-3 print:mb-2">
                  {t("step")} {index + 1}: {t(`steps.${index + 1}.question`)}
                </h2>
                <div className="space-y-2 print:space-y-1">
                  {Object.entries(options).map(([id, { to }], n) => (
                    <div
                      key={id}
                      className="flex items-start gap-3 print:gap-2 bg-muted/50 print:bg-gray-50 rounded-lg p-3 print:p-2"
                    >
                      <span className="text-lg print:text-base font-bold text-primary print:text-gray-700">
                        {String.fromCharCode(97 + n)})
                      </span>
                      <div className="flex-1">
                        <p className="text-foreground print:text-black print:text-sm">
                          {t(`steps.${index + 1}.${id}`)}
                        </p>
                        <a
                          href={
                            typeof to === "number"
                              ? `#key-step-${to}`
                              : `#key-group-${to}`
                          }
                          className="inline-block py-1 text-sm print:text-xs text-primary print:text-gray-700 font-semibold underline print:no-underline"
                        >
                          →{" "}
                          {typeof to === "number"
                            ? `${t("goTo")} ${t("step")} ${to}`
                            : t(`groups.${to}`)}
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="">
            <h2 className="text-2xl print:text-lg font-bold text-foreground print:text-black mb-2 border-b-2 border-primary print:border-gray-800 pb-2">
              📋 {t("examples")}
            </h2>
            <p className="text-sm print:text-xs text-muted-foreground print:text-gray-600 mb-6 print:mb-3">
              ⚠️ = {t("poisonous")} {t("basis")}
            </p>
            <div className="grid md:grid-cols-2 gap-4 print:gap-2 print:grid-cols-3">
              {groups.map((group) => (
                <div
                  key={group.id}
                  id={`key-group-${group.id}`}
                  className="bg-card border border-border print:border-gray-300 rounded-lg p-4 print:p-2 scroll-mt-24 print:break-inside-avoid"
                >
                  <h3 className="font-bold text-primary print:text-black text-sm print:text-xs mb-2 print:mb-1">
                    {t(`groups.${group.id}`)}
                  </h3>
                  {group.id === "whiteSap" && (
                    <p className="text-sm print:text-[8pt] font-semibold text-red-700 dark:text-red-400 print:text-black mb-2">
                      ⚠️ {t("whiteSapWarning")}
                    </p>
                  )}
                  <ul className="text-sm print:text-[8pt] text-muted-foreground print:text-gray-700 space-y-0.5">
                    {group.trees.map((tree) => (
                      <KeyTree
                        key={tree.slug}
                        tree={tree}
                        poison={t("poisonous")}
                      />
                    ))}
                  </ul>
                </div>
              ))}
              {unsorted.length > 0 && (
                <div className="bg-card border border-border print:border-gray-300 rounded-lg p-4 print:p-2">
                  <h3 className="font-bold text-sm print:text-xs mb-2">
                    {t("unsorted")}
                  </h3>
                  <ul className="text-sm print:text-[8pt] space-y-0.5">
                    {unsorted.map((tree) => (
                      <KeyTree
                        key={tree.slug}
                        tree={tree}
                        poison={t("poisonous")}
                      />
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="mt-8 pt-4 border-t border-border print:border-gray-300 print:mt-4 print:pt-2">
            <div className="flex justify-between text-sm text-muted-foreground print:text-gray-500 print:text-xs">
              <span>
                {trees.length} {t("species")}
              </span>
              <span>costaricatreeatlas.org</span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function KeyTree({
  tree,
  poison,
}: {
  tree: {
    slug: string;
    title: string;
    scientificName: string;
    toxicityLevel?: string;
  };
  poison: string;
}) {
  return (
    <li>
      {isPoisonous(tree) ? (
        <span role="img" aria-label={poison}>
          ⚠️
        </span>
      ) : (
        "•"
      )}{" "}
      <Link href={`/trees/${tree.slug}`} className="hover:underline">
        {tree.title} <span className="italic">({tree.scientificName})</span>
      </Link>
    </li>
  );
}
