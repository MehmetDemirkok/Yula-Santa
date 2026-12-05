
import { Metadata } from 'next';
import { getSEOMetadata, viewport } from '@/lib/seo';
import { locales } from '@/i18n/config';
export { viewport };
import { TeamGeneratorClient } from "./TeamGeneratorClient";
import ToolGuideSection from '@/components/seo/ToolGuideSection';

// Generate static paths for all locales
export function generateStaticParams() {
    return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    return getSEOMetadata({
        locale,
        path: '/tools/team-generator',
        translationKey: 'tools.teamGeneratorMeta'
    });
}

export default async function TeamGeneratorPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    return (
        <>
            <TeamGeneratorClient />
            <ToolGuideSection locale={locale} guide="teamGenerator" />
        </>
    );
}
