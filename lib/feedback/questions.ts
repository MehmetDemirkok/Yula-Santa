/**
 * The feedback question pool and payload validation. Pure and client-safe.
 *
 * Every question and option is a fixed id; the words live in `feedback.*` in
 * messages/*.json. The only free text is the optional note, which is trimmed,
 * capped and never mixed into analytics.
 */

export const QUESTIONS = {
    use_case: ["youtube", "school", "office", "friends", "other"],
    source: ["google", "ai", "social", "friend", "whatsapp", "other"],
    /** Kept for old answers; no longer asked. */
    next_feature: ["instagram_comments", "branding", "entry_form", "live_screen", "mobile_app", "other"],
    /** Site appearance and usability feedback. */
    site_feedback: ["design", "mobile", "ease", "speed", "other"],
    pricing: ["free_ads", "small_monthly", "per_draw", "business", "other"],
    recommend: ["love", "like", "meh", "dislike", "other"],
    /** Not in the rotation: the footer's "send a suggestion" form, text only. */
    suggestion: ["other"],
} as const;

export type QuestionId = keyof typeof QUESTIONS;
export type OptionId<Q extends QuestionId = QuestionId> = (typeof QUESTIONS)[Q][number];

/** The single survey question asked before the Secret Santa result. */
export const ROTATION: readonly QuestionId[] = ["site_feedback"];

/** How many survey questions are asked in a row before the result is shown. */
export const QUESTIONS_PER_DRAW = 1;

/**
 * Tools that may send feedback. Only the New Year (Secret Santa) draw asks
 * before its result; `site` is the footer's suggestion form. Older tool ids
 * stay in `labels.ts` so past answers still read well in the admin panel.
 */
export const FEEDBACK_TOOLS = ["secret_santa", "site"] as const;
export type FeedbackTool = (typeof FEEDBACK_TOOLS)[number];

export const MAX_TEXT_LENGTH = 400;
/** How many of the newest answers the admin table loads. */
export const ADMIN_RESPONSE_LIMIT = 2000;
export const MAX_FEEDBACK_BODY_BYTES = 4096;

export const OPTION_EMOJI: Record<string, string> = {
    instagram: "📸",
    youtube: "▶️",
    school: "🏫",
    office: "💼",
    friends: "🎉",
    google: "🔎",
    ai: "🤖",
    social: "📱",
    friend: "🗣️",
    whatsapp: "💬",
    instagram_comments: "📸",
    branding: "🎨",
    entry_form: "📝",
    live_screen: "📺",
    mobile_app: "📲",
    design: "🎨",
    mobile: "📱",
    ease: "🧭",
    speed: "⚡",
    free_ads: "🆓",
    small_monthly: "☕",
    per_draw: "🎟️",
    business: "🧾",
    love: "😍",
    like: "🙂",
    meh: "😐",
    dislike: "🙁",
    other: "✍️",
};

/** "Other" is "I have another idea": it opens a "help us improve the app" note. */
export const isIdeaNote = (question: QuestionId, option: string) =>
    option === "other" && (question === "use_case" || question === "next_feature" || question === "site_feedback");

export function optionEmoji(question: QuestionId, option: string): string {
    return isIdeaNote(question, option) ? "💡" : OPTION_EMOJI[option];
}

export type CleanFeedback = {
    question: QuestionId;
    option: string;
    tool: FeedbackTool;
    locale: string;
    text: string | null;
};

const isQuestion = (value: unknown): value is QuestionId =>
    typeof value === "string" && Object.prototype.hasOwnProperty.call(QUESTIONS, value);

export function isOption(question: QuestionId, value: unknown): boolean {
    return typeof value === "string" && (QUESTIONS[question] as readonly string[]).includes(value);
}

/** Collapses whitespace, drops control characters and caps the length. Empty becomes null. */
export function cleanFeedbackText(value: unknown): string | null {
    if (typeof value !== "string") return null;
    const cleaned = value
        .replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "")
        .replace(/[ \t]+/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
        .slice(0, MAX_TEXT_LENGTH)
        .trim();
    return cleaned ? cleaned : null;
}

/** Returns null for anything that is not a known question, option and tool. */
export function parseFeedbackPayload(input: unknown, allowedLocales: readonly string[]): CleanFeedback | null {
    if (!input || typeof input !== "object") return null;
    const raw = input as Record<string, unknown>;
    if (!isQuestion(raw.question) || !isOption(raw.question, raw.option)) return null;
    if (typeof raw.tool !== "string" || !(FEEDBACK_TOOLS as readonly string[]).includes(raw.tool)) return null;
    const locale = typeof raw.locale === "string" && allowedLocales.includes(raw.locale) ? raw.locale : null;
    if (!locale) return null;

    const text = cleanFeedbackText(raw.text);
    // The suggestion form is nothing but its text.
    if (raw.question === "suggestion" && !text) return null;

    return { question: raw.question, option: raw.option as string, tool: raw.tool as FeedbackTool, locale, text };
}
