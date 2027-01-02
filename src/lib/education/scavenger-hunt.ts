/**
 * Copyright (c) 2024-present Costa Rica Tree Atlas contributors
 * SPDX-License-Identifier: MIT
 *
 * Scavenger hunt: which trees answer a mission, and the rules of the game.
 *
 * A turn is one team and one mission. The team has two tries. A right answer
 * gives the points and closes the mission for everybody; two wrong answers or
 * a skip leave it open for the others. The turn always passes on.
 */

import { topHeightMeters, type Purpose } from "@/lib/trees/traits";

export const STORAGE_KEY = "costa-rica-tree-atlas-scavenger-hunt";
export const HINT_COST = 20;
export const TRIES = 2;

export type Difficulty = "easy" | "medium" | "hard" | "mixed";

// ---------------------------------------------------------------------------
// Answers
// ---------------------------------------------------------------------------

/**
 * Trees whose page describes buttress roots. Read by hand on 2027-01-02: the
 * `buttressed` tag is on six trees only, and the word alone also matches pages
 * that say a tree has none (roble-de-sabana) or only sometimes (mamon).
 */
export const BUTTRESSED = new Set([
  "aceituno",
  "achotillo",
  "almendro",
  "amarillon",
  "balsa",
  "cachimbo",
  "caoba",
  "caobilla",
  "cedro-amargo",
  "cedro-maria",
  "ceiba",
  "espavel",
  "guacimo-colorado",
  "higueron",
  "hule",
  "lechoso",
  "mangle-pinuela",
  "matapalo",
  "nazareno",
  "olla-de-mono",
  "panama",
  "pilon",
  "pochote-de-agua",
  "poro",
  "roble-de-altura",
  "sangrillo",
  "sura",
]);

interface SourceTree {
  slug: string;
  tags?: string[];
  conservationStatus?: string;
  maxHeight?: string;
  growthRate?: string;
}

/**
 * The missions a tree answers, from its page. `flowering-tree` depends on the
 * date and `three-families` on several trees, so `isRightAnswer` decides them.
 */
export function getMissionsOfTree(
  tree: SourceTree,
  purposes: Purpose[]
): string[] {
  const has = (...tags: string[]) =>
    tags.some((tag) => tree.tags?.includes(tag));
  const answers: Record<string, boolean> = {
    "tall-tree": (topHeightMeters(tree.maxHeight) ?? 0) > 30,
    "fruit-tree":
      purposes.includes("fruit") || (has("edible") && has("fruit-bearing")),
    "endangered-tree": ["VU", "EN", "CR"].includes(
      tree.conservationStatus ?? ""
    ),
    "medicinal-tree": purposes.includes("medicinal"),
    "native-tree": has("native"),
    "timber-tree": purposes.includes("timber"),
    "shade-tree":
      purposes.includes("shade") || purposes.includes("coffee-shade"),
    "wildlife-tree":
      purposes.includes("wildlife") ||
      has("wildlife", "bird-habitat", "bird-attracting", "quetzal-habitat"),
    "buttress-roots": BUTTRESSED.has(tree.slug),
    "dry-forest": has("dry-forest"),
    "fast-growing":
      tree.growthRate === "fast" || has("fast-growing", "pioneer"),
    "nitrogen-fixer":
      has("nitrogen-fixing", "nitrogen-fixer") || tree.slug === "cocobolo",
  };
  return Object.keys(answers).filter(
    // eslint-disable-next-line security/detect-object-injection -- own keys of the object above
    (id) => answers[id]
  );
}

export interface HuntTree {
  title: string;
  scientificName: string;
  family: string;
  slug: string;
  featuredImage?: string;
  floweringSeason?: string[];
  missions: string[];
}

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

/** How many trees the team has to choose. */
export function picksNeeded(missionId: string): number {
  return missionId === "three-families" ? 3 : 1;
}

export function isRightAnswer(
  missionId: string,
  chosen: HuntTree[],
  date = new Date()
): boolean {
  if (chosen.length !== picksNeeded(missionId)) return false;
  if (missionId === "three-families") {
    return new Set(chosen.map(({ family }) => family)).size === chosen.length;
  }
  if (missionId === "flowering-tree") {
    const month = MONTHS[date.getMonth()];
    return chosen.every(({ floweringSeason }) =>
      floweringSeason?.some((s) => s === month || s === "all-year")
    );
  }
  return chosen.every(({ missions }) => missions.includes(missionId));
}

/** How many trees answer a mission that asks for one tree. */
export function countAnswers(
  missionId: string,
  trees: HuntTree[],
  date = new Date()
): number {
  return trees.filter((tree) => isRightAnswer(missionId, [tree], date)).length;
}

/** A mission no tree can answer is not offered. */
export function isWinnable(missionId: string, trees: HuntTree[]): boolean {
  return missionId === "three-families"
    ? new Set(trees.map(({ family }) => family)).size >= 3
    : countAnswers(missionId, trees) > 0;
}

// ---------------------------------------------------------------------------
// Choosing missions
// ---------------------------------------------------------------------------

interface RatedMission {
  id: string;
  difficulty: "easy" | "medium" | "hard";
}

/**
 * Missions for a difficulty. There are only two hard ones, so medium ones
 * follow them; otherwise some teams would never get a turn.
 */
export function missionPool<M extends RatedMission>(
  missions: M[],
  difficulty: Difficulty,
  random: () => number = Math.random
): M[] {
  const levels: RatedMission["difficulty"][][] =
    difficulty === "mixed"
      ? [["easy", "medium", "hard"]]
      : difficulty === "hard"
        ? [["hard"], ["medium"]]
        : [[difficulty]];
  return levels.flatMap((level) =>
    missions
      .filter((mission) => level.includes(mission.difficulty))
      .map((mission) => ({ mission, order: random() }))
      .sort((a, b) => a.order - b.order)
      .map(({ mission }) => mission)
  );
}

