/**
 * Copyright (c) 2024-present Costa Rica Tree Atlas contributors
 * SPDX-License-Identifier: MIT
 *
 * Remembers a visitor's place and trees on their own device, nowhere else.
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { REGIONS, type Region } from "./index";

export const MAX_ELEVATION = 3400;

interface LivingForestState {
  region: Region;
  elevation: number;
  warming: number;
  standing: string[];
  setRegion: (region: Region) => void;
  setElevation: (elevation: number) => void;
  setWarming: (warming: number) => void;
  toggleTree: (slug: string) => void;
  clearTrees: () => void;
}

const isNumberIn = (value: unknown, max: number): value is number =>
  typeof value === "number" && value >= 0 && value <= max;

export const useLivingForest = create<LivingForestState>()(
  persist(
    (set) => ({
      region: "alajuela",
      elevation: 600,
      warming: 0,
      standing: [],
      setRegion: (region) => set({ region }),
      setElevation: (elevation) => set({ elevation }),
      setWarming: (warming) => set({ warming }),
      toggleTree: (slug) =>
        set(({ standing }) => ({
          standing: standing.includes(slug)
            ? standing.filter((s) => s !== slug)
            : [...standing, slug],
        })),
      clearTrees: () => set({ standing: [] }),
    }),
    {
      name: "cr-tree-atlas-living-forest",
      // Saved data can be old or edited by hand, so take only valid values.
      merge: (saved, current) => {
        const s = (saved ?? {}) as Partial<LivingForestState>;
        return {
          ...current,
          region: REGIONS.find((r) => r === s.region) ?? current.region,
          elevation: isNumberIn(s.elevation, MAX_ELEVATION)
            ? s.elevation
            : current.elevation,
          warming: isNumberIn(s.warming, 3) ? s.warming : current.warming,
          standing: Array.isArray(s.standing)
            ? s.standing.filter((x): x is string => typeof x === "string")
            : [],
        };
      },
    }
  )
);
