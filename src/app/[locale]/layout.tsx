import { NextIntlClientProvider, hasLocale } from "next-intl";
/* eslint-disable security/detect-object-injection -- namespace/locale lookups are constrained by static routing and fixed namespace arrays. */
import { notFound } from "next/navigation";
import { routing, type Locale } from "@i18n/routing";
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { SafeJsonLd } from "@/components/SafeJsonLd";
import { PageErrorBoundary } from "@/components/PageErrorBoundary";
import {
  getAlternateOpenGraphLocale,
  getDateLocale,
  getLocalizedText,
  getOpenGraphLocale,
} from "@/lib/i18n";
import { THEME_SCRIPT } from "@/lib/theme/theme-script";
import { Analytics as VercelAnalytics } from "@vercel/analytics/next";
import dynamic from "next/dynamic";
import type { Metadata, Viewport } from "next";
import type { AbstractIntlMessages } from "next-intl";

const WEBSITE_NAME: Record<Locale, string> = {
  en: "Costa Rica Tree Atlas",
  es: "Atlas de Árboles de Costa Rica",
};

const WEBSITE_DESCRIPTION: Record<Locale, string> = {
  en: "Open-source bilingual guide to Costa Rican trees",
  es: "Guía bilingüe de código abierto de los árboles de Costa Rica",
};

const APP_SHORT_NAME: Record<Locale, string> = {
  en: "CR Trees",
  es: "Árboles CR",
};

// Lazy load non-critical client components — code-split to reduce initial
// bundle size. These components are only loaded when the page hydrates.
const KeyboardShortcuts = dynamic(() =>
  import("@/components/KeyboardShortcuts").then((m) => ({
    default: m.KeyboardShortcuts,
  }))
);
const PWARegister = dynamic(() =>
  import("@/components/PWARegister").then((m) => ({ default: m.PWARegister }))
);
const ThemeSync = dynamic(() =>
  import("@/components/providers").then((m) => ({ default: m.ThemeSync }))
);
const Analytics = dynamic(() =>
  import("@/components/Analytics").then((m) => ({ default: m.Analytics }))
);
const ScrollToTop = dynamic(() =>
  import("@/components/ScrollToTop").then((m) => ({ default: m.ScrollToTop }))
);

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

