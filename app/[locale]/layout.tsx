/**
 * ═══════════════════════════════════════════════════════════════════════════
 * Root Layout for Localized Pages
 * ═══════════════════════════════════════════════════════════════════════════
 * 
 * This layout wraps all pages under /[locale]/ and provides:
 * - Localized metadata (title, description)
 * - Correct HTML lang attribute
 * - RTL support for Arabic
 * - next-intl provider
 * 
 * ═══════════════════════════════════════════════════════════════════════════
 */

import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans, Geist_Mono } from "next/font/google";
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { ConsentedAdSenseScript } from "@/components/ads/ConsentedAdSenseScript";
import { ConsentedGoogleAnalytics } from "@/components/analytics/ConsentedGoogleAnalytics";
import "../globals.css";
import { locales, getDirection, type Locale } from '@/i18n/config';

import { SITE_URL } from "@/lib/constants";
import { themeInitScript } from "@/lib/theme";
import { ClientLayout } from "./ClientLayout";

const inter = Inter({
    variable: "--font-inter",
    subsets: ["latin", "latin-ext"],
});

const plusJakartaSans = Plus_Jakarta_Sans({
    variable: "--font-jakarta",
    subsets: ["latin", "latin-ext"],
    weight: ["600", "700", "800"],
});

const geistMono = Geist_Mono({
    variable: "--font-geist-mono",
    subsets: ["latin"],
});
/** Optional GA4 property; nothing loads without it (and without cookie consent). */
const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
const ADSENSE_CLIENT_ID = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID || "ca-pub-1407870205867199";

// Generate static params for all locales
export function generateStaticParams() {
    return locales.map((locale) => ({ locale }));
}

