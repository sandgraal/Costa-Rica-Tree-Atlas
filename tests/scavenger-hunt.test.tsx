/**
 * The scavenger hunt. Until 2027-01-02 team 1 played every turn, a finished
 * mission could be repeated for ever, the right answers were marked green, and
 * a wrong answer showed nothing.
 */
import { allTrees } from "contentlayer/generated";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import QuizClient from "@/app/[locale]/quiz/QuizClient";
import ScavengerHuntClient from "@/app/[locale]/education/scavenger-hunt/ScavengerHuntClient";
import { getScavengerHuntLessonData } from "@/app/[locale]/education/scavenger-hunt/scavenger-hunt-data";
import {
  BUTTRESSED,
  STORAGE_KEY,
  answerMission,
  countAnswers,
  getMissionsOfTree,
  getWinners,
  isRightAnswer,
  isWinnable,
  missionCounts,
  missionPool,
  openHint,
  readSession,
  skipTurn,
  startSession,
  type HuntTree,
} from "@/lib/education/scavenger-hunt";
import { getPurposesBySlug } from "@/lib/trees/traits";
import es from "../messages/es.json";

vi.mock("@i18n/navigation", () => ({
  Link: ({ children, href, ...rest }: React.ComponentProps<"a">) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/lib/education", () => ({
  injectEducationStyles: () => undefined,
  triggerConfetti: () => undefined,
}));

const purposes = getPurposesBySlug(allTrees);
const huntTrees = (locale: string): HuntTree[] =>
  allTrees
    .filter((tree) => tree.locale === locale)
    .map((tree) => ({
      title: tree.title,
      scientificName: tree.scientificName,
      family: tree.family,
      slug: tree.slug,
      floweringSeason: tree.floweringSeason || undefined,
      missions: getMissionsOfTree(tree, purposes.get(tree.slug) ?? []),
    }));
const trees = huntTrees("es");
const tree = (slug: string) => {
  const found = trees.find((other) => other.slug === slug);
  if (!found) throw new Error(`no tree ${slug}`);
  return found;
};
const lesson = getScavengerHuntLessonData("es");

describe("mission answers", () => {
  it("follow what the tree pages say", () => {
    const yes = [
      ["buttress-roots", "almendro"],
      ["buttress-roots", "caoba"],
      ["medicinal-tree", "ceiba"],
      ["timber-tree", "copal"],
      ["fruit-tree", "papaturro"],
      ["tall-tree", "ceiba"],
      ["nitrogen-fixer", "guanacaste"],
    ];
    const no = [
      ["buttress-roots", "roble-de-sabana"],
      ["fruit-tree", "jicaro"],
      ["native-tree", "mango"],
      ["native-tree", "coco"],
      ["nitrogen-fixer", "gallinazo"],
    ];
    for (const [id, slug] of yes) {
      expect(isRightAnswer(id, [tree(slug)]), `${id} ${slug}`).toBe(true);
    }
    for (const [id, slug] of no) {
      expect(isRightAnswer(id, [tree(slug)]), `${id} ${slug}`).toBe(false);
    }
  });

  it("list only trees whose page or tag mentions buttresses", () => {
    for (const slug of BUTTRESSED) {
      const page = allTrees.find(
        (other) => other.slug === slug && other.locale === "en"
      );
      expect(
        /buttress/i.test(page?.body.raw ?? "") ||
          page?.tags?.includes("buttressed"),
        slug
      ).toBe(true);
    }
  });

  it("do not count a near-threatened tree as threatened", () => {
    const missions = (conservationStatus: string) =>
      getMissionsOfTree({ slug: "x", conservationStatus }, []);
    expect(missions("VU")).toContain("endangered-tree");
    expect(missions("NT")).not.toContain("endangered-tree");
  });

  it("are the same in both languages, and exist for every mission", () => {
    const english = new Map(
      huntTrees("en").map(({ slug, missions }) => [slug, missions])
    );
    for (const { slug, missions } of trees) {
      expect(english.get(slug), slug).toEqual(missions);
    }
    for (const { id } of lesson.missions) {
      // Flowers depend on the month.
      if (id === "flowering-tree") continue;
      expect(isWinnable(id, trees), id).toBe(true);
    }
    for (let month = 0; month < 12; month++) {
      expect(
        countAnswers("flowering-tree", trees, new Date(2027, month, 15)),
        `month ${month + 1}`
      ).toBeGreaterThan(0);
    }
  });

  it("ask for three trees of three families", () => {
    const pick = (...slugs: string[]) =>
      isRightAnswer("three-families", slugs.map(tree));
    // These are the trees the hint names.
    expect(pick("ceiba", "mango", "guanacaste")).toBe(true);
    expect(pick("ceiba", "mango")).toBe(false);
    expect(pick("guanacaste", "cenizaro", "mango")).toBe(false);
  });
});

