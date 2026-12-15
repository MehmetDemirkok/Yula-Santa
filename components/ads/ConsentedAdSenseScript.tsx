'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { CONSENT_EVENT, hasAdsConsent } from '@/lib/analytics/client';

function subscribe(onChange: () => void) {
    window.addEventListener(CONSENT_EVENT, onChange);
    return () => window.removeEventListener(CONSENT_EVENT, onChange);
}

const isAccepted = () => hasAdsConsent();
// The server never knows the visitor's choice.
const serverSnapshot = () => false;

/**
 * Activates the AdSense script and resumes ad requests once the visitor allows
 * advertising cookies.
 *
 * The layout puts the AdSense snippet in <head> as an inert placeholder
 * (`type="text/plain"`), so AdSense can verify the site from the static HTML
 * without executing before React hydrates: the real script injects its own
 * scripts into <head>, which would otherwise break hydration. The placeholder
 * is preceded by `pauseAdRequests = 1`, so once activated the script requests
 * no ads and sets no ad cookies; ad units pushed meanwhile are queued and
 * filled when this sets the flag back to 0. Withdrawing consent reloads the
 * page, which pauses requests again.
 */
export function ConsentedAdSenseScript({ clientId }: { clientId: string }) {
    const accepted = useSyncExternalStore(subscribe, isAccepted, serverSnapshot);

    // Load the AdSense script after hydration (regardless of consent, paused).
    useEffect(() => {
        if (document.getElementById('adsense-script')) return;

        const placeholder = document.getElementById('adsense-loader');
        if (placeholder) placeholder.remove();

        const script = document.createElement('script');
        script.id = 'adsense-script';
        script.async = true;
        script.crossOrigin = 'anonymous';
        script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${clientId}`;
        document.head.appendChild(script);
    }, [clientId]);

    useEffect(() => {
        if (!accepted) return;
        const queue = (window.adsbygoogle = window.adsbygoogle || []) as unknown[] & { pauseAdRequests?: number };
        queue.pauseAdRequests = 0;
    }, [accepted]);

    return null;
}
