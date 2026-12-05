
import { getSEOMetadata, viewport } from '@/lib/seo';
import { locales } from '@/i18n/config';
export { viewport };
import ClientPage from './ClientPage';
import GiveawaySeoSection from '@/components/seo/GiveawaySeoSection';
import ToolGuideSection from '@/components/seo/ToolGuideSection';

export function generateStaticParams() {
    return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    return getSEOMetadata({
        locale,
        path: '/youtube',
        translationKey: 'giveaway.meta.youtube'
    });
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    return (
        <>
            <ClientPage key={locale} />
            <ToolGuideSection locale={locale} guide="youtube" />
            <GiveawaySeoSection locale={locale} platform="youtube" />
        </>
    );
}
