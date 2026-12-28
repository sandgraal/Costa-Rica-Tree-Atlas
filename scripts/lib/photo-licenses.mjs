/**
 * Copyright (c) 2024-present Costa Rica Tree Atlas contributors
 * SPDX-License-Identifier: MIT
 *
 * Which iNaturalist photos the site may reuse, and how to label them.
 */

// iNaturalist license_code values that permit reuse on the site (with
// attribution). A missing/null license_code means "all rights reserved" —
// iNaturalist's default for photos the uploader hasn't explicitly licensed —
// and must NEVER be treated as usable.
const OPEN_LICENSE_CODES = new Set([
  "cc0",
  "pd",
  "cc-by",
  "cc-by-sa",
  "cc-by-nc",
  "cc-by-nc-sa",
  "cc-by-nc-nd",
]);

// Human-readable labels for the license badge shown in the gallery. Only
// consulted for codes that already passed hasOpenLicense(), so a code
// outside OPEN_LICENSE_CODES is dropped entirely by formatLicenseLabel
// (returns null) rather than ever reaching the fallback below. The
// upper-cased fallback exists solely so this map staying in sync with
// OPEN_LICENSE_CODES is a display nicety, not a correctness requirement.
const LICENSE_LABELS = {
  cc0: "CC0",
  pd: "Public Domain",
  "cc-by": "CC BY",
  "cc-by-sa": "CC BY-SA",
  "cc-by-nc": "CC BY-NC",
  "cc-by-nc-sa": "CC BY-NC-SA",
  "cc-by-nc-nd": "CC BY-NC-ND",
};

// True only for a recognized, explicitly open license_code. Anything else
// (null, undefined, empty string, or an unrecognized code) is treated as
// not safely reusable — fail closed, not open.
export function hasOpenLicense(licenseCode) {
  return (
    typeof licenseCode === "string" &&
    OPEN_LICENSE_CODES.has(licenseCode.toLowerCase())
  );
}

export function formatLicenseLabel(licenseCode) {
  if (!hasOpenLicense(licenseCode)) return null;
  const key = licenseCode.toLowerCase();
  return LICENSE_LABELS[key] || licenseCode.toUpperCase();
}
