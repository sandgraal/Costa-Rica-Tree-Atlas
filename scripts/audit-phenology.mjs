#!/usr/bin/env node

/**
 * Copyright (c) 2024-present Costa Rica Tree Atlas contributors
 * SPDX-License-Identifier: MIT
 *
 * Check every claimed flowering/fruiting season against dated field records.
 *
 * For each species this asks iNaturalist how many Costa Rican observations
 * were annotated "Flowers" or "Fruits or Seeds" in each month, and how many
 * observations of any kind were made in each month. The second number matters:
 * people walk more in the dry season, so a raw count would "confirm" any claim
 * that includes March. A claim is supported only when annotated records fall
 * inside the claimed months more often than that species' own observation
 * effort predicts, and contradicted only when they do so less often (one-sided
 * exact binomial, p <= 0.05, at least MIN_RECORDS records).
 *
 * This never edits content. A contradiction is a question for a person:
 * "Fruits or Seeds" includes unripe fruit and old pods that hang for months.
 *
 * Usage:
 *   node scripts/audit-phenology.mjs                 # fetch and write report
 *   node scripts/audit-phenology.mjs --tree=ojoche   # one species, print only
 *   node scripts/audit-phenology.mjs --offline       # re-judge saved counts
 *   node scripts/audit-phenology.mjs --dry-run       # do not write
 *   node scripts/audit-phenology.mjs --json
 */

import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import matter from "gray-matter";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const TREES_DIR = join(ROOT, "content", "trees", "en");
const REPORT = join(ROOT, "reports", "phenology-evidence.json");

const API = "https://api.inaturalist.org/v1";
const COSTA_RICA = 6924;
const FLOWERS = 13;
const FRUITS = 14;
const VASCULAR_PLANTS = 211194;
const PAGE = 500;
const DELAY_MS = 1100; // iNaturalist asks for about 60 requests a minute.

export const MIN_RECORDS = 8;
export const ALPHA = 0.05;

/**
 * Names iNaturalist files under another name that its own search gets wrong:
 * "Pachira quinata" (pochote) comes back as Bombax ceiba, an Asian tree.
 */
const FILED_AS = { "Pachira quinata": "Pochota fendleri" };

export const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

/** Claimed season as twelve booleans; "all-year" spellings mean every month. */
export function claimedMonths(season = []) {
  const all = season.some((m) => m === "all-year" || m === "year-round");
  return MONTHS.map((m) => all || season.includes(m));
}

/** P(X <= k) for X ~ Binomial(n, p). */
export function binomialAtMost(k, n, p) {
  if (k < 0) return 0;
  if (k >= n || p <= 0) return 1;
  if (p >= 1) return 0;
  let logTerm = n * Math.log(1 - p);
  let sum = Math.exp(logTerm);
  for (let i = 1; i <= k; i++) {
    logTerm += Math.log((n - i + 1) / i) + Math.log(p / (1 - p));
    sum += Math.exp(logTerm);
  }
  return Math.min(1, sum);
}

/** Judge one claimed season against monthly records and monthly effort. */
export function judge(season, records, effort) {
  const claimed = claimedMonths(season);
  const sum = (xs) => xs.reduce((a, b) => a + b, 0);
  const inside = (xs) => sum(xs.filter((_, i) => claimed[i]));
  const n = sum(records);
  const span = claimed.filter(Boolean).length;
  if (span === 0) return { verdict: "no-claim", records: n };
  if (span === 12) return { verdict: "untestable", records: n };
  if (n < MIN_RECORDS) return { verdict: "too-few-records", records: n };

  const hits = inside(records);
  const expected = inside(effort) / sum(effort);
  const low = binomialAtMost(hits, n, expected);
  const high = 1 - binomialAtMost(hits - 1, n, expected);
  const verdict =
    high <= ALPHA ? "supported" : low <= ALPHA ? "contradicted" : "unclear";
  return {
    verdict,
    records: n,
    insideShare: Number((hits / n).toFixed(2)),
    expectedShare: Number(expected.toFixed(2)),
  };
}

/**
 * One species rarely has enough records to judge, but all of them together
 * do. Compares records inside the claimed months with what effort alone
 * predicts, over every distinct native species with a testable claim.
 */
