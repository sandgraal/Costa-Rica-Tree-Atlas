import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

const ORIGIN = "https://atlas.example";
const CURRENT = "cr-tree-atlas-dynamic-v4";

/** Runs public/sw.js against an in-memory cache and fires its activate event. */
async function activateWith(urls: string[]) {
  const stored = new Set(urls.map((url) => `${ORIGIN}${url}`));
  const cache = {
    keys: async () => [...stored].map((url) => ({ url })),
    delete: async (request: { url: string }) => stored.delete(request.url),
  };
  const listeners: Record<string, (event: unknown) => void> = {};
  const self = {
    addEventListener: (type: string, fn: (event: unknown) => void) => {
      listeners[type] = fn;
    },
    skipWaiting: () => undefined,
    clients: { claim: () => undefined },
  };
  vm.runInNewContext(
    readFileSync(path.join(process.cwd(), "public/sw.js"), "utf8"),
    {
      self,
      URL,
      console: { log: () => undefined, warn: () => undefined },
      caches: {
        keys: async () => [CURRENT],
        open: async () => cache,
        delete: async () => true,
      },
    }
  );
  let done: Promise<unknown> = Promise.resolve();
  listeners.activate({
    waitUntil: (promise: Promise<unknown>) => {
      done = promise;
    },
  });
  await done;
  return [...stored].map((url) => url.slice(ORIGIN.length));
}

describe("service worker and replaced cover photos", () => {
  it("drops a replaced photo, both as a file and as a resized copy", async () => {
    const left = await activateWith([
      "/images/trees/cedro-macho.jpg",
      "/_next/image?url=%2Fimages%2Ftrees%2Fsota.jpg&w=828&q=80",
      "/_next/image?url=%2Fimages%2Ftrees%2Fquina%2Ffeatured.jpg&w=640&q=75",
    ]);
    expect(left).toEqual([]);
  });

  it("keeps every other photo and page saved for offline use", async () => {
    const saved = [
      "/es/trees/sota",
      "/images/trees/guanacaste.jpg",
      "/_next/image?url=%2Fimages%2Ftrees%2Fguanacaste.jpg&w=828&q=80",
      "/_next/static/chunks/app.js",
    ];
    expect(await activateWith(saved)).toEqual(saved);
  });
});
