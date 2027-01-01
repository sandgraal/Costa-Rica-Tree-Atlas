/**
 * After a release, a returning visitor must get the new page. A Cache-Control
 * header set for the CDN also reaches the browser, and
 * `stale-while-revalidate` let it show the previous release for up to a week.
 */
import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next-contentlayer2", () => ({
  withContentlayer: (config: unknown) => config,
}));
vi.mock("next-intl/plugin", () => ({
  default: () => (config: unknown) => config,
}));
vi.mock("next-intl/middleware", async () => {
  const { NextResponse } = await import("next/server");
  return { default: () => () => NextResponse.next() };
});
vi.mock("@/lib/auth/session", () => ({
  getSessionFromRequest: async () => null,
}));
vi.mock("@/lib/env/schema", () => ({ validateEnv: () => undefined }));

import nextConfig from "../next.config";
import middleware from "../middleware";

describe("pages are fresh after a release", () => {
  it("next.config.ts sets no Cache-Control on pages", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    expect(rules.length).toBeGreaterThan(0);

    const cached = rules.filter((rule) =>
      rule.headers.some(({ key }) => key.toLowerCase() === "cache-control")
    );
    expect(cached.map((rule) => rule.source)).toEqual([]);
  });

  it.each(["/es/trees", "/es/trees/ceiba", "/en/glossary/canopy"])(
    "the middleware sets no Cache-Control on %s",
    async (path) => {
      const response = await middleware(
        new NextRequest(`https://atlas.example${path}`)
      );
      expect(response.headers.get("Cache-Control")).toBeNull();
      expect(response.headers.get("Content-Security-Policy")).toBeTruthy();
      expect(response.headers.get("X-Frame-Options")).toBe("SAMEORIGIN");
    }
  );
});
