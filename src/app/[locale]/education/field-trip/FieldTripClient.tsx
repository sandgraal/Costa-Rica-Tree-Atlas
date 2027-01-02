"use client";

import { useEffect, useState } from "react";
import { Link } from "@i18n/navigation";
import Image from "next/image";
import { getDateLocale } from "@/lib/i18n";
import { foldForSearch } from "@/lib/search-text";
import { TripMap } from "./TripMap";
import { readLocation, toCsv } from "./trip-tools";
import { useFieldTripReducer } from "./useFieldTripReducer";
import { useTranslations, useLocale } from "next-intl";

interface Tree {
  title: string;
  scientificName: string;
  family: string;
  slug: string;
  featuredImage?: string;
  conservationStatus?: string;
  nativeRegion?: string;
  tags?: string[];
}

interface FieldTripClientProps {
  trees: Tree[];
}

const FIELD_TRIP_STORAGE_KEY = "costa-rica-tree-atlas-field-trip";

export default function FieldTripClient({ trees }: FieldTripClientProps) {
  const [state, dispatch] = useFieldTripReducer();
  const t = useTranslations("fieldTrip");
  const locale = useLocale();
  const [locationStatus, setLocationStatus] = useState("");

  // Extract unique families from trees
  const families = Array.from(
    new Set(trees.map((tree) => tree.family).filter(Boolean))
  ).sort();

  // Load saved data
  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const saved = localStorage.getItem(FIELD_TRIP_STORAGE_KEY);
      if (saved) {
        const data = JSON.parse(saved);
        dispatch({
          type: "LOAD_SAVED_DATA",
          payload: {
            spottedTrees: data.spottedTrees || [],
            currentTrip: data.currentTrip || null,
            recordLocation: data.recordLocation === true,
          },
        });
      }
    } catch (e) {
      console.error("Failed to parse field trip data:", e);
    }

    // Check online status
    dispatch({ type: "SET_OFFLINE", payload: !navigator.onLine });
    const handleOnline = () => {
      dispatch({ type: "SET_OFFLINE", payload: false });
    };
    const handleOffline = () => {
      dispatch({ type: "SET_OFFLINE", payload: true });
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [dispatch]);

  // Save data
  useEffect(() => {
    try {
      localStorage.setItem(
        FIELD_TRIP_STORAGE_KEY,
        JSON.stringify({
          spottedTrees: state.spottedTrees,
          currentTrip: state.currentTrip,
          recordLocation: state.recordLocation,
        })
      );
    } catch (e) {
      console.error("Failed to save field trip data:", e);
    }
  }, [state.spottedTrees, state.currentTrip, state.recordLocation]);

  const tips = [t("tip1"), t("tip2"), t("tip3"), t("tip4"), t("tip5")];

  const handleStartTrip = () => {
    if (state.setup.tripName.trim()) {
      dispatch({
        type: "START_TRIP",
        payload: state.setup.tripName,
      });
    }
  };

  const handleEndTrip = () => {
    dispatch({ type: "END_TRIP" });
  };

  const openNotes = (slug: string) => {
    const tree = trees.find((item) => item.slug === slug);
    const spotted = state.spottedTrees.find((item) => item.slug === slug);
    if (!tree || !spotted) return;
    setLocationStatus("");
    dispatch({
      type: "OPEN_NOTE_MODAL",
      payload: { tree, currentNote: spotted.notes },
    });
  };

  const saveLocation = async (tree: Pick<Tree, "slug" | "title">) => {
    setLocationStatus(t("locationSearching", { tree: tree.title }));
    const result = await readLocation();
    if (typeof result === "string") {
      setLocationStatus(
        result === "denied"
          ? t("locationDenied")
          : t("locationUnavailable", { tree: tree.title })
      );
      return;
    }
    dispatch({
      type: "SET_LOCATION",
      payload: { slug: tree.slug, location: result },
    });
    setLocationStatus(t("locationSaved", { tree: tree.title }));
  };

  const handleRecordLocation = async (record: boolean) => {
    dispatch({ type: "SET_RECORD_LOCATION", payload: record });
    setLocationStatus("");
    // Ask for permission now, not when the first tree is ticked.
    if (record && (await readLocation()) === "denied") {
      dispatch({ type: "SET_RECORD_LOCATION", payload: false });
      setLocationStatus(t("locationDenied"));
    }
  };

  const handleSpotTree = (tree: Tree) => {
    if (state.spottedTrees.some((s) => s.slug === tree.slug)) {
      openNotes(tree.slug);
      return;
    }
    // Tick first: finding the position can take a while or fail.
    dispatch({
      type: "SPOT_TREE",
      payload: {
        slug: tree.slug,
        timestamp: new Date().toISOString(),
        notes: "",
      },
    });
    if (state.recordLocation) void saveLocation(tree);
  };

  const handleSaveNote = () => {
    if (state.modal.selectedTree) {
      dispatch({
        type: "UPDATE_NOTE",
        payload: {
          slug: state.modal.selectedTree.slug,
          note: state.modal.noteInput,
        },
      });
    }
  };

  const handleRemoveSpotted = (slug: string) => {
    dispatch({ type: "REMOVE_SPOTTED", payload: slug });
  };

  const handleExportData = () => {
    const rows = state.spottedTrees.map((spotted) => {
      const tree = trees.find((item) => item.slug === spotted.slug);
      return [
        tree?.title ?? spotted.slug,
        tree?.scientificName ?? "",
        tree?.family ?? "",
        new Date(spotted.timestamp).toLocaleString(getDateLocale(locale)),
        spotted.notes,
        spotted.location?.lat ?? "",
        spotted.location?.lng ?? "",
      ];
    });
    const header = [
      t("exportTree"),
      t("exportScientificName"),
      t("exportFamily"),
      t("exportDate"),
      t("notes"),
      t("exportLatitude"),
      t("exportLongitude"),
    ];
    const blob = new Blob([toCsv([header, ...rows])], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${foldForSearch(state.currentTrip || t("exportFileName")).replace(/[^a-z0-9]+/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClearAll = () => {
    if (confirm(t("confirmClearAll"))) {
      dispatch({ type: "CLEAR_ALL" });
    }
  };

  const query = foldForSearch(state.ui.searchQuery);
  const filteredTrees = trees.filter((tree) => {
    const matchesSearch =
      foldForSearch(tree.title).includes(query) ||
      foldForSearch(tree.scientificName).includes(query);
    const matchesFamily =
      state.ui.selectedFamily === "all" ||
      tree.family === state.ui.selectedFamily;
    const matchesSpotted =
      !state.ui.showOnlySpotted ||
      state.spottedTrees.some((s) => s.slug === tree.slug);
    return matchesSearch && matchesFamily && matchesSpotted;
  });

  const spottedFamilies = new Set(
    state.spottedTrees
      .map((s) => trees.find((tr) => tr.slug === s.slug)?.family)
      .filter(Boolean)
  );

  return (
    <div className="min-h-screen">
      {/* Header */}
      <div className="bg-gradient-to-b from-green-600 to-green-700 text-white py-8 px-4">
        <div className="container mx-auto max-w-4xl">
          <Link
            href="/education"
            className="text-green-200 hover:text-white text-sm mb-4 inline-block"
          >
            {t("backToEducation")}
          </Link>

          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold flex items-center gap-3">
                <span>🥾</span> {t("title")}
              </h1>
              <p className="text-green-100 mt-1">{t("subtitle")}</p>
            </div>

            {state.ui.isOffline && (
              <div className="bg-yellow-500/20 border border-yellow-400/50 rounded-lg px-4 py-2 text-sm">
                <div className="font-medium">📴 {t("offlineMode")}</div>
                <div className="text-yellow-100 text-xs">
                  {t("offlineNote")}
                </div>
              </div>
            )}
          </div>

          {/* Trip Status */}
          <div className="mt-6">
            {state.currentTrip ? (
              <div className="bg-white/10 rounded-xl p-4 flex items-center justify-between">
                <div>
                  <div className="text-sm text-green-200">
                    {t("tripInProgress")}
                  </div>
                  <div className="text-xl font-bold">{state.currentTrip}</div>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={handleEndTrip}
                    className="px-4 py-2 bg-red-500/80 rounded-lg hover:bg-red-500 transition-colors text-sm"
                  >
                    {t("endTrip")}
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => {
                  dispatch({ type: "TOGGLE_START_MODAL" });
                }}
                className="w-full py-4 bg-white/20 rounded-xl hover:bg-white/30 transition-colors font-semibold text-lg"
              >
                {t("startTrip")}
              </button>
            )}
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-4 mt-6">
            <div className="bg-white/10 rounded-xl p-4 text-center">
              <div className="text-3xl font-bold">
                {state.spottedTrees.length}
              </div>
              <div className="text-sm text-green-200">{t("treesSpotted")}</div>
            </div>
            <div className="bg-white/10 rounded-xl p-4 text-center">
              <div className="text-3xl font-bold">{spottedFamilies.size}</div>
              <div className="text-sm text-green-200">
                {t("familiesSpotted")}
              </div>
            </div>
            <div className="bg-white/10 rounded-xl p-4 text-center">
              <div className="text-3xl font-bold">
                {trees.length === 0
                  ? 0
                  : Math.round(
                      (state.spottedTrees.length / trees.length) * 100
                    )}
                %
              </div>
              <div className="text-sm text-green-200">{t("progress")}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto max-w-4xl px-4 py-6">
        {/* Field Trip Map */}
        {state.spottedTrees.length > 0 && (
          <TripMap
            trees={state.spottedTrees.map(({ slug, location }) => ({
              slug,
              title: trees.find((tree) => tree.slug === slug)?.title ?? slug,
              location,
            }))}
            onSelect={openNotes}
          />
        )}

        {/* Quick Tips */}
        <div className="bg-yellow-50 dark:bg-yellow-900/20 rounded-xl p-4 mb-6 border border-yellow-200 dark:border-yellow-800">
          <h3 className="font-semibold text-yellow-800 dark:text-yellow-200 mb-2 flex items-center gap-2">
            <span>💡</span> {t("quickTips")}
          </h3>
          <ul className="text-sm text-yellow-700 dark:text-yellow-300 space-y-1">
            {tips.map((tip, i) => (
              <li key={i} className="flex items-start gap-2">
                <span>•</span> {tip}
              </li>
            ))}
          </ul>
        </div>

        {/* Filters */}
        <div className="bg-card rounded-xl border border-border p-4 mb-6 space-y-4">
          <input
            type="text"
            value={state.ui.searchQuery}
            onChange={(e) => {
              dispatch({ type: "SET_SEARCH_QUERY", payload: e.target.value });
            }}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
            className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground"
          />

          <div className="flex flex-wrap gap-4">
            <select
              value={state.ui.selectedFamily}
              aria-label={t("filterByFamily")}
              onChange={(e) =>
                dispatch({
                  type: "SET_SELECTED_FAMILY",
                  payload: e.target.value,
                })
              }
              className="px-4 py-2 rounded-lg border border-border bg-background"
            >
              <option value="all">{t("allFamilies")}</option>
              {families.map((family) => (
                <option key={family} value={family}>
                  {family}
                </option>
              ))}
            </select>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={state.ui.showOnlySpotted}
                onChange={() => {
                  dispatch({ type: "TOGGLE_SHOW_ONLY_SPOTTED" });
                }}
                className="w-5 h-5 rounded"
              />
              <span className="text-sm">{t("showSpotted")}</span>
            </label>

            {state.spottedTrees.length > 0 && (
              <div className="flex items-center gap-4 ml-auto">
                <button
                  onClick={handleExportData}
                  className="text-sm text-primary hover:underline"
                >
                  {t("exportData")}
                </button>
                <button
                  onClick={handleClearAll}
                  className="text-sm text-red-700 dark:text-red-400 hover:underline"
                >
                  {t("clearAll")}
                </button>
              </div>
            )}
          </div>

          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={state.recordLocation}
              onChange={(e) => void handleRecordLocation(e.target.checked)}
              className="w-5 h-5 rounded shrink-0"
            />
            <span className="text-sm">
              {t("recordLocation")}
              <span className="block text-muted-foreground">
                {t("recordLocationNote")}
              </span>
            </span>
          </label>
          <p
            role="status"
            className="text-sm text-muted-foreground empty:hidden"
          >
            {locationStatus}
          </p>
        </div>

        {/* Tree List */}
        <div className="grid gap-3">
          {filteredTrees.map((tree) => {
            const spotted = state.spottedTrees.find(
              (s) => s.slug === tree.slug
            );
            const isSpotted = !!spotted;

            return (
              <div
                key={tree.slug}
                className={`bg-card rounded-xl border-2 overflow-hidden transition-all ${
                  isSpotted
                    ? "border-green-500 bg-green-500/5"
                    : "border-border hover:border-primary/30"
                }`}
              >
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-x-4 gap-y-3 p-4">
                  {/* Checkbox / Spotted Indicator */}
                  <button
                    onClick={() => {
                      handleSpotTree(tree);
                    }}
                    aria-label={
                      isSpotted
                        ? t("spottedTree", { tree: tree.title })
                        : t("markTreeAsSpotted", { tree: tree.title })
                    }
                    className={`w-12 h-12 rounded-full flex items-center justify-center text-2xl shrink-0 transition-all ${
                      isSpotted
                        ? "bg-green-500 text-white"
                        : "bg-muted hover:bg-primary/10"
                    }`}
                  >
                    {isSpotted ? "✓" : "○"}
                  </button>

                  {/* Tree Image */}
                  {tree.featuredImage && (
                    <div className="w-16 h-16 relative rounded-lg overflow-hidden shrink-0">
                      <Image
                        src={tree.featuredImage}
                        alt={tree.title}
                        fill
                        className="object-cover"
                        sizes="64px"
                      />
                    </div>
                  )}

                  {/* Tree Info */}
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-foreground">
                      {tree.title}
                    </h3>
                    <p className="text-sm text-muted-foreground italic">
                      {tree.scientificName}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 mt-1 text-xs">
                      <span className="px-2 py-0.5 bg-primary/10 text-primary rounded">
                        {tree.family}
                      </span>
                      {tree.conservationStatus && (
                        <span className="px-2 py-0.5 bg-orange-500/10 text-orange-600 rounded">
                          {tree.conservationStatus}
                        </span>
                      )}
                    </div>
                    {spotted?.notes && (
                      <p className="text-sm text-muted-foreground mt-2 bg-muted/50 rounded px-2 py-1">
                        📝 {spotted.notes}
                      </p>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-end gap-2 w-full sm:w-auto shrink-0">
                    {isSpotted && (
                      <button
                        onClick={() => openNotes(tree.slug)}
                        className="px-3 py-1.5 text-sm bg-muted rounded-lg hover:bg-muted/80"
                      >
                        {t("addNote")}
                      </button>
                    )}
                    <Link
                      href={`/trees/${tree.slug}`}
                      className="px-3 py-1.5 text-sm bg-primary/10 text-primary rounded-lg hover:bg-primary/20"
                    >
                      {t("viewDetails")}
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {filteredTrees.length === 0 && (
          <div className="text-center py-12">
            <div className="text-5xl mb-4">🔍</div>
            <p className="text-muted-foreground">{t("noTreesFound")}</p>
          </div>
        )}
      </div>

      {/* Start Trip Modal */}
      {state.ui.showStartModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-card rounded-2xl p-6 max-w-md w-full">
            <h2 className="text-xl font-bold mb-4">{t("startTrip")}</h2>
            <label className="block mb-4">
              <span className="text-sm font-medium">{t("tripNameLabel")}</span>
              <input
                type="text"
                value={state.setup.tripName}
                onChange={(e) => {
                  dispatch({ type: "SET_TRIP_NAME", payload: e.target.value });
                }}
                placeholder={t("tripNamePlaceholder")}
                className="mt-1 w-full px-4 py-3 rounded-xl border border-border bg-background"
                autoFocus
              />
            </label>
            <div className="flex gap-3">
              <button
                onClick={() => dispatch({ type: "TOGGLE_START_MODAL" })}
                className="flex-1 py-2 bg-muted rounded-xl hover:bg-muted/80"
              >
                {t("cancel")}
              </button>
              <button
                onClick={handleStartTrip}
                disabled={!state.setup.tripName.trim()}
                className="flex-1 py-2 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 disabled:opacity-50"
              >
                {t("startTrip")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Note Modal */}
      {state.modal.selectedTree && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-card rounded-2xl p-6 max-w-md w-full">
            <h2 className="text-xl font-bold mb-2">
              {state.modal.selectedTree.title}
            </h2>
            <p className="text-sm text-muted-foreground mb-4">
              {state.modal.selectedTree.scientificName}
            </p>
            <label className="block mb-4">
              <span className="text-sm font-medium">{t("notes")}</span>
              <textarea
                value={state.modal.noteInput}
                onChange={(e) => {
                  dispatch({ type: "SET_NOTE_INPUT", payload: e.target.value });
                }}
                placeholder={t("notePlaceholder")}
                rows={4}
                className="mt-1 w-full px-4 py-3 rounded-xl border border-border bg-background resize-none"
                autoFocus
              />
            </label>
            <button
              type="button"
              onClick={() => {
                if (state.modal.selectedTree) {
                  void saveLocation(state.modal.selectedTree);
                }
              }}
              className="text-sm text-primary hover:underline mb-4"
            >
              📍 {t("useCurrentLocation")}
            </button>
            <p
              role="status"
              className="text-sm text-muted-foreground mb-4 empty:hidden"
            >
              {locationStatus}
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => {
                  if (state.modal.selectedTree) {
                    handleRemoveSpotted(state.modal.selectedTree.slug);
                  }
                }}
                className="w-full sm:w-auto px-4 py-2 bg-red-500/10 text-red-700 dark:text-red-400 rounded-xl hover:bg-red-500/20"
              >
                {t("removeSpotted")}
              </button>
              <div className="flex-1" />
              <button
                onClick={() => {
                  dispatch({ type: "CLOSE_NOTE_MODAL" });
                }}
                className="px-4 py-2 bg-muted rounded-xl hover:bg-muted/80"
              >
                {t("cancel")}
              </button>
              <button
                onClick={handleSaveNote}
                className="px-4 py-2 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90"
              >
                {t("save")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
