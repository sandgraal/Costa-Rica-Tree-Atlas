import { Link } from "@i18n/navigation";
import type { HuntSession, HuntTree } from "@/lib/education/scavenger-hunt";
import type { ScavengerHuntLabels } from "./scavenger-hunt-data";

interface HuntNewsProps {
  session: HuntSession;
  trees: HuntTree[];
  labels: ScavengerHuntLabels;
}

/** Says what happened with the last answer, and who plays now. */
export function HuntNews({ session, trees, labels: t }: HuntNewsProps) {
  const { notice, teams, currentTeamIndex } = session;
  const named = trees.filter(({ slug }) => notice?.trees.includes(slug));
  const names = named.map(({ title }) => title).join(", ");
  const team = notice && teams.at(notice.teamIndex);
  const right = notice?.kind === "correct";

  return (
    <div role="status">
      {notice && team && (
        <div
          className={`rounded-xl border p-4 mb-6 ${
            right
              ? "border-green-500 bg-green-50 dark:bg-green-900/20"
              : "border-amber-500 bg-amber-50 dark:bg-amber-900/20"
          }`}
        >
          <p className="font-semibold">
            {team.name}:{" "}
            {notice.kind === "skipped"
              ? t.skipped
              : right
                ? `${t.correct} +${notice.points} ${t.points}`
                : t.incorrect}
          </p>
          {right && <p className="text-sm mt-1">{names}</p>}
          {(notice.kind === "retry" || notice.kind === "missed") && (
            <p className="text-sm mt-1">
              {notice.missionId === "three-families"
                ? t.sameFamily
                : t.notListed}{" "}
              <strong>{names}</strong>.{" "}
              {notice.kind === "retry" ? t.retry : t.missed}
            </p>
          )}
          {right && (
            <ul className="text-sm mt-2 space-y-1">
              {named.map(({ slug, title }) => (
                <li key={slug}>
                  <TreePageLink slug={slug} title={title} labels={t} />
                </li>
              ))}
            </ul>
          )}
          {notice.kind !== "retry" && (
            <p className="text-sm mt-2">
              {t.nowPlays} <strong>{teams.at(currentTeamIndex)?.name}</strong>.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function TreePageLink({
  slug,
  title,
  labels: t,
}: {
  slug: string;
  title: string;
  labels: ScavengerHuntLabels;
}) {
  return (
    <Link
      href={`/trees/${slug}`}
      target="_blank"
      className="text-primary underline"
    >
      {t.readPage} {title}
      <span className="sr-only"> ({t.newTab})</span> ↗
    </Link>
  );
}
