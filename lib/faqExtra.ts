/**
 * Extra questions on /faq, after the translated ones in `meta.faq`
 * (Turkish and English only, so the locale files keep the same keys).
 * Every answer must match how the site works.
 */

type FaqItem = { q: string; a: string };

export const FAQ_EXTRA: Record<'tr' | 'en', { title: string; items: FaqItem[] }[]> = {
    tr: [
        {
            title: 'Adalet ve güvenlik',
            items: [
                {
                    q: 'Çekilişin hileli olmadığını nasıl anlarım?',
                    a: 'Tüm araçlar sonucu tarayıcınızın kriptografik rastgele sayı üreteciyle (Web Crypto) belirler; her katılımcının şansı eşittir ve animasyon yalnızca önceden belirlenmiş sonucu gösterir. YouTube çekilişlerinde sonuç ekranı bir doğrulama linki oluşturur; bu linki paylaştığınızda izleyiciler kazananları ve katılımcı sayısını kendileri görebilir. Ayrıca çekilişi canlı yayında ya da ekran kaydıyla yapmanızı öneririz.',
                },
                {
                    q: 'Yedek kazanan ne işe yarar?',
                    a: 'Kazanan belirttiğiniz sürede dönüş yapmazsa, katılım koşullarını sağlamıyorsa ya da ödülü reddederse çekilişi tekrarlamak yerine sıradaki yedeğe geçersiniz. Çekilişi tekrarlamak, katılımcılarda "istenen kişi çıkana kadar çekildi" şüphesi yaratabilir; yedekler bunu önler.',
                },
                {
                    q: 'Katılımcı isimleri nerede saklanıyor?',
                    a: 'İsim çekilişi, Secret Santa, çarkıfelek, takım oluşturucu ve kısa çöp tamamen tarayıcınızda çalışır; isimler sunucularımıza gönderilmez. Yalnızca hesabınıza giriş yapıp bir sonucu kaydetmeyi seçerseniz o sonuç hesabınızda saklanır ve hesabınızdan istediğiniz zaman silebilirsiniz. YouTube çekilişinde yorumları getirmek için yalnızca video linki YouTube API\'sine gönderilir.',
                },
                {
                    q: 'Ödüllü çekilişler için izin gerekir mi?',
                    a: 'Arkadaş grubu, sınıf ya da ofis içi çekilişler genellikle izin gerektirmez. Bir ürünün veya markanın tanıtımı için ödül dağıtılan ticari çekilişler ise Türkiye\'de Milli Piyango İdaresi\'nin iznine tabi olabilir. Böyle bir çekiliş düzenliyorsanız yürürlükteki kuralları önceden kontrol edin; çekilişin hukuki sorumluluğu düzenleyene aittir.',
                },
            ],
        },
        {
            title: 'Yılbaşı çekilişi (Secret Santa)',
            items: [
                {
                    q: 'Birbirini çekmemesi gereken kişileri ayarlayabilir miyim?',
                    a: 'Evet. Çiftler arasında "birbirini çekmesin" kuralı koyabilir ya da kişileri gruplara ayırabilirsiniz; aynı gruptaki kişiler birbirini çekmez. Örneğin aileleri ya da aynı ekipteki çalışanları ayrı gruplara koyabilirsiniz. Kurallar eşleşmeyi imkânsız hale getirirse araç sizi uyarır.',
                },
                {
                    q: 'Herkes eşleşmesini nasıl öğreniyor?',
                    a: 'Her katılımcıya kişisel bir link gönderebilirsiniz (WhatsApp, e-posta, SMS ya da kopyala-yapıştır). Herkes linkini açtığında yalnızca kendi eşleşmesini görür. Aynı odadaysanız eşleşmeleri tek ekranda sırayla gösterebilir ya da katlanır kartlar olarak yazdırabilirsiniz.',
                },
                {
                    q: 'Organizatör eşleşmeleri görebilir mi?',
                    a: 'Kişisel linkler şifrelenmez; linkleri gönderen kişi isterse herhangi birinin linkini açıp eşleşmeyi görebilir. Bu bilgi sayfada da açıkça yazar. Organizatörün de katıldığı çekilişlerde eşleşmeleri görmemek için linkleri açmadan göndermesi yeterlidir.',
                },
                {
                    q: 'Hediye fikri önerisi nasıl çalışıyor?',
                    a: 'Sonuç sayfasında, organizatörün eklediği ipucu ve bütçeye göre hediye önerileri alabilirsiniz. Öneri isteğine yalnızca ipucu ve bütçe metni gönderilir; isimler gönderilmez.',
                },
            ],
        },
        {
            title: 'Hesap ve çerezler',
            items: [
                {
                    q: 'Hesap açmanın avantajı nedir?',
                    a: 'Tüm araçlar hesapsız çalışır. Hesap açarsanız çekiliş sonuçlarınızı hesabınıza kaydedip daha sonra görebilir, Plaka Avcısı puanlarınızı hesabınıza bağlayabilirsiniz. Hesabınızı ve kayıtlı tüm verilerinizi hesap sayfasından kendiniz silebilirsiniz.',
                },
                {
                    q: 'Hangi çerezler kullanılıyor?',
                    a: 'Sitenin çalışması için gerekli çerezler her zaman kullanılır. İstatistik ve reklam çerezleri ise yalnızca izin verirseniz kullanılır; ikisini ayrı ayrı seçebilirsiniz. Seçiminizi sayfanın altındaki "Çerez ayarları" bağlantısından istediğiniz zaman değiştirebilirsiniz.',
                },
            ],
        },
    ],
    en: [
        {
            title: 'Fairness and safety',
            items: [
                {
                    q: 'How do I know the draw is not rigged?',
                    a: 'Every tool decides the result with your browser\'s cryptographic random number generator (Web Crypto); every participant has the same chance, and the animation only shows a result that is already decided. For YouTube giveaways the result screen creates a proof link you can share so viewers can check the winners and number of entries. Running the draw live or recording your screen also helps.',
                },
                {
                    q: 'What are backup winners for?',
                    a: 'If a winner does not reply in time, does not meet the rules or declines the prize, you move to the next backup instead of drawing again. Repeated draws make people suspect you kept going until the "right" person came up; backups avoid that.',
                },
                {
                    q: 'Where are participant names stored?',
                    a: 'The name picker, Secret Santa, wheel, team generator and short straw run entirely in your browser; names are not sent to our servers. Only if you sign in and choose to save a result is that result stored in your account, and you can delete it at any time. For YouTube giveaways, only the video link is sent to the YouTube API to fetch comments.',
                },
                {
                    q: 'Do prize draws need permission?',
                    a: 'Draws among friends, in class or in an office usually do not. Commercial prize draws that promote a product or brand may be regulated where you live. Check the local rules before running one; the organiser remains responsible for the draw.',
                },
            ],
        },
        {
            title: 'Secret Santa',
            items: [
                {
                    q: 'Can I stop certain people from drawing each other?',
                    a: 'Yes. Add "must not draw each other" rules for pairs, or put people into groups; nobody draws someone from their own group. Couples or members of the same team are typical examples. If the rules make a draw impossible, the tool tells you.',
                },
                {
                    q: 'How does everyone find out who they got?',
                    a: 'Send each person a personal link by WhatsApp, e-mail, SMS or copy and paste. Each person sees only their own match. If you are in the same room, you can reveal matches one by one on a single screen or print fold-over cards.',
                },
                {
                    q: 'Can the organiser see the matches?',
                    a: 'Personal links are not encrypted, so whoever sends them can open any link and see that match; the page says so. An organiser who is also taking part can simply send the links without opening them.',
                },
                {
                    q: 'How do gift ideas work?',
                    a: 'On the result page you can get gift ideas based on the hint and budget the organiser added. Only the hint and budget text are sent; names are not.',
                },
            ],
        },
        {
            title: 'Account and cookies',
            items: [
                {
                    q: 'Why create an account?',
                    a: 'Every tool works without an account. With one, you can save draw results to look at later and link your Plaka Avcısı scores. You can delete your account and all saved data yourself from the account page.',
                },
                {
                    q: 'Which cookies do you use?',
                    a: 'Cookies the site needs to work are always used. Statistics and advertising cookies are used only if you allow them, and you choose each separately. Change your choice at any time through "Cookie settings" at the bottom of the page.',
                },
            ],
        },
    ],
};
