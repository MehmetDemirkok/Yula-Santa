/** Turkish labels for the admin panel and the notification e-mail. Client-safe. */
import { QUESTIONS, type QuestionId } from "./questions";

export const QUESTION_LABELS: Record<QuestionId, string> = {
    use_case: "Çekilişi ne için yaptın?",
    source: "Bizi nereden buldun?",
    next_feature: "Sırada hangi özellik olsun?",
    site_feedback: "Sitenin görünümü ve kullanımı için neyi iyileştirelim?",
    pricing: "Ek özellikli bir sürüm olsa?",
    recommend: "Arkadaşına önerir misin?",
    suggestion: "Öneri formu (footer)",
};

/** `instagram` was retired from use_case; its label stays so old answers still read well. */
const OPTION_LABELS: Record<string, string> = {
    instagram: "Instagram çekilişi (eski)",
    youtube: "YouTube çekilişi",
    school: "Okul / sınıf",
    office: "İş yeri / ofis",
    friends: "Arkadaş / aile",
    google: "Google",
    ai: "ChatGPT / yapay zekâ",
    social: "Sosyal medya",
    friend: "Bir arkadaş",
    whatsapp: "WhatsApp linki",
    instagram_comments: "Instagram yorum çekilişi",
    branding: "Logo / marka ekleme",
    entry_form: "Katılım formu",
    live_screen: "Canlı yayın / büyük ekran",
    mobile_app: "Mobil uygulama",
    design: "Görünüm ve tasarım",
    mobile: "Mobil kullanım",
    ease: "Kullanım kolaylığı",
    speed: "Hız ve performans",
    free_ads: "Ücretsiz kalsın, reklam olabilir",
    small_monthly: "Küçük bir aylık ücret öderdim",
    per_draw: "Çekiliş başına öderdim",
    business: "Kurumsal / faturalı kullanırdım",
    love: "Kesinlikle öneririm",
    like: "Büyük ihtimalle",
    meh: "Kararsızım",
    dislike: "Önermem",
};

export function optionLabel(question: QuestionId, option: string): string {
    if (option === "other") return question === "suggestion" ? "Serbest öneri" : "Diğer (yazdı)";
    return OPTION_LABELS[option] ?? option;
}

const TOOL_LABELS: Record<string, string> = {
    raffle: "İsim çekilişi",
    youtube: "YouTube",
    secret_santa: "Yılbaşı çekilişi",
    wheel: "Çarkıfelek",
    team_generator: "Takım oluşturucu",
    short_straw: "Kısa çöp",
    site: "Footer formu",
};

export const toolLabel = (tool: string) => TOOL_LABELS[tool] ?? tool;

/** Every option has a label (checked by a test). */
export const ALL_OPTIONS = [...new Set(Object.values(QUESTIONS).flat())];
export const hasOptionLabel = (option: string) => option === "other" || option in OPTION_LABELS;
