/**
 * Unified client-side store using Zustand
 * Replaces: FavoritesProvider, RecentlyViewedProvider, ThemeProvider
 */

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type {
  TreeFilter,
  TreeSort,
  TreeTag,
  Distribution,
  HeightRange,
  UseCategory,
} from "@/types/tree";
import { isProvince, isRegion } from "@/lib/geo";
import { followRetiredSlugs } from "@/lib/trees/retired-slugs";

// ============================================================================
// Constants
// ============================================================================

/**
 * Storage key for Zustand persist
 * Used by both the store and the theme initialization script
 */
export const STORE_KEY = "cr-tree-atlas";

// Allowed values for persisted search preference fields — mirrors the
// HeightRange / UseCategory / SortField / SortDirection unions in types/tree.ts
const VALID_HEIGHT_RANGES = ["small", "medium", "large", "very-large"] as const;
const VALID_USE_CATEGORIES = [
  "timber",
  "medicine",
  "food",
  "ornamental",
  "environmental",
  "agriculture",
  "crafts",
] as const;
const VALID_SORT_FIELDS = ["title", "scientificName", "family"] as const;
const VALID_SORT_DIRECTIONS = ["asc", "desc"] as const;
// Mirrors the TreeTag union in types/tree.ts
const VALID_TREE_TAGS = new Set<string>([
  "native",
  "endemic",
  "introduced",
  "deciduous",
  "evergreen",
  "flowering",
  "fruit-bearing",
  "endangered",
  "national",
  "nitrogen-fixing",
  "shade-tree",
  "wildlife-food",
  "dry-forest",
  "rainforest",
  "cloud-forest",
  "timber",
  "medicinal",
  "ornamental",
]);

// ============================================================================
// Types
// ============================================================================

type Theme = "light" | "dark" | "system";
type ResolvedTheme = "light" | "dark";

interface UIState {
  searchQuery: string;
  isSearchOpen: boolean;
  isMobileNavOpen: boolean;
}

// ============================================================================
// Store Interface - Flat structure for easy access
// ============================================================================

interface StoreState {
  /**
   * Hydration state - DO NOT use this directly in components that need hydration checks
   * Instead, use: const hydrated = useStore(state => state._hydrated)
   *
   * This flag is set to true when the persist middleware completes hydration from localStorage.
   * Use this to prevent hydration mismatches when rendering persisted state (favorites, theme, etc).
   *
   * @important Never use `suppressHydrationWarning` without first checking _hydrated
   */
  _hydrated: boolean;

  // Theme (flattened for easy access)
  theme: Theme;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: Theme) => void;
  setResolvedTheme: (resolved: ResolvedTheme) => void;

  // Favorites
  favorites: string[];
  isFavorite: (slug: string) => boolean;
  toggleFavorite: (slug: string) => void;
  addFavorite: (slug: string) => void;
  removeFavorite: (slug: string) => void;
  clearFavorites: () => void;

  // Recently viewed
  recentlyViewed: string[];
  addToRecentlyViewed: (slug: string) => void;
  clearRecentlyViewed: () => void;

  // UI state
  ui: UIState;
  setSearchQuery: (query: string) => void;
  setSearchOpen: (open: boolean) => void;
  setMobileNavOpen: (open: boolean) => void;

  // Saved search preferences
  savedSearchFilter: TreeFilter | null;
  savedSearchSort: TreeSort | null;
  saveSearchPreferences: (filter: TreeFilter, sort: TreeSort) => void;
  clearSearchPreferences: () => void;
}

const MAX_RECENT_ITEMS = 10;

// ============================================================================
// Store Implementation
// ============================================================================

