"use client";

import { useState } from "react";
import Image from "next/image";
import {
  countAnswers,
  picksNeeded,
  type HuntSession,
  type HuntTree,
} from "@/lib/education/scavenger-hunt";
import { foldForSearch } from "@/lib/search-text";
import { HuntNews, TreePageLink } from "./HuntNews";
import type {
  MissionDisplayData,
  ScavengerHuntLabels,
} from "./scavenger-hunt-data";

interface MissionViewProps {
  mission: MissionDisplayData;
  session: HuntSession;
  trees: HuntTree[];
  labels: ScavengerHuntLabels;
  onAnswer: (chosen: HuntTree[]) => void;
  onHint: () => void;
  onSkip: () => void;
  onBack: () => void;
}

export function MissionView({
  mission,
  session,
  trees,
  labels: t,
  onAnswer,
  onHint,
  onSkip,
  onBack,
}: MissionViewProps) {
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState<HuntTree[]>([]);
  const needed = picksNeeded(mission.id);
  const query = foldForSearch(search);
  const shown = trees.filter(
    ({ title, scientificName }) =>
      foldForSearch(title).includes(query) ||
      foldForSearch(scientificName).includes(query)
  );

  const toggle = (tree: HuntTree) =>
    setChosen((prev) =>
      prev.includes(tree)
        ? prev.filter((other) => other !== tree)
        : [...prev, tree].slice(-needed)
    );

  return (
    <div className="py-8 px-4 min-h-screen bg-gradient-to-b from-amber-50/50 to-background dark:from-amber-950/20">
      <div className="container mx-auto max-w-4xl">
        <button
          onClick={onBack}
          className="inline-flex items-center py-2 text-sm text-muted-foreground hover:text-primary mb-4"
        >
          ← {t.backToMissions}
        </button>

        <div className="bg-card rounded-2xl p-6 mb-6 border border-border">
          <p className="text-sm text-muted-foreground mb-3">
            {t.currentTeam}{" "}
            <strong>{session.teams.at(session.currentTeamIndex)?.name}</strong>
          </p>
          <div className="flex items-start gap-4">
            <span className="text-5xl" aria-hidden="true">
              {mission.icon}
            </span>
            <div className="flex-1">
              <h1 className="text-2xl font-bold mb-1">{mission.title}</h1>
              <p className="text-muted-foreground mb-3">
                {mission.description}
              </p>
              <span className="px-3 py-1 bg-primary/10 text-primary rounded-lg text-sm font-medium">
                +{mission.points} {t.points}
              </span>
            </div>
          </div>

          {session.hints.includes(mission.id) ? (
            <p className="mt-4 p-3 rounded-lg border text-sm bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800 text-yellow-900 dark:text-yellow-200">
              💡 {mission.hint}
            </p>
          ) : (
            <button
              onClick={onHint}
              className="mt-4 py-2 text-sm text-muted-foreground hover:text-primary"
            >
              💡 {t.showHint}
            </button>
          )}
        </div>

        <HuntNews session={session} trees={trees} labels={t} />

        <div className="bg-card rounded-xl p-4 sm:p-6 border border-border">
          <input
            type="search"
            aria-label={t.searchTrees}
            placeholder={t.searchTrees}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full px-4 py-2 rounded-lg border border-border bg-background focus:ring-2 focus:ring-primary/50"
          />
          {needed === 1 && (
            <p className="text-sm text-muted-foreground mt-2">
              {t.possibleAnswers}: {countAnswers(mission.id, trees)}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 mt-4 max-h-96 overflow-y-auto">
            {shown.map((tree) => (
              <button
                key={tree.slug}
                onClick={() => toggle(tree)}
                aria-pressed={chosen.includes(tree)}
                className={`p-3 rounded-xl border-2 text-left transition-all ${
                  chosen.includes(tree)
                    ? "border-primary bg-primary/10"
                    : "border-border bg-card hover:border-primary/50"
                }`}
              >
                <span className="flex items-center gap-3">
                  {tree.featuredImage && (
                    <span className="w-12 h-12 relative rounded-lg overflow-hidden shrink-0">
                      <Image
                        src={tree.featuredImage}
                        alt=""
                        fill
                        className="object-cover"
                        sizes="48px"
                      />
                    </span>
                  )}
                  <span className="min-w-0 break-words">
                    <span className="block font-medium text-sm">
                      {tree.title}
                    </span>
                    <span className="block text-xs text-muted-foreground italic">
                      {tree.scientificName}
                    </span>
                  </span>
                </span>
              </button>
            ))}
          </div>

          {shown.length === 0 && (
            <p className="text-center py-8 text-muted-foreground">
              {t.noResults}
            </p>
          )}

          <div className="mt-4 pt-4 border-t border-border space-y-3">
            {chosen.length > 0 && (
              <ul className="text-sm space-y-1">
                {chosen.map(({ slug, title }) => (
                  <li key={slug}>
                    <strong>{title}</strong>:{" "}
                    <TreePageLink slug={slug} title={title} labels={t} />
                  </li>
                ))}
              </ul>
            )}
            <button
              onClick={() => {
                onAnswer(chosen);
                setChosen([]);
              }}
              disabled={chosen.length !== needed}
              className="w-full py-3 bg-primary text-primary-foreground rounded-xl font-semibold hover:bg-primary/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {t.submitAnswer}
              {needed > 1 && ` (${t.chosen}: ${chosen.length}/${needed})`}
            </button>
          </div>
        </div>

        <div className="mt-4 flex justify-center">
          <button
            onClick={onSkip}
            className="py-2 text-sm text-muted-foreground hover:text-red-700"
          >
            {t.skipMission}
          </button>
        </div>
      </div>
    </div>
  );
}
