// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PWARegister } from "@/components/PWARegister";
import { GET } from "@/app/[locale]/manifest.webmanifest/route";

const ORIGIN = "https://atlas.example";
const STATIC = "cr-tree-atlas-static-v4";
const DYNAMIC = "cr-tree-atlas-dynamic-v4";

type Handler = (event: Record<string, unknown>) => void;
type Saved = Record<string, Record<string, string>>;

/** Runs public/sw.js against in-memory caches and a network we control. */
function startWorker(saved: Saved = {}, openPages: string[] = []) {
  const stores = new Map<string, Map<string, Response>>();
  for (const name of [STATIC, DYNAMIC]) {
    stores.set(
      name,
      new Map(
        Object.entries(saved[name] ?? {}).map(([url, body]) => [
          ORIGIN + url,
          new Response(body),
        ])
      )
    );
  }
  const keyOf = (request: string | { url: string }) =>
    new URL(typeof request === "string" ? request : request.url, ORIGIN).href;
  const network = vi.fn(
    async (_url: string): Promise<Response> => new Response("new")
  );
  const open = async (name: string) => {
    const store = stores.get(name) ?? new Map<string, Response>();
    stores.set(name, store);
    return {
      add: async (url: string) => {
        store.set(keyOf(url), await network(keyOf(url)));
      },
      put: async (request: { url: string }, response: Response) => {
        store.set(keyOf(request), response);
      },
      match: async (request: string | { url: string }) =>
        store.get(keyOf(request))?.clone(),
      keys: async () => [...store.keys()].map((url) => ({ url })),
      delete: async (request: { url: string }) => store.delete(request.url),
    };
  };
  const handlers: Record<string, Handler> = {};
  vm.runInNewContext(
    readFileSync(path.join(process.cwd(), "public/sw.js"), "utf8"),
    {
      self: {
        addEventListener: (type: string, fn: Handler) => {
          handlers[type] = fn;
        },
        skipWaiting: () => undefined,
        clients: {
          claim: () => undefined,
          matchAll: async () => openPages.map((url) => ({ url: ORIGIN + url })),
        },
      },
      URL,
      Response,
      location: new URL(ORIGIN),
      console: { log: () => undefined, warn: () => undefined },
      fetch: (request: { url: string }) => network(request.url),
      caches: {
        open,
        // Like the browser: the cache that was created first wins
        match: async (request: string | { url: string }) =>
          [...stores.values()]
            .map((store) => store.get(keyOf(request)))
            .find(Boolean)
            ?.clone(),
        keys: async () => [...stores.keys()],
        delete: async (name: string) => stores.delete(name),
      },
    }
  );

  const pending: Promise<unknown>[] = [];
  const waitUntil = (promise: Promise<unknown>) => pending.push(promise);

  return {
    network,
    savedUrls: (name: string) =>
      [...(stores.get(name)?.keys() ?? [])].map((url) =>
        url.slice(ORIGIN.length)
      ),
    async lifecycle(type: "install" | "activate") {
      handlers[type]({ waitUntil });
      await Promise.all(pending);
    },
    /** The answer, or null when the worker leaves the request alone. */
    async get(url: string, kind: "page" | "data" | "image" = "page") {
      let answer: Promise<Response> | null = null;
      handlers.fetch({
        request: {
          url: ORIGIN + url,
          method: "GET",
          destination: kind === "image" ? "image" : "",
          headers: new Headers({
            accept: kind === "page" ? "text/html" : "*/*",
          }),
        },
        waitUntil,
        respondWith: (promise: Promise<Response>) => {
          answer = promise;
        },
      });
      if (!answer) return null;
      const response: Response = await answer;
      await Promise.all(pending);
      return { status: response.status, body: await response.text() };
    },
  };
}

const noInternet = async () => {
  throw new TypeError("Failed to fetch");
};

