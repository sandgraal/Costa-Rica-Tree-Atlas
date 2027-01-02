"use client";

import { topHeightMeters } from "@/lib/trees/traits";
import { useState, useEffect, useRef } from "react";
import { useLocale } from "next-intl";
import { Link } from "@i18n/navigation";
import Image from "next/image";
import {
  EducationProgressProvider,
  useEducationProgress,
} from "@/components/EducationProgress";
import { ProgressBar } from "@/components/ProgressBar";
import { useScrollToTopOnChange } from "@/hooks/useScrollToTopOnChange";
import {
  triggerConfetti,
  injectEducationStyles,
  type LessonTreeData,
} from "@/lib/education";
import {
  getMonthLabel,
  getTagDefinition,
  getTagLabel,
  normalizeSeasonMonthValue,
} from "@/lib/i18n/translations";
import type { Locale, TreeTag } from "@/types/tree";
import type { TreeIdentificationLessonData } from "./tree-identification-data";

interface TreeIdentificationClientProps {
  trees: LessonTreeData[];
  locale: string;
  totalSpecies: number;
  totalFamilies: number;
  lessonData: TreeIdentificationLessonData;
}

const ROUNDS = 10;
const PAIRS = 6;

/** Trees with a photo, in random order. Two trees share the name Alcornoque. */
function drawTrees(trees: LessonTreeData[], count: number): LessonTreeData[] {
  const byName = new Map(
    trees
      .filter(({ featuredImage }) => featuredImage)
      .map((tree) => [tree.title, tree])
  );
  return [...byName.values()].sort(() => Math.random() - 0.5).slice(0, count);
}

export default function TreeIdentificationClient(
  props: TreeIdentificationClientProps
) {
  return (
    <EducationProgressProvider>
      <TreeIdentificationContent {...props} />
    </EducationProgressProvider>
  );
}