describe("rules", () => {
  const A = { id: "buttress-roots", points: 200 };
  const B = { id: "native-tree", points: 100 };
  const start = () =>
    startSession(
      ["Uno", "Dos"].map((name) => ({ name, color: "green", members: [] })),
      [A.id, B.id]
    );

  it("give the turn to the next team after a right answer", () => {
    const next = answerMission(start(), A, [tree("ceiba")]);
    expect(next.currentTeamIndex).toBe(1);
    expect(next.teams.map(({ totalPoints }) => totalPoints)).toEqual([200, 0]);
    expect(next.completedMissions).toEqual([A.id]);
  });

  it("do not pay twice for a mission", () => {
    const next = answerMission(start(), A, [tree("ceiba")]);
    expect(answerMission(next, A, [tree("ceiba")])).toBe(next);
  });

  it("give two tries, then leave the mission open for the others", () => {
    const first = answerMission(start(), A, [tree("mango")]);
    expect(first).toMatchObject({ currentTeamIndex: 0, misses: 1 });
    const second = answerMission(first, A, [tree("mango")]);
    expect(second).toMatchObject({
      currentTeamIndex: 1,
      misses: 0,
      completedMissions: [],
    });
  });

  it("take exactly the 20 points the hint button names", () => {
    const hinted = openHint(openHint(start(), A.id), A.id);
    expect(answerMission(hinted, A, [tree("ceiba")]).teams[0].totalPoints).toBe(
      180
    );
  });

  it("end when every mission is solved, also after a skip", () => {
    let session = skipTurn(start(), A.id);
    session = answerMission(session, A, [tree("ceiba")]);
    expect(session.ended).toBe(false);
    session = answerMission(session, B, [tree("ceiba")]);
    expect(session.ended).toBe(true);
    expect(getWinners(session.teams).map(({ name }) => name)).toEqual(["Dos"]);
  });

  it("call equal scores a tie", () => {
    expect(getWinners(start().teams)).toHaveLength(2);
  });

  it("offer enough missions for every team", () => {
    const hard = missionPool(lesson.missions, "hard");
    expect(hard.slice(0, 2).every((m) => m.difficulty === "hard")).toBe(true);
    expect(hard.length).toBeGreaterThanOrEqual(7);
    expect(missionCounts(6, 4)).toEqual([5]);
    expect(missionCounts(14, 2)).toEqual([3, 5, 7, 10]);
    expect(missionCounts(2, 2)).toEqual([2]);
  });

  it("continue a saved hunt, and drop old or broken ones", () => {
    const ids = [A.id, B.id];
    const session = start();
    expect(readSession(JSON.stringify(session), ids)).toEqual(session);
    const { misses: _misses, ...old } = session;
    for (const bad of [
      null,
      "{",
      "{}",
      JSON.stringify(old),
      JSON.stringify({ ...session, currentTeamIndex: 5 }),
      JSON.stringify({ ...session, activeMissions: ["gone"] }),
    ]) {
      expect(readSession(bad, ids), String(bad)).toBeNull();
    }
  });
});

describe("on the screen", () => {
  beforeEach(() => {
    localStorage.clear();
    window.scrollTo = vi.fn();
  });
  const show = () =>
    render(
      <NextIntlClientProvider locale="es" messages={es}>
        <ScavengerHuntClient trees={trees} lessonData={lesson} />
      </NextIntlClientProvider>
    );
  const press = (name: RegExp | string) =>
    fireEvent.click(screen.getByRole("button", { name }));

  it("explains a wrong answer without giving the right one away", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(
        startSession(
          ["Uno", "Dos"].map((name) => ({ name, color: "green", members: [] })),
          ["buttress-roots"]
        )
      )
    );
    const { container } = show();
    press(/Explorador de Raíces/);
    expect(container.innerHTML).not.toContain("border-green-300");

    fireEvent.change(screen.getByLabelText("Buscar árboles..."), {
      target: { value: "cenizaro" },
    });
    press(/Cenízaro/);
    press("Enviar Respuesta");
    expect(screen.getByRole("status").textContent).toMatch(
      /Esta vez no.*Cenízaro.*Te queda un intento/
    );

    press(/Cenízaro/);
    press("Enviar Respuesta");
    expect(screen.getByRole("status").textContent).toMatch(
      /sigue abierta.*Ahora le toca a Dos/
    );
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Dos");
  });

  it("keeps a typed name when the field is closed", () => {
    show();
    fireEvent.click(screen.getAllByText("+ Agregar Miembro")[0]);
    fireEvent.change(screen.getByLabelText("Nombre del Miembro"), {
      target: { value: "Ana" },
    });
    press("Terminar de agregar");
    expect(screen.getByRole("button", { name: "Quitar Ana" })).toBeTruthy();
  });
});

describe("quiz", () => {
  it("never offers the same name twice, and links to the answer", () => {
    const quizTrees = allTrees
      .filter(
        ({ locale, title, slug }) =>
          locale === "es" &&
          (title === "Alcornoque" ||
            ["ceiba", "mango", "guanacaste"].includes(slug))
      )
      .map((t) => ({ ...t, tags: t.tags ?? [] }));
    render(
      <NextIntlClientProvider locale="es" messages={es}>
        <QuizClient trees={quizTrees} />
      </NextIntlClientProvider>
    );
    fireEvent.click(screen.getByText("Identificación por Foto"));
    for (let i = 0; i < quizTrees.length; i++) {
      const options = screen
        .getAllByRole("button")
        .filter((button) => button.hasAttribute("aria-pressed"));
      const names = options.map(({ textContent }) => textContent);
      expect(new Set(names).size).toBe(names.length);
      fireEvent.click(options[0]);
      fireEvent.click(screen.getByText("Enviar Respuesta"));
      expect(
        within(screen.getByRole("status")).getByRole("link").textContent
      ).toMatch(/^Leer sobre/);
      fireEvent.click(screen.getByText(/Siguiente Pregunta|Ver resultados/));
    }
    expect(screen.getByText("¡Cuestionario Completado!")).toBeTruthy();
  });
});