describe("pages without internet", () => {
  it("shows the newest saved page, not the one from the first visit", async () => {
    const worker = startWorker({
      [STATIC]: { "/es/trees": "first visit" },
      [DYNAMIC]: { "/es/trees": "last visit" },
    });
    worker.network.mockImplementation(noInternet);
    expect((await worker.get("/es/trees"))?.body).toBe("last visit");
  });

  it("uses the saved page when only the search words differ", async () => {
    const worker = startWorker({ [STATIC]: { "/es/trees": "directory" } });
    worker.network.mockImplementation(noInternet);
    expect((await worker.get("/es/trees?q=ceiba"))?.body).toBe("directory");
  });

  it.each([
    ["/es/safety", "Esta página no está guardada"],
    ["/en/safety", "This page is not saved"],
  ])("says so when %s was never saved", async (url, message) => {
    const worker = startWorker({
      [STATIC]: { "/es": "home page", "/en": "home page" },
    });
    worker.network.mockImplementation(noInternet);
    const answer = await worker.get(url);
    expect(answer?.status).toBe(503);
    expect(answer?.body).toContain(message);
    expect(answer?.body).not.toContain("home page");
  });
});

describe("pages with internet", () => {
  it.each(["/es/trees?_rsc=abc", "/api/trees/search-index/es"])(
    "asks the network first for %s and saves the answer",
    async (url) => {
      const worker = startWorker({ [DYNAMIC]: { [url]: "old" } });
      expect((await worker.get(url, "data"))?.body).toBe("new");
      worker.network.mockImplementation(noInternet);
      expect((await worker.get(url, "data"))?.body).toBe("new");
    }
  );

  it("does not download a build file again", async () => {
    const url = "/_next/static/chunks/app.js";
    const worker = startWorker({ [DYNAMIC]: { [url]: "saved" } });
    expect((await worker.get(url, "data"))?.body).toBe("saved");
    expect(worker.network).not.toHaveBeenCalled();
  });
});

describe("what is kept on the device", () => {
  const PRIVATE = [
    "/es/admin",
    "/en/admin/users",
    "/api/admin/image-votes",
    "/api/auth/session",
  ];

  it.each(PRIVATE)("never handles %s", async (url) => {
    expect(await startWorker().get(url)).toBeNull();
  });

  it("removes private copies left by the earlier worker", async () => {
    const worker = startWorker({
      [DYNAMIC]: Object.fromEntries(
        [...PRIVATE, "/es/trees/ceiba"].map((url) => [url, "saved"])
      ),
    });
    await worker.lifecycle("activate");
    expect(worker.savedUrls(DYNAMIC)).toEqual(["/es/trees/ceiba"]);
  });

  it("saves the main pages only in the language that is open", async () => {
    const worker = startWorker({}, ["/es/trees/ceiba"]);
    await worker.lifecycle("install");
    const saved = worker.savedUrls(STATIC);
    expect(saved).toContain("/es");
    expect(saved).toContain("/es/trees");
    expect(saved).toContain("/es/trees/ceiba");
    expect(saved.filter((url) => url.startsWith("/en"))).toEqual([]);
  });
});

it("does not save an admin page that is open during install", async () => {
  const worker = startWorker({}, ["/es/admin/users"]);
  await worker.lifecycle("install");
  expect(worker.savedUrls(STATIC)).not.toContain("/es/admin/users");
});

describe("starting offline support", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    Reflect.deleteProperty(navigator, "serviceWorker");
  });

  function setup(readyState: DocumentReadyState) {
    const register = vi.fn(async () => ({ addEventListener: vi.fn() }));
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: { register },
    });
    vi.spyOn(document, "readyState", "get").mockReturnValue(readyState);
    render(<PWARegister />);
    return register;
  }

  it("starts when the page had already finished loading", () => {
    expect(setup("complete")).toHaveBeenCalledWith("/sw.js");
  });

  it("waits while the page is still loading", () => {
    const register = setup("interactive");
    expect(register).not.toHaveBeenCalled();
    window.dispatchEvent(new Event("load"));
    expect(register).toHaveBeenCalledTimes(1);
  });
});

describe("app manifest", () => {
  it.each(["en", "es"])("answers for /%s", async (locale) => {
    const response = await GET(new Request(ORIGIN), {
      params: Promise.resolve({ locale }),
    });
    expect(response.headers.get("content-type")).toBe(
      "application/manifest+json"
    );
    const manifest = await response.json();
    expect(manifest).toMatchObject({ lang: locale, start_url: `/${locale}` });
  });
});
