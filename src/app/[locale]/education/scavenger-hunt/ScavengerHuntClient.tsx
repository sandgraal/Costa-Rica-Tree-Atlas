"use client";
/* eslint-disable security/detect-object-injection -- team arrays are indexed by the position of a team on the screen */

import { useEffect, useRef, useState } from "react";
import { injectEducationStyles, triggerConfetti } from "@/lib/education";
import {
  STORAGE_KEY,
  answerMission,
  isWinnable,
  missionPool,
  openHint,
  readSession,
  skipTurn,
  startSession,
  type HuntSession,
  type HuntTree,
} from "@/lib/education/scavenger-hunt";
import type { ScavengerHuntLessonData } from "./scavenger-hunt-data";
import { AVATARS, TEAM_COLORS } from "./team-style";
import { SetupView, type SetupState } from "./SetupView";
import { HuntView } from "./HuntView";
import { MissionView } from "./MissionView";
import { ResultsView } from "./ResultsView";

interface ScavengerHuntClientProps {
  trees: HuntTree[];
  lessonData: ScavengerHuntLessonData;
}

const INITIAL_SETUP: SetupState = {
  teamCount: 2,
  teamNames: ["", "", "", ""],
  teamMembers: [[], [], [], []],
  difficulty: "mixed",
  missionCount: 5,
  newMemberName: "",
  editingTeam: null,
};

function store(session: HuntSession | null) {
  try {
    if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage is full or blocked: the hunt still works until the page closes.
  }
}

export default function ScavengerHuntClient({
  trees,
  lessonData: { labels: t, missions },
}: ScavengerHuntClientProps) {
  const [setup, setSetup] = useState<SetupState>(INITIAL_SETUP);
  const [session, setSession] = useState<HuntSession | null>(null);
  const [missionId, setMissionId] = useState<string | null>(null);
  const view = !session
    ? "setup"
    : session.ended
      ? "results"
      : missionId
        ? "mission"
        : "hunt";

  useEffect(() => {
    injectEducationStyles();
    try {
      setSession(
        readSession(
          localStorage.getItem(STORAGE_KEY),
          missions.map(({ id }) => id)
        )
      );
    } catch {
      // Storage is blocked: start with an empty hunt.
    }
  }, [missions]);

  // A new screen starts at the top, not where the last one was scrolled to.
  const lastView = useRef(view);
  useEffect(() => {
    if (lastView.current !== view) window.scrollTo(0, 0);
    lastView.current = view;
  }, [view]);

  const update = (next: HuntSession | null) => {
    setSession(next);
    store(next);
  };

  const updateSetup = (changes: Partial<SetupState>) =>
    setSetup((prev) => ({ ...prev, ...changes }));

  const addMember = (teamIndex: number, done = false) => {
    setSetup((prev) => {
      const name = prev.newMemberName.trim();
      return {
        ...prev,
        newMemberName: "",
        editingTeam: done ? null : prev.editingTeam,
        teamMembers: name
          ? prev.teamMembers.map((members, i) =>
              i === teamIndex
                ? [
                    ...members,
                    {
                      id: `${teamIndex}-${Date.now()}`,
                      name,
                      avatar: AVATARS[members.length % AVATARS.length],
                    },
                  ]
                : members
            )
          : prev.teamMembers,
      };
    });
  };

  if (!session) {
    const available = missions.filter(({ id }) => isWinnable(id, trees));
    return (
      <SetupView
        labels={t}
        setup={setup}
        available={missionPool(available, setup.difficulty).length}
        onUpdateSetup={updateSetup}
        onAddMember={addMember}
        onStartHunt={(missionCount) => {
          setMissionId(null);
          update(
            startSession(
              setup.teamNames.slice(0, setup.teamCount).map((name, i) => ({
                name: name.trim() || `${t.defaultTeamName} ${i + 1}`,
                color: TEAM_COLORS[i].name,
                members: setup.teamMembers[i],
              })),
              missionPool(available, setup.difficulty)
                .slice(0, missionCount)
                .map(({ id }) => id)
            )
          );
        }}
      />
    );
  }

  if (session.ended) {
    return (
      <ResultsView
        session={session}
        labels={t}
        onPlayAgain={() => {
          // Keep the teams: a class plays several rounds.
          const pad = <T,>(items: T[], empty: T) =>
            [0, 1, 2, 3].map((i) => items[i] ?? empty);
          updateSetup({
            teamCount: session.teams.length,
            teamNames: pad(
              session.teams.map(({ name }) => name),
              ""
            ),
            teamMembers: pad(
              session.teams.map(({ members }) => members),
              []
            ),
          });
          setMissionId(null);
          update(null);
        }}
      />
    );
  }

  const mission = missions.find(({ id }) => id === missionId);
  if (mission) {
    return (
      <MissionView
        key={mission.id}
        mission={mission}
        session={session}
        trees={trees}
        labels={t}
        onHint={() => update(openHint(session, mission.id))}
        onBack={() => setMissionId(null)}
        onSkip={() => {
          update(skipTurn(session, mission.id));
          setMissionId(null);
        }}
        onAnswer={(chosen) => {
          const next = answerMission(session, mission, chosen);
          update(next);
          if (next.notice?.kind === "correct") triggerConfetti();
          if (next.notice?.kind !== "retry") setMissionId(null);
        }}
      />
    );
  }

  return (
    <HuntView
      session={session}
      missions={missions}
      trees={trees}
      labels={t}
      onSelectMission={(id) => {
        // The last team's news does not belong on the next team's mission.
        if (session.misses === 0) update({ ...session, notice: null });
        setMissionId(id);
      }}
      onEndHunt={() => {
        if (window.confirm(t.confirmEnd)) update({ ...session, ended: true });
      }}
    />
  );
}
