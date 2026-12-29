import { getLocale, getTranslations } from "next-intl/server";
import { getLocalizedText, normalizeLocale } from "@/lib/i18n";
import {
  REMEDIES_REVIEWED_AT,
  getRemedyFindings,
  getRemedySources,
  type RemedyKind,
} from "@/lib/remedies/evidence";

const BADGE_STYLES = new Map<RemedyKind, string>([
  ["harm", "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200"],
  [
    "people",
    "bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200",
  ],
  ["lab", "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200"],
]);

/** What studies say about the remedies on this page, harm first. */
export async function RemedyEvidence({ slug }: { slug: string }) {
  const findings = getRemedyFindings(slug);
  if (!findings) return null;

  const t = await getTranslations("remedies");
  const locale = normalizeLocale(await getLocale());
  const testedInPeople = findings.some(({ kind }) => kind === "people");

  return (
    <div className="rounded-xl border border-border p-6">
      <h2 className="text-2xl font-bold mb-2">{t("title")}</h2>
      <p className="text-sm text-muted-foreground mb-4">{t("intro")}</p>
      <ul className="space-y-4">
        {findings.map((finding) => (
          <li key={finding.note.en}>
            <span
              className={`inline-block rounded-full px-3 py-0.5 text-sm font-semibold ${BADGE_STYLES.get(finding.kind) ?? ""}`}
            >
              {t(`kinds.${finding.kind}`)}
            </span>
            <p className="mt-1">{getLocalizedText(finding.note, locale)}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("sources")}:{" "}
              {getRemedySources(finding).map((source, index) => (
                <span key={source.url}>
                  {index > 0 && "; "}
                  <a
                    href={source.url}
                    title={source.study}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline break-words"
                  >
                    {source.title}
                  </a>
                </span>
              ))}
            </p>
          </li>
        ))}
        {!testedInPeople && <li>{t("noTrials")}</li>}
      </ul>
      <p className="mt-4 text-sm text-muted-foreground">
        {t("advice")} {t("reviewed", { date: REMEDIES_REVIEWED_AT })}
      </p>
    </div>
  );
}
