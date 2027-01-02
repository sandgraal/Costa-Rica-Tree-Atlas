// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CertificateClient from "@/app/[locale]/education/certificate/CertificateClient";
import ClassroomClient from "@/app/[locale]/education/classroom/ClassroomClient";
import en from "../messages/en.json";
import es from "../messages/es.json";

const { html2canvas } = vi.hoisted(() => ({ html2canvas: vi.fn() }));
vi.mock("html2canvas-pro", () => ({ default: html2canvas }));
vi.mock("@i18n/navigation", () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

const show = (ui: React.ReactElement, locale: "en" | "es" = "es") =>
  render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "es" ? es : en}
      timeZone="America/Costa_Rica"
    >
      {ui}
    </NextIntlClientProvider>
  );

beforeEach(() => {
  localStorage.setItem(
    "costa-rica-tree-atlas-education-progress",
    JSON.stringify({
      "biodiversity-intro": {
        lessonId: "biodiversity-intro",
        completed: true,
        score: 80,
        totalPoints: 50,
      },
    })
  );
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  html2canvas.mockReset();
});

describe("certificate", () => {
  const openCertificate = (locale: "en" | "es" = "es") => {
    const view = show(<CertificateClient />, locale);
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Ana Prueba" },
    });
    fireEvent.click(screen.getByRole("button"));
    return view;
  };

  it("gives the print styles an element to show", () => {
    const { container } = openCertificate();
    const sheet = container.querySelector("#certificate-container");
    expect(sheet?.textContent).toContain("Ana Prueba");
  });

  it("downloads a picture named after the student", async () => {
    html2canvas.mockResolvedValue({
      toDataURL: () => "data:image/png;base64,",
    });
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      names.push(this.download);
    });
    openCertificate();
    fireEvent.click(
      screen.getByRole("button", { name: es.certificate.downloadCertificate })
    );
    await waitFor(() => expect(names).toEqual(["certificate-ana-prueba.png"]));
  });

  it.each([
    ["es", es],
    ["en", en],
  ] as const)("says so when the picture fails (%s)", async (locale, text) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    html2canvas.mockRejectedValue(new Error("unsupported color"));
    openCertificate(locale);
    fireEvent.click(
      screen.getByRole("button", {
        name: text.certificate.downloadCertificate,
      })
    );
    expect((await screen.findByRole("alert")).textContent).toBe(
      text.certificate.downloadError
    );
  });
});

describe("classroom", () => {
  const ACCESS = "costa-rica-tree-atlas-classroom-access";
  const student = {
    id: "s1",
    animal: "sloth",
    number: 27,
    lessons: ["biodiversity-intro"],
    badges: ["first-lesson"],
    points: 50,
    lastActive: new Date().toISOString(),
  };
  const view = (over: object) => ({
    code: "ABC234",
    name: "Ciencias 5A",
    role: "student",
    studentId: "s1",
    students: [student],
    ...over,
  });
  const answer = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status });

  it("joins with a code and an animal, and shares earlier lessons once", async () => {
    const api = vi.fn(async (url: string, init: RequestInit) => {
      if (init.method === "POST") {
        return answer({ code: "ABC234", key: "k", studentId: "s1" }, 201);
      }
      return init.method === "PUT" ? answer({ saved: true }) : answer(view({}));
    });
    vi.stubGlobal("fetch", api);
    show(<ClassroomClient />);
    fireEvent.click(await screen.findByRole("button", { name: /estudiante/ }));
    // The only thing to type is the code: no field asks for a name.
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "abc 234" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Perezoso" }));
    fireEvent.click(screen.getByRole("button", { name: es.classroom.join }));

    expect(await screen.findByText(/Eres Perezoso 27/)).toBeTruthy();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 100));
    });
    const sent = api.mock.calls.filter(([, init]) => init.method === "PUT");
    expect(sent).toHaveLength(1);
    expect(JSON.parse(sent[0][1].body as string)).toMatchObject({
      lessons: ["biodiversity-intro"],
      points: 50,
    });
    expect(api.mock.calls.length).toBeLessThan(6);
  });

  it("forgets a classroom that no longer exists and says so", async () => {
    localStorage.setItem(
      ACCESS,
      JSON.stringify({ role: "teacher", code: "ABC234", key: "k" })
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => answer({ error: "not_found" }, 404))
    );
    show(<ClassroomClient />);
    expect((await screen.findByRole("alert")).textContent).toBe(
      es.classroom.closedElsewhere
    );
    expect(localStorage.getItem(ACCESS)).toBeNull();
  });

  it("keeps the teacher's key when the server cannot be reached", async () => {
    localStorage.setItem(
      ACCESS,
      JSON.stringify({ role: "teacher", code: "ABC234", key: "k" })
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("offline");
      })
    );
    show(<ClassroomClient />);
    expect(await screen.findByText(es.classroom.errorUnavailable)).toBeTruthy();
    expect(localStorage.getItem(ACCESS)).toContain("ABC234");
  });

  it("clears the student names the earlier version kept", async () => {
    localStorage.setItem("costa-rica-tree-atlas-student", '{"name":"Ana"}');
    show(<ClassroomClient />);
    await screen.findByText(es.classroom.teacherMode);
    expect(localStorage.getItem("costa-rica-tree-atlas-student")).toBeNull();
  });
});
