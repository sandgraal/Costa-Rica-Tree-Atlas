import { getLocale, getTranslations } from "next-intl/server";
import {
  TRACKED_FACTS,
  getFactFinding,
  type FactValue,
  type TrackedFact,
} from "@/lib/facts/status";

interface HowWeKnowProps {
  slug: string;
  facts: Partial<Record<TrackedFact, FactValue>>;
}

/** Says which of the page's key facts have proof, and which do not. */
export async function HowWeKnow({ slug, facts }: HowWeKnowProps) {
  const t = await getTranslations("howWeKnow");
  const locale = await getLocale();
  const values = new Map(Object.entries(facts));

  const rows = TRACKED_FACTS.filter((fact) => {
    const value = values.get(fact);
    return value !== undefined && value.length > 0;
  }).map((fact) => ({
    fact,
    finding: getFactFinding(slug, fact, values.get(fact)),
  }));

  const proven = rows.filter(({ finding }) => finding.status !== "unverified");
  const unverified = rows.filter(
    ({ finding }) => finding.status === "unverified"
  );
  const list = new Intl.ListFormat(locale, { type: "conjunction" });

  return (
    <div className="mt-4 rounded-lg border border-border p-4 text-sm">
      <h3 className="font-semibold mb-2">{t("title")}</h3>
      <ul className="space-y-1 text-muted-foreground">
        {proven.map(({ fact, finding }) => (
          <li key={fact}>
            <strong className="text-foreground">{t(`facts.${fact}`)}:</strong>{" "}
            {finding.status === "sourced" &&
              finding.sources.map((source, index) => (
                <span key={source.url}>
                  {index > 0 && "; "}
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline break-words"
                  >
                    {source.title}
                  </a>
                </span>
              ))}
            {finding.status === "seen" &&
              (finding.place
                ? t("seenAt", {
                    name: finding.by,
                    date: finding.date,
                    place: finding.place,
                  })
                : t("seen", { name: finding.by, date: finding.date }))}
          </li>
        ))}
        {unverified.length > 0 && (
          <li>
            <strong className="text-foreground">{t("unverified")}:</strong>{" "}
            {list.format(
              unverified.map(({ fact }) => t(`facts.${fact}`).toLowerCase())
            )}
            . {t("unverifiedNote")}
          </li>
        )}
      </ul>
    </div>
  );
}
