import { describe, it, expect } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { compileMDX } from "next-mdx-remote/rsc";
import { MDX_JS_OPTIONS } from "@/lib/mdx-options";
import { AccordionItem } from "@/components/mdx/client/AccordionItem";
import { DataTable } from "@/components/mdx";

describe("MDX expressions in species content", () => {
  it("keeps table rows and numbers passed as {expressions}", async () => {
    const { content } = await compileMDX({
      source: [
        '<DataTable headers={["Propiedad", "Valor"]} rows={[["Densidad", "0.60 g/cm³"]]} />',
        "",
        "<Rating value={85} />",
      ].join("\n"),
      components: {
        DataTable,
        Rating: ({ value }: { value?: number }) => <b>{value}/100</b>,
      },
      options: { ...MDX_JS_OPTIONS },
    });
    const html = renderToStaticMarkup(content);
    expect(html).toContain("Densidad");
    expect(html).toContain("0.60 g/cm³");
    expect(html).toContain("85");
  });
});

describe("AccordionItem", () => {
  it("has its text in the page while folded", () => {
    const html = renderToStaticMarkup(
      <AccordionItem title="Hojas">Hojas alternas</AccordionItem>
    );
    expect(html).toContain("Hojas alternas");
    expect(html).toMatch(/<div[^>]* hidden=""/);
    expect(html).toContain('aria-expanded="false"');
  });

  it("starts open when asked", () => {
    const html = renderToStaticMarkup(
      <AccordionItem title="Hojas" defaultOpen>
        Hojas alternas
      </AccordionItem>
    );
    expect(html).not.toMatch(/ hidden=""/);
  });
});
