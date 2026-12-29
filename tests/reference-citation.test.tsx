import fs from "node:fs";
import path from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Reference } from "@/components/mdx/server-components";

describe("Reference", () => {
  it("links an inline citation to its source", () => {
    render(
      <p>
        Up to 12 m <Reference href="https://example.org/a" title="Smith 1993" />
      </p>
    );
    const link = screen.getByRole("link", { name: "Smith 1993" });
    expect(link).toHaveAttribute("href", "https://example.org/a");
    // A block element inside a paragraph is invalid HTML.
    expect(link.closest("p")).not.toBeNull();
    expect(link.closest("p")?.querySelector("div")).toBeNull();
    expect(document.body.textContent).not.toContain("()");
  });

  it("gives every citation on a tree page a way to reach or name its source", () => {
    const bad: string[] = [];
    for (const locale of ["en", "es"]) {
      const dir = path.join(process.cwd(), "content/trees", locale);
      for (const file of fs.readdirSync(dir)) {
        const text = fs.readFileSync(path.join(dir, file), "utf8");
        for (const [tag] of text.matchAll(/<Reference\s[^>]*?\/>/g)) {
          const ok = /\btitle=/.test(tag) && /\b(href|authors)=/.test(tag);
          if (!ok) bad.push(`${locale}/${file}: ${tag.slice(0, 80)}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });
});
