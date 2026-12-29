// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/ratelimit", () => ({ rateLimit: vi.fn(async () => ({})) }));
vi.mock("@/lib/error-tracking", () => ({ captureApiError: vi.fn() }));

const fetchMock = vi.fn();

function plant(name: string, score = 0.9) {
  return {
    score,
    species: {
      scientificNameWithoutAuthor: name,
      scientificName: `${name} L.`,
      commonNames: ["common"],
      family: { scientificNameWithoutAuthor: "Familyaceae" },
    },
  };
}

async function identify(
  file?: File,
  origin = "https://costaricatreeatlas.org"
) {
  const { POST } = await import("@/app/api/identify/route");
  const body = new FormData();
  body.append(
    "image",
    file ?? new File(["x"], "photo.jpg", { type: "image/jpeg" })
  );
  body.append("locale", "es");
  return POST(
    new NextRequest(`${origin}/api/identify`, {
      method: "POST",
      headers: { origin },
      body,
    })
  );
}

describe("POST /api/identify", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("PLANTNET_API_KEY", "test-key");
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("marks same-genus pages as a different species", async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        results: [plant("Annona muricata"), plant("Annona cherimola", 0.05)],
      })
    );
    const { candidates } = await (await identify()).json();

    expect(candidates[0].atlas).toMatchObject({
      kind: "species",
      pages: [{ slug: "guanabana" }],
    });
    expect(candidates[1].atlas.kind).toBe("genus");
    expect(candidates[1].score).toBe(5);
  });

  it("treats Pl@ntNet's 404 as 'no plant found', not as a failure", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 404 }));
    const response = await identify();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ candidates: [] });
  });

  it("says when the daily quota has run out", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 429 }));
    const response = await identify();
    expect(response.status).toBe(503);
    expect((await response.json()).code).toBe("QUOTA_EXCEEDED");
  });

  it("does not send error details to the visitor", async () => {
    fetchMock.mockRejectedValue(new Error("secret upstream detail"));
    const response = await identify();
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain("secret upstream detail");
  });

  it("works from the site's Vercel address", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 404 }));
    const response = await identify(
      undefined,
      "https://costa-rica-tree-atlas.vercel.app"
    );
    expect(response.status).toBe(200);
  });

  it.each([
    "https://example.com",
    "https://costa-rica-tree-atlas-copy.vercel.app",
    "https://costa-rica-tree-atlas.vercel.app.example.com",
  ])("refuses requests from %s", async (origin) => {
    const response = await identify(undefined, origin);
    expect(response.status).toBe(403);
    expect((await response.json()).code).toBe("INVALID_ORIGIN");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects WebP, which Pl@ntNet does not accept", async () => {
    const response = await identify(
      new File(["x"], "photo.webp", { type: "image/webp" })
    );
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("is off without a key", async () => {
    vi.stubEnv("PLANTNET_API_KEY", "");
    expect((await identify()).status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
