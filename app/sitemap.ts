import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { servicePaths, shopAlternates } from "@/lib/shop-metadata";

// The old landing pages are noindex. Only list the service pages we want
// crawlers to index, with the same language URLs as their HTML metadata.
export default function sitemap(): MetadataRoute.Sitemap {
  return servicePaths.flatMap((path) =>
    routing.locales.map((locale) => {
      const { canonical, languages } = shopAlternates(locale, path);
      return { url: canonical, alternates: { languages } };
    }),
  );
}
