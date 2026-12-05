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
 * Resumes AdSense ad requests once the visitor allows advertising cookies.
 *
 * The AdSense script itself is in the layout's <head> (AdSense verifies the
 * site by finding it there), preceded by `pauseAdRequests = 1`. While paused it
 * requests no ads and Google sets no ad cookies; ad units pushed meanwhile are
 * queued and filled when this sets the flag back to 0. Withdrawing consent
 * reloads the page, which pauses requests again.
 */
export function ConsentedAdSenseScript() {
    const accepted = useSyncExternalStore(subscribe, isAccepted, serverSnapshot);

    useEffect(() => {
        if (!accepted) return;
        const queue = (window.adsbygoogle = window.adsbygoogle || []) as unknown[] & { pauseAdRequests?: number };
        queue.pauseAdRequests = 0;
    }, [accepted]);

    return null;
}
