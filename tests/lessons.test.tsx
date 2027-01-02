// @vitest-environment jsdom
/**
 * The four lessons. Until 2027-01-02 the ecosystem lesson needed a mouse to
 * drag with, so nobody could finish it on a phone, and two lessons gave 100%
 * when no question was answered.
 */
import { readFileSync } from "node:fs";
import { allTrees } from "contentlayer/generated";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import BiodiversityLessonPage from "@/app/[locale]/education/lessons/biodiversity-intro/page";
import ConservationLessonClient from "@/app/[locale]/education/lessons/conservation/ConservationLessonClient";
import { getConservationLessonData } from "@/app/[locale]/education/lessons/conservation/conservation-data";
import EcosystemServicesClient from "@/app/[locale]/education/lessons/ecosystem-services/EcosystemServicesClient";
import { getEcosystemServicesLessonData } from "@/app/[locale]/education/lessons/ecosystem-services/ecosystem-services-data";
import TreeIdentificationClient from "@/app/[locale]/education/lessons/tree-identification/TreeIdentificationClient";
import { getTreeIdentificationLessonData } from "@/app/[locale]/education/lessons/tree-identification/tree-identification-data";
import { getPurposesBySlug } from "@/lib/trees/traits";
import en from "../messages/en.json";
import es from "../messages/es.json";

vi.mock("@i18n/navigation", () => ({
  Link: ({ children, href, onClick }: React.ComponentProps<"a">) => (
    <a href={href} onClick={onClick}>
      {children}
    </a>
  ),
}));
vi.mock("next-intl/server", () => ({
  setRequestLocale: () => undefined,
  getTranslations: async () => (key: string) => key,
}));
vi.mock("@/lib/education", () => ({
  injectEducationStyles: () => undefined,
  triggerConfetti: () => undefined,
}));

const purposes = getPurposesBySlug(allTrees);
const trees = allTrees
  .filter(({ locale }) => locale === "es")
  .map((tree) => ({ ...tree, purposes: purposes.get(tree.slug) ?? [] }));
const KEY = "costa-rica-tree-atlas-education-progress";
const saved = (lesson: string) =>
  JSON.parse(localStorage.getItem(KEY) ?? "{}")[lesson];

const show = (ui: React.ReactElement) =>
  render(
    <NextIntlClientProvider
      locale="es"
      messages={es}
      timeZone="America/Costa_Rica"
    >
      {ui}
    </NextIntlClientProvider>
  );
const button = (name: string | RegExp) =>
  screen.getAllByRole<HTMLButtonElement>("button", { name })[0];
const press = (name: string | RegExp) => fireEvent.click(button(name));
const next = () => button("Siguiente →");

