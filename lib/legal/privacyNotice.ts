/**
 * Privacy notice (KVKK md. 10 aydınlatma metni), Turkish and English.
 *
 * Every claim here must match how the code actually works. Check this file
 * whenever data handling changes: storage keys, retention, third parties,
 * what is shown publicly. Turkish is the governing version; locales other than
 * `tr` see the English text with a note saying so.
 */

/** Google Analytics 4 is mentioned only when it is configured (see ConsentedGoogleAnalytics). */
const GA_ENABLED = Boolean(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID);

export type NoticeLink = { label: string; href: string };

export type NoticeSection = {
    id: string;
    title: string;
    paragraphs?: string[];
    items?: string[];
    links?: NoticeLink[];
};

export type PrivacyNotice = {
    effectiveDate: string;
    intro: string;
    /** Shown to locales that see a translation instead of the Turkish original. */
    governingNote: string;
    labels: { name: string; address: string; email: string; website: string; effective: string };
    sections: NoticeSection[];
};

const tr: PrivacyNotice = {
    effectiveDate: '16 Aralık 2026',
    intro:
        'Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu’nun (KVKK) 10. maddesi uyarınca, YulaSanta’yı kullanırken hangi kişisel verilerin, hangi amaçla ve nasıl işlendiğini açıklar.',
    governingNote: '',
    labels: { name: 'Ad / Unvan', address: 'Adres', email: 'E-posta', website: 'Web sitesi', effective: 'Yürürlük tarihi' },
    sections: [
        {
            id: 'controller',
            title: 'Veri sorumlusu',
            paragraphs: [
                'Kişisel verileriniz, aşağıda bilgileri yer alan YulaSanta işleteni tarafından veri sorumlusu sıfatıyla işlenir.',
            ],
        },
        {
            id: 'data',
            title: 'Hangi verileri işliyoruz?',
            items: [
                'Araçlara girdiğiniz isim listeleri (isim çekilişi, Secret Santa, çark, takım oluşturucu vb.) yalnızca tarayıcınızda (localStorage) tutulur ve sunucumuza gönderilmez. Tek istisna, giriş yapmışken bir sonucu kendiniz “Geçmişime kaydet” ile kaydetmenizdir (aşağıya bakın).',
                'Secret Santa kişisel bağlantıları; kişinin adını, kime hediye alacağını, organizatörün o kişi için yazdığı ipucunu ve etkinlik bilgilerini (grup adı, bütçe, tarih, not) bağlantının “#” işaretinden sonraki kısmında taşır. Tarayıcılar bu kısmı sunucumuza göndermez, bu yüzden bu bilgiler sunucumuza ve istatistik kayıtlarımıza ulaşmaz. Bağlantıyı alan veya bağlantıya erişen herkes bu bilgileri görebilir; ipucuna hassas kişisel bilgi yazmamanızı öneririz.',
                'PDF’den isim aktardığınızda dosya, isimleri çıkarmak için sunucumuzda işlenir ve saklanmaz.',
                'YouTube çekilişinde video bağlantısı sunucumuz üzerinden YouTube Data API’ye iletilir. Herkese açık yorumlar (kullanıcı adı ve yorum metni) çekiliş için işlenir, sunucumuzda saklanmaz.',
                'Hediye önerileri aracında seçtiğiniz gün, yakınlık, bütçe ve yazdığınız notlar, öneri üretmek için Google’ın Gemini yapay zeka hizmetine gönderilir. Bu bilgiler sunucumuzda saklanmaz; nota başkalarına ait kişisel bilgi yazmamanızı öneririz. Secret Santa sonucunda hediye fikri istediğinizde yalnızca organizatörün yazdığı ipucu ve bütçe metni Gemini’ye gönderilir; isimler gönderilmez.',
                'TikTok çekilişi ve TikTok eklentisi Kasım 2026’da kaldırıldı; artık TikTok yorumu toplanmaz. Daha önce eklentiyle yapılmış çekilişlerin sonucu (video bağlantısı, kazanan ve yedek kullanıcı adları) doğrulama bağlantısı çalışmaya devam etsin diye saklanır.',
                'Paylaşılabilir sonuç/kanıt bağlantıları kazanan adlarını bağlantının içinde taşır; bağlantıyı paylaştığınız herkes bu adları görebilir.',
                'Tombala oyunu yalnızca üyelere açıktır. Tek cihazda oynanan modda hiçbir veri sunucumuza gönderilmez. Online ekip modunda ekip adı, üye görünen adınız, davet kodu, oyun kartları ve çekilen sayılar diğer ekip üyelerine gösterilmek üzere veritabanımızda geçici olarak saklanır; e-posta adresiniz bu tabloda yer almaz. Ekipten ayrıldığınızda üyeliğiniz, hesabınızı sildiğinizde tüm ekip kayıtlarınız kaldırılır; kullanılmayan ekipler en fazla 24 saat sonra silinir.',
                'Plaka Avcısı’nda oyuncu kimliğiniz (misafirler için imzalı bir çerez, Google ile girişte e-posta adresinizden, e-posta ve şifreyle girişte hesap numaranızdan türetilen tek yönlü bir kimlik), verdiğiniz cevaplar, skorlarınız ve isteğe bağlı takma adınız saklanır. Liderlik tablosunda takma adınız (yoksa rastgele bir “Avcı” adı), size atanan araç simgesi ve skorunuz herkese açıktır. Google profil fotoğrafınız gösterilmez. Uygunsuz takma adlar kabul edilmez.',
                'Google ile giriş yaptığınızda adınız, e-posta adresiniz ve profil fotoğrafınız tarayıcınızdaki şifreli oturum çerezinde tutulur. Üyelerimizi yönetebilmek için, hangi yöntemle giriş yaparsanız yapın, adınız, e-posta adresiniz, giriş yönteminiz, ilk ve son giriş tarihiniz ve giriş sayınız üye listemizde saklanır; oturumunuz açıkken “son görülme” zamanı birkaç saatte bir güncellenir. Profil fotoğrafınız saklanmaz.',
                'E-posta ve şifreyle hesap oluşturduğunuzda adınız, e-posta adresiniz, şifrenizin geri çevrilemeyen özeti (scrypt; şifrenin kendisi saklanmaz), hesabın oluşturulma ve son giriş zamanı veritabanımızda saklanır. Giriş denemeleri kötüye kullanımı önlemek için IP adresine ve e-postaya göre kısa süreli olarak sayılır; bu sayaçlar kaydedilmez. E-posta adresinizi doğrulamak ve şifre sıfırlamak için size tek kullanımlık bir bağlantı göndeririz; bağlantının yalnızca özeti saklanır, doğrulama bağlantısı 24 saat, sıfırlama bağlantısı 30 dakika geçerlidir ve süresi dolan kayıtlar silinir.',
                'Giriş yaptıysanız ve bir sonucu “Geçmişime kaydet” ile kaydederseniz, o çekilişin başlığı, aracı, tarihi, katılımcı sayısı ve sonucu (kazanan ve yedek isimleri, takımlar ya da Secret Santa eşleşmeleri, ipuçları ve etkinlik bilgileri; isim çekilişi, çark, takım ve kısa çöp araçlarında katılımcı listesi; YouTube/TikTok’ta kazanan yorumları ve video bağlantısı) hesabınıza bağlı olarak veritabanımızda saklanır. Kayıt, hesabınızdan türetilen tek yönlü bir kimlikle tutulur; e-posta adresiniz bu tabloda yer almaz. Bu kayıtları yalnızca siz görürsünüz. Giriş yapmadan yaptığınız çekilişler ve kaydetmediğiniz sonuçlar sunucumuza gönderilmez. Kaydettiğiniz listelerde başka kişilerin isimleri bulunabileceğinden, yalnızca paylaşmaya yetkili olduğunuz bilgileri kaydedin.',
                'Kullanım istatistikleri için görüntülenen sayfa, kullanılan araç, katılımcı ve sonuç sayısı, tıklanan adımlar (ör. kişisel bağlantının açılıp açılamadığı), ülke, dil, cihaz ve tarayıcı türü kaydedilir. IP adresiniz ham olarak saklanmaz; girdiğiniz isimler, kazananlar ve Secret Santa eşleşmeleri bu kayıtlara dahil edilmez. İstatistik çerezlerine izin verirseniz rastgele üretilmiş kalıcı bir ziyaretçi kimliği (takma adlı bir kimlik; adınızı içermez) tutulur ve Google ile giriş yaptıysanız e-posta adresiniz bu kayıtlarla ilişkilendirilir. E-posta ve şifreyle açılan hesapların e-postası doğrulanmadığı için bu kayıtlarla ilişkilendirilmez. E-postanızla ilişkilendirilmiş kayıtlardan, sitede yaklaşık ne kadar süre geçirdiğiniz, kaç ziyaret ve çekiliş yaptığınız hesaplanır ve yalnızca site yöneticisine gösterilir.',
                'Yılbaşı Çekilişi’nde (Secret Santa) sonucu göstermeden önce isteğe bağlı kısa bir anket sorusu sorarız (sitenin görünümü ve kullanımı için neyi iyileştirebileceğimiz) ve seçiminizi kısaca açıklamanızı isteriz. Anketi atlayabilirsiniz; cevaplasanız da atlasanız da sonuç aynıdır ve çekiliş anket sorulmadan önce belirlenmiştir. Cevap verirseniz yalnızca seçtiğiniz şık, yazdığınız kısa not (en fazla 400 karakter), aracın adı ve dil saklanır; ziyaretçi kimliği, IP adresi, e-posta veya çekiliş sonucu bu kayda eklenmez. Notunuzda kendinizi veya başkalarını tanıtan bilgi yazmamanızı rica ederiz. Sayfanın altındaki “Öneri / istek gönder” formu da aynı şekilde saklanır. Ne zaman soru gösterileceğini belirlemek için tarayıcınızda bir sayaç tutulur (yulasanta_feedback_v1); bu sayaç sunucumuza gönderilmez.',
                'Destek formuyla veya e-posta ile bize ilettiğiniz talepler; adınız, e-posta adresiniz, isteğe bağlı telefon numaranız ve mesajınız.',
                'Barındırma sağlayıcımız, güvenlik ve hata ayıklama amacıyla teknik kayıtlarda IP adresi ve tarayıcı bilgisini tutar.',
            ],
        },
        {
            id: 'purposes',
            title: 'Amaçlar ve hukuki sebepler',
            items: [
                'Araçları ve oyunu sunmak, çekiliş sonuçlarını göstermek ve doğrulatmak: hizmetin sunulması için zorunlu olması (KVKK md. 5/2-c).',
                'Hesap oluşturmak ve giriş yapmanızı sağlamak: sizinle kurulan üyelik ilişkisinin ifası için zorunlu olması (md. 5/2-c).',
                'Üye listesini tutmak (giriş tarihleri ve sayısı): üyelik ilişkisinin yönetilmesi ve kötüye kullanımın önlenmesi için meşru menfaatimiz (md. 5/2-f). Sitede geçirilen sürenin tahmini yalnızca çerezlere verdiğiniz açık rızaya bağlı kayıtlardan yapılır (md. 5/1).',
                'Üyelere özel Tombala oyununu ve online ekipleri sunmak: hizmetin sunulması için zorunlu olması (KVKK md. 5/2-c).',
                'Destek taleplerinizi yanıtlamak: talebinizle bağlantılı hizmetin sunulması için zorunlu olması (md. 5/2-c).',
                'Kaydettiğiniz çekilişleri saklamak ve size göstermek: sizin talebinizle sunulan üyelik hizmetinin ifası için zorunlu olması (md. 5/2-c).',
                'Herkese açık sosyal medya yorumlarını çekiliş için işlemek: ilgili kişi tarafından alenileştirilmiş olması (md. 5/2-d).',
                'Güvenlik, kötüye kullanımın önlenmesi, hız sınırlama ve anonim kullanım istatistikleri: meşru menfaatimiz (md. 5/2-f).',
                'İsteğe bağlı geri bildirim cevaplarını ve önerileri değerlendirip hizmeti geliştirmek: meşru menfaatimiz (md. 5/2-f).',
                'Kalıcı ziyaretçi kimliği ve reklam çerezleri: açık rızanız (md. 5/1). İstatistik ve reklam için ayrı ayrı rıza verebilir, rızanızı sayfanın altındaki “Çerez ayarları” bağlantısından istediğiniz zaman geri alabilirsiniz. Seçiminiz 12 ay sonra yeniden sorulur.',
            ],
        },
        {
            id: 'cookies',
            title: 'Çerezler ve tarayıcı depolama',
            items: [
                'Zorunlu: dil tercihi çerezi (NEXT_LOCALE, 1 yıl), tema tercihi, çerez tercihiniz (yulasanta_cookie_consent_v3, 12 ay), oturum çerezi (Google veya e-posta ile giriş), Plaka Avcısı oyuncu çerezi (plaka_player, 1 yıl) ile tarayıcıda tutulan takma adınız ve yarım kalan oyununuzun kimliği; araçlara girdiğiniz listeler ve sonuçlar (ör. çark için yulasanta_wheel_v1, Secret Santa çekilişi) giriş yapmadan kaydetmek istediğiniz sonuç (yulasanta_pending_draw_v1, 2 saat), aktif Tombala ekip kodu (yulasanta_tombala_room_v1) ve geri bildirim sorusunun ne zaman gösterileceğini belirleyen sayaç (yulasanta_feedback_v1). Bunlar onay olmadan da kullanılır, çünkü site ve istediğiniz özellik bunlar olmadan çalışmaz; tarayıcınızda kalır ve listeler sunucumuza gönderilmez.',
                'İstatistik (izne bağlı): kalıcı ziyaretçi kimliği (yulasanta_vid). Yalnızca istatistik çerezlerine izin verirseniz oluşturulur; izni geri alırsanız silinir. İzin yokken kullanım istatistikleri her gün değişen ve sizi günler arasında izlemeye yaramayan bir anahtarla tutulur.',
                'Reklam (izne bağlı): Google AdSense betiği her sayfada yüklenir; bu sırada tarayıcınız Google sunucularına bağlanır ve IP adresiniz Google’a iletilir. Reklam çerezlerine izin vermediğiniz sürece betik duraklatılmış kalır: reklam istemez ve reklam çerezi bırakmaz. İzin verirseniz Google ve reklam ortakları ilgi alanlarınıza göre reklam göstermek için çerez kullanabilir. İzni geri aldığınızda Google’ın sitemizin alan adında bıraktığı çerezler silinir ve sayfa yenilenir; Google’ın kendi alan adlarındaki çerezleri tarayıcı ayarlarınızdan veya Google reklam ayarlarından silebilirsiniz.',
                'Vercel Web Analytics çerez kullanmaz; yalnızca toplu sayfa görüntüleme sayıları üretir. Ona yalnızca sayfa yolu gönderilir; adresteki sorgu ve # kısmı (ör. sonuç doğrulama bağlantılarındaki kazanan isimleri) gönderilmez.',
                ...(GA_ENABLED
                    ? ['Google Analytics 4 yalnızca istatistik çerezlerine izin verirseniz yüklenir; reklam amaçlı kullanılmaz; ziyaret istatistikleri için çerez kullanır ve IP adresi kısaltılarak işlenir. Katılımcı isimleri veya eşleşmeler Google Analytics\'e gönderilmez.']
                    : []),
            ],
        },
        {
            id: 'transfers',
            title: 'Verilerin aktarıldığı taraflar',
            paragraphs: [
                'Verileriniz satılmaz ve reklam amacıyla paylaşılmaz. Hizmeti sunabilmek için aşağıdaki sağlayıcılarla, yalnızca gerekli olduğu ölçüde paylaşılır. Bu sağlayıcıların sunucuları Türkiye dışındadır; bu nedenle aktarım yurt dışına aktarım niteliğindedir.',
            ],
            items: [
                'Vercel Inc. (ABD): sitenin barındırılması ve teknik kayıtlar.',
                'Neon (ABD, AWS us-east-1): kullanıcı hesapları, kaydedilen çekilişler, Tombala ekip odaları, Plaka Avcısı, eski TikTok eklentisi çekilişlerinin sonuçları, kullanım istatistikleri ve geri bildirim cevapları veritabanı.',
                `Google LLC (ABD): Google ile giriş, YouTube Data API, hediye önerileri için Gemini API ve Google AdSense (betik her sayfada yüklenir; reklamlar ve reklam çerezleri yalnızca onay verirseniz)${GA_ENABLED ? ' ile Google Analytics' : ''}.`,
                'Resend (ABD; e-postalar Japonya bölgesinden gönderilir): e-posta doğrulama ve şifre sıfırlama e-postalarının gönderimi; bu e-postalarda yalnızca e-posta adresiniz ve bağlantıyı içeren e-posta iletilir. Geri bildirim formuna yazdığınız not da site yöneticisine e-postayla iletilir; bu e-postada notunuz, seçtiğiniz şık, aracın adı ve dil bulunur. Destek formunu gönderdiğinizde adınız, e-posta adresiniz, isteğe bağlı telefon numaranız ve mesajınız site yöneticisine e-postayla iletilir; yanıt verebilmek için e-posta adresiniz yanıt adresi olarak kullanılır.',
            ],
        },
        {
            id: 'retention',
            title: 'Saklama süreleri',
            items: [
                'Tarayıcınızdaki listeler ve tercihler: siz silene kadar.',
                'Eski TikTok eklentisi çekilişlerinin sonucu: doğrulama bağlantısı için, silinmesini isteyene kadar.',
                'Kullanım istatistikleri: en fazla 90 gün.',
                'Geri bildirim cevapları ve öneriler: en fazla 12 ay. Kimseyle ilişkilendirilmedikleri için tek bir cevabı sonradan bulup silemeyiz.',
                'Araç başına günlük toplam çekiliş sayıları (ana sayfadaki istatistik): süresiz. Bu sayılar kişi, cihaz veya isim bilgisi içermez.',
                'Plaka Avcısı skorları ve takma adlar: siz oynadıkça; giriş yaptıysanız Hesabım sayfasından kendiniz silebilir, misafirseniz bize yazarak sildirebilirsiniz. Yarım bırakılan oyunlar 1 gün sonra silinir.',
                'Üye listesindeki kaydınız: hesabınızı silene kadar. Google hesapları da Hesabım sayfasından silinebilir.',
                'E-posta ve şifreyle açılan hesaplar: hesabınızı silene kadar. Hesabım sayfasından kendiniz silebilir ya da iletişim adresimize yazabilirsiniz. Silme; hesabı, üye listesindeki kaydınızı, kaydettiğiniz çekilişleri, Tombala ekip üyeliklerinizi, Plaka Avcısı oyunlarınızı, skorlarınızı ve rozetlerinizi kaldırır ve kullanım kayıtlarındaki e-posta bağlantınızı siler.',
                'Kaydedilen çekilişler: siz silene ya da hesabınızı silene kadar; hesap başına en yeni 200 çekiliş tutulur, daha eskileri otomatik silinir. Çekiliş geçmişi sayfasından tek tek ya da tamamını silebilirsiniz.',
                'Tombala ekipleri: siz ayrılana ya da ekip en fazla 24 saat hareketsiz kalana kadar; hesabınızı silmeniz tüm ekip üyeliklerinizi kaldırır.',
                'E-postalar: talebiniz sonuçlanana ve yasal yükümlülükler sona erene kadar.',
            ],
        },
        {
            id: 'rights',
            title: 'Haklarınız',
            paragraphs: ['KVKK’nın 11. maddesi uyarınca veri sorumlusuna başvurarak:'],
            items: [
                'kişisel verilerinizin işlenip işlenmediğini öğrenme ve işlenmişse buna ilişkin bilgi talep etme,',
                'işlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme,',
                'yurt içinde veya yurt dışında aktarıldığı üçüncü kişileri bilme,',
                'eksik veya yanlış işlenmişse düzeltilmesini isteme,',
                'KVKK md. 7 çerçevesinde silinmesini veya yok edilmesini isteme,',
                'düzeltme ve silme işlemlerinin aktarıldığı üçüncü kişilere bildirilmesini isteme,',
                'münhasıran otomatik sistemlerle analiz edilmesi sonucu aleyhinize bir sonuç çıkmasına itiraz etme,',
                'kanuna aykırı işleme sebebiyle zarara uğramanız hâlinde zararın giderilmesini talep etme haklarına sahipsiniz.',
            ],
        },
        {
            id: 'apply',
            title: 'Başvuru',
            paragraphs: [
                'Taleplerinizi aşağıdaki e-posta adresine iletebilirsiniz. Başvurunuz en geç 30 gün içinde ücretsiz olarak sonuçlandırılır (KVKK md. 13). Plaka Avcısı verilerinizin silinmesini isterseniz takma adınızı ve oyun oynadığınız tarihi belirtmeniz yeterlidir.',
            ],
        },
        {
            id: 'third-party',
            title: 'Üçüncü taraf hizmetlerin koşulları',
            paragraphs: [
                'YouTube çekilişi YouTube API Hizmetleri’ni kullanır; bu özelliği kullanarak YouTube Hizmet Şartları’nı kabul etmiş olursunuz. Google’ın verileri nasıl işlediği Google Gizlilik Politikası’nda açıklanır. YulaSanta, YouTube veya Google ile bağlantılı değildir ve bu şirketler tarafından desteklenmez.',
            ],
            links: [
                { label: 'YouTube Hizmet Şartları', href: 'https://www.youtube.com/t/terms' },
                { label: 'Google Gizlilik Politikası', href: 'https://policies.google.com/privacy' },
                { label: 'Google hesap erişim izinleri', href: 'https://myaccount.google.com/permissions' },
            ],
        },
    ],
};

