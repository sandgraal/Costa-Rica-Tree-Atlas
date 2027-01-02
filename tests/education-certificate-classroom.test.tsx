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
  it("does not save without end after a student joins", async () => {
    show(<ClassroomClient />);
    fireEvent.click(screen.getAllByRole("button")[1]);
    const [name, code] = screen.getAllByRole("textbox");
    fireEvent.change(name, { target: { value: "Ana" } });
    fireEvent.change(code, { target: { value: "ABC123" } });
    const save = vi.spyOn(Storage.prototype, "setItem");
    fireEvent.click(screen.getByRole("button", { name: es.classroom.join }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 100));
    });
    expect(screen.getByText("Ana")).toBeTruthy();
    expect(screen.getByText("50")).toBeTruthy();
    expect(save.mock.calls.length).toBeLessThan(10);
  });
});
