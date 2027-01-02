"use client";
/* eslint-disable security/detect-object-injection -- wizard uses enum-like options and controlled answer maps. */

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@i18n/navigation";
import { ProgressBar } from "@/components/ProgressBar";
import Image from "next/image";
import {
  recommendTrees,
  type WizardAnswers,
  type WizardTree,
} from "@/lib/trees/recommend";
import type { Purpose } from "@/lib/trees/traits";

interface Tree extends WizardTree {
  scientificName: string;
  featuredImage?: string;
  description: string;
}

interface WizardClientProps {
  trees: Tree[];
}

const STEPS = 5;

const PURPOSE_LABELS: Partial<Record<Purpose, string>> = {
  shade: "purposeShade",
  fruit: "purposeFruit",
  ornamental: "purposeOrnamental",
  hedge: "purposePrivacy",
  wildlife: "purposeWildlife",
  timber: "purposeTimber",
  windbreak: "purposeWindbreak",
  soil: "purposeSoil",
};

export default function WizardClient({ trees }: WizardClientProps) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<WizardAnswers>({});
  const recommendations = step === STEPS ? recommendTrees(trees, answers) : [];

  const t = useTranslations("wizard");

  const handleAnswer = (key: keyof WizardAnswers, value: unknown) => {
    setAnswers((prev) => ({ ...prev, [key]: value }));
  };

  const handleMultiSelect = (key: keyof WizardAnswers, value: string) => {
    setAnswers((prev) => {
      const current = (prev[key] as string[]) || [];
      // "No concerns" and a concern cannot both be chosen.
      const newValue = current.includes(value)
        ? current.filter((v) => v !== value)
        : value === "none"
          ? [value]
          : [...current.filter((v) => v !== "none"), value];
      return { ...prev, [key]: newValue.length > 0 ? newValue : undefined };
    });
  };

  const steps = [
    // Step 0: Space
    <div key="space" className="space-y-4">
      <h2 className="text-2xl font-semibold mb-6 text-center">
        {t("spaceQuestion")}
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          {
            id: "small",
            label: t("spaceSmall"),
            desc: t("spaceSmallDesc"),
            icon: "🪴",
          },
          {
            id: "medium",
            label: t("spaceMedium"),
            desc: t("spaceMediumDesc"),
            icon: "🌳",
          },
          {
            id: "large",
            label: t("spaceLarge"),
            desc: t("spaceLargeDesc"),
            icon: "🌲",
          },
          {
            id: "very-large",
            label: t("spaceVeryLarge"),
            desc: t("spaceVeryLargeDesc"),
            icon: "🌴",
          },
        ].map((option) => (
          <button
            key={option.id}
            onClick={() => {
              handleAnswer("space", option.id);
              setStep(1);
            }}
            aria-pressed={answers.space === option.id}
            className={`p-6 rounded-xl border-2 transition-all text-left ${
              answers.space === option.id
                ? "border-primary bg-primary/10"
                : "border-border hover:border-primary/50"
            }`}
          >
            <div className="text-4xl mb-2">{option.icon}</div>
            <h3 className="text-lg font-semibold mb-1">{option.label}</h3>
            <p className="text-sm text-muted-foreground">{option.desc}</p>
          </button>
        ))}
      </div>
    </div>,

    // Step 1: Sunlight
    <div key="sunlight" className="space-y-4">
      <h2 className="text-2xl font-semibold mb-6 text-center">
        {t("sunlightQuestion")}
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            id: "full-sun",
            label: t("fullSun"),
            desc: t("fullSunDesc"),
            icon: "☀️",
          },
          {
            id: "partial-shade",
            label: t("partialShade"),
            desc: t("partialShadeDesc"),
            icon: "⛅",
          },
          {
            id: "shade-tolerant",
            label: t("shadeTolerant"),
            desc: t("shadeDesc"),
            icon: "🌥️",
          },
        ].map((option) => (
          <button
            key={option.id}
            onClick={() => {
              handleAnswer("sunlight", option.id);
              setStep(2);
            }}
            aria-pressed={answers.sunlight === option.id}
            className={`p-6 rounded-xl border-2 transition-all text-left ${
              answers.sunlight === option.id
                ? "border-primary bg-primary/10"
                : "border-border hover:border-primary/50"
            }`}
          >
            <div className="text-4xl mb-2">{option.icon}</div>
            <h3 className="text-lg font-semibold mb-1">{option.label}</h3>
            <p className="text-sm text-muted-foreground">{option.desc}</p>
          </button>
        ))}
      </div>
    </div>,

    // Step 2: Purpose
    <div key="purpose" className="space-y-4">
      <h2 className="text-2xl font-semibold mb-6 text-center">
        {t("purposeQuestion")}
      </h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { id: "shade", label: t("purposeShade"), icon: "☂️" },
          { id: "fruit", label: t("purposeFruit"), icon: "🍎" },
          { id: "ornamental", label: t("purposeOrnamental"), icon: "🌸" },
          { id: "hedge", label: t("purposePrivacy"), icon: "🚪" },
          { id: "wildlife", label: t("purposeWildlife"), icon: "🦜" },
          { id: "timber", label: t("purposeTimber"), icon: "🪵" },
          { id: "windbreak", label: t("purposeWindbreak"), icon: "💨" },
          { id: "soil", label: t("purposeSoil"), icon: "🌱" },
        ].map((option) => (
          <button
            key={option.id}
            onClick={() => {
              handleMultiSelect("purpose", option.id);
            }}
            aria-pressed={(answers.purpose || []).includes(option.id)}
            className={`p-4 rounded-lg border-2 transition-all text-center ${
              (answers.purpose || []).includes(option.id)
                ? "border-primary bg-primary/10"
                : "border-border hover:border-primary/50"
            }`}
          >
            <div className="text-3xl mb-1">{option.icon}</div>
            <p className="text-sm font-medium">{option.label}</p>
          </button>
        ))}
      </div>
      <button
        onClick={() => {
          setStep(3);
        }}
        disabled={!answers.purpose || answers.purpose.length === 0}
        className="w-full px-6 py-3 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {t("next")}
      </button>
    </div>,

    // Step 3: Safety
    <div key="safety" className="space-y-4">
      <h2 className="text-2xl font-semibold mb-6 text-center">
        {t("safetyQuestion")}
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {[
          { id: "children", label: t("safetyChildren"), icon: "👶" },
          { id: "pets", label: t("safetyPets"), icon: "🐕" },
          { id: "non-toxic", label: t("safetyNonToxic"), icon: "✅" },
          { id: "low-risk", label: t("safetyLowRisk"), icon: "🛡️" },
          { id: "none", label: t("safetyNone"), icon: "🤷" },
        ].map((option) => (
          <button
            key={option.id}
            onClick={() => {
              handleMultiSelect("safety", option.id);
            }}
            aria-pressed={(answers.safety || []).includes(option.id)}
            className={`p-4 rounded-lg border-2 transition-all text-left ${
              (answers.safety || []).includes(option.id)
                ? "border-primary bg-primary/10"
                : "border-border hover:border-primary/50"
            }`}
          >
            <span className="text-2xl mr-3">{option.icon}</span>
            <span className="font-medium">{option.label}</span>
          </button>
        ))}
      </div>
      <button
        onClick={() => {
          setStep(4);
        }}
        className="w-full px-6 py-3 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors"
      >
        {t("next")}
      </button>
    </div>,

    // Step 4: Growth Speed
    <div key="growth" className="space-y-4">
      <h2 className="text-2xl font-semibold mb-6 text-center">
        {t("growthQuestion")}
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            id: "slow",
            label: t("growthSlow"),
            desc: t("growthSlowDesc"),
            icon: "🐌",
          },
          {
            id: "moderate",
            label: t("growthModerate"),
            desc: t("growthModerateDesc"),
            icon: "🚶",
          },
          {
            id: "fast",
            label: t("growthFast"),
            desc: t("growthFastDesc"),
            icon: "🚀",
          },
        ].map((option) => (
          <button
            key={option.id}
            onClick={() => {
              handleAnswer("growthSpeed", option.id);
              setStep(STEPS);
            }}
            aria-pressed={answers.growthSpeed === option.id}
            className={`p-6 rounded-xl border-2 transition-all text-left ${
              answers.growthSpeed === option.id
                ? "border-primary bg-primary/10"
                : "border-border hover:border-primary/50"
            }`}
          >
            <div className="text-4xl mb-2">{option.icon}</div>
            <h3 className="text-lg font-semibold mb-1">{option.label}</h3>
            <p className="text-sm text-muted-foreground">{option.desc}</p>
          </button>
        ))}
      </div>
    </div>,
  ];

  if (step === STEPS) {
    // Results page
    return (
      <div className="min-h-screen py-12 px-4">
        <div className="container mx-auto max-w-6xl">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-primary-dark dark:text-primary-light mb-4">
              {t("resultsTitle")}
            </h1>
            <p className="text-xl text-muted-foreground">
              {t("resultsSubtitle")}
            </p>
          </div>

          {recommendations.length === 0 ? (
            <div className="text-center p-8">
              <p className="text-lg text-muted-foreground mb-6">
                {t("resultsNone")}
              </p>
              <button
                onClick={() => setStep(STEPS - 1)}
                className="m-2 px-6 py-3 border-2 border-border rounded-lg hover:border-primary transition-colors"
              >
                {t("changeAnswers")}
              </button>
              <button
                onClick={() => {
                  setStep(0);
                  setAnswers({});
                }}
                className="m-2 px-6 py-3 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors"
              >
                {t("restart")}
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
                {recommendations.map(
                  ({ tree, purposes, lightKnown, growthMatches }) => (
                    <div
                      key={tree.slug}
                      className="bg-card rounded-xl border border-border overflow-hidden hover:border-primary transition-all"
                    >
                      {tree.featuredImage && (
                        <div className="relative w-full h-48 bg-muted">
                          <Image
                            src={tree.featuredImage}
                            alt={tree.title}
                            fill
                            className="object-cover"
                            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                          />
                        </div>
                      )}
                      <div className="p-6">
                        <h3 className="text-xl font-semibold mb-1">
                          {tree.title}
                        </h3>
                        <p className="text-sm italic text-muted-foreground mb-3">
                          {tree.scientificName}
                        </p>
                        <p className="text-sm mb-4 line-clamp-2">
                          {tree.description}
                        </p>
                        <h4 className="text-sm font-semibold">
                          {t("whyRecommended")}
                        </h4>
                        <ul className="mb-4 list-disc pl-5 text-sm text-muted-foreground">
                          <li>
                            {tree.height === undefined
                              ? t("heightUnknown")
                              : t("heightUpTo", { meters: tree.height })}
                          </li>
                          <li>
                            {purposes
                              .map((p) =>
                                t(PURPOSE_LABELS[p] ?? "purposeShade")
                              )
                              .join(", ")}
                          </li>
                          {growthMatches && <li>{t("growthMatch")}</li>}
                          {!lightKnown && <li>{t("lightUnknown")}</li>}
                        </ul>
                        <Link
                          href={`/trees/${tree.slug}`}
                          className="inline-block px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors text-sm"
                        >
                          {t("viewProfile")} →
                        </Link>
                      </div>
                    </div>
                  )
                )}
              </div>

              <div className="text-center">
                <button
                  onClick={() => setStep(STEPS - 1)}
                  className="m-2 px-6 py-3 border-2 border-border rounded-lg hover:border-primary transition-colors"
                >
                  {t("changeAnswers")}
                </button>
                <button
                  onClick={() => {
                    setStep(0);
                    setAnswers({});
                  }}
                  className="m-2 px-6 py-3 border-2 border-border rounded-lg hover:border-primary transition-colors"
                >
                  {t("restart")}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-12 px-4">
      <div className="container mx-auto max-w-4xl">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-primary-dark dark:text-primary-light mb-4">
            {t("title")}
          </h1>
          <p className="text-xl text-muted-foreground mb-4">{t("subtitle")}</p>

          {/* Progress */}
          <div className="flex items-center justify-center gap-2 mb-6">
            <span className="text-sm text-muted-foreground">
              {t("step")} {step + 1} {t("of")} {STEPS}
            </span>
          </div>
          <div className="w-full max-w-md mx-auto">
            <ProgressBar
              value={((step + 1) / STEPS) * 100}
              barClassName="bg-primary"
              label={t("progressBarLabel")}
            />
          </div>
        </div>

        {/* Step content */}
        <div className="bg-card rounded-xl border border-border p-8">
          {step > 0 && (
            <button
              onClick={() => {
                setStep(step - 1);
              }}
              className="mb-6 text-primary hover:text-primary-dark"
            >
              {t("back")}
            </button>
          )}
          {steps[step]}
        </div>

        <div className="mt-6 text-center">
          <Link
            href="/trees"
            className="text-primary hover:text-primary-dark underline"
          >
            ← {t("browseAllTrees")}
          </Link>
        </div>
      </div>
    </div>
  );
}
