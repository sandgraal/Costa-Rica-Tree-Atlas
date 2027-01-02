"use client";

import { Link } from "@i18n/navigation";
import { ProgressBar } from "@/components/ProgressBar";
import type { HuntSession, HuntTree } from "@/lib/education/scavenger-hunt";
import { HuntNews } from "./HuntNews";
import type {
  MissionDisplayData,
  ScavengerHuntLabels,
} from "./scavenger-hunt-data";
import { teamColor } from "./team-style";

interface HuntViewProps {
  session: HuntSession;
  missions: MissionDisplayData[];
  trees: HuntTree[];
  labels: ScavengerHuntLabels;
  onSelectMission: (missionId: string) => void;
  onEndHunt: () => void;
}

const DIFFICULTY_STYLE = {
  easy: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  medium:
    "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  hard: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
};

export function HuntView({
  session,
  missions,
  trees,
  labels: t,
  onSelectMission,
  onEndHunt,
}: HuntViewProps) {
  const { teams, currentTeamIndex, activeMissions, completedMissions } =
    session;
  const team = teams.at(currentTeamIndex) ?? teams[0];
  const color = teamColor(team.color);
  const active = missions.filter(({ id }) => activeMissions.includes(id));
  const open = active.filter(({ id }) => !completedMissions.includes(id));
  const solved = active.filter(({ id }) => completedMissions.includes(id));

  return (
    <div className="py-8 px-4 min-h-screen bg-gradient-to-b from-amber-50/50 to-background dark:from-amber-950/20">
      <div className="container mx-auto max-w-4xl">
        <Link
          href="/education"
          className="inline-flex items-center text-sm text-muted-foreground hover:text-primary mb-6"
        >
          {t.backToEducation}
        </Link>

        <HuntNews session={session} trees={trees} labels={t} />

        <div
          className={`${color.light} rounded-2xl p-6 mb-6 border border-border`}
        >
          <p className="text-sm text-muted-foreground">{t.currentTeam}</p>
          <h1 className={`text-2xl font-bold break-words ${color.text}`}>
            {team.name}
          </h1>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-sm">
            <span>
              🏆 {team.totalPoints} {t.points}
            </span>
            {team.streak > 1 && (
              <span>
                🔥 {t.streak}: {team.streak}
              </span>
            )}
          </p>
          {team.members.length > 0 && (
            <p className="mt-2 text-sm">
              {team.members
                .map(({ avatar, name }) => `${avatar} ${name}`)
                .join("  ")}
            </p>
          )}
        </div>

        <div className="bg-card rounded-xl p-4 mb-6 border border-border">
          <h2 className="text-sm font-medium mb-3">{t.leaderboard}</h2>
          <ol className="flex flex-wrap gap-x-6 gap-y-2">
            {[...teams]
              .sort((a, b) => b.totalPoints - a.totalPoints)
              .map(({ id, name, color: teamName, totalPoints }) => (
                <li key={id} className="flex items-center gap-2 text-sm">
                  <span
                    className={`w-3 h-3 shrink-0 rounded-full ${teamColor(teamName).bg}`}
                  />
                  {name}
                  <span className="font-semibold">{totalPoints}</span>
                </li>
              ))}
          </ol>
        </div>

        <h2 className="text-xl font-semibold mb-4">{t.selectMission}</h2>

        <div className="grid gap-4 md:grid-cols-2">
          {open.map((mission) => (
            <button
              key={mission.id}
              onClick={() => onSelectMission(mission.id)}
              className="bg-card rounded-xl p-5 border border-border hover:border-primary/50 hover:shadow-md transition-all text-left group"
            >
              <div className="flex items-start gap-4">
                <span className="text-4xl" aria-hidden="true">
                  {mission.icon}
                </span>
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <h3 className="font-semibold group-hover:text-primary transition-colors">
                      {mission.title}
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded text-xs ${DIFFICULTY_STYLE[mission.difficulty]}`}
                    >
                      {t[mission.difficulty]}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {mission.description}
                  </p>
                  <p className="text-sm font-medium text-primary mt-2">
                    +{mission.points} {t.points}
                  </p>
                </div>
              </div>
            </button>
          ))}
        </div>

        {solved.length > 0 && (
          <ul className="mt-6 space-y-2 text-sm text-muted-foreground">
            {solved.map((mission) => (
              <li key={mission.id}>
                ✓ {mission.title}. {t.foundBy}{" "}
                {
                  teams.find(({ completedMissions: done }) =>
                    done.some(({ missionId }) => missionId === mission.id)
                  )?.name
                }
              </li>
            ))}
          </ul>
        )}

        <div className="mt-8 bg-card rounded-xl p-4 border border-border">
          <div className="flex items-center justify-between gap-4 text-sm">
            <span>
              {t.missionsCompleted}: {solved.length}/{active.length}
            </span>
            <button
              onClick={onEndHunt}
              className="py-2 text-red-700 dark:text-red-400 hover:underline"
            >
              {t.endHunt}
            </button>
          </div>
          <div className="mt-2">
            <ProgressBar
              value={(solved.length / active.length) * 100}
              barClassName="bg-gradient-to-r from-amber-500 to-orange-500"
              label={t.huntProgressLabel}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
