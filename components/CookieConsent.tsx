"use client";

import { useState, useEffect, useId } from 'react';
import Link from 'next/link';
import { Cookie, X } from 'lucide-react';
import { localePath } from '@/lib/localePath';
import { Button } from '@/components/ui/Button';
import { CONSENT_OPEN_EVENT, getConsentChoice, setConsent } from '@/lib/analytics/client';
import { useLanguage } from '@/lib/i18n/LanguageContext';

interface CookieConsentTranslations {
    title: string;
    description: string;
    accept: string;
    decline: string;
    settings: string;
    learnMore: string;
    settingsTitle: string;
    save: string;
    close: string;
    alwaysOn: string;
    necessaryTitle: string;
    necessaryDesc: string;
    analyticsTitle: string;
    analyticsDesc: string;
    adsTitle: string;
    adsDesc: string;
}

const cookieTranslations: Record<string, CookieConsentTranslations> = {
    tr: {
        title: 'Çerez Kullanımı 🍪',
        description: 'Site, çalışması için gereken zorunlu çerezleri kullanır. İzin verirseniz kullanımı ölçmek için kalıcı bir ziyaretçi kimliği ve reklamlar için Google çerezleri de kullanılır. Seçiminizi alt bilgideki “Çerez ayarları”ndan istediğiniz zaman değiştirebilirsiniz.',
        accept: 'Kabul Et',
        decline: 'Reddet',
        settings: 'Ayarlar',
        learnMore: 'Daha Fazla Bilgi',
        settingsTitle: 'Çerez ayarları',
        save: 'Seçimi kaydet',
        close: 'Kapat',
        alwaysOn: 'Her zaman açık',
        necessaryTitle: 'Zorunlu',
        necessaryDesc: 'Oturum, dil, tema ve çerez tercihiniz ile araçlara girdiğiniz listeler. Site bunlar olmadan çalışmaz.',
        analyticsTitle: 'İstatistik',
        analyticsDesc: 'Kalıcı bir ziyaretçi kimliği (yulasanta_vid). Google ile giriş yaptıysanız e-postanız kullanım kayıtlarıyla ilişkilendirilir. İsimler ve sonuçlar hiçbir zaman kaydedilmez.',
        adsTitle: 'Reklam',
        adsDesc: 'Google AdSense yüklenir; Google ve reklam ortakları ilgi alanlarınıza göre reklam göstermek için çerez kullanabilir.',
    },
    en: {
        title: 'Cookie Usage 🍪',
        description: 'The site uses essential cookies it needs to work. If you allow it, we also use a persistent visitor ID to measure usage and Google cookies for ads. You can change your choice at any time under “Cookie settings” in the footer.',
        accept: 'Accept',
        decline: 'Decline',
        settings: 'Settings',
        learnMore: 'Learn More',
        settingsTitle: 'Cookie settings',
        save: 'Save choice',
        close: 'Close',
        alwaysOn: 'Always on',
        necessaryTitle: 'Essential',
        necessaryDesc: 'Sign-in, language, theme, your cookie choice and the lists you enter in the tools. The site cannot work without them.',
        analyticsTitle: 'Statistics',
        analyticsDesc: 'A persistent visitor ID (yulasanta_vid). If you signed in with Google, your e-mail is linked to usage records. Names and results are never recorded.',
        adsTitle: 'Advertising',
        adsDesc: 'Loads Google AdSense; Google and its partners may use cookies to show ads based on your interests.',
    },
    de: {
        title: 'Cookie-Nutzung 🍪',
        description: 'Die Website verwendet notwendige Cookies, ohne die sie nicht funktioniert. Wenn Sie zustimmen, nutzen wir außerdem eine dauerhafte Besucher-ID zur Nutzungsmessung und Google-Cookies für Werbung. Sie können Ihre Wahl jederzeit unter „Cookie-Einstellungen“ in der Fußzeile ändern.',
        accept: 'Akzeptieren',
        decline: 'Ablehnen',
        settings: 'Einstellungen',
        learnMore: 'Mehr erfahren',
        settingsTitle: 'Cookie-Einstellungen',
        save: 'Auswahl speichern',
        close: 'Schließen',
        alwaysOn: 'Immer aktiv',
        necessaryTitle: 'Notwendig',
        necessaryDesc: 'Anmeldung, Sprache, Design, Ihre Cookie-Wahl und die Listen, die Sie in den Tools eingeben. Ohne sie funktioniert die Website nicht.',
        analyticsTitle: 'Statistik',
        analyticsDesc: 'Eine dauerhafte Besucher-ID (yulasanta_vid). Wenn Sie mit Google angemeldet sind, wird Ihre E-Mail mit den Nutzungsdaten verknüpft. Namen und Ergebnisse werden nie gespeichert.',
        adsTitle: 'Werbung',
        adsDesc: 'Lädt Google AdSense; Google und seine Partner können Cookies verwenden, um interessenbezogene Werbung anzuzeigen.',
    },
    fr: {
        title: 'Utilisation des cookies 🍪',
        description: 'Le site utilise les cookies essentiels à son fonctionnement. Si vous l\'acceptez, nous utilisons aussi un identifiant de visiteur persistant pour mesurer l\'utilisation et des cookies Google pour la publicité. Vous pouvez modifier votre choix à tout moment via « Paramètres des cookies » en bas de page.',
        accept: 'Accepter',
        decline: 'Refuser',
        settings: 'Paramètres',
        learnMore: 'En savoir plus',
        settingsTitle: 'Paramètres des cookies',
        save: 'Enregistrer',
        close: 'Fermer',
        alwaysOn: 'Toujours actif',
        necessaryTitle: 'Essentiels',
        necessaryDesc: 'Connexion, langue, thème, votre choix de cookies et les listes saisies dans les outils. Le site ne fonctionne pas sans eux.',
        analyticsTitle: 'Statistiques',
        analyticsDesc: 'Un identifiant de visiteur persistant (yulasanta_vid). Si vous êtes connecté avec Google, votre e-mail est associé aux données d\'utilisation. Les noms et résultats ne sont jamais enregistrés.',
        adsTitle: 'Publicité',
        adsDesc: 'Charge Google AdSense ; Google et ses partenaires peuvent utiliser des cookies pour afficher des annonces selon vos centres d\'intérêt.',
    },
    es: {
        title: 'Uso de cookies 🍪',
        description: 'El sitio usa las cookies esenciales que necesita para funcionar. Si lo permites, también usamos un identificador de visitante persistente para medir el uso y cookies de Google para anuncios. Puedes cambiar tu elección cuando quieras en «Configuración de cookies», al pie de página.',
        accept: 'Aceptar',
        decline: 'Rechazar',
        settings: 'Configuración',
        learnMore: 'Más información',
        settingsTitle: 'Configuración de cookies',
        save: 'Guardar elección',
        close: 'Cerrar',
        alwaysOn: 'Siempre activas',
        necessaryTitle: 'Esenciales',
        necessaryDesc: 'Inicio de sesión, idioma, tema, tu elección de cookies y las listas que introduces en las herramientas. El sitio no funciona sin ellas.',
        analyticsTitle: 'Estadísticas',
        analyticsDesc: 'Un identificador de visitante persistente (yulasanta_vid). Si iniciaste sesión con Google, tu correo se vincula a los registros de uso. Los nombres y resultados nunca se registran.',
        adsTitle: 'Publicidad',
        adsDesc: 'Carga Google AdSense; Google y sus socios pueden usar cookies para mostrar anuncios según tus intereses.',
    },
    it: {
        title: 'Utilizzo dei cookie 🍪',
        description: 'Il sito usa i cookie essenziali per funzionare. Se acconsenti, usiamo anche un ID visitatore persistente per misurarne l\'uso e cookie di Google per gli annunci. Puoi cambiare la tua scelta in qualsiasi momento da «Impostazioni cookie» a fondo pagina.',
        accept: 'Accetta',
        decline: 'Rifiuta',
        settings: 'Impostazioni',
        learnMore: 'Scopri di più',
        settingsTitle: 'Impostazioni cookie',
        save: 'Salva scelta',
        close: 'Chiudi',
        alwaysOn: 'Sempre attivi',
        necessaryTitle: 'Essenziali',
        necessaryDesc: 'Accesso, lingua, tema, la tua scelta sui cookie e gli elenchi inseriti negli strumenti. Il sito non funziona senza di essi.',
        analyticsTitle: 'Statistiche',
        analyticsDesc: 'Un ID visitatore persistente (yulasanta_vid). Se hai effettuato l\'accesso con Google, la tua e-mail viene collegata ai dati di utilizzo. Nomi e risultati non vengono mai registrati.',
        adsTitle: 'Pubblicità',
        adsDesc: 'Carica Google AdSense; Google e i suoi partner possono usare cookie per mostrare annunci in base ai tuoi interessi.',
    },
    pt: {
        title: 'Uso de cookies 🍪',
        description: 'O site usa os cookies essenciais de que precisa para funcionar. Se permitir, usamos também um ID de visitante persistente para medir a utilização e cookies do Google para anúncios. Pode alterar a sua escolha a qualquer momento em «Definições de cookies», no rodapé.',
        accept: 'Aceitar',
        decline: 'Recusar',
        settings: 'Definições',
        learnMore: 'Saiba mais',
        settingsTitle: 'Definições de cookies',
        save: 'Guardar escolha',
        close: 'Fechar',
        alwaysOn: 'Sempre ativos',
        necessaryTitle: 'Essenciais',
        necessaryDesc: 'Sessão, idioma, tema, a sua escolha de cookies e as listas que introduz nas ferramentas. O site não funciona sem eles.',
        analyticsTitle: 'Estatísticas',
        analyticsDesc: 'Um ID de visitante persistente (yulasanta_vid). Se entrou com o Google, o seu e-mail fica associado aos registos de utilização. Nomes e resultados nunca são registados.',
        adsTitle: 'Publicidade',
        adsDesc: 'Carrega o Google AdSense; o Google e os seus parceiros podem usar cookies para mostrar anúncios com base nos seus interesses.',
    },
    ru: {
        title: 'Использование cookie 🍪',
        description: 'Сайт использует необходимые cookie, без которых он не работает. С вашего согласия мы также используем постоянный идентификатор посетителя для статистики и cookie Google для рекламы. Изменить выбор можно в любой момент в «Настройках cookie» внизу страницы.',
        accept: 'Принять',
        decline: 'Отклонить',
        settings: 'Настройки',
        learnMore: 'Узнать больше',
        settingsTitle: 'Настройки cookie',
        save: 'Сохранить выбор',
        close: 'Закрыть',
        alwaysOn: 'Всегда включены',
        necessaryTitle: 'Необходимые',
        necessaryDesc: 'Вход, язык, тема, ваш выбор cookie и списки, которые вы вводите в инструментах. Без них сайт не работает.',
        analyticsTitle: 'Статистика',
        analyticsDesc: 'Постоянный идентификатор посетителя (yulasanta_vid). Если вы вошли через Google, ваш e-mail связывается с записями об использовании. Имена и результаты никогда не сохраняются.',
        adsTitle: 'Реклама',
        adsDesc: 'Загружается Google AdSense; Google и его партнёры могут использовать cookie для показа рекламы по вашим интересам.',
    },
    ar: {
        title: 'استخدام ملفات تعريف الارتباط 🍪',
        description: 'يستخدم الموقع ملفات تعريف الارتباط الضرورية لعمله. إذا سمحت بذلك، نستخدم أيضًا معرّف زائر دائمًا لقياس الاستخدام وملفات تعريف ارتباط Google للإعلانات. يمكنك تغيير اختيارك في أي وقت من «إعدادات ملفات تعريف الارتباط» أسفل الصفحة.',
        accept: 'قبول',
        decline: 'رفض',
        settings: 'الإعدادات',
        learnMore: 'معرفة المزيد',
        settingsTitle: 'إعدادات ملفات تعريف الارتباط',
        save: 'حفظ الاختيار',
        close: 'إغلاق',
        alwaysOn: 'مفعّلة دائمًا',
        necessaryTitle: 'ضرورية',
        necessaryDesc: 'تسجيل الدخول واللغة والمظهر واختيارك لملفات تعريف الارتباط والقوائم التي تدخلها في الأدوات. لا يعمل الموقع بدونها.',
        analyticsTitle: 'الإحصاءات',
        analyticsDesc: 'معرّف زائر دائم (yulasanta_vid). إذا سجّلت الدخول عبر Google، يُربط بريدك الإلكتروني بسجلات الاستخدام. لا تُسجَّل الأسماء والنتائج أبدًا.',
        adsTitle: 'الإعلانات',
        adsDesc: 'يتم تحميل Google AdSense؛ وقد تستخدم Google وشركاؤها ملفات تعريف الارتباط لعرض إعلانات تناسب اهتماماتك.',
    },
    ja: {
        title: 'Cookieの使用 🍪',
        description: '当サイトは動作に必要なCookieを使用します。同意いただいた場合は、利用状況の測定のための永続的な訪問者IDと、広告のためのGoogle Cookieも使用します。選択はフッターの「Cookie設定」からいつでも変更できます。',
        accept: '同意する',
        decline: '拒否する',
        settings: '設定',
        learnMore: '詳細',
        settingsTitle: 'Cookie設定',
        save: '選択を保存',
        close: '閉じる',
        alwaysOn: '常に有効',
        necessaryTitle: '必須',
        necessaryDesc: 'ログイン、言語、テーマ、Cookieの選択、ツールに入力したリスト。これらがないとサイトは動作しません。',
        analyticsTitle: '統計',
        analyticsDesc: '永続的な訪問者ID（yulasanta_vid）。Googleでログインしている場合、メールアドレスが利用記録に紐付けられます。名前や結果は記録されません。',
        adsTitle: '広告',
        adsDesc: 'Google AdSenseを読み込みます。Googleとそのパートナーが興味に基づく広告表示のためにCookieを使用する場合があります。',
    },
    ko: {
        title: '쿠키 사용 🍪',
        description: '이 사이트는 작동에 필요한 필수 쿠키를 사용합니다. 동의하시면 이용 현황 측정을 위한 영구 방문자 ID와 광고용 Google 쿠키도 사용합니다. 선택은 하단의 “쿠키 설정”에서 언제든 바꿀 수 있습니다.',
        accept: '동의',
        decline: '거부',
        settings: '설정',
        learnMore: '자세히 보기',
        settingsTitle: '쿠키 설정',
        save: '선택 저장',
        close: '닫기',
        alwaysOn: '항상 사용',
        necessaryTitle: '필수',
        necessaryDesc: '로그인, 언어, 테마, 쿠키 선택, 도구에 입력한 목록. 이것이 없으면 사이트가 작동하지 않습니다.',
        analyticsTitle: '통계',
        analyticsDesc: '영구 방문자 ID(yulasanta_vid). Google로 로그인한 경우 이메일이 이용 기록과 연결됩니다. 이름과 결과는 절대 기록되지 않습니다.',
        adsTitle: '광고',
        adsDesc: 'Google AdSense를 불러옵니다. Google과 파트너가 관심사 기반 광고를 위해 쿠키를 사용할 수 있습니다.',
    },
    zh: {
        title: 'Cookie使用 🍪',
        description: '本网站使用运行所必需的Cookie。如果您同意，我们还会使用持久的访客标识来统计使用情况，并使用Google Cookie投放广告。您可以随时在页脚的“Cookie设置”中更改选择。',
        accept: '接受',
        decline: '拒绝',
        settings: '设置',
        learnMore: '了解更多',
        settingsTitle: 'Cookie设置',
        save: '保存选择',
        close: '关闭',
        alwaysOn: '始终启用',
        necessaryTitle: '必要',
        necessaryDesc: '登录、语言、主题、您的Cookie选择以及您在工具中输入的列表。没有它们网站无法运行。',
        analyticsTitle: '统计',
        analyticsDesc: '持久的访客标识（yulasanta_vid）。如果您使用Google登录，您的邮箱将与使用记录关联。姓名和结果从不记录。',
        adsTitle: '广告',
        adsDesc: '加载Google AdSense；Google及其合作伙伴可能使用Cookie根据您的兴趣展示广告。',
    },
};

