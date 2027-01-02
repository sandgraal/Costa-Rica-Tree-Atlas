"use client";

import { Link } from "@i18n/navigation";
import { getWinners, type HuntSession } from "@/lib/education/scavenger-hunt";
import type { ScavengerHuntLabels } from "./scavenger-hunt-data";
import { teamColor } from "./team-style";

interface ResultsViewProps {
  session: HuntSession;
  labels: ScavengerHuntLabels;
  onPlayAgain: () => void;
}

export function ResultsView({
  session: { teams },
  labels: t,
  onPlayAgain,
}: ResultsViewProps) {
  const winners = getWinners(teams);
  const tie = winners.length > 1;

  return (
    <div className="py-8 px-4 min-h-screen bg-gradient-to-b from-amber-50/50 to-background dark:from-amber-950/20">
      <div className="container mx-auto max-w-4xl">
        <h1 className="text-3xl font-bold mb-8 text-center">
          🏆 {t.finalResults}
        </h1>

        <div className="bg-gradient-to-r from-amber-100 to-yellow-100 dark:from-amber-900/30 dark:to-yellow-900/30 rounded-2xl p-8 mb-8 border-2 border-amber-300 dark:border-amber-700 text-center">
          <p className="text-amber-800 dark:text-amber-300 mb-2">
            {tie ? `🤝 ${t.tie}` : `🎉 ${t.winner}`}
          </p>
          <h2 className="text-3xl font-bold break-words text-amber-900 dark:text-amber-200 mb-2">
            {winners.map(({ name }) => name).join(" · ")}
          </h2>
          <p className="text-4xl font-bold text-amber-800 dark:text-amber-300">
            {winners[0].totalPoints} {t.points}
          </p>
          <p className="mt-4">
            {winners
              .flatMap(({ members }) => members)
              .map(({ avatar, name }) => `${avatar} ${name}`)
              .join("  ")}
          </p>
        </div>

        <ol className="space-y-4 mb-8">
          {[...teams]
            .sort((a, b) => b.totalPoints - a.totalPoints)
            .map((team) => {
              const rank = teams.filter(
                ({ totalPoints }) => totalPoints > team.totalPoints
              ).length;
              const color = teamColor(team.color);
              return (
                <li
                  key={team.id}
                  className={`${color.light} rounded-xl p-4 border border-border flex items-center gap-4`}
                >
                  <span className="text-2xl font-bold">{rank + 1}</span>
                  <span
                    className={`w-4 h-4 shrink-0 rounded-full ${color.bg}`}
                  />
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold break-words">{team.name}</h3>
                    <p className="text-sm text-muted-foreground">
                      {t.missionsCompleted}: {team.completedMissions.length}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold">{team.totalPoints}</p>
                    <p className="text-xs text-muted-foreground">{t.points}</p>
                  </div>
                </li>
              );
            })}
        </ol>

        <div className="flex flex-col sm:flex-row justify-center gap-4 text-center">
          <button
            onClick={onPlayAgain}
            className="px-8 py-3 bg-primary text-primary-foreground rounded-xl font-semibold hover:bg-primary/90 transition-all"
          >
            {t.playAgain}
          </button>
          <Link
            href="/education"
            className="px-8 py-3 border border-border rounded-xl font-semibold hover:bg-muted transition-all"
          >
            {t.backToEducation}
          </Link>
        </div>
      </div>
    </div>
  );
}
