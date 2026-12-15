/**
 * ═══════════════════════════════════════════════════════════════════════════
 * Proxy (formerly middleware) - Locale Detection & Routing
 * ═══════════════════════════════════════════════════════════════════════════
 * 
 * Runs before rendering for locale detection and routing.
 * 
 * DETECTION PRIORITY:
 * 1. URL path (/en, /tr, /de, etc.)
 * 2. Cookie (NEXT_LOCALE)
 * 3. Accept-Language header (browser preference)
 * 4. Default locale (tr)
 * 
 * SEO BENEFITS:
 * - Clean URL-based routing (/youtube, /en/youtube)
 * - No query parameters
 * - Proper redirects (301 for SEO)
 * - No duplicate content issues
 * 
 * ═══════════════════════════════════════════════════════════════════════════
 */

import createMiddleware from 'next-intl/middleware';
import { locales, defaultLocale, localePrefix } from './i18n/config';

export default createMiddleware({
    // Supported locales
    locales,

    // Default locale when none is detected
    defaultLocale,

    // Prefix the default locale in the URL
    // 'always' = /tr/page, /en/page
    // 'as-needed' = /page (for tr), /en/page
    localePrefix,

    // Cookie name for persisting locale preference
    localeCookie: {
        name: 'NEXT_LOCALE'
    },

    // URL and language switcher only — never redirect crawlers by Accept-Language.
    localeDetection: false,
});

export const config = {
    // Match all pathnames except:
    // - API routes (/api/...)
    // - Static files (_next/static, favicon.ico, etc.)
    // - Tools (standalone pages without locale prefix)
    matcher: [
        // Match all pathnames except those starting with:
        // - api (API routes)
        // - admin (private panel, not localized)
        // - _next (Next.js internals)
        // - _vercel (Vercel internals)
        // - sw.js (service worker cleanup file in public/)
        // - tools (standalone tools pages)
        // - favicon.ico, sitemap.xml, robots.txt (static files)
        '/((?!api|admin|_next|_vercel|sw\\.js|.*\\.png|.*\\.jpe?g|.*\\.ico|.*\\.json|.*\\.txt|sitemap\\.xml|robots\\.txt).*)',
    ]
};