function TreeIdentificationContent({
  trees,
  lessonData,
}: TreeIdentificationClientProps) {
  const { labels: t, features } = lessonData;
  const locale = useLocale() as Locale;
  const { markLessonComplete } = useEducationProgress();
  const [gameMode, setGameMode] = useState<"learn" | "quiz" | "match">("learn");
  const [currentQuizTree, setCurrentQuizTree] = useState<LessonTreeData | null>(
    null
  );
  const [quizOptions, setQuizOptions] = useState<LessonTreeData[]>([]);
  const [quizScore, setQuizScore] = useState(0);
  const [quizStreak, setQuizStreak] = useState(0);
  const [quizRound, setQuizRound] = useState(0);
  const [totalPoints, setTotalPoints] = useState(0);
  const [showFeedback, setShowFeedback] = useState<"correct" | "wrong" | null>(
    null
  );
  const [selectedFeature, setSelectedFeature] = useState<string>("all");
  const [matchCards, setMatchCards] = useState<
    {
      id: string;
      tree: LessonTreeData;
      type: "image" | "name";
      matched: boolean;
      flipped: boolean;
    }[]
  >([]);
  const [matchMoves, setMatchMoves] = useState(0);
  const [learnedTrees, setLearnedTrees] = useState<Set<string>>(new Set());
  const [showResults, setShowResults] = useState(false);
  const [selectedLearnTree, setSelectedLearnTree] =
    useState<LessonTreeData | null>(null);

  // Cards turn over after a moment; a new game must not inherit that.
  const cardTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );

  useScrollToTopOnChange(`${gameMode} ${showResults}`);

  useEffect(() => {
    injectEducationStyles();
    return () => clearTimeout(cardTimer.current);
  }, []);

  useEffect(() => {
    if (!selectedLearnTree) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedLearnTree(null);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [selectedLearnTree]);

  const monthNames = (season: string[]) =>
    season
      .map((value) => {
        const month = normalizeSeasonMonthValue(value);
        return month ? getMonthLabel(month, locale, "full") : value;
      })
      .join(", ");

  const markLearned = (slug: string) => {
    if (learnedTrees.has(slug)) return;
    setLearnedTrees((prev) => new Set([...prev, slug]));
    setTotalPoints((prev) => prev + 5);
  };

  const filteredTrees = trees.filter((tree) => {
    if (selectedFeature === "all") return true;
    if (selectedFeature === "flowering")
      return tree.floweringSeason && tree.floweringSeason.length > 0;
    if (selectedFeature === "fruiting")
      return tree.fruitingSeason && tree.fruitingSeason.length > 0;
    if (selectedFeature === "tall") {
      return (topHeightMeters(tree.maxHeight) ?? 0) >= 20;
    }
    return true;
  });

  const generateQuizQuestion = () => {
    const options = drawTrees(trees, 4);
    if (options.length < 4) return;
    setCurrentQuizTree(options[0]);
    setQuizOptions([...options].sort(() => Math.random() - 0.5));
    setShowFeedback(null);
  };

  const handleQuizAnswer = (tree: LessonTreeData) => {
    if (showFeedback) return;

    if (tree.slug !== currentQuizTree?.slug) {
      setShowFeedback("wrong");
      setQuizStreak(0);
      return;
    }
    setShowFeedback("correct");
    setQuizScore((prev) => prev + 1);
    setQuizStreak((prev) => prev + 1);
    setTotalPoints((prev) => prev + 10 * (quizStreak + 1));
    setLearnedTrees((prev) => new Set([...prev, tree.slug]));
    if (quizStreak >= 2) triggerConfetti();
  };

  const nextRound = () => {
    if (quizRound < ROUNDS - 1) {
      setQuizRound((prev) => prev + 1);
      generateQuizQuestion();
      return;
    }
    markLessonComplete(
      "tree-identification",
      Math.round((quizScore / ROUNDS) * 100),
      totalPoints
    );
    setShowResults(true);
    if (quizScore >= 7) triggerConfetti();
  };

  const handleCardClick = (cardId: string) => {
    const card = matchCards.find((c) => c.id === cardId);
    const open = matchCards.filter((c) => c.flipped && !c.matched);
    if (!card || card.matched || card.flipped || open.length >= 2) return;

    setMatchCards((prev) =>
      prev.map((c) => (c.id === cardId ? { ...c, flipped: true } : c))
    );
    const first = open.at(0);
    if (!first) return;

    setMatchMoves((prev) => prev + 1);
    const pair = first.tree.slug === card.tree.slug;
    cardTimer.current = setTimeout(
      () => {
        setMatchCards((prev) =>
          prev.map((c) =>
            c.id === cardId || c.id === first.id
              ? { ...c, matched: pair, flipped: pair }
              : c
          )
        );
        if (!pair) return;
        setLearnedTrees((prev) => new Set([...prev, card.tree.slug]));
        setTotalPoints((prev) => prev + 15);
        if (matchCards.filter((c) => c.matched).length === (PAIRS - 1) * 2) {
          triggerConfetti();
          setShowResults(true);
        }
      },
      pair ? 500 : 1200
    );
  };

  const startQuiz = () => {
    setQuizScore(0);
    setQuizStreak(0);
    setQuizRound(0);
    setShowResults(false);
    generateQuizQuestion();
    setGameMode("quiz");
  };

  const startMatchGame = () => {
    clearTimeout(cardTimer.current);
    const cards = drawTrees(trees, PAIRS).flatMap((tree) =>
      (["image", "name"] as const).map((type) => ({
        id: `${type}-${tree.slug}`,
        tree,
        type,
        matched: false,
        flipped: false,
      }))
    );
    setMatchCards(cards.sort(() => Math.random() - 0.5));
    setMatchMoves(0);
    setShowResults(false);
    setGameMode("match");
  };

  const resetAll = () => {
    clearTimeout(cardTimer.current);
    setGameMode("learn");
    setShowResults(false);
  };

  // Group trees by family for learning
  const familyGroups = filteredTrees.reduce(
    (acc, tree) => {
      if (!acc[tree.family]) acc[tree.family] = [];
      acc[tree.family].push(tree);
      return acc;
    },
    {} as Record<string, LessonTreeData[]>
  );

  if (showResults) {
    const isQuiz = gameMode === "quiz";
    // The memory game cannot be done in fewer moves than pairs.
    const percentage = Math.round(
      (isQuiz ? quizScore / ROUNDS : PAIRS / matchMoves) * 100
    );
    const message =
      percentage === 100
        ? t.perfectScore
        : percentage >= (isQuiz ? 70 : 40)
          ? t.greatJob
          : t.keepPracticing;

    return (
      <div className="container mx-auto max-w-4xl px-4 py-12">
        <div className="text-center animate-bounce-in">
          <div className="inline-flex items-center justify-center w-32 h-32 bg-gradient-to-br from-blue-500 to-cyan-600 rounded-full mb-8 shadow-lg animate-pulse-glow">
            <span className="text-7xl">{percentage >= 70 ? "🏆" : "🌟"}</span>
          </div>

          <h1 className="text-4xl font-bold text-primary mb-2">
            {t.congratulations}
          </h1>
          <p className="text-xl text-muted-foreground mb-2">
            {isQuiz ? t.quizComplete : t.matchComplete}
          </p>
          <p className="text-2xl font-semibold text-foreground mb-8">
            {message}
          </p>

          <div className="grid md:grid-cols-3 gap-6 mb-8">
            <div className="bg-gradient-to-br from-green-500/10 to-emerald-500/10 rounded-2xl p-6 border border-green-500/20">
              <div className="text-5xl font-bold text-green-600 mb-2">
                {isQuiz ? `${quizScore}/${ROUNDS}` : matchMoves}
              </div>
              <div className="text-muted-foreground">
                {isQuiz ? t.score : t.moves}
              </div>
            </div>
            <div className="bg-gradient-to-br from-blue-500/10 to-cyan-500/10 rounded-2xl p-6 border border-blue-500/20">
              <div className="text-5xl font-bold text-blue-600 mb-2">
                {learnedTrees.size}
              </div>
              <div className="text-muted-foreground">{t.treesLearned}</div>
            </div>
            <div className="bg-gradient-to-br from-yellow-500/10 to-orange-500/10 rounded-2xl p-6 border border-yellow-500/20">
              <div className="text-5xl font-bold text-yellow-600 mb-2">
                {totalPoints}
              </div>
              <div className="text-muted-foreground">{t.points}</div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row justify-center gap-4">
            <button
              onClick={resetAll}
              className="px-6 py-3 bg-muted text-foreground rounded-xl hover:bg-muted/80 transition-colors"
            >
              {t.playAgain}
            </button>
            <Link
              href="/education/lessons/conservation"
              className="px-6 py-3 bg-primary text-white rounded-xl hover:bg-primary/90 transition-colors"
            >
              {t.nextLesson}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-5xl px-4 py-12">
      {/* Header */}
      <div className="mb-8">
        <Link
          href="/education/lessons"
          className="text-sm text-muted-foreground hover:text-primary mb-4 inline-flex items-center gap-1 transition-colors"
        >
          {t.backToLessons}
        </Link>
        <div className="flex items-start gap-4 mt-4">
          <div className="text-5xl animate-bounce-in">🔍</div>
          <div className="flex-1">
            <h1 className="text-3xl font-bold text-primary mb-2">{t.title}</h1>
            <p className="text-muted-foreground">{t.subtitle}</p>
            <div className="flex flex-wrap items-center gap-2 sm:gap-4 mt-2 text-sm">
              <span className="px-3 py-1 bg-primary/10 text-primary rounded-full">
                {t.grades}
              </span>
              <span className="px-3 py-1 bg-muted text-muted-foreground rounded-full">
                ⏱️ 60 min
              </span>
              {totalPoints > 0 && (
                <span className="px-3 py-1 bg-yellow-500/20 text-yellow-700 dark:text-yellow-400 rounded-full font-medium">
                  ⭐ {totalPoints} {t.points}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Game Mode Selector */}
      <div className="flex flex-wrap justify-center gap-3 mb-8">
        {[
          { mode: "learn" as const, label: t.learn },
          { mode: "quiz" as const, label: t.quiz },
          { mode: "match" as const, label: t.match },
        ].map(({ mode, label }) => (
          <button
            key={mode}
            onClick={() =>
              mode === "quiz"
                ? startQuiz()
                : mode === "match"
                  ? startMatchGame()
                  : resetAll()
            }
            aria-pressed={gameMode === mode}
            className={`px-4 sm:px-6 py-3 rounded-xl font-medium transition-all flex items-center gap-2 ${
              gameMode === mode
                ? "bg-primary text-white shadow-lg scale-105"
                : "bg-muted text-muted-foreground hover:bg-muted/80"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Game Stats Bar */}
      {(gameMode === "quiz" || gameMode === "match") && (
        <div className="bg-card border border-border rounded-xl p-4 mb-6 flex items-center justify-between">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {gameMode === "quiz" && (
              <>
                <div>
                  <span className="text-muted-foreground text-sm">
                    {t.round}
                  </span>
                  <span className="ml-2 text-xl font-bold text-foreground">
                    {quizRound + 1}/{ROUNDS}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground text-sm">
                    {t.score}
                  </span>
                  <span className="ml-2 text-xl font-bold text-green-600">
                    {quizScore}
                  </span>
                </div>
                {quizStreak > 0 && (
                  <div className="px-3 py-1 whitespace-nowrap bg-orange-500/20 text-orange-700 dark:text-orange-400 rounded-full font-medium animate-bounce-in">
                    {t.streak} {quizStreak}
                  </div>
                )}
              </>
            )}
            {gameMode === "match" && (
              <>
                <div>
                  <span className="text-muted-foreground text-sm">
                    {t.moves}
                  </span>
                  <span className="ml-2 text-xl font-bold text-foreground">
                    {matchMoves}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground text-sm">
                    {t.pairs}
                  </span>
                  <span className="ml-2 text-xl font-bold text-green-600">
                    {matchCards.filter((c) => c.matched).length / 2}/{PAIRS}
                  </span>
                </div>
              </>
            )}
          </div>
          <button
            onClick={resetAll}
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            ✕ {t.exit}
          </button>
        </div>
      )}

      {/* Learn Mode */}
      {gameMode === "learn" && (
        <div className="animate-slide-up">
          <div className="bg-card border border-border rounded-2xl p-6 mb-6">
            <h2 className="text-xl font-bold text-foreground mb-2 flex items-center gap-2">
              <span>📚</span> {t.learnTitle}
            </h2>
            <p className="text-muted-foreground mb-4">{t.learnDesc}</p>

            {/* Feature Filter */}
            <div className="flex flex-wrap gap-2">
              {features.map(({ key, label, icon }) => (
                <button
                  key={key}
                  onClick={() => setSelectedFeature(key)}
                  aria-pressed={selectedFeature === key}
                  className={`px-4 py-2 rounded-full text-sm font-medium transition-all flex items-center gap-2 ${
                    selectedFeature === key
                      ? "bg-primary text-white"
                      : "bg-muted text-muted-foreground hover:bg-muted/80"
                  }`}
                >
                  <span>{icon}</span> {label}
                </button>
              ))}
            </div>
          </div>

          {/* Trees by Family */}
          <div className="space-y-8">
            {Object.entries(familyGroups).map(([family, familyTrees]) => (
              <div key={family} className="animate-slide-up">
                <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                  <span className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center text-primary">
                    🌿
                  </span>
                  {family}
                  <span className="text-sm text-muted-foreground font-normal">
                    ({familyTrees.length})
                  </span>
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {familyTrees.map((tree) => (
                    <button
                      key={tree.slug}
                      onClick={() => {
                        setSelectedLearnTree(tree);
                      }}
                      className={`group relative p-3 rounded-xl border-2 text-left transition-all ${
                        learnedTrees.has(tree.slug)
                          ? "border-green-500/50 bg-green-500/5"
                          : "border-border hover:border-primary/50 hover:bg-muted/50"
                      }`}
                    >
                      {learnedTrees.has(tree.slug) && (
                        <div className="absolute -top-2 -right-2 w-6 h-6 bg-green-500 rounded-full flex items-center justify-center text-white text-xs z-10">
                          ✓
                        </div>
                      )}
                      {tree.featuredImage && (
                        <div className="aspect-square relative rounded-lg overflow-hidden mb-2">
                          <Image
                            src={tree.featuredImage}
                            alt={tree.title}
                            fill
                            sizes="150px"
                            className="object-cover group-hover:scale-110 transition-transform"
                          />
                        </div>
                      )}
                      <div className="text-sm font-medium truncate">
                        {tree.title}
                      </div>
                      <div className="text-xs text-muted-foreground italic truncate">
                        {tree.scientificName}
                      </div>
                      <div className="text-xs text-primary mt-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {t.clickToLearn}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Progress */}
          <div className="mt-8 bg-card border border-border rounded-xl p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-muted-foreground">{t.treesLearned}</span>
              <span className="font-medium">
                {learnedTrees.size}/{trees.length}
              </span>
            </div>
            <ProgressBar
              value={(learnedTrees.size / trees.length) * 100}
              barClassName="bg-gradient-to-r from-green-500 to-emerald-500"
              label={t.treesLearnedProgressLabel}
            />
          </div>
        </div>
      )}

      {/* Quiz Mode */}
      {gameMode === "quiz" && currentQuizTree && (
        <div className="animate-slide-up">
          <div className="bg-card border border-border rounded-2xl p-6 mb-6">
            <h2 className="text-xl font-bold text-foreground mb-4 text-center">
              {t.whichTree}
            </h2>

            {currentQuizTree.featuredImage && (
              <div className="aspect-video relative rounded-xl overflow-hidden mb-6 max-w-2xl mx-auto shadow-lg">
                <Image
                  src={currentQuizTree.featuredImage}
                  alt={t.mysteryTreeAlt}
                  fill
                  sizes="(max-width: 768px) 100vw, 672px"
                  className="object-cover"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-4 max-w-2xl mx-auto">
              {quizOptions.map((option) => {
                const isCorrect = option.slug === currentQuizTree.slug;
                const showResult = showFeedback !== null;

                return (
                  <button
                    key={option.slug}
                    onClick={() => {
                      handleQuizAnswer(option);
                    }}
                    disabled={showFeedback !== null}
                    className={`p-4 rounded-xl border-2 text-left transition-all ${
                      showResult
                        ? isCorrect
                          ? "border-green-500 bg-green-500/10"
                          : "border-border opacity-50"
                        : "border-border hover:border-primary/50 hover:bg-muted/50"
                    }`}
                  >
                    <div className="font-medium">{option.title}</div>
                    <div className="text-sm text-muted-foreground italic">
                      {option.scientificName}
                    </div>
                  </button>
                );
              })}
            </div>

            <div role="status" className="max-w-2xl mx-auto">
              {showFeedback && (
                <div
                  className={`mt-6 p-4 rounded-xl border ${
                    showFeedback === "correct"
                      ? "border-green-500 bg-green-500/10"
                      : "border-red-500 bg-red-500/10"
                  }`}
                >
                  <p className="font-bold">
                    {showFeedback === "correct" ? `✓ ${t.correct}` : t.wrong}
                  </p>
                  <p>
                    {t.thisIs} <strong>{currentQuizTree.title}</strong> (
                    <em>{currentQuizTree.scientificName}</em>).
                  </p>
                </div>
              )}
            </div>
            {showFeedback && (
              <div className="max-w-2xl mx-auto mt-4">
                <button
                  onClick={nextRound}
                  className="w-full py-3 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors"
                >
                  {quizRound < ROUNDS - 1 ? t.nextQuestion : t.seeResults}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Match Game Mode */}
      {gameMode === "match" && (
        <div className="animate-slide-up">
          <div className="grid grid-cols-3 md:grid-cols-4 gap-4 max-w-3xl mx-auto">
            {matchCards.map((card) => (
              <button
                key={card.id}
                onClick={() => {
                  handleCardClick(card.id);
                }}
                disabled={card.matched || card.flipped}
                aria-label={
                  card.matched || card.flipped ? undefined : t.hiddenCard
                }
                className={`aspect-square rounded-xl border-2 transition-all transform ${
                  card.matched
                    ? "border-green-500 bg-green-500/10 scale-95"
                    : card.flipped
                      ? "border-primary bg-primary/10"
                      : "border-border bg-muted hover:border-primary/50"
                } ${!card.matched && !card.flipped ? "cursor-pointer" : ""}`}
              >
                {card.flipped || card.matched ? (
                  <div className="w-full h-full flex items-center justify-center p-2 animate-bounce-in">
                    {card.type === "image" && card.tree.featuredImage ? (
                      <div className="relative w-full h-full rounded-lg overflow-hidden">
                        <Image
                          src={card.tree.featuredImage}
                          alt={
                            card.matched ? card.tree.title : t.mysteryTreeAlt
                          }
                          fill
                          sizes="150px"
                          className="object-cover"
                        />
                      </div>
                    ) : (
                      <div className="text-center">
                        <div className="font-medium text-sm">
                          {card.tree.title}
                        </div>
                        <div className="text-xs text-muted-foreground italic mt-1">
                          {card.tree.scientificName}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <span className="text-4xl">🌳</span>
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Tree Detail Modal */}
      {selectedLearnTree && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          onClick={() => {
            setSelectedLearnTree(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="lesson-tree-name"
            className="bg-card rounded-2xl p-6 max-w-lg w-full max-h-[80vh] overflow-y-auto animate-bounce-in"
            onClick={(e) => {
              e.stopPropagation();
            }}
          >
            {selectedLearnTree.featuredImage && (
              <div className="aspect-video relative rounded-xl overflow-hidden mb-4">
                <Image
                  src={selectedLearnTree.featuredImage}
                  alt={selectedLearnTree.title}
                  fill
                  className="object-cover"
                />
              </div>
            )}
            <h3
              id="lesson-tree-name"
              className="text-2xl font-bold text-foreground mb-1"
            >
              {selectedLearnTree.title}
            </h3>
            <p className="text-muted-foreground italic mb-3">
              {selectedLearnTree.scientificName}
            </p>

            <div className="space-y-3 mb-4">
              <div className="flex items-center gap-2">
                <span className="text-lg">🌿</span>
                <span className="text-muted-foreground">{t.family}:</span>
                <span className="font-medium">{selectedLearnTree.family}</span>
              </div>
              {selectedLearnTree.maxHeight && (
                <div className="flex items-center gap-2">
                  <span className="text-lg">📏</span>
                  <span className="text-muted-foreground">{t.height}:</span>
                  <span className="font-medium">
                    {selectedLearnTree.maxHeight}
                  </span>
                </div>
              )}
              {selectedLearnTree.floweringSeason &&
                selectedLearnTree.floweringSeason.length > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="text-lg">🌸</span>
                    <span className="text-muted-foreground">
                      {t.flowering}:
                    </span>
                    <span className="font-medium">
                      {monthNames(selectedLearnTree.floweringSeason)}
                    </span>
                  </div>
                )}
              {selectedLearnTree.fruitingSeason &&
                selectedLearnTree.fruitingSeason.length > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="text-lg">🍎</span>
                    <span className="text-muted-foreground">{t.fruiting}:</span>
                    <span className="font-medium">
                      {monthNames(selectedLearnTree.fruitingSeason)}
                    </span>
                  </div>
                )}
              {selectedLearnTree.tags && selectedLearnTree.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {selectedLearnTree.tags
                    .filter((tag) => getTagDefinition(tag as TreeTag))
                    .map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-1 bg-muted rounded-full text-xs"
                      >
                        {getTagLabel(tag as TreeTag, locale)}
                      </span>
                    ))}
                </div>
              )}
            </div>

            <p className="text-sm text-muted-foreground mb-4">
              {selectedLearnTree.description}
            </p>

            <div className="flex gap-2">
              <Link
                href={`/trees/${selectedLearnTree.slug}`}
                className="flex-1 py-2 bg-primary text-white rounded-lg text-center hover:bg-primary/90 transition-colors"
                onClick={() => markLearned(selectedLearnTree.slug)}
              >
                {t.viewDetails}
              </Link>
              <button
                autoFocus
                onClick={() => {
                  markLearned(selectedLearnTree.slug);
                  setSelectedLearnTree(null);
                }}
                className="px-4 py-2 bg-muted text-foreground rounded-lg hover:bg-muted/80 transition-colors"
              >
                {t.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
