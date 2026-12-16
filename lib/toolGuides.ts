/**
 * Long-form guides shown under the tool pages (Turkish and English only).
 *
 * The tools themselves are mostly buttons, so these guides give each page
 * readable, useful text: when to use the tool, how to run a fair draw, and
 * what happens to the data. Every claim must match how the tool works; update
 * the guide when the tool changes.
 */

export type GuideSection = {
    heading: string;
    paragraphs: string[];
    bullets?: string[];
};

export type ToolGuide = {
    title: string;
    intro: string;
    sections: GuideSection[];
};

export type GuideKey =
    | 'raffle'
    | 'youtube'
    | 'wheel'
    | 'teamGenerator'
    | 'dice'
    | 'coinFlip'
    | 'shortStraw'
    | 'randomNumber'
    | 'tombala';

export const GUIDE_LOCALES = ['tr', 'en'] as const;

export const TOOL_GUIDES: Record<GuideKey, Record<(typeof GUIDE_LOCALES)[number], ToolGuide>> = {
    raffle: {
        tr: {
            title: 'Adil bir isim çekilişi için rehber',
            intro:
                'İsim çekilişi; sınıfta söz sırası belirlemekten bir yayının hediyesini dağıtmaya kadar pek çok yerde kullanılır. Sonucun herkes tarafından kabul görmesi için çekilişin hem gerçekten rastgele hem de şeffaf olması gerekir. Aşağıda YulaSanta ile kura çekerken işinize yarayacak adımları ve ipuçlarını bulabilirsiniz.',
            sections: [
                {
                    heading: 'Katılımcı listesini hazırlamak',
                    paragraphs: [
                        'Çekilişin adaleti listeyle başlar. İsimleri tek tek yazabilir ya da "Toplu Ekle" ile bir tablodan veya mesajdan kopyalayıp alt alta yapıştırabilirsiniz. Başlamadan önce listeyi bir kez gözden geçirin: aynı kişinin iki kez yazılması, o kişinin şansını iki katına çıkarır.',
                    ],
                    bullets: [
                        'Her satıra yalnızca bir kişi yazın.',
                        'Takma ad yerine katılımcıların tanıyacağı isimleri kullanın.',
                        'Katılım koşulu varsa (ör. son tarihe kadar başvuru) listeyi buna göre süzün.',
                    ],
                },
                {
                    heading: 'Kazanan ve yedek sayısını belirlemek',
                    paragraphs: [
                        'Kaç kazanan seçeceğinizi çekilişten önce duyurun. Yedek kazanan seçmek iyi bir alışkanlıktır: kazanan ulaşılamazsa, koşulları sağlamıyorsa ya da ödülü reddederse sıradaki yedeğe geçebilir, çekilişi tekrarlamak zorunda kalmazsınız. Tekrarlanan çekilişler katılımcılarda "istenen kişi çıkana kadar çekildi" şüphesi uyandırır.',
                    ],
                },
                {
                    heading: 'Seçim nasıl yapılıyor?',
                    paragraphs: [
                        'YulaSanta kazananları tarayıcınızın kriptografik rastgele sayı üreteciyle ve Fisher–Yates karıştırmasıyla seçer. Bu yöntemde listedeki her ismin seçilme olasılığı eşittir; listenin sırası, ismin uzunluğu ya da eklenme zamanı sonucu etkilemez. Ekranda gördüğünüz animasyon yalnızca önceden belirlenmiş sonucu gösterir.',
                        'Çekiliş tamamen cihazınızda çalışır. Katılımcı isimleri sunucularımıza gönderilmez; sayfayı kapattığınızda liste yalnızca tarayıcınızda kalır. Hesabınıza giriş yapıp sonucu kaydetmeyi seçerseniz, yalnızca o sonuç hesabınızda saklanır.',
                    ],
                },
                {
                    heading: 'Sonucu şeffaf biçimde paylaşmak',
                    paragraphs: [
                        'Çekilişi canlı yayında ya da ekran kaydı alarak yapmak, katılımcıların güvenini artırmanın en kolay yoludur. Sonuç ekranındaki "Sonuçları kopyala" düğmesiyle kazanan ve yedek listesini mesaj ya da gönderi olarak paylaşabilirsiniz.',
                    ],
                    bullets: [
                        'Kuralları ve kazanan sayısını çekilişten önce yazılı olarak duyurun.',
                        'Katılımcı sayısını sonuçla birlikte paylaşın.',
                        'Kazananla belirlediğiniz süre içinde iletişime geçin, ulaşamazsanız yedeğe geçin.',
                    ],
                },
                {
                    heading: 'Ödüllü çekilişlerde dikkat edilmesi gerekenler',
                    paragraphs: [
                        'Arkadaş grubu, sınıf veya ofis içi çekilişler genellikle herhangi bir izin gerektirmez. Ancak bir ürünün ya da markanın tanıtımı için ödül dağıtılan ticari çekilişler, Türkiye\'de Milli Piyango İdaresi\'nin iznine tabi olabilir. Böyle bir çekiliş düzenliyorsanız yürürlükteki kuralları önceden kontrol etmenizi öneririz. YulaSanta seçimi adil biçimde yapar; çekilişin hukuki sorumluluğu düzenleyene aittir.',
                    ],
                },
            ],
        },
        en: {
            title: 'A guide to running a fair name draw',
            intro:
                'A name draw is used everywhere, from picking who speaks first in class to giving away a prize on a stream. For people to accept the result, the draw has to be both truly random and transparent. Here is how to run one well with YulaSanta.',
            sections: [
                {
                    heading: 'Preparing the list',
                    paragraphs: [
                        'Fairness starts with the list. Type names one by one, or use "Bulk add" to paste a column from a spreadsheet or a message, one name per line. Check the list once before you start: a name entered twice has twice the chance of winning.',
                    ],
                    bullets: [
                        'Put one person on each line.',
                        'Use names participants will recognise rather than nicknames.',
                        'If there are entry conditions, such as a deadline, filter the list first.',
                    ],
                },
                {
                    heading: 'Choosing winners and backups',
                    paragraphs: [
                        'Announce how many winners you will pick before the draw. Picking backups is a good habit: if a winner cannot be reached, does not meet the rules or declines the prize, you move to the next backup instead of drawing again. Repeated draws make people suspect you kept drawing until the "right" person came up.',
                    ],
                },
                {
                    heading: 'How the winners are picked',
                    paragraphs: [
                        'YulaSanta picks winners with your browser\'s cryptographic random number generator and a Fisher–Yates shuffle. Every name has the same chance; the order of the list, the length of a name or when it was added makes no difference. The animation only shows a result that has already been decided.',
                        'The draw runs entirely on your device. Names are not sent to our servers. If you sign in and choose to save the result, only that result is stored in your account.',
                    ],
                },
                {
                    heading: 'Sharing the result openly',
                    paragraphs: [
                        'Running the draw live or recording your screen is the easiest way to earn trust. Use "Copy results" on the result screen to paste the winners and backups into a message or post.',
                    ],
                    bullets: [
                        'Publish the rules and the number of winners in writing beforehand.',
                        'Share the number of participants together with the result.',
                        'Contact the winner within the time you set, and move to a backup if you cannot reach them.',
                    ],
                },
                {
                    heading: 'Prize draws and the law',
                    paragraphs: [
                        'Draws among friends, in a classroom or in an office usually need no permission. Commercial prize draws that promote a product or brand may be regulated where you live. If you are running one, check the local rules first. YulaSanta makes a fair pick; the organiser remains responsible for the draw itself.',
                    ],
                },
            ],
        },
    },

    youtube: {
        tr: {
            title: 'YouTube yorum çekilişi rehberi',
            intro:
                'YouTube\'da hediye dağıtmak izleyicilerle bağ kurmanın en sevilen yollarından biri. Çekilişin sorunsuz geçmesi için yorumların eksiksiz toplanması, kuralların net olması ve sonucun doğrulanabilir olması gerekir. Bu rehber bu üç noktayı adım adım anlatıyor.',
            sections: [
                {
                    heading: 'Yorumlar nasıl toplanıyor?',
                    paragraphs: [
                        'Herkese açık bir video linkini yapıştırdığınızda yorumlar YouTube\'un resmi Data API\'si üzerinden alınır; yanıt olarak yazılan yorumlar da listeye eklenir. YouTube şifrenizi ya da kanal erişiminizi istemeyiz. Otomatik çekmenin bir üst sınırı vardır; çok fazla yorum alan videolarda kalan yorumları elle ekleyebilirsiniz.',
                    ],
                },
                {
                    heading: 'Filtrelerle kuralları uygulamak',
                    paragraphs: [
                        'Çekiliş kurallarınızı duyurduktan sonra filtrelerle uygulayabilirsiniz. Böylece kuralları sağlamayan yorumları elle ayıklamanız gerekmez.',
                    ],
                    bullets: [
                        'Anahtar kelime: yalnızca belirli bir kelimeyi içeren yorumlar katılır (ör. "#katılıyorum").',
                        'Her kullanıcıyı bir kez say: aynı hesabın birden çok yorumu tek katılım sayılır, çok yorum yazan kişi avantaj kazanmaz.',
                        'Video sahibini hariç tut: kanalın kendi yorumları çekilişe girmez.',
                    ],
                },
                {
                    heading: 'Kazanan ve yedek seçimi',
                    paragraphs: [
                        'Kazananlar, filtrelerden geçen katılımcılar arasından kriptografik rastgelelikle seçilir; her uygun katılımcının şansı eşittir. Yedek kazanan seçmenizi öneririz: kazanan belirttiğiniz sürede dönüş yapmazsa çekilişi tekrarlamadan sıradaki yedeğe geçebilirsiniz.',
                        'Çekilişten sonra kazananın kanalınıza abone olup olmadığı kontrol edilir. Kullanıcı abonelik listesini gizli tuttuysa sonuç "gizli" olarak görünür; bu durumda kişiden ekran görüntüsü istemek iyi bir yöntemdir.',
                    ],
                },
                {
                    heading: 'Sonucu doğrulanabilir yapmak',
                    paragraphs: [
                        'Sonuç ekranı, çekilişin özetini içeren bir doğrulama linki oluşturur. Bu linki video açıklamasına ya da sabitlenmiş yoruma eklediğinizde izleyiciler kazananı, yedekleri ve katılımcı sayısını kendileri görebilir. Kazanan kartını görsel olarak indirip topluluk gönderisinde de paylaşabilirsiniz.',
                    ],
                },
                {
                    heading: 'İyi bir çekiliş duyurusu',
                    paragraphs: [
                        'Anlaşmazlıkların çoğu belirsiz kurallardan çıkar. Duyurunuzda şunlar mutlaka yer alsın:',
                    ],
                    bullets: [
                        'Son katılım tarihi ve saati.',
                        'Katılım koşulu (yorum, anahtar kelime, abonelik).',
                        'Kazanan ve yedek sayısı, ödülün ne olduğu.',
                        'Kazananın kaç gün içinde dönüş yapması gerektiği.',
                        'Ödülün gönderilebileceği ülke veya şehirler.',
                    ],
                },
            ],
        },
        en: {
            title: 'A guide to YouTube comment giveaways',
            intro:
                'Giveaways are one of the best ways to thank your YouTube audience. For one to go smoothly, every comment has to be collected, the rules have to be clear and the result has to be verifiable. This guide covers all three.',
            sections: [
                {
                    heading: 'How comments are collected',
                    paragraphs: [
                        'When you paste a public video link, comments are fetched through YouTube\'s official Data API, replies included. We never ask for your YouTube password or channel access. Automatic fetching has an upper limit; for videos with very many comments you can add the rest by hand.',
                    ],
                },
                {
                    heading: 'Applying your rules with filters',
                    paragraphs: ['Once you have announced the rules, filters apply them for you, so you do not have to sort comments by hand.'],
                    bullets: [
                        'Keyword: only comments containing a word you choose take part (for example "#giveaway").',
                        'Count each user once: several comments from one account count as one entry, so commenting more gives no advantage.',
                        'Exclude the video owner: the channel\'s own comments are left out.',
                    ],
                },
                {
                    heading: 'Picking winners and backups',
                    paragraphs: [
                        'Winners are picked with cryptographic randomness from everyone who passes the filters, and every eligible entry has the same chance. Pick backups too: if a winner does not reply in time, move to the next backup instead of drawing again.',
                        'After the draw the winner\'s subscription to your channel is checked. If their subscriptions are private, the result shows as "private"; asking for a screenshot is a good way to settle it.',
                    ],
                },
                {
                    heading: 'Making the result verifiable',
                    paragraphs: [
                        'The result screen creates a proof link that summarises the draw. Put it in the video description or a pinned comment so viewers can see the winners, backups and number of entries for themselves. You can also download a winner card image for a community post.',
                    ],
                },
                {
                    heading: 'Writing a good giveaway announcement',
                    paragraphs: ['Most disputes come from vague rules. Make sure your announcement includes:'],
                    bullets: [
                        'The closing date and time.',
                        'How to enter (comment, keyword, subscription).',
                        'The number of winners and backups, and the prize.',
                        'How many days the winner has to reply.',
                        'Where the prize can be shipped.',
                    ],
                },
            ],
        },
    },

    wheel: {
        tr: {
            title: 'Çarkıfelek ile karar vermek ve çekiliş yapmak',
            intro:
                'Çarkıfelek, seçimi herkesin gözü önünde yapmanın eğlenceli bir yoludur. Sınıfta söz sırası, akşam yemeği seçimi, ödül dağıtımı ya da oyunlarda görev belirlemek için kullanılabilir. Çark dönerken herkes sonucu birlikte izlediği için seçim daha kolay kabul görür.',
            sections: [
                {
                    heading: 'Seçenekleri eklemek',
                    paragraphs: [
                        'İsimleri ya da seçenekleri tek tek ekleyebilir, virgülle ayırarak veya alt alta yapıştırarak toplu girebilirsiniz. Listeniz ve geçmiş çevirmeleriniz bu tarayıcıda saklanır; sayfaya geri döndüğünüzde kaldığınız yerden devam edersiniz. Bu veriler sunucumuza gönderilmez.',
                    ],
                },
                {
                    heading: 'Çark gerçekten adil mi?',
                    paragraphs: [
                        'Evet. Kazanan, çark dönmeye başlamadan önce kriptografik olarak güvenli bir rastgele sayı üreteciyle belirlenir ve her dilimin şansı eşittir. Çarkı ne kadar güçlü çevirdiğiniz ya da nerede durduğuna dair küçük farklar yalnızca animasyonu değiştirir; kimin kazanacağını değiştirmez. Bu sayede "çarkı yavaş çevirirsem şu çıkar" gibi bir taktik işe yaramaz.',
                    ],
                },
                {
                    heading: 'Çarkıfeleği kullanmak için fikirler',
                    paragraphs: ['Çarkın en çok kullanıldığı durumlardan bazıları:'],
                    bullets: [
                        'Sınıfta soru cevaplayacak ya da tahtaya kalkacak öğrenciyi seçmek.',
                        'Toplantıda sunuma kimin başlayacağını belirlemek.',
                        'Arkadaşlarla nerede yemek yeneceğine karar vermek.',
                        'Canlı yayında izleyiciler arasından hediye kazananı seçmek.',
                        'Kutu oyunlarında görev ya da ceza dağıtmak.',
                    ],
                },
                {
                    heading: 'Aynı kişinin tekrar çıkmasını önlemek',
                    paragraphs: [
                        'Her çevirme bağımsızdır; bir seçenek art arda iki kez çıkabilir. Her kişinin yalnızca bir kez seçilmesini istiyorsanız, kazananı listeden çıkarıp tekrar çevirin. Birden fazla kazanan ve yedek seçmeniz gereken çekilişlerde isim çekilişi aracı daha pratik olabilir.',
                    ],
                },
            ],
        },
        en: {
            title: 'Making decisions and running draws with the wheel',
            intro:
                'A spinning wheel makes a choice in front of everyone. Use it to pick who answers in class, where to eat, who wins a prize or which task comes next in a game. Because everyone watches the same spin, the result is easy to accept.',
            sections: [
                {
                    heading: 'Adding options',
                    paragraphs: [
                        'Add names or options one at a time, or paste many at once separated by commas or new lines. Your list and spin history are kept in this browser, so you can pick up where you left off. They are not sent to our server.',
                    ],
                },
                {
                    heading: 'Is the wheel really fair?',
                    paragraphs: [
                        'Yes. The winner is chosen with a cryptographically secure random number generator before the wheel starts to move, and every slice has the same chance. How hard you flick the wheel only changes the animation, never who wins, so no spinning trick can steer the result.',
                    ],
                },
                {
                    heading: 'Ideas for using the wheel',
                    paragraphs: ['Some of the most common uses:'],
                    bullets: [
                        'Picking which student answers a question or comes to the board.',
                        'Deciding who presents first in a meeting.',
                        'Choosing where to eat with friends.',
                        'Picking a prize winner among viewers on a live stream.',
                        'Handing out tasks or forfeits in party games.',
                    ],
                },
                {
                    heading: 'Stopping the same name from coming up again',
                    paragraphs: [
                        'Every spin is independent, so an option can come up twice in a row. If each person should be picked only once, remove the winner from the list before spinning again. For draws that need several winners and backups, the name picker may be more practical.',
                    ],
                },
            ],
        },
    },

    teamGenerator: {
        tr: {
            title: 'Rastgele ve dengeli takım kurma rehberi',
            intro:
                'Takımları elle seçmek hem zaman alır hem de "en iyiler hep aynı takımda" tartışmasına yol açar. Rastgele takım oluşturucu, listeyi karıştırıp kişileri takımlara eşit biçimde dağıtır; böylece kimse seçilmeyi beklemek zorunda kalmaz.',
            sections: [
                {
                    heading: 'Takımlar nasıl oluşturuluyor?',
                    paragraphs: [
                        'İsim listesi önce rastgele karıştırılır, ardından kişiler sırayla takımlara dağıtılır. Bu nedenle takım büyüklükleri arasındaki fark en fazla bir kişidir. Örneğin 11 kişiyi 3 takıma böldüğünüzde takımlar 4, 4 ve 3 kişiden oluşur. Karıştırma kriptografik rastgelelikle yapılır ve tamamen tarayıcınızda çalışır.',
                    ],
                },
                {
                    heading: 'Nerelerde kullanılır?',
                    paragraphs: ['Rastgele takımlar özellikle şu durumlarda işe yarar:'],
                    bullets: [
                        'Halı saha, basketbol ya da voleybol maçları.',
                        'Sınıf içi grup çalışmaları ve proje ekipleri.',
                        'Ofis etkinlikleri, eğitimler ve atölye çalışmaları.',
                        'Kutu oyunları, bilgi yarışmaları ve turnuvalar.',
                    ],
                },
                {
                    heading: 'Daha dengeli takımlar için ipuçları',
                    paragraphs: [
                        'Rastgele dağıtım herkese eşit şans verir ama beceri dengesini garanti etmez. Dengeyi önemsiyorsanız oyuncuları önce seviyelerine göre gruplara ayırıp her grubu ayrı ayrı takımlara dağıtabilir, ardından takımları birleştirebilirsiniz. Böylece hem rastgelelik hem de denge korunur.',
                        'Sonucu beğenmeyen olursa yeniden karıştırmak yerine kuralı baştan koymak daha adildir: "İlk çıkan takımlar geçerlidir" demek, çıkan sonuca itiraz edilmesini önler.',
                    ],
                },
            ],
        },
        en: {
            title: 'A guide to random, even teams',
            intro:
                'Picking teams by hand takes time and starts arguments about the best players always ending up together. The team generator shuffles your list and deals people out evenly, so nobody has to wait to be picked.',
            sections: [
                {
                    heading: 'How the teams are made',
                    paragraphs: [
                        'The list is shuffled first, then people are dealt to the teams in turn, so team sizes never differ by more than one. Split 11 people into 3 teams and you get teams of 4, 4 and 3. The shuffle uses cryptographic randomness and runs entirely in your browser.',
                    ],
                },
                {
                    heading: 'Where it helps',
                    paragraphs: ['Random teams work especially well for:'],
                    bullets: [
                        'Five-a-side football, basketball or volleyball games.',
                        'Group work and project teams in class.',
                        'Office events, training sessions and workshops.',
                        'Board games, quizzes and tournaments.',
                    ],
                },
                {
                    heading: 'Tips for more balanced teams',
                    paragraphs: [
                        'A random split gives everyone the same chance, but it does not guarantee balanced skill. If balance matters, sort players into skill groups first, split each group into teams separately, then combine them. You keep both randomness and balance.',
                        'Agree before the shuffle that the first result stands. Reshuffling until someone is happy is less fair than accepting the first draw.',
                    ],
                },
            ],
        },
    },

    dice: {
        tr: {
            title: 'Online zar atmak hakkında',
            intro:
                'Zarınız kayboldu ya da yanınızda yok mu? Online zar masası tavla, okey, Monopoly, kutu oyunları ve rol yapma oyunları için gerçek zarın yerini tutar. 1, 2 veya 3 zar atabilir, klasik, casino veya fildişi stilini seçebilirsiniz.',
            sections: [
                {
                    heading: 'Sonuç nasıl belirleniyor?',
                    paragraphs: [
                        'Her zarın değeri, atış başlamadan önce kriptografik rastgele sayı üreteciyle seçilir; her yüzün gelme olasılığı 1/6\'dır. Zarlar ardından fizik motoruyla gerçekçi biçimde yuvarlanır ve seçilen yüz üstte kalacak şekilde durur. Ekranda okunan değer, zarın üst yüzünden okunur; görüntü ile sonuç her zaman aynıdır.',
                    ],
                },
                {
                    heading: 'İki zarla olasılıklar',
                    paragraphs: [
                        'İki zar attığınızda toplamlar eşit sıklıkla gelmez. 7, altı farklı kombinasyonla elde edilebildiği için en sık gelen toplamdır (yaklaşık %16,7). 2 ve 12 ise yalnızca tek bir kombinasyonla gelir (yaklaşık %2,8). Tavla ve Monopoly stratejilerinin çoğu bu dağılıma dayanır.',
                    ],
                    bullets: [
                        '7: 6/36 olasılık',
                        '6 ve 8: 5/36 olasılık',
                        '5 ve 9: 4/36 olasılık',
                        '2 ve 12: 1/36 olasılık',
                    ],
                },
                {
                    heading: 'Kullanım ipuçları',
                    paragraphs: [
                        'Boşluk tuşuyla hızlıca atış yapabilir, atış geçmişinden önceki sonuçları görebilirsiniz. Ses varsayılan olarak kapalıdır; isterseniz açabilirsiniz. Hareketi azaltma ayarı açık cihazlarda animasyon atlanır ve sonuç doğrudan gösterilir.',
                    ],
                },
            ],
        },
        en: {
            title: 'About rolling dice online',
            intro:
                'Lost your dice or left them at home? The online dice table stands in for real dice in backgammon, Monopoly, board games and role-playing games. Roll one, two or three dice in a classic, casino or ivory style.',
            sections: [
                {
                    heading: 'How the result is decided',
                    paragraphs: [
                        'Each die\'s value is chosen with a cryptographic random number generator before the throw, so every face has a 1 in 6 chance. The dice then roll with real physics and come to rest with the chosen face on top. The value shown is read from the die itself, so the picture always matches the result.',
                    ],
                },
                {
                    heading: 'Odds with two dice',
                    paragraphs: [
                        'With two dice the totals are not equally likely. Seven can be made six different ways, so it is the most common total (about 16.7%). Two and twelve can each be made only one way (about 2.8%). Much of backgammon and Monopoly strategy rests on this spread.',
                    ],
                    bullets: ['7: 6/36', '6 and 8: 5/36', '5 and 9: 4/36', '2 and 12: 1/36'],
                },
                {
                    heading: 'Tips',
                    paragraphs: [
                        'Press the space bar to roll quickly and check earlier rolls in the history. Sound is off by default; you can turn it on. On devices set to reduce motion, the animation is skipped and the result is shown straight away.',
                    ],
                },
            ],
        },
    },

    coinFlip: {
        tr: {
            title: 'Online yazı tura hakkında',
            intro:
                'Yazı tura, iki seçenek arasında hızlı ve tarafsız karar vermenin en eski yoludur: maçta topa kimin başlayacağı, iki film arasında hangisinin izleneceği ya da sıranın kimde olduğu. Online yazı tura, yanınızda bozuk para olmadığında aynı işi görür.',
            sections: [
                {
                    heading: 'Sonuç gerçekten %50 mi?',
                    paragraphs: [
                        'Evet. Sonuç, para havaya atılmadan önce kriptografik rastgele sayı üreteciyle yazı ya da tura olarak seçilir; iki tarafın da olasılığı tam olarak %50\'dir. Gerçek paralarda görülen küçük ağırlık ya da atış farkları burada yoktur ve "dik durma" gibi üçüncü bir sonuç çıkmaz. Animasyon, seçilen yüz üstte kalacak şekilde hesaplanır.',
                    ],
                },
                {
                    heading: 'Seriler hakkında bir not',
                    paragraphs: [
                        'Art arda beş kez tura gelmesi, bir sonraki atışta yazı gelme ihtimalini artırmaz. Her atış öncekilerden bağımsızdır ve olasılık her seferinde %50\'dir. Buna rağmen uzun seriler sanıldığından daha sık görülür: 10 atışlık bir dizide aynı yüzün art arda en az 4 kez gelmesi oldukça olağandır.',
                    ],
                },
                {
                    heading: 'Adil bir karar için',
                    paragraphs: ['Yazı turanın tartışma yaratmaması için:'],
                    bullets: [
                        'Kimin yazı, kimin tura olduğunu atıştan önce söyleyin.',
                        'Tek atış mı, üç atıştan iki galibiyet mi olacağına önceden karar verin.',
                        'Sonuç çıktıktan sonra tekrar atmayın.',
                    ],
                },
            ],
        },
        en: {
            title: 'About flipping a coin online',
            intro:
                'A coin toss is the oldest way to settle a choice between two options quickly and fairly: who kicks off, which film to watch, whose turn it is. The online coin does the same job when you have no coin to hand.',
            sections: [
                {
                    heading: 'Is it really 50/50?',
                    paragraphs: [
                        'Yes. Heads or tails is chosen with a cryptographic random number generator before the coin leaves your hand, and each side has exactly a 50% chance. The small weight and throwing biases of real coins do not exist here, and there is no third "landed on its edge" result. The animation is worked out so the chosen face lands up.',
                    ],
                },
                {
                    heading: 'A note on streaks',
                    paragraphs: [
                        'Five tails in a row do not make heads more likely next time. Every flip is independent and the chance is 50% each time. Even so, streaks are more common than people expect: in ten flips, a run of at least four of the same face is quite ordinary.',
                    ],
                },
                {
                    heading: 'For a fair decision',
                    paragraphs: ['To keep a coin toss free of arguments:'],
                    bullets: [
                        'Call heads or tails before the flip.',
                        'Agree beforehand whether it is one flip or best of three.',
                        'Do not flip again once the result is in.',
                    ],
                },
            ],
        },
    },

    shortStraw: {
        tr: {
            title: 'Kısa çöp çekmek hakkında',
            intro:
                'Kısa çöp, bir gruptan tek bir kişiyi seçmenin geleneksel yoludur: bulaşıkları kimin yıkayacağı, kimin ilk başlayacağı ya da hesabı kimin ödeyeceği. Online kısa çöp, gerçek çöplerdeki "hangisi kısa, belli oluyor" sorununu ortadan kaldırır.',
            sections: [
                {
                    heading: 'Nasıl çalışır?',
                    paragraphs: [
                        'En az iki kişi ekleyin ve çekin. Kısa çöpü çeken kişi, kriptografik olarak güvenli bir rastgele sayı üreteciyle seçilir; gruptaki herkesin kısa çöpü çekme olasılığı eşittir. Çöplerin üst uçları eşit görünür, kısa olan gizlidir. İsimler yalnızca tarayıcınızda tutulur.',
                    ],
                },
                {
                    heading: 'Çekme sırası önemli mi?',
                    paragraphs: [
                        'Gerçek hayatta ilk çeken mi yoksa son çeken mi avantajlı diye tartışılır. Matematiksel olarak sıra fark etmez: kimse önceki çekişleri görmeden çekerse herkesin şansı eşittir. Online kısa çöpte sonuç tek seferde belirlendiği için bu tartışma hiç yaşanmaz.',
                    ],
                },
                {
                    heading: 'Kullanım fikirleri',
                    paragraphs: ['Kısa çöp şu durumlar için idealdir:'],
                    bullets: [
                        'Ev ya da ofiste sırayla yapılan işleri paylaştırmak.',
                        'Oyunlarda ebeyi ya da ilk oyuncuyu belirlemek.',
                        'Gönüllü çıkmayan bir görev için kişi seçmek.',
                    ],
                },
            ],
        },
        en: {
            title: 'About drawing straws',
            intro:
                'Drawing straws is the traditional way to pick one person from a group: who does the dishes, who goes first, who pays the bill. The online version removes the classic problem of the short straw being easy to spot.',
            sections: [
                {
                    heading: 'How it works',
                    paragraphs: [
                        'Add at least two people and draw. The person who gets the short straw is chosen with a cryptographically secure random number generator, and everyone has the same chance. The tops of the straws look the same and the short one stays hidden. Names stay in your browser.',
                    ],
                },
                {
                    heading: 'Does the order matter?',
                    paragraphs: [
                        'People argue whether drawing first or last is better. Mathematically it makes no difference: if nobody sees the earlier draws, everyone has the same chance. Online, the result is decided in one go, so the argument never comes up.',
                    ],
                },
                {
                    heading: 'Ideas',
                    paragraphs: ['Drawing straws is ideal for:'],
                    bullets: [
                        'Sharing chores at home or in the office.',
                        'Choosing who is "it" or who starts a game.',
                        'Picking someone for a task nobody volunteers for.',
                    ],
                },
            ],
        },
    },

    randomNumber: {
        tr: {
            title: 'Rastgele sayı üretmek hakkında',
            intro:
                'Rastgele sayı seçici, belirlediğiniz en küçük ve en büyük değer arasında sayı üretir. Numaralı biletlerle çekiliş yapmak, sınıfta öğrenci numarasıyla seçim yapmak, oyunlarda sıra belirlemek ya da bir listeden satır seçmek için kullanılabilir.',
            sections: [
                {
                    heading: 'Sayılar nasıl üretiliyor?',
                    paragraphs: [
                        'Her sayı, tarayıcınızın kriptografik rastgele sayı üreteciyle seçilir ve aralıktaki her sayının gelme olasılığı eşittir; iki uç değer de aralığa dahildir. Örneğin 1 ile 100 arasında her sayının çıkma olasılığı %1\'dir. Sayılar cihazınızda üretilir.',
                    ],
                },
                {
                    heading: 'Birden çok sayı üretirken',
                    paragraphs: [
                        'Tek seferde birden fazla sayı üretebilirsiniz. Her sayı bağımsız seçildiği için aynı sayı birden fazla kez çıkabilir. Bu, zar atmak gibi tekrar eden sonuçların doğal olduğu durumlar için uygundur. Her kazananın farklı olması gereken bir bilet çekilişinde, tekrar eden sayıyı atlayıp bir sonrakine geçin ya da kazanan sayısını belirleyebildiğiniz isim çekilişi aracını kullanın.',
                    ],
                },
                {
                    heading: 'Numaralı bilet çekilişi örneği',
                    paragraphs: ['Kermes ya da okul etkinliğinde numaralı biletlerle çekiliş yapmak için:'],
                    bullets: [
                        'Satılan biletlerin ilk ve son numarasını en küçük ve en büyük değer olarak girin.',
                        'Ekranı katılımcıların görebileceği şekilde yansıtın.',
                        'Çıkan numarayı okuyun ve sahibi yoksa önceden belirlediğiniz kurala göre yeniden çekin.',
                    ],
                },
            ],
        },
        en: {
            title: 'About generating random numbers',
            intro:
                'The random number picker returns numbers between the minimum and maximum you set. Use it for numbered-ticket raffles, picking students by class number, deciding turn order in games or choosing a row from a list.',
            sections: [
                {
                    heading: 'How the numbers are made',
                    paragraphs: [
                        'Each number is chosen with your browser\'s cryptographic random number generator, and every number in the range is equally likely, both ends included. Between 1 and 100, for example, each number has a 1% chance. The numbers are generated on your device.',
                    ],
                },
                {
                    heading: 'Generating several numbers',
                    paragraphs: [
                        'You can generate several numbers at once. Each is picked independently, so the same number can come up more than once, which suits cases where repeats are natural, like dice. For a ticket raffle where every winner must be different, skip a repeated number and take the next, or use the name picker, where you set the number of winners.',
                    ],
                },
                {
                    heading: 'Example: a numbered-ticket raffle',
                    paragraphs: ['To run a raffle with numbered tickets at a fair or school event:'],
                    bullets: [
                        'Enter the first and last ticket numbers sold as the minimum and maximum.',
                        'Put the screen where everyone can see it.',
                        'Read out the number, and if nobody holds it, draw again under the rule you announced.',
                    ],
                },
            ],
        },
    },

    tombala: {
        tr: {
            title: 'Aileyle oynanan tombala oyunu hakkında',
            intro:
                'Tombala, 1–90 arası sayıların bir torbadan sırayla çekildiği ve her oyuncunun elindeki kartta çıkan sayıları işaretlediği klasik bir eğlence oyunudur. YulaSanta’daki sürüm yalnızca üyelerimize açıktır: tek cihazda ekipsiz ya da online ekip kurup diğer üyelerle bağlanarak oynayabilirsiniz. Oyun para kazanmak veya bahis için değil, yalnızca aile ve arkadaşlarla yılbaşı gibi özel günlerde ücretsiz eğlenmek için hazırlanmıştır.',
            sections: [
                {
                    heading: 'Kartlar ve sayılar nasıl hazırlanıyor?',
                    paragraphs: [
                        'Her oyuncuya 3 satır ve 9 sütundan oluşan bir kart dağıtılır. Kartta 15 sayı bulunur: her satırda 5 sayı vardır, geri kalan hücreler boştur. Sütunlar 1–9, 10–19, 20–29 ... 80–90 aralıklarını kapsar; böylece 1–90 arası tüm sayılar dokuz sütuna eksiksiz dağılır. Tek cihaz modunda her oyuncu sırayla renkli kartlar arasından kendi kartını seçer; online ekipte her üye lobide renkli kartlardan birini seçer. Kartlar ve çekilecek sayı sırası kriptografik rastgelelikle oluşturulur ve her sayı yalnızca bir kez çekilir.',
                    ],
                },
                {
                    heading: 'Çinko ve tombala kuralları',
                    paragraphs: [
                        'Bir satırdaki beş sayının tamamı çekildiğinde o satır tamamlanır ve oyuncu çinko yapmış olur. İkinci satır tamamlandığında da bir çinko daha duyurulur. Üç satırın tamamı, yani karttaki 15 sayının hepsi çekildiğinde oyuncu tombala yapar ve oyunu kazanır. Ekranda çekilen sayılar kartlarda otomatik işaretlenir; çinko ve tombala anında bildirilir.',
                    ],
                },
                {
                    heading: 'Üyelik ve oyun modları',
                    paragraphs: [
                        'Tombala yalnızca üyelerimize açıktır; oyunu başlatmak için ücretsiz bir hesapla (Google ya da e-posta ve şifre) giriş yapmanız gerekir. Giriş yaptıktan sonra iki mod arasından seçim yapabilirsiniz:',
                    ],
                    bullets: [
                        'Tek Cihaz (Ekipsiz): 1–8 üye aynı ekranda sırayla oynar; her oyuncu renkli kartlar arasından kendi kartını seçer. Kartlar ve isimler tarayıcıda kalır, sunucuya gönderilmez.',
                        'Online Ekip: Bir üye ekip kurar ve 6 karakterli davet kodu alır. En fazla 8 üye bu kodla ekibe katılır, herkes kendi cihazından oynar. Her üye lobide renkli kartlardan birini seçer; kurucu oyunu başlattığında seçmeyenlere kalan kartlardan biri dağıtılır ve ekipteki herkes sayı çekebilir. Oyun bitince kurucu yeni turda lobiye dönüp yeni renkli kart havuzu açar.',
                        'Bir üye aynı anda yalnızca bir ekipte oynayabilir. Ekip adı, üye görünen adları, kartlar ve çekilen sayılar ekip arkadaşlarına gösterilmek üzere geçici olarak saklanır; ekipten ayrılınca üyelik kaldırılır, kullanılmayan ekipler en fazla 24 saat sonra silinir ve hesap silinince tüm ekip kayıtları kaldırılır.',
                    ],
                },
                {
                    heading: 'Yalnızca eğlence amaçlıdır',
                    paragraphs: [
                        'Bu oyun para kazanmak, bahis yapmak veya ödül kazanmak için değildir. Oyunda para, bahis, ödeme, ödül ya da herhangi bir maddi kazanç yoktur; sitenin diğer araçları gibi tamamen ücretsizdir ve oyundan kazanç sağlanamaz. Yılbaşı gecesi, doğum günü veya tatil akşamlarında aile ve arkadaşlarla iyi vakit geçirmek için tasarlanmıştır.',
                    ],
                    bullets: [
                        'Oyun içinde ödeme alınmaz, bahis oynanmaz ve kazananlara ödül verilmez.',
                        'Tek cihaz modunda isimler ve kartlar yalnızca tarayıcınızda kalır; online ekip modunda yalnızca ekip arkadaşlarınıza görünen adınız, ekip adı ve oyun durumu saklanır.',
                        'Ekranı herkesin görebileceği bir yere koyun ya da telefonu masanın ortasına yerleştirin; sırayla "Sayı Çek" düğmesine basın.',
                    ],
                },
            ],
        },
        en: {
            title: 'About family tombala (Turkish bingo)',
            intro:
                'Tombala is a classic game of chance in which numbers from 1 to 90 are drawn from a bag and players mark the matching numbers on their cards. The YulaSanta version is for members only: you can play without a team on one device, or create an online team and connect with other members. It is not meant for making money or betting — it is a free entertainment game for family and friends at New Year’s Eve and other special days.',
            sections: [
                {
                    heading: 'How are the cards and numbers prepared?',
                    paragraphs: [
                        'Each player receives a 3 × 9 card with 15 numbers: five numbers on each row and four empty cells. The columns cover 1–9, 10–19, 20–29 and so on up to 80–90, so every number from 1 to 90 belongs to exactly one column. In single-device mode each player takes turns picking their card from the colorful choices; in an online team each member picks one of the colorful cards in the lobby. Cards and the draw order are prepared with cryptographic randomness, and each number is drawn only once.',
                    ],
                },
                {
                    heading: 'Çinko and tombala rules',
                    paragraphs: [
                        'When all five numbers in a row have been called, that row is complete and the player has made a çinko (a line). A second completed row is announced as another çinko. When all three rows — all 15 numbers on the card — are called, the player makes tombala and wins the game. Called numbers are marked automatically on every card, and çinko and tombala are announced straight away.',
                    ],
                },
                {
                    heading: 'Membership and game modes',
                    paragraphs: [
                        'Tombala is open to members only; to start playing you need to sign in with a free account (Google or email and password). After signing in you can choose between two modes:',
                    ],
                    bullets: [
                        'Single device (no team): 1–8 members play in turn on one screen; each player picks their own card from the colorful choices. Cards and names stay in the browser and are never sent to the server.',
                        'Online team: a member creates a team and gets a 6-character invite code. Up to 8 members join with that code and each plays on their own device. Each member picks one of the colorful cards in the lobby; when the host starts the round, anyone who has not picked gets one of the remaining cards and any member can draw numbers. When a round ends, the host returns to the lobby with a fresh colorful card pool for the next round.',
                        'A member can be in only one team at a time. The team name, members’ display names, cards and called numbers are stored temporarily to show to teammates; leaving removes your membership, inactive teams are deleted after at most 24 hours, and deleting your account removes all your team records.',
                    ],
                },
                {
                    heading: 'For entertainment only',
                    paragraphs: [
                        'This game is not for making money, betting or winning prizes. There is no money, betting, payment, prize or any material gain in the game; like the site’s other tools it is completely free and nothing can be won from it. It is designed to enjoy time with family and friends on New Year’s Eve, birthdays or holidays.',
                    ],
                    bullets: [
                        'No payment is taken, no bets are placed and no prizes are awarded.',
                        'In single-device mode names and cards stay in your browser; in online team mode only your display name shown to teammates, the team name and the game state are stored.',
                        'Put the screen where everyone can see it or place the phone in the middle of the table and take turns pressing "Sayı Çek".',
                    ],
                },
            ],
        },
    },
};

export function getToolGuide(key: GuideKey, locale: string): ToolGuide | null {
    if (locale !== 'tr' && locale !== 'en') return null;
    return TOOL_GUIDES[key][locale];
}
