#!/usr/bin/env node

/**
 * Copyright (c) 2024-present Costa Rica Tree Atlas contributors
 * SPDX-License-Identifier: MIT
 *
 * Compare every species page with public records.
 *
 * For each species this asks GBIF (which also serves the Kew plant checklist
 * and the Red List category) about the name, the stored taxon key, the family,
 * the conservation status, whether the species is native to Costa Rica, and
 * whether Costa Rican specimens and sightings fit the elevation and provinces
 * on the page. It only reports; a person or agent decides what to change,
 * because public records contain mistakes too.
 *
 * Usage:
 *   node scripts/audit-species-records.mjs
 *   node scripts/audit-species-records.mjs --tree=<slug>
 *   node scripts/audit-species-records.mjs --json
 *   node scripts/audit-species-records.mjs --write=<path>
 */

import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import matter from "gray-matter";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TREES = path.join(ROOT, "content/trees/en");
const API = "https://api.gbif.org/v1";
// World Checklist of Vascular Plants (Royal Botanic Gardens, Kew), on GBIF.
const WCVP = "f382f0ce-323a-4091-bb9f-add557f3a9a2";
// The IUCN Red List of Threatened Species, on GBIF.
const RED_LIST = "19491596-35ae-4a91-9a98-85cf505f1bd3";
const RED_LIST_CODES = {
  LEAST_CONCERN: "LC",
  NEAR_THREATENED: "NT",
  VULNERABLE: "VU",
  ENDANGERED: "EN",
  CRITICALLY_ENDANGERED: "CR",
  DATA_DEFICIENT: "DD",
  EXTINCT_IN_THE_WILD: "EW",
  EXTINCT: "EX",
};
const PROVINCES = {
  "CRI.1_1": "alajuela",
  "CRI.2_1": "cartago",
  "CRI.3_1": "guanacaste",
  "CRI.4_1": "heredia",
  "CRI.5_1": "limon",
  "CRI.6_1": "puntarenas",
  "CRI.7_1": "san-jose",
};
const ELEVATION_SLACK_M = 200;

const args = process.argv.slice(2);
const option = (name) =>
  args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);

if (args.includes("--help") || args.includes("-h")) {
  console.log(
    "Usage: node scripts/audit-species-records.mjs [--tree=<slug>] [--json] [--write=<path>]"
  );
  process.exit(0);
}

async function getJson(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "user-agent": "CostaRicaTreeAtlas-FactualAudit/1.0" },
        signal: AbortSignal.timeout(30_000),
      });
      if (res.status === 404 || res.status === 204) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (error) {
      if (attempt === 6) throw new Error(`${error.message} for ${url}`);
      // GBIF answers 429 when asked too fast; wait 2, 4, 8, 16, then 32 seconds.
      await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** attempt));
    }
  }
}

/** "800-3,300m (usually above 2000m)" -> [800, 3300] */
export function parseElevation(text) {
  const match = String(text ?? "")
    .replace(/(\d)[,.](\d{3})(?!\d)/g, "$1$2")
    .match(/(\d+)\s*m?\s*[-–]\s*(\d+)/);
  return match ? [Number(match[1]), Number(match[2])] : null;
}

const countRecords = async (key, query) =>
  (
    await getJson(
      `${API}/occurrence/search?taxonKey=${key}&country=CR&limit=0&${query}`
    )
  ).count;

async function kewOrigin(names) {
  let listedElsewhere = false;
  for (const name of names) {
    const found = await getJson(
      `${API}/species?datasetKey=${WCVP}&name=${encodeURIComponent(name)}`
    );
    for (const usage of found?.results ?? []) {
      const areas = await getJson(
        `${API}/species/${usage.acceptedKey ?? usage.key}/distributions?limit=1000`
      );
      const here = (areas?.results ?? []).filter(
        (a) =>
          /TDWG:COS$/i.test(a.locationId ?? "") || a.locality === "Costa Rica"
      );
      if (here.length)
        return here.map((a) => a.establishmentMeans ?? "NATIVE").join("/");
      if (areas?.results?.length) listedElsewhere = true;
    }
  }
  return listedElsewhere ? "NOT LISTED" : null;
}

