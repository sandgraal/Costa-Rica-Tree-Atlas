"use client";
/* eslint-disable security/detect-object-injection -- map-game uses constrained region/locale lookup tables */

import { useState, useEffect } from "react";
import { useTranslations, useLocale } from "next-intl";
import { Link } from "@i18n/navigation";
import { ProgressBar } from "@/components/ProgressBar";
import Image from "next/image";
import { COUNTRY_OUTLINE, MAP_VIEWBOX, PROVINCES } from "@/lib/geo";
import {
  buildMapGame,
  getTreesOfProvince,
  type MapGameQuestion,
  type MapGameTree,
} from "@/lib/education/map-game";
import type { Province } from "@/types/tree";

interface MapGameClientProps {
  trees: MapGameTree[];
}

const COLORS: Record<Province, string> = {
  guanacaste: "#f59e0b",
  alajuela: "#8b5cf6",
  heredia: "#ec4899",
  "san-jose": "#22c55e",
  cartago: "#64748b",
  limon: "#0ea5e9",
  puntarenas: "#14b8a6",
};

const PROVINCE_LIST = Object.values(PROVINCES);

const MAP_GAME_STORAGE_KEY = "costa-rica-tree-atlas-map-game";

export default function MapGameClient({ trees }: MapGameClientProps) {
  const t = useTranslations("mapGame");
  const locale = useLocale() as "en" | "es";
  const [gameMode, setGameMode] = useState<"learn" | "quiz" | "results">(
    "learn"
  );
  const [selectedRegion, setSelectedRegion] = useState<Province | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [questions, setQuestions] = useState<MapGameQuestion[]>([]);
  const [correctCount, setCorrectCount] = useState(0);
  const [isNewHighScore, setIsNewHighScore] = useState(false);
  const [selectedAnswer, setSelectedAnswer] = useState<Province | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [highScore, setHighScore] = useState(0);
  const [totalGames, setTotalGames] = useState(0);

  // Load high score
  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const saved = localStorage.getItem(MAP_GAME_STORAGE_KEY);
      if (saved) {
        const data = JSON.parse(saved);
        setHighScore(data.highScore || 0);
        setTotalGames(data.totalGames || 0);
      }
    } catch (e) {
      console.error("Failed to parse map game data:", e);
    }
  }, []);

  const startQuiz = () => {
    setQuestions(buildMapGame(trees));
    setCorrectCount(0);
    setCurrentQuestion(0);
    setScore(0);
    setStreak(0);
    setSelectedAnswer(null);
    setShowFeedback(false);
    setGameMode("quiz");
  };

  const handleAnswer = (province: Province) => {
    if (showFeedback) return;

    setSelectedAnswer(province);
    setShowFeedback(true);

    const isCorrect = province === questions[currentQuestion].answer;
    if (isCorrect) {
      const points = 10 * (streak + 1);
      setScore((prev) => prev + points);
      setStreak((prev) => prev + 1);
      setCorrectCount((prev) => prev + 1);
    } else {
      setStreak(0);
    }
  };

  const nextQuestion = () => {
    if (currentQuestion < questions.length - 1) {
      setCurrentQuestion((prev) => prev + 1);
      setSelectedAnswer(null);
      setShowFeedback(false);
    } else {
      // Quiz complete
      const finalScore = score;
      setIsNewHighScore(finalScore > highScore);
      if (finalScore > highScore) {
        setHighScore(finalScore);
      }
      setTotalGames((prev) => prev + 1);
      try {
        localStorage.setItem(
          MAP_GAME_STORAGE_KEY,
          JSON.stringify({
            highScore: Math.max(finalScore, highScore),
            totalGames: totalGames + 1,
          })
        );
      } catch (e) {
        console.error("Failed to save game data:", e);
      }
      setGameMode("results");
    }
  };

  // Learn Mode
  if (gameMode === "learn") {
    return (
      <div className="py-8 px-4 min-h-screen bg-gradient-to-b from-blue-50 to-green-50 dark:from-gray-900 dark:to-gray-800">
        <div className="container mx-auto max-w-5xl">
          <Link
            href="/education"
            className="text-muted-foreground hover:text-primary text-sm mb-6 inline-block"
          >
            {t("backToEducation")}
          </Link>

          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-primary flex items-center justify-center gap-3">
              <span>🗺️</span> {t("title")}
            </h1>
            <p className="text-muted-foreground mt-2">{t("subtitle")}</p>
          </div>

          {/* Stats */}
          <div className="flex justify-center gap-6 mb-8">
            <div className="bg-card rounded-xl px-6 py-3 border border-border text-center">
              <div className="text-2xl font-bold text-yellow-600">
                {highScore}
              </div>
              <div className="text-xs text-muted-foreground">
                {t("highScore")}
              </div>
            </div>
            <div className="bg-card rounded-xl px-6 py-3 border border-border text-center">
              <div className="text-2xl font-bold text-blue-600">
                {totalGames}
              </div>
              <div className="text-xs text-muted-foreground">
                {t("gamesPlayed")}
              </div>
            </div>
          </div>

          {/* Mode Buttons */}
          <div className="flex justify-center gap-4 mb-8">
            <button
              className="px-6 py-3 bg-primary text-primary-foreground rounded-xl font-semibold"
              disabled
            >
              {t("learnMode")}
            </button>
            <button
              onClick={startQuiz}
              className="px-6 py-3 bg-green-600 text-white rounded-xl font-semibold hover:bg-green-700 transition-colors"
            >
              {t("quizMode")}
            </button>
          </div>

          {/* Map SVG */}
          <div className="bg-card rounded-2xl border border-border p-6 mb-6">
            <p className="text-center text-muted-foreground mb-4">
              {t("selectRegion")}
            </p>
            <svg
              viewBox={MAP_VIEWBOX}
              className="w-full max-w-lg mx-auto drop-shadow-md"
              aria-hidden="true"
            >
              <path
                d={COUNTRY_OUTLINE}
                fill="#e5e7eb"
                stroke="#9ca3af"
                strokeWidth="2"
              />
              {PROVINCE_LIST.map(({ id, path }) => (
                <path
                  key={id}
                  d={path}
                  fill={COLORS[id]}
                  fillOpacity={selectedRegion === id ? 1 : 0.4}
                  stroke={COLORS[id]}
                  strokeWidth="2"
                  className="cursor-pointer transition-all hover:opacity-80"
                  onClick={() => {
                    setSelectedRegion(id);
                  }}
                />
              ))}
            </svg>

            {/* Legend */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mt-6">
              {PROVINCE_LIST.map(({ id, name }) => (
                <button
                  key={id}
                  onClick={() => setSelectedRegion(id)}
                  aria-pressed={selectedRegion === id}
                  className={`flex items-center gap-2 p-2 rounded-lg transition-colors ${
                    selectedRegion === id
                      ? "bg-primary/10 border-2 border-primary"
                      : "hover:bg-muted"
                  }`}
                >
                  <div
                    className="w-4 h-4 rounded-full"
                    style={{ backgroundColor: COLORS[id] }}
                  />
                  <span className="text-sm">{name[locale]}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Selected Region Info */}
          {selectedRegion && (
            <div className="bg-card rounded-2xl border border-border p-6 animate-in slide-in-from-bottom-4">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h2 className="text-2xl font-bold">
                    {PROVINCES[selectedRegion].name[locale]}
                  </h2>
                </div>
                <div
                  className="w-8 h-8 rounded-full"
                  style={{ backgroundColor: COLORS[selectedRegion] }}
                />
              </div>

              <div className="bg-muted/50 rounded-xl p-4 mb-4">
                <div className="text-sm text-muted-foreground">
                  {t("climate")}
                </div>
                <div className="font-medium">
                  {PROVINCES[selectedRegion].climate[locale]}
                </div>
              </div>

              <div>
                <h3 className="font-semibold mb-3">{t("commonTrees")}:</h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {getTreesOfProvince(trees, selectedRegion)
                    .slice(0, 6)
                    .map((tree) => (
                      <Link
                        key={tree.slug}
                        href={`/trees/${tree.slug}`}
                        className="flex items-center gap-2 p-2 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                      >
                        {tree.featuredImage && (
                          <div className="w-10 h-10 relative rounded overflow-hidden shrink-0">
                            <Image
                              src={tree.featuredImage}
                              alt={tree.title}
                              fill
                              className="object-cover"
                              sizes="40px"
                            />
                          </div>
                        )}
                        <span className="text-sm truncate">{tree.title}</span>
                      </Link>
                    ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Quiz Mode
  if (gameMode === "quiz" && questions.length > 0) {
    const currentQ = questions[currentQuestion];
    const isCorrect = selectedAnswer === currentQ.answer;

    return (
      <div className="py-8 px-4 min-h-screen bg-gradient-to-b from-green-50 to-blue-50 dark:from-gray-900 dark:to-gray-800">
        <div className="container mx-auto max-w-3xl">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div className="text-sm text-muted-foreground">
              {t("question")} {currentQuestion + 1}/{questions.length}
            </div>
            <div className="flex items-center gap-4">
              <div className="bg-yellow-500/20 text-yellow-700 px-3 py-1 rounded-full text-sm font-medium">
                {t("score")}: {score}
              </div>
              {streak > 0 && (
                <div className="bg-orange-500/20 text-orange-700 px-3 py-1 rounded-full text-sm font-medium">
                  {t("streak")} {streak}
                </div>
              )}
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mb-8">
            <ProgressBar
              value={((currentQuestion + 1) / questions.length) * 100}
              barClassName="bg-gradient-to-r from-green-500 to-emerald-500"
              label={t("quizProgress")}
            />
          </div>

          {/* Question */}
          <div className="bg-card rounded-2xl border border-border p-6 mb-6">
            <h2 className="text-xl font-bold text-center mb-6">
              {t("whereGrows")}
            </h2>

            {/* Tree Card */}
            <div className="bg-muted/50 rounded-xl p-4 mb-6 flex items-center gap-4">
              {currentQ.tree.featuredImage && (
                <div className="w-20 h-20 relative rounded-xl overflow-hidden shrink-0">
                  <Image
                    src={currentQ.tree.featuredImage}
                    alt={currentQ.tree.title}
                    fill
                    className="object-cover"
                    sizes="80px"
                  />
                </div>
              )}
              <div>
                <h3 className="text-lg font-bold">{currentQ.tree.title}</h3>
                <p className="text-sm text-muted-foreground italic">
                  {currentQ.tree.scientificName}
                </p>
              </div>
            </div>

            {/* Options */}
            <div className="grid grid-cols-2 gap-3">
              {currentQ.options.map((province) => {
                const isSelected = selectedAnswer === province;
                const isCorrectAnswer = province === currentQ.answer;

                return (
                  <button
                    key={province}
                    onClick={() => {
                      handleAnswer(province);
                    }}
                    disabled={showFeedback}
                    className={`p-4 rounded-xl border-2 transition-all text-left ${
                      showFeedback
                        ? isCorrectAnswer
                          ? "border-green-500 bg-green-500/10"
                          : isSelected
                            ? "border-red-500 bg-red-500/10"
                            : "border-border opacity-50"
                        : isSelected
                          ? "border-primary bg-primary/10"
                          : "border-border hover:border-primary/50"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div>
                        <div className="font-medium">
                          {PROVINCES[province].name[locale]}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {PROVINCES[province].climate[locale]}
                        </div>
                      </div>
                      {showFeedback && isCorrectAnswer && (
                        <span className="ml-auto text-green-500">✓</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Feedback: one province of several is asked for */}
            {showFeedback && (
              <div
                className={`mt-6 p-4 rounded-xl ${
                  isCorrect
                    ? "bg-green-500/10 border border-green-500/30"
                    : "bg-red-500/10 border border-red-500/30"
                }`}
              >
                <div className="font-bold mb-1">
                  {isCorrect ? t("correct") : t("incorrect")}
                </div>
                {!isCorrect && (
                  <p className="text-sm">
                    {t("theCorrectAnswer")}:{" "}
                    <strong>{PROVINCES[currentQ.answer].name[locale]}</strong>
                  </p>
                )}
                <p className="text-sm">
                  {t("allProvinces")}{" "}
                  {currentQ.tree.provinces
                    .map((province) => PROVINCES[province].name[locale])
                    .join(", ")}
                </p>
              </div>
            )}
          </div>

          {/* Next Button */}
          {showFeedback && (
            <button
              onClick={nextQuestion}
              className="w-full py-4 bg-primary text-primary-foreground rounded-xl font-semibold hover:bg-primary/90 transition-colors"
            >
              {currentQuestion < questions.length - 1
                ? t("nextQuestion")
                : t("seeResults")}
            </button>
          )}
        </div>
      </div>
    );
  }

  // Results
  if (gameMode === "results") {
    return (
      <div className="py-12 px-4 min-h-screen bg-gradient-to-b from-yellow-50 to-green-50 dark:from-gray-900 dark:to-gray-800">
        <div className="container mx-auto max-w-md text-center">
          <div className="text-6xl mb-6">
            {score >= 80 ? "🏆" : score >= 50 ? "🎉" : "💪"}
          </div>
          <h1 className="text-3xl font-bold mb-2">{t("quizComplete")}</h1>

          {isNewHighScore && score > 0 && (
            <div className="text-yellow-600 font-bold text-xl mb-4">
              {t("newHighScore")}
            </div>
          )}

          <div className="bg-card rounded-2xl border border-border p-8 mb-6">
            <div className="text-5xl font-bold text-primary mb-2">{score}</div>
            <div className="text-muted-foreground">{t("points")}</div>

            <div className="grid grid-cols-2 gap-4 mt-6">
              <div className="bg-muted/50 rounded-xl p-4">
                <div className="text-2xl font-bold">
                  {correctCount}/{questions.length}
                </div>
                <div className="text-xs text-muted-foreground">
                  {t("correctCount")}
                </div>
              </div>
              <div className="bg-muted/50 rounded-xl p-4">
                <div className="text-2xl font-bold">{highScore}</div>
                <div className="text-xs text-muted-foreground">
                  {t("highScore")}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <button
              onClick={startQuiz}
              className="w-full py-3 bg-primary text-primary-foreground rounded-xl font-semibold hover:bg-primary/90 transition-colors"
            >
              {t("playAgain")}
            </button>
            <button
              onClick={() => {
                setGameMode("learn");
              }}
              className="w-full py-3 bg-muted text-foreground rounded-xl font-semibold hover:bg-muted/80 transition-colors"
            >
              {t("backToLearn")}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
