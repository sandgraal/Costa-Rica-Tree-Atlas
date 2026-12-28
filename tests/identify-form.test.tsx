import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import IdentifyClient from "@/app/[locale]/identify/IdentifyClient";
import en from "../messages/en.json";

vi.mock("@i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock("@/lib/identify/prepare-photo", () => ({
  preparePhoto: vi.fn(async () => new Blob(["x"], { type: "image/jpeg" })),
}));

const fetchMock = vi.fn();

function renderPage(enabled = true) {
  return render(
    <NextIntlClientProvider locale="en" messages={{ identify: en.identify }}>
      <IdentifyClient enabled={enabled} />
    </NextIntlClientProvider>
  );
}

function submitPhoto() {
  fireEvent.change(screen.getByLabelText(en.identify.uploadLabel), {
    target: { files: [new File(["x"], "leaf.jpg", { type: "image/jpeg" })] },
  });
  fireEvent.click(screen.getByRole("button", { name: en.identify.submit }));
}

describe("identify page", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    URL.createObjectURL = vi.fn(() => "blob:photo");
    URL.revokeObjectURL = vi.fn();
    fetchMock.mockReset();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("shows the notice, not the form, while the service is off", () => {
    renderPage(false);
    expect(screen.getByText(en.identify.maintenanceTitle)).toBeTruthy();
    expect(screen.queryByLabelText(en.identify.uploadLabel)).toBeNull();
  });

  it("warns about safety and says when a page is for another species", async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        candidates: [
          {
            scientificName: "Annona cherimola Mill.",
            commonName: "Cherimoya",
            family: "Annonaceae",
            score: 31,
            atlas: {
              kind: "genus",
              pages: [
                {
                  slug: "guanabana",
                  title: "Guanábana",
                  scientificName: "Annona muricata",
                },
              ],
            },
          },
        ],
      })
    );
    renderPage();
    submitPhoto();

    expect(await screen.findByText(en.identify.safetyWarning)).toBeTruthy();
    expect(screen.getByText(en.identify.genusOnly)).toBeTruthy();
    expect(screen.getByText(en.identify.unsure)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Guanábana/ })).toHaveProperty(
      "href",
      expect.stringContaining("/trees/guanabana")
    );
  });

  it("explains a used-up quota", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ code: "QUOTA_EXCEEDED" }, { status: 503 })
    );
    renderPage();
    submitPhoto();
    expect(await screen.findByText(en.identify.errorQuota)).toBeTruthy();
  });
});