/** Mission counts to offer: enough for every team, and no more than exist. */
export function missionCounts(available: number, teams: number): number[] {
  const counts = [3, 5, 7, 10].filter((n) => n >= teams && n <= available);
  return counts.length > 0 ? counts : [available];
}

// ---------------------------------------------------------------------------
// The game
// ---------------------------------------------------------------------------

export interface TeamMember {
  id: string;
  name: string;
  avatar: string;
}

export interface Team {
  id: string;
  name: string;
  color: string;
  members: TeamMember[];
  completedMissions: { missionId: string }[];
  totalPoints: number;
  streak: number;
}

/** What happened last, to tell the players. */
export interface HuntNotice {
  kind: "correct" | "retry" | "missed" | "skipped";
  missionId: string;
  teamIndex: number;
  trees: string[];
  points: number;
}

export interface HuntSession {
  teams: Team[];
  currentTeamIndex: number;
  activeMissions: string[];
  completedMissions: string[];
  /** Wrong answers in this turn. */
  misses: number;
  /** Missions whose hint this team has opened in this turn. */
  hints: string[];
  ended: boolean;
  notice: HuntNotice | null;
}

export function startSession(
  teams: Pick<Team, "name" | "color" | "members">[],
  missionIds: string[]
): HuntSession {
  return {
    teams: teams.map((team, i) => ({
      ...team,
      id: `team-${i}`,
      completedMissions: [],
      totalPoints: 0,
      streak: 0,
    })),
    currentTeamIndex: 0,
    activeMissions: missionIds,
    completedMissions: [],
    misses: 0,
    hints: [],
    ended: false,
    notice: null,
  };
}

function passTurn(session: HuntSession, notice: HuntNotice): HuntSession {
  return {
    ...session,
    currentTeamIndex: (session.currentTeamIndex + 1) % session.teams.length,
    misses: 0,
    hints: [],
    notice,
  };
}

const updateTeam = (
  session: HuntSession,
  change: (team: Team) => Team
): Team[] =>
  session.teams.map((team, i) =>
    i === session.currentTeamIndex ? change(team) : team
  );

export function openHint(session: HuntSession, missionId: string): HuntSession {
  return session.hints.includes(missionId)
    ? session
    : { ...session, hints: [...session.hints, missionId] };
}

export function skipTurn(session: HuntSession, missionId: string): HuntSession {
  return passTurn(
    {
      ...session,
      teams: updateTeam(session, (team) => ({ ...team, streak: 0 })),
    },
    {
      kind: "skipped",
      missionId,
      teamIndex: session.currentTeamIndex,
      trees: [],
      points: 0,
    }
  );
}

export function answerMission(
  session: HuntSession,
  mission: { id: string; points: number },
  chosen: HuntTree[],
  date = new Date()
): HuntSession {
  if (session.ended || session.completedMissions.includes(mission.id)) {
    return session;
  }
  const notice = {
    missionId: mission.id,
    teamIndex: session.currentTeamIndex,
    trees: chosen.map(({ slug }) => slug),
    points: 0,
  };

  if (!isRightAnswer(mission.id, chosen, date)) {
    if (session.misses + 1 < TRIES) {
      return {
        ...session,
        misses: session.misses + 1,
        notice: { ...notice, kind: "retry" },
      };
    }
    return passTurn(
      {
        ...session,
        teams: updateTeam(session, (team) => ({ ...team, streak: 0 })),
      },
      { ...notice, kind: "missed" }
    );
  }

  const points =
    mission.points - (session.hints.includes(mission.id) ? HINT_COST : 0);
  const completedMissions = [...session.completedMissions, mission.id];
  return passTurn(
    {
      ...session,
      teams: updateTeam(session, (team) => ({
        ...team,
        completedMissions: [
          ...team.completedMissions,
          { missionId: mission.id },
        ],
        totalPoints: team.totalPoints + points,
        streak: team.streak + 1,
      })),
      completedMissions,
      ended: session.activeMissions.every((id) =>
        completedMissions.includes(id)
      ),
    },
    { ...notice, kind: "correct", points }
  );
}

/** The best score, and every team that has it. */
export function getWinners(teams: Team[]): Team[] {
  const best = Math.max(...teams.map(({ totalPoints }) => totalPoints));
  return teams.filter(({ totalPoints }) => totalPoints === best);
}

/**
 * A saved hunt, or null when it cannot be continued. Hunts saved before
 * 2027-01-02 have no turns and could repeat a mission, so they are dropped.
 */
export function readSession(
  saved: string | null,
  missionIds: string[]
): HuntSession | null {
  try {
    const data = JSON.parse(saved ?? "null") as HuntSession | null;
    const ok =
      data !== null &&
      Array.isArray(data.teams) &&
      data.teams.length > 0 &&
      data.teams.every(
        (team) =>
          typeof team.name === "string" &&
          typeof team.totalPoints === "number" &&
          Array.isArray(team.members) &&
          Array.isArray(team.completedMissions)
      ) &&
      Number.isInteger(data.currentTeamIndex) &&
      data.currentTeamIndex >= 0 &&
      data.currentTeamIndex < data.teams.length &&
      Number.isInteger(data.misses) &&
      Array.isArray(data.hints) &&
      Array.isArray(data.completedMissions) &&
      Array.isArray(data.activeMissions) &&
      data.activeMissions.length > 0 &&
      data.activeMissions.every((id) => missionIds.includes(id)) &&
      (data.notice === null ||
        (Array.isArray(data.notice?.trees) &&
          data.notice.teamIndex in data.teams));
    return ok ? data : null;
  } catch {
    return null;
  }
}
