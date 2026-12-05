
import { Metadata } from 'next';
import { getSEOMetadata, viewport } from '@/lib/seo';
import { locales } from '@/i18n/config';
export { viewport };
import CoinFlipClient from './CoinFlipClient';
import ToolGuideSection from '@/components/seo/ToolGuideSection';

// Generate static paths for all locales
export function generateStaticParams() {
    return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    return getSEOMetadata({
        locale,
        path: '/tools/coin-flip',
        translationKey: 'tools.coinFlipMeta'
    });
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    return (
        <>
            <CoinFlipClient />
            <ToolGuideSection locale={locale} guide="coinFlip" />
        </>
    );
}
