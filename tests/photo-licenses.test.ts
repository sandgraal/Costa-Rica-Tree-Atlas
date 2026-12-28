import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  formatLicenseLabel,
  hasOpenLicense,
} from "../scripts/lib/photo-licenses.mjs";

describe("photo licences", () => {
  it("rejects photos without an open licence", () => {
    for (const code of [null, undefined, "", "all-rights-reserved"]) {
      expect(hasOpenLicense(code)).toBe(false);
      expect(formatLicenseLabel(code)).toBeNull();
    }
  });

  it("labels each photo with its own licence", () => {
    expect(formatLicenseLabel("cc-by")).toBe("CC BY");
    expect(formatLicenseLabel("cc-by-nc-sa")).toBe("CC BY-NC-SA");
    expect(formatLicenseLabel("cc0")).toBe("CC0");
  });

  it("never writes a fixed licence into a gallery", () => {
    for (const script of ["add-gallery-sections", "manage-tree-images"]) {
      const source = readFileSync(`scripts/${script}.mjs`, "utf8");
      expect(source).not.toMatch(/license="(?!\$\{)/);
    }
  });
});
