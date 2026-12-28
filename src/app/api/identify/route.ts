import { NextRequest, NextResponse } from "next/server";
import { allTrees } from "contentlayer/generated";
import { rateLimit } from "@/lib/ratelimit";
import { validateOrigin } from "@/lib/security/csrf";
import { captureApiError } from "@/lib/error-tracking";
import { normalizeLocale } from "@/lib/i18n";
import { matchAtlasTree, type AtlasTree } from "@/lib/identify/match-atlas";
import {
  MAX_UPLOAD_BYTES,
  UPLOAD_TYPES,
  type IdentifyResponse,
} from "@/lib/identify/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// On once PLANTNET_API_KEY is set. The page reads the same variable.
const FEATURE_ENABLED = !!process.env.PLANTNET_API_KEY;

const PLANTNET_API_URL = "https://my-api.plantnet.org/v2/identify/all";
const MAX_RESULTS = 3;
const UPSTREAM_TIMEOUT_MS = 20_000;

interface PlantNetSpecies {
  scientificNameWithoutAuthor: string;
  scientificName: string;
  commonNames: string[];
  family: { scientificNameWithoutAuthor: string };
}

interface PlantNetResult {
  score: number;
  species: PlantNetSpecies;
}

interface PlantNetResponse {
  results?: PlantNetResult[];
}

export async function POST(request: NextRequest) {
  const originValidation = validateOrigin(request);
  if (!originValidation.valid) {
    return NextResponse.json(
      {
        error: `CSRF validation failed: ${originValidation.error}`,
        code: "INVALID_ORIGIN",
      },
      { status: 403 }
    );
  }

  if (!FEATURE_ENABLED) {
    return NextResponse.json(
      {
        error:
          "Tree identification is temporarily unavailable while we improve the feature.",
        code: "FEATURE_DISABLED",
      },
      { status: 503 }
    );
  }

  const rateLimitResult = await rateLimit(request, "identify");
  if ("response" in rateLimitResult) {
    return rateLimitResult.response;
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const file = formData.get("image");
  const requestedLocale = formData.get("locale")?.toString();
  const locale = normalizeLocale(requestedLocale ?? "en");

  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "Missing image file" }, { status: 400 });
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { error: "File too large. Maximum size is 4MB." },
      { status: 400 }
    );
  }

  if (!UPLOAD_TYPES.includes(file.type)) {
    return NextResponse.json(
      {
        error: "Invalid file type. Please upload a JPEG or PNG image.",
      },
      { status: 400 }
    );
  }

  // Forward the image to Pl@ntNet.
  // "organs=auto" lets Pl@ntNet decide what part of the plant it sees.
  const upstream = new FormData();
  upstream.append("images", file, file.name);
  upstream.append("organs", "auto");

  const apiKey = process.env.PLANTNET_API_KEY!;
  const plantNetUrl = `${PLANTNET_API_URL}?api-key=${apiKey}&lang=${locale}&include-related-images=false&no-reject=false`;

  let data: PlantNetResponse;
  try {
    const res = await fetch(plantNetUrl, {
      method: "POST",
      body: upstream,
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    // Pl@ntNet answers 404 when it sees no plant in the photo. That is a
    // result, not a failure.
    if (res.status === 404) {
      return NextResponse.json({ candidates: [] } satisfies IdentifyResponse);
    }

    if (res.status === 429) {
      return NextResponse.json(
        {
          error: "The daily identification quota has been used up.",
          code: "QUOTA_EXCEEDED",
        },
        { status: 503 }
      );
    }

    if (!res.ok) {
      const errorText = await res.text().catch(() => "Unknown error");
      captureApiError(
        new Error(`Pl@ntNet API HTTP ${res.status}: ${errorText}`),
        "/api/identify",
        "POST"
      );
      return NextResponse.json(
        {
          error: "Plant identification service request failed.",
          code: "PLANTNET_API_HTTP_ERROR",
        },
        { status: 502 }
      );
    }

    data = await res.json();
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown network error";
    captureApiError(
      error instanceof Error ? error : new Error(message),
      "/api/identify",
      "POST"
    );
    return NextResponse.json(
      {
        error: "Failed to connect to plant identification service.",
        code: "PLANTNET_NETWORK_ERROR",
      },
      { status: 502 }
    );
  }

  const candidates = (data.results ?? []).slice(0, MAX_RESULTS).map((r) => ({
    scientificName: r.species.scientificName,
    commonName: r.species.commonNames?.[0] ?? null,
    family: r.species.family.scientificNameWithoutAuthor,
    score: Math.round(r.score * 100),
    atlas: matchAtlasTree(
      r.species.scientificNameWithoutAuthor,
      allTrees as AtlasTree[],
      locale
    ),
  }));

  return NextResponse.json({ candidates } satisfies IdentifyResponse);
}