/**
 * GBIF loses the Red List category when it files a species under another name,
 * so fall back to the Red List's own entry for the name on the page.
 */
async function redListCategory(key, names) {
  const direct = await getJson(`${API}/species/${key}/iucnRedListCategory`);
  if (direct?.code && direct.code !== "NE") return direct.code;
  for (const name of names) {
    const found = await getJson(
      `${API}/species?datasetKey=${RED_LIST}&name=${encodeURIComponent(name)}`
    );
    for (const usage of found?.results ?? []) {
      const areas = await getJson(
        `${API}/species/${usage.acceptedKey ?? usage.key}/distributions?limit=100`
      );
      const status = areas?.results?.find((a) => a.threatStatus)?.threatStatus;
      if (status) return RED_LIST_CODES[status] ?? status;
    }
  }
  return "NE";
}

/** Where the records sit, to the nearest 100 m, so a page can be corrected. */
async function elevationSpread(key, total) {
  const counts = [];
  for (let m = 0; m < 4000; m += 100)
    counts.push(await countRecords(key, `elevation=${m},${m + 99.9}`));
  const at = (share) => {
    let seen = 0;
    const i = counts.findIndex((n) => (seen += n) >= share * total);
    return (i < 0 ? counts.length : i) * 100;
  };
  return { low: at(0.025), high: at(0.975) + 100 };
}

async function checkSpecies(slug) {
  const { data } = matter(
    await fs.readFile(path.join(TREES, `${slug}.mdx`), "utf8")
  );
  const name = data.scientificName;
  const row = { slug, name, findings: [] };
  const flag = (type, page, source) =>
    row.findings.push({ type, page: page ?? null, source });

  let match = await getJson(
    `${API}/species/match?kingdom=Plantae&name=${encodeURIComponent(name)}`
  );
  // Some names exist twice in GBIF, which then matches neither. The key on the
  // page says which one is meant.
  if (!match?.speciesKey && data.gbifTaxonKey) {
    const stored = await getJson(`${API}/species/${data.gbifTaxonKey}`);
    if (stored?.rank === "SPECIES")
      match = {
        ...stored,
        usageKey: stored.key,
        acceptedUsageKey: stored.acceptedKey,
        matchType: "EXACT",
        synonym: Boolean(stored.synonym),
      };
  }
  if (!match || match.matchType === "NONE" || !match.speciesKey) {
    flag("name_not_found", name, match?.scientificName ?? null);
    return row;
  }
  const key = match.acceptedUsageKey ?? match.usageKey;
  row.gbifKey = key;
  if (match.matchType !== "EXACT")
    flag("name_spelling", name, match.scientificName);
  const names = [name, ...(data.synonyms ?? []).map((s) => s.name ?? s)];
  if (match.synonym) {
    const accepted = await getJson(`${API}/species/${key}`);
    flag("name_is_synonym", name, accepted?.scientificName);
    if (accepted?.canonicalName) names.push(accepted.canonicalName);
  }
  if (
    data.gbifTaxonKey &&
    ![match.usageKey, key].includes(Number(data.gbifTaxonKey))
  ) {
    const stored = await getJson(`${API}/species/${data.gbifTaxonKey}`);
    flag(
      "taxon_key",
      `${data.gbifTaxonKey} (${stored?.scientificName ?? "nothing"})`,
      `${match.usageKey} (${match.scientificName})`
    );
  }
  if (!String(data.family).startsWith(match.family))
    flag("family", data.family, match.family);

  row.redList = await redListCategory(key, names);
  if (row.redList !== data.conservationStatus)
    flag("conservation_status", data.conservationStatus, row.redList);

  const tags = data.tags ?? [];
  const pageOrigin = tags.includes("native") || tags.includes("nativo");
  row.origin = await kewOrigin(names);
  if (row.origin) {
    const kewNative = row.origin.includes("NATIVE");
    if (pageOrigin !== kewNative)
      flag("origin", pageOrigin ? "native" : "not tagged native", row.origin);
  }

  const facets = await getJson(
    `${API}/occurrence/search?taxonKey=${key}&country=CR&limit=0&facet=gadmGid&gadmGid.facetLimit=200`
  );
  row.records = facets.count;
  row.provinces = {};
  for (const { name: gid, count } of facets.facets?.[0]?.counts ?? [])
    if (PROVINCES[gid]) row.provinces[PROVINCES[gid]] = count;
  if (row.records === 0) flag("no_costa_rica_records", "listed", "0 records");
  const unlisted = Object.entries(row.provinces).filter(
    ([p, n]) => n >= 5 && !(data.distribution ?? []).includes(p)
  );
  if (unlisted.length)
    flag(
      "province_missing",
      (data.distribution ?? []).join(", "),
      unlisted.map(([p, n]) => `${p} ${n}`).join(", ")
    );
  const unseen = (data.distribution ?? []).filter(
    (p) => Object.values(PROVINCES).includes(p) && !row.provinces[p]
  );
  if (unseen.length && row.records >= 30)
    flag("province_without_records", unseen.join(", "), "0 records");

  const range = parseElevation(data.elevation);
  if (range) {
    const total = await countRecords(key, "elevation=0,6000");
    const above = await countRecords(
      key,
      `elevation=${range[1] + ELEVATION_SLACK_M},6000`
    );
    const below =
      range[0] > ELEVATION_SLACK_M
        ? await countRecords(key, `elevation=0,${range[0] - ELEVATION_SLACK_M}`)
        : 0;
    row.elevation = { page: data.elevation, total, above, below };
    if (total >= 10 && (above + below) / total > 0.1) {
      const spread = await elevationSpread(key, total);
      flag(
        "elevation",
        data.elevation,
        `${above} of ${total} records higher, ${below} lower; 95 in 100 lie between ${spread.low} and ${spread.high} m`
      );
    }
  }
  return row;
}

