import { setRequestLocale, getTranslations } from "next-intl/server";
import { Link } from "@i18n/navigation";
import { PageShell } from "@/components/PageShell";
import { PageHeader } from "@/components/PageHeader";
import { allTrees } from "contentlayer/generated";
import { getPurposesBySlug, type Purpose } from "@/lib/trees/traits";
import type { Metadata } from "next";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "useCases" });

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: {
      languages: {
        en: "/en/use-cases",
        es: "/es/use-cases",
      },
    },
  };
}

const USE_CASES: { id: Purpose | "child-safe"; icon: string }[] = [
  { id: "coffee-shade", icon: "☕" },
  { id: "child-safe", icon: "🎡" },
  { id: "erosion", icon: "🌊" },
  { id: "windbreak", icon: "💨" },
  { id: "urban", icon: "🏙️" },
  { id: "wildlife", icon: "🦜" },
  { id: "reforestation", icon: "🌳" },
  { id: "timber", icon: "🪵" },
  { id: "fruit", icon: "🍎" },
  { id: "dry-forest", icon: "☀️" },
  { id: "riparian", icon: "💧" },
  { id: "medicinal", icon: "🩺" },
];

export default async function UseCasesPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: "useCases" });

  const tTrees = await getTranslations({ locale, namespace: "trees" });
  const purposes = [...getPurposesBySlug(allTrees).values()];
  const childSafe = allTrees.filter(
    (tree) => tree.locale === locale && tree.childSafe === true
  ).length;

  return (
    <PageShell maxWidth="7xl">
      <PageHeader
        title={t("heading")}
        description={t("subtitle")}
        className="mb-12"
      />

      {/* Use Case Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {USE_CASES.map(({ id, icon }) => (
          <UseCaseCard
            key={id}
            href={
              id === "child-safe"
                ? "/trees?childSafe=true"
                : `/trees?purpose=${id}`
            }
            icon={icon}
            title={tTrees(`purposes.${id}.title`)}
            description={tTrees(`purposes.${id}.description`)}
            viewTreesLabel={t("viewTrees", {
              count:
                id === "child-safe"
                  ? childSafe
                  : purposes.filter((list) => list.includes(id)).length,
            })}
          />
        ))}
      </div>

      {/* Additional Tools */}
      <section className="mt-16 pt-12 border-t border-border">
        <h2 className="text-2xl font-bold text-primary-dark dark:text-primary-light mb-6">
          {t("moreTools")}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Link
            href="/wizard"
            className="group bg-card border border-border rounded-xl p-6 hover:border-primary/50 hover:shadow-lg transition-all"
          >
            <div className="text-3xl mb-3">🧙</div>
            <h3 className="text-lg font-semibold mb-2 group-hover:text-primary transition-colors">
              {t("wizardTitle")}
            </h3>
            <p className="text-sm text-muted-foreground">{t("wizardDesc")}</p>
          </Link>

          <Link
            href="/trees"
            className="group bg-card border border-border rounded-xl p-6 hover:border-primary/50 hover:shadow-lg transition-all"
          >
            <div className="text-3xl mb-3">🔍</div>
            <h3 className="text-lg font-semibold mb-2 group-hover:text-primary transition-colors">
              {t("browseTitle")}
            </h3>
            <p className="text-sm text-muted-foreground">{t("browseDesc")}</p>
          </Link>

          <Link
            href="/seasonal"
            className="group bg-card border border-border rounded-xl p-6 hover:border-primary/50 hover:shadow-lg transition-all"
          >
            <div className="text-3xl mb-3">📅</div>
            <h3 className="text-lg font-semibold mb-2 group-hover:text-primary transition-colors">
              {t("calendarTitle")}
            </h3>
            <p className="text-sm text-muted-foreground">{t("calendarDesc")}</p>
          </Link>
        </div>
      </section>
    </PageShell>
  );
}

function UseCaseCard({
  href,
  icon,
  title,
  description,
  viewTreesLabel,
}: {
  href: string;
  icon: string;
  title: string;
  description: string;
  viewTreesLabel: string;
}) {
  return (
    <Link
      href={href}
      className="group bg-card border border-border rounded-xl p-6 hover:border-primary/50 hover:shadow-lg transition-all"
    >
      <div className="text-4xl mb-4">{icon}</div>
      <h3 className="text-xl font-semibold mb-2 text-primary-dark dark:text-primary-light group-hover:text-primary transition-colors">
        {title}
      </h3>
      <p className="text-sm text-muted-foreground mb-4">{description}</p>
      <div className="flex items-center gap-2 text-primary text-sm font-medium group-hover:gap-3 transition-all">
        <span>{viewTreesLabel}</span>
        <ArrowRightIcon className="h-4 w-4" />
      </div>
    </Link>
  );
}

function ArrowRightIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  );
}