export function judgeTogether(rows) {
  let records = 0;
  let inside = 0;
  let expected = 0;
  let variance = 0;
  for (const { season, counts, effort } of rows) {
    const claimed = claimedMonths(season);
    const span = claimed.filter(Boolean).length;
    const total = (xs) => xs.reduce((a, b) => a + b, 0);
    const n = total(counts);
    if (span === 0 || span === 12 || n === 0) continue;
    const share = total(effort.filter((_, i) => claimed[i])) / total(effort);
    records += n;
    inside += total(counts.filter((_, i) => claimed[i]));
    expected += n * share;
    variance += n * share * (1 - share);
  }
  if (records === 0) return { records };
  return {
    records,
    insideShare: Number((inside / records).toFixed(3)),
    expectedShare: Number((expected / records).toFixed(3)),
    z: Number(((inside - expected) / Math.sqrt(variance)).toFixed(1)),
  };
}

let nextSlot = 0;

/** Starts requests at a polite rate; slow answers may overlap. */
async function get(path, params) {
  const url = `${API}/${path}?${new URLSearchParams(params)}`;
  for (let attempt = 1; ; attempt++) {
    const start = Math.max(Date.now(), nextSlot);
    nextSlot = start + DELAY_MS * attempt;
    await new Promise((resolve) => setTimeout(resolve, start - Date.now()));
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": "tree-phenology-check/1.0" },
        signal: AbortSignal.timeout(30_000),
      });
      if (response.ok) return await response.json();
      if (attempt >= 4) throw new Error(`HTTP ${response.status} for ${path}`);
    } catch (error) {
      if (attempt >= 4) throw error;
    }
  }
}

const speciesCounts = (params) =>
  get("observations/species_counts", {
    place_id: COSTA_RICA,
    per_page: PAGE,
    ...params,
  });

/**
 * Scientific name -> taxon. Reads the list of vascular plants recorded in
 * Costa Rica (about 20 requests) and looks up only the leftovers one by one:
 * synonyms, and species never observed there.
 */
async function resolveTaxa(names, known) {
  const found = new Map(known);
  const missing = names.filter((name) => !found.has(name));
  if (missing.length === 0) return found;
  const listed = new Map();
  const add = ({ results }) => {
    for (const { taxon } of results) {
      listed.set(taxon.name.toLowerCase(), { id: taxon.id, name: taxon.name });
    }
  };
  const first = await speciesCounts({ taxon_id: VASCULAR_PLANTS });
  add(first);
  const pages = Math.ceil(first.total_results / PAGE);
  await Promise.all(
    Array.from({ length: pages - 1 }, async (_, i) =>
      add(await speciesCounts({ taxon_id: VASCULAR_PLANTS, page: i + 2 }))
    )
  );
  await Promise.all(
    missing.map(async (name) => {
      const filedAs = FILED_AS[name] ?? name;
      const wanted = filedAs.toLowerCase();
      if (listed.has(wanted)) return found.set(name, listed.get(wanted));
      const { results } = await get("taxa", { q: filedAs, per_page: 10 });
      const hit =
        results.find((t) => t.name.toLowerCase() === wanted) ??
        results.find((t) => t.matched_term?.toLowerCase() === wanted);
      if (hit) found.set(name, { id: hit.id, name: hit.name });
    })
  );
  return found;
}

/** Monthly counts for every taxon at once: twelve requests, not one per tree. */
async function monthlyCounts(ids, annotation) {
  const counts = new Map(ids.map((id) => [id, Array(12).fill(0)]));
  await Promise.all(
    MONTHS.map(async (_, i) => {
      const { results } = await speciesCounts({
        taxon_id: ids.join(","),
        month: i + 1,
        ...(annotation && { term_id: 12, term_value_id: annotation }),
      });
      for (const { taxon, count } of results) {
        if (counts.has(taxon.id)) counts.get(taxon.id)[i] = count;
      }
    })
  );
  return counts;
}

