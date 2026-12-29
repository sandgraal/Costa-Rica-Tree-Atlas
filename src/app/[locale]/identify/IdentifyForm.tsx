"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@i18n/navigation";
import { preparePhoto } from "@/lib/identify/prepare-photo";
import type { IdentifyCandidate, IdentifyResponse } from "@/lib/identify/types";

/** Below this, even the best match is more likely wrong than right. */
const UNSURE_BELOW = 50;

type Status =
  | { state: "idle" }
  | { state: "loading" }
  | { state: "error"; messageKey: ErrorKey }
  | { state: "done"; candidates: IdentifyCandidate[] };

type ErrorKey =
  | "errorMissingFile"
  | "errorUnreadable"
  | "errorRateLimited"
  | "errorQuota"
  | "errorFailed";

async function readErrorKey(response: Response): Promise<ErrorKey> {
  if (response.status === 429) return "errorRateLimited";
  const body = (await response.json().catch(() => null)) as {
    code?: string;
  } | null;
  return body?.code === "QUOTA_EXCEEDED" ? "errorQuota" : "errorFailed";
}

export default function IdentifyForm() {
  const t = useTranslations("identify");
  const locale = useLocale();
  const [photo, setPhoto] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>({ state: "idle" });
  // Guards against a slow answer for a photo that has since been replaced.
  const requestId = useRef(0);

  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl]
  );

  function choosePhoto(file: File | null) {
    requestId.current += 1;
    setPhoto(file);
    setPreviewUrl(file ? URL.createObjectURL(file) : null);
    setStatus({ state: "idle" });
  }

  async function identify(event: FormEvent) {
    event.preventDefault();
    if (!photo) {
      setStatus({ state: "error", messageKey: "errorMissingFile" });
      return;
    }

    const id = ++requestId.current;
    const finish = (next: Status) => {
      if (id === requestId.current) setStatus(next);
    };
    setStatus({ state: "loading" });

    let upload: Blob;
    try {
      upload = await preparePhoto(photo);
    } catch {
      finish({ state: "error", messageKey: "errorUnreadable" });
      return;
    }

    try {
      const body = new FormData();
      body.append("image", upload, "photo.jpg");
      body.append("locale", locale);
      const response = await fetch("/api/identify", { method: "POST", body });
      if (!response.ok) {
        finish({ state: "error", messageKey: await readErrorKey(response) });
        return;
      }
      const { candidates } = (await response.json()) as IdentifyResponse;
      finish({ state: "done", candidates });
    } catch {
      finish({ state: "error", messageKey: "errorFailed" });
    }
  }

  const loading = status.state === "loading";

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
          {t("title")}
        </h1>
        <p className="text-lg text-muted-foreground mb-8">{t("subtitle")}</p>

        <form
          onSubmit={identify}
          className="rounded-2xl border border-border bg-card p-6 shadow-sm"
        >
          <label
            htmlFor="identify-photo"
            className="block font-semibold text-foreground mb-1"
          >
            {t("uploadLabel")}
          </label>
          <p id="identify-help" className="text-sm text-muted-foreground mb-4">
            {t("uploadHelp")}
          </p>
          <input
            id="identify-photo"
            type="file"
            accept="image/*"
            aria-describedby="identify-help"
            onChange={(event) => choosePhoto(event.target.files?.[0] ?? null)}
            className="block w-full text-sm text-foreground file:mr-4 file:min-h-11 file:rounded-lg file:border-0 file:bg-muted file:px-4 file:py-2 file:font-semibold file:text-foreground"
          />

          {previewUrl && (
            // A local blob: preview; the image optimizer cannot fetch it.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt={t("previewAlt")}
              className="mt-4 max-h-80 rounded-lg object-contain"
            />
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-6 min-h-11 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 transition-colors disabled:opacity-60"
          >
            {loading ? t("loading") : t("submit")}
          </button>
          <p className="mt-4 text-sm text-muted-foreground">
            {t.rich("privacy", {
              link: (chunks) => (
                <a
                  href="https://plantnet.org"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >
                  {chunks}
                </a>
              ),
            })}
          </p>
        </form>

        <div aria-live="polite">
          {status.state === "error" && (
            <p className="mt-6 rounded-lg border border-red-500/40 bg-card p-4 text-foreground">
              {t(status.messageKey)}
            </p>
          )}
          {status.state === "done" && (
            <Results candidates={status.candidates} />
          )}
        </div>
      </div>
    </div>
  );
}

function Results({ candidates }: { candidates: IdentifyCandidate[] }) {
  const t = useTranslations("identify");

  if (candidates.length === 0) {
    return (
      <p className="mt-6 rounded-lg border border-border bg-card p-4 text-foreground">
        {t("noResults")}
      </p>
    );
  }

  return (
    <section className="mt-8">
      <h2 className="text-2xl font-bold text-foreground mb-4">
        {t("resultsTitle")}
      </h2>
      <p className="rounded-lg border border-amber-500/40 bg-card p-4 mb-4 text-foreground">
        {t("safetyWarning")}
      </p>
      {candidates[0].score < UNSURE_BELOW && (
        <p className="mb-4 text-foreground">{t("unsure")}</p>
      )}
      <ol className="space-y-4">
        {candidates.map((candidate) => (
          <li
            key={candidate.scientificName}
            className="rounded-xl border border-border bg-card p-5"
          >
            <h3 className="text-lg font-semibold italic text-foreground">
              {candidate.scientificName}
            </h3>
            <p className="text-sm text-muted-foreground">
              {[candidate.commonName, candidate.family]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <p className="mt-1 text-sm text-foreground">
              {t("matchScore", { score: candidate.score })}
            </p>
            <AtlasPages candidate={candidate} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function AtlasPages({ candidate }: { candidate: IdentifyCandidate }) {
  const t = useTranslations("identify");
  const { atlas } = candidate;

  if (!atlas) {
    return (
      <p className="mt-3 text-sm text-muted-foreground">{t("notInAtlas")}</p>
    );
  }

  return (
    <div className="mt-3 text-sm">
      <p className="text-muted-foreground">
        {t(atlas.kind === "species" ? "inAtlas" : "genusOnly")}
      </p>
      <ul className="mt-1">
        {atlas.pages.map((page) => (
          <li key={page.slug}>
            <Link
              href={`/trees/${page.slug}`}
              className="inline-block py-1 font-semibold text-primary underline"
            >
              {page.title} (<i>{page.scientificName}</i>)
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
