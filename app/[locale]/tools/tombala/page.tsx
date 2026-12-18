import { Metadata } from 'next';
import { SITE_URL } from '@/lib/constants';
import { getSEOMetadata, viewport } from '@/lib/seo';
import { locales } from '@/i18n/config';
export { viewport };
import TombalaClient from './TombalaClient';
import ToolGuideSection from '@/components/seo/ToolGuideSection';
import JsonLd from '@/components/seo/JsonLd';

const PATH = '/tools/tombala';

// Generate static paths for all locales
export function generateStaticParams() {
    return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    return getSEOMetadata({
        locale,
        path: PATH,
        translationKey: 'tools.tombalaMeta'
    });
}

function getTombalaJsonLd(locale: string) {
    const prefix = locale === 'tr' ? '' : `/${locale}`;
    const pageUrl = `${SITE_URL}${prefix}${PATH}`;
    const pageId = `${pageUrl}#webpage`;
    const gameId = `${pageUrl}#game`;

    return {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'WebPage',
                '@id': pageId,
                url: pageUrl,
                name: 'Online Tombala Oyunu — Üyelere Özel 90’lık Tombala',
                description:
                    'Üyeler için ücretsiz online tombala: tek cihazda ekipsiz ya da ekip kurup online oynayın. 1–90 sayı, çinko ve tombala; sadece eğlence amaçlıdır.',
                inLanguage: 'tr-TR',
                isPartOf: { '@id': `${SITE_URL}/#website` },
                mainEntity: { '@id': gameId },
                about: { '@id': gameId },
            },
            {
                '@type': 'WebApplication',
                '@id': gameId,
                name: 'Tombala',
                alternateName: ['Online Tombala', '90’lık Tombala'],
                url: pageUrl,
                applicationCategory: 'GameApplication',
                operatingSystem: 'Web',
                browserRequirements: 'Modern bir web tarayıcısı ve JavaScript gerekir.',
                inLanguage: 'tr-TR',
                description:
                    'Üyelere özel, ücretsiz 90’lık tombala oyunu. Tek cihazda ekipsiz ya da online ekip kurarak 1–8 oyuncuyla oynanır; sayılar 1–90 arasından kriptografik rastgelelikle çekilir. Para, bahis veya ödül yoktur.',
                offers: { '@type': 'Offer', price: '0', priceCurrency: 'TRY' },
                isAccessibleForFree: true,
                gamePlatform: 'Web',
                genre: ['Tombala', 'Bingo', 'Aile oyunu', 'Yılbaşı oyunu'],
                numberOfPlayers: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 8 },
                featureList: [
                    'Tek cihazda ekipsiz oynama (1–8 oyuncu)',
                    'Online ekip kurma ve 6 karakterli davet koduyla katılma (2–8 üye)',
                    '1–90 arası sayıların kriptografik rastgelelikle çekilmesi',
                    'Çinko ve tombala bildirimleri',
                ],
                publisher: { '@id': `${SITE_URL}/#organization` },
            },
        ],
    };
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    return (
        <>
            <JsonLd data={getTombalaJsonLd(locale)} />
            <TombalaClient />
            <ToolGuideSection locale={locale} guide="tombala" />
        </>
    );
}