beforeEach(() => {
  localStorage.clear();
  window.scrollTo = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("ecosystem services", () => {
  const data = getEcosystemServicesLessonData("es");
  const toMatching = () => {
    show(<EcosystemServicesClient trees={trees} lessonData={data} />);
    fireEvent.click(next());
    for (const { title } of data.serviceCategories) press(new RegExp(title));
    fireEvent.click(next());
  };
  const match = (item: string, category: string) => {
    press(new RegExp(item));
    press(new RegExp(`^${category}`));
  };

  it("can be finished without dragging, and scores only real answers", () => {
    toMatching();
    match("Frutas y nueces", "Culturales");
    expect(screen.getByRole("status").textContent).toContain(
      "no va en Culturales"
    );
    for (const { service, category } of data.matchingItems) {
      match(
        service,
        data.serviceCategories.find(({ id }) => id === category)?.title ?? ""
      );
    }
    fireEvent.click(next());

    expect(next().disabled).toBe(true);
    data.quizQuestions.forEach(({ options, correct }, i) =>
      // The first answer is wrong.
      press(i === 0 ? options[0] : options[correct])
    );
    fireEvent.click(next());
    screen
      .getAllByRole("button", { name: /Agregar al Póster/ })
      .slice(0, 3)
      .forEach((element) => fireEvent.click(element));
    press(/Finalizar/);
    expect(saved("ecosystem-services")).toMatchObject({
      completed: true,
      score: 67,
    });
  });

  it("finds trees for every use on the Spanish page", () => {
    for (const { id } of data.treeUseCategories) {
      if (id === "all") continue;
      expect(
        trees.filter((tree) => tree.purposes.some((p) => p === id)).length,
        id
      ).toBeGreaterThan(5);
    }
  });
});

describe("conservation", () => {
  const data = getConservationLessonData("es");

  it("asks for every answer, and gives points for a choice once", () => {
    show(
      <ConservationLessonClient
        trees={trees}
        statusCounts={{}}
        endangeredTrees={[]}
        lessonData={data}
      />
    );
    fireEvent.click(next());
    for (const name of [/Deforestación/, /Incendios/, /Plagas/]) press(name);
    press(/Plagas/);
    press(/Plagas/);
    expect(screen.getByText(/⭐/).textContent).toContain("15");

    fireEvent.click(next());
    expect(next().disabled).toBe(true);
    data.quizQuestions.forEach(({ options, correct }) =>
      press(options[correct])
    );
    expect(next().disabled).toBe(false);
  });
});

describe("tree identification", () => {
  const start = () =>
    show(
      <TreeIdentificationClient
        trees={trees}
        locale="es"
        totalSpecies={0}
        totalFamilies={0}
        lessonData={getTreeIdentificationLessonData("es")}
      />
    );

  it("names the tree after a wrong answer and waits for the student", () => {
    start();
    press("🎯 Quiz");
    for (let round = 0; round < 10; round++) {
      const options = screen
        .getAllByRole("button")
        .filter((b) => b.querySelector(".italic"));
      expect(options).toHaveLength(4);
      fireEvent.click(options[0]);
      expect(
        screen
          .getAllByRole("status")
          .map((s) => s.textContent)
          .join()
      ).toContain("Este es");
      press(/Siguiente →|Ver resultados/);
    }
    expect(saved("tree-identification").completed).toBe(true);
  });

  it("ends the memory game, and never opens three cards", () => {
    vi.useFakeTimers();
    start();
    press("🃏 Memoria");
    const hidden = () =>
      screen.queryAllByRole("button", { name: "Carta escondida" });
    expect(hidden()).toHaveLength(12);
    const [a, b, c] = hidden();
    for (const card of [a, b, c]) fireEvent.click(card);
    expect(hidden()).toHaveLength(10);
    act(() => void vi.advanceTimersByTime(1300));

    for (let i = 0; i < 200 && hidden().length > 0; i++) {
      const cards = hidden();
      fireEvent.click(cards[Math.floor(Math.random() * cards.length)]);
      const rest = hidden();
      if (rest.length)
        fireEvent.click(rest[Math.floor(Math.random() * rest.length)]);
      act(() => void vi.advanceTimersByTime(1300));
    }
    expect(screen.getByText("¡Completaste el juego de memoria!")).toBeTruthy();
  });

  it("shows months and labels in Spanish", () => {
    start();
    press(/Ceiba pentandra/);
    const text = screen.getByRole("dialog").textContent ?? "";
    expect(text).toMatch(/diciembre/i);
    expect(text).not.toMatch(/December|native/);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("shared", () => {
  it("offers only native trees where the lesson asks for native trees", async () => {
    const page = await BiodiversityLessonPage({
      params: Promise.resolve({ locale: "es" }),
    });
    const offered = page.props.trees as { slug: string }[];
    expect(offered).toHaveLength(20);
    for (const { slug } of offered) {
      expect(trees.find((tree) => tree.slug === slug)?.tags).toContain(
        "native"
      );
    }
  });

  it("keeps the best result when a lesson is tried again", () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        "tree-identification": {
          lessonId: "tree-identification",
          completed: true,
          score: 100,
          totalPoints: 999,
        },
      })
    );
    show(
      <TreeIdentificationClient
        trees={trees}
        locale="es"
        totalSpecies={0}
        totalFamilies={0}
        lessonData={getTreeIdentificationLessonData("es")}
      />
    );
    press("🎯 Quiz");
    for (let round = 0; round < 10; round++) {
      fireEvent.click(
        screen
          .getAllByRole("button")
          .filter((b) => b.querySelector(".italic"))[0]
      );
      press(/Siguiente →|Ver resultados/);
    }
    expect(saved("tree-identification")).toMatchObject({
      score: 100,
      totalPoints: 999,
    });
  });
});

describe("school standards", () => {
  it("are not claimed until somebody has done the comparison", () => {
    const text = JSON.stringify([es, en]);
    expect(text).not.toMatch(/alinead[oa]s? (con|al)|aligned with/i);
    const page = readFileSync(
      "src/app/[locale]/education/teacher/page.tsx",
      "utf8"
    );
    expect(page).not.toContain("MEP-CN");
  });
});
