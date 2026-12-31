import { fireEvent, render, screen } from "@testing-library/react";
import { allTrees } from "contentlayer/generated";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TreeExplorer } from "@/components/tree/TreeExplorer";
import { getTagLabel } from "@/lib/i18n";
import { PURPOSES, getPurposesBySlug } from "@/lib/trees/traits";
import type { TreeTag } from "@/types/tree";
import en from "../messages/en.json";
import es from "../messages/es.json";

let search = "";
vi.mock("next/navigation", async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(search),
}));
vi.mock("@/components/tree/TreeCard", () => ({
  TreeGrid: ({ trees }: { trees: { slug: string }[] }) => (
    <p>{trees.map(({ slug }) => slug).join(" ")}</p>
  ),
}));

const messages = { es, en };
const purposes = getPurposesBySlug(allTrees);

function open(locale: "es" | "en", query: string) {
  search = query;
  const trees = allTrees
    .filter((tree) => tree.locale === locale)
    .map((tree) => ({ ...tree, purposes: purposes.get(tree.slug) }));
  render(
    <NextIntlClientProvider locale={locale} messages={messages[locale]}>
      <TreeExplorer trees={trees} />
    </NextIntlClientProvider>
  );
}

describe.each(["es", "en"] as const)("tree directory in %s", (locale) => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
  });

  // Until 2026-12-31 this crashed the page: some tags have no label.
  it("opens its filters", () => {
    open(locale, "");
    fireEvent.click(
      screen.getByRole("button", { name: /^(filters|filtros)/i })
    );
    expect(
      screen.getByRole("button", {
        name: new RegExp(getTagLabel("native", locale), "i"),
      })
    ).toBeTruthy();
  });

  it.each(PURPOSES)("opens the use-case link for %s", (purpose) => {
    open(locale, `purpose=${purpose}`);
    expect(
      // eslint-disable-next-line security/detect-object-injection
      screen.getAllByText(messages[locale].trees.purposes[purpose].title).length
    ).toBeGreaterThan(0);
    expect(window.location.search).toBe(`?purpose=${purpose}`);
  });

  it("survives a tag nobody defined", () => {
    open(locale, "tags=no-such-tag");
    expect(getTagLabel("no-such-tag" as TreeTag, locale)).toBe("no such tag");
  });
});
