import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { SHOP_ORIGIN, shopPageMetadata } from "@/lib/shop-metadata";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Meta" });
  const fullTitle = t("title");

  return {
    metadataBase: new URL(SHOP_ORIGIN),
    ...shopPageMetadata(locale, "", { title: fullTitle, description: t("description") }),
    title: {
      default: fullTitle,
      template: "%s | efface",
    },
    applicationName: "efface",
    authors: [
      locale === "ko"
        ? { name: "서지완", url: "https://efface.dev/ko/jiwan-seo" }
        : { name: "Jiwan SEO", url: "https://efface.dev/jiwan-seo" },
    ],
    creator: "efface",
    publisher: "efface",
    formatDetection: { telephone: false, email: false, address: false },
    appleWebApp: {
      capable: true,
      title: "efface",
      statusBarStyle: "black-translucent",
    },
    verification: {
      other: {
        "naver-site-verification": "4cd76c6893a3dcf9df5480d84196191cc53eaa7a",
      },
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  return (
    <html lang={locale}>
      <head>
        {/* Preconnect to font/image CDNs so the first paint isn't blocked
           by DNS / TLS round-trips. `crossOrigin` is required for font fetches. */}
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* Pretendard Variable dynamic-subset: browser loads only the unicode
           ranges actually used on the page (~200KB for KR+Latin vs 2MB full).
           SRI (`integrity`) ensures a compromised jsdelivr CDN can't swap in
           altered CSS. Hash pinned to 1.3.9. */}
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.css"
          integrity="sha384-2nNKoOPayicGa+aRguOQuiZP+RqQ4G3jalfDeOgftkKD7zBM2gJXTwcFqCZltdv0"
          crossOrigin="anonymous"
        />
        <meta name="theme-color" content="#0a0a0a" />
        <link rel="apple-touch-icon" href="/logo.svg" />
        <link rel="mask-icon" href="/logo.svg" color="#0a0a0a" />
      </head>
      <body className="min-h-screen flex flex-col">
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