async function fetchCounts(trees, known) {
  const names = [...new Set(trees.map((t) => t.scientificName))];
  const taxa = await resolveTaxa(names, known);
  const ids = [...new Set([...taxa.values()].map((t) => t.id))];
  const [effort, flowers, fruits] = await Promise.all([
    monthlyCounts(ids),
    monthlyCounts(ids, FLOWERS),
    monthlyCounts(ids, FRUITS),
  ]);
  return new Map(
    [...taxa].map(([name, { id, name: iNaturalistName }]) => [
      name,
      {
        taxonId: id,
        iNaturalistName,
        effort: effort.get(id),
        flowers: flowers.get(id),
        fruits: fruits.get(id),
      },
    ])
  );
}

function loadTrees(only) {
  return readdirSync(TREES_DIR)
    .filter((f) => f.endsWith(".mdx"))
    .map((f) => matter(readFileSync(join(TREES_DIR, f), "utf8")).data)
    .filter((t) => !only || t.slug === only)
    .sort((a, b) => a.slug.localeCompare(b.slug));
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    console.log(
      [
        "Check claimed flowering/fruiting months against iNaturalist records.",
        "",
        "  --tree=SLUG  one species; prints and does not write the report",
        "  --offline    re-judge the counts already in the report",
        "  --refresh-names  look every species name up again",
        "  --dry-run    do not write the report",
        "  --json       machine-readable output",
      ].join("\n")
    );
    return;
  }
  const only = args.find((a) => a.startsWith("--tree="))?.split("=")[1];
  const offline = args.includes("--offline");
  const saved = existsSync(REPORT)
    ? JSON.parse(readFileSync(REPORT, "utf8"))
    : { species: {} };
  if (offline && !Object.keys(saved.species).length) {
    throw new Error("No saved counts. Run once without --offline.");
  }

  const trees = loadTrees(only);
  // Taxon ids found by an earlier run are reused, which halves the requests.
  const known = Object.values(saved.species)
    .filter((s) => s.taxonId && !args.includes("--refresh-names"))
    .map((s) => [s.scientificName, { id: s.taxonId, name: s.iNaturalistName }]);
  const fetched = offline ? null : await fetchCounts(trees, known);
  const species = {};
  for (const tree of trees) {
    const counts = offline
      ? saved.species[tree.slug]
      : (fetched.get(tree.scientificName) ?? { taxonId: null });
    if (!counts) continue;
    const { taxonId, iNaturalistName, effort, flowers, fruits } = counts;
    species[tree.slug] = {
      scientificName: tree.scientificName,
      taxonId,
      ...(taxonId && {
        iNaturalistName,
        effort,
        flowers,
        fruits,
        flowering: judge(tree.floweringSeason, flowers, effort),
        fruiting: judge(tree.fruitingSeason, fruits, effort),
      }),
    };
  }

  const distinct = new Map();
  for (const tree of trees) {
    const counts = species[tree.slug];
    if (counts?.taxonId && tree.tags?.includes("native")) {
      if (!distinct.has(counts.taxonId)) {
        distinct.set(counts.taxonId, { tree, counts });
      }
    }
  }
  const together = (season, kind) =>
    judgeTogether(
      [...distinct.values()].map(({ tree, counts }) => ({
        season: tree[season],
        counts: counts[kind],
        effort: counts.effort,
      }))
    );
  const overall = {
    flowering: together("floweringSeason", "flowers"),
    fruiting: together("fruitingSeason", "fruits"),
  };

  const tally = { flowering: {}, fruiting: {} };
  for (const s of Object.values(species)) {
    for (const kind of ["flowering", "fruiting"]) {
      const verdict = s[kind]?.verdict ?? "taxon-not-found";
      tally[kind][verdict] = (tally[kind][verdict] ?? 0) + 1;
    }
  }
  const report = {
    source: "iNaturalist API v1, Costa Rica (place 6924)",
    fetchedAt: offline
      ? saved.fetchedAt
      : new Date().toISOString().slice(0, 10),
    minRecords: MIN_RECORDS,
    alpha: ALPHA,
    overall,
    tally,
    species,
  };

  if (!only && !args.includes("--dry-run")) {
    writeFileSync(REPORT, JSON.stringify(report, null, 2) + "\n");
  }
  console.log(
    JSON.stringify(
      only || args.includes("--json") ? report : { overall, tally },
      null,
      2
    )
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