type View = 'hidden' | 'banner' | 'settings';

function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange?: (v: boolean) => void; label: string; disabled?: boolean }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            disabled={disabled}
            onClick={() => onChange?.(!checked)}
            className={`relative inline-flex h-[28px] w-[48px] shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${checked ? 'bg-santa-red' : 'bg-gray-300 dark:bg-gray-600'}`}
            style={{ minHeight: 28 }}
        >
            <span className={`inline-block h-[22px] w-[22px] rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-[23px] rtl:-translate-x-[23px]' : 'translate-x-[3px] rtl:-translate-x-[3px]'}`} />
        </button>
    );
}

export function CookieConsent() {
    const [view, setView] = useState<View>('hidden');
    const [analytics, setAnalytics] = useState(false);
    const [ads, setAds] = useState(false);
    const { locale } = useLanguage();
    const t = cookieTranslations[locale] || cookieTranslations.en;
    const titleId = useId();

    useEffect(() => {
        // No answer yet, or the answer is over a year old: ask (again).
        let timer: ReturnType<typeof setTimeout> | undefined;
        if (!getConsentChoice()) {
            timer = setTimeout(() => setView((v) => (v === 'hidden' ? 'banner' : v)), 1000);
        }
        const openSettings = () => {
            const choice = getConsentChoice();
            setAnalytics(choice?.analytics ?? false);
            setAds(choice?.ads ?? false);
            setView('settings');
        };
        window.addEventListener(CONSENT_OPEN_EVENT, openSettings);
        return () => {
            if (timer) clearTimeout(timer);
            window.removeEventListener(CONSENT_OPEN_EVENT, openSettings);
        };
    }, []);

    const save = (choice: { analytics: boolean; ads: boolean }) => {
        setView('hidden');
        setConsent(choice);
    };

    const openSettings = () => {
        const choice = getConsentChoice();
        setAnalytics(choice?.analytics ?? false);
        setAds(choice?.ads ?? false);
        setView('settings');
    };

    // Closing settings without saving keeps an earlier answer; with none, the banner returns.
    const closeSettings = () => setView(getConsentChoice() ? 'hidden' : 'banner');

    if (view === 'hidden') return null;

    const learnMore = (
        <Link href={localePath(locale, '/privacy#cookies')} className="text-santa-red hover:underline whitespace-nowrap">
            {t.learnMore}
        </Link>
    );

    if (view === 'settings') {
        const rows = [
            { key: 'necessary', title: t.necessaryTitle, desc: t.necessaryDesc, checked: true, disabled: true },
            { key: 'analytics', title: t.analyticsTitle, desc: t.analyticsDesc, checked: analytics, onChange: setAnalytics },
            { key: 'ads', title: t.adsTitle, desc: t.adsDesc, checked: ads, onChange: setAds },
        ];
        return (
            <div
                role="dialog"
                aria-modal="false"
                aria-labelledby={titleId}
                className="fixed bottom-0 left-0 right-0 z-[70] p-2 sm:p-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] animate-in slide-in-from-bottom duration-300 pointer-events-none"
            >
                <div className="max-w-xl mx-auto pointer-events-auto max-h-[85vh] overflow-y-auto bg-white/95 dark:bg-gray-900/95 backdrop-blur-xl rounded-xl shadow-2xl border border-gray-100 dark:border-white/10 px-4 py-4">
                    <div className="flex items-center justify-between gap-3">
                        <h2 id={titleId} className="font-bold text-gray-900 dark:text-white text-base">{t.settingsTitle}</h2>
                        <button
                            type="button"
                            onClick={closeSettings}
                            aria-label={t.close}
                            className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-white/10"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>
                    <ul className="mt-2 divide-y divide-gray-100 dark:divide-white/10">
                        {rows.map((row) => (
                            <li key={row.key} className="flex items-start justify-between gap-4 py-3">
                                <div className="min-w-0">
                                    <p className="font-semibold text-sm text-gray-900 dark:text-white">
                                        {row.title}
                                        {row.disabled && <span className="ms-2 text-xs font-normal text-gray-500 dark:text-gray-400">{t.alwaysOn}</span>}
                                    </p>
                                    <p className="mt-0.5 text-[13px] leading-snug text-gray-500 dark:text-gray-400">{row.desc}</p>
                                </div>
                                <Toggle checked={row.checked} onChange={row.onChange} label={row.title} disabled={row.disabled} />
                            </li>
                        ))}
                    </ul>
                    <p className="mt-1 text-[13px]">{learnMore}</p>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                        <Button onClick={() => save({ analytics: false, ads: false })} variant="outline" size="sm" className="h-[48px] sm:h-[40px] text-sm">
                            {t.decline}
                        </Button>
                        <Button onClick={() => save({ analytics: true, ads: true })} variant="outline" size="sm" className="h-[48px] sm:h-[40px] text-sm">
                            {t.accept}
                        </Button>
                        <Button onClick={() => save({ analytics, ads })} size="sm" className="col-span-2 h-[48px] sm:h-[40px] text-sm bg-santa-red hover:bg-red-700 text-white">
                            {t.save}
                        </Button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div
            role="dialog"
            aria-live="polite"
            aria-label={t.title}
            className="fixed bottom-0 left-0 right-0 z-[70] p-2 sm:p-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] animate-in slide-in-from-bottom duration-300 pointer-events-none"
        >
            <div className="max-w-3xl mx-auto pointer-events-auto bg-white/95 dark:bg-gray-900/95 backdrop-blur-xl rounded-xl shadow-2xl border border-gray-100 dark:border-white/10 px-3 py-3 sm:px-4">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                        <div className="bg-amber-50 dark:bg-amber-500/15 p-2 rounded-lg shrink-0 hidden sm:block">
                            <Cookie className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                        </div>
                        <p className="text-gray-700 dark:text-gray-200 text-[13px] sm:text-sm leading-snug">
                            <span className="font-bold">{t.title}</span>{' '}
                            <span className="text-gray-500 dark:text-gray-400">{t.description}</span>{' '}
                            {learnMore}
                        </p>
                    </div>
                    {/* Accept and decline get the same size and weight, as KVKK and GDPR guidance expects. */}
                    <div className="grid grid-cols-2 gap-2 shrink-0 sm:flex sm:items-center">
                        <Button onClick={openSettings} variant="ghost" size="sm" className="col-span-2 h-[40px] sm:px-3 text-sm underline-offset-2 hover:underline">
                            {t.settings}
                        </Button>
                        <Button onClick={() => save({ analytics: false, ads: false })} variant="outline" size="sm" className="h-[48px] sm:h-[40px] sm:px-5 text-sm">
                            {t.decline}
                        </Button>
                        <Button onClick={() => save({ analytics: true, ads: true })} size="sm" className="text-sm h-[48px] sm:h-[40px] sm:px-5 bg-santa-red hover:bg-red-700 text-white">
                            {t.accept}
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}