export const useStore = create<StoreState>()(
  persist(
    (set, get) => ({
      // Hydration state - starts false, set to true when persist middleware completes
      _hydrated: false,

      // Theme (flattened)
      theme: "system" as Theme,
      resolvedTheme: "light" as ResolvedTheme,

      setTheme: (theme) => {
        set({ theme });

        // Update DOM immediately
        updateThemeDOM(theme, get, set);
      },

      setResolvedTheme: (resolved) => {
        set({ resolvedTheme: resolved });

        // Update DOM
        applyThemeToDOM(resolved);
      },

      // Favorites
      favorites: [],

      isFavorite: (slug) => get().favorites.includes(slug),

      toggleFavorite: (slug) => {
        const { favorites } = get();
        if (favorites.includes(slug)) {
          set({ favorites: favorites.filter((s) => s !== slug) });
        } else {
          set({ favorites: [...favorites, slug] });
        }
      },

      addFavorite: (slug) => {
        const { favorites } = get();
        if (!favorites.includes(slug)) {
          set({ favorites: [...favorites, slug] });
        }
      },

      removeFavorite: (slug) => {
        set({ favorites: get().favorites.filter((s) => s !== slug) });
      },

      clearFavorites: () => set({ favorites: [] }),

      // Recently viewed
      recentlyViewed: [],

      addToRecentlyViewed: (slug) => {
        const { recentlyViewed } = get();
        const filtered = recentlyViewed.filter((s) => s !== slug);
        set({
          recentlyViewed: [slug, ...filtered].slice(0, MAX_RECENT_ITEMS),
        });
      },

      clearRecentlyViewed: () => set({ recentlyViewed: [] }),

      // UI state (not persisted)
      ui: {
        searchQuery: "",
        isSearchOpen: false,
        isMobileNavOpen: false,
      },

      setSearchQuery: (query) =>
        set((state) => ({
          ui: { ...state.ui, searchQuery: query },
        })),

      setSearchOpen: (open) =>
        set((state) => ({
          ui: { ...state.ui, isSearchOpen: open },
        })),

      setMobileNavOpen: (open) =>
        set((state) => ({
          ui: { ...state.ui, isMobileNavOpen: open },
        })),

      // Saved search preferences
      savedSearchFilter: null,
      savedSearchSort: null,

      saveSearchPreferences: (filter, sort) => {
        set({ savedSearchFilter: filter, savedSearchSort: sort });
      },

      clearSearchPreferences: () => {
        set({ savedSearchFilter: null, savedSearchSort: null });
      },
    }),
    {
      name: STORE_KEY,
      storage: createJSONStorage(() => {
        // Safely access localStorage only on the client
        if (typeof window !== "undefined") {
          return localStorage;
        }
        // Return a no-op storage for SSR
        return {
          getItem: () => null,
          setItem: () => {},
          removeItem: () => {},
        };
      }),
      /**
       * Called when the store is rehydrated from localStorage
       * This is where we set _hydrated to true and validate persisted data
       */
      onRehydrateStorage: () => (state, error) => {
        if (error) {
          console.error("Failed to hydrate store from localStorage:", error);
          // Clear corrupted data
          try {
            localStorage.removeItem(STORE_KEY);
          } catch {
            // Ignore if localStorage is not accessible
          }
        }

        if (state) {
          // Validate and sanitize persisted data
          if (!Array.isArray(state.favorites)) {
            state.favorites = [];
          }
          if (!Array.isArray(state.recentlyViewed)) {
            state.recentlyViewed = [];
          }
          state.favorites = followRetiredSlugs(state.favorites);
          state.recentlyViewed = followRetiredSlugs(state.recentlyViewed);
          // Validate theme
          if (!["light", "dark", "system"].includes(state.theme)) {
            state.theme = "system";
          }

          // Validate savedSearchFilter: must be a plain object (or null)
          if (
            state.savedSearchFilter !== null &&
            (typeof state.savedSearchFilter !== "object" ||
              Array.isArray(state.savedSearchFilter))
          ) {
            state.savedSearchFilter = null;
          } else if (state.savedSearchFilter) {
            // Narrow for easier manipulation
            const filter = state.savedSearchFilter as TreeFilter;

            // Validate heightRange: must be an array of valid values (or undefined)
            if (filter.heightRange !== undefined) {
              if (Array.isArray(filter.heightRange)) {
                filter.heightRange = filter.heightRange.filter(
                  (h): h is HeightRange =>
                    typeof h === "string" &&
                    (VALID_HEIGHT_RANGES as readonly string[]).includes(h)
                );
                if (filter.heightRange.length === 0) {
                  delete filter.heightRange;
                }
              } else {
                // Migrate old scalar value to array
                const val = filter.heightRange as unknown as string;
                if (
                  typeof val === "string" &&
                  (VALID_HEIGHT_RANGES as readonly string[]).includes(val)
                ) {
                  filter.heightRange = [val as HeightRange];
                } else {
                  delete filter.heightRange;
                }
              }
            }

            // Validate useCategory: must be an array of valid values (or undefined)
            if (filter.useCategory !== undefined) {
              if (Array.isArray(filter.useCategory)) {
                filter.useCategory = filter.useCategory.filter(
                  (c): c is UseCategory =>
                    typeof c === "string" &&
                    (VALID_USE_CATEGORIES as readonly string[]).includes(c)
                );
                if (filter.useCategory.length === 0) {
                  delete filter.useCategory;
                }
              } else {
                // Migrate old scalar value to array
                const val = filter.useCategory as unknown as string;
                if (
                  typeof val === "string" &&
                  (VALID_USE_CATEGORIES as readonly string[]).includes(val)
                ) {
                  filter.useCategory = [val as UseCategory];
                } else {
                  delete filter.useCategory;
                }
              }
            }

            // Validate family: must be an array of strings (or undefined)
            if (filter.family !== undefined) {
              if (Array.isArray(filter.family)) {
                filter.family = filter.family.filter(
                  (f): f is string => typeof f === "string" && f.length > 0
                );
                if (filter.family.length === 0) {
                  delete filter.family;
                }
              } else {
                // Migrate old scalar value to array
                const val = filter.family as unknown as string;
                if (typeof val === "string" && val.length > 0) {
                  filter.family = [val];
                } else {
                  delete filter.family;
                }
              }
            }

            // Validate conservationStatus: must be an array of strings (or undefined)
            if (filter.conservationStatus !== undefined) {
              if (Array.isArray(filter.conservationStatus)) {
                filter.conservationStatus = filter.conservationStatus.filter(
                  (s): s is string => typeof s === "string" && s.length > 0
                );
                if (filter.conservationStatus.length === 0) {
                  delete filter.conservationStatus;
                }
              } else {
                // Migrate old scalar value to array
                const val = filter.conservationStatus as unknown as string;
                if (typeof val === "string" && val.length > 0) {
                  filter.conservationStatus = [val];
                } else {
                  delete filter.conservationStatus;
                }
              }
            }

            // Ensure tags is a string array if present; otherwise remove it
            if (filter.tags !== undefined) {
              if (Array.isArray(filter.tags)) {
                filter.tags = filter.tags.filter(
                  (tag): tag is TreeTag =>
                    typeof tag === "string" && VALID_TREE_TAGS.has(tag)
                );
                if (filter.tags.length === 0) {
                  delete filter.tags;
                }
              } else {
                delete filter.tags;
              }
            }

            // Ensure distribution is a string array if present; otherwise remove it
            if (filter.distribution !== undefined) {
              if (Array.isArray(filter.distribution)) {
                filter.distribution = filter.distribution.filter(
                  (value): value is Distribution =>
                    typeof value === "string" &&
                    (isProvince(value) || isRegion(value))
                );
                if (filter.distribution.length === 0) {
                  delete filter.distribution;
                }
              } else {
                delete filter.distribution;
              }
            }
          }

          // Validate savedSearchSort: must be a plain object (or null)
          if (
            state.savedSearchSort !== null &&
            (typeof state.savedSearchSort !== "object" ||
              Array.isArray(state.savedSearchSort))
          ) {
            state.savedSearchSort = null;
          } else if (state.savedSearchSort) {
            if (
              !(VALID_SORT_FIELDS as readonly string[]).includes(
                state.savedSearchSort.field
              ) ||
              !(VALID_SORT_DIRECTIONS as readonly string[]).includes(
                state.savedSearchSort.direction
              )
            ) {
              state.savedSearchSort = null;
            }
          }

          // Sync with DOM theme set by blocking script
          if (typeof document !== "undefined") {
            const dataTheme = document.documentElement.getAttribute(
              "data-theme"
            ) as ResolvedTheme | null;
            const hasClass =
              document.documentElement.classList.contains("dark") ||
              document.documentElement.classList.contains("light");

            if (dataTheme && (dataTheme === "dark" || dataTheme === "light")) {
              state.resolvedTheme = dataTheme;

              // Ensure class is in sync
              if (!hasClass) {
                document.documentElement.classList.add(dataTheme);
              }
            }
          }

          // Mark as hydrated - this must be the last operation
          state._hydrated = true;
        } else {
          // No state: localStorage was empty, or held JSON that failed to
          // parse (the error branch above just cleared it).
          //
          // `_hydrated` used to be set ONLY inside `if (state)`, so a user with
          // one corrupted entry stayed `_hydrated: false` forever. Components
          // gate their rendering on this flag (see its doc comment), which
          // meant favorites and recently-viewed silently never appeared, with
          // no recovery short of clearing site data by hand.
          //
          // Deferred to a microtask because this callback can run during the
          // `create()` call itself, before `useStore` is assigned.
          queueMicrotask(() => {
            useStore.setState({ _hydrated: true });
          });
        }
      },
      partialize: (state) => ({
        theme: state.theme,
        favorites: state.favorites,
        recentlyViewed: state.recentlyViewed,
        savedSearchFilter: state.savedSearchFilter,
        savedSearchSort: state.savedSearchSort,
        // Explicitly exclude _hydrated from persistence
      }),
    }
  )
);