// PWA viewport configuration
export const viewport: Viewport = {
  themeColor: "#2d5a27",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
};

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const messages = await getMessages({ locale });

  const t = messages as {
    siteTitle: string;
    siteDescription: string;
  };

  return {
    metadataBase: new URL("https://costaricatreeatlas.org"),
    title: {
      default: t.siteTitle,
      template: `%s | ${t.siteTitle}`,
    },
    description: t.siteDescription,
    keywords: [
      "Costa Rica",
      "trees",
      "árboles",
      "flora",
      "nature",
      "conservation",
      "tropical",
      "rainforest",
    ],
    authors: [{ name: "Costa Rica Tree Atlas Contributors" }],
    openGraph: {
      title: t.siteTitle,
      description: t.siteDescription,
      locale: getOpenGraphLocale(locale),
      alternateLocale: getAlternateOpenGraphLocale(locale),
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: t.siteTitle,
      description: t.siteDescription,
    },
    alternates: {
      languages: {
        en: "/en",
        es: "/es",
      },
    },
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale: localeParam } = await params;

  // Validate that the incoming `locale` parameter is valid
  if (!hasLocale(routing.locales, localeParam)) {
    notFound();
  }

  // After validation, we know localeParam is a valid Locale
  const locale = localeParam as Locale;

  // Enable static rendering
  setRequestLocale(locale);

  // Providing all messages to the client side
  const messages = await getMessages();
  const tNav = await getTranslations("nav");

  // Only ship namespaces that client components actually use via useTranslations.
  // Server components use getTranslations() which reads from the server bundle
  // and does NOT need messages in the client-side provider.
  // Client namespaces (must stay in sync with CLIENT_NAMESPACES below):
  // nav (MobileNav), theme (ThemeToggle), language (LanguageSwitcher),
  // safety (SafetyBadge), glossary (GlossaryFilters), api (APIDocumentation),
  // identify (IdentifyClient), contribute (PhotoUploadClient, ContributorProfileClient),
  // imageVoting (VotingClient), trees (TreeExplorer), search (QuickSearch, SearchSuggestions),
  // toc (TableOfContents), favorites (FavoriteButton), recentlyViewed (RecentlyViewedList),
  // keyboardShortcuts (KeyboardShortcuts), rating (TreeRating), reputation (BadgeDisplay,
  // ContributorProfileClient), education (EducationPage), error (ErrorPage),
  // loading (route and shared loading fallbacks),
  // comparison (ComparePage), about (AboutPage), mapGame (MapGame client views),
  // classroom (Classroom pages), lessonsHub (LessonsHub client views), wizard (Wizard flows),
  // quiz (Quiz components), flashcards (Flashcard components), diagnose (Diagnosis flow),
  // coloringPages (ColoringPages components), seasonal (SeasonalInfo),
  // mdx (ImageGallery, SideBySideImages, FeatureAnnotation, ImageLightbox, SafeImage aria-labels)
  const CLIENT_NAMESPACES = [
    "nav",
    "theme",
    "language",
    "safety",
    "glossary",
    "api",
    "identify",
    "contribute",
    "imageVoting",
    "trees",
    "search",
    "toc",
    "favorites",
    "recentlyViewed",
    "keyboardShortcuts",
    "rating",
    "reputation",
    "education",
    "educationProgress",
    "error",
    "loading",
    "comparison",
    "about",
    "mapGame",
    "classroom",
    "lessonsHub",
    "wizard",
    "quiz",
    "flashcards",
    "diagnose",
    "coloringPages",
    "seasonal",
    "share",
    "exportGuide",
    "fieldTrip",
    "fieldGuide",
    "treeDetail",
    "certificate",
    "conservation",
    "biodiversity",
    "map",
    "admin",
    "mdx",
    "cite",
    "livingForest",
  ] as const;

  type ClientNamespace = (typeof CLIENT_NAMESPACES)[number];
  type ClientMessages = Partial<Record<ClientNamespace, AbstractIntlMessages>>;

  const castMessages = messages as Record<string, AbstractIntlMessages>;
  const clientMessages: ClientMessages = Object.fromEntries(
    CLIENT_NAMESPACES.filter((ns) => ns in castMessages).map((ns) => [
      ns,
      castMessages[ns],
    ])
  );

  // CSP uses 'unsafe-inline' for script-src (no nonce needed) to support
  // Next.js RSC hydration scripts while keeping pages statically generated.
  // The theme bootstrap runs as inline script — allowed by 'unsafe-inline'.
  // Analytics scripts use next/script with strategy="lazyOnload".
  // JSON-LD <script type="application/ld+json"> is a data block
  // (non-executable) and does not require a nonce in modern browsers.

  return (
    <html lang={locale}>
      <head>
        {/*
          Theme bootstrap - MUST run synchronously before first paint to
          prevent flash of incorrect theme (FOUC).
          Allowed by 'unsafe-inline' in the CSP script-src directive.
          Security: THEME_SCRIPT is a compile-time constant — no user input.
        */}
        {/* eslint-disable-next-line react/no-danger */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />

        {/* Site-wide structured data */}
        <SafeJsonLd
          data={{
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "WebSite",
                "@id": "https://costaricatreeatlas.org/#website",
                url: "https://costaricatreeatlas.org",
                name: getLocalizedText(WEBSITE_NAME, locale),
                description: getLocalizedText(WEBSITE_DESCRIPTION, locale),
                inLanguage: getDateLocale(locale),
                potentialAction: {
                  "@type": "SearchAction",
                  target: {
                    "@type": "EntryPoint",
                    urlTemplate: `https://costaricatreeatlas.org/${locale}/trees?search={search_term_string}`,
                  },
                  "query-input": "required name=search_term_string",
                },
              },
              {
                "@type": "Organization",
                "@id": "https://costaricatreeatlas.org/#organization",
                name: "Costa Rica Tree Atlas",
                url: "https://costaricatreeatlas.org",
                logo: {
                  "@type": "ImageObject",
                  url: "https://costaricatreeatlas.org/images/cr-tree-atlas-logo.png",
                },
                sameAs: ["https://github.com/sandgraal/Costa-Rica-Tree-Atlas"],
              },
            ],
          }}
        />

        {/* Resource hints for faster loading */}
        <link
          rel="preconnect"
          href="https://inaturalist-open-data.s3.amazonaws.com"
        />
        <link rel="preconnect" href="https://static.inaturalist.org" />
        <link rel="dns-prefetch" href="https://api.gbif.org" />
        <link rel="dns-prefetch" href="https://images.unsplash.com" />
        {/* Vercel Analytics & Speed Insights */}
        <link rel="preconnect" href="https://va.vercel-scripts.com" />
        <link rel="dns-prefetch" href="https://vitals.vercel-insights.com" />

        {/* PWA manifest */}
        <link rel="manifest" href={`/${locale}/manifest.webmanifest`} />
        <link rel="apple-touch-icon" href="/icons/icon-192x192.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta
          name="apple-mobile-web-app-title"
          content={getLocalizedText(APP_SHORT_NAME, locale)}
        />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="format-detection" content="telephone=no" />
      </head>
      <body className="antialiased min-h-screen flex flex-col">
        <NextIntlClientProvider messages={clientMessages}>
          <PageErrorBoundary>
            <noscript>
              <div
                role="alert"
                className="px-4 py-3 bg-amber-100 text-amber-800 text-center text-sm"
              >
                {tNav("noJsBanner")}
              </div>
            </noscript>
            <a href="#main-content" className="skip-link">
              Skip to main content
            </a>
            <Header />
            <main id="main-content" className="flex-grow">
              {children}
            </main>
            <Footer locale={locale} />
            <ScrollToTop />
            <KeyboardShortcuts />
            <PWARegister />
            {/*
              ThemeSync is the only `prefers-color-scheme` CHANGE listener in the
              app — the two other matchMedia call sites (theme-script.ts,
              lib/store) are one-shot reads at load. It existed but was mounted
              nowhere, so `theme: "system"` resolved once on page load and never
              followed the OS switching between light and dark.
            */}
            <ThemeSync />
            {/* Privacy-respecting analytics - configure via env vars */}
            <Analytics
              plausibleDomain={process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN}
              enableSimpleAnalytics={
                process.env.NEXT_PUBLIC_ENABLE_SIMPLE_ANALYTICS === "true"
              }
              googleAnalyticsId={process.env.NEXT_PUBLIC_GA_ID}
            />
            {/* Vercel Web Analytics */}
            <VercelAnalytics />
          </PageErrorBoundary>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
