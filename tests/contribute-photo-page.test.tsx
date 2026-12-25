// @vitest-environment node
/**
 * `/[locale]/contribute/photo` crashed on every server render in production:
 * PhotoUploadClient calls `useSession()`, and nothing mounted a
 * `<SessionProvider>`. next-auth returns `undefined` there in production
 * builds, so destructuring it threw.
 *
 * This renders the page's real output on the server, provider included. Do not
 * mock `next-auth/react` here — that would hide the bug this guards against.
 */
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import en from "../messages/en.json";
import es from "../messages/es.json";

const MESSAGES = { en, es };
let activeLocale: keyof typeof MESSAGES = "en";

vi.mock("next-intl/server", () => ({
  setRequestLocale: () => {},
  getMessages: async () => MESSAGES[activeLocale],
  getTranslations: async () => (key: string) => key,
}));

// In a real render the request supplies the locale; here the test does.
vi.mock("next-intl", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next-intl")>();
  return {
    ...actual,
    NextIntlClientProvider: (
      props: Omit<
        React.ComponentProps<typeof actual.NextIntlClientProvider>,
        "locale"
      >
    ) => (
      <actual.NextIntlClientProvider
        {...props}
        locale={activeLocale}
        timeZone="UTC"
      />
    ),
  };
});

vi.mock("@i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock("contentlayer/generated", () => ({ allTrees: [] }));

import ContributePhotoPage from "@/app/[locale]/contribute/photo/page";

describe("contribute photo page server render", () => {
  beforeEach(() => {
    // next-auth throws its own error outside production; use the mode that
    // failed for real visitors.
    vi.stubEnv("NODE_ENV", "production");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each(["en", "es"] as const)(
    "renders the session loading state in %s without throwing",
    async (locale) => {
      activeLocale = locale;

      const page = await ContributePhotoPage({
        params: Promise.resolve({ locale }),
      });

      expect(renderToString(page)).toContain("animate-pulse");
    }
  );
});