// Generate metadata for each locale
export async function generateMetadata({
    params
}: {
    params: Promise<{ locale: string }>
}): Promise<Metadata> {
    const { locale } = await params;

    // Load messages for metadata
    let messages;
    try {
        messages = (await import(`@/messages/${locale}.json`)).default;
    } catch {
        messages = (await import(`@/messages/tr.json`)).default;
    }

    const meta = messages.meta;



    return {
        metadataBase: new URL(SITE_URL),
        title: meta.title,
        description: meta.description,
        keywords: meta.keywords,

        icons: {
            icon: [
                { url: '/favicon.ico', sizes: 'any' },
                { url: '/icon.png', type: 'image/png', sizes: '512x512' },
                { url: '/icon-192.png', type: 'image/png', sizes: '192x192' },
            ],
            shortcut: '/favicon.ico',
            apple: [
                { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
            ],
            other: [
                {
                    rel: 'mask-icon',
                    url: '/icon-512.png',
                },
            ],
        },
        manifest: '/manifest.json',
        authors: [{ name: "YulaSanta Team" }],
        creator: "YulaSanta Team",
        publisher: "YulaSanta",
        robots: {
            index: true,
            follow: true,
            googleBot: {
                index: true,
                follow: true,
                'max-video-preview': -1,
                'max-image-preview': 'large',
                'max-snippet': -1,
            },
        },
        openGraph: {
            type: "website",
            locale: ({
                tr: 'tr_TR', en: 'en_US', de: 'de_DE', fr: 'fr_FR', es: 'es_ES',
                it: 'it_IT', pt: 'pt_BR', ru: 'ru_RU', ar: 'ar_SA', ja: 'ja_JP',
                ko: 'ko_KR', zh: 'zh_CN',
            } as Record<string, string>)[locale] || 'en_US',
            siteName: "YulaSanta",
            images: [
                {
                    url: '/opengraph-image.png',
                    width: 1024,
                    height: 1024,
                    alt: 'YulaSanta',
                }
            ],
        },
        twitter: {
            card: "summary_large_image",
            images: ['/opengraph-image.png'],
        },
    };
}

// JSON-LD structured data - SEO Optimized
function getJsonLd(locale: string, messages: { meta?: { description?: string } }) {
    const localeMap: Record<string, string> = {
        tr: 'tr-TR',
        en: 'en-US',
        de: 'de-DE',
        fr: 'fr-FR',
        es: 'es-ES',
        it: 'it-IT',
        pt: 'pt-BR',
        ru: 'ru-RU',
        ar: 'ar-SA',
        ja: 'ja-JP',
        ko: 'ko-KR',
        zh: 'zh-CN'
    };

    // WebSite Schema (without SearchAction since site doesn't have search functionality)
    const websiteSchema = {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        "url": SITE_URL,
        "name": "YulaSanta",
        "description": messages.meta?.description || "Ücretsiz YouTube yorum çekilişi, gizli çekiliş ve online araçlar",
        "publisher": {
            "@id": `${SITE_URL}/#organization`
        },
        "inLanguage": localeMap[locale] || locale
    };

    // Organization Schema - Google Knowledge Panel için optimize edilmiş
    const organizationSchema = {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        "name": "YulaSanta",
        "alternateName": ["Yula Santa", "YulaSanta.com.tr"],
        "url": SITE_URL,
        "logo": {
            "@type": "ImageObject",
            "@id": `${SITE_URL}/#logo`,
            "inLanguage": "tr-TR",
            "url": `${SITE_URL}/icon-512.png`,
            "secureUrl": `${SITE_URL}/icon-512.png`,
            "contentUrl": `${SITE_URL}/icon-512.png`,
            "width": 512,
            "height": 512,
            "caption": "YulaSanta Logo",
            "encodingFormat": "image/png"
        },
        "image": [
            {
                "@type": "ImageObject",
                "@id": `${SITE_URL}/#primaryimage`,
                "url": `${SITE_URL}/icon-512.png`,
                "contentUrl": `${SITE_URL}/icon-512.png`,
                "width": 512,
                "height": 512,
                "encodingFormat": "image/png"
            },
            {
                "@type": "ImageObject",
                "url": `${SITE_URL}/opengraph-image.png`,
                "contentUrl": `${SITE_URL}/opengraph-image.png`,
                "width": 1200,
                "height": 630,
                "encodingFormat": "image/png"
            }
        ],
        "foundingDate": "2024",
        "description": messages.meta?.description || "YulaSanta — YouTube yorum çekilişi, gizli çekiliş, isim çekilişi ve ücretsiz araçlar"
    };

    return {
        "@context": "https://schema.org",
        "@graph": [websiteSchema, organizationSchema]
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

    // Validate locale
    if (!locales.includes(locale as Locale)) {
        notFound();
    }

    // Enable static rendering
    setRequestLocale(locale);

    // Get messages for this locale
    const messages = await getMessages();

    // Get text direction
    const dir = getDirection(locale as Locale);

    // Get JSON-LD
    const jsonLd = getJsonLd(locale, messages);

    return (
        <html lang={locale} dir={dir} data-scroll-behavior="smooth" suppressHydrationWarning>
            <head>
                {/* Theme before paint — prevents light flash / wrong initial mode */}
                <script
                    id="theme-init"
                    dangerouslySetInnerHTML={{ __html: themeInitScript }}
                />

                {/* Schema.org Structured Data */}
                <script
                    id="json-ld"
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
                />

                {/* Google AdSense Account Verification */}
                <meta name="google-adsense-account" content={ADSENSE_CLIENT_ID} />

                {/* AdSense: the script tag sits in the static HTML so AdSense can verify the site,
                    but it is inert (type="text/plain") until ConsentedAdSenseScript activates it
                    after hydration. Loading it earlier lets AdSense inject its own scripts into
                    <head> before React hydrates, which breaks hydration. Ad requests stay paused
                    until the visitor allows advertising cookies (ConsentedAdSenseScript unpauses
                    them), so paused it requests no ads and sets no cookies. */}
                <script
                    id="adsense-pause"
                    dangerouslySetInnerHTML={{ __html: '(window.adsbygoogle=window.adsbygoogle||[]).pauseAdRequests=1;' }}
                />
                {/* type="text/plain" makes this inert; the no-sync-scripts rule does not see that. */}
                {/* eslint-disable-next-line @next/next/no-sync-scripts */}
                <script
                    id="adsense-loader"
                    type="text/plain"
                    src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT_ID}`}
                    crossOrigin="anonymous"
                />

            </head>
            <body
                className={`${inter.variable} ${plusJakartaSans.variable} ${geistMono.variable} antialiased min-h-screen flex flex-col`}
                suppressHydrationWarning
            >
                <NextIntlClientProvider messages={messages}>
                    <ClientLayout>
                        {children}
                    </ClientLayout>
                </NextIntlClientProvider>
                {/* Activates the AdSense script after hydration and resumes ad requests only
                    after advertising consent; see the component. */}
                <ConsentedAdSenseScript clientId={ADSENSE_CLIENT_ID} />
                {GA_MEASUREMENT_ID && <ConsentedGoogleAnalytics measurementId={GA_MEASUREMENT_ID} />}
            </body>
        </html>
    );
}
