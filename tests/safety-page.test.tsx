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
});
