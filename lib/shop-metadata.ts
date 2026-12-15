import type { Metadata } from "next";
import { routing } from "@/i18n/routing";

export const SHOP_ORIGIN = "https://shop.efface.dev";
export const servicePaths = ["/apply", "/privacy", "/terms"] as const;

type ServicePath = (typeof servicePaths)[number] | `/work/${string}`;

function shopUrl(locale: string, path: ServicePath | "") {
  const prefix = locale === routing.defaultLocale ? "" : `/${locale}`;
  return `${SHOP_ORIGIN}${prefix}${path}`;
}

export function shopAlternates(locale: string, path: ServicePath) {
  return {
    canonical: shopUrl(locale, path),
    languages: Object.fromEntries([
      ...routing.locales.map((lang) => [lang, shopUrl(lang, path)]),
      ["x-default", shopUrl(routing.defaultLocale, path)],
    ]),
  };
}

export function shopPageMetadata(
  locale: string,
  path: ServicePath | "",
  { title, description, image }: { title: string; description: string; image?: string },
): Metadata {
  // The two legacy landing pages stay usable via direct links. Only their
  // own page.tsx sets noindex, so it cannot propagate to the service pages.
  const cover = image ?? `${SHOP_ORIGIN}/og.png`;
  return {
    title,
    description,
    alternates: path ? shopAlternates(locale, path) : undefined,
    openGraph: {
      type: "website",
      url: shopUrl(locale, path),
      siteName: "efface",
      title,
      description,
      locale: locale === "ko" ? "ko_KR" : "en_US",
      images: image
        ? [image]
        : [
            {
              url: cover,
              width: 1200,
              height: 630,
              alt: "efface — Erase the complexity. Keep the effect.",
            },
          ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [cover],
    },
  };
}
