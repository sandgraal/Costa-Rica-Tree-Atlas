import { fireEvent, render, screen } from "@testing-library/react";
import { allTrees } from "contentlayer/generated";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import DiagnoseClient from "@/app/[locale]/diagnose/DiagnoseClient";
import { getHealthGuide } from "@/lib/tree-health/guide";
import { TREE_PARTS, URGENCIES } from "@/lib/tree-health/types";
import en from "../messages/en.json";
import es from "../messages/es.json";
import data from "../reports/tree-health.json";

vi.mock("@i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

const LOCALES = ["es", "en"] as const;
const messages = { es, en };

const guideIn = (locale: "es" | "en") =>
  getHealthGuide(
    locale,
    new Map(
      allTrees
        .filter((tree) => tree.locale === locale)
        .map((tree) => [tree.slug, tree.title])
    )
  );

describe("tree health data", () => {
  it("gives every cause both languages, a known urgency and a source", () => {
    for (const [id, cause] of Object.entries(data.causes)) {
      expect(URGENCIES, id).toContain(cause.urgency);
      expect(cause.sources.length, id).toBeGreaterThan(0);
      for (const text of [cause.name, cause.signs, cause.action]) {
        expect(text.es, id).toBeTruthy();
        expect(text.en, id).toBeTruthy();
      }
    }
  });

  it("keeps a quote and a secure link for every source", () => {
    for (const [id, source] of Object.entries(data.sources)) {
      expect(source.quote, id).toBeTruthy();
      expect(source.url, id).toMatch(/^https:\/\//);
    }
  });

  it("uses every cause and source, and no repeated sign in one part", () => {
    const symptoms = Object.values(data.symptoms).flat();
    expect(new Set(symptoms.flatMap(({ causes }) => causes))).toEqual(
      new Set(Object.keys(data.causes))
    );
    expect(
      new Set(Object.values(data.causes).flatMap(({ sources }) => sources))
    ).toEqual(new Set(Object.keys(data.sources)));
    for (const part of Object.values(data.symptoms)) {
      expect(new Set(part.map(({ id }) => id)).size).toBe(part.length);
    }
  });

  it("puts danger first", () => {
    const leaning = guideIn("en").roots.find(({ id }) => id === "leaning");
    expect(leaning?.causes[0]?.urgency).toBe("danger");
  });
});

describe.each(LOCALES)("tree health page in %s", (locale) => {
  const guide = guideIn(locale);
  const text = messages[locale].diagnose;
  const partLabel = {
    leaves: text.leaves,
    bark: text.bark,
    branches: text.branches,
    fruit: text.fruit,
    roots: text.roots,
    "whole-tree": text.wholeTree,
  };

  const open = (part: (typeof TREE_PARTS)[number], label: string) => {
    render(
      <NextIntlClientProvider locale={locale} messages={messages[locale]}>
        <DiagnoseClient guide={guide} />
      </NextIntlClientProvider>
    );
    fireEvent.click(screen.getByRole("heading", { name: partLabel[part] }));
    fireEvent.click(screen.getByRole("button", { name: label }));
  };

  // Until 2026-12-31 every button answered "yellow leaves, apply iron".
  it.each(
    TREE_PARTS.flatMap((part) =>
      guide[part].map((symptom) => ({ part, symptom, name: symptom.id }))
    )
  )("answers $part / $name with its own causes", ({ part, symptom }) => {
    open(part, symptom.label);
    const shown = screen
      .queryAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent)
      .filter((heading) => heading !== text.reportTitle);
    expect(shown).toEqual(symptom.causes.map(({ name }) => name));
    expect(screen.queryByText(text.notKnown) !== null).toBe(
      symptom.causes.length === 0
    );
  });
});
