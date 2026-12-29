import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  Accordion,
  PropertiesGrid,
  PropertyCard,
  QuickDecisionFlow,
  StatBar,
} from "@/components/mdx/server-components";
import { SafetyCard } from "@/components/safety/SafetyCard";
import type { LightTree } from "@/types/tree";

vi.mock("next-intl/server", () => ({
  getLocale: async () => "en",
  getTranslations: async () =>
    Object.assign((key: string) => key, { has: () => true }),
}));

describe("boxes on tree pages show everything the page wrote", () => {
  it("names a card by its label or its title", () => {
    render(<PropertyCard title="Family" value="Fabaceae" />);
    expect(screen.getByText("Family")).toBeInTheDocument();
  });

  it("answers identification questions in Spanish on Spanish pages", () => {
    render(
      <QuickDecisionFlow
        locale="es"
        steps={[{ question: "¿Tiene espinas?", yesAnswer: "a", noAnswer: "b" }]}
      />
    );
    expect(screen.getByText(/SÍ/)).toBeInTheDocument();
    expect(screen.queryByText(/YES/)).toBeNull();
  });

  it("shows cards passed as items, and the heading", () => {
    render(
      <PropertiesGrid
        title="Climate"
        items={[{ label: "Rain", value: "2,000 mm" }]}
      />
    );
    for (const text of ["Climate", "Rain", "2,000 mm"]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
  });

  it("shows a measurement with its unit, not as a score out of 100", () => {
    render(<StatBar label="Lifespan" value={500} max={1000} unit="years" />);
    expect(screen.getByText("500 years")).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("500/100");
  });

  it("shows the heading of an accordion", () => {
    render(<Accordion title="Ecosystem">text</Accordion>);
    expect(screen.getByText("Ecosystem")).toBeInTheDocument();
  });
});

describe("SafetyCard", () => {
  it("shows written warnings when no source supports a rating", async () => {
    render(
      await SafetyCard({
        tree: {
          slug: "no-such-tree",
          toxicParts: ["seeds"],
          toxicityDetails: "Do not eat the seeds.",
          safetyNotes: "Keep children away.",
        } as unknown as LightTree,
      })
    );
    expect(screen.getByText("Do not eat the seeds.")).toBeInTheDocument();
    expect(screen.getByText("Keep children away.")).toBeInTheDocument();
    expect(screen.getByText("parts.seeds")).toBeInTheDocument();
  });

  it("stays hidden when the page says nothing about safety", async () => {
    expect(
      await SafetyCard({ tree: { slug: "no-such-tree" } as LightTree })
    ).toBeNull();
  });
});
