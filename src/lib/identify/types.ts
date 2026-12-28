import type { AtlasMatch } from "./match-atlas";

/** Vercel rejects request bodies over 4.5 MB before the route runs. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

/** The only formats Pl@ntNet accepts. */
export const UPLOAD_TYPES = ["image/jpeg", "image/png"];

export interface IdentifyCandidate {
  scientificName: string;
  commonName: string | null;
  family: string;
  /** Pl@ntNet's confidence, 0-100. */
  score: number;
  atlas: AtlasMatch | null;
}

export interface IdentifyResponse {
  candidates: IdentifyCandidate[];
}
