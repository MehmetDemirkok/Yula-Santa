/**
 * ═══════════════════════════════════════════════════════════════════════════
 * Client Layout Wrapper
 * ═══════════════════════════════════════════════════════════════════════════
 * 
 * Bu bileşen client-side komponentleri (NewYearTheme gibi) içeren bir wrapper.
 * Server component olan layout.tsx'ten çağrılır.
 * 
 * ═══════════════════════════════════════════════════════════════════════════
 */

"use client";

import { ReactNode } from "react";
import { SessionProvider } from "next-auth/react";
import { Analytics } from "@vercel/analytics/next";
import { SiteTracker } from "@/components/analytics/SiteTracker";
import { stripUrlToPath } from "@/lib/analytics/stripUrl";
import { NewYearTheme } from "@/components/NewYearTheme";
import { CookieConsent } from "@/components/CookieConsent";
import { SupportButton } from "@/components/SupportButton";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { ThemeProvider } from "@/lib/ThemeContext";
import { ToastProvider } from "@/lib/ToastContext";
import { ToastContainer } from "@/components/ToastContainer";
import { SuggestionHost } from "@/components/feedback/SuggestionHost";
import { AdWrapper, BannerAd, AdvertiseHere } from "@/components/ads";
import { AD_SLOTS, ADS_ENABLED } from "@/lib/ads/config";
import { usePathname } from "@/i18n/navigation";

interface ClientLayoutProps {
    children: ReactNode;
}

/**
 * Pages where the "advertise here" invite is left out: the home page stays
 * short, and on a Secret Santa result or personal link the invite would pull
 * attention from the moment people came for. Real ads (ADS_ENABLED) still show.
 */
const NO_INVITE_PATHS = new Set(["/", "/s", "/result"]);

export function ClientLayout({ children }: ClientLayoutProps) {
    const showInvite = !NO_INVITE_PATHS.has(usePathname());

    return (
        // Session is read in the browser (/api/auth/session) so pages stay static.
        <SessionProvider refetchOnWindowFocus={false}>
        <ThemeProvider>
        <ToastProvider>
            {/* Yılbaşı Teması — kar + altın twinkle; kutlama efektleri 1 Ocak'tan sonra */}
            <NewYearTheme
                showSnowfall={true}
                showFireworks={true}
                showConfetti={true}
                showCountdown={false}
                showGlitter={true}
            />

            {/* Navbar - Fixed at top */}
            <Navbar />

            {/* Main Content Area */}
            <main className="flex-1 flex flex-col pt-14 sm:pt-16 lg:pt-20">
                <div className="flex-1">
                    {children}
                </div>

                {/* Site geneli reklam alanı - Footer'dan hemen önce, tüm sayfalarda görünür.
                    Reklam ağı yapılandırılmadıysa yerine "reklam ver" daveti gösterilir
                    (NO_INVITE_PATHS'teki sayfalar hariç). */}
                {(ADS_ENABLED || showInvite) && (
                    <div className="w-full px-4">
                        {ADS_ENABLED ? (
                            <AdWrapper position="bottom" className="max-w-4xl mx-auto">
                                <BannerAd adSlot={AD_SLOTS.BANNER_BOTTOM} />
                            </AdWrapper>
                        ) : (
                            <AdvertiseHere className="max-w-4xl mx-auto mt-4" />
                        )}
                    </div>
                )}

                {/* Footer is part of the scrollable content or fixed?
                    Usually it's at the end of content. If it needs to be 'fixed' like Navbar, 
                    we would move it out. But here we keep it in the flex flow to scroll with content 
                    while Navbar stays fixed. This is the most professional 'sabit' layout. */}
                <Footer />
            </main>

            {/* Cookie Consent & Support */}
            <CookieConsent />
            <SupportButton />

            {/* Analytics */}
            {/* Query strings and fragments can hold draw results (/proof?d=..., /s#...), so only the path is sent. */}
            <Analytics beforeSend={stripUrlToPath} />
            <SiteTracker />

            {/* Toast Notifications */}
            <ToastContainer />
            <SuggestionHost />
        </ToastProvider>
        </ThemeProvider>
        </SessionProvider>
    );
}
