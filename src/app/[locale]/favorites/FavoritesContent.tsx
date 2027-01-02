"use client";
/* eslint-disable security/detect-object-injection -- favorites lookups are keyed by stored slugs from trusted app state and local dictionaries. */

import { useState, useEffect, useRef, useMemo } from "react";
import { useStore } from "@/lib/store";
import { followRetiredSlugs } from "@/lib/trees/retired-slugs";
import { TreeCard } from "@/components/tree";
import { ExportFavoritesButton } from "@/components/ExportFavoritesButton";
import type { ExportableTree } from "@/components/ExportFavoritesButton";
import { Link, useRouter } from "@i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import type { Tree as ContentlayerTree } from "contentlayer/generated";
import type { Locale } from "@/types/tree";

/** Lightweight tree data for the favorites page (body/raw stripped on the server). */
export type LightweightTree = Omit<ContentlayerTree, "body" | "_raw">;

interface FavoritesContentProps {
  locale: string;
  /** Trees for the current locale, pre-stripped of heavy fields (passed from server). */
  trees: LightweightTree[];
}

export function FavoritesContent({ locale, trees }: FavoritesContentProps) {
  const hydrated = useStore((state) => state._hydrated);
  const favorites = useStore((state) => state.favorites);
  const clearFavorites = useStore((state) => state.clearFavorites);
  const addFavorite = useStore((state) => state.addFavorite);
  const [selectedForCompare, setSelectedForCompare] = useState<string[]>([]);
  const [shareStatus, setShareStatus] = useState<"idle" | "copied">("idle");
  const [isSharedList, setIsSharedList] = useState(false);
  const searchParams = useSearchParams();
  const router = useRouter();
  const hasProcessedSharedList = useRef(false);

  // Handle shared list from URL - only process once after hydration
  useEffect(() => {
    if (!hydrated) return;

    const sharedTrees = searchParams.get("trees");
    if (sharedTrees && !hasProcessedSharedList.current) {
      hasProcessedSharedList.current = true;
      setIsSharedList(true);
      // Links are typed and edited by people: only keep trees that exist.
      followRetiredSlugs(sharedTrees.split(","))
        .filter((slug) => trees.some((tree) => tree.slug === slug))
        .forEach(addFavorite);
      // Without this, a reload would add trees the visitor has since removed.
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, [searchParams, addFavorite, trees, hydrated]);

  const t = useTranslations("favorites");

  // Build a slug lookup for O(1) access
  const treeLookup = useMemo(
    () => Object.fromEntries(trees.map((tr) => [tr.slug, tr])),
    [trees]
  );

  // Build export lookup (minimal fields for the export button)
  const exportLookup = useMemo<Record<string, ExportableTree>>(
    () =>
      Object.fromEntries(
        trees.map((tr) => [
          tr.slug,
          {
            slug: tr.slug,
            title: tr.title,
            scientificName: tr.scientificName,
            family: tr.family,
            maxHeight: tr.maxHeight,
            nativeRegion: tr.nativeRegion,
            uses: tr.uses,
          },
        ])
      ),
    [trees]
  );

  // Resolve favorited slugs against the lightweight lookup (only after hydration)
  const favoriteTrees = hydrated
    ? favorites
        .map((slug) => treeLookup[slug])
        .filter((tree): tree is LightweightTree => tree !== undefined)
    : [];

  const handleShare = async () => {
    const url = new URL(window.location.href);
    url.searchParams.set(
      "trees",
      favoriteTrees.map((tree) => tree.slug).join(",")
    );

    try {
      await navigator.clipboard.writeText(url.toString());
      setShareStatus("copied");
      setTimeout(() => {
        setShareStatus("idle");
      }, 2000);
    } catch {
      // Fallback for browsers that don't support clipboard API
      const textArea = document.createElement("textarea");
      textArea.value = url.toString();
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand("copy");
      document.body.removeChild(textArea);
      setShareStatus("copied");
      setTimeout(() => setShareStatus("idle"), 2000);
    }
  };

  const toggleSelectForCompare = (slug: string) => {
    setSelectedForCompare((prev) => {
      if (prev.includes(slug)) {
        return prev.filter((s) => s !== slug);
      }
      if (prev.length >= 4) {
        return prev; // Max 4 trees
      }
      return [...prev, slug];
    });
  };

  const handleCompare = () => {
    if (selectedForCompare.length >= 2) {
      router.push(`/compare?trees=${selectedForCompare.join(",")}`);
    }
  };

  return (
    <div className="py-12 px-4">
      <div className="container mx-auto max-w-6xl">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-red-100 dark:bg-red-900/30 rounded-full mb-6">
            <HeartIcon className="w-10 h-10 text-red-500" />
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-primary mb-4">
            {isSharedList ? t("sharedTitle") : t("pageTitle")}
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            {isSharedList ? t("sharedSubtitle") : t("subtitle")}
          </p>
          {isSharedList && favoriteTrees.length > 0 && (
            <p className="text-sm text-green-600 dark:text-green-400 mt-2">
              {t("addedToFavorites")}
            </p>
          )}
        </div>

        {favoriteTrees.length === 0 ? (
          /* Empty State */
          <div className="text-center py-16 bg-muted/30 rounded-2xl">
            <EmptyHeartIcon className="w-16 h-16 mx-auto text-muted-foreground/50 mb-4" />
            <h2 className="text-xl font-semibold text-foreground mb-2">
              {t("emptyTitle")}
            </h2>
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">
              {t("emptyDescription")}
            </p>
            <Link
              href="/trees"
              className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-6 py-3 rounded-lg font-medium hover:bg-primary/90 transition-colors"
            >
              {t("exploreTrees")}
              <ArrowRightIcon className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <>
            {/* Actions Bar */}
            <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
              <span className="text-sm text-muted-foreground">
                {t("treesCount", { count: favoriteTrees.length })}
              </span>
              <div className="flex flex-wrap items-center gap-3">
                {/* Export Button */}
                <ExportFavoritesButton
                  locale={locale}
                  treeLookup={exportLookup}
                />

                {/* Share Button */}
                <button
                  onClick={handleShare}
                  className="inline-flex items-center gap-2 text-sm px-4 py-2 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded-lg hover:bg-blue-200 dark:hover:bg-blue-900/50 transition-colors"
                >
                  <ShareIcon className="w-4 h-4" />
                  {shareStatus === "copied" ? t("copied") : t("shareList")}
                </button>

                {/* Compare Toggle */}
                {selectedForCompare.length === 0 ? (
                  // Rendered only when nothing is selected, and its handler was
                  // `setSelectedForCompare([])` — setting an empty array to an
                  // empty array. Clicking it did nothing, and the branch could
                  // never flip itself. It is an affordance, not an action, so it
                  // is now honestly disabled with the hint as its label.
                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    className="inline-flex items-center gap-2 text-sm px-4 py-2 bg-primary/10 text-primary rounded-lg opacity-60 cursor-not-allowed"
                    title={t("selectToCompare")}
                    aria-label={`${t("compare")} — ${t("selectToCompare")}`}
                  >
                    <CompareIcon className="w-4 h-4" aria-hidden="true" />
                    {t("compare")}
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">
                      {t("selected", { count: selectedForCompare.length })}
                    </span>
                    <button
                      onClick={handleCompare}
                      disabled={selectedForCompare.length < 2}
                      className="inline-flex items-center gap-2 text-sm px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {t("compareSelected")}
                    </button>
                    <button
                      onClick={() => setSelectedForCompare([])}
                      className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {t("cancelSelection")}
                    </button>
                  </div>
                )}

                {/* Clear Button */}
                <button
                  onClick={() => {
                    if (window.confirm(t("confirmClearAll"))) {
                      clearFavorites();
                      setSelectedForCompare([]);
                    }
                  }}
                  className="text-sm text-muted-foreground hover:text-destructive transition-colors"
                >
                  {t("clearAll")}
                </button>
              </div>
            </div>

            {/* Selection Hint */}
            {selectedForCompare.length > 0 && selectedForCompare.length < 2 && (
              <p className="text-sm text-muted-foreground text-center mb-4">
                {t("selectToCompare")}
              </p>
            )}

            {/* Favorites Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {favoriteTrees.map((tree) => (
                <div key={tree.slug} className="relative">
                  {/* Selection Checkbox Overlay */}
                  {selectedForCompare.length > 0 ||
                  favoriteTrees.length >= 2 ? (
                    <button
                      onClick={() => {
                        toggleSelectForCompare(tree.slug);
                      }}
                      aria-pressed={selectedForCompare.includes(tree.slug)}
                      aria-label={t("selectTree", { tree: tree.title })}
                      className={`absolute top-3 left-3 z-10 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
                        selectedForCompare.includes(tree.slug)
                          ? "bg-primary border-primary text-primary-foreground"
                          : "bg-white/90 dark:bg-gray-800/90 border-gray-300 dark:border-gray-600 hover:border-primary"
                      }`}
                    >
                      {selectedForCompare.includes(tree.slug) && (
                        <CheckIcon className="w-4 h-4" />
                      )}
                    </button>
                  ) : null}
                  <TreeCard tree={tree} locale={locale as Locale} />
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function HeartIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    </svg>
  );
}

function EmptyHeartIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      className={className}
      aria-hidden="true"
    >
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    </svg>
  );
}

function ArrowRightIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  );
}

function ShareIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
      <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
    </svg>
  );
}

function CompareIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="3" y="3" width="6" height="18" rx="1" />
      <rect x="15" y="3" width="6" height="18" rx="1" />
      <path d="M10 12h4" />
    </svg>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}
