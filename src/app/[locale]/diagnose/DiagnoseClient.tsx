"use client";

import { useEffect, useRef, useState } from "react";
import { Link } from "@i18n/navigation";
import { useTranslations } from "next-intl";
import {
  TREE_PARTS,
  type HealthCause,
  type HealthGuide,
  type TreePart,
  type Urgency,
} from "@/lib/tree-health/types";

const PARTS: Record<TreePart, { icon: string; label: string; desc: string }> = {
  leaves: { icon: "🍃", label: "leaves", desc: "categoryLeavesDesc" },
  bark: { icon: "🪵", label: "bark", desc: "categoryBarkDesc" },
  branches: { icon: "🌿", label: "branches", desc: "categoryBranchesDesc" },
  fruit: { icon: "🥭", label: "fruit", desc: "categoryFruitDesc" },
  roots: { icon: "🌱", label: "roots", desc: "categoryRootsDesc" },
  "whole-tree": {
    icon: "🌳",
    label: "wholeTree",
    desc: "categoryWholeTreeDesc",
  },
};

const URGENCY: Record<Urgency, { label: string; className: string }> = {
  danger: {
    label: "urgencyDanger",
    className:
      "bg-red-50 dark:bg-red-900/20 border-red-500 text-red-700 dark:text-red-300",
  },
  report: {
    label: "urgencyReport",
    className:
      "bg-red-50 dark:bg-red-900/20 border-red-500 text-red-700 dark:text-red-300",
  },
  act: {
    label: "urgencyAct",
    className:
      "bg-yellow-50 dark:bg-yellow-900/20 border-yellow-500 text-yellow-700 dark:text-yellow-300",
  },
  watch: {
    label: "urgencyWatch",
    className:
      "bg-green-50 dark:bg-green-900/20 border-green-500 text-green-700 dark:text-green-300",
  },
};

function CauseCard({ cause }: { cause: HealthCause }) {
  const t = useTranslations("diagnose");
  const urgency = URGENCY[cause.urgency];

  return (
    <li className="bg-card rounded-xl border border-border overflow-hidden">
      <p className={`px-6 py-2 border-b-2 font-semibold ${urgency.className}`}>
        {t(urgency.label)}
      </p>
      <div className="p-6 space-y-4">
        <h3 className="text-xl font-bold">{cause.name}</h3>
        {cause.hosts.length > 0 && (
          <p className="text-sm">
            <span className="text-muted-foreground">{t("knownIn")} </span>
            {cause.hosts.map(({ slug, name }, i) => (
              <span key={slug}>
                {i > 0 && ", "}
                <Link
                  href={`/trees/${slug}`}
                  className="text-primary underline hover:text-primary-dark"
                >
                  {name}
                </Link>
              </span>
            ))}
          </p>
        )}
        <div>
          <h4 className="text-sm font-semibold text-muted-foreground mb-1">
            {t("signs")}
          </h4>
          <p>{cause.signs}</p>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-muted-foreground mb-1">
            {t("action")}
          </h4>
          <p>{cause.action}</p>
        </div>
        <p className="text-sm text-muted-foreground">
          {t("sources")}{" "}
          {cause.sources.map(({ title, url }, i) => (
            <span key={url}>
              {i > 0 && "; "}
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-primary"
              >
                {title}
              </a>
            </span>
          ))}
        </p>
      </div>
    </li>
  );
}

export default function DiagnoseClient({ guide }: { guide: HealthGuide }) {
  const t = useTranslations("diagnose");
  const [part, setPart] = useState<TreePart | null>(null);
  const [symptomId, setSymptomId] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // eslint-disable-next-line security/detect-object-injection -- `part` is a strict `TreePart` union from controlled UI state.
  const symptoms = part ? guide[part] : [];
  const symptom = symptoms.find(({ id }) => id === symptomId);

  // The clicked button is gone after each step: move focus to the new heading.
  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [part, symptomId]);

  const go = (nextPart: TreePart | null, nextSymptom: string | null) => {
    moved.current = true;
    setPart(nextPart);
    setSymptomId(nextSymptom);
  };

  const headingClass = "text-2xl font-semibold text-center mb-6 outline-none";

  return (
    <div className="min-h-screen py-12 px-4">
      <div className="container mx-auto max-w-4xl">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-primary-dark dark:text-primary-light mb-4">
            {t("title")}
          </h1>
          <p className="text-xl text-muted-foreground">{t("subtitle")}</p>
        </div>

        {part && (
          <button
            type="button"
            onClick={() => {
              go(symptom ? part : null, null);
            }}
            className="mb-6 py-1 text-primary hover:text-primary-dark"
          >
            {t("back")}
          </button>
        )}

        {!part && (
          <section>
            <h2 ref={heading} tabIndex={-1} className={headingClass}>
              {t("selectCategory")}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {TREE_PARTS.map((id) => {
                // eslint-disable-next-line security/detect-object-injection -- `id` comes from the TREE_PARTS constant.
                const { icon, label, desc } = PARTS[id];
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      go(id, null);
                    }}
                    className="p-6 bg-card rounded-xl border-2 border-border hover:border-primary transition-all text-left group"
                  >
                    <div className="text-4xl mb-3" aria-hidden="true">
                      {icon}
                    </div>
                    <h3 className="text-xl font-semibold mb-2 group-hover:text-primary">
                      {t(label)}
                    </h3>
                    <p className="text-sm text-muted-foreground">{t(desc)}</p>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {part && !symptom && (
          <section>
            <h2 ref={heading} tabIndex={-1} className={headingClass}>
              {t("selectSymptom")}
            </h2>
            <div className="space-y-3">
              {symptoms.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    go(part, id);
                  }}
                  className="w-full p-4 bg-card rounded-lg border-2 border-border hover:border-primary transition-all text-left font-medium"
                >
                  {label}
                </button>
              ))}
            </div>
          </section>
        )}

        {symptom && (
          <section>
            <h2 ref={heading} tabIndex={-1} className={headingClass}>
              {symptom.label}
            </h2>
            {symptom.causes.length > 0 ? (
              <>
                <p className="mb-6 text-center">{t("possibleCauses")}</p>
                <ul className="space-y-6">
                  {symptom.causes.map((cause) => (
                    <CauseCard key={cause.id} cause={cause} />
                  ))}
                </ul>
              </>
            ) : (
              <p className="p-6 bg-card rounded-xl border border-border">
                {t("notKnown")}
              </p>
            )}

            <div className="mt-6 p-6 bg-muted rounded-lg space-y-2">
              <h3 className="font-semibold">{t("reportTitle")}</h3>
              <p>{t("reportText")}</p>
              <p>
                <a
                  href="https://www.sfe.go.cr/SitePages/Contactenos.aspx"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary underline hover:text-primary-dark"
                >
                  {t("reportLink")}
                </a>
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                go(null, null);
              }}
              className="mt-6 w-full px-6 py-3 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors"
            >
              {t("restart")}
            </button>
          </section>
        )}

        <p className="mt-6 p-4 text-sm bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-500 rounded-lg text-yellow-700 dark:text-yellow-300">
          <span aria-hidden="true">⚠️ </span>
          {t("disclaimer")}
        </p>
        <p className="mt-6 text-center">
          <Link
            href="/trees"
            className="text-primary hover:text-primary-dark underline"
          >
            {t("exploreTrees")}
          </Link>
        </p>
      </div>
    </div>
  );
}