// ============================================================================
// DOM Helper Functions
// ============================================================================

/**
 * Apply a resolved theme to the DOM
 */
function applyThemeToDOM(resolved: ResolvedTheme) {
  if (typeof document === "undefined") return;

  document.documentElement.classList.remove("light", "dark");
  document.documentElement.classList.add(resolved);
  document.documentElement.setAttribute("data-theme", resolved);
  document.documentElement.style.colorScheme = resolved;
}

/**
 * Update theme in DOM based on theme setting
 * Resolves 'system' to actual theme and applies to DOM
 */
function updateThemeDOM(
  theme: Theme,
  get: () => StoreState,
  set: (partial: Partial<StoreState>) => void
) {
  if (typeof document === "undefined") return;

  let resolved: ResolvedTheme;
  if (theme === "system") {
    resolved = window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  } else {
    resolved = theme;
  }

  applyThemeToDOM(resolved);

  // Update resolved theme in store
  set({ resolvedTheme: resolved });
}

// ============================================================================
// Hooks for common patterns
// ============================================================================

export function useFavorite(slug: string) {
  const isFavorite = useStore((state) => state.favorites.includes(slug));
  const toggleFavorite = useStore((state) => state.toggleFavorite);
  return { isFavorite, toggle: () => toggleFavorite(slug) };
}
