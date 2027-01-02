"use client";
/* eslint-disable security/detect-object-injection -- setup view indexes typed team arrays/colors with bounded indices */

import { Link } from "@i18n/navigation";
import {
  missionCounts,
  type Difficulty,
  type TeamMember,
} from "@/lib/education/scavenger-hunt";
import type { ScavengerHuntLabels } from "./scavenger-hunt-data";
import { TEAM_COLORS } from "./team-style";

export interface SetupState {
  teamCount: number;
  teamNames: string[];
  teamMembers: TeamMember[][];
  difficulty: Difficulty;
  missionCount: number;
  newMemberName: string;
  editingTeam: number | null;
}

interface SetupViewProps {
  labels: ScavengerHuntLabels;
  setup: SetupState;
  /** Missions that exist for the chosen difficulty. */
  available: number;
  onUpdateSetup: (updates: Partial<SetupState>) => void;
  /** Adds the typed name, if there is one. `done` also closes the field. */
  onAddMember: (teamIndex: number, done?: boolean) => void;
  onStartHunt: (missionCount: number) => void;
}

export function SetupView({
  labels: t,
  setup,
  available,
  onUpdateSetup,
  onAddMember,
  onStartHunt,
}: SetupViewProps) {
  const counts = missionCounts(available, setup.teamCount);
  const missionCount = counts.includes(setup.missionCount)
    ? setup.missionCount
    : counts[counts.length - 1];

  return (
    <div className="py-8 px-4 min-h-screen bg-gradient-to-b from-amber-50/50 to-background dark:from-amber-950/20">
      <div className="container mx-auto max-w-4xl">
        <Link
          href="/education"
          className="inline-flex items-center text-sm text-muted-foreground hover:text-primary mb-6"
        >
          {t.backToEducation}
        </Link>

        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">{t.title}</h1>
          <p className="text-muted-foreground">{t.subtitle}</p>
          <p className="text-sm text-muted-foreground mt-2">{t.rules}</p>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-8 border border-border shadow-lg space-y-8">
          {/* Team Count */}
          <div>
            <h2 className="text-sm font-medium mb-3">{t.teamCount}</h2>
            <div className="flex gap-2">
              {[2, 3, 4].map((count) => (
                <button
                  key={count}
                  onClick={() => onUpdateSetup({ teamCount: count })}
                  aria-pressed={setup.teamCount === count}
                  className={`flex-1 py-3 rounded-lg border transition-all font-medium ${
                    setup.teamCount === count
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border hover:border-primary/50"
                  }`}
                >
                  {count} {t.teams}
                </button>
              ))}
            </div>
          </div>

          {/* Teams */}
          <div className="space-y-4">
            {Array.from({ length: setup.teamCount }).map((_, i) => (
              <div
                key={i}
                className={`p-4 rounded-xl border border-border ${TEAM_COLORS[i % TEAM_COLORS.length].light}`}
              >
                <div className="flex items-center gap-3 mb-4">
                  <div
                    className={`w-4 h-4 rounded-full ${TEAM_COLORS[i % TEAM_COLORS.length].bg}`}
                  />
                  <input
                    type="text"
                    placeholder={t.teamNamePlaceholder}
                    value={setup.teamNames[i]}
                    onChange={(e) =>
                      onUpdateSetup({
                        teamNames: setup.teamNames.map((name, team) =>
                          team === i ? e.target.value : name
                        ),
                      })
                    }
                    aria-label={`${t.teamName} ${i + 1}`}
                    maxLength={40}
                    className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-border bg-background"
                  />
                </div>

                {/* Members */}
                <div className="flex flex-wrap gap-2 mb-3">
                  {setup.teamMembers[i].map((member) => (
                    <div
                      key={member.id}
                      className="flex items-center gap-1 px-3 py-1 bg-background rounded-full border border-border"
                    >
                      <span>{member.avatar}</span>
                      <span className="text-sm">{member.name}</span>
                      <button
                        onClick={() =>
                          onUpdateSetup({
                            teamMembers: setup.teamMembers.map(
                              (members, team) =>
                                team === i
                                  ? members.filter(({ id }) => id !== member.id)
                                  : members
                            ),
                          })
                        }
                        aria-label={`${t.remove} ${member.name}`}
                        className="ml-1 px-2 text-muted-foreground hover:text-red-500"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>

                {setup.editingTeam === i ? (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder={t.memberPlaceholder}
                      value={setup.newMemberName}
                      onChange={(e) =>
                        onUpdateSetup({ newMemberName: e.target.value })
                      }
                      onKeyDown={(e) => e.key === "Enter" && onAddMember(i)}
                      aria-label={t.memberName}
                      maxLength={40}
                      className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-border bg-background text-sm"
                      autoFocus
                    />
                    <button
                      onClick={() => onAddMember(i)}
                      aria-label={t.addMember}
                      className="px-3 py-2 bg-primary text-primary-foreground rounded-lg text-sm"
                    >
                      +
                    </button>
                    <button
                      onClick={() => onAddMember(i, true)}
                      aria-label={t.done}
                      className="px-3 py-2 border border-border rounded-lg text-sm"
                    >
                      ✓
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() =>
                      onUpdateSetup({ editingTeam: i, newMemberName: "" })
                    }
                    className="py-2 text-sm text-primary hover:underline"
                  >
                    + {t.addMember}
                  </button>
                )}

                <div className="text-xs text-muted-foreground mt-2">
                  {t.members}: {setup.teamMembers[i].length}
                </div>
              </div>
            ))}
          </div>

          {/* Difficulty */}
          <div>
            <h2 className="text-sm font-medium mb-3">{t.difficulty}</h2>
            <div className="grid grid-cols-4 gap-2">
              {(["easy", "medium", "hard", "mixed"] as const).map((d) => (
                <button
                  key={d}
                  onClick={() => onUpdateSetup({ difficulty: d })}
                  aria-pressed={setup.difficulty === d}
                  className={`py-3 rounded-lg border transition-all text-sm font-medium ${
                    setup.difficulty === d
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border hover:border-primary/50"
                  }`}
                >
                  {d === "easy" && "🟢"} {d === "medium" && "🟡"}{" "}
                  {d === "hard" && "🔴"} {d === "mixed" && "🎲"}
                  <br />
                  {t[d]}
                </button>
              ))}
            </div>
          </div>

          {/* Mission Count */}
          <div>
            <h2 className="text-sm font-medium mb-3">{t.missionCount}</h2>
            <div className="flex gap-2">
              {counts.map((count) => (
                <button
                  key={count}
                  onClick={() => onUpdateSetup({ missionCount: count })}
                  aria-pressed={missionCount === count}
                  className={`flex-1 py-3 rounded-lg border transition-all font-medium ${
                    missionCount === count
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border hover:border-primary/50"
                  }`}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={() => onStartHunt(missionCount)}
            className="w-full py-4 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-xl font-semibold text-lg hover:from-amber-600 hover:to-orange-600 transition-all transform hover:scale-[1.02] active:scale-[0.98]"
          >
            {t.startHunt}
          </button>
        </div>
      </div>
    </div>
  );
}
