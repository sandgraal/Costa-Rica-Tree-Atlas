import { NextRequest } from "next/server";

const DEFAULT_ALLOWED_ORIGINS = [
  "https://costaricatreeatlas.org",
  "https://www.costaricatreeatlas.org",
  // The same production site at its Vercel address. Preview deployments have
  // other hostnames and stay blocked.
  "https://costa-rica-tree-atlas.vercel.app",
];

// Cache allowed origins to avoid recomputing on every request
// In serverless environments, this may be computed multiple times during cold starts
// which is acceptable as the computation is idempotent
let cachedAllowedOrigins: readonly string[] | null = null;

export function getAllowedOrigins(): readonly string[] {
  // Return cached value if available
  if (cachedAllowedOrigins !== null) {
    return cachedAllowedOrigins;
  }

  const envOrigins =
    process.env.ALLOWED_ORIGINS?.split(",")
      .map((o) => o.trim())
      .filter((o) => o.length > 0) || [];

  const origins = [...DEFAULT_ALLOWED_ORIGINS, ...envOrigins];

  // In development, also allow localhost origins
  if (process.env.NODE_ENV === "development") {
    const devOrigins = process.env.DEV_ALLOWED_ORIGINS
      ? process.env.DEV_ALLOWED_ORIGINS.split(",")
          .map((o) => o.trim())
          .filter((o) => o.length > 0)
      : [
          "http://localhost:3000",
          "http://127.0.0.1:3000",
          "http://localhost:3001",
        ];

    origins.push(...devOrigins);
  }

  // Shallow freeze the array to prevent modifications and cache it
  // This is sufficient since the array only contains primitive string values
  cachedAllowedOrigins = Object.freeze(origins);
  return cachedAllowedOrigins;
}

export function validateOrigin(request: NextRequest): {
  valid: boolean;
  error?: string;
} {
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");

  const allowedOrigins = getAllowedOrigins();

  // If origin header is present, validate it strictly (don't fall back to referer)
  if (origin) {
    if (allowedOrigins.includes(origin)) {
      return { valid: true };
    }
    // Origin present but not allowed - reject immediately
    return { valid: false, error: "Origin not allowed" };
  }

  // Only check referer if origin header is not present
  if (referer) {
    try {
      const refererUrl = new URL(referer);
      const refererOrigin = `${refererUrl.protocol}//${refererUrl.host}`;
      if (allowedOrigins.includes(refererOrigin)) {
        return { valid: true };
      }
      return { valid: false, error: "Referer not allowed" };
    } catch {
      return { valid: false, error: "Invalid referer header" };
    }
  }

  // Neither origin nor referer is present
  return { valid: false, error: "Missing origin and referer headers" };
}
