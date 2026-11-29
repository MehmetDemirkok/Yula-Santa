import { getTranslations } from 'next-intl/server';
import JsonLd from '@/components/seo/JsonLd';
import SeoContent from '@/components/seo/SeoContent';
import { SITE_URL } from '@/lib/constants';

type Platform = 'youtube';

const HOME_LABELS: Record<string, string> = {
    tr: 'Ana Sayfa',
    en: 'Home',
    ar: 'الصفحة الرئيسية',
    de: 'Startseite',
    es: 'Inicio',
    fr: 'Accueil',
    it: 'Home',
    ja: 'ホーム',
    ko: '홈',
    pt: 'Início',
    ru: 'Главная',
    zh: '首页',
};

interface Props {
    locale: string;
    platform: Platform;
}

const RELATED: Record<Platform, Record<string, { title: string; items: { path: string; label: string }[] }>> = {
    youtube: {
        tr: {
            title: 'İlgili araçlar',
            items: [
                { path: '/raffle', label: 'İsim çekilişi kullan' },
                { path: '/tools/wheel-of-fortune', label: 'Çarkıfelek çevir' },
            ],
        },
        en: {
            title: 'Related tools',
            items: [
                { path: '/raffle', label: 'Use the name picker' },
                { path: '/tools/wheel-of-fortune', label: 'Spin the wheel' },
            ],
        },
        ar: {
            title: 'أدوات ذات صلة',
            items: [
                { path: '/raffle', label: 'استخدام أداة سحب الأسماء' },
                { path: '/tools/wheel-of-fortune', label: 'تدوير عجلة الحظ' },
            ],
        },
        de: {
            title: 'Ähnliche Tools',
            items: [
                { path: '/raffle', label: 'Namensgenerator verwenden' },
                { path: '/tools/wheel-of-fortune', label: 'Glücksrad drehen' },
            ],
        },
        es: {
            title: 'Herramientas relacionadas',
            items: [
                { path: '/raffle', label: 'Usar el sorteador de nombres' },
                { path: '/tools/wheel-of-fortune', label: 'Girar la ruleta' },
            ],
        },
        fr: {
            title: 'Outils similaires',
            items: [
                { path: '/raffle', label: 'Utiliser le tirage au sort de noms' },
                { path: '/tools/wheel-of-fortune', label: 'Faire tourner la roue' },
            ],
        },
        it: {
            title: 'Strumenti correlati',
            items: [
                { path: '/raffle', label: "Usa l'estrattore di nomi" },
                { path: '/tools/wheel-of-fortune', label: 'Gira la ruota' },
            ],
        },
        ja: {
            title: '関連ツール',
            items: [
                { path: '/raffle', label: '名前抽選ツールを使う' },
                { path: '/tools/wheel-of-fortune', label: 'ルーレットを回す' },
            ],
        },
        ko: {
            title: '관련 도구',
            items: [
                { path: '/raffle', label: '이름 추첨기 사용하기' },
                { path: '/tools/wheel-of-fortune', label: '룰렛 돌리기' },
            ],
        },
        pt: {
            title: 'Ferramentas relacionadas',
            items: [
                { path: '/raffle', label: 'Usar o sorteador de nomes' },
                { path: '/tools/wheel-of-fortune', label: 'Girar a roleta' },
            ],
        },
        ru: {
            title: 'Похожие инструменты',
            items: [
                { path: '/raffle', label: 'Использовать генератор имён' },
                { path: '/tools/wheel-of-fortune', label: 'Крутить колесо фортуны' },
            ],
        },
        zh: {
            title: '相关工具',
            items: [
                { path: '/raffle', label: '使用姓名抽奖工具' },
                { path: '/tools/wheel-of-fortune', label: '转动幸运转盘' },
            ],
        },
    },
};

export default async function GiveawaySeoSection({ locale, platform }: Props) {
    const t = await getTranslations({ locale, namespace: `giveaway.seo.${platform}` });
    const tLanding = await getTranslations({ locale, namespace: `giveaway.landing.${platform}` });
    const tSeo = await getTranslations({ locale, namespace: 'home.seo' });

    if (!t.has('contentTitle')) return null;

    const paragraphs = t.raw('contentParagraphs') as string[];
    const steps = t.raw('howToSteps') as string[];
    const faq = t.raw('faq') as Array<{ q: string; a: string }>;
    const related = RELATED[platform][locale] || RELATED[platform].en;
    const path = '/youtube';
    const pageUrl = locale === 'tr' ? `${SITE_URL}${path}` : `${SITE_URL}/${locale}${path}`;

    const faqJsonLd =
        Array.isArray(faq) && faq.length > 0
            ? {
                  '@context': 'https://schema.org',
                  '@type': 'FAQPage',
                  mainEntity: faq.map((item) => ({
                      '@type': 'Question',
                      name: item.q,
                      acceptedAnswer: { '@type': 'Answer', text: item.a },
                  })),
              }
            : null;

    const howToJsonLd = Array.isArray(steps) && steps.length > 0
        ? {
              '@context': 'https://schema.org',
              '@type': 'HowTo',
              name: t('howToTitle'),
              step: steps.map((text, i) => ({
                  '@type': 'HowToStep',
                  position: i + 1,
                  text,
              })),
          }
        : null;

    const breadcrumbJsonLd = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
            {
                '@type': 'ListItem',
                position: 1,
                name: HOME_LABELS[locale] || HOME_LABELS.en,
                item: locale === 'tr' ? SITE_URL : `${SITE_URL}/${locale}`,
            },
            {
                '@type': 'ListItem',
                position: 2,
                name: t('contentTitle'),
                item: pageUrl,
            },
        ],
    };

    return (
        <section className="border-t border-[var(--border-light)] bg-[var(--surface-1)]">
            {faqJsonLd && <JsonLd data={faqJsonLd} />}
            {howToJsonLd && <JsonLd data={howToJsonLd} />}
            <JsonLd data={breadcrumbJsonLd} />
            <SeoContent
                locale={locale}
                title={t('contentTitle')}
                paragraphs={paragraphs}
                readMore={tSeo('readMore')}
                featuresTitle={tLanding('featuresTitle')}
                features={tLanding.raw('features') as Array<{ title: string; desc: string }>}
                howToTitle={t('howToTitle')}
                steps={steps}
                faqTitle={t('faqTitle')}
                faq={[...(Array.isArray(faq) ? faq : []), ...(tLanding.raw('faq') as Array<{ q: string; a: string }>)]}
                relatedTitle={related.title}
                related={related.items}
            />
        </section>
    );
}
