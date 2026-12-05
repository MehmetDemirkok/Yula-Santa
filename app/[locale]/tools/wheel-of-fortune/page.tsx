
import { Metadata } from 'next';
import { getSEOMetadata, viewport } from '@/lib/seo';
import { locales } from '@/i18n/config';
export { viewport };
import { WheelClient } from "./WheelClient";
import ToolGuideSection from '@/components/seo/ToolGuideSection';

// Generate static paths for all locales
export function generateStaticParams() {
    return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    return getSEOMetadata({
        locale,
        path: '/tools/wheel-of-fortune',
        translationKey: 'tools.wheelOfFortuneMeta'
    });
}

export default async function WheelPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    return (
        <>
            <WheelClient />
            <ToolGuideSection locale={locale} guide="wheel" />
        </>
    );
}