async function main() {
  const slugs = option("tree")
    ? [option("tree")]
    : (await fs.readdir(TREES))
        .filter((f) => f.endsWith(".mdx"))
        .map((f) => f.slice(0, -4))
        .sort();
  const rows = [];
  const queue = [...slugs];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let slug; (slug = queue.shift());) {
        try {
          rows.push(await checkSpecies(slug));
        } catch (error) {
          rows.push({ slug, error: error.message, findings: [] });
        }
      }
    })
  );
  rows.sort((a, b) => a.slug.localeCompare(b.slug));

  const failed = rows.filter((r) => r.error);
  const report = {
    generatedAt: new Date().toISOString(),
    speciesChecked: rows.length - failed.length,
    speciesTotal: slugs.length,
    findings: rows.reduce((n, r) => n + r.findings.length, 0),
    rows,
  };
  if (option("write"))
    await fs.writeFile(option("write"), JSON.stringify(report, null, 2) + "\n");
  if (args.includes("--json")) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(
      `Species checked against public records: ${report.speciesChecked} of ${report.speciesTotal}`
    );
    console.log(`Differences to look at: ${report.findings}`);
    for (const r of rows) {
      for (const f of r.findings)
        console.log(
          `DIFF | ${r.slug} | ${f.type} | page: ${f.page} | records: ${f.source}`
        );
      if (r.error) console.log(`FAILED | ${r.slug} | ${r.error}`);
    }
    if (args.includes("--verbose"))
      for (const r of rows) console.log(`ROW | ${JSON.stringify(r)}`);
  }
  // An unreachable source must not look like a clean result.
  if (failed.length) process.exit(1);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
