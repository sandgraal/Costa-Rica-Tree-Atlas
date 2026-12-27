"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@i18n/navigation";
import { getMonthLabel } from "@/lib/i18n";
import {
  climateElevation,
  foodCalendar,
  fruitMonths,
  mostUsefulQuestion,
  MONTH_KEYS,
  outlook,
  REGIONS,
  smallestPlanting,
  SPECIES_PER_MONTH,
  treesAt,
  type ForestTree,
  type Region,
} from "@/lib/living-forest";
import { MAX_ELEVATION, useLivingForest } from "@/lib/living-forest/store";
import type { Locale } from "@/types/tree";

const WARMING_STEPS = [0, 1, 2, 3];
const SPECIES_ON_INATURALIST =
  "https://www.inaturalist.org/observations?place_id=6924&taxon_name=";

interface Props {
  trees: ForestTree[];
  /** 0-11, in Costa Rica. */
  currentMonth: number;
}

export default function LivingForestClient({ trees, currentMonth }: Props) {
  const t = useTranslations("livingForest");
  const locale = useLocale() as Locale;
  const [month, setMonth] = useState(currentMonth);
  const [filter, setFilter] = useState("");
  const {
    region,
    elevation,
    warming,
    standing: standingSlugs,
    setRegion,
    setElevation,
    setWarming,
    toggleTree,
    clearTrees,
  } = useLivingForest();

  const here = useMemo(
    () => treesAt(trees, region, elevation),
    [trees, region, elevation]
  );
  // Trees you own stay counted even outside the band the atlas records.
  const standing = useMemo(
    () => trees.filter((tree) => standingSlugs.includes(tree.slug)),
    [trees, standingSlugs]
  );
  const calendar = useMemo(
    () => foodCalendar(standing.length > 0 ? standing : here),
    [standing, here]
  );
  const plan = useMemo(
    () =>
      smallestPlanting(
        standing,
        here.filter((tree) => outlook(tree, elevation, warming) !== "too-hot")
      ),
    [standing, here, elevation, warming]
  );
  const question = useMemo(
    () => mostUsefulQuestion(here, currentMonth),
    [here, currentMonth]
  );

  const monthName = (index: number, format: "short" | "full" = "full") =>
    getMonthLabel(MONTH_KEYS.at(index) ?? "january", locale, format);
  // Inside a sentence: "diciembre" in Spanish, "December" in English.
  const monthInText = (index: number) =>
    new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(
      Date.UTC(2026, index, 15)
    );
  const listOfMonths = (indexes: number[]) =>
    new Intl.ListFormat(locale).format(indexes.map(monthInText));
  const wasSeen = (tree: ForestTree, index: number) =>
    (tree.seen & (1 << index)) !== 0;

  const future = climateElevation(elevation, warming);
  const mostFood = Math.max(1, ...calendar.map((list) => list.length));
  const outgrown = [...standing, ...(standing.length > 0 ? [] : here)].filter(
    (tree) => outlook(tree, elevation, warming) === "too-hot"
  );
  const search = filter.trim().toLocaleLowerCase(locale);
  const choices = trees.filter(
    (tree) =>
      standingSlugs.includes(tree.slug) ||
      (search
        ? `${tree.title} ${tree.scientificName}`
            .toLocaleLowerCase(locale)
            .includes(search)
        : here.includes(tree))
  );
  const card = "scroll-mt-32 rounded-xl border border-border bg-card p-6";

  return (
    <div className="space-y-8">
      <section className={card} aria-labelledby="lf-place">
        <h2 id="lf-place" className="mb-4 text-xl font-semibold">
          {t("placeTitle")}
        </h2>
        <div className="grid gap-6 md:grid-cols-2">
          <label className="block">
            <span className="mb-2 block font-medium">{t("province")}</span>
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value as Region)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2"
            >
              {REGIONS.map((id) => (
                <option key={id} value={id}>
                  {t(`provinces.${id}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-2 block font-medium">
              {t("elevation", { metres: elevation })}
            </span>
            <input
              type="range"
              min={0}
              max={MAX_ELEVATION}
              step={50}
              value={elevation}
              onChange={(e) => setElevation(Number(e.target.value))}
              className="h-8 w-full accent-primary"
            />
          </label>
        </div>

        <details className="mt-6">
          <summary className="cursor-pointer py-1 font-medium">
            {t("standingTitle", { count: standing.length })}
          </summary>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("standingHelp")}
          </p>
          <div className="my-3 flex flex-wrap gap-3">
            <input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={t("searchPlaceholder")}
              aria-label={t("searchPlaceholder")}
              className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2"
            />
            {standing.length > 0 && (
              <button
                type="button"
                onClick={clearTrees}
                className="rounded-lg border border-border px-4 py-2 hover:bg-muted"
              >
                {t("clear")}
              </button>
            )}
          </div>
          <ul className="grid max-h-80 gap-1 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
            {choices.map((tree) => (
              <li key={tree.slug}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-muted">
                  <input
                    type="checkbox"
                    checked={standingSlugs.includes(tree.slug)}
                    onChange={() => toggleTree(tree.slug)}
                    className="h-5 w-5 shrink-0 accent-primary"
                  />
                  <span className="min-w-0">
                    {tree.title}{" "}
                    <i className="text-sm text-muted-foreground">
                      {tree.scientificName}
                    </i>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </details>
      </section>

      <section className={card} aria-labelledby="lf-calendar">
        <h2 id="lf-calendar" className="text-xl font-semibold">
          {standing.length > 0 ? t("calendarYours") : t("calendarPlace")}
        </h2>
        <p className="mb-4 mt-1 text-muted-foreground">{t("calendarHelp")}</p>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-12">
          {calendar.map((list, i) => {
            const seen = list.filter((tree) => wasSeen(tree, i)).length;
            return (
              <button
                key={MONTH_KEYS.at(i)}
                type="button"
                aria-pressed={month === i}
                aria-label={t("monthLabel", {
                  month: monthName(i),
                  count: list.length,
                  seen,
                })}
                onClick={() => setMonth(i)}
                className={`flex flex-col items-center rounded-lg border-2 p-2 ${
                  month === i ? "border-primary bg-muted" : "border-border"
                }`}
              >
                <span
                  className="flex h-24 w-6 flex-col justify-end"
                  aria-hidden="true"
                >
                  <span
                    className="rounded-t border-2 border-b-0 border-dashed border-primary"
                    style={{
                      height: `${((list.length - seen) / mostFood) * 100}%`,
                      display: list.length > seen ? undefined : "none",
                    }}
                  />
                  <span
                    className="bg-primary"
                    style={{ height: `${(seen / mostFood) * 100}%` }}
                  />
                </span>
                <span className="mt-2 text-sm">{monthName(i, "short")}</span>
                <span
                  className={`font-semibold ${list.length < SPECIES_PER_MONTH ? "text-destructive" : ""}`}
                >
                  {list.length === 0 ? t("nothing") : list.length}
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
          <span className="flex items-center gap-2">
            <span className="h-3 w-3 bg-primary" aria-hidden="true" />
            {t("legendSeen")}
          </span>
          <span className="flex items-center gap-2">
            <span
              className="h-3 w-3 border-2 border-dashed border-primary"
              aria-hidden="true"
            />
            {t("legendClaimed")}
          </span>
        </p>
        <div aria-live="polite" className="mt-4">
          <h3 className="font-semibold">
            {t("monthTitle", { month: monthInText(month) })}
          </h3>
          {calendar.at(month)?.length ? (
            <ul className="mt-2 flex flex-wrap gap-2">
              {calendar.at(month)?.map((tree) => (
                <li key={tree.slug}>
                  <Link
                    href={`/trees/${tree.slug}`}
                    className={`inline-block rounded-full border-2 border-primary px-3 py-1 text-sm hover:bg-muted ${
                      wasSeen(tree, month) ? "" : "border-dashed"
                    }`}
                  >
                    {tree.title}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2">{t("monthEmpty")}</p>
          )}
        </div>
      </section>

      <section className={card} aria-labelledby="lf-future">
        <h2 id="lf-future" className="text-xl font-semibold">
          {t("futureTitle")}
        </h2>
        <p className="mb-4 mt-1 text-muted-foreground">{t("futureHelp")}</p>
        <fieldset>
          <legend className="sr-only">{t("warming")}</legend>
          <div className="flex flex-wrap gap-2">
            {WARMING_STEPS.map((step) => (
              <label
                key={step}
                className="cursor-pointer rounded-lg border-2 border-border px-4 py-2 has-checked:border-primary has-checked:bg-muted has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
              >
                <input
                  type="radio"
                  name="lf-warming"
                  className="sr-only"
                  checked={warming === step}
                  onChange={() => setWarming(step)}
                />
                {step === 0 ? t("today") : t("degrees", { degrees: step })}
              </label>
            ))}
          </div>
        </fieldset>
        {warming > 0 && (
          <div aria-live="polite" className="mt-4 space-y-2">
            <p>
              {future >= 0
                ? t("futureLike", { elevation, future, degrees: warming })
                : t("futureBeyond", { elevation, degrees: warming })}
            </p>
            <p>
              {outgrown.length > 0
                ? t("futureLost", {
                    count: outgrown.length,
                    trees: new Intl.ListFormat(locale).format(
                      outgrown.map((tree) => tree.title)
                    ),
                  })
                : t("futureNoneLost")}
            </p>
          </div>
        )}
      </section>

      <section className={card} aria-labelledby="lf-plan">
        <h2 id="lf-plan" className="text-xl font-semibold">
          {t("planTitle")}
        </h2>
        <p className="mb-4 mt-1 text-muted-foreground">
          {plan.plant.length > 0
            ? t(plan.proven ? "planHelp" : "planHelpUnproven", {
                count: plan.plant.length,
                goal: SPECIES_PER_MONTH,
              })
            : t(plan.short.length > 0 ? "planStuck" : "planDone", {
                goal: SPECIES_PER_MONTH,
              })}
        </p>
        <ul className="grid gap-4 md:grid-cols-2">
          {plan.plant.map((tree) => {
            const months = MONTH_KEYS.map((_, i) => i);
            const seen = months.filter((i) => wasSeen(tree, i));
            const claimed = months.filter(
              (i) => fruitMonths(tree) & (1 << i) && !wasSeen(tree, i)
            );
            return (
              <li
                key={tree.slug}
                className="rounded-lg border border-border p-4"
              >
                <h3 className="font-semibold">
                  <Link
                    href={`/trees/${tree.slug}`}
                    className="text-primary underline"
                  >
                    {tree.title}
                  </Link>{" "}
                  <i className="font-normal text-muted-foreground">
                    {tree.scientificName}
                  </i>
                </h3>
                {seen.length > 0 && (
                  <p className="mt-2 text-sm">
                    {t("planSeen", { months: listOfMonths(seen) })}
                  </p>
                )}
                {claimed.length > 0 && (
                  <p className="mt-2 text-sm">
                    {t("planClaimed", { months: listOfMonths(claimed) })}
                  </p>
                )}
                <p className="mt-2 text-sm">
                  {t("planFeeds", {
                    animals: new Intl.ListFormat(locale).format(
                      tree.eaters.map((eater) => t(`eaters.${eater}`))
                    ),
                  })}
                </p>
                <button
                  type="button"
                  onClick={() => toggleTree(tree.slug)}
                  className="mt-3 rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted"
                >
                  {t("haveIt")}
                </button>
              </li>
            );
          })}
        </ul>
        {plan.short.length > 0 && (
          <p className="mt-4 font-medium">
            {t("short", {
              months: listOfMonths(plan.short),
              goal: SPECIES_PER_MONTH,
            })}
          </p>
        )}
      </section>

      {question && (
        <section className={card} aria-labelledby="lf-question">
          <h2 id="lf-question" className="text-xl font-semibold">
            {t("questionTitle")}
          </h2>
          <p className="mt-2 text-lg">
            {t("question", {
              tree: question.title,
              month: monthInText(currentMonth),
            })}
          </p>
          <p className="mt-2 text-muted-foreground">{t("questionWhy")}</p>
          <p className="mt-4 flex flex-wrap gap-4">
            <Link
              href={`/trees/${question.slug}`}
              className="text-primary underline"
            >
              {t("questionLearn")}
            </Link>
            <a
              href={`${SPECIES_ON_INATURALIST}${encodeURIComponent(question.scientificName)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline"
            >
              {t("questionRecord")}
            </a>
          </p>
        </section>
      )}
    </div>
  );
}
