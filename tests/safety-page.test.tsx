import { fireEvent, render, screen } from "@testing-library/react";
import { allTrees } from "contentlayer/generated";
import { NextIntlClientProvider } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import SafetyPage from "@/app/[locale]/safety/page";
import { SafetyPageClient } from "@/app/[locale]/safety/SafetyPageClient";
import type { SafetyListTree } from "@/lib/safety/list";
import en from "../messages/en.json";
import es from "../messages/es.json";

vi.mock("next-intl/server", () => ({
  setRequestLocale: () => undefined,
  getTranslations: async () => (key: string) => key,
}));
vi.mock("@i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

const messages = { en, es };

/** The trees the server page hands to the browser. */
async function sentTrees(locale: "en" | "es"): Promise<SafetyListTree[]> {
  const page = (await SafetyPage({
    params: Promise.resolve({ locale }),
  })) as ReactElement<{
    children: ReactElement<{ trees: SafetyListTree[] }>[];
  }>;
  const list = page.props.children.find(
    (child) => child.type === SafetyPageClient
  );
  if (!list) throw new Error("SafetyPageClient not found on the page");
  return list.props.trees;
}

describe.each(["en", "es"] as const)("safety page in %s", (locale) => {
  const all = allTrees.filter((tree) => tree.locale === locale);

  // Until 2027-01-01 every full article was sent: 8 MB.
  it("sends every tree, without its article", async () => {
    const trees = await sentTrees(locale);
    expect(trees.map(({ slug }) => slug)).toEqual(all.map(({ slug }) => slug));
    expect(JSON.stringify(trees).length).toBeLessThan(150_000);
  });

  it.each([
    ["severe", "severeToxicity"],
    ["high", "highToxicity"],
    ["moderate", "moderateToxicity"],
    ["low", "lowToxicity"],
  ] as const)("lists the %s trees", async (level, label) => {
    render(
      <NextIntlClientProvider locale={locale} messages={messages[locale]}>
        <SafetyPageClient trees={await sentTrees(locale)} />
      </NextIntlClientProvider>
    );
    // eslint-disable-next-line security/detect-object-injection
    const text = messages[locale].safety.page[label];
    fireEvent.click(
      screen
        .getAllByRole("button")
        .find((button) => button.textContent?.startsWith(text)) as HTMLElement
    );
    const expected = all
      .filter((tree) => tree.toxicityLevel === level)
      .map((tree) => `/trees/${tree.slug}`);
    expect(expected.length).toBeGreaterThan(0);
    expect(
      screen
        .getAllByRole("link")
        .map((link) => link.getAttribute("href"))
        .sort()
    ).toEqual(expected.sort());
  });

  const open = async () => {
    render(
      <NextIntlClientProvider locale={locale} messages={messages[locale]}>
        <SafetyPageClient trees={await sentTrees(locale)} />
      </NextIntlClientProvider>
    );
    return messages[locale].safety;
  };
  const card = (slug: string) =>
    document.querySelector(`a[href="/trees/${slug}"]`)?.textContent ?? "";

  it("says so when a tree has no toxicity level", async () => {
    const text = await open();
    const unrated = all.filter((tree) => !tree.toxicityLevel);
    expect(screen.getByText(text.page.notKnownExplained)).toBeTruthy();
    for (const tree of all) {
      expect(card(tree.slug).includes(text.notKnown)).toBe(!tree.toxicityLevel);
    }
    fireEvent.click(
      screen.getByRole("button", {
        name: `${text.notKnown} (${unrated.length})`,
      })
    );
    expect(screen.getAllByRole("link")).toHaveLength(unrated.length);
  });

  it("shows the warnings on file, and no others", async () => {
    const text = await open();
    for (const tree of all) {
      const shown = card(tree.slug);
      expect(shown.includes(text.page.notChildSafe)).toBe(
        tree.childSafe === false
      );
      expect(shown.includes(text.page.notPetSafe)).toBe(tree.petSafe === false);
      expect(shown.includes(`${text.skinContactRisk}: `)).toBe(
        tree.skinContactRisk !== undefined && tree.skinContactRisk !== "none"
      );
      expect(shown.includes(text.toxicParts)).toBe(
        Boolean(tree.toxicParts?.length)
      );
    }
  });

  it("puts unrated trees with a hazard first", async () => {
    const text = await open();
    fireEvent.click(
      screen.getByRole("button", { name: new RegExp(`^${text.notKnown} `) })
    );
    const order = screen
      .getAllByRole("link")
      .map((link) => link.textContent?.includes("⚠️") ?? false);
    const hazards = all.filter(
      (tree) =>
        !tree.toxicityLevel &&
        (tree.childSafe === false ||
          tree.petSafe === false ||
          Boolean(tree.toxicParts?.length) ||
          ["moderate", "high", "severe"].includes(tree.skinContactRisk ?? ""))
    );
    expect(order.lastIndexOf(true) + 1).toBe(hazards.length);
    expect(order.filter(Boolean)).toHaveLength(hazards.length);
  });

  it("has no empty button", async () => {
    await open();
    expect(screen.queryByRole("button", { name: /\(0\)/ })).toBeNull();
  });
});