const en: PrivacyNotice = {
    effectiveDate: '16 December 2026',
    intro:
        'This notice explains which personal data is processed when you use YulaSanta, why, and how, as required by Article 10 of the Turkish Personal Data Protection Law No. 6698 (KVKK).',
    governingNote:
        'This is an English translation. The Turkish version of this notice is the governing version.',
    labels: { name: 'Name', address: 'Address', email: 'Email', website: 'Website', effective: 'Effective date' },
    sections: [
        {
            id: 'controller',
            title: 'Data controller',
            paragraphs: ['Your personal data is processed by the operator of YulaSanta, listed below, as the data controller.'],
        },
        {
            id: 'data',
            title: 'What we process',
            items: [
                'Name lists you enter in the tools (name draw, Secret Santa, wheel, team generator and so on) stay in your browser (localStorage) and are never sent to our server. The only exception is when you are signed in and save a result yourself with “Save to my history” (see below).',
                'Personal Secret Santa links carry the person’s name, who they buy for, the organizer’s hint about that person and the event details (group name, budget, date, note) in the part of the link after “#”. Browsers never send that part to our server, so this information does not reach our server or our usage statistics. Anyone who receives or can open the link can see it; please keep sensitive personal details out of hints.',
                'When you import names from a PDF, the file is processed on our server to extract the names and is not stored.',
                'For a YouTube giveaway, the video link is passed through our server to the YouTube Data API. Public comments (username and comment text) are processed for the draw and are not stored on our server.',
                'In the gift suggestions tool, the occasion, relationship, budget and any notes you write are sent to Google’s Gemini AI service to generate ideas. We do not store them; please don’t put other people’s personal details in the notes. When you ask for gift ideas on a Secret Santa result, only the organizer’s hint and the budget text are sent to Gemini, never names.',
                'The TikTok giveaway and the TikTok extension were retired in November 2026, and no TikTok comments are collected any more. The results of draws made earlier with the extension (video link, winner and backup usernames) are kept so their verification links keep working.',
                'Shareable result and proof links carry the winners’ names inside the link, so anyone you share it with can see them.',
                'Tombala is open to members only. The single-device mode sends nothing to our server. In the online team mode the team name, your display name, the invite code, game cards and called numbers are stored temporarily in our database so your teammates can see them; your email address is not in these tables. Leaving a team removes your membership, deleting your account removes all your team records, and inactive teams are deleted after at most 24 hours.',
                'In Plaka Avcısı we store your player ID (a signed cookie for guests, or a one-way ID derived from your email if you sign in with Google, or from your account number if you use email and password), your answers, scores and optional nickname. The leaderboard publicly shows your nickname (or a random “Avcı” name), the vehicle icon assigned to you and your score. Your Google profile picture is never shown. Offensive nicknames are rejected.',
                'When you sign in with Google, your name, email address and profile picture are kept in an encrypted session cookie in your browser. To manage our members, whichever way you sign in, we keep your name, email address, sign-in method, first and last sign-in dates and number of sign-ins in our member list; while your session is open, “last seen” is refreshed every few hours. Your profile picture is not stored.',
                'When you create an account with email and password, we store your name, email address, a one-way hash of your password (scrypt; the password itself is never stored), and when the account was created and last used. Sign-in attempts are counted briefly per IP address and email to stop abuse; these counters are not saved. To confirm your email address or reset your password we email you a one-time link; we keep only a hash of it, confirmation links work for 24 hours and reset links for 30 minutes, and expired entries are deleted.',
                'If you are signed in and save a result with “Save to my history”, we store that draw’s title, tool, date, participant count and result (winner and backup names, teams or Secret Santa matches, hints and event details; the participant list for the name draw, wheel, team and short-straw tools; winning comments and the video link for YouTube/TikTok) in our database, linked to your account. It is keyed by a one-way ID derived from your account; your email address is not in that table. Only you can see these records. Draws made without signing in, and results you do not save, are never sent to our server. Saved lists may contain other people’s names, so only save information you are entitled to share.',
                'In the New Year draw (Secret Santa) we ask one optional short survey question before showing the result (what we can improve about the site’s look and usability) and ask you to explain your choice briefly. You can skip the survey; the result is the same whether you answer or not, and the draw is decided before the survey appears. If you answer, we store only the option you chose, the short note you write (up to 400 characters), the tool and the language; no visitor ID, IP address, email or draw result is added. Please do not write anything in the note that identifies you or others. The “Send a suggestion” form at the bottom of every page is stored the same way. A counter in your browser (yulasanta_feedback_v1) decides when the question is shown; it is never sent to our server.',
                'For usage statistics we record the page viewed, the tool used, participant and result counts, steps taken (such as whether a personal link opened), country, language, device and browser type. Your IP address is not stored in raw form, and names, winners and Secret Santa matches are never included. If you allow statistics cookies, a randomly generated persistent visitor ID is kept (a pseudonymous ID that does not contain your name), and if you are signed in with Google your email address is linked to these records. Email addresses of email-and-password accounts are not verified, so they are never linked. From the records linked to your email we estimate how long you spent on the site and how many visits and draws you made; this is shown only to the site administrator.',
                'Support requests you send us through the form or by email; your name, email address, optional phone number and message.',
                'Our hosting provider keeps your IP address and browser details in technical logs for security and debugging.',
            ],
        },
        {
            id: 'purposes',
            title: 'Purposes and legal grounds',
            items: [
                'Providing the tools and the game, and showing and verifying draw results: necessary to provide the service (KVKK Art. 5/2-c).',
                'Creating your account and letting you sign in: necessary to perform the membership you signed up for (Art. 5/2-c).',
                'Keeping the member list (sign-in dates and count): our legitimate interest in managing memberships and preventing abuse (Art. 5/2-f). Time on site is estimated only from records that depend on your cookie consent (Art. 5/1).',
                'Providing the members-only Tombala game and online teams: necessary to provide the service (KVKK Art. 5/2-c).',
                'Answering your support requests: necessary to provide the service in connection with your request (Art. 5/2-c).',
                'Keeping and showing the draws you save: necessary to provide the membership service you asked for (Art. 5/2-c).',
                'Processing public social media comments for a draw: data made public by the person concerned (Art. 5/2-d).',
                'Reviewing optional feedback answers and suggestions to improve the service: our legitimate interest (Art. 5/2-f).',
                'Security, abuse prevention, rate limiting and anonymous usage statistics: our legitimate interest (Art. 5/2-f).',
                'Persistent visitor ID and advertising cookies: your explicit consent (Art. 5/1). You can consent to statistics and advertising separately and withdraw at any time from the “Cookie settings” link at the bottom of every page. We ask again after 12 months.',
            ],
        },
        {
            id: 'cookies',
            title: 'Cookies and browser storage',
            items: [
                'Essential: the language preference cookie (NEXT_LOCALE, 1 year), theme preference, your cookie choice (yulasanta_cookie_consent_v3, 12 months), the session cookie (Google or email sign-in), the Plaka Avcısı player cookie (plaka_player, 1 year), and your nickname and unfinished game ID kept in the browser; the lists and results you enter in the tools (such as yulasanta_wheel_v1 for the wheel, and your Secret Santa draw) a result you chose to save before signing in (yulasanta_pending_draw_v1, 2 hours), the active Tombala team code (yulasanta_tombala_room_v1) and the counter that decides when the feedback question is shown (yulasanta_feedback_v1). These are used without consent because the site and the feature you asked for cannot work without them; they stay in your browser and the lists are never sent to our server.',
                'Statistics (with consent): a persistent visitor ID (yulasanta_vid), created only if you allow statistics cookies and deleted if you withdraw. Without consent, usage statistics use a key that changes every day and cannot follow you across days.',
                'Advertising (with consent): the Google AdSense script loads on every page, so your browser connects to Google’s servers and Google receives your IP address. Until you allow advertising cookies the script stays paused: it requests no ads and sets no advertising cookies. If you allow them, Google and its partners may then use cookies to show ads based on your interests. When you withdraw, the cookies Google left on our domain are deleted and the page reloads; cookies on Google’s own domains can be removed in your browser settings or Google’s ad settings.',
                'Vercel Web Analytics uses no cookies and only produces aggregate page view counts. Only the page path is sent to it, never the query or # part of the address (which can hold winner names in proof links).',
                ...(GA_ENABLED
                    ? ['Google Analytics 4 loads only if you allow statistics cookies; it is not used for advertising; it uses cookies for visit statistics and processes IP addresses in shortened form. Participant names and matches are never sent to Google Analytics.']
                    : []),
            ],
        },
        {
            id: 'transfers',
            title: 'Who receives your data',
            paragraphs: [
                'Your data is not sold or shared for advertising. It is shared with the providers below only as far as needed to run the service. Their servers are outside Turkey, so this counts as a transfer abroad.',
            ],
            items: [
                'Vercel Inc. (USA): hosting and technical logs.',
                'Neon (USA, AWS us-east-1): the database for user accounts, saved draws, Tombala team rooms, Plaka Avcısı, results of past TikTok extension draws, usage statistics and feedback answers.',
                `Google LLC (USA): Google sign-in, the YouTube Data API, the Gemini API for gift suggestions and Google AdSense (the script loads on every page; ads and advertising cookies only with your consent)${GA_ENABLED ? ' and Google Analytics' : ''}.`,
                'Resend (USA; emails are sent from its Japan region): sending email confirmation and password reset emails, for which only your email address and the email with the link are passed on. A note you write in the feedback form is also emailed to the site administrator, together with the option you chose, the tool and the language. When you submit the support form, your name, email address, optional phone number and message are emailed to the site administrator; your email address is used as the Reply-To address so the owner can answer you.',
            ],
        },
        {
            id: 'retention',
            title: 'How long we keep data',
            items: [
                'Lists and preferences in your browser: until you delete them.',
                'Results of past TikTok extension draws: kept for the verification link until you ask us to delete them.',
                'Usage statistics: at most 90 days.',
                'Feedback answers and suggestions: at most 12 months. They are not linked to anyone, so we cannot find and delete a single answer later.',
                'Daily draw totals per tool (the homepage statistics): kept indefinitely. These numbers contain no person, device or name data.',
                'Plaka Avcısı scores and nicknames: while you play. Signed-in players can delete them on My account; guests can ask us to delete them. Unfinished games are deleted after 1 day.',
                'Your member-list entry: until you delete your account. Google accounts can also be deleted on My account.',
                'Email-and-password accounts: until you delete the account. You can delete it yourself on My account or write to our contact address. Deleting removes the account, your member-list entry, your saved draws, your Tombala team memberships, your Plaka Avcısı games, scores and badges, and the link between your email and usage records.',
                'Saved draws: until you delete them or your account; the newest 200 draws per account are kept and older ones are deleted automatically. You can delete them one by one or all at once on the draw history page.',
                'Tombala teams: until you leave or a team is inactive for at most 24 hours; deleting your account removes all your team memberships.',
                'Emails: until your request is resolved and legal obligations end.',
            ],
        },
        {
            id: 'rights',
            title: 'Your rights',
            paragraphs: ['Under Article 11 of the KVKK you can ask the data controller to:'],
            items: [
                'tell you whether your personal data is processed and, if so, give you information about it,',
                'tell you the purpose of processing and whether it is used for that purpose,',
                'tell you the third parties it is transferred to in Turkey or abroad,',
                'correct it if it is incomplete or inaccurate,',
                'delete or destroy it under Article 7 of the KVKK,',
                'notify third parties it was transferred to about a correction or deletion,',
                'object to a result against you that comes solely from automated analysis,',
                'compensate you if you suffer damage from unlawful processing.',
            ],
        },
        {
            id: 'apply',
            title: 'How to apply',
            paragraphs: [
                'Send your request to the email address below. We answer free of charge within 30 days at most (KVKK Art. 13). To delete your Plaka Avcısı data, tell us your nickname and roughly when you played.',
            ],
        },
        {
            id: 'third-party',
            title: 'Third-party terms',
            paragraphs: [
                'The YouTube giveaway uses the YouTube API Services; by using it you agree to the YouTube Terms of Service. How Google handles data is described in the Google Privacy Policy. YulaSanta is not affiliated with or endorsed by YouTube or Google.',
            ],
            links: [
                { label: 'YouTube Terms of Service', href: 'https://www.youtube.com/t/terms' },
                { label: 'Google Privacy Policy', href: 'https://policies.google.com/privacy' },
                { label: 'Google account permissions', href: 'https://myaccount.google.com/permissions' },
            ],
        },
    ],
};

export function getPrivacyNotice(locale: string): PrivacyNotice {
    return locale === 'tr' ? tr : en;
}
